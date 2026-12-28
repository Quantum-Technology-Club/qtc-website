import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft, Shield } from 'lucide-react'
import { PageFrame } from '@/components/site-shell'
import { GoogleSignInButton } from '@/components/auth-button'
import { AdminDashboard } from '@/components/admin-dashboard'
import { getAdminOverview } from '@/lib/admin'
import {
  getServerSession,
  isClubAdmin,
  isGoogleOAuthConfigured,
} from '@/lib/auth'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Super Admin Studio · Quantum Technology Club',
  description: 'Manage club events, campus poles, study groups, applications, publications, and user roles.',
}

export default async function AdminPage() {
  const session = await getServerSession()
  const googleConfigured = isGoogleOAuthConfigured()
  const admin = Boolean(
    session && isClubAdmin(session.user.email, session.user.role),
  )

  if (!session || !admin) {
    return (
      <PageFrame googleConfigured={googleConfigured} isAdmin={false}>
        <main id="main-content" className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-5 py-20 text-center sm:px-8">
          <span className="grid h-14 w-14 place-items-center rounded-full border border-line bg-surface text-gold">
            <Shield className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-6 font-display text-4xl font-semibold tracking-tight text-ink">
            Super Admin Studio
          </h1>
          {!session ? (
            <>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
                Sign in with an authorized QTC administrator Google account to manage events, campus poles, study groups, applications, publications, and roles.
              </p>
              <div className="mt-7 flex justify-center">
                <GoogleSignInButton
                  callbackURL="/admin"
                  label="Sign in with Google"
                  googleConfigured={googleConfigured}
                  variant="ink"
                />
              </div>
            </>
          ) : (
            <div className="mt-4 rounded-2xl border border-line bg-surface p-6 text-left text-sm leading-relaxed text-ink-muted">
              <p className="font-medium text-ink">
                Access restricted for <span className="font-mono break-all">{session.user.email}</span>
              </p>
              <p className="mt-2">
                Your account does not currently have administrator permissions. Contact the QTC club administrators to request access.
              </p>
            </div>
          )}
          <Link
            href="/"
            className="mt-8 inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to home
          </Link>
        </main>
      </PageFrame>
    )
  }

  const overview = await getAdminOverview()

  return (
    <PageFrame googleConfigured={googleConfigured} isAdmin>
      <main id="main-content">
        <AdminDashboard
          initialOverview={overview}
          currentUserId={session.user.id}
          currentUserEmail={session.user.email}
        />
      </main>
    </PageFrame>
  )
}
