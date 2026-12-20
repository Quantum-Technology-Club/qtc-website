import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PageFrame } from '@/components/site-shell'
import { StudyGroupDetailView } from '@/components/study-group-detail'
import { getServerSession, isClubAdmin, isGoogleOAuthConfigured } from '@/lib/auth'
import { getStudyGroupDetail } from '@/lib/study-groups'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const detail = await getStudyGroupDetail(slug, null)
  if (!detail) {
    return { title: 'Study Group · Quantum Technology Club' }
  }
  return {
    title: `${detail.title} · QTC Study Groups`,
    description: detail.tagline,
  }
}

export default async function StudyGroupDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const session = await getServerSession()
  const detail = await getStudyGroupDetail(slug, session)

  if (!detail) {
    notFound()
  }

  const isAdmin = Boolean(session && isClubAdmin(session.user.email, session.user.role))

  return (
    <PageFrame googleConfigured={isGoogleOAuthConfigured()} isAdmin={isAdmin}>
      <main id="main-content">
        <StudyGroupDetailView
          initialGroup={detail}
          googleConfigured={isGoogleOAuthConfigured()}
        />
      </main>
    </PageFrame>
  )
}
