import type { Metadata } from 'next'
import { ArrowUpRight } from 'lucide-react'
import { PageFrame, Eyebrow, SectionHeading, SocialGrid, JoinBand } from '@/components/site-shell'
import { site, socials } from '@/lib/data'

export const metadata: Metadata = {
  title: 'Community · Quantum Technology Club',
  description:
    'Join the QTC community on Discord and follow Quantum Technology Club across social platforms for quantum computing events, resources, projects, and opportunities.',
}

const watchKeys = ['youtube', 'twitch', 'kick']
const followKeys = ['instagram', 'x', 'threads', 'facebook', 'tiktok']
const talkKeys = ['discord']

export default function CommunityPage() {
  const watchLinks = socials.filter((s) => watchKeys.includes(s.key))
  const followLinks = socials.filter((s) => followKeys.includes(s.key))
  const talkLinks = socials.filter((s) => talkKeys.includes(s.key))

  return (
    <PageFrame>
      <main className="community-page container">
        {/* ── Hero ── */}
        <div className="community-intro">
          <Eyebrow>QTC / Community</Eyebrow>
          <h1>
            Join the quantum
            <br />
            <em>community.</em>
          </h1>
          <p
            style={{
              color: 'var(--muted)',
              fontSize: 16,
              lineHeight: 1.6,
              maxWidth: 520,
              marginTop: 30,
            }}
          >
            QTC is building a space where students can ask questions, share
            resources, work on projects, discover opportunities, and participate
            in quantum technology events.
          </p>
        </div>

        {/* ── Discord CTA ── */}
        <section
          className="discord-block"
          style={{
            marginTop: 80,
            padding: 50,
            background: 'var(--card)',
            border: '1px solid var(--line)',
          }}
        >
          <Eyebrow>Talk</Eyebrow>
          <h2
            style={{
              marginTop: 20,
              fontSize: 'clamp(36px, 5vw, 56px)',
              letterSpacing: '-0.05em',
              fontWeight: 500,
              lineHeight: 0.94,
            }}
          >
            Discord
          </h2>
          <p
            style={{
              marginTop: 16,
              color: 'var(--muted)',
              fontSize: 14,
              lineHeight: 1.6,
              maxWidth: 440,
            }}
          >
            Meet other students, follow announcements, share resources, and
            participate in QTC activities.
          </p>
          <a
            className="button button-gold"
            href={site.discord}
            target="_blank"
            rel="noreferrer"
            style={{ marginTop: 28, display: 'inline-flex' }}
          >
            Join Discord
            <ArrowUpRight aria-hidden />
          </a>
        </section>

        {/* ── Social Channels ── */}
        <section style={{ marginTop: 80 }}>
          <SectionHeading eyebrow="Follow QTC" title="Find us everywhere" />

          <div className="social-categories">
            {/* Watch */}
            <div className="social-category">
              <h3
                style={{
                  fontSize: 12,
                  color: 'var(--muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.1em',
                  marginBottom: 16,
                }}
              >
                Watch
              </h3>
              <div className="social-category-links">
                {watchLinks.map((s) => (
                  <a
                    key={s.key}
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="social-link-row"
                  >
                    <span>{s.label}</span>
                    <ArrowUpRight aria-hidden />
                  </a>
                ))}
              </div>
            </div>

            {/* Follow */}
            <div className="social-category">
              <h3
                style={{
                  fontSize: 12,
                  color: 'var(--muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.1em',
                  marginBottom: 16,
                }}
              >
                Follow
              </h3>
              <div className="social-category-links">
                {followLinks.map((s) => (
                  <a
                    key={s.key}
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="social-link-row"
                  >
                    <span>{s.label}</span>
                    <ArrowUpRight aria-hidden />
                  </a>
                ))}
              </div>
            </div>

            {/* Talk */}
            <div className="social-category">
              <h3
                style={{
                  fontSize: 12,
                  color: 'var(--muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.1em',
                  marginBottom: 16,
                }}
              >
                Talk
              </h3>
              <div className="social-category-links">
                {talkLinks.map((s) => (
                  <a
                    key={s.key}
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="social-link-row"
                  >
                    <span>{s.label}</span>
                    <ArrowUpRight aria-hidden />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── Community Message ── */}
        <section
          style={{
            marginTop: 80,
            paddingTop: 50,
            borderTop: '1px solid var(--line)',
          }}
        >
          <div
            className="community-values"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: 30,
            }}
          >
            <div>
              <h3 style={{ fontSize: 18, fontWeight: 500, letterSpacing: '-0.03em' }}>
                Learn together
              </h3>
              <p style={{ marginTop: 8, color: 'var(--muted)', fontSize: 13, lineHeight: 1.5 }}>
                Workshops, study groups, and shared resources.
              </p>
            </div>
            <div>
              <h3 style={{ fontSize: 18, fontWeight: 500, letterSpacing: '-0.03em' }}>
                Share resources
              </h3>
              <p style={{ marginTop: 8, color: 'var(--muted)', fontSize: 13, lineHeight: 1.5 }}>
                Notes, papers, tools, and opportunities.
              </p>
            </div>
            <div>
              <h3 style={{ fontSize: 18, fontWeight: 500, letterSpacing: '-0.03em' }}>
                Build projects
              </h3>
              <p style={{ marginTop: 8, color: 'var(--muted)', fontSize: 13, lineHeight: 1.5 }}>
                Open-source experiments and collaborative work.
              </p>
            </div>
            <div>
              <h3 style={{ fontSize: 18, fontWeight: 500, letterSpacing: '-0.03em' }}>
                Discover opportunities
              </h3>
              <p style={{ marginTop: 8, color: 'var(--muted)', fontSize: 13, lineHeight: 1.5 }}>
                Events, internships, and research openings.
              </p>
            </div>
          </div>
        </section>

        {/* ── Join Band ── */}
        <JoinBand />
      </main>
    </PageFrame>
  )
}
