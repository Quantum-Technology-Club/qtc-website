import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import { getServerSession } from '@/lib/auth'
import { assertSameOrigin } from '@/lib/security'
import { getStudyGroupDetail } from '@/lib/study-groups'
import {
  CalendarAuthError,
  createOrUpdateCanonicalCalendarEvent,
} from '@/lib/google-calendar'

const createEventSchema = z.object({
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().min(5).max(800),
  eventType: z.enum(['sync', 'deadline', 'workshop', 'milestone']).default('sync'),
  startsAt: z.string().min(1),
  endsAt: z.string().min(1),
  location: z.string().trim().max(160).optional().or(z.literal('')),
  syncToGoogleCalendar: z.boolean().optional(),
  createGoogleMeet: z.boolean().optional(),
})

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params
  const session = await getServerSession()
  const detail = await getStudyGroupDetail(slug, session)
  if (!detail) {
    return NextResponse.json({ error: 'Study group not found.' }, { status: 404 })
  }
  return NextResponse.json({ events: detail.events })
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) return csrfError

  const { slug } = await context.params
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
      { error: 'Only group leads or club admins can schedule sessions.' },
      { status: 403 },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 })
  }

  const parsed = createEventSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed.', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    )
  }

  const startsAt = new Date(parsed.data.startsAt)
  const endsAt = new Date(parsed.data.endsAt)
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
    return NextResponse.json({ error: 'Invalid start or end timestamp.' }, { status: 400 })
  }
  if (endsAt <= startsAt) {
    return NextResponse.json(
      { error: 'End time must be after start time.' },
      { status: 400 },
    )
  }

  const id = `sge_${crypto.randomUUID()}`
  let googleCalendarEventId: string | null = null
  let googleCalendarHtmlLink: string | null = null
  let googleMeetLink: string | null = null
  let calendarOwnerUserId: string | null = null

  if (parsed.data.syncToGoogleCalendar) {
    const [groupRow] = await db
      .select()
      .from(schema.studyGroups)
      .where(eq(schema.studyGroups.id, detail.id))
      .limit(1)

    if (groupRow) {
      try {
        const synced = await createOrUpdateCanonicalCalendarEvent({
          userId: session.user.id,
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
            id,
            title: parsed.data.title,
            description: parsed.data.description,
            eventType: parsed.data.eventType,
            startsAt,
            endsAt,
            location: parsed.data.location || null,
          },
          createMeet: Boolean(parsed.data.createGoogleMeet),
        })
        googleCalendarEventId = synced.googleEventId
        googleCalendarHtmlLink = synced.googleHtmlLink
        googleMeetLink = synced.googleMeetLink
        calendarOwnerUserId = session.user.id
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
                : 'Google Calendar event creation failed.',
          },
          { status: 502 },
        )
      }
    }
  }

  await db.insert(schema.studyGroupEvents).values({
    id,
    groupId: detail.id,
    title: parsed.data.title,
    description: parsed.data.description,
    eventType: parsed.data.eventType,
    startsAt,
    endsAt,
    location: parsed.data.location || googleMeetLink || null,
    googleCalendarEventId,
    googleCalendarHtmlLink,
    googleMeetLink,
    calendarOwnerUserId,
    createdById: session.user.id,
  })

  const refreshed = await getStudyGroupDetail(slug, session)
  return NextResponse.json({ id, group: refreshed }, { status: 201 })
}
