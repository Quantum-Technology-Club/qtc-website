import { asc, desc, eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import { getServerSession, isClubAdmin, type SessionData } from '@/lib/auth'
import { listAllEventsAdmin, type ClubEventItem } from '@/lib/events'
import { listAllPolesAdmin, type CampusPoleItem } from '@/lib/poles'
import type { PublicationType, SkillLevel, StudyGroupStatus } from '@/db/schema'

export type AdminStudyGroupRow = {
  id: string
  slug: string
  code: string
  title: string
  topic: string
  skillLevel: SkillLevel
  status: StudyGroupStatus
  cohort: string
  timeCommitment: string
  maxMembers: number
  classroomUrl: string | null
  meetUrl: string | null
  discordUrl: string | null
  discordWebhookConfigured: boolean
  approvedMemberCount: number
  pendingCount: number
  outputCount: number
}

export type AdminPendingApplication = {
  id: string
  groupId: string
  groupSlug: string
  groupCode: string
  groupTitle: string
  displayName: string
  email: string
  discordHandle: string | null
  background: string | null
  motivation: string | null
  createdAt: string
}

export type AdminPublicationRow = {
  id: string
  groupId: string
  groupSlug: string
  groupCode: string
  groupTitle: string
  title: string
  type: PublicationType
  authors: string
  venue: string | null
  url: string
  publishedAt: string
  featured: boolean
}

export type AdminUserRow = {
  id: string
  name: string
  email: string
  image: string | null
  role: string
  isEnvAdmin: boolean
  createdAt: string
}

export type AdminOverview = {
  events: ClubEventItem[]
  poles: CampusPoleItem[]
  groups: AdminStudyGroupRow[]
  pendingApplications: AdminPendingApplication[]
  publications: AdminPublicationRow[]
  users: AdminUserRow[]
}

export async function requireSuperAdmin(): Promise<{ session: SessionData } | null> {
  const session = await getServerSession()
  if (!session) return null
  if (!isClubAdmin(session.user.email, session.user.role)) return null
  return { session }
}

export async function getAdminOverview(): Promise<AdminOverview> {
  const [events, poles, groupsRaw, membersRaw, outputsRaw, usersRaw] = await Promise.all([
    listAllEventsAdmin(),
    listAllPolesAdmin(),
    db
      .select()
      .from(schema.studyGroups)
      .orderBy(asc(schema.studyGroups.code), desc(schema.studyGroups.createdAt)),
    db
      .select()
      .from(schema.studyGroupMembers)
      .orderBy(desc(schema.studyGroupMembers.createdAt)),
    db
      .select()
      .from(schema.studyGroupOutputs)
      .orderBy(desc(schema.studyGroupOutputs.publishedAt)),
    db.select().from(schema.user).orderBy(desc(schema.user.createdAt)),
  ])

  const groupMap = new Map(groupsRaw.map((g) => [g.id, g]))

  const groups: AdminStudyGroupRow[] = groupsRaw.map((g) => {
    const gm = membersRaw.filter((m) => m.groupId === g.id)
    const go = outputsRaw.filter((o) => o.groupId === g.id)
    return {
      id: g.id,
      slug: g.slug,
      code: g.code,
      title: g.title,
      topic: g.topic,
      skillLevel: g.skillLevel,
      status: g.status,
      cohort: g.cohort,
      timeCommitment: g.timeCommitment,
      maxMembers: g.maxMembers,
      classroomUrl: g.classroomUrl,
      meetUrl: g.meetUrl,
      discordUrl: g.discordUrl,
      discordWebhookConfigured: Boolean(g.discordWebhookUrl),
      approvedMemberCount: gm.filter((m) => m.status === 'approved').length,
      pendingCount: gm.filter((m) => m.status === 'pending').length,
      outputCount: go.length,
    }
  })

  const pendingApplications: AdminPendingApplication[] = membersRaw
    .filter((m) => m.status === 'pending')
    .map((m) => {
      const g = groupMap.get(m.groupId)
      return {
        id: m.id,
        groupId: m.groupId,
        groupSlug: g?.slug ?? '',
        groupCode: g?.code ?? '',
        groupTitle: g?.title ?? 'Study Group',
        displayName: m.displayName,
        email: m.email,
        discordHandle: m.discordHandle,
        background: m.background,
        motivation: m.motivation,
        createdAt: m.createdAt.toISOString(),
      }
    })

  const publications: AdminPublicationRow[] = outputsRaw.map((o) => {
    const g = groupMap.get(o.groupId)
    return {
      id: o.id,
      groupId: o.groupId,
      groupSlug: g?.slug ?? '',
      groupCode: g?.code ?? '',
      groupTitle: g?.title ?? 'Study Group',
      title: o.title,
      type: o.type,
      authors: o.authors,
      venue: o.venue,
      url: o.url,
      publishedAt: o.publishedAt.toISOString(),
      featured: o.featured,
    }
  })

  const envAdmins = (process.env.ADMIN_EMAILS ?? 'contact@quantum-tech-club.tech')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)

  const users: AdminUserRow[] = usersRaw.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    image: u.image,
    role: u.role,
    isEnvAdmin: envAdmins.includes(u.email.toLowerCase()),
    createdAt: u.createdAt.toISOString(),
  }))

  return { events, poles, groups, pendingApplications, publications, users }
}
