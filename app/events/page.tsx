import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowUpRight, Calendar, MapPin } from 'lucide-react'
import { PageFrame } from '@/components/site-shell'
import { isGoogleOAuthConfigured } from '@/lib/auth'
import { listPublicEvents } from '@/lib/events'

export const revalidate = 60

export const metadata: Metadata = {
  title: 'Events · Quantum Technology Club',
  description:
    'Explore QTC workshops, talks, hackathons, community activities, and upcoming quantum technology events across Algeria.',
}

const formatDateDisplay = (value: string) => value.replace(/\s*—\s*/g, ' – ')

function isRedundantSubtitle(subtitle: string, description: string): boolean {
  const stopWords = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'across'])
  const toWords = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stopWords.has(w))
  const subWords = toWords(subtitle)
  if (subWords.length === 0) return true
  const descSet = new Set(toWords(description))
  const shared = subWords.filter((w) => descSet.has(w)).length
  return shared / subWords.length >= 0.55
}

export default async function EventsPage() {
  const { upcoming, past, featured } = await listPublicEvents()
  const secondaryUpcoming = featured
    ? upcoming.filter((e) => e.id !== featured.id)
    : upcoming
  const showFeaturedSubtitle =
    Boolean(featured?.subtitle) &&
    !isRedundantSubtitle(featured!.subtitle!, featured!.description)

  return (
    <PageFrame googleConfigured={isGoogleOAuthConfigured()} isAdmin={false}>
      <main id="main-content" className="bg-canvas pb-24">
        <section className="mx-auto max-w-[1320px] px-5 pb-12 pt-16 sm:px-8 sm:pt-24">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <h1 className="font-display text-5xl font-semibold leading-[0.94] tracking-[-0.045em] text-ink sm:text-7xl">
                Events
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-muted sm:text-lg">
                Flagship festivals, technical seminars, hands-on Qiskit labs, and community gatherings across QTC’s campus poles.
              </p>
            </div>
          </div>
        </section>

        {/* Featured flagship event — clean structured editorial card (no old carousel) */}
        {featured && (
          <section className="mx-auto max-w-[1320px] px-5 pb-16 sm:px-8">
            <article className="grid overflow-hidden rounded-[28px] border border-obsidian-line bg-obsidian text-obsidian-ink lg:grid-cols-[1.25fr_0.75fr]">
              <div className="flex flex-col justify-between p-8 sm:p-12 lg:p-14">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px]">
                    <span className="rounded-full border border-obsidian-line bg-white/5 px-3 py-1 text-gold-bright">
                      {featured.category}
                    </span>
                    <span className="text-obsidian-muted">
                      {formatDateDisplay(featured.dateDisplay)}
                    </span>
                  </div>

                  <h2 className="mt-7 font-display text-4xl font-light leading-[0.98] tracking-[-0.035em] text-obsidian-ink sm:text-6xl">
                    {featured.title}
                  </h2>

                  {showFeaturedSubtitle && featured.subtitle && (
                    <p className="mt-4 text-lg font-normal text-obsidian-ink/85">
                      {featured.subtitle}
                    </p>
                  )}

                  <p className="mt-4 max-w-xl text-sm leading-relaxed text-obsidian-muted sm:text-base">
                    {featured.description}
                  </p>
                </div>

                <div className="mt-10 flex flex-wrap items-center gap-3">
                  {featured.externalUrl && (
                    <a
                      href={featured.externalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-full bg-obsidian-ink px-6 py-3 text-sm font-medium text-obsidian transition-colors hover:bg-gold-bright"
                    >
                      Open event website <ArrowUpRight className="h-4 w-4" />
                    </a>
                  )}
                  <Link
                    href="/study-groups"
                    className="inline-flex items-center gap-2 rounded-full border border-obsidian-line px-5 py-3 text-sm font-medium text-obsidian-ink transition-colors hover:border-obsidian-ink"
                  >
                    Explore Study Groups
                  </Link>
                </div>
              </div>

              <div className="flex flex-col justify-between border-t border-obsidian-line bg-obsidian-surface p-8 sm:p-12 lg:border-l lg:border-t-0">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/70">
                    QTC Algeria
                  </span>
                  <img
                    src="/logo-dark.svg"
                    alt="Quantum Technology Club logo"
                    className="h-11 w-11 object-contain opacity-95"
                    width={44}
                    height={44}
                  />
                </div>

                <div className="mt-12 space-y-5 border-t border-white/15 pt-6 text-sm text-white/85">
                  <div className="flex items-start gap-3">
                    <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-gold-bright" />
                    <div>
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/60">
                        Dates
                      </p>
                      <p className="mt-0.5 font-medium">
                        {formatDateDisplay(featured.dateDisplay)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-bright" />
                    <div>
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/60">
                        Location
                      </p>
                      <p className="mt-0.5 font-medium">{featured.location}</p>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          </section>
        )}

        {/* Additional upcoming events */}
        {secondaryUpcoming.length > 0 && (
          <section className="mx-auto max-w-[1320px] px-5 pb-16 sm:px-8">
            <h2 className="border-b border-line pb-5 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              More upcoming events
            </h2>
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              {secondaryUpcoming.map((ev) => (
                <article
                  key={ev.id}
                  className="flex flex-col justify-between rounded-[22px] border border-line bg-surface p-7"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-ink-muted">
                      <span className="rounded-full border border-line bg-canvas px-2.5 py-0.5 text-ink">
                        {ev.category}
                      </span>
                      <span>{formatDateDisplay(ev.dateDisplay)}</span>
                    </div>
                    <h3 className="mt-4 font-display text-2xl font-medium text-ink">
                      {ev.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                      {ev.description}
                    </p>
                    <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-ink-muted">
                      <MapPin className="h-3.5 w-3.5 text-gold" />
                      {ev.location}
                    </p>
                  </div>
                  {ev.externalUrl && (
                    <a
                      href={ev.externalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-6 inline-flex w-fit items-center gap-1.5 text-sm font-medium text-ink hover:text-gold"
                    >
                      Learn more <ArrowUpRight className="h-4 w-4" />
                    </a>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Empty upcoming fallback */}
        {upcoming.length === 0 && (
          <section className="mx-auto max-w-[1320px] px-5 pb-16 sm:px-8">
            <div className="rounded-[22px] border border-line bg-surface p-10 text-center">
              <p className="font-display text-2xl font-medium text-ink">
                No upcoming events published yet.
              </p>
              <p className="mt-2 text-sm text-ink-muted">
                Check back soon or browse our Study Groups for weekly sessions and deadlines.
              </p>
            </div>
          </section>
        )}

        {/* Past events archive */}
        <section className="mx-auto max-w-[1320px] px-5 pt-4 sm:px-8">
          <div className="border-b border-line pb-5">
            <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] text-ink sm:text-4xl">
              Past events archive
            </h2>
          </div>

          {past.length === 0 ? (
            <div className="mt-8 rounded-[22px] border border-line bg-surface p-8 sm:p-10">
              <p className="font-display text-xl font-medium text-ink">
                No past events archived yet.
              </p>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-muted">
                Past events will be archived here after they conclude. Meanwhile, explore completed cohorts in our{' '}
                <Link href="/study-groups" className="text-ink underline underline-offset-4 hover:text-gold">
                  Study Groups archive
                </Link>
                .
              </p>
            </div>
          ) : (
            <div className="mt-8 grid gap-5 md:grid-cols-2">
              {past.map((ev) => (
                <article
                  key={ev.id}
                  className="flex flex-col justify-between rounded-[22px] border border-line bg-surface p-7"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-ink-muted">
                      <span>{ev.category}</span>
                      <span>{formatDateDisplay(ev.dateDisplay)}</span>
                    </div>
                    <h3 className="mt-3 font-display text-2xl font-medium text-ink">
                      {ev.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                      {ev.description}
                    </p>
                  </div>
                  {ev.externalUrl && (
                    <a
                      href={ev.externalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-5 inline-flex w-fit items-center gap-1.5 text-xs font-medium text-ink hover:text-gold"
                    >
                      View recap <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </PageFrame>
  )
}
