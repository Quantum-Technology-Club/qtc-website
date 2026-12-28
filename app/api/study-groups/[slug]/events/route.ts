import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { db, schema } from '@/db'
import { getServerSession } from '@/lib/auth'
import { assertSameOrigin } from '@/lib/security'
import { getStudyGroupDetail } from '@/lib/study-groups'

const createEventSchema = z.object({
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().min(5).max(800),
  eventType: z.enum(['sync', 'deadline', 'workshop', 'milestone']).default('sync'),
  startsAt: z.string().min(1),
  endsAt: z.string().min(1),
  location: z.string().trim().max(160).optional().or(z.literal('')),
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
  await db.insert(schema.studyGroupEvents).values({
    id,
    groupId: detail.id,
    title: parsed.data.title,
    description: parsed.data.description,
    eventType: parsed.data.eventType,
    startsAt,
    endsAt,
    location: parsed.data.location || null,
    createdById: session.user.id,
  })

  const refreshed = await getStudyGroupDetail(slug, session)
  return NextResponse.json({ id, group: refreshed }, { status: 201 })
}
