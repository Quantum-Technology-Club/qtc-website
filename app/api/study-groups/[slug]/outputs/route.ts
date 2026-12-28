import crypto from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { db, schema } from '@/db'
import { getServerSession } from '@/lib/auth'
import { assertSameOrigin } from '@/lib/security'
import { getStudyGroupDetail } from '@/lib/study-groups'

const createOutputSchema = z.object({
  title: z.string().trim().min(3).max(160),
  type: z.enum(['publication', 'preprint', 'slides', 'notes', 'repository', 'achievement']),
  summary: z.string().trim().min(10).max(1000),
  authors: z.string().trim().min(2).max(240),
  url: z
    .string()
    .trim()
    .url('Enter a valid URL starting with https://')
    .refine((u) => u.startsWith('https://') || u.startsWith('http://'), {
      message: 'URL must use http:// or https://',
    }),
  venue: z.string().trim().max(120).optional().or(z.literal('')),
  publishedAt: z.string().optional(),
  featured: z.boolean().optional().default(false),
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
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }

  const detail = await getStudyGroupDetail(slug, session)
  if (!detail) {
    return NextResponse.json({ error: 'Study group not found.' }, { status: 404 })
  }
  if (!detail.viewer.hasWorkspaceAccess) {
    return NextResponse.json(
      { error: 'Only approved members or leads can publish outputs for this group.' },
      { status: 403 },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 })
  }

  const parsed = createOutputSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed.', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    )
  }

  const d = parsed.data
  const pubDate = d.publishedAt ? new Date(d.publishedAt) : new Date()
  const validPubDate = Number.isNaN(pubDate.getTime()) ? new Date() : pubDate

  const id = `sgo_${crypto.randomUUID()}`
  await db.insert(schema.studyGroupOutputs).values({
    id,
    groupId: detail.id,
    title: d.title,
    type: d.type,
    summary: d.summary,
    authors: d.authors,
    url: d.url,
    venue: d.venue || null,
    publishedAt: validPubDate,
    featured: detail.viewer.canManage ? Boolean(d.featured) : false,
    createdById: session.user.id,
  })

  const refreshed = await getStudyGroupDetail(slug, session)
  revalidatePath('/publications')
  revalidatePath('/')
  return NextResponse.json({ id, group: refreshed }, { status: 201 })
}
