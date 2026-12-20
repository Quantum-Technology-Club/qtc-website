import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import { getServerSession, isClubAdmin } from '@/lib/auth'

export async function DELETE(
  _request: Request,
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

  await db.delete(schema.studyGroups).where(eq(schema.studyGroups.id, id))
  return NextResponse.json({ ok: true })
}
