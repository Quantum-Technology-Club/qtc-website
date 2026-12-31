import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { PageFrame } from '@/components/site-shell'
import { isGoogleOAuthConfigured } from '@/lib/auth'
import { site, socials } from '@/lib/data'

export const revalidate = 60

export const metadata: Metadata = {
  title: 'Community · Quantum Technology Club',
  description:
    'Join the QTC community on Discord and follow Quantum Technology Club across social platforms.',
}

const watchKeys = ['youtube', 'twitch', 'kick']
const followKeys = ['linkedin', 'instagram', 'x', 'threads', 'facebook', 'tiktok']

export default async function CommunityPage() {
  const watchLinks = socials.filter((s) => watchKeys.includes(s.key))
  const followLinks = socials.filter((s) => followKeys.includes(s.key))

  return (
    <PageFrame googleConfigured={isGoogleOAuthConfigured()} isAdmin={false}>
      <main id="main-content" className="bg-canvas pb-24">
        <section className="mx-auto max-w-[1320px] px-5 pt-16 sm:px-8 sm:pt-24">
          <h1 className="font-display text-5xl font-semibold leading-[0.94] tracking-[-0.045em] text-ink sm:text-7xl">
            Community
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
            One unified Discord server and one official social media presence shared across all QTC campus poles—USTHB, ESI Alger, and Constantine 2.
          </p>

          {/* Featured Discord card */}
          <div className="mt-12 grid items-center gap-8 rounded-[24px] border border-obsidian-line bg-obsidian p-8 text-obsidian-ink sm:p-12 md:grid-cols-[1.2fr_0.8fr]">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-gold-bright">
                Daily hub
              </p>
              <h2 className="mt-3 font-display text-4xl font-light tracking-[-0.03em] text-obsidian-ink sm:text-5xl">
                Discord server
              </h2>
              <p className="mt-4 max-w-lg text-sm leading-relaxed text-obsidian-muted sm:text-base">
                Every study group runs daily chat and quick Q&amp;A inside Discord alongside Google Classroom and Meet. Join the server to meet members and follow announcements.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 md:justify-end">
              <a
                href={site.discord}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-obsidian-ink px-6 py-3 text-sm font-medium text-obsidian transition-colors hover:bg-gold-bright"
              >
                Join Discord <ArrowUpRight className="h-4 w-4" />
              </a>
              <Link
                href="/study-groups"
                className="inline-flex items-center gap-2 rounded-full border border-obsidian-line px-6 py-3 text-sm font-medium text-obsidian-ink hover:border-obsidian-ink"
              >
                Study Groups
              </Link>
            </div>
          </div>

          {/* Channels 2-column directory (Discord is featured above) */}
          <div className="mt-16 grid items-start gap-6 md:grid-cols-2">
            {[
              { title: 'Watch', items: watchLinks },
              { title: 'Follow', items: followLinks },
            ].map((group) => (
              <div
                key={group.title}
                className="rounded-[22px] border border-line bg-surface p-6"
              >
                <h3 className="font-display text-xl font-medium text-ink">
                  {group.title}
                </h3>
                <div className="mt-4 divide-y divide-line">
                  {group.items.map((s) => (
                    <a
                      key={s.key}
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between py-3 text-sm text-ink-muted transition-colors hover:text-ink"
                    >
                      <span>{s.label}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </PageFrame>
  )
}
