import { NextResponse } from 'next/server'
import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import { getServerSession } from '@/lib/auth'
import { assertSameOrigin } from '@/lib/security'
import { getStudyGroupDetail } from '@/lib/study-groups'
import {
  ClassroomApiError,
  createClassroomCourse,
  deleteClassroomCourse,
  getClassroomCourse,
  listTeacherClassroomCourses,
  updateClassroomCourse,
} from '@/lib/google-classroom'

const postClassroomSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('create'),
    name: z.string().trim().min(2).max(200).optional(),
    section: z.string().trim().max(120).optional(),
    description: z.string().trim().max(2400).optional(),
  }),
  z.object({
    mode: z.literal('link'),
    courseId: z.string().trim().min(1).max(120),
  }),
])

const patchClassroomSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  section: z.string().trim().max(120).optional(),
  description: z.string().trim().max(2400).optional(),
  courseState: z.enum(['ACTIVE', 'ARCHIVED']).optional(),
})

function handleClassroomError(err: unknown) {
  if (err instanceof ClassroomApiError) {
    const status =
      err.code === 'GOOGLE_NOT_LINKED' ||
      err.code === 'CLASSROOM_SCOPE_REQUIRED' ||
      err.code === 'TOKEN_REFRESH_FAILED'
        ? 403
        : 502
    return NextResponse.json({ code: err.code, error: err.message }, { status })
  }
  return NextResponse.json(
    {
      error:
        err instanceof Error
          ? err.message
          : 'Google Classroom operation failed.',
    },
    { status: 502 },
  )
}

async function resolveManagedGroup(slug: string) {
  const session = await getServerSession()
  if (!session) {
    return {
      error: NextResponse.json({ error: 'Authentication required.' }, { status: 401 }),
    }
  }
  const detail = await getStudyGroupDetail(slug, session)
  if (!detail) {
    return {
      error: NextResponse.json({ error: 'Study group not found.' }, { status: 404 }),
    }
  }
  if (!detail.viewer.canManage) {
    return {
      error: NextResponse.json(
        { error: 'Only group leads or club admins can manage Google Classroom.' },
        { status: 403 },
      ),
    }
  }
  const [groupRow] = await db
    .select()
    .from(schema.studyGroups)
    .where(eq(schema.studyGroups.id, detail.id))
    .limit(1)
  if (!groupRow) {
    return {
      error: NextResponse.json({ error: 'Study group not found.' }, { status: 404 }),
    }
  }
  return { session, detail, groupRow }
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params
  const resolved = await resolveManagedGroup(slug)
  if ('error' in resolved) return resolved.error

  const { session, groupRow } = resolved
  try {
    const courses = await listTeacherClassroomCourses(session.user.id)

    if (groupRow.classroomCourseId) {
      const ownerId = groupRow.classroomOwnerUserId || session.user.id
      try {
        const latest = await getClassroomCourse(ownerId, groupRow.classroomCourseId)
        await db
          .update(schema.studyGroups)
          .set({
            classroomUrl: latest.alternateLink,
            classroomEnrollmentCode: latest.enrollmentCode,
            classroomCourseState: latest.courseState,
            updatedAt: new Date(),
          })
          .where(eq(schema.studyGroups.id, groupRow.id))
      } catch {
        // Non-fatal if course belongs to a different owner token
      }
    }

    const refreshed = await getStudyGroupDetail(slug, session)
    return NextResponse.json({ courses, group: refreshed })
  } catch (err) {
    return handleClassroomError(err)
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) return csrfError

  const { slug } = await context.params
  const resolved = await resolveManagedGroup(slug)
  if ('error' in resolved) return resolved.error

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 })
  }

  const parsed = postClassroomSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed.', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    )
  }

  const { session, groupRow } = resolved
  try {
    const course =
      parsed.data.mode === 'create'
        ? await createClassroomCourse(session.user.id, {
            name: parsed.data.name || `[QTC · ${groupRow.code}] ${groupRow.title}`,
            section: parsed.data.section || groupRow.cohort,
            descriptionHeading: groupRow.tagline,
            description: parsed.data.description || groupRow.goal,
          })
        : await getClassroomCourse(session.user.id, parsed.data.courseId)

    await db
      .update(schema.studyGroups)
      .set({
        classroomCourseId: course.id,
        classroomUrl: course.alternateLink,
        classroomEnrollmentCode: course.enrollmentCode,
        classroomCourseState: course.courseState,
        classroomOwnerUserId: session.user.id,
        updatedAt: new Date(),
      })
      .where(eq(schema.studyGroups.id, groupRow.id))

    const refreshed = await getStudyGroupDetail(slug, session)
    return NextResponse.json(
      { course, group: refreshed },
      { status: parsed.data.mode === 'create' ? 201 : 200 },
    )
  } catch (err) {
    return handleClassroomError(err)
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) return csrfError

  const { slug } = await context.params
  const resolved = await resolveManagedGroup(slug)
  if ('error' in resolved) return resolved.error

  const { session, groupRow } = resolved
  if (!groupRow.classroomCourseId) {
    return NextResponse.json(
      { error: 'No Google Classroom course is linked to this study group yet.' },
      { status: 404 },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 })
  }

  const parsed = patchClassroomSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed.', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    )
  }

  try {
    const course = await updateClassroomCourse(
      session.user.id,
      groupRow.classroomCourseId,
      parsed.data,
    )

    await db
      .update(schema.studyGroups)
      .set({
        classroomUrl: course.alternateLink,
        classroomEnrollmentCode: course.enrollmentCode,
        classroomCourseState: course.courseState,
        classroomOwnerUserId: session.user.id,
        updatedAt: new Date(),
      })
      .where(eq(schema.studyGroups.id, groupRow.id))

    const refreshed = await getStudyGroupDetail(slug, session)
    return NextResponse.json({ course, group: refreshed })
  } catch (err) {
    return handleClassroomError(err)
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) return csrfError

  const { slug } = await context.params
  const resolved = await resolveManagedGroup(slug)
  if ('error' in resolved) return resolved.error

  const { session, groupRow } = resolved
  const { searchParams } = new URL(request.url)
  const mode = searchParams.get('mode') === 'delete' ? 'delete' : 'unlink'
  const keepUrl = searchParams.get('clearUrl') === '0'

  try {
    if (mode === 'delete' && groupRow.classroomCourseId) {
      await deleteClassroomCourse(session.user.id, groupRow.classroomCourseId)
    }

    await db
      .update(schema.studyGroups)
      .set({
        classroomCourseId: null,
        classroomEnrollmentCode: null,
        classroomCourseState: null,
        classroomOwnerUserId: null,
        ...(keepUrl ? {} : { classroomUrl: null }),
        updatedAt: new Date(),
      })
      .where(eq(schema.studyGroups.id, groupRow.id))

    const refreshed = await getStudyGroupDetail(slug, session)
    return NextResponse.json({ mode, group: refreshed })
  } catch (err) {
    return handleClassroomError(err)
  }
}
