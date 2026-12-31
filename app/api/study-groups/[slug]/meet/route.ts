import { NextResponse } from 'next/server'
import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import { getServerSession } from '@/lib/auth'
import { assertSameOrigin } from '@/lib/security'
import { getStudyGroupDetail } from '@/lib/study-groups'
import {
  MeetApiError,
  createMeetSpace,
  endMeetActiveConference,
  getMeetSpace,
  updateMeetSpace,
} from '@/lib/google-meet'

const accessTypeEnum = z.enum(['OPEN', 'TRUSTED', 'RESTRICTED'])

const postMeetSchema = z.object({
  accessType: accessTypeEnum.optional(),
})

const patchMeetSchema = z.object({
  accessType: accessTypeEnum.optional(),
  endActiveConference: z.boolean().optional(),
})

function handleMeetError(err: unknown) {
  if (err instanceof MeetApiError) {
    const status =
      err.code === 'GOOGLE_NOT_LINKED' ||
      err.code === 'MEET_SCOPE_REQUIRED' ||
      err.code === 'TOKEN_REFRESH_FAILED'
        ? 403
        : 502
    return NextResponse.json({ code: err.code, error: err.message }, { status })
  }
  return NextResponse.json(
    { error: err instanceof Error ? err.message : 'Google Meet operation failed.' },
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
        { error: 'Only group leads or club admins can manage Google Meet.' },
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
  if (!groupRow.meetSpaceName) {
    return NextResponse.json(
      { error: 'No Google Meet space is managed for this study group yet.' },
      { status: 404 },
    )
  }

  try {
    const space = await getMeetSpace(session.user.id, groupRow.meetSpaceName)
    await db
      .update(schema.studyGroups)
      .set({
        meetUrl: space.meetingUri,
        meetCode: space.meetingCode,
        meetAccessType: space.accessType,
        updatedAt: new Date(),
      })
      .where(eq(schema.studyGroups.id, groupRow.id))

    const refreshed = await getStudyGroupDetail(slug, session)
    return NextResponse.json({ space, group: refreshed })
  } catch (err) {
    return handleMeetError(err)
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

  let body: unknown = {}
  try {
    const text = await request.text()
    if (text.trim()) body = JSON.parse(text)
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 })
  }

  const parsed = postMeetSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed.', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    )
  }

  const { session, groupRow } = resolved
  try {
    const space = await createMeetSpace(session.user.id, {
      accessType: parsed.data.accessType,
    })

    await db
      .update(schema.studyGroups)
      .set({
        meetSpaceName: space.name,
        meetCode: space.meetingCode,
        meetUrl: space.meetingUri,
        meetAccessType: space.accessType,
        meetOwnerUserId: session.user.id,
        updatedAt: new Date(),
      })
      .where(eq(schema.studyGroups.id, groupRow.id))

    const refreshed = await getStudyGroupDetail(slug, session)
    return NextResponse.json({ space, group: refreshed }, { status: 201 })
  } catch (err) {
    return handleMeetError(err)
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
  if (!groupRow.meetSpaceName) {
    return NextResponse.json(
      { error: 'No Google Meet space is managed for this study group yet.' },
      { status: 404 },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 })
  }

  const parsed = patchMeetSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed.', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    )
  }

  try {
    let space = null
    if (parsed.data.accessType) {
      space = await updateMeetSpace(session.user.id, groupRow.meetSpaceName, {
        accessType: parsed.data.accessType,
      })
      await db
        .update(schema.studyGroups)
        .set({
          meetUrl: space.meetingUri,
          meetCode: space.meetingCode,
          meetAccessType: space.accessType,
          meetOwnerUserId: session.user.id,
          updatedAt: new Date(),
        })
        .where(eq(schema.studyGroups.id, groupRow.id))
    }

    let endedActive = null
    if (parsed.data.endActiveConference) {
      endedActive = await endMeetActiveConference(
        session.user.id,
        groupRow.meetSpaceName,
      )
    }

    const refreshed = await getStudyGroupDetail(slug, session)
    return NextResponse.json({ space, endedActive, group: refreshed })
  } catch (err) {
    return handleMeetError(err)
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
  const endActive = searchParams.get('endActive') === '1'

  try {
    if (endActive && groupRow.meetSpaceName) {
      await endMeetActiveConference(session.user.id, groupRow.meetSpaceName).catch(
        () => null,
      )
    }

    await db
      .update(schema.studyGroups)
      .set({
        meetSpaceName: null,
        meetCode: null,
        meetAccessType: null,
        meetOwnerUserId: null,
        meetUrl: null,
        updatedAt: new Date(),
      })
      .where(eq(schema.studyGroups.id, groupRow.id))

    const refreshed = await getStudyGroupDetail(slug, session)
    return NextResponse.json({ group: refreshed })
  } catch (err) {
    return handleMeetError(err)
  }
}
