import crypto from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import {
  GOOGLE_CALENDAR_SCOPE,
  parseGrantedGoogleScopes,
} from '@/lib/auth-helpers'

export type GoogleTokenErrorCode =
  | 'GOOGLE_NOT_LINKED'
  | 'CALENDAR_SCOPE_REQUIRED'
  | 'CLASSROOM_SCOPE_REQUIRED'
  | 'MEET_SCOPE_REQUIRED'
  | 'TOKEN_REFRESH_FAILED'

export class CalendarAuthError extends Error {
  code: GoogleTokenErrorCode

  constructor(code: GoogleTokenErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

export async function getGoogleAccountForUser(userId: string) {
  const rows = await db
    .select()
    .from(schema.account)
    .where(
      and(
        eq(schema.account.userId, userId),
        eq(schema.account.providerId, 'google'),
      ),
    )
    .limit(1)
  return rows[0] ?? null
}

export async function getGrantedGoogleScopesForUser(userId: string) {
  try {
    const acc = await getGoogleAccountForUser(userId)
    if (!acc || !acc.accessToken) {
      return {
        calendar: false,
        classroomCourses: false,
        classroomRosters: false,
        meetSpaces: false,
      }
    }
    return parseGrantedGoogleScopes(acc.scope)
  } catch {
    return {
      calendar: false,
      classroomCourses: false,
      classroomRosters: false,
      meetSpaces: false,
    }
  }
}

export async function hasCalendarPermission(userId: string): Promise<boolean> {
  const granted = await getGrantedGoogleScopesForUser(userId)
  return granted.calendar
}

async function refreshGoogleAccessToken(
  refreshToken: string,
  fetchImpl: typeof fetch = fetch,
) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()
  if (!clientId || !clientSecret) {
    throw new CalendarAuthError(
      'TOKEN_REFRESH_FAILED',
      'Google OAuth credentials are not configured on the server.',
    )
  }

  const res = await fetchImpl('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  })

  if (!res.ok) {
    throw new CalendarAuthError(
      'TOKEN_REFRESH_FAILED',
      'Failed to refresh your Google access token. Please reconnect Google.',
    )
  }

  return (await res.json()) as {
    access_token: string
    expires_in: number
    scope?: string
  }
}

export async function getValidGoogleTokenForScopes(
  userId: string,
  requiredScopes: string[],
  scopeErrorCode: GoogleTokenErrorCode = 'CALENDAR_SCOPE_REQUIRED',
  scopeErrorMessage = 'Additional Google permissions are required. Please reconnect Google.',
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const acc = await getGoogleAccountForUser(userId)
  if (!acc || !acc.accessToken) {
    throw new CalendarAuthError(
      'GOOGLE_NOT_LINKED',
      'Connect your Google account to manage Google Workspace resources.',
    )
  }

  const grantedTokens = new Set(
    (acc.scope ?? '')
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean),
  )

  for (const required of requiredScopes) {
    const satisfied =
      grantedTokens.has(required) ||
      (required === GOOGLE_CALENDAR_SCOPE &&
        grantedTokens.has('https://www.googleapis.com/auth/calendar'))
    if (!satisfied) {
      throw new CalendarAuthError(scopeErrorCode, scopeErrorMessage)
    }
  }

  const now = Date.now()
  const expiresAt = acc.accessTokenExpiresAt
    ? new Date(acc.accessTokenExpiresAt).getTime()
    : 0
  const isExpiring = expiresAt > 0 && now >= expiresAt - 60_000

  if (!isExpiring) {
    return acc.accessToken
  }

  if (!acc.refreshToken) {
    throw new CalendarAuthError(
      'TOKEN_REFRESH_FAILED',
      'Your Google session expired without a refresh token. Please reconnect Google.',
    )
  }

  const refreshed = await refreshGoogleAccessToken(acc.refreshToken, fetchImpl)
  await db
    .update(schema.account)
    .set({
      accessToken: refreshed.access_token,
      accessTokenExpiresAt: new Date(Date.now() + refreshed.expires_in * 1000),
      scope: refreshed.scope ?? acc.scope,
      updatedAt: new Date(),
    })
    .where(eq(schema.account.id, acc.id))

  return refreshed.access_token
}

export async function getValidGoogleAccessToken(
  userId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  return getValidGoogleTokenForScopes(
    userId,
    [GOOGLE_CALENDAR_SCOPE],
    'CALENDAR_SCOPE_REQUIRED',
    'Google Calendar permission is required. Reconnect Google and allow Calendar access.',
    fetchImpl,
  )
}

export type CalendarGroupRef = {
  code: string
  slug: string
  title: string
  goal: string
  classroomUrl: string | null
  meetUrl: string | null
  discordUrl: string | null
}

export type CalendarEventRef = {
  id: string
  title: string
  description: string
  eventType: string
  startsAt: Date
  endsAt: Date
  location: string | null
}

function buildCalendarEventPayload(
  group: CalendarGroupRef,
  event: CalendarEventRef,
  createMeet = false,
) {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || 'https://quantum-tech-club.tech'
  const groupPageUrl = `${baseUrl.replace(/\/$/, '')}/study-groups/${group.slug}`

  const lines = [
    event.description,
    '',
    `Track: ${group.code} · ${group.title}`,
    `Group Page: ${groupPageUrl}`,
  ]
  if (group.meetUrl) lines.push(`Google Meet: ${group.meetUrl}`)
  if (group.classroomUrl) lines.push(`Google Classroom: ${group.classroomUrl}`)
  if (group.discordUrl) lines.push(`Discord: ${group.discordUrl}`)

  const body: Record<string, unknown> = {
    summary: `[QTC · ${group.code}] ${event.title}`,
    description: lines.join('\n'),
    location: event.location || group.meetUrl || 'Quantum Technology Club · USTHB',
    start: { dateTime: new Date(event.startsAt).toISOString() },
    end: { dateTime: new Date(event.endsAt).toISOString() },
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: 60 },
        { method: 'popup', minutes: 15 },
      ],
    },
  }

  if (createMeet) {
    body.conferenceData = {
      createRequest: {
        requestId: `qtc-${crypto.randomUUID()}`,
        conferenceSolutionKey: { type: 'hangoutsMeet' },
      },
    }
  }

  return body
}

