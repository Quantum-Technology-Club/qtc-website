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

const updatePoleSchema = z.object({
  code: z.string().trim().min(1).max(10).optional(),
  name: z.string().trim().min(2).max(90).optional(),
  institution: z.string().trim().min(2).max(160).optional(),
  city: z.string().trim().min(2).max(100).optional(),
  status: z.enum(['establishing', 'active', 'planned']).optional(),
  presidentName: z.string().trim().max(100).nullable().optional().or(z.literal('')),
  vicePresidentName: z.string().trim().max(100).nullable().optional().or(z.literal('')),
  description: z.string().trim().min(10).max(1000).optional(),
  mapsUrl: optionalUrl,
  membershipFormUrl: optionalUrl,
  membershipFormPublished: z.boolean().optional(),
  published: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).max(1000).optional(),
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

  const parsed = updatePoleSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed.', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    )
  }

  const d = parsed.data
  const updates: Partial<typeof schema.campusPoles.$inferInsert> = {
    updatedAt: new Date(),
  }
  if (d.code !== undefined) updates.code = d.code
  if (d.name !== undefined) updates.name = d.name
  if (d.institution !== undefined) updates.institution = d.institution
  if (d.city !== undefined) updates.city = d.city
  if (d.status !== undefined) updates.status = d.status
  if (d.presidentName !== undefined) updates.presidentName = d.presidentName || null
  if (d.vicePresidentName !== undefined) updates.vicePresidentName = d.vicePresidentName || null
  if (d.description !== undefined) updates.description = d.description
  if (d.mapsUrl !== undefined) updates.mapsUrl = d.mapsUrl || null
  if (d.membershipFormUrl !== undefined) updates.membershipFormUrl = d.membershipFormUrl || null
  if (d.membershipFormPublished !== undefined) updates.membershipFormPublished = d.membershipFormPublished
  if (d.published !== undefined) updates.published = d.published
  if (d.sortOrder !== undefined) updates.sortOrder = d.sortOrder

  const result = await db
    .update(schema.campusPoles)
    .set(updates)
    .where(eq(schema.campusPoles.id, id))
    .returning({ id: schema.campusPoles.id })

  if (!result[0]) {
    return NextResponse.json({ error: 'Pole not found.' }, { status: 404 })
  }

  const poles = await listAllPolesAdmin()
  revalidatePath('/team')
  revalidatePath('/contact')
  revalidatePath('/')
  return NextResponse.json({ poles })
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
    .delete(schema.campusPoles)
    .where(eq(schema.campusPoles.id, id))
    .returning({ id: schema.campusPoles.id })

  if (!deleted[0]) {
    return NextResponse.json({ error: 'Pole not found.' }, { status: 404 })
  }

  const poles = await listAllPolesAdmin()
  revalidatePath('/team')
  revalidatePath('/contact')
  revalidatePath('/')
  return NextResponse.json({ poles })
}
