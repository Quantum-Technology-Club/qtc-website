import { NextResponse } from 'next/server'
import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import { getServerSession } from '@/lib/auth'
import { assertSameOrigin } from '@/lib/security'
import { getStudyGroupDetail } from '@/lib/study-groups'
import {
  CalendarAuthError,
  syncAllGroupEventsToCalendar,
  syncStudyGroupEventToCalendar,
  unsyncMemberCalendarEvent,
} from '@/lib/google-calendar'

const syncBodySchema = z.object({
  eventId: z.string().trim().min(1).optional(),
})

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) return csrfError

  const { slug } = await context.params
  const session = await getServerSession()
  if (!session) {
    return NextResponse.json(
      { error: 'Sign in with Google to sync events to Google Calendar.' },
      { status: 401 },
    )
  }

  const detail = await getStudyGroupDetail(slug, session)
  if (!detail) {
    return NextResponse.json({ error: 'Study group not found.' }, { status: 404 })
  }
  if (!detail.viewer.hasWorkspaceAccess) {
    return NextResponse.json(
      { error: 'Only approved members and leads can sync private group sessions.' },
      { status: 403 },
    )
  }

  let parsedBody: { eventId?: string } = {}
  try {
    const raw = await request.json()
    const parsed = syncBodySchema.safeParse(raw)
    if (parsed.success) parsedBody = parsed.data
  } catch {
    // Allow empty body to sync all upcoming events
  }

  const [groupRow] = await db
    .select()
    .from(schema.studyGroups)
    .where(eq(schema.studyGroups.id, detail.id))
    .limit(1)

  if (!groupRow) {
    return NextResponse.json({ error: 'Study group not found.' }, { status: 404 })
  }

  const groupRef = {
    code: groupRow.code,
    slug: groupRow.slug,
    title: groupRow.title,
    goal: groupRow.goal,
    classroomUrl: groupRow.classroomUrl,
    meetUrl: groupRow.meetUrl,
    discordUrl: groupRow.discordUrl,
  }

  try {
    if (parsedBody.eventId) {
      const target = detail.events.find((e) => e.id === parsedBody.eventId)
      if (!target) {
        return NextResponse.json({ error: 'Event not found in this group.' }, { status: 404 })
      }
      const synced = await syncStudyGroupEventToCalendar({
        userId: session.user.id,
        group: groupRef,
        event: {
          ...target,
          startsAt: new Date(target.startsAt),
          endsAt: new Date(target.endsAt),
        },
      })
      const refreshed = await getStudyGroupDetail(slug, session)
      return NextResponse.json({ synced, group: refreshed })
    }

    const now = Date.now() - 86_400_000
    const upcoming = detail.events.filter((e) => new Date(e.startsAt).getTime() >= now)
    const results = await syncAllGroupEventsToCalendar({
      userId: session.user.id,
      group: groupRef,
      events: upcoming.map((e) => ({
        ...e,
        startsAt: new Date(e.startsAt),
        endsAt: new Date(e.endsAt),
      })),
    })

    const refreshed = await getStudyGroupDetail(slug, session)
    return NextResponse.json({ results, group: refreshed })
  } catch (err) {
    if (err instanceof CalendarAuthError) {
      return NextResponse.json(
        { code: err.code, error: err.message },
        { status: 403 },
      )
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Google Calendar sync failed.' },
      { status: 502 },
    )
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) return csrfError

  const { slug } = await context.params
  const session = await getServerSession()
  if (!session) {
    return NextResponse.json(
      { error: 'Sign in with Google to manage synced calendar events.' },
      { status: 401 },
    )
  }

  const detail = await getStudyGroupDetail(slug, session)
  if (!detail) {
    return NextResponse.json({ error: 'Study group not found.' }, { status: 404 })
  }
  if (!detail.viewer.hasWorkspaceAccess) {
    return NextResponse.json(
      { error: 'Only approved members and leads can manage synced calendar events.' },
      { status: 403 },
    )
  }

  let eventId = new URL(request.url).searchParams.get('eventId') || ''
  if (!eventId) {
    try {
      const raw = await request.json()
      const parsed = syncBodySchema.safeParse(raw)
      if (parsed.success && parsed.data.eventId) {
        eventId = parsed.data.eventId
      }
    } catch {
      // ignore empty body
    }
  }

  if (!eventId) {
    return NextResponse.json({ error: 'eventId is required.' }, { status: 400 })
  }

  try {
    const result = await unsyncMemberCalendarEvent({
      userId: session.user.id,
      groupEventId: eventId,
    })
    const refreshed = await getStudyGroupDetail(slug, session)
    return NextResponse.json({ ...result, group: refreshed })
  } catch (err) {
    if (err instanceof CalendarAuthError) {
      return NextResponse.json(
        { code: err.code, error: err.message },
        { status: 403 },
      )
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Failed to remove Google Calendar event.',
      },
      { status: 502 },
    )
  }
}
