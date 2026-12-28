import { NextResponse } from 'next/server'
import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import { getServerSession } from '@/lib/auth'
import { isValidDiscordWebhookUrl } from '@/lib/discord'
import { assertSameOrigin } from '@/lib/security'
import { getStudyGroupDetail } from '@/lib/study-groups'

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

const optionalDiscordWebhookUrl = z
  .string()
  .trim()
  .refine((u) => isValidDiscordWebhookUrl(u), {
    message: 'Enter a valid https://discord.com/api/webhooks/... URL',
  })
  .nullable()
  .optional()
  .or(z.literal(''))

const updateGroupSchema = z.object({
  title: z.string().trim().min(3).max(90).optional(),
  tagline: z.string().trim().min(10).max(180).optional(),
  description: z.string().trim().min(20).max(2400).optional(),
  goal: z.string().trim().min(15).max(800).optional(),
  topic: z.string().trim().min(2).max(80).optional(),
  skillLevel: z.enum(['beginner', 'intermediate', 'advanced', 'research']).optional(),
  status: z.enum(['open', 'closed', 'finished']).optional(),
  timeCommitment: z.string().trim().min(3).max(80).optional(),
  cohort: z.string().trim().min(2).max(60).optional(),
  maxMembers: z.coerce.number().int().min(2).max(100).optional(),
  classroomUrl: optionalUrl,
  meetUrl: optionalUrl,
  discordUrl: optionalUrl,
  discordWebhookUrl: optionalDiscordWebhookUrl,
})

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params
  const session = await getServerSession()
  const detail = await getStudyGroupDetail(slug, session)
  if (!detail) {
    return NextResponse.json({ error: 'Study group not found.' }, { status: 404 })
  }
  return NextResponse.json({ group: detail })
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) return csrfError

  const { slug } = await context.params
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
      { error: 'Only group leads or club admins can update this study group.' },
      { status: 403 },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 })
  }

  const parsed = updateGroupSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed.', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    )
  }

  const d = parsed.data
  const updates: Partial<typeof schema.studyGroups.$inferInsert> = {
    updatedAt: new Date(),
  }
  if (d.title !== undefined) updates.title = d.title
  if (d.tagline !== undefined) updates.tagline = d.tagline
  if (d.description !== undefined) updates.description = d.description
  if (d.goal !== undefined) updates.goal = d.goal
  if (d.topic !== undefined) updates.topic = d.topic
  if (d.skillLevel !== undefined) updates.skillLevel = d.skillLevel
  if (d.status !== undefined) updates.status = d.status
  if (d.timeCommitment !== undefined) updates.timeCommitment = d.timeCommitment
  if (d.cohort !== undefined) updates.cohort = d.cohort
  if (d.maxMembers !== undefined) updates.maxMembers = d.maxMembers
  if (d.classroomUrl !== undefined) updates.classroomUrl = d.classroomUrl || null
  if (d.meetUrl !== undefined) updates.meetUrl = d.meetUrl || null
  if (d.discordUrl !== undefined) updates.discordUrl = d.discordUrl || null
  if (d.discordWebhookUrl !== undefined) {
    updates.discordWebhookUrl = d.discordWebhookUrl || null
  }

  await db
    .update(schema.studyGroups)
    .set(updates)
    .where(eq(schema.studyGroups.id, detail.id))

  const updated = await getStudyGroupDetail(slug, session)
  return NextResponse.json({ group: updated })
}
