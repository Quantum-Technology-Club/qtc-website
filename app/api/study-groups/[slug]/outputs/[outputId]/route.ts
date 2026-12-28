import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import { getServerSession } from '@/lib/auth'
import { assertSameOrigin } from '@/lib/security'
import { getStudyGroupDetail } from '@/lib/study-groups'

export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string; outputId: string }> },
) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) return csrfError

  const { slug, outputId } = await context.params
  const session = await getServerSession()
  if (!session) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }

  const detail = await getStudyGroupDetail(slug, session)
  if (!detail) {
    return NextResponse.json({ error: 'Study group not found.' }, { status: 404 })
  }
  if (!detail.viewer.hasWorkspaceAccess) {
    return NextResponse.json({ error: 'Not authorized to remove this output.' }, { status: 403 })
  }

  const target = detail.outputs.find((o) => o.id === outputId)
  if (!target) {
    if (!detail.viewer.canManage) {
      return NextResponse.json({ error: 'Not authorized to remove this output.' }, { status: 403 })
    }
    return NextResponse.json({ error: 'Output not found.' }, { status: 404 })
  }

  const isOwner = target.createdById && target.createdById === session.user.id
  if (!detail.viewer.canManage && !isOwner) {
    return NextResponse.json({ error: 'Not authorized to remove this output.' }, { status: 403 })
  }

  await db
    .delete(schema.studyGroupOutputs)
    .where(
      and(
        eq(schema.studyGroupOutputs.id, outputId),
        eq(schema.studyGroupOutputs.groupId, detail.id),
      ),
    )

  const refreshed = await getStudyGroupDetail(slug, session)
  revalidatePath('/publications')
  revalidatePath('/')
  return NextResponse.json({ group: refreshed })
}
