import {
  GOOGLE_CLASSROOM_COURSES_SCOPE,
  GOOGLE_CLASSROOM_ROSTERS_SCOPE,
} from '@/lib/auth-helpers'
import {
  CalendarAuthError,
  getValidGoogleTokenForScopes,
} from '@/lib/google-calendar'

export type ClassroomErrorCode =
  | 'GOOGLE_NOT_LINKED'
  | 'CLASSROOM_SCOPE_REQUIRED'
  | 'TOKEN_REFRESH_FAILED'
  | 'CLASSROOM_API_ERROR'

export class ClassroomApiError extends Error {
  code: ClassroomErrorCode

  constructor(code: ClassroomErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

export type ClassroomCourseState =
  | 'PROVISIONED'
  | 'ACTIVE'
  | 'ARCHIVED'
  | 'DECLINED'
  | 'SUSPENDED'

export type ClassroomCourseSummary = {
  id: string
  name: string
  section: string | null
  descriptionHeading: string | null
  description: string | null
  courseState: ClassroomCourseState
  alternateLink: string
  enrollmentCode: string | null
}

type ClassroomCallOpts = {
  accessTokenOverride?: string
  fetchImpl?: typeof fetch
}

type RawClassroomCourse = {
  id: string
  name: string
  section?: string
  descriptionHeading?: string
  description?: string
  courseState?: ClassroomCourseState
  alternateLink?: string
  enrollmentCode?: string
}

function mapCourse(raw: RawClassroomCourse): ClassroomCourseSummary {
  return {
    id: raw.id,
    name: raw.name,
    section: raw.section ?? null,
    descriptionHeading: raw.descriptionHeading ?? null,
    description: raw.description ?? null,
    courseState: raw.courseState ?? 'PROVISIONED',
    alternateLink:
      raw.alternateLink ?? `https://classroom.google.com/c/${encodeURIComponent(raw.id)}`,
    enrollmentCode: raw.enrollmentCode ?? null,
  }
}

async function resolveClassroomToken(
  userId: string,
  requiredScopes: string[],
  opts?: ClassroomCallOpts,
): Promise<string> {
  if (opts?.accessTokenOverride) return opts.accessTokenOverride
  try {
    return await getValidGoogleTokenForScopes(
      userId,
      requiredScopes,
      'CLASSROOM_SCOPE_REQUIRED',
      'Google Classroom permission is required. Click "Connect Classroom & Meet" in Lead controls.',
      opts?.fetchImpl ?? fetch,
    )
  } catch (err) {
    if (err instanceof CalendarAuthError) {
      const mapped: ClassroomErrorCode =
        err.code === 'GOOGLE_NOT_LINKED'
          ? 'GOOGLE_NOT_LINKED'
          : err.code === 'TOKEN_REFRESH_FAILED'
            ? 'TOKEN_REFRESH_FAILED'
            : 'CLASSROOM_SCOPE_REQUIRED'
      throw new ClassroomApiError(mapped, err.message)
    }
    throw err
  }
}

export async function listTeacherClassroomCourses(
  userId: string,
  opts?: ClassroomCallOpts,
): Promise<ClassroomCourseSummary[]> {
  const fetchImpl = opts?.fetchImpl ?? fetch
  const token = await resolveClassroomToken(
    userId,
    [GOOGLE_CLASSROOM_COURSES_SCOPE],
    opts,
  )

  const res = await fetchImpl(
    'https://classroom.googleapis.com/v1/courses?teacherId=me&pageSize=30',
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    },
  )

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new ClassroomApiError(
        'CLASSROOM_SCOPE_REQUIRED',
        'Google Classroom rejected access. Reconnect Google Classroom permissions.',
      )
    }
    throw new ClassroomApiError(
      'CLASSROOM_API_ERROR',
      `Failed to list Google Classroom courses (${res.status}).`,
    )
  }

  const data = (await res.json()) as { courses?: RawClassroomCourse[] }
  return (data.courses ?? []).map(mapCourse)
}

