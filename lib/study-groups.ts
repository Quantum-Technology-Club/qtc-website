import { and, asc, desc, eq, inArray } from 'drizzle-orm'
import { db, schema } from '@/db'
import type {
  GroupEventType,
  MembershipRole,
  MembershipStatus,
  PublicationType,
  SkillLevel,
  StudyGroupStatus,
} from '@/db/schema'
import { isClubAdmin, type SessionData } from '@/lib/auth'
import { getGrantedGoogleScopesForUser } from '@/lib/google-calendar'

export type StudyGroupCard = {
  id: string
  slug: string
  code: string
  title: string
  tagline: string
  goal: string
  topic: string
  skillLevel: SkillLevel
  status: StudyGroupStatus
  timeCommitment: string
  cohort: string
  maxMembers: number
  memberCount: number
  outputCount: number
  upcomingEventCount: number
  leadNames: string[]
  featuredOutputs: Array<{
    id: string
    title: string
    type: PublicationType
    url: string
  }>
}

export type StudyGroupDetail = {
  id: string
  slug: string
  code: string
  title: string
  tagline: string
  description: string
  goal: string
  topic: string
  skillLevel: SkillLevel
  status: StudyGroupStatus
  timeCommitment: string
  cohort: string
  maxMembers: number
  createdAt: string
  updatedAt: string
  members: Array<{
    id: string
    displayName: string
    avatarUrl: string | null
    discordHandle: string | null
    role: MembershipRole
    background: string | null
  }>
  outputs: Array<{
    id: string
    title: string
    type: PublicationType
    summary: string
    authors: string
    url: string
    venue: string | null
    publishedAt: string
    featured: boolean
    createdById: string | null
  }>
  events: Array<{
    id: string
    title: string
    description: string
    eventType: GroupEventType
    startsAt: string
    endsAt: string
    location: string | null
    googleCalendarSynced: boolean
    googleCalendarHtmlLink: string | null
    googleMeetLink: string | null
  }>
  viewer: {
    signedIn: boolean
    userId: string | null
    email: string | null
    name: string | null
    membershipStatus: 'none' | MembershipStatus
    membershipRole: MembershipRole | null
    canManage: boolean
    hasWorkspaceAccess: boolean
    hasGoogleCalendarLinked: boolean
    hasGoogleClassroomLinked: boolean
    hasGoogleMeetLinked: boolean
    calendarSyncedEvents: Record<string, { googleEventId: string; googleHtmlLink: string | null }>
  }
  // ONLY populated when viewer.hasWorkspaceAccess === true
  workspace: {
    classroomUrl: string | null
    classroomCourseId: string | null
    classroomEnrollmentCode: string | null
    classroomCourseState: string | null
    meetUrl: string | null
    meetSpaceName: string | null
    meetCode: string | null
    meetAccessType: string | null
    discordUrl: string | null
  } | null
  // ONLY populated when viewer.canManage === true
  pendingApplications: Array<{
    id: string
    displayName: string
    email: string
    avatarUrl: string | null
    discordHandle: string | null
    motivation: string | null
    background: string | null
    createdAt: string
  }>
  discordWebhookConfigured: boolean
}

export type PublicationItem = {
  id: string
  title: string
  type: PublicationType
  summary: string
  authors: string
  url: string
  venue: string | null
  publishedAt: string
  featured: boolean
  group: {
    id: string
    slug: string
    code: string
    title: string
    status: StudyGroupStatus
  }
}

