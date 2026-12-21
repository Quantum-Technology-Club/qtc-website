'use client'

import Link from 'next/link'
import { useState } from 'react'
import { frontendFetch } from '@/lib/client-api'
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Calendar,
  CalendarCheck2,
  Check,
  Clock,
  ExternalLink,
  GraduationCap,
  Lock,
  MessageSquare,
  Plus,
  Settings2,
  Trash2,
  Users,
  Video,
  X,
} from 'lucide-react'
import type { StudyGroupDetail } from '@/lib/study-groups'
import type { PublicationType, StudyGroupStatus } from '@/db/schema'
import {
  EVENT_TYPE_LABELS,
  PUBLICATION_TYPE_LABELS,
  SKILL_LABELS,
  STATUS_META,
  formatEventDateTime,
  formatShortDate,
  toSuperscriptCode,
} from '@/lib/format'
import { GoogleSignInButton } from '@/components/auth-button'

export function StudyGroupDetailView({
  initialGroup,
  googleConfigured,
}: {
  initialGroup: StudyGroupDetail
  googleConfigured: boolean
}) {
  const [group, setGroup] = useState<StudyGroupDetail>(initialGroup)
  const [outputFilter, setOutputFilter] = useState<'all' | PublicationType>('all')
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [calendarScopePrompt, setCalendarScopePrompt] = useState(false)

  // Application form
  const [applyForm, setApplyForm] = useState({
    motivation: '',
    background: '',
    discordHandle: '',
  })
  const [applying, setApplying] = useState(false)

  // Publish output form
  const [showOutputForm, setShowOutputForm] = useState(false)
  const [outputForm, setOutputForm] = useState({
    title: '',
    type: 'notes' as PublicationType,
    summary: '',
    authors: group.viewer.name || '',
    url: '',
    venue: '',
    featured: false,
  })
  const [savingOutput, setSavingOutput] = useState(false)

  // Add event form
  const [showEventForm, setShowEventForm] = useState(false)
  const [eventForm, setEventForm] = useState({
    title: '',
    description: '',
    eventType: 'sync' as 'sync' | 'deadline' | 'workshop' | 'milestone',
    startsAt: '',
    endsAt: '',
    location: 'Google Meet · Link in private workspace',
  })
  const [savingEvent, setSavingEvent] = useState(false)

  // Lead settings form
  const [showSettings, setShowSettings] = useState(false)
  const [settingsForm, setSettingsForm] = useState({
    status: group.status as StudyGroupStatus,
    classroomUrl: group.workspace?.classroomUrl ?? '',
    meetUrl: group.workspace?.meetUrl ?? '',
    discordUrl: group.workspace?.discordUrl ?? '',
    discordWebhookUrl: '',
  })
  const [savingSettings, setSavingSettings] = useState(false)

  // Calendar sync loading state
  const [syncingEventId, setSyncingEventId] = useState<string | null>(null)
  const [syncingAll, setSyncingAll] = useState(false)

  const notify = (kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text })
    window.setTimeout(() => setToast(null), 5000)
  }

  const statusMeta = STATUS_META[group.status]
  const leads = group.members.filter((m) => m.role === 'lead')
  const regularMembers = group.members.filter((m) => m.role !== 'lead')
  const visibleOutputs =
    outputFilter === 'all'
      ? group.outputs
      : group.outputs.filter((o) => o.type === outputFilter)

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault()
    setApplying(true)
    try {
      const res = await frontendFetch(`/api/study-groups/${group.slug}/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(applyForm),
      })
      const data = await res.json()
      if (!res.ok) {
        notify('err', data.error || 'Could not submit application.')
      } else {
        setGroup((prev) => ({
          ...prev,
          viewer: { ...prev.viewer, membershipStatus: 'pending' },
        }))
        notify('ok', 'Application submitted. A group lead will review it soon.')
      }
    } catch {
      notify('err', 'Network error while submitting application.')
    } finally {
      setApplying(false)
    }
  }

  const handleMemberDecision = async (memberId: string, status: 'approved' | 'rejected') => {
    try {
      const res = await frontendFetch(
        `/api/study-groups/${group.slug}/members/${memberId}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        },
      )
      const data = await res.json()
      if (!res.ok) {
        notify('err', data.error || 'Could not update application.')
        return
      }
      setGroup(data.group)
      if (status === 'approved') {
        const pingNote = data.discordPing?.sent
          ? ' Discord welcome ping sent.'
          : ''
        notify('ok', `Member approved and workspace links unlocked.${pingNote}`)
      } else {
        notify('ok', 'Application declined.')
      }
    } catch {
      notify('err', 'Network error while updating member.')
    }
  }

  const handlePublishOutput = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingOutput(true)
    try {
      const res = await frontendFetch(`/api/study-groups/${group.slug}/outputs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(outputForm),
      })
      const data = await res.json()
      if (!res.ok) {
        notify('err', data.error || 'Could not publish output.')
      } else {
        setGroup(data.group)
        setShowOutputForm(false)
        setOutputForm({
          title: '',
          type: 'notes',
          summary: '',
          authors: group.viewer.name || '',
          url: '',
          venue: '',
          featured: false,
        })
        notify('ok', 'Output published to the group showcase and club archive.')
      }
    } catch {
      notify('err', 'Network error while publishing output.')
    } finally {
      setSavingOutput(false)
    }
  }

  const handleDeleteOutput = async (outputId: string) => {
    try {
      const res = await frontendFetch(`/api/study-groups/${group.slug}/outputs/${outputId}`, {
        method: 'DELETE',
      })
      const data = await res.json()
      if (!res.ok) {
        notify('err', data.error || 'Could not remove output.')
        return
      }
      setGroup(data.group)
      notify('ok', 'Output removed.')
    } catch {
      notify('err', 'Network error while deleting output.')
    }
  }

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingEvent(true)
    try {
      const res = await frontendFetch(`/api/study-groups/${group.slug}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...eventForm,
          startsAt: new Date(eventForm.startsAt).toISOString(),
          endsAt: new Date(eventForm.endsAt).toISOString(),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        notify('err', data.error || 'Could not add session.')
      } else {
        setGroup(data.group)
        setShowEventForm(false)
        setEventForm({
          title: '',
          description: '',
          eventType: 'sync',
          startsAt: '',
          endsAt: '',
          location: 'Google Meet · Link in private workspace',
        })
        notify('ok', 'Session added. Members can now sync it to Google Calendar.')
      }
    } catch {
      notify('err', 'Network error while adding session.')
    } finally {
      setSavingEvent(false)
    }
  }

  const handleDeleteEvent = async (eventId: string) => {
    try {
      const res = await frontendFetch(`/api/study-groups/${group.slug}/events/${eventId}`, {
        method: 'DELETE',
      })
      const data = await res.json()
      if (!res.ok) {
        notify('err', data.error || 'Could not remove session.')
        return
      }
      setGroup(data.group)
      notify('ok', 'Session removed.')
    } catch {
      notify('err', 'Network error while deleting session.')
    }
  }

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingSettings(true)
    try {
      const payload: Record<string, string> = {
        status: settingsForm.status,
        classroomUrl: settingsForm.classroomUrl,
        meetUrl: settingsForm.meetUrl,
        discordUrl: settingsForm.discordUrl,
      }
      if (settingsForm.discordWebhookUrl.trim()) {
        payload.discordWebhookUrl = settingsForm.discordWebhookUrl.trim()
      }
      const res = await frontendFetch(`/api/study-groups/${group.slug}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) {
        notify('err', data.error || 'Could not save changes.')
      } else {
        setGroup(data.group)
        setShowSettings(false)
        notify('ok', 'Study group settings saved.')
      }
    } catch {
      notify('err', 'Network error while saving settings.')
    } finally {
      setSavingSettings(false)
    }
  }

  const handleCalendarSync = async (eventId?: string) => {
    setCalendarScopePrompt(false)
    if (eventId) setSyncingEventId(eventId)
    else setSyncingAll(true)

    try {
      const res = await frontendFetch(`/api/study-groups/${group.slug}/calendar-sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventId ? { eventId } : {}),
      })
      const data = await res.json()
      if (!res.ok) {
        if (
          data.code === 'CALENDAR_SCOPE_REQUIRED' ||
          data.code === 'GOOGLE_NOT_LINKED' ||
          data.code === 'TOKEN_REFRESH_FAILED'
        ) {
          setCalendarScopePrompt(true)
        }
        notify('err', data.error || 'Google Calendar sync failed.')
        return
      }
      if (data.group) setGroup(data.group)
      notify(
        'ok',
        eventId
          ? 'Event synced to your Google Calendar.'
          : 'Upcoming sessions synced to your Google Calendar.',
      )
    } catch {
      notify('err', 'Network error while syncing Google Calendar.')
    } finally {
      setSyncingEventId(null)
      setSyncingAll(false)
    }
  }

  return (
    <div className="bg-canvas pb-24">
      {/* Feedback Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-6 right-6 z-50 flex max-w-sm items-center gap-3 rounded-2xl border px-4 py-3 text-sm shadow-xl ${
            toast.kind === 'ok'
              ? 'border-[#0E7C5B]/30 bg-obsidian text-obsidian-ink'
              : 'border-red-300 bg-red-50 text-red-900 dark:border-red-500/40 dark:bg-red-950 dark:text-red-100'
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Hero header */}
      <section className="border-b border-line bg-surface/60">
        <div className="mx-auto max-w-[1320px] px-5 pb-12 pt-10 sm:px-8 sm:pt-14">
          <Link
            href="/study-groups"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Study Groups
          </Link>

          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${statusMeta.pillClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
              {statusMeta.label}
            </span>
            <span className="rounded-full border border-line bg-canvas px-3 py-1 font-mono text-xs text-ink-muted">
              {toSuperscriptCode(group.code)} · {group.cohort}
            </span>
            <span className="rounded-full border border-line bg-canvas px-3 py-1 text-xs font-medium text-ink">
              {SKILL_LABELS[group.skillLevel]}
            </span>
          </div>

          <h1 className="mt-5 max-w-4xl font-display text-4xl font-semibold leading-[0.98] tracking-[-0.04em] text-ink sm:text-6xl">
            {group.title}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
            {group.tagline}
          </p>

          <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-xs text-ink-muted sm:text-sm">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-gold" />
              {group.timeCommitment}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4 text-gold" />
              {group.members.length} / {group.maxMembers} members
            </span>
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="h-4 w-4 text-gold" />
              {group.outputs.length} published {group.outputs.length === 1 ? 'output' : 'outputs'}
            </span>
            <span className="text-ink">{group.topic}</span>
          </div>
        </div>
      </section>

      {/* Main two-column layout */}
      <div className="mx-auto grid max-w-[1320px] gap-10 px-5 pt-12 sm:px-8 lg:grid-cols-[1.45fr_0.85fr] lg:items-start">
        {/* Main Column */}
        <div className="space-y-14">
          {/* Overview & Goal */}
          <section>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
              Track overview &amp; goal
            </h2>
            <p className="mt-4 max-w-[68ch] text-[15px] leading-relaxed text-ink-muted">
              {group.description}
            </p>
            <div className="mt-5 rounded-2xl border border-line bg-surface p-5">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
                Target outcome
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink sm:text-[15px]">
                {group.goal}
              </p>
            </div>
          </section>

          {/* Public Showcase: Achievements & Publications */}
          <section id="outputs">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
              <div>
                <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                  Publications &amp; achievements
                </h2>
                <p className="mt-1 text-sm text-ink-muted">
                  Public showcase of everything produced by this track.
                </p>
              </div>
              {group.viewer.hasWorkspaceAccess && (
                <button
                  type="button"
                  onClick={() => setShowOutputForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-medium text-canvas hover:bg-gold hover:text-obsidian"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Publish output
                </button>
              )}
            </div>

            {/* Publish Output Form */}
            {showOutputForm && (
              <form
                onSubmit={handlePublishOutput}
                className="mt-5 space-y-3 rounded-2xl border border-line bg-surface p-5"
              >
                <p className="text-sm font-medium text-ink">Publish a new group output</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    value={outputForm.title}
                    onChange={(e) => setOutputForm({ ...outputForm, title: e.target.value })}
                    placeholder="Title of paper, slides, notes, or repo"
                    className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm sm:col-span-2"
                  />
                  <select
                    value={outputForm.type}
                    onChange={(e) =>
                      setOutputForm({ ...outputForm, type: e.target.value as PublicationType })
                    }
                    className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm"
                  >
                    {Object.entries(PUBLICATION_TYPE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    type="url"
                    value={outputForm.url}
                    onChange={(e) => setOutputForm({ ...outputForm, url: e.target.value })}
                    placeholder="https://arxiv.org/… or GitHub / PDF URL"
                    className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm"
                  />
                  <input
                    required
                    value={outputForm.authors}
                    onChange={(e) => setOutputForm({ ...outputForm, authors: e.target.value })}
                    placeholder="Authors / Contributors"
                    className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm"
                  />
                  <input
                    value={outputForm.venue}
                    onChange={(e) => setOutputForm({ ...outputForm, venue: e.target.value })}
                    placeholder="Venue / Event (optional)"
                    className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm"
                  />
                  <textarea
                    required
                    rows={2}
                    value={outputForm.summary}
                    onChange={(e) => setOutputForm({ ...outputForm, summary: e.target.value })}
                    placeholder="Concise summary of results or contents."
                    className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm sm:col-span-2"
                  />
                </div>
                {group.viewer.canManage && (
                  <label className="inline-flex items-center gap-2 text-xs text-ink">
                    <input
                      type="checkbox"
                      checked={outputForm.featured}
                      onChange={(e) => setOutputForm({ ...outputForm, featured: e.target.checked })}
                    />
                    Feature on homepage
                  </label>
                )}
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowOutputForm(false)}
                    className="rounded-full border border-line bg-canvas px-4 py-1.5 text-xs font-medium text-ink-muted"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingOutput}
                    className="rounded-full bg-ink px-4 py-1.5 text-xs font-medium text-canvas hover:bg-gold hover:text-obsidian disabled:opacity-60"
                  >
                    {savingOutput ? 'Publishing…' : 'Publish'}
                  </button>
                </div>
              </form>
            )}

            {/* Output type filters */}
            {group.outputs.length > 0 && (
              <div
                role="group"
                aria-label="Filter outputs by type"
                className="mt-5 flex flex-wrap gap-2"
              >
                {(['all', 'publication', 'preprint', 'slides', 'notes', 'repository', 'achievement'] as const).map(
                  (t) => {
                    const count =
                      t === 'all'
                        ? group.outputs.length
                        : group.outputs.filter((o) => o.type === t).length
                    if (t !== 'all' && count === 0) return null
                    return (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={outputFilter === t}
                        onClick={() => setOutputFilter(t)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                          outputFilter === t
                            ? 'border-ink bg-ink text-canvas'
                            : 'border-line text-ink-muted hover:text-ink'
                        }`}
                      >
                        {t === 'all' ? `All (${count})` : `${PUBLICATION_TYPE_LABELS[t]} (${count})`}
                      </button>
                    )
                  },
                )}
              </div>
            )}

            <div className="mt-5 space-y-3">
              {visibleOutputs.length === 0 ? (
                <div className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-ink-muted">
                  No outputs published in this category yet.
                </div>
              ) : (
                visibleOutputs.map((out) => (
                  <article
                    key={out.id}
                    className="rounded-2xl border border-line bg-canvas p-5 transition-colors hover:border-ink/25"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 font-mono text-[11px] text-ink">
                          {PUBLICATION_TYPE_LABELS[out.type]}
                        </span>
                        {out.venue && (
                          <span className="text-xs text-ink-muted">{out.venue}</span>
                        )}
                        <span className="font-mono text-[11px] text-ink-muted">
                          {formatShortDate(out.publishedAt)}
                        </span>
                      </div>
                      {(group.viewer.canManage ||
                        (group.viewer.userId && out.createdById === group.viewer.userId)) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteOutput(out.id)}
                          aria-label={`Remove ${out.title}`}
                          className="text-ink-muted hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <h3 className="mt-3 font-display text-xl font-medium leading-snug text-ink">
                      {out.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                      {out.summary}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                      <span className="text-xs text-ink-muted">{out.authors}</span>
                      <a
                        href={out.url}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Open artifact: ${out.title}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-ink hover:text-gold"
                      >
                        Open artifact <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>

          {/* Schedule, Deadlines & Google Calendar Sync */}
          <section id="schedule">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
              <div>
                <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                  Upcoming syncs &amp; deadlines
                </h2>
                <p className="mt-1 text-sm text-ink-muted">
                  Sync weekly Meet sessions and Classroom deadlines directly to your Google Calendar.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {group.viewer.hasWorkspaceAccess && group.events.length > 0 && (
                  <button
                    type="button"
                    disabled={syncingAll}
                    onClick={() => handleCalendarSync()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:border-ink disabled:opacity-60"
                  >
                    <Calendar className="h-3.5 w-3.5 text-gold" />
                    {syncingAll ? 'Syncing…' : 'Sync all to Google Calendar'}
                  </button>
                )}
                {group.viewer.canManage && (
                  <button
                    type="button"
                    onClick={() => setShowEventForm((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-xs font-medium text-canvas hover:bg-gold hover:text-obsidian"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add session
                  </button>
                )}
              </div>
            </div>

            {calendarScopePrompt && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/35 bg-gold/10 p-4 text-xs text-ink">
                <p className="max-w-lg leading-relaxed">
                  Google Calendar permission is required to push events automatically. Reconnect Google and allow Calendar access.
                </p>
                <GoogleSignInButton
                  callbackURL={`/study-groups/${group.slug}`}
                  label="Link Google Calendar"
                  googleConfigured={googleConfigured}
                  variant="ink"
                />
              </div>
            )}

            {showEventForm && (
              <form
                onSubmit={handleAddEvent}
                className="mt-5 space-y-3 rounded-2xl border border-line bg-surface p-5"
              >
                <p className="text-sm font-medium text-ink">Add session or deadline</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    value={eventForm.title}
                    onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                    placeholder="Session or deadline title"
                    className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm sm:col-span-2"
                  />
                  <select
                    value={eventForm.eventType}
                    onChange={(e) =>
                      setEventForm({
                        ...eventForm,
                        eventType: e.target.value as 'sync' | 'deadline' | 'workshop' | 'milestone',
                      })
                    }
                    className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm"
                  >
                    <option value="sync">Weekly Sync</option>
                    <option value="deadline">Classroom Deadline</option>
                    <option value="workshop">Workshop</option>
                    <option value="milestone">Milestone</option>
                  </select>
                  <input
                    value={eventForm.location}
                    onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
                    placeholder="Location / Meet note"
                    className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm"
                  />
                  <label className="block text-xs text-ink-muted">
                    Starts at
                    <input
                      required
                      type="datetime-local"
                      value={eventForm.startsAt}
                      onChange={(e) => setEventForm({ ...eventForm, startsAt: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink"
                    />
                  </label>
                  <label className="block text-xs text-ink-muted">
                    Ends at
                    <input
                      required
                      type="datetime-local"
                      value={eventForm.endsAt}
                      onChange={(e) => setEventForm({ ...eventForm, endsAt: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink"
                    />
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={eventForm.description}
                    onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                    placeholder="What to prepare or submit."
                    className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm sm:col-span-2"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowEventForm(false)}
                    className="rounded-full border border-line bg-canvas px-4 py-1.5 text-xs font-medium text-ink-muted"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEvent}
                    className="rounded-full bg-ink px-4 py-1.5 text-xs font-medium text-canvas hover:bg-gold hover:text-obsidian disabled:opacity-60"
                  >
                    {savingEvent ? 'Adding…' : 'Save session'}
                  </button>
                </div>
              </form>
            )}

            <div className="mt-5 space-y-3">
              {group.events.length === 0 ? (
                <div className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-ink-muted">
                  No upcoming sessions or deadlines scheduled yet.
                </div>
              ) : (
                group.events.map((ev) => {
                  const syncedRecord = group.viewer.calendarSyncedEvents[ev.id]
                  return (
                    <div
                      key={ev.id}
                      className="flex flex-col justify-between gap-4 rounded-2xl border border-line bg-canvas p-5 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 font-mono text-[10.5px] text-ink">
                            {EVENT_TYPE_LABELS[ev.eventType]}
                          </span>
                          <span className="font-mono text-xs text-gold">
                            {formatEventDateTime(ev.startsAt, ev.endsAt)}
                          </span>
                        </div>
                        <h3 className="font-display text-lg font-medium text-ink">
                          {ev.title}
                        </h3>
                        <p className="text-sm text-ink-muted">{ev.description}</p>
                        {ev.location && (
                          <p className="text-xs text-ink-muted">{ev.location}</p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {group.viewer.hasWorkspaceAccess && (
                          syncedRecord ? (
                            <a
                              href={syncedRecord.googleHtmlLink || 'https://calendar.google.com'}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#0E7C5B]/30 bg-[#0E7C5B]/10 px-3 py-1.5 text-xs font-medium text-[#0A5C43] dark:border-[#2FC497]/35 dark:bg-[#2FC497]/12 dark:text-[#4DE0B2]"
                            >
                              <CalendarCheck2 className="h-3.5 w-3.5" />
                              Synced · Open
                            </a>
                          ) : (
                            <button
                              type="button"
                              disabled={syncingEventId === ev.id}
                              onClick={() => handleCalendarSync(ev.id)}
                              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:border-ink disabled:opacity-60"
                            >
                              <Calendar className="h-3.5 w-3.5 text-gold" />
                              {syncingEventId === ev.id ? 'Syncing…' : 'Sync to Calendar'}
                            </button>
                          )
                        )}
                        {group.viewer.canManage && (
                          <button
                            type="button"
                            onClick={() => handleDeleteEvent(ev.id)}
                            aria-label={`Remove ${ev.title}`}
                            className="grid h-8 w-8 place-items-center rounded-full border border-line text-ink-muted hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </section>

          {/* Team & Leads */}
          <section>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Team &amp; leads
            </h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {[...leads, ...regularMembers].map((member) => {
                const initials = member.displayName
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()
                return (
                  <div
                    key={member.id}
                    className="flex items-start gap-3.5 rounded-2xl border border-line bg-surface p-4"
                  >
                    {member.avatarUrl ? (
                      <img
                        src={member.avatarUrl}
                        alt={member.displayName}
                        className="h-10 w-10 rounded-full object-cover"
                      />
                    ) : (
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-canvas">
                        {initials}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium text-ink">
                          {member.displayName}
                        </p>
                        {member.role === 'lead' && (
                          <span className="rounded-full bg-gold/15 px-2 py-0.5 font-mono text-[10px] font-medium text-[#8B5B00] dark:text-gold-bright">
                            Lead
                          </span>
                        )}
                      </div>
                      {member.background && (
                        <p className="mt-0.5 text-xs leading-snug text-ink-muted">
                          {member.background}
                        </p>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        </div>

        {/* Sticky Side Rail */}
        <aside
          aria-label="Study group membership and workspace"
          className="space-y-5 lg:sticky lg:top-24"
        >
          {/* Private Workspace Card (Unlocked for approved members) */}
          {group.viewer.hasWorkspaceAccess && group.workspace ? (
            <div className="rounded-[22px] border border-obsidian-line bg-obsidian p-6 text-obsidian-ink">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-medium text-obsidian-ink">
                  Private workspace
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#2FC497]/15 px-2.5 py-0.5 font-mono text-[10.5px] text-[#2FC497]">
                  <Check className="h-3 w-3" /> Unlocked
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-obsidian-muted">
                All study sessions, PDFs, and daily discussions run inside Google apps and Discord.
              </p>

              <div className="mt-5 space-y-2.5">
                {group.workspace.classroomUrl && (
                  <a
                    href={group.workspace.classroomUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-xl border border-obsidian-line bg-white/5 px-4 py-3 text-sm font-medium text-obsidian-ink transition-colors hover:border-gold-bright hover:text-gold-bright"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <GraduationCap className="h-4 w-4 text-gold-bright" />
                      Google Classroom
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-70" />
                  </a>
                )}
                {group.workspace.meetUrl && (
                  <a
                    href={group.workspace.meetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-xl border border-obsidian-line bg-white/5 px-4 py-3 text-sm font-medium text-obsidian-ink transition-colors hover:border-gold-bright hover:text-gold-bright"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Video className="h-4 w-4 text-gold-bright" />
                      Google Meet
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-70" />
                  </a>
                )}
                {group.workspace.discordUrl && (
                  <a
                    href={group.workspace.discordUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-xl border border-obsidian-line bg-white/5 px-4 py-3 text-sm font-medium text-obsidian-ink transition-colors hover:border-gold-bright hover:text-gold-bright"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <MessageSquare className="h-4 w-4 text-gold-bright" />
                      Discord Channel
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-70" />
                  </a>
                )}
              </div>

              <div className="mt-5 border-t border-obsidian-line pt-4">
                <p className="text-[11px] leading-relaxed text-obsidian-muted">
                  Google Calendar:{' '}
                  {group.viewer.hasGoogleCalendarLinked
                    ? 'Connected — use Sync buttons on sessions.'
                    : 'Allow Calendar access when signing in to sync deadlines.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-[22px] border border-line bg-surface p-6">
              <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
                <Lock className="h-3.5 w-3.5 text-gold" />
                <span>Member workspace links</span>
              </div>

              {group.viewer.membershipStatus === 'pending' ? (
                <div className="mt-4">
                  <h2 className="font-display text-xl font-medium text-ink">
                    Application pending review
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    Once a track lead approves your request, Google Classroom, Google Meet, and Discord links will unlock here automatically.
                  </p>
                </div>
              ) : group.status === 'open' ? (
                <div className="mt-4">
                  <h2 className="font-display text-2xl font-medium tracking-tight text-ink">
                    Apply to join
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                    Approved members automatically unlock Google Classroom, Google Meet, Discord, and Google Calendar sync.
                  </p>

                  {!group.viewer.signedIn ? (
                    <div className="mt-5">
                      <GoogleSignInButton
                        callbackURL={`/study-groups/${group.slug}`}
                        label="Sign in with Google to apply"
                        googleConfigured={googleConfigured}
                        variant="ink"
                        className="w-full"
                      />
                    </div>
                  ) : (
                    <form onSubmit={handleApply} className="mt-5 space-y-3">
                      <input
                        required
                        value={applyForm.discordHandle}
                        onChange={(e) =>
                          setApplyForm({ ...applyForm, discordHandle: e.target.value })
                        }
                        placeholder="Discord handle (e.g., @username)"
                        className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm focus:border-ink focus:outline-none"
                      />
                      <input
                        required
                        minLength={5}
                        value={applyForm.background}
                        onChange={(e) =>
                          setApplyForm({ ...applyForm, background: e.target.value })
                        }
                        placeholder="Background (e.g., M1 Physics / L3 CS)"
                        className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm focus:border-ink focus:outline-none"
                      />
                      <textarea
                        required
                        minLength={15}
                        rows={3}
                        value={applyForm.motivation}
                        onChange={(e) =>
                          setApplyForm({ ...applyForm, motivation: e.target.value })
                        }
                        placeholder="Why do you want to join this track?"
                        className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm focus:border-ink focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={applying}
                        className="w-full rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-canvas transition-colors hover:bg-gold hover:text-obsidian disabled:opacity-60"
                      >
                        {applying ? 'Submitting…' : 'Apply to join'}
                      </button>
                    </form>
                  )}
                </div>
              ) : group.status === 'closed' ? (
                <div className="mt-4">
                  <h2 className="font-display text-xl font-medium text-ink">
                    Cohort is full &amp; active
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    This team is actively working through readings and experiments. You can still browse all published outputs and upcoming milestones.
                  </p>
                </div>
              ) : (
                <div className="mt-4">
                  <h2 className="font-display text-xl font-medium text-ink">
                    Completed public archive
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    This track has finished. All publications, slides, notes, and code repositories remain publicly accessible on this page.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Lead & Admin Control Panel */}
          {group.viewer.canManage && (
            <div className="rounded-[22px] border border-line bg-canvas p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-ink">
                  Lead controls
                </h2>
                <button
                  type="button"
                  onClick={() => setShowSettings((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1 text-xs font-medium text-ink-muted hover:text-ink"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  {showSettings ? 'Hide settings' : 'Edit track'}
                </button>
              </div>

              {showSettings && (
                <form onSubmit={handleSaveSettings} className="mt-4 space-y-3 border-t border-line pt-4">
                  <label className="block text-xs text-ink-muted">
                    Status
                    <select
                      value={settingsForm.status}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          status: e.target.value as StudyGroupStatus,
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
                    >
                      <option value="open">Open</option>
                      <option value="closed">Closed (Active)</option>
                      <option value="finished">Finished</option>
                    </select>
                  </label>
                  <input
                    type="url"
                    value={settingsForm.classroomUrl}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, classroomUrl: e.target.value })
                    }
                    placeholder="Google Classroom URL"
                    className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink"
                  />
                  <input
                    type="url"
                    value={settingsForm.meetUrl}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, meetUrl: e.target.value })
                    }
                    placeholder="Google Meet URL"
                    className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink"
                  />
                  <input
                    type="url"
                    value={settingsForm.discordUrl}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, discordUrl: e.target.value })
                    }
                    placeholder="Discord URL"
                    className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink"
                  />
                  <input
                    type="url"
                    value={settingsForm.discordWebhookUrl}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, discordWebhookUrl: e.target.value })
                    }
                    placeholder={
                      group.discordWebhookConfigured
                        ? 'Replace Discord webhook URL (configured)'
                        : 'Discord webhook URL (optional)'
                    }
                    className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink"
                  />
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="w-full rounded-full bg-ink px-4 py-2 text-xs font-medium text-canvas hover:bg-gold hover:text-obsidian disabled:opacity-60"
                  >
                    {savingSettings ? 'Saving…' : 'Save changes'}
                  </button>
                </form>
              )}

              {/* Pending Applications Inbox */}
              <div className="mt-5 border-t border-line pt-4">
                <p className="text-xs font-medium text-ink">
                  Pending applications ({group.pendingApplications.length})
                </p>
                {group.pendingApplications.length === 0 ? (
                  <p className="mt-2 text-xs text-ink-muted">No pending applications.</p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {group.pendingApplications.map((app) => (
                      <div
                        key={app.id}
                        className="rounded-xl border border-line bg-surface p-3.5 text-xs"
                      >
                        <p className="font-medium text-ink">{app.displayName}</p>
                        <p className="text-ink-muted">
                          {app.email}
                          {app.discordHandle ? ` · ${app.discordHandle}` : ''}
                        </p>
                        {app.background && (
                          <p className="mt-1.5 text-ink">{app.background}</p>
                        )}
                        {app.motivation && (
                          <p className="mt-1 leading-relaxed text-ink-muted">
                            {app.motivation}
                          </p>
                        )}
                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleMemberDecision(app.id, 'approved')}
                            className="flex-1 rounded-full bg-[#0E7C5B] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMemberDecision(app.id, 'rejected')}
                            className="rounded-full border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-ink"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
