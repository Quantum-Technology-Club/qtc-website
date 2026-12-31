import { GOOGLE_MEET_SPACE_SCOPE } from '@/lib/auth-helpers'
import {
  CalendarAuthError,
  getValidGoogleTokenForScopes,
} from '@/lib/google-calendar'

export type MeetErrorCode =
  | 'GOOGLE_NOT_LINKED'
  | 'MEET_SCOPE_REQUIRED'
  | 'TOKEN_REFRESH_FAILED'
  | 'MEET_API_ERROR'

export class MeetApiError extends Error {
  code: MeetErrorCode

  constructor(code: MeetErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

export type MeetAccessType = 'OPEN' | 'TRUSTED' | 'RESTRICTED'

export type MeetSpaceSummary = {
  name: string
  meetingUri: string
  meetingCode: string
  accessType: MeetAccessType
  activeConferenceRecord: string | null
}

type MeetCallOpts = {
  accessTokenOverride?: string
  fetchImpl?: typeof fetch
}

type RawMeetSpace = {
  name: string
  meetingUri?: string
  meetingCode?: string
  config?: {
    accessType?: MeetAccessType
  }
  activeConference?: {
    conferenceRecord?: string
  }
}

export function normalizeMeetSpaceName(nameOrCode: string): string {
  const cleaned = nameOrCode.trim().replace(/^\/+/, '')
  return cleaned.startsWith('spaces/') ? cleaned : `spaces/${cleaned}`
}

function mapMeetSpace(
  raw: RawMeetSpace,
  fallbackAccessType: MeetAccessType = 'TRUSTED',
): MeetSpaceSummary {
  const meetingCode =
    raw.meetingCode ??
    raw.meetingUri?.replace(/^https?:\/\/meet\.google\.com\//i, '').split('?')[0] ??
    raw.name.replace(/^spaces\//, '')
  return {
    name: raw.name,
    meetingUri: raw.meetingUri ?? `https://meet.google.com/${meetingCode}`,
    meetingCode,
    accessType: raw.config?.accessType ?? fallbackAccessType,
    activeConferenceRecord: raw.activeConference?.conferenceRecord ?? null,
  }
}

async function resolveMeetToken(
  userId: string,
  opts?: MeetCallOpts,
): Promise<string> {
  if (opts?.accessTokenOverride) return opts.accessTokenOverride
  try {
    return await getValidGoogleTokenForScopes(
      userId,
      [GOOGLE_MEET_SPACE_SCOPE],
      'MEET_SCOPE_REQUIRED',
      'Google Meet permission is required. Click "Connect Classroom & Meet" in Lead controls.',
      opts?.fetchImpl ?? fetch,
    )
  } catch (err) {
    if (err instanceof CalendarAuthError) {
      const mapped: MeetErrorCode =
        err.code === 'GOOGLE_NOT_LINKED'
          ? 'GOOGLE_NOT_LINKED'
          : err.code === 'TOKEN_REFRESH_FAILED'
            ? 'TOKEN_REFRESH_FAILED'
            : 'MEET_SCOPE_REQUIRED'
      throw new MeetApiError(mapped, err.message)
    }
    throw err
  }
}

export async function createMeetSpace(
  userId: string,
  input?: { accessType?: MeetAccessType },
  opts?: MeetCallOpts,
): Promise<MeetSpaceSummary> {
  const fetchImpl = opts?.fetchImpl ?? fetch
  const token = await resolveMeetToken(userId, opts)

  const body = input?.accessType ? { config: { accessType: input.accessType } } : {}
  const res = await fetchImpl('https://meet.googleapis.com/v2/spaces', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new MeetApiError(
        'MEET_SCOPE_REQUIRED',
        'Google Meet denied space creation. Verify Google Meet REST API is enabled and permissions are granted.',
      )
    }
    const errText = await res.text().catch(() => '')
    console.error(`Google Meet create space error (${res.status}):`, errText)
    throw new MeetApiError('MEET_API_ERROR', 'Failed to create Google Meet space.')
  }

  return mapMeetSpace(
    (await res.json()) as RawMeetSpace,
    input?.accessType ?? 'TRUSTED',
  )
}

export async function getMeetSpace(
  userId: string,
  spaceName: string,
  opts?: MeetCallOpts,
): Promise<MeetSpaceSummary> {
  const fetchImpl = opts?.fetchImpl ?? fetch
  const token = await resolveMeetToken(userId, opts)
  const normalized = normalizeMeetSpaceName(spaceName)

  const res = await fetchImpl(`https://meet.googleapis.com/v2/${normalized}`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  })

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new MeetApiError(
        'MEET_SCOPE_REQUIRED',
        'Google Meet rejected space read. Reconnect Google Meet permissions.',
      )
    }
    throw new MeetApiError(
      'MEET_API_ERROR',
      `Failed to fetch Google Meet space (${res.status}).`,
    )
  }

  return mapMeetSpace((await res.json()) as RawMeetSpace)
}

export async function updateMeetSpace(
  userId: string,
  spaceName: string,
  patch: { accessType: MeetAccessType },
  opts?: MeetCallOpts,
): Promise<MeetSpaceSummary> {
  const fetchImpl = opts?.fetchImpl ?? fetch
  const token = await resolveMeetToken(userId, opts)
  const normalized = normalizeMeetSpaceName(spaceName)

  const res = await fetchImpl(
    `https://meet.googleapis.com/v2/${normalized}?updateMask=config.accessType`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: normalized,
        config: { accessType: patch.accessType },
      }),
    },
  )

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new MeetApiError(
        'MEET_SCOPE_REQUIRED',
        'Google Meet rejected space update. Check permissions or space ownership.',
      )
    }
    throw new MeetApiError(
      'MEET_API_ERROR',
      `Failed to update Google Meet space (${res.status}).`,
    )
  }

  return mapMeetSpace((await res.json()) as RawMeetSpace, patch.accessType)
}

export async function endMeetActiveConference(
  userId: string,
  spaceName: string,
  opts?: MeetCallOpts,
): Promise<{ ended: boolean; noActiveConference?: boolean }> {
  const fetchImpl = opts?.fetchImpl ?? fetch
  const token = await resolveMeetToken(userId, opts)
  const normalized = normalizeMeetSpaceName(spaceName)

  const res = await fetchImpl(
    `https://meet.googleapis.com/v2/${normalized}:endActiveConference`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    },
  )

  if (res.status === 400 || res.status === 404) {
    return { ended: false, noActiveConference: true }
  }

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new MeetApiError(
        'MEET_SCOPE_REQUIRED',
        'Google Meet rejected ending the active conference.',
      )
    }
    throw new MeetApiError(
      'MEET_API_ERROR',
      `Failed to end active Meet conference (${res.status}).`,
    )
  }

  return { ended: true }
}
