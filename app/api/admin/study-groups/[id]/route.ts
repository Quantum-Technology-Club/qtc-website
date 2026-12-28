import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import { getServerSession, isClubAdmin } from '@/lib/auth'
import { assertSameOrigin } from '@/lib/security'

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
    .delete(schema.studyGroups)
    .where(eq(schema.studyGroups.id, id))
    .returning({ id: schema.studyGroups.id })

  if (!deleted[0]) {
    return NextResponse.json({ error: 'Study group not found.' }, { status: 404 })
  }

  revalidatePath('/study-groups')
  revalidatePath('/publications')
  revalidatePath('/')
  return NextResponse.json({ ok: true })
}
