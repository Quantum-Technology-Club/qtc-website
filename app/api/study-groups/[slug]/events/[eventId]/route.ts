import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import { getServerSession } from '@/lib/auth'
import { getStudyGroupDetail } from '@/lib/study-groups'

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ slug: string; eventId: string }> },
) {
  const { slug, eventId } = await context.params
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
      { error: 'Only group leads or club admins can remove events.' },
      { status: 403 },
    )
  }

  await db
    .delete(schema.studyGroupEvents)
    .where(
      and(
        eq(schema.studyGroupEvents.id, eventId),
        eq(schema.studyGroupEvents.groupId, detail.id),
      ),
    )

  const refreshed = await getStudyGroupDetail(slug, session)
  return NextResponse.json({ group: refreshed })
}
