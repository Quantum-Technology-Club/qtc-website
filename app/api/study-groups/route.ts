import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import { getServerSession } from '@/lib/auth'
import { isValidDiscordWebhookUrl } from '@/lib/discord'
import { assertSameOrigin } from '@/lib/security'
import { listStudyGroups } from '@/lib/study-groups'

const optionalUrl = z
  .string()
  .trim()
  .url('Enter a valid URL starting with https://')
  .refine((u) => u.startsWith('https://') || u.startsWith('http://'), {
    message: 'URL must use http:// or https://',
  })
  .optional()
  .or(z.literal(''))

const optionalDiscordWebhookUrl = z
  .string()
  .trim()
  .refine((u) => isValidDiscordWebhookUrl(u), {
    message: 'Enter a valid https://discord.com/api/webhooks/... URL',
  })
  .optional()
  .or(z.literal(''))

const createGroupSchema = z.object({
  title: z.string().trim().min(3).max(90),
  tagline: z.string().trim().min(10).max(180),
  description: z.string().trim().min(20).max(2400),
  goal: z.string().trim().min(15).max(800),
  topic: z.string().trim().min(2).max(80),
  skillLevel: z.enum(['beginner', 'intermediate', 'advanced', 'research']).default('intermediate'),
  status: z.enum(['open', 'closed', 'finished']).default('open'),
  timeCommitment: z.string().trim().min(3).max(80),
  cohort: z.string().trim().min(2).max(60).default('Winter 2026–27'),
  maxMembers: z.coerce.number().int().min(2).max(100).default(16),
  classroomUrl: optionalUrl,
  meetUrl: optionalUrl,
  discordUrl: optionalUrl,
  discordWebhookUrl: optionalDiscordWebhookUrl,
})

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const groups = await listStudyGroups({
    status: searchParams.get('status'),
    topic: searchParams.get('topic'),
    skillLevel: searchParams.get('skillLevel'),
    q: searchParams.get('q'),
  })
  return NextResponse.json({ groups })
}

export async function POST(request: Request) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) return csrfError

  const session = await getServerSession()
  if (!session) {
    return NextResponse.json(
      { error: 'Sign in with Google to launch a study group.' },
      { status: 401 },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 })
  }

  const parsed = createGroupSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Validation failed.',
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    )
  }

  const data = parsed.data
  const baseSlug = slugify(data.title) || `track-${Date.now()}`
  let slug = baseSlug
  const existing = await db
    .select({ id: schema.studyGroups.id })
    .from(schema.studyGroups)
    .where(eq(schema.studyGroups.slug, slug))
    .limit(1)
  if (existing[0]) {
    slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`
  }

  const allGroups = await db.select({ id: schema.studyGroups.id }).from(schema.studyGroups)
  const code = `Q${allGroups.length + 1}`
  const groupId = `sg_${crypto.randomUUID()}`

  await db.insert(schema.studyGroups).values({
    id: groupId,
    slug,
    code,
    title: data.title,
    tagline: data.tagline,
    description: data.description,
    goal: data.goal,
    topic: data.topic,
    skillLevel: data.skillLevel,
    status: data.status,
    timeCommitment: data.timeCommitment,
    cohort: data.cohort,
    maxMembers: data.maxMembers,
    classroomUrl: data.classroomUrl || null,
    meetUrl: data.meetUrl || null,
    discordUrl: data.discordUrl || null,
    discordWebhookUrl: data.discordWebhookUrl || null,
    createdById: session.user.id,
  })

  await db.insert(schema.studyGroupMembers).values({
    id: `sgm_${crypto.randomUUID()}`,
    groupId,
    userId: session.user.id,
    displayName: session.user.name,
    email: session.user.email.toLowerCase(),
    avatarUrl: session.user.image ?? null,
    discordHandle: session.user.discordHandle ?? null,
    role: 'lead',
    status: 'approved',
    background: session.user.affiliation ?? 'Study Group Lead · QTC',
    approvedAt: new Date(),
  })

  return NextResponse.json({ id: groupId, slug, code }, { status: 201 })
}