export async function listStudyGroups(filters?: {
  status?: string | null
  topic?: string | null
  skillLevel?: string | null
  q?: string | null
}): Promise<StudyGroupCard[]> {
  try {
    const groups = await db
      .select({
        id: schema.studyGroups.id,
        slug: schema.studyGroups.slug,
        code: schema.studyGroups.code,
        title: schema.studyGroups.title,
        tagline: schema.studyGroups.tagline,
        goal: schema.studyGroups.goal,
        topic: schema.studyGroups.topic,
        skillLevel: schema.studyGroups.skillLevel,
        status: schema.studyGroups.status,
        timeCommitment: schema.studyGroups.timeCommitment,
        cohort: schema.studyGroups.cohort,
        maxMembers: schema.studyGroups.maxMembers,
      })
      .from(schema.studyGroups)
      .orderBy(asc(schema.studyGroups.code), desc(schema.studyGroups.createdAt))

    if (groups.length === 0) return []

    const groupIds = groups.map((g) => g.id)

    const [members, outputs, events] = await Promise.all([
      db
        .select({
          groupId: schema.studyGroupMembers.groupId,
          displayName: schema.studyGroupMembers.displayName,
          role: schema.studyGroupMembers.role,
          status: schema.studyGroupMembers.status,
        })
        .from(schema.studyGroupMembers)
        .where(
          and(
            inArray(schema.studyGroupMembers.groupId, groupIds),
            eq(schema.studyGroupMembers.status, 'approved'),
          ),
        ),
      db
        .select({
          id: schema.studyGroupOutputs.id,
          groupId: schema.studyGroupOutputs.groupId,
          title: schema.studyGroupOutputs.title,
          type: schema.studyGroupOutputs.type,
          url: schema.studyGroupOutputs.url,
          featured: schema.studyGroupOutputs.featured,
        })
        .from(schema.studyGroupOutputs)
        .where(inArray(schema.studyGroupOutputs.groupId, groupIds))
        .orderBy(desc(schema.studyGroupOutputs.featured), desc(schema.studyGroupOutputs.publishedAt)),
      db
        .select({
          groupId: schema.studyGroupEvents.groupId,
          startsAt: schema.studyGroupEvents.startsAt,
        })
        .from(schema.studyGroupEvents)
        .where(inArray(schema.studyGroupEvents.groupId, groupIds)),
    ])

    const now = Date.now()
    const mapped: StudyGroupCard[] = groups.map((g) => {
      const gMembers = members.filter((m) => m.groupId === g.id)
      const gOutputs = outputs.filter((o) => o.groupId === g.id)
      const gUpcoming = events.filter(
        (e) => e.groupId === g.id && new Date(e.startsAt).getTime() >= now - 86_400_000,
      )
      return {
        ...g,
        memberCount: gMembers.length,
        outputCount: gOutputs.length,
        upcomingEventCount: gUpcoming.length,
        leadNames: gMembers
          .filter((m) => m.role === 'lead')
          .map((m) => m.displayName),
        featuredOutputs: gOutputs.slice(0, 2).map((o) => ({
          id: o.id,
          title: o.title,
          type: o.type,
          url: o.url,
        })),
      }
    })

    const statusFilter = filters?.status?.trim().toLowerCase()
    const topicFilter = filters?.topic?.trim().toLowerCase()
    const levelFilter = filters?.skillLevel?.trim().toLowerCase()
    const query = filters?.q?.trim().toLowerCase()

    return mapped.filter((g) => {
      if (statusFilter && statusFilter !== 'all' && g.status !== statusFilter) {
        return false
      }
      if (
        topicFilter &&
        topicFilter !== 'all' &&
        !g.topic.toLowerCase().includes(topicFilter)
      ) {
        return false
      }
      if (levelFilter && levelFilter !== 'all' && g.skillLevel !== levelFilter) {
        return false
      }
      if (query) {
        const hay = `${g.title} ${g.tagline} ${g.goal} ${g.topic} ${g.code} ${g.leadNames.join(' ')}`.toLowerCase()
        if (!hay.includes(query)) return false
      }
      return true
    })
  } catch (err) {
    console.warn('listStudyGroups fallback:', err)
    return []
  }
}