function extractMeetUriFromCalendarResponse(data: {
  hangoutLink?: string
  conferenceData?: {
    entryPoints?: Array<{ entryPointType?: string; uri?: string }>
  }
}): string | null {
  if (data.hangoutLink) return data.hangoutLink
  const videoEntry = data.conferenceData?.entryPoints?.find(
    (e) => e.entryPointType === 'video' && e.uri,
  )
  return videoEntry?.uri ?? null
}

export async function createOrUpdateCanonicalCalendarEvent({
  userId,
  group,
  event,
  existingGoogleEventId,
  createMeet = false,
  accessTokenOverride,
  fetchImpl = fetch,
}: {
  userId: string
  group: CalendarGroupRef
  event: CalendarEventRef
  existingGoogleEventId?: string | null
  createMeet?: boolean
  accessTokenOverride?: string
  fetchImpl?: typeof fetch
}): Promise<{
  googleEventId: string
  googleHtmlLink: string | null
  googleMeetLink: string | null
}> {
  const accessToken =
    accessTokenOverride ?? (await getValidGoogleAccessToken(userId, fetchImpl))

  const baseEndpoint = existingGoogleEventId
    ? `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(existingGoogleEventId)}`
    : 'https://www.googleapis.com/calendar/v3/calendars/primary/events'
  const endpoint = createMeet
    ? `${baseEndpoint}?conferenceDataVersion=1`
    : baseEndpoint
  const method = existingGoogleEventId ? 'PATCH' : 'POST'

  const res = await fetchImpl(endpoint, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(buildCalendarEventPayload(group, event, createMeet)),
  })

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new CalendarAuthError(
        'CALENDAR_SCOPE_REQUIRED',
        'Google Calendar rejected access. Reconnect Google and allow Calendar permissions.',
      )
    }
    const errText = await res.text().catch(() => '')
    console.error(`Google Calendar API error (${res.status}):`, errText)
    throw new Error('Google Calendar event request failed. Please try again later.')
  }

  const created = (await res.json()) as {
    id: string
    htmlLink?: string
    hangoutLink?: string
    conferenceData?: {
      entryPoints?: Array<{ entryPointType?: string; uri?: string }>
    }
  }

  return {
    googleEventId: created.id,
    googleHtmlLink: created.htmlLink ?? null,
    googleMeetLink: extractMeetUriFromCalendarResponse(created),
  }
}

