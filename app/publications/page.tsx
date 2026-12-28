import type { Metadata } from 'next'
import { PageFrame } from '@/components/site-shell'
import { PublicationsArchive } from '@/components/publications-archive'
import { isGoogleOAuthConfigured } from '@/lib/auth'
import { listAllPublications } from '@/lib/study-groups'

export const revalidate = 60

export const metadata: Metadata = {
  title: 'Publications & Archive · Quantum Technology Club',
  description:
    'Public archive of papers, preprints, seminar slides, annotated notes, code repositories, and achievements produced by QTC study groups across Algeria.',
}

export default async function PublicationsPage() {
  const items = await listAllPublications()
  return (
    <PageFrame googleConfigured={isGoogleOAuthConfigured()} isAdmin={false}>
      <main id="main-content">
        <PublicationsArchive items={items} />
      </main>
    </PageFrame>
  )
}