export async function getStudyGroupDetail(
  slug: string,
  session: SessionData | null,
): Promise<StudyGroupDetail | null> {
  try {
    const groupRows = await db
      .select()
      .from(schema.studyGroups)
      .where(eq(schema.studyGroups.slug, slug))
      .limit(1)

    const group = groupRows[0]
    if (!group) return null

    const [allMembers, outputs, events] = await Promise.all([
      db
        .select()
        .from(schema.studyGroupMembers)
        .where(eq(schema.studyGroupMembers.groupId, group.id))
        .orderBy(asc(schema.studyGroupMembers.role), asc(schema.studyGroupMembers.createdAt)),
      db
        .select()
        .from(schema.studyGroupOutputs)
        .where(eq(schema.studyGroupOutputs.groupId, group.id))
        .orderBy(desc(schema.studyGroupOutputs.featured), desc(schema.studyGroupOutputs.publishedAt)),
      db
        .select()
        .from(schema.studyGroupEvents)
        .where(eq(schema.studyGroupEvents.groupId, group.id))
        .orderBy(asc(schema.studyGroupEvents.startsAt)),
    ])

    const viewerEmail = session?.user.email?.toLowerCase() ?? null
    const viewerEmailVerified = Boolean(session?.user.emailVerified)
    const viewerUserId = session?.user.id ?? null
    const admin = session ? isClubAdmin(session.user.email, session.user.role) : false

    const viewerMember = session
      ? allMembers.find(
          (m) =>
            (viewerUserId && m.userId === viewerUserId) ||
            (viewerEmailVerified && viewerEmail && m.email.toLowerCase() === viewerEmail),
        ) ?? null
      : null

    const isLead = Boolean(
      viewerMember &&
        viewerMember.status === 'approved' &&
        viewerMember.role === 'lead',
    )
    const isApproved = Boolean(viewerMember && viewerMember.status === 'approved')
    const canManage = admin || isLead
    const hasWorkspaceAccess = admin || isApproved

    let hasGoogleCalendarLinked = false
    let hasGoogleClassroomLinked = false
    let hasGoogleMeetLinked = false
    const calendarSyncedEvents: Record<
      string,
      { googleEventId: string; googleHtmlLink: string | null }
    > = {}

    if (viewerUserId) {
      const grantedScopes = await getGrantedGoogleScopesForUser(viewerUserId)
      hasGoogleCalendarLinked = grantedScopes.calendar
      hasGoogleClassroomLinked = grantedScopes.classroomCourses
      hasGoogleMeetLinked = grantedScopes.meetSpaces
      if (events.length > 0) {
        const records = await db
          .select()
          .from(schema.calendarSyncRecords)
          .where(
            and(
              eq(schema.calendarSyncRecords.userId, viewerUserId),
              inArray(
                schema.calendarSyncRecords.groupEventId,
                events.map((e) => e.id),
              ),
            ),
          )
        for (const r of records) {
          calendarSyncedEvents[r.groupEventId] = {
            googleEventId: r.googleEventId,
            googleHtmlLink: r.googleHtmlLink,
          }
        }
      }
    }

    const approvedMembers = allMembers
      .filter((m) => m.status === 'approved')
      .map((m) => ({
        id: m.id,
        displayName: m.displayName,
        avatarUrl: m.avatarUrl,
        discordHandle: m.discordHandle,
        role: m.role,
        background: m.background,
      }))

    const pendingApplications = canManage
      ? allMembers
          .filter((m) => m.status === 'pending')
          .map((m) => ({
            id: m.id,
            displayName: m.displayName,
            email: m.email,
            avatarUrl: m.avatarUrl,
            discordHandle: m.discordHandle,
            motivation: m.motivation,
            background: m.background,
            createdAt: m.createdAt.toISOString(),
          }))
      : []

    return {
      id: group.id,
      slug: group.slug,
      code: group.code,
      title: group.title,
      tagline: group.tagline,
      description: group.description,
      goal: group.goal,
      topic: group.topic,
      skillLevel: group.skillLevel,
      status: group.status,
      timeCommitment: group.timeCommitment,
      cohort: group.cohort,
      maxMembers: group.maxMembers,
      createdAt: group.createdAt.toISOString(),
      updatedAt: group.updatedAt.toISOString(),
      members: approvedMembers,
      outputs: outputs.map((o) => ({
        id: o.id,
        title: o.title,
        type: o.type,
        summary: o.summary,
        authors: o.authors,
        url: o.url,
        venue: o.venue,
        publishedAt: o.publishedAt.toISOString(),
        featured: o.featured,
        createdById: o.createdById,
      })),
      events: events.map((e) => ({
        id: e.id,
        title: e.title,
        description: e.description,
        eventType: e.eventType,
        startsAt: e.startsAt.toISOString(),
        endsAt: e.endsAt.toISOString(),
        location: e.location,
        googleCalendarSynced: Boolean(e.googleCalendarEventId),
        googleCalendarHtmlLink: hasWorkspaceAccess ? e.googleCalendarHtmlLink : null,
        googleMeetLink: hasWorkspaceAccess ? e.googleMeetLink : null,
      })),
      viewer: {
        signedIn: Boolean(session),
        userId: viewerUserId,
        email: session?.user.email ?? null,
        name: session?.user.name ?? null,
        membershipStatus: viewerMember ? viewerMember.status : 'none',
        membershipRole: viewerMember ? viewerMember.role : null,
        canManage,
        hasWorkspaceAccess,
        hasGoogleCalendarLinked,
        hasGoogleClassroomLinked,
        hasGoogleMeetLinked,
        calendarSyncedEvents,
      },
      // Strictly gated — null unless approved member, lead, or club admin
      workspace: hasWorkspaceAccess
        ? {
            classroomUrl: group.classroomUrl,
            classroomCourseId: group.classroomCourseId,
            classroomEnrollmentCode: group.classroomEnrollmentCode,
            classroomCourseState: group.classroomCourseState,
            meetUrl: group.meetUrl,
            meetSpaceName: group.meetSpaceName,
            meetCode: group.meetCode,
            meetAccessType: group.meetAccessType,
            discordUrl: group.discordUrl,
          }
        : null,
      pendingApplications,
      discordWebhookConfigured: canManage
        ? Boolean(group.discordWebhookUrl || process.env.DISCORD_WEBHOOK_URL)
        : false,
    }
  } catch (err) {
    console.warn('getStudyGroupDetail error:', err)
    return null
  }
}

