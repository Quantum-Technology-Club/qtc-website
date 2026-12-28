import crypto from 'node:crypto'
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

const createEventSchema = z.object({
  title: z.string().trim().min(3).max(140),
  subtitle: z.string().trim().max(220).optional().or(z.literal('')),
  category: z.string().trim().min(2).max(60).default('Flagship Event'),
  status: z.enum(['draft', 'upcoming', 'past']).default('upcoming'),
  dateDisplay: z.string().trim().min(3).max(80),
  startsAt: z.string().min(1),
  endsAt: z.string().optional().nullable().or(z.literal('')),
  location: z.string().trim().min(2).max(140),
  description: z.string().trim().min(10).max(2000),
  externalUrl: optionalUrl,
  featured: z.boolean().optional().default(false),
  published: z.boolean().optional().default(true),
})

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
}

export async function POST(request: Request) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) return csrfError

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

  const parsed = createEventSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed.', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    )
  }

  const d = parsed.data
  const startsAt = new Date(d.startsAt)
  if (Number.isNaN(startsAt.getTime())) {
    return NextResponse.json({ error: 'Invalid start date.' }, { status: 400 })
  }
  const endsAt = d.endsAt ? new Date(d.endsAt) : null
  if (endsAt && Number.isNaN(endsAt.getTime())) {
    return NextResponse.json({ error: 'Invalid end date.' }, { status: 400 })
  }

  const baseSlug = slugify(d.title) || `event-${Date.now()}`
  let slug = baseSlug
  const existing = await db
    .select({ id: schema.clubEvents.id })
    .from(schema.clubEvents)
    .where(eq(schema.clubEvents.slug, slug))
    .limit(1)
  if (existing[0]) {
    slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`
  }

  const id = `ce_${crypto.randomUUID()}`
  await db.insert(schema.clubEvents).values({
    id,
    slug,
    title: d.title,
    subtitle: d.subtitle || null,
    category: d.category,
    status: d.status,
    dateDisplay: d.dateDisplay,
    startsAt,
    endsAt,
    location: d.location,
    description: d.description,
    externalUrl: d.externalUrl || null,
    featured: Boolean(d.featured),
    published: Boolean(d.published),
    createdById: session.user.id,
  })

  const events = await listAllEventsAdmin()
  revalidatePath('/events')
  revalidatePath('/')
  return NextResponse.json({ id, slug, events }, { status: 201 })
}
