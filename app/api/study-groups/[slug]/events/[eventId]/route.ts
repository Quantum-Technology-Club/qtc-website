import { NextResponse } from 'next/server'
import { z } from 'zod'
import { and, eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import { getServerSession } from '@/lib/auth'
import { assertSameOrigin } from '@/lib/security'
import { getStudyGroupDetail } from '@/lib/study-groups'
import {
  CalendarAuthError,
  createOrUpdateCanonicalCalendarEvent,
  deleteGoogleCalendarEvent,
  getGoogleCalendarEvent,
} from '@/lib/google-calendar'

const updateEventSchema = z.object({
  title: z.string().trim().min(3).max(140).optional(),
  description: z.string().trim().min(5).max(800).optional(),
  eventType: z.enum(['sync', 'deadline', 'workshop', 'milestone']).optional(),
  startsAt: z.string().min(1).optional(),
  endsAt: z.string().min(1).optional(),
  location: z.string().trim().max(160).nullable().optional().or(z.literal('')),
  syncToGoogleCalendar: z.boolean().optional(),
  createGoogleMeet: z.boolean().optional(),
})

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string; eventId: string }> },
) {
  const { slug, eventId } = await context.params
  const session = await getServerSession()
  const detail = await getStudyGroupDetail(slug, session)
  if (!detail) {
    return NextResponse.json({ error: 'Study group not found.' }, { status: 404 })
  }

  const [eventRow] = await db
    .select()
    .from(schema.studyGroupEvents)
    .where(
      and(
        eq(schema.studyGroupEvents.id, eventId),
        eq(schema.studyGroupEvents.groupId, detail.id),
      ),
    )
    .limit(1)

  if (!eventRow) {
    return NextResponse.json({ error: 'Event not found.' }, { status: 404 })
  }

  const { searchParams } = new URL(request.url)
  if (
    searchParams.get('refreshGoogle') === '1' &&
    detail.viewer.canManage &&
    session &&
    eventRow.googleCalendarEventId
  ) {
    try {
      const live = await getGoogleCalendarEvent({
        userId: eventRow.calendarOwnerUserId || session.user.id,
        googleEventId: eventRow.googleCalendarEventId,
      })
      const patch: Partial<typeof schema.studyGroupEvents.$inferInsert> = {}
      if (live.startsAt && !Number.isNaN(new Date(live.startsAt).getTime())) {
        patch.startsAt = new Date(live.startsAt)
      }
      if (live.endsAt && !Number.isNaN(new Date(live.endsAt).getTime())) {
        patch.endsAt = new Date(live.endsAt)
      }
      if (live.location !== null) patch.location = live.location
      if (live.htmlLink) patch.googleCalendarHtmlLink = live.htmlLink
      if (live.hangoutLink) patch.googleMeetLink = live.hangoutLink
      if (Object.keys(patch).length > 0) {
        await db
          .update(schema.studyGroupEvents)
          .set(patch)
          .where(eq(schema.studyGroupEvents.id, eventRow.id))
      }
    } catch (err) {
      if (err instanceof CalendarAuthError) {
        return NextResponse.json({ code: err.code, error: err.message }, { status: 403 })
      }
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Google Calendar refresh failed.' },
        { status: 502 },
      )
    }
  }

  const refreshed = await getStudyGroupDetail(slug, session)
  const event = refreshed?.events.find((e) => e.id === eventId) ?? null
  return NextResponse.json({ event, group: refreshed })
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string; eventId: string }> },
) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) return csrfError

  const { slug, eventId } = await context.params
  const session = await getServerSession()
  if (!session) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }

  const detail = await getStudyGroupDetail(slug, session)
  if (!detail) {
    return NextResponse.json({ error: 'Study group not found.' }, { status: 404 })
  }
  if (!detail.viewer.canManage) {
    return NextResponse.json(
      { error: 'Only group leads or club admins can update events.' },
      { status: 403 },
    )
  }

  const [existing] = await db
    .select()
    .from(schema.studyGroupEvents)
    .where(
      and(
        eq(schema.studyGroupEvents.id, eventId),
        eq(schema.studyGroupEvents.groupId, detail.id),
      ),
    )
    .limit(1)

  if (!existing) {
    return NextResponse.json({ error: 'Event not found.' }, { status: 404 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 })
  }

  const parsed = updateEventSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed.', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    )
  }

  const d = parsed.data
  const nextStartsAt = d.startsAt ? new Date(d.startsAt) : existing.startsAt
  const nextEndsAt = d.endsAt ? new Date(d.endsAt) : existing.endsAt
  if (Number.isNaN(nextStartsAt.getTime()) || Number.isNaN(nextEndsAt.getTime())) {
    return NextResponse.json({ error: 'Invalid start or end timestamp.' }, { status: 400 })
  }
  if (nextEndsAt <= nextStartsAt) {
    return NextResponse.json(
      { error: 'End time must be after start time.' },
      { status: 400 },
    )
  }

  const nextTitle = d.title ?? existing.title
  const nextDescription = d.description ?? existing.description
  const nextEventType = d.eventType ?? existing.eventType
  const nextLocation = d.location !== undefined ? d.location || null : existing.location

  let googleCalendarEventId = existing.googleCalendarEventId
  let googleCalendarHtmlLink = existing.googleCalendarHtmlLink
  let googleMeetLink = existing.googleMeetLink
  let calendarOwnerUserId = existing.calendarOwnerUserId

  if (existing.googleCalendarEventId || d.syncToGoogleCalendar) {
    const [groupRow] = await db
      .select()
      .from(schema.studyGroups)
      .where(eq(schema.studyGroups.id, detail.id))
      .limit(1)

    if (groupRow) {
      try {
        const synced = await createOrUpdateCanonicalCalendarEvent({
          userId: existing.calendarOwnerUserId || session.user.id,
          group: {
            code: groupRow.code,
            slug: groupRow.slug,
            title: groupRow.title,
            goal: groupRow.goal,
            classroomUrl: groupRow.classroomUrl,
            meetUrl: groupRow.meetUrl,
            discordUrl: groupRow.discordUrl,
          },
          event: {
            id: existing.id,
            title: nextTitle,
            description: nextDescription,
            eventType: nextEventType,
            startsAt: nextStartsAt,
            endsAt: nextEndsAt,
            location: nextLocation,
          },
          existingGoogleEventId: existing.googleCalendarEventId,
          createMeet: Boolean(d.createGoogleMeet && !existing.googleMeetLink),
        })
        googleCalendarEventId = synced.googleEventId
        googleCalendarHtmlLink = synced.googleHtmlLink
        if (synced.googleMeetLink) googleMeetLink = synced.googleMeetLink
        calendarOwnerUserId = existing.calendarOwnerUserId || session.user.id
      } catch (err) {
        if (d.syncToGoogleCalendar) {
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
                  : 'Google Calendar event update failed.',
            },
            { status: 502 },
          )
        }
      }
    }
  }

  await db
    .update(schema.studyGroupEvents)
    .set({
      title: nextTitle,
      description: nextDescription,
      eventType: nextEventType,
      startsAt: nextStartsAt,
      endsAt: nextEndsAt,
      location: nextLocation,
      googleCalendarEventId,
      googleCalendarHtmlLink,
      googleMeetLink,
      calendarOwnerUserId,
    })
    .where(eq(schema.studyGroupEvents.id, existing.id))

  const refreshed = await getStudyGroupDetail(slug, session)
  return NextResponse.json({ group: refreshed })
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string; eventId: string }> },
) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) return csrfError

  const { slug, eventId } = await context.params
  const session = await getServerSession()
  if (!session) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }

  const detail = await getStudyGroupDetail(slug, session)
  if (!detail) {
    return NextResponse.json({ error: 'Study group not found.' }, { status: 404 })
  }
  if (!detail.viewer.canManage) {
    return NextResponse.json(
      { error: 'Only group leads or club admins can remove events.' },
      { status: 403 },
    )
  }

  const [existing] = await db
    .select()
    .from(schema.studyGroupEvents)
    .where(
      and(
        eq(schema.studyGroupEvents.id, eventId),
        eq(schema.studyGroupEvents.groupId, detail.id),
      ),
    )
    .limit(1)

  if (!existing) {
    return NextResponse.json({ error: 'Event not found.' }, { status: 404 })
  }

  if (existing.googleCalendarEventId) {
    await deleteGoogleCalendarEvent({
      userId: existing.calendarOwnerUserId || session.user.id,
      googleEventId: existing.googleCalendarEventId,
    }).catch(() => null)
  }

  await db
    .delete(schema.studyGroupEvents)
    .where(
      and(
        eq(schema.studyGroupEvents.id, eventId),
        eq(schema.studyGroupEvents.groupId, detail.id),
      ),
    )

  const refreshed = await getStudyGroupDetail(slug, session)
  return NextResponse.json({ group: refreshed })
}
