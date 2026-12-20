import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowUpRight, BookOpen, Calendar, MapPin, Users } from 'lucide-react'
import { PageFrame } from '@/components/site-shell'
import { QuantumConstellationCanvas } from '@/components/quantum-constellation-canvas'
import { PixelGlitchHero } from '@/components/pixel-glitch-hero'
import { getServerSession, isClubAdmin, isGoogleOAuthConfigured } from '@/lib/auth'
import { founders } from '@/lib/data'
import { listPublicEvents } from '@/lib/events'
import { listPublicPoles } from '@/lib/poles'
import { listAllPublications, listStudyGroups } from '@/lib/study-groups'
import {
  PUBLICATION_TYPE_LABELS,
  STATUS_META,
  formatShortDate,
  toSuperscriptCode,
} from '@/lib/format'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Quantum Technology Club · QTC Algeria',
  description:
    'One centralized, independent organization advancing quantum computing in Algeria, across Africa, and globally through campus poles at USTHB, ESI Alger, and Constantine 2.',
}

const formatDateDisplay = (value: string) => value.replace(/\s*—\s*/g, ' – ')

export default async function HomePage() {
  const [groups, featuredOutputs, allOutputs, eventsData, poles, session] = await Promise.all([
    listStudyGroups(),
    listAllPublications({ featuredOnly: true }),
    listAllPublications(),
    listPublicEvents(),
    listPublicPoles(),
    getServerSession(),
  ])
  const googleConfigured = isGoogleOAuthConfigured()
  const isAdmin = Boolean(session && isClubAdmin(session.user.email, session.user.role))
  const showcaseOutputs =
    featuredOutputs.length >= 4
      ? featuredOutputs.slice(0, 4)
      : allOutputs.slice(0, 4)
  const totalPublicationsCount = allOutputs.length
  const flagshipEvent = eventsData.featured

  return (
    <PageFrame googleConfigured={googleConfigured} isAdmin={isAdmin}>
      <main id="main-content">
      {/* ── Large-Pixel Glitch Scroll-Reveal Logo-First Hero ── */}
      <PixelGlitchHero
        openTracksCount={groups.filter((g) => g.status === 'open').length}
        totalGroupsCount={groups.length}
        totalPublicationsCount={totalPublicationsCount}
        polesCount={poles.length}
      />

      {/* ── Interactive Particle Constellation (hbar.systems/#ideas inspired) ── */}
      <QuantumConstellationCanvas groups={groups} />

      {/* ── Featured Publications & Achievements Bento (2-col) ── */}
      <section className="mx-auto max-w-[1320px] px-5 py-24 sm:px-8 sm:py-28">
        <div className="flex flex-col justify-between gap-6 border-b border-line pb-8 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <h2 className="font-display text-4xl font-semibold leading-[0.98] tracking-[-0.04em] text-ink sm:text-6xl">
              Published by our study groups
            </h2>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-muted sm:text-base">
              Everything studied across Discord and Google Workspace turns into lasting public outputs—preprints, seminar slides, annotated notes, benchmarks, and code.
            </p>
          </div>
          <Link
            href="/publications"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-xs font-medium text-ink transition-colors hover:border-ink/40 hover:bg-canvas"
          >
            View full archive
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {showcaseOutputs.map((item, idx) => {
            const darkAccent = idx === 0
            return (
              <article
                key={item.id}
                className={`group flex flex-col justify-between rounded-[22px] border p-7 transition-colors sm:p-8 ${
                  darkAccent
                    ? 'border-obsidian-line bg-obsidian text-obsidian-ink dark:bg-surface-strong'
                    : 'border-line bg-surface text-ink hover:border-ink/25 hover:bg-canvas'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 ${
                        darkAccent
                          ? 'border-obsidian-line text-gold-bright'
                          : 'border-line bg-canvas text-ink'
                      }`}
                    >
                      {PUBLICATION_TYPE_LABELS[item.type]}
                    </span>
                    <span
                      className={darkAccent ? 'text-obsidian-muted' : 'text-ink-muted'}
                    >
                      {formatShortDate(item.publishedAt)}
                    </span>
                  </div>

                  <h3 className="mt-6 font-display text-2xl font-medium leading-[1.12] tracking-[-0.025em] sm:text-3xl">
                    {item.title}
                  </h3>
                  <p
                    className={`mt-3 text-sm leading-relaxed sm:text-[15px] ${
                      darkAccent ? 'text-obsidian-muted' : 'text-ink-muted'
                    }`}
                  >
                    {item.summary}
                  </p>
                </div>

                <div
                  className={`mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-4 ${
                    darkAccent ? 'border-obsidian-line' : 'border-line'
                  }`}
                >
                  <Link
                    href={`/study-groups/${item.group.slug}`}
                    className={`inline-flex items-center gap-1.5 font-mono text-[11px] hover:underline ${
                      darkAccent
                        ? 'text-obsidian-muted hover:text-obsidian-ink'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        darkAccent ? '' : STATUS_META[item.group.status].dotClass
                      }`}
                      style={
                        darkAccent
                          ? { backgroundColor: STATUS_META[item.group.status].obsidianDot }
                          : undefined
                      }
                    />
                    {toSuperscriptCode(item.group.code)} {item.group.title}
                  </Link>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Open artifact: ${item.title}`}
                    className={`-mx-2 inline-flex min-h-9 items-center gap-1 rounded-full px-2 py-1.5 text-xs font-medium transition-colors ${
                      darkAccent
                        ? 'text-obsidian-ink hover:text-gold-bright'
                        : 'text-ink hover:text-gold'
                    }`}
                  >
                    Open artifact <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </article>
            )
          })}
        </div>

        {/* How QTC Study Groups Work */}
        <div className="mt-16 grid gap-4 rounded-[24px] border border-line bg-surface p-6 sm:grid-cols-3 sm:p-8">
          <div className="rounded-2xl border border-line bg-canvas p-5">
            <Users className="h-5 w-5 text-gold" />
            <h3 className="mt-4 font-display text-xl font-medium text-ink">
              Sign in with Google
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Apply to any open study group with one click—no extra password needed.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-canvas p-5">
            <Calendar className="h-5 w-5 text-gold" />
            <h3 className="mt-4 font-display text-xl font-medium text-ink">
              Workspace &amp; Calendar sync
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Approved members unlock Classroom, Meet, and Discord links and sync deadlines straight to Google Calendar.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-canvas p-5">
            <BookOpen className="h-5 w-5 text-gold" />
            <h3 className="mt-4 font-display text-xl font-medium text-ink">
              Publish to the archive
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Completed tracks live on as public archives showcasing every paper, slide deck, and repository produced.
            </p>
          </div>
        </div>
      </section>

      {/* ── Flagship Event Spotlight (Dynamic from Postgres) ── */}
      {flagshipEvent && (
        <section className="border-y border-line bg-surface/60">
          <div className="mx-auto grid max-w-[1320px] items-center gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-gold">
                {flagshipEvent.category} · {formatDateDisplay(flagshipEvent.dateDisplay)}
              </p>
              <h2 className="mt-4 font-display text-4xl font-semibold leading-[0.98] tracking-[-0.04em] text-ink sm:text-6xl">
                {flagshipEvent.title}
              </h2>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-muted">
                {flagshipEvent.description}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/events"
                  className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-canvas transition-colors hover:bg-gold hover:text-obsidian"
                >
                  View event details <ArrowUpRight className="h-4 w-4" />
                </Link>
                {flagshipEvent.externalUrl && (
                  <a
                    href={flagshipEvent.externalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-line bg-canvas px-5 py-2.5 text-sm font-medium text-ink hover:border-ink/40"
                  >
                    Official site <ArrowUpRight className="h-4 w-4" />
                  </a>
                )}
              </div>
            </div>

            <div className="flex aspect-[16/10] flex-col justify-between rounded-[22px] border border-obsidian-line bg-obsidian p-7 text-obsidian-ink">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-obsidian-muted">
                {flagshipEvent.location}
              </span>
              <div>
                <p className="font-display text-3xl font-light tracking-tight text-obsidian-ink sm:text-4xl">
                  {formatDateDisplay(flagshipEvent.dateDisplay)}
                </p>
                {flagshipEvent.subtitle && (
                  <p className="mt-1.5 text-sm text-obsidian-muted">
                    {flagshipEvent.subtitle}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ── One Organization, Local Campus Poles ── */}
      <section className="mx-auto max-w-[1320px] px-5 py-24 sm:px-8 sm:py-28">
        <div className="flex flex-col justify-between gap-6 border-b border-line pb-8 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <h2 className="font-display text-4xl font-semibold leading-[0.98] tracking-[-0.04em] text-ink sm:text-5xl">
              One organization, local campus poles.
            </h2>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-muted sm:text-base">
              QTC remains one centralized, independent organization with one unified Discord and social presence. Campus chapters are local extensions advancing the same mission together.
            </p>
          </div>
          <Link
            href="/team"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-ink hover:text-gold"
          >
            Meet the team &amp; poles <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Dynamic Campus Poles Grid */}
        {poles.length > 0 && (
          <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {poles.map((pole) => {
              const isActive = pole.status === 'active'
              const statusLabel =
                pole.status === 'active'
                  ? 'Active'
                  : pole.status === 'establishing'
                    ? 'Establishing'
                    : 'Planned'
              return (
                <article
                  key={pole.id}
                  className="flex flex-col justify-between rounded-[22px] border border-line bg-surface p-6 lg:p-7"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 ${
                          isActive
                            ? 'border-[#0E7C5B]/25 bg-[#0E7C5B]/8 text-[#0A5C43] dark:border-[#2FC497]/30 dark:bg-[#2FC497]/12 dark:text-[#4DE0B2]'
                            : 'border-[#CE8801]/35 bg-[#CE8801]/10 text-[#8B5B00] dark:border-[#E8A317]/35 dark:bg-[#E8A317]/15 dark:text-[#F5B93A]'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isActive
                              ? 'bg-[#0E7C5B] dark:bg-[#2FC497]'
                              : 'bg-[#CE8801] dark:bg-[#E8A317]'
                          }`}
                        />
                        {statusLabel}
                      </span>
                      <span className="text-ink-muted">{pole.code}</span>
                    </div>

                    <h3 className="mt-5 font-display text-2xl font-medium tracking-tight text-ink">
                      {pole.name}
                    </h3>
                    <p className="mt-1 text-xs font-medium text-ink">
                      {pole.institution}
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1 text-xs text-ink-muted">
                      <MapPin className="h-3 w-3 text-gold" />
                      {pole.city}
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                      {pole.description}
                    </p>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-xs">
                    <span className="text-ink-muted">
                      {pole.presidentName
                        ? `Lead: ${pole.presidentName}`
                        : 'Local coordinators forming'}
                    </span>
                    <div className="flex items-center gap-3">
                      {pole.mapsUrl && (
                        <a
                          href={pole.mapsUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Open ${pole.name} on Google Maps`}
                          className="-mx-2 inline-flex min-h-9 items-center gap-1 rounded-full px-2 py-1.5 font-medium text-ink hover:text-gold"
                        >
                          Map <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}
                      {pole.membershipFormUrl && (
                        <a
                          href={pole.membershipFormUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Apply to join ${pole.name}`}
                          className="-mx-2 inline-flex min-h-9 items-center gap-1 rounded-full px-2 py-1.5 font-medium text-gold hover:underline"
                        >
                          Apply <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}

        {/* Founders Row */}
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {founders.map((founder) => (
            <article
              key={founder.name}
              className="flex flex-col justify-between rounded-[22px] border border-line bg-canvas p-7"
            >
              <div>
                <span className="grid h-12 w-12 place-items-center rounded-full bg-ink font-display text-base font-medium text-canvas">
                  {founder.initials}
                </span>
                <h3 className="mt-5 font-display text-2xl font-medium tracking-tight text-ink">
                  {founder.name}
                </h3>
                <p className="mt-1 text-xs font-medium text-gold">
                  {founder.role} · {founder.title}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                  {founder.bio}
                </p>
              </div>
              {founder.linkedin && (
                <a
                  href={founder.linkedin}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${founder.name} on LinkedIn`}
                  className="-mx-2 mt-5 inline-flex min-h-9 w-fit items-center gap-1 rounded-full px-2 py-1.5 text-xs font-medium text-ink hover:text-gold"
                >
                  LinkedIn <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </article>
          ))}
        </div>
      </section>
      </main>
    </PageFrame>
  )
}
