import { NextResponse } from 'next/server'
import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import { getServerSession, isClubAdmin } from '@/lib/auth'

const updateRoleSchema = z.object({
  role: z.enum(['admin', 'member']),
})

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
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

  const parsed = updateRoleSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid role.' }, { status: 400 })
  }

  if (id === session.user.id && parsed.data.role !== 'admin') {
    return NextResponse.json(
      { error: 'You cannot revoke your own Super Admin access.' },
      { status: 409 },
    )
  }

  await db
    .update(schema.user)
    .set({ role: parsed.data.role, updatedAt: new Date() })
    .where(eq(schema.user.id, id))

  return NextResponse.json({ ok: true })
}