export async function getClassroomCourse(
  userId: string,
  courseId: string,
  opts?: ClassroomCallOpts,
): Promise<ClassroomCourseSummary> {
  const fetchImpl = opts?.fetchImpl ?? fetch
  const token = await resolveClassroomToken(
    userId,
    [GOOGLE_CLASSROOM_COURSES_SCOPE],
    opts,
  )

  const res = await fetchImpl(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}`,
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    },
  )

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new ClassroomApiError(
        'CLASSROOM_SCOPE_REQUIRED',
        'Google Classroom rejected access. Reconnect Google Classroom permissions.',
      )
    }
    throw new ClassroomApiError(
      'CLASSROOM_API_ERROR',
      `Failed to fetch Google Classroom course (${res.status}).`,
    )
  }

  return mapCourse((await res.json()) as RawClassroomCourse)
}

/**
 * Creates a Google Classroom course as PROVISIONED (required on personal @gmail.com
 * accounts), then attempts to promote it to ACTIVE. If Google requires a 1-time
 * UI accept on consumer accounts (403 on PATCH), returns the PROVISIONED course
 * cleanly so the Lead can click "Open in Classroom".
 */
export async function createClassroomCourse(
  userId: string,
  input: {
    name: string
    section?: string | null
    descriptionHeading?: string | null
    description?: string | null
  },
  opts?: ClassroomCallOpts,
): Promise<ClassroomCourseSummary> {
  const fetchImpl = opts?.fetchImpl ?? fetch
  const token = await resolveClassroomToken(
    userId,
    [GOOGLE_CLASSROOM_COURSES_SCOPE],
    opts,
  )

  const createBody: Record<string, string> = {
    name: input.name,
    ownerId: 'me',
    courseState: 'PROVISIONED',
  }
  if (input.section) createBody.section = input.section
  if (input.descriptionHeading) createBody.descriptionHeading = input.descriptionHeading
  if (input.description) createBody.description = input.description

  const createRes = await fetchImpl('https://classroom.googleapis.com/v1/courses', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(createBody),
  })

  if (!createRes.ok) {
    if (createRes.status === 401 || createRes.status === 403) {
      throw new ClassroomApiError(
        'CLASSROOM_SCOPE_REQUIRED',
        'Google Classroom denied course creation. Verify Google Classroom API is enabled and permissions are granted.',
      )
    }
    const errText = await createRes.text().catch(() => '')
    console.error(`Google Classroom create error (${createRes.status}):`, errText)
    throw new ClassroomApiError(
      'CLASSROOM_API_ERROR',
      'Failed to create Google Classroom course.',
    )
  }

  const created = mapCourse((await createRes.json()) as RawClassroomCourse)

  // Best-effort promotion to ACTIVE; consumer @gmail.com may return 403 until owner clicks Accept in Classroom UI
  try {
    const activateRes = await fetchImpl(
      `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(created.id)}?updateMask=courseState`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ courseState: 'ACTIVE' }),
      },
    )
    if (activateRes.ok) {
      return mapCourse((await activateRes.json()) as RawClassroomCourse)
    }
  } catch {
    // Non-fatal: keep PROVISIONED course cleanly
  }

  return created
}

export async function updateClassroomCourse(
  userId: string,
  courseId: string,
  patch: {
    name?: string
    section?: string
    descriptionHeading?: string
    description?: string
    courseState?: 'ACTIVE' | 'ARCHIVED'
  },
  opts?: ClassroomCallOpts,
): Promise<ClassroomCourseSummary> {
  const fetchImpl = opts?.fetchImpl ?? fetch
  const token = await resolveClassroomToken(
    userId,
    [GOOGLE_CLASSROOM_COURSES_SCOPE],
    opts,
  )

  const body: Record<string, string> = {}
  const mask: string[] = []
  if (patch.name !== undefined) {
    body.name = patch.name
    mask.push('name')
  }
  if (patch.section !== undefined) {
    body.section = patch.section
    mask.push('section')
  }
  if (patch.descriptionHeading !== undefined) {
    body.descriptionHeading = patch.descriptionHeading
    mask.push('descriptionHeading')
  }
  if (patch.description !== undefined) {
    body.description = patch.description
    mask.push('description')
  }
  if (patch.courseState !== undefined) {
    body.courseState = patch.courseState
    mask.push('courseState')
  }

  if (mask.length === 0) {
    return getClassroomCourse(userId, courseId, opts)
  }

  const res = await fetchImpl(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}?updateMask=${encodeURIComponent(mask.join(','))}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    },
  )

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new ClassroomApiError(
        'CLASSROOM_SCOPE_REQUIRED',
        'Google Classroom rejected course update. Check permissions or course ownership.',
      )
    }
    throw new ClassroomApiError(
      'CLASSROOM_API_ERROR',
      `Failed to update Google Classroom course (${res.status}).`,
    )
  }

  return mapCourse((await res.json()) as RawClassroomCourse)
}

/**
 * Deletes a Google Classroom course. Classroom requires courses to be ARCHIVED
 * before deletion, so we archive first and then issue DELETE.
 */
export async function deleteClassroomCourse(
  userId: string,
  courseId: string,
  opts?: ClassroomCallOpts,
): Promise<{ deleted: boolean; alreadyGone?: boolean }> {
  const fetchImpl = opts?.fetchImpl ?? fetch
  const token = await resolveClassroomToken(
    userId,
    [GOOGLE_CLASSROOM_COURSES_SCOPE],
    opts,
  )

  // Archive first (non-fatal if already archived or already deleted)
  await fetchImpl(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}?updateMask=courseState`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ courseState: 'ARCHIVED' }),
    },
  ).catch(() => null)

  const res = await fetchImpl(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    },
  )

  if (res.status === 404) {
    return { deleted: true, alreadyGone: true }
  }

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new ClassroomApiError(
        'CLASSROOM_SCOPE_REQUIRED',
        'Google Classroom rejected course deletion. Reconnect Google Classroom permissions.',
      )
    }
    throw new ClassroomApiError(
      'CLASSROOM_API_ERROR',
      `Failed to delete Google Classroom course (${res.status}).`,
    )
  }

  return { deleted: true }
}

/**
 * Best-effort student invitation on member approval. Never throws so
 * cross-domain Workspace blocks or missing scopes never block QTC approvals.
 */
export async function inviteStudentToClassroom(
  {
    ownerUserId,
    courseId,
    studentEmail,
  }: {
    ownerUserId: string
    courseId: string
    studentEmail: string
  },
  opts?: ClassroomCallOpts,
): Promise<{ invited: boolean; alreadyInvited?: boolean; reason?: string }> {
  const fetchImpl = opts?.fetchImpl ?? fetch
  try {
    const token = await resolveClassroomToken(
      ownerUserId,
      [GOOGLE_CLASSROOM_ROSTERS_SCOPE],
      opts,
    )

    const res = await fetchImpl('https://classroom.googleapis.com/v1/invitations', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        courseId,
        userId: studentEmail.toLowerCase(),
        role: 'STUDENT',
      }),
    })

    if (res.status === 409) {
      return { invited: true, alreadyInvited: true }
    }
    if (!res.ok) {
      return {
        invited: false,
        reason: `Google Classroom invite skipped (HTTP ${res.status}); member can still join via Classroom link & class code.`,
      }
    }
    return { invited: true }
  } catch (err) {
    return {
      invited: false,
      reason:
        err instanceof Error
          ? err.message
          : 'Classroom invite skipped; member can join via unlocked Classroom link.',
    }
  }
}
