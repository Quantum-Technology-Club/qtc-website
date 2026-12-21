'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { frontendFetch } from '@/lib/client-api'
import { useRouter } from 'next/navigation'
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  ChevronDown,
  Clock,
  LayoutGrid,
  Network,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react'
import type { StudyGroupCard } from '@/lib/study-groups'
import {
  SKILL_LABELS,
  STATUS_META,
  toSuperscriptCode,
} from '@/lib/format'
import { QuantumConstellationCanvas } from '@/components/quantum-constellation-canvas'
import { GoogleSignInButton } from '@/components/auth-button'

type StatusFilter = 'all' | 'open' | 'closed' | 'finished'

export function StudyGroupsHub({
  initialGroups,
  signedIn,
  googleConfigured,
}: {
  initialGroups: StudyGroupCard[]
  signedIn: boolean
  googleConfigured: boolean
}) {
  const router = useRouter()
  const [groups, setGroups] = useState<StudyGroupCard[]>(initialGroups)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [levelFilter, setLevelFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [viewMode, setViewMode] = useState<'grid' | 'constellation'>('grid')
  const [showCreate, setShowCreate] = useState(false)

  // Create group form state
  const [form, setForm] = useState({
    title: '',
    tagline: '',
    description: '',
    goal: '',
    topic: '',
    skillLevel: 'intermediate',
    status: 'open',
    timeCommitment: '4 hrs / week · 8 weeks',
    cohort: 'Winter 2026–27',
    maxMembers: 16,
    classroomUrl: '',
    meetUrl: '',
    discordUrl: '',
    discordWebhookUrl: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const counts = useMemo(
    () => ({
      all: groups.length,
      open: groups.filter((g) => g.status === 'open').length,
      closed: groups.filter((g) => g.status === 'closed').length,
      finished: groups.filter((g) => g.status === 'finished').length,
    }),
    [groups],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return groups.filter((g) => {
      if (statusFilter !== 'all' && g.status !== statusFilter) return false
      if (levelFilter !== 'all' && g.skillLevel !== levelFilter) return false
      if (q) {
        const hay = `${g.title} ${g.tagline} ${g.goal} ${g.topic} ${g.code} ${g.leadNames.join(' ')}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [groups, statusFilter, levelFilter, search])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setSubmitting(true)
    try {
      const res = await frontendFetch('/api/study-groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) {
        setFormError(data.error || 'Could not launch study group.')
        setSubmitting(false)
        return
      }
      const listRes = await frontendFetch('/api/study-groups')
      if (listRes.ok) {
        const refreshed = await listRes.json()
        setGroups(refreshed.groups)
      }
      setShowCreate(false)
      router.push(`/study-groups/${data.slug}`)
    } catch {
      setFormError('Network error while creating study group.')
      setSubmitting(false)
    }
  }

  return (
    <div className="bg-canvas">
      {/* Editorial header */}
      <section className="mx-auto max-w-[1320px] px-5 pb-12 pt-16 sm:px-8 sm:pt-24">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="max-w-3xl">
            <h1 className="font-display text-5xl font-semibold leading-[0.94] tracking-[-0.045em] text-ink sm:text-7xl">
              Study Groups
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
              Collaborative quantum learning and research tracks. Browse open cohorts, follow active teams, and explore finished tracks with their public publications, slides, notes, and code.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Grid / Constellation toggle */}
            <div
              role="group"
              aria-label="View mode"
              className="inline-flex rounded-full border border-line bg-surface p-1"
            >
              <button
                type="button"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-canvas text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                Grid
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'constellation'}
                onClick={() => setViewMode('constellation')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === 'constellation'
                    ? 'bg-canvas text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Network className="h-3.5 w-3.5" aria-hidden="true" />
                Constellation
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-xs font-medium text-canvas transition-colors hover:bg-gold hover:text-obsidian"
            >
              <Plus className="h-3.5 w-3.5" />
              Launch a group
            </button>
          </div>
        </div>

        {/* Status filter pills & search */}
        <div className="mt-10 flex flex-col gap-4 border-y border-line py-4 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Filter study groups by status"
          >
            {(
              [
                ['all', `All (${counts.all})`],
                ['open', `Open (${counts.open})`],
                ['closed', `Closed (Active) (${counts.closed})`],
                ['finished', `Finished (${counts.finished})`],
              ] as const
            ).map(([key, label]) => {
              const active = statusFilter === key
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(key)}
                  className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'border-ink bg-ink text-canvas'
                      : 'border-line bg-canvas text-ink-muted hover:border-ink/40 hover:text-ink'
                  }`}
                >
                  {key !== 'all' && (
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 rounded-full ${
                        active ? 'bg-gold-bright' : STATUS_META[key].dotClass
                      }`}
                    />
                  )}
                  {label}
                </button>
              )
            })}
          </div>

          <div className="flex w-full items-center gap-2.5 sm:w-auto">
            <div className="relative shrink-0">
              <select
                id="study-groups-level"
                name="level"
                aria-label="Filter by skill level"
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                className="h-9 appearance-none rounded-full border border-line bg-canvas pl-3.5 pr-8 text-xs leading-normal text-ink focus:border-ink focus:outline-none"
              >
                <option value="all">All levels</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="research">Research</option>
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
              />
            </div>

            <label
              htmlFor="study-groups-search"
              className="relative flex min-w-0 flex-1 items-center sm:w-56 sm:flex-none"
            >
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-ink-muted"
              />
              <input
                id="study-groups-search"
                name="q"
                type="search"
                aria-label="Search study groups by topic or lead"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search topics or leads…"
                className="h-9 w-full rounded-full border border-line bg-surface/60 pl-8 pr-3.5 text-xs text-ink placeholder:text-ink-muted focus:border-ink focus:bg-canvas focus:outline-none"
              />
            </label>
          </div>
        </div>
      </section>

      {/* Main view */}
      {filtered.length === 0 ? (
        <section className="mx-auto max-w-[1320px] px-5 pb-24 sm:px-8">
          <div className="rounded-3xl border border-line bg-surface px-6 py-16 text-center">
            <p className="font-display text-2xl font-medium text-ink">
              No study groups match those filters.
            </p>
            <p className="mt-2 text-sm text-ink-muted">
              Try clearing the search query or switching back to all statuses.
            </p>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all')
                setLevelFilter('all')
                setSearch('')
              }}
              className="mt-5 inline-flex items-center rounded-full border border-line bg-canvas px-4 py-2 text-xs font-medium text-ink hover:border-ink"
            >
              Reset filters
            </button>
          </div>
        </section>
      ) : viewMode === 'constellation' ? (
        <QuantumConstellationCanvas
          groups={filtered}
          showIntro={false}
          heightClass="min-h-[600px]"
        />
      ) : (
        <section className="mx-auto max-w-[1320px] px-5 pb-24 sm:px-8">
          <div className="grid gap-5 md:grid-cols-2">
              {filtered.map((group) => {
                const statusMeta = STATUS_META[group.status]
                const ctaLabel =
                  group.status === 'open'
                    ? 'View & apply'
                    : group.status === 'finished'
                      ? 'Explore archive'
                      : 'View track'
                return (
                  <Link
                    key={group.id}
                    href={`/study-groups/${group.slug}`}
                    className="group flex min-w-0 flex-col justify-between rounded-[22px] border border-line bg-surface p-6 transition-colors hover:border-ink/30 hover:bg-canvas sm:p-8"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span
                          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${statusMeta.pillClass}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
                          {statusMeta.label}
                        </span>
                        <span className="font-mono text-xs text-ink-muted">
                          {toSuperscriptCode(group.code)} · {group.cohort}
                        </span>
                      </div>

                      <h2 className="mt-6 break-words font-display text-2xl font-medium leading-[1.06] tracking-[-0.03em] text-ink sm:text-3xl">
                        {group.title}
                      </h2>
                      <p className="mt-3 text-[15px] leading-relaxed text-ink-muted">
                        {group.tagline}
                      </p>

                      <div className="mt-5 rounded-2xl border border-line/80 bg-canvas p-4">
                        <p className="font-mono text-[10.5px] text-ink-muted">
                          Goal
                        </p>
                        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-ink">
                          {group.goal}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6">
                      <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-line pt-4 text-xs text-ink-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5" />
                          {group.timeCommitment}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5" />
                          {group.memberCount} / {group.maxMembers}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <BookOpen className="h-3.5 w-3.5" />
                          {group.outputCount} {group.outputCount === 1 ? 'output' : 'outputs'}
                        </span>
                        {group.upcomingEventCount > 0 && (
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5" />
                            {group.upcomingEventCount} upcoming
                          </span>
                        )}
                      </div>

                      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                        <div className="flex min-w-0 flex-1 items-center gap-2 text-xs text-ink-muted">
                          <span className="shrink-0 rounded-full border border-line bg-canvas px-2.5 py-0.5 font-medium text-ink">
                            {SKILL_LABELS[group.skillLevel]}
                          </span>
                          <span className="min-w-0 truncate">{group.topic}</span>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-ink transition-colors group-hover:text-gold">
                          {ctaLabel}
                          <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
        </section>
      )}

      {/* Launch a Study Group Modal */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Launch a Study Group"
          onClick={() => setShowCreate(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line bg-canvas p-6 shadow-2xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4 border-b border-line pb-5">
              <div>
                <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                  Launch a study group
                </h2>
                <p className="mt-1 text-sm text-ink-muted">
                  Create a collaborative track. Workspace links stay hidden until you approve applicants.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line text-ink-muted hover:text-ink"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!signedIn ? (
              <div className="py-10 text-center">
                <p className="text-base font-medium text-ink">
                  Sign in with your Google account to launch a track.
                </p>
                <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
                  You will automatically be assigned as the group lead and can link your Google Calendar to group deadlines.
                </p>
                <div className="mt-6 flex justify-center">
                  <GoogleSignInButton
                    callbackURL="/study-groups"
                    googleConfigured={googleConfigured}
                    variant="ink"
                  />
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreate} className="mt-6 space-y-4">
                {formError && (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
                    {formError}
                  </p>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block sm:col-span-2">
                    <span className="text-xs font-medium text-ink">Track title</span>
                    <input
                      required
                      minLength={3}
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      placeholder="e.g., Quantum Machine Learning"
                      className="mt-1.5 w-full rounded-xl border border-line bg-surface/60 px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:bg-canvas focus:outline-none"
                    />
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="text-xs font-medium text-ink">Short tagline</span>
                    <input
                      required
                      minLength={10}
                      value={form.tagline}
                      onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                      placeholder="One sentence summarizing what this team learns and produces."
                      className="mt-1.5 w-full rounded-xl border border-line bg-surface/60 px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:bg-canvas focus:outline-none"
                    />
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="text-xs font-medium text-ink">Overview</span>
                    <textarea
                      required
                      minLength={20}
                      rows={3}
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      placeholder="Reading list cadence, weekly format, coding stack, and expected collaboration."
                      className="mt-1.5 w-full rounded-xl border border-line bg-surface/60 px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:bg-canvas focus:outline-none"
                    />
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="text-xs font-medium text-ink">Target output / goal</span>
                    <textarea
                      required
                      minLength={15}
                      rows={2}
                      value={form.goal}
                      onChange={(e) => setForm({ ...form, goal: e.target.value })}
                      placeholder="e.g., Publish a reproducible GitHub benchmark suite and student preprint."
                      className="mt-1.5 w-full rounded-xl border border-line bg-surface/60 px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:bg-canvas focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-ink">Topic</span>
                    <input
                      required
                      value={form.topic}
                      onChange={(e) => setForm({ ...form, topic: e.target.value })}
                      placeholder="Quantum Algorithms"
                      className="mt-1.5 w-full rounded-xl border border-line bg-surface/60 px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:bg-canvas focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-ink">Skill level</span>
                    <select
                      value={form.skillLevel}
                      onChange={(e) => setForm({ ...form, skillLevel: e.target.value })}
                      className="mt-1.5 w-full rounded-xl border border-line bg-surface/60 px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:bg-canvas focus:outline-none"
                    >
                      <option value="beginner">Beginner</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                      <option value="research">Research</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-ink">Time commitment</span>
                    <input
                      required
                      value={form.timeCommitment}
                      onChange={(e) => setForm({ ...form, timeCommitment: e.target.value })}
                      className="mt-1.5 w-full rounded-xl border border-line bg-surface/60 px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:bg-canvas focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-ink">Max members</span>
                    <input
                      type="number"
                      min={2}
                      max={100}
                      value={form.maxMembers}
                      onChange={(e) => setForm({ ...form, maxMembers: Number(e.target.value) })}
                      className="mt-1.5 w-full rounded-xl border border-line bg-surface/60 px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:bg-canvas focus:outline-none"
                    />
                  </label>
                </div>

                <div className="rounded-2xl border border-line bg-surface/60 p-4">
                  <p className="text-xs font-medium text-ink">
                    Private workspace links (unlocked only for approved members)
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <input
                      type="url"
                      value={form.classroomUrl}
                      onChange={(e) => setForm({ ...form, classroomUrl: e.target.value })}
                      placeholder="Google Classroom URL"
                      className="rounded-xl border border-line bg-canvas px-3 py-2 text-xs text-ink focus:border-ink focus:outline-none"
                    />
                    <input
                      type="url"
                      value={form.meetUrl}
                      onChange={(e) => setForm({ ...form, meetUrl: e.target.value })}
                      placeholder="Google Meet URL"
                      className="rounded-xl border border-line bg-canvas px-3 py-2 text-xs text-ink focus:border-ink focus:outline-none"
                    />
                    <input
                      type="url"
                      value={form.discordUrl}
                      onChange={(e) => setForm({ ...form, discordUrl: e.target.value })}
                      placeholder="Discord channel/invite URL"
                      className="rounded-xl border border-line bg-canvas px-3 py-2 text-xs text-ink focus:border-ink focus:outline-none"
                    />
                    <input
                      type="url"
                      value={form.discordWebhookUrl}
                      onChange={(e) => setForm({ ...form, discordWebhookUrl: e.target.value })}
                      placeholder="Discord Webhook URL (optional welcome ping)"
                      className="rounded-xl border border-line bg-canvas px-3 py-2 text-xs text-ink focus:border-ink focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    className="rounded-full border border-line px-4 py-2 text-xs font-medium text-ink-muted hover:text-ink"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-full bg-ink px-5 py-2 text-xs font-medium text-canvas hover:bg-gold hover:text-obsidian disabled:opacity-60"
                  >
                    {submitting ? 'Launching…' : 'Launch group'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
