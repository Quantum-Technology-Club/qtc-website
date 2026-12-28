import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { and, eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import { getServerSession } from '@/lib/auth'
import { assertSameOrigin } from '@/lib/security'

const applySchema = z.object({
  motivation: z.string().trim().min(15, 'Share a short note (15+ characters) on why you want to join.').max(1200),
  background: z.string().trim().min(5, 'Share your current level or study background.').max(300),
  discordHandle: z.string().trim().min(2).max(60),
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
      { error: 'Sign in with Google to apply to this study group.' },
      { status: 401 },
    )
  }

  const groupRows = await db
    .select()
    .from(schema.studyGroups)
    .where(eq(schema.studyGroups.slug, slug))
    .limit(1)
  const group = groupRows[0]
  if (!group) {
    return NextResponse.json({ error: 'Study group not found.' }, { status: 404 })
  }
  if (group.status !== 'open') {
    return NextResponse.json(
      { error: 'This study group is not currently accepting new applications.' },
      { status: 409 },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 })
  }

  const parsed = applySchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please complete all application fields.', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    )
  }

  const email = session.user.email.toLowerCase()
  const existingRows = await db
    .select()
    .from(schema.studyGroupMembers)
    .where(
      and(
        eq(schema.studyGroupMembers.groupId, group.id),
        eq(schema.studyGroupMembers.email, email),
      ),
    )
    .limit(1)

  const existing = existingRows[0]
  if (existing) {
    if (existing.status === 'approved') {
      return NextResponse.json(
        { error: 'You are already an approved member of this group.' },
        { status: 409 },
      )
    }
    if (existing.status === 'pending') {
      return NextResponse.json(
        { error: 'Your application is already pending review.' },
        { status: 409 },
      )
    }
    // Re-applying after rejection
    await db
      .update(schema.studyGroupMembers)
      .set({
        userId: session.user.id,
        status: 'pending',
        motivation: parsed.data.motivation,
        background: parsed.data.background,
        discordHandle: parsed.data.discordHandle,
      })
      .where(eq(schema.studyGroupMembers.id, existing.id))

    return NextResponse.json({ status: 'pending', id: existing.id })
  }

  const id = `sgm_${crypto.randomUUID()}`
  await db.insert(schema.studyGroupMembers).values({
    id,
    groupId: group.id,
    userId: session.user.id,
    displayName: session.user.name,
    email,
    avatarUrl: session.user.image ?? null,
    discordHandle: parsed.data.discordHandle,
    role: 'member',
    status: 'pending',
    motivation: parsed.data.motivation,
    background: parsed.data.background,
  })

  return NextResponse.json({ status: 'pending', id }, { status: 201 })
}
