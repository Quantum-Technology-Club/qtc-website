import crypto from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import { GOOGLE_CALENDAR_SCOPE } from '@/lib/auth'

export class CalendarAuthError extends Error {
  code: 'GOOGLE_NOT_LINKED' | 'CALENDAR_SCOPE_REQUIRED' | 'TOKEN_REFRESH_FAILED'

  constructor(
    code: 'GOOGLE_NOT_LINKED' | 'CALENDAR_SCOPE_REQUIRED' | 'TOKEN_REFRESH_FAILED',
    message: string,
  ) {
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

export async function hasCalendarPermission(userId: string): Promise<boolean> {
  try {
    const acc = await getGoogleAccountForUser(userId)
    if (!acc || !acc.accessToken) return false
    const scope = acc.scope ?? ''
    return (
      scope.includes(GOOGLE_CALENDAR_SCOPE) ||
      scope.includes('https://www.googleapis.com/auth/calendar')
    )
  } catch {
    return false
  }
}

async function refreshGoogleAccessToken(refreshToken: string) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()
  if (!clientId || !clientSecret) {
    throw new CalendarAuthError(
      'TOKEN_REFRESH_FAILED',
      'Google OAuth credentials are not configured on the server.',
    )
  }

  const res = await fetch('https://oauth2.googleapis.com/token', {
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
      'Failed to refresh your Google Calendar access token. Please reconnect Google.',
    )
  }

  return (await res.json()) as {
    access_token: string
    expires_in: number
    scope?: string
  }
}

export async function getValidGoogleAccessToken(userId: string): Promise<string> {
  const acc = await getGoogleAccountForUser(userId)
  if (!acc || !acc.accessToken) {
    throw new CalendarAuthError(
      'GOOGLE_NOT_LINKED',
      'Connect your Google account to sync events to Google Calendar.',
    )
  }

  const scope = acc.scope ?? ''
  if (
    !scope.includes(GOOGLE_CALENDAR_SCOPE) &&
    !scope.includes('https://www.googleapis.com/auth/calendar')
  ) {
    throw new CalendarAuthError(
      'CALENDAR_SCOPE_REQUIRED',
      'Google Calendar permission is required. Reconnect Google and allow Calendar access.',
    )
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

  const refreshed = await refreshGoogleAccessToken(acc.refreshToken)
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

type GroupRef = {
  code: string
  slug: string
  title: string
  goal: string
  classroomUrl: string | null
  meetUrl: string | null
  discordUrl: string | null
}

type EventRef = {
  id: string
  title: string
  description: string
  eventType: string
  startsAt: Date
  endsAt: Date
  location: string | null
}

export async function syncStudyGroupEventToCalendar({
  userId,
  group,
  event,
}: {
  userId: string
  group: GroupRef
  event: EventRef
}): Promise<{ googleEventId: string; googleHtmlLink: string | null }> {
  const accessToken = await getValidGoogleAccessToken(userId)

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

  const body = {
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

  const existingRecord = existing[0]
  const endpoint = existingRecord
    ? `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(existingRecord.googleEventId)}`
    : 'https://www.googleapis.com/calendar/v3/calendars/primary/events'
  const method = existingRecord ? 'PATCH' : 'POST'

  const res = await fetch(endpoint, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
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
    throw new Error('Google Calendar sync failed. Please try again later.')
  }

  const created = (await res.json()) as { id: string; htmlLink?: string }
  const googleEventId = created.id
  const googleHtmlLink = created.htmlLink ?? null

  if (existingRecord) {
    await db
      .update(schema.calendarSyncRecords)
      .set({
        googleEventId,
        googleHtmlLink,
        syncedAt: new Date(),
      })
      .where(eq(schema.calendarSyncRecords.id, existingRecord.id))
  } else {
    await db.insert(schema.calendarSyncRecords).values({
      id: `csr_${crypto.randomUUID()}`,
      userId,
      groupEventId: event.id,
      googleEventId,
      googleHtmlLink,
      syncedAt: new Date(),
    })
  }

  return { googleEventId, googleHtmlLink }
}

export async function syncAllGroupEventsToCalendar({
  userId,
  group,
  events,
}: {
  userId: string
  group: GroupRef
  events: EventRef[]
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
