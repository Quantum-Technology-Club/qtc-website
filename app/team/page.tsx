import type { Metadata } from 'next'
import { Eyebrow, JoinBand, PageFrame, SectionHeading, FounderCard, USTHBImage, ArrowLink } from '@/components/site-shell'
import { founders, members, site } from '@/lib/data'

export const metadata: Metadata = {
  title: 'The Team · Quantum Technology Club',
  description: 'Meet the founders behind Quantum Technology Club at USTHB, Algiers, and learn about the community\'s mission.',
}

export default function TeamPage() {
  return (
    <PageFrame>
      <main className='team-page container'>

        {/* Hero */}
        <div className='team-intro'>
          <div>
            <Eyebrow>QTC / The people</Eyebrow>
            <h1>
              Built by people
              <br />
              <em>exploring what comes next.</em>
            </h1>
          </div>
          <p>
            QTC was founded by two USTHB students working at the intersection of software engineering, quantum computing, research, and community building.
          </p>
        </div>

        {/* Founders section */}
        <section className='team-section'>
          <SectionHeading eyebrow='Founders' title='The people behind QTC' />
          <div className='founders-grid'>
            {founders.map((founder) => (
              <FounderCard key={founder.name} founder={founder} />
            ))}
          </div>
        </section>

        {/* Community Status */}
        <section style={{ marginTop: 100, paddingTop: 50, borderTop: '1px solid var(--line)' }}>
          <Eyebrow>Community</Eyebrow>
          <h2 style={{ marginTop: 20, fontSize: 'clamp(32px, 4vw, 50px)', letterSpacing: '-0.05em', fontWeight: 500 }}>
            The community is just getting started.
          </h2>
          <p style={{ marginTop: 16, color: 'var(--muted)', fontSize: 15, lineHeight: 1.6, maxWidth: 500 }}>
            Founding the community, one curious mind at a time.
          </p>
          {members.length > 0 && (
            <p style={{ marginTop: 20, fontSize: 14, color: 'var(--muted)' }}>
              {members.length} {members.length === 1 ? 'member' : 'members'} and counting.
            </p>
          )}
        </section>

        {/* USTHB section */}
        <section className='usthb-block'>
          <USTHBImage />
          <div>
            <Eyebrow>Rooted here</Eyebrow>
            <h2>
              Born at USTHB.
              <br />
              <em>Connected to the world.</em>
            </h2>
            <p>
              Quantum Technology Club is rooted at the University of Science and Technology Houari Boumediene in Bab Ezzouar, Algiers. The club is designed as an open community connecting students, researchers, builders, and quantum technology communities beyond the university.
            </p>
            <ArrowLink href={site.maps} external>Find us at USTHB</ArrowLink>
          </div>
        </section>

        <JoinBand />

      </main>
    </PageFrame>
  )
}
