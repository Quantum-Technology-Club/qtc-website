import {
  pgTable,
  pgEnum,
  text,
  boolean,
  integer,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core'

/* ── Enums ────────────────────────────────────────────────────────── */
export const studyGroupStatusEnum = pgEnum('study_group_status', [
  'open',
  'closed',
  'finished',
])

export const skillLevelEnum = pgEnum('skill_level', [
  'beginner',
  'intermediate',
  'advanced',
  'research',
])

export const membershipRoleEnum = pgEnum('membership_role', ['lead', 'member'])

export const membershipStatusEnum = pgEnum('membership_status', [
  'pending',
  'approved',
  'rejected',
])

export const publicationTypeEnum = pgEnum('publication_type', [
  'publication',
  'preprint',
  'slides',
  'notes',
  'repository',
  'achievement',
])

export const groupEventTypeEnum = pgEnum('group_event_type', [
  'sync',
  'deadline',
  'workshop',
  'milestone',
])

export const clubEventStatusEnum = pgEnum('club_event_status', [
  'draft',
  'upcoming',
  'past',
])

export const poleStatusEnum = pgEnum('pole_status', [
  'establishing',
  'active',
  'planned',
])

/* ── Better Auth Core Tables ──────────────────────────────────────── */
export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  role: text('role').notNull().default('member'),
  discordHandle: text('discord_handle'),
  affiliation: text('affiliation'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expires_at').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at'),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

/* ── Study Groups Domain Tables ───────────────────────────────────── */
export const studyGroups = pgTable('study_groups', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  code: text('code').notNull(),
  title: text('title').notNull(),
  tagline: text('tagline').notNull(),
  description: text('description').notNull(),
  goal: text('goal').notNull(),
  topic: text('topic').notNull(),
  skillLevel: skillLevelEnum('skill_level').notNull().default('intermediate'),
  status: studyGroupStatusEnum('status').notNull().default('open'),
  timeCommitment: text('time_commitment').notNull(),
  cohort: text('cohort').notNull(),
  maxMembers: integer('max_members').notNull().default(16),
  // Workspace links — strictly gated to approved members, leads, and club admins
  classroomUrl: text('classroom_url'),
  classroomCourseId: text('classroom_course_id'),
  classroomEnrollmentCode: text('classroom_enrollment_code'),
  classroomCourseState: text('classroom_course_state'),
  classroomOwnerUserId: text('classroom_owner_user_id').references(() => user.id, {
    onDelete: 'set null',
  }),
  meetUrl: text('meet_url'),
  meetSpaceName: text('meet_space_name'),
  meetCode: text('meet_code'),
  meetAccessType: text('meet_access_type'),
  meetOwnerUserId: text('meet_owner_user_id').references(() => user.id, {
    onDelete: 'set null',
  }),
  discordUrl: text('discord_url'),
  discordWebhookUrl: text('discord_webhook_url'),
  createdById: text('created_by_id').references(() => user.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

export const studyGroupMembers = pgTable(
  'study_group_members',
  {
    id: text('id').primaryKey(),
    groupId: text('group_id')
      .notNull()
      .references(() => studyGroups.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
    displayName: text('display_name').notNull(),
    email: text('email').notNull(),
    avatarUrl: text('avatar_url'),
    discordHandle: text('discord_handle'),
    role: membershipRoleEnum('role').notNull().default('member'),
    status: membershipStatusEnum('status').notNull().default('pending'),
    motivation: text('motivation'),
    background: text('background'),
    approvedAt: timestamp('approved_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('sg_members_group_email_idx').on(table.groupId, table.email),
  ],
)

export const studyGroupOutputs = pgTable('study_group_outputs', {
  id: text('id').primaryKey(),
  groupId: text('group_id')
    .notNull()
    .references(() => studyGroups.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  type: publicationTypeEnum('type').notNull(),
  summary: text('summary').notNull(),
  authors: text('authors').notNull(),
  url: text('url').notNull(),
  venue: text('venue'),
  publishedAt: timestamp('published_at').notNull().defaultNow(),
  featured: boolean('featured').notNull().default(false),
  createdById: text('created_by_id').references(() => user.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const studyGroupEvents = pgTable('study_group_events', {
  id: text('id').primaryKey(),
  groupId: text('group_id')
    .notNull()
    .references(() => studyGroups.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description').notNull(),
  eventType: groupEventTypeEnum('event_type').notNull().default('sync'),
  startsAt: timestamp('starts_at').notNull(),
  endsAt: timestamp('ends_at').notNull(),
  location: text('location'),
  googleCalendarEventId: text('google_calendar_event_id'),
  googleCalendarHtmlLink: text('google_calendar_html_link'),
  googleMeetLink: text('google_meet_link'),
  calendarOwnerUserId: text('calendar_owner_user_id').references(() => user.id, {
    onDelete: 'set null',
  }),
  createdById: text('created_by_id').references(() => user.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const calendarSyncRecords = pgTable(
  'calendar_sync_records',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    groupEventId: text('group_event_id')
      .notNull()
      .references(() => studyGroupEvents.id, { onDelete: 'cascade' }),
    googleEventId: text('google_event_id').notNull(),
    googleHtmlLink: text('google_html_link'),
    syncedAt: timestamp('synced_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('cal_sync_user_event_idx').on(table.userId, table.groupEventId),
  ],
)

/* ── Club-Wide Events Table (Managed in Super Admin) ──────────────── */
export const clubEvents = pgTable('club_events', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  subtitle: text('subtitle'),
  category: text('category').notNull().default('Flagship Event'),
  status: clubEventStatusEnum('status').notNull().default('upcoming'),
  dateDisplay: text('date_display').notNull(),
  startsAt: timestamp('starts_at').notNull(),
  endsAt: timestamp('ends_at'),
  location: text('location').notNull(),
  description: text('description').notNull(),
  externalUrl: text('external_url'),
  featured: boolean('featured').notNull().default(false),
  published: boolean('published').notNull().default(true),
  createdById: text('created_by_id').references(() => user.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

/* ── Campus Poles / Chapters Table (Managed in Super Admin) ───────── */
export const campusPoles = pgTable('campus_poles', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  institution: text('institution').notNull(),
  city: text('city').notNull(),
  status: poleStatusEnum('status').notNull().default('establishing'),
  presidentName: text('president_name'),
  vicePresidentName: text('vice_president_name'),
  description: text('description').notNull(),
  mapsUrl: text('maps_url'),
  membershipFormUrl: text('membership_form_url'),
  membershipFormPublished: boolean('membership_form_published')
    .notNull()
    .default(false),
  published: boolean('published').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

/* ── Shared Types ─────────────────────────────────────────────────── */
export type StudyGroupStatus = (typeof studyGroupStatusEnum.enumValues)[number]
export type SkillLevel = (typeof skillLevelEnum.enumValues)[number]
export type MembershipRole = (typeof membershipRoleEnum.enumValues)[number]
export type MembershipStatus = (typeof membershipStatusEnum.enumValues)[number]
export type PublicationType = (typeof publicationTypeEnum.enumValues)[number]
export type GroupEventType = (typeof groupEventTypeEnum.enumValues)[number]
export type ClubEventStatus = (typeof clubEventStatusEnum.enumValues)[number]
export type PoleStatus = (typeof poleStatusEnum.enumValues)[number]
