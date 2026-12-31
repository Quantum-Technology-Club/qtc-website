export const GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events'
export const GOOGLE_CLASSROOM_COURSES_SCOPE =
  'https://www.googleapis.com/auth/classroom.courses'
export const GOOGLE_CLASSROOM_ROSTERS_SCOPE =
  'https://www.googleapis.com/auth/classroom.rosters'
export const GOOGLE_MEET_SPACE_SCOPE =
  'https://www.googleapis.com/auth/meetings.space.created'

export const GOOGLE_WORKSPACE_LEAD_SCOPES = [
  'openid',
  'email',
  'profile',
  GOOGLE_CALENDAR_SCOPE,
  GOOGLE_CLASSROOM_COURSES_SCOPE,
  GOOGLE_CLASSROOM_ROSTERS_SCOPE,
  GOOGLE_MEET_SPACE_SCOPE,
]

export function parseGrantedGoogleScopes(scopeStr?: string | null): {
  calendar: boolean
  classroomCourses: boolean
  classroomRosters: boolean
  meetSpaces: boolean
} {
  const tokens = new Set(
    (scopeStr ?? '')
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean),
  )
  return {
    calendar:
      tokens.has(GOOGLE_CALENDAR_SCOPE) ||
      tokens.has('https://www.googleapis.com/auth/calendar'),
    classroomCourses: tokens.has(GOOGLE_CLASSROOM_COURSES_SCOPE),
    classroomRosters: tokens.has(GOOGLE_CLASSROOM_ROSTERS_SCOPE),
    meetSpaces: tokens.has(GOOGLE_MEET_SPACE_SCOPE),
  }
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim(),
  )
}

export function getAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? 'contact@quantum-tech-club.tech')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
}

export function isClubAdmin(email?: string | null, role?: string | null): boolean {
  if (role === 'admin') return true
  if (!email) return false
  return getAdminEmails().includes(email.toLowerCase())
}

export function resolveAuthSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET?.trim()
  if (secret) return secret
  if (
    process.env.NODE_ENV !== 'production' ||
    process.env.NEXT_PHASE === 'phase-production-build'
  ) {
    return 'dev-fallback-secret-change-in-production-32-chars'
  }
  throw new Error('BETTER_AUTH_SECRET must be set in production.')
}
