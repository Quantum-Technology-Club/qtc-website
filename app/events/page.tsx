import type { Metadata } from 'next'
import { PageFrame, Eyebrow, EventCard, JoinBand, SectionHeading, ArrowLink } from '@/components/site-shell'
import { QiskitFallFestCarousel } from '@/components/qiskit-fall-fest-carousel'
import { upcomingEvents, pastEvents } from '@/lib/data'

export const metadata: Metadata = {
  title: 'Events · Quantum Technology Club',
  description: 'Explore QTC workshops, talks, hackathons, community activities, and upcoming quantum technology events at USTHB.',
}

export default function EventsPage() {
  return (
    <PageFrame>
      <main className='archive-page container'>

        {/* ── Hero ── */}
        <div className='archive-intro'>
          <Eyebrow>QTC / Events</Eyebrow>
          <h1>Events</h1>
          <p>Learn. Experiment. Connect.</p>
        </div>

        {/* ── Upcoming Events ── */}
        <section className='events-preview' style={{ marginTop: 80 }}>
          <SectionHeading eyebrow='Upcoming' title='Qiskit Fall Fest 2026' />

          <QiskitFallFestCarousel />

          {upcomingEvents.length > 0 && (
            <>
              {upcomingEvents.map((event, i) => (
                <EventCard key={event.slug ?? i} event={event} featured={i === 0} />
              ))}

              <div className='center-link'>
                <ArrowLink href={upcomingEvents[0]?.url} external>
                  Explore Qiskit Fall Fest
                </ArrowLink>
              </div>
            </>
          )}
        </section>

        {/* ── Past Events ── */}
        <section style={{ marginTop: 80, paddingTop: 60, borderTop: '1px solid var(--line)' }}>
          <SectionHeading eyebrow='Past events' title='Archive' />

          {pastEvents.length === 0 ? (
            <div>
              <p style={{ color: 'var(--muted)', fontSize: 16, lineHeight: 1.6 }}>
                No past events published yet.
              </p>
              <p style={{ color: 'var(--muted)', fontSize: 13, marginTop: 12 }}>
                We are building the QTC archive. Verified workshops, talks, projects, and community
                events will appear here as they are published.
              </p>
            </div>
          ) : (
            <div className='archive-grid'>
              {pastEvents.map((event, i) => (
                <EventCard key={event.slug ?? i} event={event} />
              ))}
            </div>
          )}
        </section>

        {/* ── Join Band ── */}
        <JoinBand />

      </main>
    </PageFrame>
  )
}
