import { NextResponse } from 'next/server'
import { z } from 'zod'
import { and, eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import { getServerSession } from '@/lib/auth'
import { assertSameOrigin } from '@/lib/security'
import { getStudyGroupDetail } from '@/lib/study-groups'
import { sendDiscordWelcomePing } from '@/lib/discord'
import { inviteStudentToClassroom } from '@/lib/google-classroom'

const updateMemberSchema = z.object({
  status: z.enum(['approved', 'rejected', 'pending']).optional(),
  role: z.enum(['lead', 'member']).optional(),
})

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string; memberId: string }> },
) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) return csrfError

  const { slug, memberId } = await context.params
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
      { error: 'Only group leads or club admins can manage members.' },
      { status: 403 },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 })
  }

  const parsed = updateMemberSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid membership update.' }, { status: 400 })
  }

  const memberRows = await db
    .select()
    .from(schema.studyGroupMembers)
    .where(
      and(
        eq(schema.studyGroupMembers.id, memberId),
        eq(schema.studyGroupMembers.groupId, detail.id),
      ),
    )
    .limit(1)

  const member = memberRows[0]
  if (!member) {
    return NextResponse.json({ error: 'Member record not found.' }, { status: 404 })
  }

  const prevStatus = member.status
  const updates: Partial<typeof schema.studyGroupMembers.$inferInsert> = {}
  if (parsed.data.status) {
    updates.status = parsed.data.status
    if (parsed.data.status === 'approved' && prevStatus !== 'approved') {
      updates.approvedAt = new Date()
    }
  }
  if (parsed.data.role) {
    updates.role = parsed.data.role
  }

  await db
    .update(schema.studyGroupMembers)
    .set(updates)
    .where(eq(schema.studyGroupMembers.id, member.id))

  let discordPing: { sent: boolean; reason?: string } | null = null
  let classroomInvite: {
    invited: boolean
    alreadyInvited?: boolean
    reason?: string
  } | null = null

  if (parsed.data.status === 'approved' && prevStatus !== 'approved') {
    const [groupRaw] = await db
      .select({
        discordWebhookUrl: schema.studyGroups.discordWebhookUrl,
        classroomCourseId: schema.studyGroups.classroomCourseId,
        classroomOwnerUserId: schema.studyGroups.classroomOwnerUserId,
      })
      .from(schema.studyGroups)
      .where(eq(schema.studyGroups.id, detail.id))
      .limit(1)

    discordPing = await sendDiscordWelcomePing({
      webhookUrl: groupRaw?.discordWebhookUrl,
      groupTitle: detail.title,
      groupSlug: detail.slug,
      memberName: member.displayName,
      discordHandle: member.discordHandle,
    })

    if (groupRaw?.classroomCourseId) {
      classroomInvite = await inviteStudentToClassroom({
        ownerUserId: groupRaw.classroomOwnerUserId || session.user.id,
        courseId: groupRaw.classroomCourseId,
        studentEmail: member.email,
      })
    }
  }

  const refreshed = await getStudyGroupDetail(slug, session)
  return NextResponse.json({ group: refreshed, discordPing, classroomInvite })
}
