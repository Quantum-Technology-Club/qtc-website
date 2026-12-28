import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import { getServerSession, isClubAdmin } from '@/lib/auth'
import { assertSameOrigin } from '@/lib/security'
import { listAllEventsAdmin } from '@/lib/events'

const optionalUrl = z
  .string()
  .trim()
  .url('Enter a valid URL')
  .refine((u) => u.startsWith('https://') || u.startsWith('http://'), {
    message: 'URL must use http:// or https://',
  })
  .nullable()
  .optional()
  .or(z.literal(''))

const updateEventSchema = z.object({
  title: z.string().trim().min(3).max(140).optional(),
  subtitle: z.string().trim().max(220).nullable().optional().or(z.literal('')),
  category: z.string().trim().min(2).max(60).optional(),
  status: z.enum(['draft', 'upcoming', 'past']).optional(),
  dateDisplay: z.string().trim().min(3).max(80).optional(),
  startsAt: z.string().optional(),
  endsAt: z.string().nullable().optional().or(z.literal('')),
  location: z.string().trim().min(2).max(140).optional(),
  description: z.string().trim().min(10).max(2000).optional(),
  externalUrl: optionalUrl,
  featured: z.boolean().optional(),
  published: z.boolean().optional(),
})

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) return csrfError

  const { id } = await context.params
  const session = await getServerSession()
  if (!session) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }
  if (!isClubAdmin(session.user.email, session.user.role)) {
    return NextResponse.json({ error: 'Super Admin access required.' }, { status: 403 })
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
  const updates: Partial<typeof schema.clubEvents.$inferInsert> = {
    updatedAt: new Date(),
  }
  if (d.title !== undefined) updates.title = d.title
  if (d.subtitle !== undefined) updates.subtitle = d.subtitle || null
  if (d.category !== undefined) updates.category = d.category
  if (d.status !== undefined) updates.status = d.status
  if (d.dateDisplay !== undefined) updates.dateDisplay = d.dateDisplay
  if (d.location !== undefined) updates.location = d.location
  if (d.description !== undefined) updates.description = d.description
  if (d.externalUrl !== undefined) updates.externalUrl = d.externalUrl || null
  if (d.featured !== undefined) updates.featured = d.featured
  if (d.published !== undefined) updates.published = d.published
  if (d.startsAt !== undefined) {
    const dt = new Date(d.startsAt)
    if (Number.isNaN(dt.getTime())) {
      return NextResponse.json({ error: 'Invalid start date.' }, { status: 400 })
    }
    updates.startsAt = dt
  }
  if (d.endsAt !== undefined) {
    if (!d.endsAt) {
      updates.endsAt = null
    } else {
      const dt = new Date(d.endsAt)
      if (Number.isNaN(dt.getTime())) {
        return NextResponse.json({ error: 'Invalid end date.' }, { status: 400 })
      }
      updates.endsAt = dt
    }
  }

  const result = await db
    .update(schema.clubEvents)
    .set(updates)
    .where(eq(schema.clubEvents.id, id))
    .returning({ id: schema.clubEvents.id })

  if (!result[0]) {
    return NextResponse.json({ error: 'Event not found.' }, { status: 404 })
  }

  const events = await listAllEventsAdmin()
  revalidatePath('/events')
  revalidatePath('/')
  return NextResponse.json({ events })
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) return csrfError

  const { id } = await context.params
  const session = await getServerSession()
  if (!session) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }
  if (!isClubAdmin(session.user.email, session.user.role)) {
    return NextResponse.json({ error: 'Super Admin access required.' }, { status: 403 })
  }

  const deleted = await db
    .delete(schema.clubEvents)
    .where(eq(schema.clubEvents.id, id))
    .returning({ id: schema.clubEvents.id })

  if (!deleted[0]) {
    return NextResponse.json({ error: 'Event not found.' }, { status: 404 })
  }

  const events = await listAllEventsAdmin()
  revalidatePath('/events')
  revalidatePath('/')
  return NextResponse.json({ events })
}