export async function getGoogleCalendarEvent({
  userId,
  googleEventId,
  accessTokenOverride,
  fetchImpl = fetch,
}: {
  userId: string
  googleEventId: string
  accessTokenOverride?: string
  fetchImpl?: typeof fetch
}): Promise<{
  id: string
  summary: string | null
  description: string | null
  location: string | null
  startsAt: string | null
  endsAt: string | null
  htmlLink: string | null
  hangoutLink: string | null
  status: string | null
}> {
  const accessToken =
    accessTokenOverride ?? (await getValidGoogleAccessToken(userId, fetchImpl))

  const res = await fetchImpl(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(googleEventId)}`,
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  )

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new CalendarAuthError(
        'CALENDAR_SCOPE_REQUIRED',
        'Google Calendar rejected access. Reconnect Google and allow Calendar permissions.',
      )
    }
    throw new Error(`Failed to read Google Calendar event (${res.status}).`)
  }

  const data = (await res.json()) as {
    id: string
    summary?: string
    description?: string
    location?: string
    status?: string
    htmlLink?: string
    hangoutLink?: string
    conferenceData?: {
      entryPoints?: Array<{ entryPointType?: string; uri?: string }>
    }
    start?: { dateTime?: string; date?: string }
    end?: { dateTime?: string; date?: string }
  }

  return {
    id: data.id,
    summary: data.summary ?? null,
    description: data.description ?? null,
    location: data.location ?? null,
    startsAt: data.start?.dateTime ?? data.start?.date ?? null,
    endsAt: data.end?.dateTime ?? data.end?.date ?? null,
    htmlLink: data.htmlLink ?? null,
    hangoutLink: extractMeetUriFromCalendarResponse(data),
    status: data.status ?? null,
  }
}

export async function deleteGoogleCalendarEvent({
  userId,
  googleEventId,
  accessTokenOverride,
  fetchImpl = fetch,
}: {
  userId: string
  googleEventId: string
  accessTokenOverride?: string
  fetchImpl?: typeof fetch
}): Promise<{ deleted: boolean; alreadyGone?: boolean }> {
  const accessToken =
    accessTokenOverride ?? (await getValidGoogleAccessToken(userId, fetchImpl))

  const res = await fetchImpl(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(googleEventId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  )

  if (res.status === 404 || res.status === 410) {
    return { deleted: true, alreadyGone: true }
  }

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new CalendarAuthError(
        'CALENDAR_SCOPE_REQUIRED',
        'Google Calendar rejected access. Reconnect Google and allow Calendar permissions.',
      )
    }
    throw new Error(`Failed to delete Google Calendar event (${res.status}).`)
  }

  return { deleted: true }
}

export async function unsyncMemberCalendarEvent({
  userId,
  groupEventId,
  fetchImpl = fetch,
}: {
  userId: string
  groupEventId: string
  fetchImpl?: typeof fetch
}): Promise<{ removed: boolean }> {
  const existing = await db
    .select()
    .from(schema.calendarSyncRecords)
    .where(
      and(
        eq(schema.calendarSyncRecords.userId, userId),
        eq(schema.calendarSyncRecords.groupEventId, groupEventId),
      ),
    )
    .limit(1)

  const record = existing[0]
  if (!record) return { removed: false }

  await deleteGoogleCalendarEvent({
    userId,
    googleEventId: record.googleEventId,
    fetchImpl,
  })

  await db
    .delete(schema.calendarSyncRecords)
    .where(eq(schema.calendarSyncRecords.id, record.id))

  return { removed: true }
}

export async function syncStudyGroupEventToCalendar({
  userId,
  group,
  event,
}: {
  userId: string
  group: CalendarGroupRef
  event: CalendarEventRef
}): Promise<{ googleEventId: string; googleHtmlLink: string | null }> {
  const existing = await db
    .select()
    .from(schema.calendarSyncRecords)
    .where(
      and(
        eq(schema.calendarSyncRecords.userId, userId),
        eq(schema.calendarSyncRecords.groupEventId, event.id),
      ),
    )
    .limit(1)

  const existingRecord = existing[0]
  const synced = await createOrUpdateCanonicalCalendarEvent({
    userId,
    group,
    event,
    existingGoogleEventId: existingRecord?.googleEventId ?? null,
    createMeet: false,
  })

  if (existingRecord) {
    await db
      .update(schema.calendarSyncRecords)
      .set({
        googleEventId: synced.googleEventId,
        googleHtmlLink: synced.googleHtmlLink,
        syncedAt: new Date(),
      })
      .where(eq(schema.calendarSyncRecords.id, existingRecord.id))
  } else {
    await db.insert(schema.calendarSyncRecords).values({
      id: `csr_${crypto.randomUUID()}`,
      userId,
      groupEventId: event.id,
      googleEventId: synced.googleEventId,
      googleHtmlLink: synced.googleHtmlLink,
      syncedAt: new Date(),
    })
  }

  return {
    googleEventId: synced.googleEventId,
    googleHtmlLink: synced.googleHtmlLink,
  }
}

export async function syncAllGroupEventsToCalendar({
  userId,
  group,
  events,
}: {
  userId: string
  group: CalendarGroupRef
  events: CalendarEventRef[]
}) {
  const results: Array<{
    groupEventId: string
    googleEventId?: string
    googleHtmlLink?: string | null
    ok: boolean
    error?: string
  }> = []

  for (const event of events) {
    try {
      const synced = await syncStudyGroupEventToCalendar({ userId, group, event })
      results.push({
        groupEventId: event.id,
        googleEventId: synced.googleEventId,
        googleHtmlLink: synced.googleHtmlLink,
        ok: true,
      })
    } catch (err) {
      if (err instanceof CalendarAuthError) {
        throw err
      }
      results.push({
        groupEventId: event.id,
        ok: false,
        error: err instanceof Error ? err.message : 'Sync failed',
      })
    }
  }

  return results
}