export async function listAllPublications(filters?: {
  type?: string | null
  groupSlug?: string | null
  q?: string | null
  featuredOnly?: boolean
}): Promise<PublicationItem[]> {
  try {
    const rows = await db
      .select({
        id: schema.studyGroupOutputs.id,
        title: schema.studyGroupOutputs.title,
        type: schema.studyGroupOutputs.type,
        summary: schema.studyGroupOutputs.summary,
        authors: schema.studyGroupOutputs.authors,
        url: schema.studyGroupOutputs.url,
        venue: schema.studyGroupOutputs.venue,
        publishedAt: schema.studyGroupOutputs.publishedAt,
        featured: schema.studyGroupOutputs.featured,
        groupId: schema.studyGroups.id,
        groupSlug: schema.studyGroups.slug,
        groupCode: schema.studyGroups.code,
        groupTitle: schema.studyGroups.title,
        groupStatus: schema.studyGroups.status,
      })
      .from(schema.studyGroupOutputs)
      .innerJoin(
        schema.studyGroups,
        eq(schema.studyGroupOutputs.groupId, schema.studyGroups.id),
      )
      .orderBy(desc(schema.studyGroupOutputs.featured), desc(schema.studyGroupOutputs.publishedAt))

    const typeFilter = filters?.type?.trim().toLowerCase()
    const groupSlugFilter = filters?.groupSlug?.trim().toLowerCase()
    const query = filters?.q?.trim().toLowerCase()

    return rows
      .filter((r) => {
        if (filters?.featuredOnly && !r.featured) return false
        if (typeFilter && typeFilter !== 'all' && r.type !== typeFilter) return false
        if (
          groupSlugFilter &&
          groupSlugFilter !== 'all' &&
          r.groupSlug.toLowerCase() !== groupSlugFilter
        ) {
          return false
        }
        if (query) {
          const hay = `${r.title} ${r.summary} ${r.authors} ${r.venue ?? ''} ${r.groupTitle}`.toLowerCase()
          if (!hay.includes(query)) return false
        }
        return true
      })
      .map((r) => ({
        id: r.id,
        title: r.title,
        type: r.type,
        summary: r.summary,
        authors: r.authors,
        url: r.url,
        venue: r.venue,
        publishedAt: r.publishedAt.toISOString(),
        featured: r.featured,
        group: {
          id: r.groupId,
          slug: r.groupSlug,
          code: r.groupCode,
          title: r.groupTitle,
          status: r.groupStatus,
        },
      }))
  } catch (err) {
    console.warn('listAllPublications fallback:', err)
    return []
  }
}

export async function listActiveGroupLeads(): Promise<
  Array<{
    displayName: string
    background: string | null
    discordHandle: string | null
    groups: Array<{ slug: string; code: string; title: string }>
  }>
> {
  try {
    const rows = await db
      .select({
        displayName: schema.studyGroupMembers.displayName,
        email: schema.studyGroupMembers.email,
        background: schema.studyGroupMembers.background,
        discordHandle: schema.studyGroupMembers.discordHandle,
        slug: schema.studyGroups.slug,
        code: schema.studyGroups.code,
        title: schema.studyGroups.title,
      })
      .from(schema.studyGroupMembers)
      .innerJoin(
        schema.studyGroups,
        eq(schema.studyGroupMembers.groupId, schema.studyGroups.id),
      )
      .where(
        and(
          eq(schema.studyGroupMembers.role, 'lead'),
          eq(schema.studyGroupMembers.status, 'approved'),
        ),
      )
      .orderBy(asc(schema.studyGroups.code))

    const byEmail = new Map<
      string,
      {
        displayName: string
        background: string | null
        discordHandle: string | null
        groups: Array<{ slug: string; code: string; title: string }>
      }
    >()

    for (const r of rows) {
      const key = r.email.toLowerCase()
      const existing = byEmail.get(key)
      if (existing) {
        if (!existing.groups.some((g) => g.slug === r.slug)) {
          existing.groups.push({ slug: r.slug, code: r.code, title: r.title })
        }
      } else {
        byEmail.set(key, {
          displayName: r.displayName,
          background: r.background,
          discordHandle: r.discordHandle,
          groups: [{ slug: r.slug, code: r.code, title: r.title }],
        })
      }
    }

    return Array.from(byEmail.values())
  } catch {
    return []
  }
}
