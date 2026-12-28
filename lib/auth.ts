import { headers } from 'next/headers'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { nextCookies } from 'better-auth/next-js'
import { and, eq, isNull } from 'drizzle-orm'
import { db, schema } from '@/db'

export const GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events'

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

const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim()
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()

const authBaseUrl =
  process.env.BETTER_AUTH_URL?.trim() ||
  process.env.NEXT_PUBLIC_APP_URL?.trim() ||
  'http://localhost:3000'

function resolveAuthSecret(): string {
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

export const auth = betterAuth({
  baseURL: authBaseUrl,
  secret: resolveAuthSecret(),
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  user: {
    additionalFields: {
      role: {
        type: 'string',
        defaultValue: 'member',
        input: false,
      },
      discordHandle: {
        type: 'string',
        required: false,
      },
      affiliation: {
        type: 'string',
        required: false,
      },
    },
  },
  socialProviders:
    googleClientId && googleClientSecret
      ? {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
            accessType: 'offline',
            prompt: 'consent',
            includeGrantedScopes: true,
            scope: ['openid', 'email', 'profile', GOOGLE_CALENDAR_SCOPE],
          },
        }
      : {},
  trustedOrigins: [
    authBaseUrl,
    'https://quantum-tech-club.tech',
    'http://localhost:3000',
  ],
  plugins: [nextCookies()],
})

export type SessionData = {
  user: {
    id: string
    name: string
    email: string
    emailVerified?: boolean | null
    image?: string | null
    role?: string | null
    discordHandle?: string | null
    affiliation?: string | null
  }
  session: {
    id: string
    expiresAt: Date
  }
}

/**
 * Links any pre-seeded study group member records whose email matches the
 * signed-in user (where userId is still NULL).
 */
export async function syncMemberEmailLinks(
  userId: string,
  email: string,
  emailVerified?: boolean,
) {
  if (!emailVerified) return
  try {
    await db
      .update(schema.studyGroupMembers)
      .set({ userId })
      .where(
        and(
          eq(schema.studyGroupMembers.email, email.toLowerCase()),
          isNull(schema.studyGroupMembers.userId),
        ),
      )
  } catch {
    // Non-fatal; DB might be unavailable during build or cold start
  }
}

/**
 * Safe server-side session lookup for Server Components and Route Handlers.
 * Never throws if DB or auth env is unconfigured.
 */
export async function getServerSession(): Promise<SessionData | null> {
  try {
    const reqHeaders = await headers()
    const result = await auth.api.getSession({ headers: reqHeaders })
    if (!result?.user || !result?.session) return null
    await syncMemberEmailLinks(
      result.user.id,
      result.user.email,
      Boolean(result.user.emailVerified),
    )
    return result as unknown as SessionData
  } catch {
    return null
  }
}
