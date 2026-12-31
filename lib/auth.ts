import { headers } from 'next/headers'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { nextCookies } from 'better-auth/next-js'
import { and, eq, isNull } from 'drizzle-orm'
import { db, schema } from '@/db'
import {
  GOOGLE_CALENDAR_SCOPE,
  GOOGLE_CLASSROOM_COURSES_SCOPE,
  GOOGLE_CLASSROOM_ROSTERS_SCOPE,
  GOOGLE_MEET_SPACE_SCOPE,
  GOOGLE_WORKSPACE_LEAD_SCOPES,
  getAdminEmails,
  isClubAdmin,
  isGoogleOAuthConfigured,
  parseGrantedGoogleScopes,
  resolveAuthSecret,
} from './auth-helpers'

export {
  GOOGLE_CALENDAR_SCOPE,
  GOOGLE_CLASSROOM_COURSES_SCOPE,
  GOOGLE_CLASSROOM_ROSTERS_SCOPE,
  GOOGLE_MEET_SPACE_SCOPE,
  GOOGLE_WORKSPACE_LEAD_SCOPES,
  getAdminEmails,
  isClubAdmin,
  isGoogleOAuthConfigured,
  parseGrantedGoogleScopes,
  resolveAuthSecret,
}

const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim()
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()

const authBaseUrl =
  process.env.BETTER_AUTH_URL?.trim() ||
  process.env.NEXT_PUBLIC_APP_URL?.trim() ||
  'http://localhost:3000'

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
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ['google'],
    },
  },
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
