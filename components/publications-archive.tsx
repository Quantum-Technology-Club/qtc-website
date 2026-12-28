'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { ArrowUpRight, Check, ChevronDown, Copy, Search } from 'lucide-react'
import type { PublicationItem } from '@/lib/study-groups'
import type { PublicationType } from '@/db/schema'
import {
  PUBLICATION_TYPE_LABELS,
  STATUS_META,
  formatShortDate,
  toSuperscriptCode,
} from '@/lib/format'

type TypeFilter = 'all' | PublicationType

export function PublicationsArchive({
  items,
}: {
  items: PublicationItem[]
}) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [groupFilter, setGroupFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const groups = useMemo(() => {
    const map = new Map<string, { slug: string; code: string; title: string }>()
    for (const item of items) {
      if (!map.has(item.group.slug)) {
        map.set(item.group.slug, {
          slug: item.group.slug,
          code: item.group.code,
          title: item.group.title,
        })
      }
    }
    return Array.from(map.values())
  }, [items])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false
      if (groupFilter !== 'all' && item.group.slug !== groupFilter) return false
      if (q) {
        const hay = `${item.title} ${item.summary} ${item.authors} ${item.venue ?? ''} ${item.group.title}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [items, typeFilter, groupFilter, search])

  const handleCopyCitation = async (item: PublicationItem) => {
    const year = new Date(item.publishedAt).getFullYear()
    const citation = `${item.authors} (${year}). "${item.title}." ${item.venue || 'Quantum Technology Club · USTHB'}. ${item.url}`
    try {
      await navigator.clipboard.writeText(citation)
      setCopiedId(item.id)
      window.setTimeout(() => setCopiedId(null), 2000)
    } catch {
      // Clipboard blocked in some headless contexts
    }
  }

  return (
    <div className="bg-canvas pb-24">
      <section className="mx-auto max-w-[1320px] px-5 pt-16 sm:px-8 sm:pt-24">
        <div className="max-w-3xl">
          <h1 className="font-display text-5xl font-semibold leading-[0.94] tracking-[-0.045em] text-ink sm:text-7xl">
            Publications &amp; archive
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
            Every paper, preprint, seminar deck, annotated note, open-source repository, and cohort achievement published by QTC study groups at USTHB.
          </p>
        </div>

        {/* Filters */}
        <div className="mt-12 flex flex-col gap-4 border-y border-line py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', 'All'],
                ['publication', 'Publications'],
                ['preprint', 'Preprints'],
                ['slides', 'Slides'],
                ['notes', 'Notes'],
                ['repository', 'Code'],
                ['achievement', 'Achievements'],
              ] as const
            ).map(([key, label]) => {
              const count =
                key === 'all'
                  ? items.length
                  : items.filter((i) => i.type === key).length
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTypeFilter(key)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    typeFilter === key
                      ? 'border-ink bg-ink text-canvas'
                      : 'border-line text-ink-muted hover:border-ink/40 hover:text-ink'
                  }`}
                >
                  {label} ({count})
                </button>
              )
            })}
          </div>

          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center">
            <div className="relative w-full min-w-0 sm:w-auto sm:max-w-[260px]">
              <select
                id="publications-group"
                name="group"
                aria-label="Filter by study group"
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                className="h-9 w-full max-w-full appearance-none truncate rounded-full border border-line bg-canvas pl-3.5 pr-8 text-xs leading-normal text-ink focus:border-ink focus:outline-none"
              >
                <option value="all">All tracks</option>
                {groups.map((g) => (
                  <option key={g.slug} value={g.slug}>
                    {g.code} · {g.title}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
              />
            </div>

            <label
              htmlFor="publications-search"
              className="relative flex w-full min-w-0 items-center sm:w-56 sm:flex-none"
            >
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-ink-muted"
              />
              <input
                id="publications-search"
                name="q"
                type="search"
                aria-label="Search publications by title or author"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or author…"
                className="h-9 w-full rounded-full border border-line bg-surface/60 pl-8 pr-3.5 text-xs text-ink placeholder:text-ink-muted focus:border-ink focus:bg-canvas focus:outline-none"
              />
            </label>
          </div>
        </div>

        {/* Archive list */}
        <div className="mt-8 space-y-4">
          {filtered.length === 0 ? (
            <div className="rounded-3xl border border-line bg-surface px-6 py-16 text-center">
              <p className="font-display text-2xl font-medium text-ink">
                No published outputs match your search.
              </p>
              <p className="mt-2 text-sm text-ink-muted">
                Clear filters to inspect the full QTC archive.
              </p>
            </div>
          ) : (
            filtered.map((item) => (
              <article
                key={item.id}
                className="group grid gap-6 rounded-[22px] border border-line bg-surface p-6 transition-colors hover:border-ink/25 hover:bg-canvas sm:grid-cols-[1fr_auto] sm:items-start sm:p-7"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-line bg-canvas px-2.5 py-0.5 font-mono text-[11px] font-medium text-ink">
                      {PUBLICATION_TYPE_LABELS[item.type]}
                    </span>
                    <Link
                      href={`/study-groups/${item.group.slug}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-2.5 py-0.5 font-mono text-[11px] text-ink-muted hover:border-ink/40 hover:text-ink"
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${STATUS_META[item.group.status].dotClass}`}
                      />
                      {toSuperscriptCode(item.group.code)} {item.group.title}
                    </Link>
                    <span className="font-mono text-[11px] text-ink-muted">
                      {formatShortDate(item.publishedAt)}
                    </span>
                  </div>

                  <h2 className="mt-4 font-display text-2xl font-medium leading-snug tracking-[-0.025em] text-ink sm:text-[26px]">
                    {item.title}
                  </h2>
                  <p className="mt-2 max-w-[70ch] text-sm leading-relaxed text-ink-muted sm:text-[15px]">
                    {item.summary}
                  </p>
                  <p className="mt-3 text-xs text-ink-muted">
                    <span className="font-medium text-ink">{item.authors}</span>
                    {item.venue ? ` · ${item.venue}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Open artifact: ${item.title}`}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors hover:bg-gold hover:text-obsidian sm:w-36 sm:justify-center"
                  >
                    Open artifact
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopyCitation(item)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-canvas px-3.5 py-2 text-xs font-medium text-ink-muted transition-colors hover:border-ink hover:text-ink sm:w-36 sm:justify-center"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#0E7C5B]" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Cite
                      </>
                    )}
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  )
}
