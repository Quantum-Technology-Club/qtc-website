import type { Metadata } from 'next'
import { ArrowUpRight } from 'lucide-react'
import { PageFrame, Eyebrow, SocialGrid, ArrowLink } from '@/components/site-shell'
import { site } from '@/lib/data'

export const metadata: Metadata = {
  title: 'Contact · Quantum Technology Club',
  description:
    'Contact Quantum Technology Club at USTHB for partnerships, events, research, community collaboration, sponsorship, and general inquiries.',
}

export default function ContactPage() {
  return (
    <PageFrame>
      <main className="contact-page container" style={{ paddingBottom: 60 }}>
        {/* ── Hero ── */}
        <div className="contact-intro">
          <Eyebrow>QTC / Contact</Eyebrow>
          <h1>
            Contact
            <br />
            <em>QTC.</em>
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
            For partnerships, speakers, university collaboration, events,
            sponsorship, media, or general questions, contact the QTC team.
          </p>
        </div>

        {/* ── Contact Grid ── */}
        <div
          className="contact-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 40,
            marginTop: 80,
          }}
        >
          {/* Left column */}
          <div>
            {/* Email block */}
            <div style={{ marginBottom: 50 }}>
              <Eyebrow>Email</Eyebrow>
              <a
                href={`mailto:${site.email}`}
                style={{
                  display: 'block',
                  marginTop: 16,
                  fontSize: 'clamp(18px, 2.5vw, 28px)',
                  fontWeight: 500,
                  letterSpacing: '-0.03em',
                  color: 'var(--foreground)',
                }}
              >
                {site.email}
              </a>
              <a
                className="button button-gold"
                href={`mailto:${site.email}`}
                style={{ marginTop: 20, display: 'inline-flex' }}
              >
                Send us an email
                <ArrowUpRight size={16} />
              </a>
            </div>

            {/* Location block */}
            <div style={{ marginBottom: 50 }}>
              <Eyebrow>Location</Eyebrow>
              <p
                style={{
                  marginTop: 16,
                  fontSize: 16,
                  color: 'var(--foreground)',
                }}
              >
                USTHB · Bab Ezzouar · Algiers, Algeria
              </p>
              <div style={{ marginTop: 12 }}>
                <ArrowLink href={site.maps} external>
                  Open in Google Maps
                </ArrowLink>
              </div>
            </div>
          </div>

          {/* Right column */}
          <div>
            {/* Discord block */}
            <div style={{ marginBottom: 50 }}>
              <Eyebrow>Community</Eyebrow>
              <p
                style={{
                  marginTop: 16,
                  fontSize: 15,
                  color: 'var(--muted)',
                  lineHeight: 1.6,
                  maxWidth: 380,
                }}
              >
                Join the QTC community on Discord for announcements, resources,
                and collaboration.
              </p>
              <a
                className="button button-gold"
                href={site.discord}
                target="_blank"
                rel="noreferrer"
                style={{ marginTop: 20, display: 'inline-flex' }}
              >
                Join Discord
                <ArrowUpRight size={16} />
              </a>
            </div>

            {/* Socials block */}
            <div>
              <Eyebrow>Social</Eyebrow>
              <div style={{ marginTop: 16 }}>
                <SocialGrid />
              </div>
            </div>
          </div>
        </div>
      </main>
    </PageFrame>
  )
}
