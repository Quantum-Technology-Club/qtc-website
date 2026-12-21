import crypto from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import { getServerSession, isClubAdmin } from '@/lib/auth'
import { assertSameOrigin } from '@/lib/security'
import { listAllPolesAdmin } from '@/lib/poles'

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

const createPoleSchema = z.object({
  code: z.string().trim().min(1).max(10).optional(),
  name: z.string().trim().min(2).max(90),
  institution: z.string().trim().min(2).max(160),
  city: z.string().trim().min(2).max(100),
  status: z.enum(['establishing', 'active', 'planned']).default('establishing'),
  presidentName: z.string().trim().max(100).nullable().optional().or(z.literal('')),
  vicePresidentName: z.string().trim().max(100).nullable().optional().or(z.literal('')),
  description: z.string().trim().min(10).max(1000),
  mapsUrl: optionalUrl,
  membershipFormUrl: optionalUrl,
  membershipFormPublished: z.boolean().optional().default(false),
  published: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).max(1000).optional(),
})

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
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

  const parsed = createPoleSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed.', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    )
  }

  const d = parsed.data
  const baseSlug = slugify(d.name) || `pole-${Date.now()}`
  let slug = baseSlug
  const existing = await db
    .select({ id: schema.campusPoles.id })
    .from(schema.campusPoles)
    .where(eq(schema.campusPoles.slug, slug))
    .limit(1)
  if (existing[0]) {
    slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`
  }

  const allPoles = await db.select({ id: schema.campusPoles.id }).from(schema.campusPoles)
  const code = d.code || `P${allPoles.length + 1}`
  const id = `pole_${crypto.randomUUID()}`

  await db.insert(schema.campusPoles).values({
    id,
    slug,
    code,
    name: d.name,
    institution: d.institution,
    city: d.city,
    status: d.status,
    presidentName: d.presidentName || null,
    vicePresidentName: d.vicePresidentName || null,
    description: d.description,
    mapsUrl: d.mapsUrl || null,
    membershipFormUrl: d.membershipFormUrl || null,
    membershipFormPublished: Boolean(d.membershipFormPublished),
    published: Boolean(d.published),
    sortOrder: d.sortOrder ?? allPoles.length + 1,
  })

  const poles = await listAllPolesAdmin()
  revalidatePath('/team')
  revalidatePath('/contact')
  revalidatePath('/')
  return NextResponse.json({ id, slug, poles }, { status: 201 })
}
