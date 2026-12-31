import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowUpRight, MapPin } from 'lucide-react'
import { PageFrame } from '@/components/site-shell'
import { isGoogleOAuthConfigured } from '@/lib/auth'
import { founders, members } from '@/lib/data'
import { listPublicPoles } from '@/lib/poles'
import { listActiveGroupLeads } from '@/lib/study-groups'
import { toSuperscriptCode } from '@/lib/format'

export const revalidate = 60

export const metadata: Metadata = {
  title: 'Team & Campus Poles · Quantum Technology Club',
  description:
    'Meet the founders, campus poles (QTC USTHB, QTC ESI Alger, QTC Constantine 2), and study group leads powering Quantum Technology Club.',
}

export default async function TeamPage() {
  const [leads, poles] = await Promise.all([
    listActiveGroupLeads(),
    listPublicPoles(),
  ])

  return (
    <PageFrame googleConfigured={isGoogleOAuthConfigured()} isAdmin={false}>
      <main id="main-content" className="bg-canvas pb-24">
        <section className="mx-auto max-w-[1320px] px-5 pt-16 sm:px-8 sm:pt-24">
          <div className="grid gap-8 border-b border-line pb-12 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
            <h1 className="font-display text-5xl font-semibold leading-[0.94] tracking-[-0.045em] text-ink sm:text-7xl">
              People &amp; campus poles
            </h1>
            <p className="max-w-md text-base leading-relaxed text-ink-muted">
              QTC operates as one centralized, independent organization advancing quantum computing in Algeria, across Africa, and globally—supported by local campus chapters.
            </p>
          </div>

          {/* Campus Poles (Dynamic from Postgres) */}
          <section className="pt-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                  Campus poles
                </h2>
                <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">
                  Chapters are local extensions, not separate organizations. All plans are coordinated on Discord under one unified social presence.
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {poles.map((pole) => {
                const isActive = pole.status === 'active'
                const label =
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
                          {label}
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

                    <div className="mt-6 space-y-1.5 border-t border-line pt-4 text-xs">
                      <p className="text-ink-muted">
                        President:{' '}
                        <span className="font-medium text-ink">
                          {pole.presidentName || 'Open / Forming'}
                        </span>
                      </p>
                      <p className="text-ink-muted">
                        Vice President:{' '}
                        <span className="font-medium text-ink">
                          {pole.vicePresidentName || 'Open / Forming'}
                        </span>
                      </p>
                      <div className="flex flex-wrap gap-3 pt-2">
                        {pole.mapsUrl && (
                          <a
                            href={pole.mapsUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Open ${pole.name} on Google Maps`}
                            className="inline-flex items-center gap-1 font-medium text-ink hover:text-gold"
                          >
                            Google Maps <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        )}
                        {pole.membershipFormUrl && (
                          <a
                            href={pole.membershipFormUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Apply to join ${pole.name}`}
                            className="inline-flex items-center gap-1 font-medium text-gold hover:underline"
                          >
                            Apply to join <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>

            {/* Guiding principles */}
            <div className="mt-8 grid gap-4 rounded-[22px] border border-line bg-canvas p-6 sm:grid-cols-3 sm:p-7">
              <div>
                <p className="font-display text-base font-medium text-ink">
                  One organization
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                  Chapters are local extensions under one independent QTC identity, never split organizations.
                </p>
              </div>
              <div>
                <p className="font-display text-base font-medium text-ink">
                  Collective validation
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                  Plans and initiatives are discussed openly on Discord and aligned across campuses.
                </p>
              </div>
              <div>
                <p className="font-display text-base font-medium text-ink">
                  Mission first
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                  Formal structures help us organize; advancing quantum computing stays the priority.
                </p>
              </div>
            </div>
          </section>

          {/* Founders */}
          <section className="mt-20 border-t border-line pt-16">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Founders
            </h2>
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              {founders.map((founder) => (
                <article
                  key={founder.name}
                  className="flex flex-col justify-between rounded-[22px] border border-line bg-surface p-8"
                >
                  <div>
                    <span className="grid h-14 w-14 place-items-center rounded-full bg-ink font-display text-lg font-medium text-canvas">
                      {founder.initials}
                    </span>
                    <h3 className="mt-6 font-display text-3xl font-medium tracking-tight text-ink">
                      {founder.name}
                    </h3>
                    <p className="mt-1.5 text-sm font-medium text-gold">
                      {founder.role} · {founder.title}
                    </p>
                    <p className="mt-4 max-w-[60ch] text-[15px] leading-relaxed text-ink-muted">
                      {founder.bio}
                    </p>
                  </div>
                  {founder.linkedin && (
                    <a
                      href={founder.linkedin}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${founder.name} on LinkedIn`}
                      className="mt-7 inline-flex items-center gap-1.5 text-sm font-medium text-ink hover:text-gold"
                    >
                      LinkedIn <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </a>
                  )}
                </article>
              ))}
            </div>
          </section>

          {/* Organizing Team */}
          {members.length > 0 && (
            <section className="mt-20 border-t border-line pt-16">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                    Organizing team
                  </h2>
                  <p className="mt-1.5 text-sm text-ink-muted">
                    Core organizers and contributors powering QTC events, community workshops, and technical tracks.
                  </p>
                </div>
              </div>
              <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {members.map((member) => (
                  <article
                    key={member.name}
                    className="flex flex-col justify-between rounded-[22px] border border-line bg-surface p-6"
                  >
                    <div>
                      <span className="grid h-12 w-12 place-items-center rounded-full bg-ink font-display text-sm font-medium text-canvas">
                        {member.initials}
                      </span>
                      <h3 className="mt-5 font-display text-2xl font-medium tracking-tight text-ink">
                        {member.name}
                      </h3>
                      <p className="mt-1 text-xs font-medium text-gold">
                        {member.role}
                      </p>
                      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                        {member.title}
                      </p>
                    </div>
                    {member.linkedin && (
                      <a
                        href={member.linkedin}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`${member.name} on LinkedIn`}
                        className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-ink hover:text-gold"
                      >
                        LinkedIn <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Study Group Leads */}
          {leads.length > 0 && (
            <section className="mt-20 border-t border-line pt-16">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                    Study group leads
                  </h2>
                  <p className="mt-1.5 text-sm text-ink-muted">
                    Members coordinating weekly syncs, Classroom readings, and research publications.
                  </p>
                </div>
                <Link
                  href="/study-groups"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-ink hover:text-gold"
                >
                  Browse study groups <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-2">
                {leads.map((lead, idx) => (
                  <div
                    key={`${lead.displayName}-${lead.groups.map((g) => g.slug).join(',')}-${idx}`}
                    className="rounded-[22px] border border-line bg-canvas p-6"
                  >
                    <h3 className="font-display text-xl font-medium text-ink">
                      {lead.displayName}
                    </h3>
                    {lead.background && (
                      <p className="mt-1 text-sm text-ink-muted">{lead.background}</p>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2">
                      {lead.groups.map((g) => (
                        <Link
                          key={g.slug}
                          href={`/study-groups/${g.slug}`}
                          className="rounded-full border border-line bg-surface px-3 py-1 font-mono text-[11px] text-ink transition-colors hover:border-ink"
                        >
                          {toSuperscriptCode(g.code)} {g.title}
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </section>
      </main>
    </PageFrame>
  )
}
