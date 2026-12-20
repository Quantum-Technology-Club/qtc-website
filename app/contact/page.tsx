import type { Metadata } from 'next'
import { ArrowUpRight, MapPin } from 'lucide-react'
import { PageFrame, SocialGrid } from '@/components/site-shell'
import { isGoogleOAuthConfigured } from '@/lib/auth'
import { site } from '@/lib/data'
import { listPublicPoles } from '@/lib/poles'

export const revalidate = 60

export const metadata: Metadata = {
  title: 'Contact · Quantum Technology Club',
  description:
    'Contact Quantum Technology Club across our campus poles (USTHB, ESI Alger, Constantine 2) for partnerships, events, research, and collaboration.',
}

export default async function ContactPage() {
  const poles = await listPublicPoles()

  return (
    <PageFrame googleConfigured={isGoogleOAuthConfigured()} isAdmin={false}>
      <main id="main-content" className="bg-canvas pb-24">
        <section className="mx-auto max-w-[1320px] px-5 pt-16 sm:px-8 sm:pt-24">
          <h1 className="font-display text-5xl font-semibold leading-[0.94] tracking-[-0.045em] text-ink sm:text-7xl">
            Contact QTC
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-muted sm:text-lg">
            One centralized contact point for partnerships, speakers, multi-campus events, research collaboration, and media inquiries.
          </p>

          <div className="mt-14 grid gap-6 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col justify-between rounded-[22px] border border-line bg-surface p-6 sm:p-8">
              <div className="min-w-0">
                <h2 className="font-mono text-[11px] font-normal uppercase tracking-[0.14em] text-ink-muted">
                  Email
                </h2>
                <a
                  href={`mailto:${site.email}`}
                  className="mt-3 block break-all font-display text-[clamp(0.95rem,4.3vw,1.5rem)] font-medium tracking-tight text-ink hover:text-gold sm:break-normal sm:text-2xl lg:text-[22px] xl:text-[26px]"
                >
                  {site.email}
                </a>
                <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                  We respond to research proposals, speaking invitations, campus chapter inquiries, and collaboration requests.
                </p>
              </div>
              <a
                href={`mailto:${site.email}`}
                className="mt-8 inline-flex w-fit items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-canvas transition-colors hover:bg-gold hover:text-obsidian"
              >
                Send an email <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>

            <div className="flex min-w-0 flex-col justify-between rounded-[22px] border border-line bg-surface p-6 sm:p-8">
              <div className="min-w-0">
                <h2 className="font-mono text-[11px] font-normal uppercase tracking-[0.14em] text-ink-muted">
                  Campus poles ({poles.length})
                </h2>
                <div className="mt-4 divide-y divide-line">
                  {poles.map((pole) => (
                    <div
                      key={pole.id}
                      className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="font-display text-lg font-medium text-ink">
                          {pole.name}
                        </p>
                        <p className="inline-flex items-center gap-1 text-xs text-ink-muted">
                          <MapPin className="h-3 w-3 shrink-0 text-gold" aria-hidden="true" />
                          <span>{pole.city}</span>
                        </p>
                      </div>
                      {pole.mapsUrl && (
                        <a
                          href={pole.mapsUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Open ${pole.name} on Google Maps`}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-ink hover:border-ink/40"
                        >
                          Map <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="min-w-0 rounded-[22px] border border-line bg-canvas p-6 sm:p-8">
              <h2 className="font-mono text-[11px] font-normal uppercase tracking-[0.14em] text-ink-muted">
                Community
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                All campus poles coordinate initiatives, events, and study group chat on our shared Discord server.
              </p>
              <a
                href={site.discord}
                target="_blank"
                rel="noreferrer"
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-xs font-medium text-canvas transition-colors hover:bg-gold hover:text-obsidian"
              >
                Join Discord <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>

            <div className="min-w-0 rounded-[22px] border border-line bg-canvas p-6 sm:p-8">
              <h2 className="font-mono text-[11px] font-normal uppercase tracking-[0.14em] text-ink-muted">
                Official social channels
              </h2>
              <p className="mt-2 text-xs text-ink-muted">
                One official presence shared across every QTC campus pole.
              </p>
              <div className="mt-4">
                <SocialGrid tone="light" />
              </div>
            </div>
          </div>
        </section>
      </main>
    </PageFrame>
  )
}
