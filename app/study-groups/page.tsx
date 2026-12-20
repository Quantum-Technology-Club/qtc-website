import type { Metadata } from 'next'
import { PageFrame } from '@/components/site-shell'
import { StudyGroupsHub } from '@/components/study-groups-hub'
import { getServerSession, isClubAdmin, isGoogleOAuthConfigured } from '@/lib/auth'
import { listStudyGroups } from '@/lib/study-groups'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Study Groups · Quantum Technology Club',
  description:
    'Browse open, active, and finished quantum computing study groups at QTC. Apply with Google, unlock workspace links, sync Google Calendar, and explore published outputs.',
}

export default async function StudyGroupsPage() {
  const [groups, session] = await Promise.all([
    listStudyGroups(),
    getServerSession(),
  ])
  const googleConfigured = isGoogleOAuthConfigured()
  const isAdmin = Boolean(session && isClubAdmin(session.user.email, session.user.role))

  return (
    <PageFrame googleConfigured={googleConfigured} isAdmin={isAdmin}>
      <main id="main-content">
        <StudyGroupsHub
          initialGroups={groups}
          signedIn={Boolean(session)}
          googleConfigured={googleConfigured}
        />
      </main>
    </PageFrame>
  )
}
