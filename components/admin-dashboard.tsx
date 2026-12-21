'use client'

import Link from 'next/link'
import { useState } from 'react'
import { frontendFetch } from '@/lib/client-api'
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  Check,
  Eye,
  EyeOff,
  Inbox,
  MapPin,
  Pencil,
  Plus,
  Shield,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import type { AdminOverview } from '@/lib/admin'
import type { ClubEventItem } from '@/lib/events'
import type { CampusPoleItem } from '@/lib/poles'
import type {
  ClubEventStatus,
  PoleStatus,
  PublicationType,
  StudyGroupStatus,
} from '@/db/schema'
import {
  PUBLICATION_TYPE_LABELS,
  SKILL_LABELS,
  STATUS_META,
  formatShortDate,
  toSuperscriptCode,
} from '@/lib/format'

type Tab = 'events' | 'poles' | 'groups' | 'applications' | 'publications' | 'users'

const EMPTY_POLE_FORM = {
  code: '',
  name: '',
  institution: '',
  city: '',
  status: 'establishing' as PoleStatus,
  presidentName: '',
  vicePresidentName: '',
  description: '',
  mapsUrl: '',
  membershipFormUrl: '',
  membershipFormPublished: false,
  published: true,
  sortOrder: 0,
}

const EMPTY_EVENT_FORM = {
  title: '',
  subtitle: '',
  category: 'Flagship Event',
  status: 'upcoming' as ClubEventStatus,
  dateDisplay: '',
  startsAt: '',
  endsAt: '',
  location: 'USTHB · Bab Ezzouar · Algiers',
  description: '',
  externalUrl: '',
  featured: false,
  published: true,
}

function toDatetimeLocal(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function AdminDashboard({
  initialOverview,
  currentUserId,
  currentUserEmail,
}: {
  initialOverview: AdminOverview
  currentUserId: string
  currentUserEmail: string
}) {
  const [overview, setOverview] = useState<AdminOverview>(initialOverview)
  const [tab, setTab] = useState<Tab>('events')
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  // Event modal/form state
  const [showEventModal, setShowEventModal] = useState(false)
  const [editingEventId, setEditingEventId] = useState<string | null>(null)
  const [eventForm, setEventForm] = useState(EMPTY_EVENT_FORM)
  const [savingEvent, setSavingEvent] = useState(false)

  // Pole modal/form state
  const [showPoleModal, setShowPoleModal] = useState(false)
  const [editingPoleId, setEditingPoleId] = useState<string | null>(null)
  const [poleForm, setPoleForm] = useState(EMPTY_POLE_FORM)
  const [savingPole, setSavingPole] = useState(false)

  // Publication quick-add state
  const [showPubForm, setShowPubForm] = useState(false)
  const [pubForm, setPubForm] = useState({
    groupSlug: overview.groups[0]?.slug ?? '',
    title: '',
    type: 'publication' as PublicationType,
    authors: '',
    venue: '',
    url: '',
    summary: '',
    featured: true,
  })
  const [savingPub, setSavingPub] = useState(false)

  const notify = (kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text })
    window.setTimeout(() => setToast(null), 4500)
  }

  const refreshOverview = async () => {
    const res = await frontendFetch('/api/admin/overview')
    if (res.ok) {
      setOverview(await res.json())
    }
  }

  /* ── Events actions ── */
  const openCreateEvent = () => {
    setEditingEventId(null)
    setEventForm(EMPTY_EVENT_FORM)
    setShowEventModal(true)
  }

  const openEditEvent = (ev: ClubEventItem) => {
    setEditingEventId(ev.id)
    setEventForm({
      title: ev.title,
      subtitle: ev.subtitle ?? '',
      category: ev.category,
      status: ev.status,
      dateDisplay: ev.dateDisplay,
      startsAt: toDatetimeLocal(ev.startsAt),
      endsAt: toDatetimeLocal(ev.endsAt),
      location: ev.location,
      description: ev.description,
      externalUrl: ev.externalUrl ?? '',
      featured: ev.featured,
      published: ev.published,
    })
    setShowEventModal(true)
  }

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingEvent(true)
    try {
      const payload = {
        ...eventForm,
        startsAt: eventForm.startsAt ? new Date(eventForm.startsAt).toISOString() : new Date().toISOString(),
        endsAt: eventForm.endsAt ? new Date(eventForm.endsAt).toISOString() : null,
      }
      const res = await frontendFetch(
        editingEventId ? `/api/admin/events/${editingEventId}` : '/api/admin/events',
        {
          method: editingEventId ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      )
      const data = await res.json()
      if (!res.ok) {
        notify('err', data.error || 'Could not save event.')
        setSavingEvent(false)
        return
      }
      setOverview((prev) => ({ ...prev, events: data.events }))
      setShowEventModal(false)
      notify('ok', editingEventId ? 'Event updated.' : 'Event created and saved.')
    } catch {
      notify('err', 'Network error while saving event.')
    } finally {
      setSavingEvent(false)
    }
  }

  const handlePatchEvent = async (id: string, patch: Record<string, unknown>, message: string) => {
    try {
      const res = await frontendFetch(`/api/admin/events/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })
      const data = await res.json()
      if (!res.ok) {
        notify('err', data.error || 'Could not update event.')
        return
      }
      setOverview((prev) => ({ ...prev, events: data.events }))
      notify('ok', message)
    } catch {
      notify('err', 'Network error while updating event.')
    }
  }

  const handleDeleteEvent = async (id: string, title: string) => {
    if (!window.confirm(`Delete "${title}" permanently?`)) return
    try {
      const res = await frontendFetch(`/api/admin/events/${id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) {
        notify('err', data.error || 'Could not delete event.')
        return
      }
      setOverview((prev) => ({ ...prev, events: data.events }))
      notify('ok', 'Event deleted.')
    } catch {
      notify('err', 'Network error while deleting event.')
    }
  }

  /* ── Poles actions ── */
  const openCreatePole = () => {
    setEditingPoleId(null)
    setPoleForm({ ...EMPTY_POLE_FORM, sortOrder: overview.poles.length + 1 })
    setShowPoleModal(true)
  }

  const openEditPole = (pole: CampusPoleItem) => {
    setEditingPoleId(pole.id)
    setPoleForm({
      code: pole.code,
      name: pole.name,
      institution: pole.institution,
      city: pole.city,
      status: pole.status,
      presidentName: pole.presidentName ?? '',
      vicePresidentName: pole.vicePresidentName ?? '',
      description: pole.description,
      mapsUrl: pole.mapsUrl ?? '',
      membershipFormUrl: pole.membershipFormUrl ?? '',
      membershipFormPublished: pole.membershipFormPublished,
      published: pole.published,
      sortOrder: pole.sortOrder,
    })
    setShowPoleModal(true)
  }

  const handleSavePole = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingPole(true)
    try {
      const res = await frontendFetch(
        editingPoleId ? `/api/admin/poles/${editingPoleId}` : '/api/admin/poles',
        {
          method: editingPoleId ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(poleForm),
        },
      )
      const data = await res.json()
      if (!res.ok) {
        notify('err', data.error || 'Could not save pole.')
        setSavingPole(false)
        return
      }
      setOverview((prev) => ({ ...prev, poles: data.poles }))
      setShowPoleModal(false)
      notify('ok', editingPoleId ? 'Campus pole updated.' : 'Campus pole added.')
    } catch {
      notify('err', 'Network error while saving pole.')
    } finally {
      setSavingPole(false)
    }
  }

  const handlePatchPole = async (id: string, patch: Record<string, unknown>, message: string) => {
    try {
      const res = await frontendFetch(`/api/admin/poles/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })
      const data = await res.json()
      if (!res.ok) {
        notify('err', data.error || 'Could not update pole.')
        return
      }
      setOverview((prev) => ({ ...prev, poles: data.poles }))
      notify('ok', message)
    } catch {
      notify('err', 'Network error while updating pole.')
    }
  }

  const handleDeletePole = async (id: string, name: string) => {
    if (!window.confirm(`Delete campus pole "${name}"?`)) return
    try {
      const res = await frontendFetch(`/api/admin/poles/${id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) {
        notify('err', data.error || 'Could not delete pole.')
        return
      }
      setOverview((prev) => ({ ...prev, poles: data.poles }))
      notify('ok', 'Campus pole removed.')
    } catch {
      notify('err', 'Network error while deleting pole.')
    }
  }

  /* ── Study Group actions ── */
  const handleGroupStatus = async (slug: string, status: StudyGroupStatus) => {
    const res = await frontendFetch(`/api/study-groups/${slug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    if (!res.ok) {
      notify('err', 'Could not update study group status.')
      return
    }
    await refreshOverview()
    notify('ok', `Study group switched to ${STATUS_META[status].label}.`)
  }

  const handleDeleteGroup = async (id: string, title: string) => {
    if (!window.confirm(`Delete study group "${title}" and all its outputs/events?`)) return
    const res = await frontendFetch(`/api/admin/study-groups/${id}`, { method: 'DELETE' })
    if (!res.ok) {
      notify('err', 'Could not delete study group.')
      return
    }
    await refreshOverview()
    notify('ok', 'Study group removed.')
  }

  /* ── Applications actions ── */
  const handleApplication = async (
    groupSlug: string,
    memberId: string,
    status: 'approved' | 'rejected',
  ) => {
    const res = await frontendFetch(`/api/study-groups/${groupSlug}/members/${memberId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    const data = await res.json()
    if (!res.ok) {
      notify('err', data.error || 'Could not process application.')
      return
    }
    await refreshOverview()
    notify(
      'ok',
      status === 'approved'
        ? `Approved${data.discordPing?.sent ? ' and Discord welcome ping sent.' : ' and workspace links unlocked.'}`
        : 'Application declined.',
    )
  }

  /* ── Publications actions ── */
  const handleCreatePub = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pubForm.groupSlug) {
      notify('err', 'Select a study group first.')
      return
    }
    setSavingPub(true)
    try {
      const res = await frontendFetch(`/api/study-groups/${pubForm.groupSlug}/outputs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pubForm),
      })
      const data = await res.json()
      if (!res.ok) {
        notify('err', data.error || 'Could not publish output.')
        setSavingPub(false)
        return
      }
      await refreshOverview()
      setShowPubForm(false)
      setPubForm({
        groupSlug: overview.groups[0]?.slug ?? '',
        title: '',
        type: 'publication',
        authors: '',
        venue: '',
        url: '',
        summary: '',
        featured: true,
      })
      notify('ok', 'Publication added to the archive.')
    } catch {
      notify('err', 'Network error while publishing output.')
    } finally {
      setSavingPub(false)
    }
  }

  const handleDeletePub = async (groupSlug: string, outputId: string) => {
    const res = await frontendFetch(`/api/study-groups/${groupSlug}/outputs/${outputId}`, {
      method: 'DELETE',
    })
    if (!res.ok) {
      notify('err', 'Could not delete publication.')
      return
    }
    await refreshOverview()
    notify('ok', 'Publication removed.')
  }

  /* ── Users actions ── */
  const handleToggleRole = async (userId: string, nextRole: 'admin' | 'member') => {
    const res = await frontendFetch(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: nextRole }),
    })
    const data = await res.json()
    if (!res.ok) {
      notify('err', data.error || 'Could not update role.')
      return
    }
    await refreshOverview()
    notify('ok', `Role updated to ${nextRole}.`)
  }

  const tabs: Array<{ id: Tab; label: string; count: number; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'events', label: 'Events', count: overview.events.length, icon: Calendar },
    { id: 'poles', label: 'Poles', count: overview.poles.length, icon: MapPin },
    { id: 'groups', label: 'Study Groups', count: overview.groups.length, icon: Users },
    { id: 'applications', label: 'Applications', count: overview.pendingApplications.length, icon: Inbox },
    { id: 'publications', label: 'Publications', count: overview.publications.length, icon: BookOpen },
    { id: 'users', label: 'Users', count: overview.users.length, icon: Shield },
  ]

  return (
    <div className="bg-canvas pb-24">
      {toast && (
        <div
          role="status"
          className={`fixed bottom-6 right-6 z-50 flex max-w-sm items-center gap-3 rounded-2xl border px-4 py-3 text-sm shadow-xl ${
            toast.kind === 'ok'
              ? 'border-[#2FC497]/30 bg-obsidian text-obsidian-ink'
              : 'border-red-300 bg-red-50 text-red-900 dark:border-red-500/40 dark:bg-red-950 dark:text-red-100'
          }`}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss">
            <X className="h-4 w-4 opacity-70" />
          </button>
        </div>
      )}

      {/* Header */}
      <section className="mx-auto max-w-[1320px] px-5 pt-14 sm:px-8 sm:pt-20">
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-8">
          <div>
            <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-gold">
              <Shield className="h-3.5 w-3.5" />
              Super Admin Studio
            </p>
            <h1 className="mt-3 font-display text-4xl font-semibold leading-[0.95] tracking-[-0.04em] text-ink sm:text-6xl">
              Manage QTC
            </h1>
            <p className="mt-2 text-sm text-ink-muted">
              Signed in as <span className="font-mono text-ink">{currentUserEmail}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/events"
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-xs font-medium text-ink hover:border-ink/40"
            >
              View Events <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={openCreateEvent}
              className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-medium text-canvas hover:bg-gold hover:text-obsidian"
            >
              <Plus className="h-3.5 w-3.5" />
              Publish event
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            ['Published events', overview.events.filter((e) => e.published).length],
            ['Campus poles', overview.poles.filter((p) => p.published).length],
            ['Study groups', overview.groups.length],
            ['Pending requests', overview.pendingApplications.length],
            ['Archive outputs', overview.publications.length],
          ].map(([label, val]) => (
            <div
              key={label as string}
              className="rounded-2xl border border-line bg-surface p-5"
            >
              <p className="font-mono text-[11px] text-ink-muted">{label}</p>
              <p className="mt-2 font-display text-3xl font-medium tracking-tight text-ink">
                {val}
              </p>
            </div>
          ))}
        </div>

        {/* Segmented tabs */}
        <div className="mt-8 flex flex-wrap gap-1.5 rounded-2xl border border-line bg-surface p-1.5">
          {tabs.map((t) => {
            const Icon = t.icon
            const active = tab === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-canvas text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
                <span className="rounded-full bg-surface-strong px-1.5 py-0.5 font-mono text-[10px] text-ink">
                  {t.count}
                </span>
              </button>
            )
          })}
        </div>

        {/* ── EVENTS TAB ── */}
        {tab === 'events' && (
          <div className="mt-8 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm text-ink-muted">
                Publish, feature, archive, or draft club-wide events dynamically. Featured upcoming events appear on the homepage and Events hero.
              </p>
              <button
                type="button"
                onClick={openCreateEvent}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-medium text-canvas hover:bg-gold hover:text-obsidian"
              >
                <Plus className="h-3.5 w-3.5" />
                New event
              </button>
            </div>

            {overview.events.map((ev) => (
              <article
                key={ev.id}
                className="flex flex-col justify-between gap-5 rounded-[22px] border border-line bg-surface p-6 lg:flex-row lg:items-center"
              >
                <div className="min-w-0 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] ${
                        ev.published
                          ? 'border-[#0E7C5B]/25 bg-[#0E7C5B]/10 text-[#0A5C43] dark:border-[#2FC497]/30 dark:text-[#4DE0B2]'
                          : 'border-line bg-canvas text-ink-muted'
                      }`}
                    >
                      {ev.published ? 'Published' : 'Hidden / Draft'}
                    </span>
                    <span className="rounded-full border border-line bg-canvas px-2.5 py-0.5 font-mono text-[10.5px] text-ink">
                      {ev.category}
                    </span>
                    {ev.featured && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-0.5 font-mono text-[10.5px] text-gold">
                        <Star className="h-3 w-3 fill-current" /> Featured
                      </span>
                    )}
                    <span className="font-mono text-[11px] text-ink-muted">
                      {ev.dateDisplay}
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-2xl font-medium text-ink">
                    {ev.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                    {ev.description}
                  </p>
                  <p className="mt-2 font-mono text-[11px] text-ink-muted">
                    {ev.location}
                    {ev.externalUrl ? ` · ${ev.externalUrl}` : ''}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <select
                    aria-label={`Status for ${ev.title}`}
                    value={ev.status}
                    onChange={(e) =>
                      handlePatchEvent(
                        ev.id,
                        { status: e.target.value },
                        'Event status updated.',
                      )
                    }
                    className="h-9 rounded-full border border-line bg-canvas px-3 text-xs text-ink"
                  >
                    <option value="draft">Draft</option>
                    <option value="upcoming">Upcoming</option>
                    <option value="past">Past</option>
                  </select>

                  <button
                    type="button"
                    onClick={() =>
                      handlePatchEvent(
                        ev.id,
                        { published: !ev.published },
                        ev.published ? 'Event unpublished.' : 'Event published.',
                      )
                    }
                    title={ev.published ? 'Unpublish' : 'Publish'}
                    className="grid h-9 w-9 place-items-center rounded-full border border-line bg-canvas text-ink-muted hover:text-ink"
                  >
                    {ev.published ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handlePatchEvent(
                        ev.id,
                        { featured: !ev.featured },
                        ev.featured ? 'Removed from homepage spotlight.' : 'Featured on homepage.',
                      )
                    }
                    title="Toggle Featured"
                    className={`grid h-9 w-9 place-items-center rounded-full border bg-canvas ${
                      ev.featured
                        ? 'border-gold text-gold'
                        : 'border-line text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Star className={`h-3.5 w-3.5 ${ev.featured ? 'fill-current' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditEvent(ev)}
                    title="Edit event"
                    className="grid h-9 w-9 place-items-center rounded-full border border-line bg-canvas text-ink-muted hover:text-ink"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteEvent(ev.id, ev.title)}
                    title="Delete event"
                    className="grid h-9 w-9 place-items-center rounded-full border border-line bg-canvas text-ink-muted hover:border-red-400 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* ── POLES TAB ── */}
        {tab === 'poles' && (
          <div className="mt-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="max-w-2xl text-sm text-ink-muted">
                Manage QTC campus poles as local extensions of one centralized organization. Assign President &amp; Vice President names, update chapter status, and keep the Google Membership Form hidden until validated.
              </p>
              <button
                type="button"
                onClick={openCreatePole}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-medium text-canvas hover:bg-gold hover:text-obsidian"
              >
                <Plus className="h-3.5 w-3.5" />
                Add pole
              </button>
            </div>

            {overview.poles.map((pole) => (
              <article
                key={pole.id}
                className="flex flex-col justify-between gap-5 rounded-[22px] border border-line bg-surface p-6 lg:flex-row lg:items-center"
              >
                <div className="min-w-0 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-ink-muted">{pole.code}</span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] ${
                        pole.published
                          ? 'border-[#0E7C5B]/25 bg-[#0E7C5B]/10 text-[#0A5C43] dark:border-[#2FC497]/30 dark:text-[#4DE0B2]'
                          : 'border-line bg-canvas text-ink-muted'
                      }`}
                    >
                      {pole.published ? 'Visible' : 'Hidden'}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[10.5px] ${
                        pole.membershipFormPublished
                          ? 'bg-gold/15 text-gold'
                          : 'bg-surface-strong text-ink-muted'
                      }`}
                    >
                      {pole.membershipFormPublished ? 'Membership form LIVE' : 'Form awaiting validation'}
                    </span>
                  </div>
                  <h3 className="mt-2.5 font-display text-2xl font-medium text-ink">
                    {pole.name}
                  </h3>
                  <p className="mt-1 text-xs font-medium text-ink">
                    {pole.institution} · {pole.city}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                    {pole.description}
                  </p>
                  <p className="mt-2 font-mono text-[11px] text-ink-muted">
                    President: {pole.presidentName || 'Not assigned'} · Vice President: {pole.vicePresidentName || 'Not assigned'}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <select
                    aria-label={`Status for ${pole.name}`}
                    value={pole.status}
                    onChange={(e) =>
                      handlePatchPole(
                        pole.id,
                        { status: e.target.value },
                        `${pole.name} status updated.`,
                      )
                    }
                    className="h-9 rounded-full border border-line bg-canvas px-3 text-xs text-ink"
                  >
                    <option value="active">Active</option>
                    <option value="establishing">Establishing</option>
                    <option value="planned">Planned</option>
                  </select>

                  <button
                    type="button"
                    onClick={() =>
                      handlePatchPole(
                        pole.id,
                        { membershipFormPublished: !pole.membershipFormPublished },
                        pole.membershipFormPublished
                          ? 'Membership form hidden from public.'
                          : 'Membership form published publicly.',
                      )
                    }
                    className={`h-9 rounded-full border px-3 text-xs font-medium transition-colors ${
                      pole.membershipFormPublished
                        ? 'border-gold bg-gold/15 text-gold'
                        : 'border-line bg-canvas text-ink-muted hover:text-ink'
                    }`}
                  >
                    {pole.membershipFormPublished ? 'Hide form' : 'Publish form'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handlePatchPole(
                        pole.id,
                        { published: !pole.published },
                        pole.published ? 'Pole hidden.' : 'Pole visible publicly.',
                      )
                    }
                    title={pole.published ? 'Hide pole' : 'Show pole'}
                    className="grid h-9 w-9 place-items-center rounded-full border border-line bg-canvas text-ink-muted hover:text-ink"
                  >
                    {pole.published ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditPole(pole)}
                    title="Edit pole"
                    className="grid h-9 w-9 place-items-center rounded-full border border-line bg-canvas text-ink-muted hover:text-ink"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeletePole(pole.id, pole.name)}
                    title="Delete pole"
                    className="grid h-9 w-9 place-items-center rounded-full border border-line bg-canvas text-ink-muted hover:border-red-400 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* ── STUDY GROUPS TAB ── */}
        {tab === 'groups' && (
          <div className="mt-8 space-y-3">
            {overview.groups.map((g) => (
              <div
                key={g.id}
                className="flex flex-col justify-between gap-4 rounded-[22px] border border-line bg-surface p-6 lg:flex-row lg:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-ink-muted">
                      {toSuperscriptCode(g.code)} · {g.cohort}
                    </span>
                    <span className="rounded-full border border-line bg-canvas px-2.5 py-0.5 text-[11px] text-ink">
                      {SKILL_LABELS[g.skillLevel]}
                    </span>
                    {g.pendingCount > 0 && (
                      <span className="rounded-full bg-gold/15 px-2.5 py-0.5 font-mono text-[10.5px] text-gold">
                        {g.pendingCount} pending
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 font-display text-2xl font-medium text-ink">
                    {g.title}
                  </h3>
                  <p className="mt-1 text-xs text-ink-muted">
                    {g.topic} · {g.approvedMemberCount}/{g.maxMembers} members · {g.outputCount} outputs · Webhook: {g.discordWebhookConfigured ? 'configured' : 'global/none'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Status for ${g.title}`}
                    value={g.status}
                    onChange={(e) =>
                      handleGroupStatus(g.slug, e.target.value as StudyGroupStatus)
                    }
                    className="h-9 rounded-full border border-line bg-canvas px-3 text-xs text-ink"
                  >
                    <option value="open">Open</option>
                    <option value="closed">Closed (Active)</option>
                    <option value="finished">Finished</option>
                  </select>
                  <Link
                    href={`/study-groups/${g.slug}`}
                    className="inline-flex h-9 items-center gap-1 rounded-full border border-line bg-canvas px-3.5 text-xs font-medium text-ink hover:border-ink/40"
                  >
                    Manage <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDeleteGroup(g.id, g.title)}
                    aria-label={`Delete ${g.title}`}
                    className="grid h-9 w-9 place-items-center rounded-full border border-line bg-canvas text-ink-muted hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── APPLICATIONS TAB ── */}
        {tab === 'applications' && (
          <div className="mt-8 space-y-3">
            {overview.pendingApplications.length === 0 ? (
              <div className="rounded-[22px] border border-line bg-surface p-12 text-center text-sm text-ink-muted">
                All caught up — no pending study group applications right now.
              </div>
            ) : (
              overview.pendingApplications.map((app) => (
                <div
                  key={app.id}
                  className="flex flex-col justify-between gap-4 rounded-[22px] border border-line bg-surface p-6 sm:flex-row sm:items-start"
                >
                  <div>
                    <span className="font-mono text-[11px] text-gold">
                      {app.groupCode} · {app.groupTitle}
                    </span>
                    <h3 className="mt-1 font-display text-xl font-medium text-ink">
                      {app.displayName}
                    </h3>
                    <p className="text-xs text-ink-muted">
                      {app.email}
                      {app.discordHandle ? ` · ${app.discordHandle}` : ''}
                      {' · '}
                      {formatShortDate(app.createdAt)}
                    </p>
                    {app.background && (
                      <p className="mt-2 text-sm text-ink">{app.background}</p>
                    )}
                    {app.motivation && (
                      <p className="mt-1 max-w-2xl text-sm text-ink-muted">{app.motivation}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => handleApplication(app.groupSlug, app.id, 'approved')}
                      className="inline-flex items-center gap-1 rounded-full bg-[#0E7C5B] px-4 py-2 text-xs font-medium text-white hover:opacity-90"
                    >
                      <Check className="h-3.5 w-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplication(app.groupSlug, app.id, 'rejected')}
                      className="rounded-full border border-line bg-canvas px-4 py-2 text-xs font-medium text-ink-muted hover:text-ink"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ── PUBLICATIONS TAB ── */}
        {tab === 'publications' && (
          <div className="mt-8 space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowPubForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-medium text-canvas hover:bg-gold hover:text-obsidian"
              >
                <Plus className="h-3.5 w-3.5" />
                Publish artifact
              </button>
            </div>

            {showPubForm && (
              <form
                onSubmit={handleCreatePub}
                className="grid gap-3 rounded-[22px] border border-line bg-surface p-6 sm:grid-cols-2"
              >
                <select
                  required
                  value={pubForm.groupSlug}
                  onChange={(e) => setPubForm({ ...pubForm, groupSlug: e.target.value })}
                  className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink"
                >
                  {overview.groups.map((g) => (
                    <option key={g.id} value={g.slug}>
                      {g.code} · {g.title}
                    </option>
                  ))}
                </select>
                <select
                  value={pubForm.type}
                  onChange={(e) => setPubForm({ ...pubForm, type: e.target.value as PublicationType })}
                  className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink"
                >
                  {Object.entries(PUBLICATION_TYPE_LABELS).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </select>
                <input
                  required
                  value={pubForm.title}
                  onChange={(e) => setPubForm({ ...pubForm, title: e.target.value })}
                  placeholder="Title"
                  className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink sm:col-span-2"
                />
                <input
                  required
                  value={pubForm.authors}
                  onChange={(e) => setPubForm({ ...pubForm, authors: e.target.value })}
                  placeholder="Authors"
                  className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink"
                />
                <input
                  value={pubForm.venue}
                  onChange={(e) => setPubForm({ ...pubForm, venue: e.target.value })}
                  placeholder="Venue (optional)"
                  className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink"
                />
                <input
                  required
                  type="url"
                  value={pubForm.url}
                  onChange={(e) => setPubForm({ ...pubForm, url: e.target.value })}
                  placeholder="https://…"
                  className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink sm:col-span-2"
                />
                <textarea
                  required
                  rows={2}
                  value={pubForm.summary}
                  onChange={(e) => setPubForm({ ...pubForm, summary: e.target.value })}
                  placeholder="Summary"
                  className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink sm:col-span-2"
                />
                <label className="inline-flex items-center gap-2 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={pubForm.featured}
                    onChange={(e) => setPubForm({ ...pubForm, featured: e.target.checked })}
                  />
                  Feature on homepage
                </label>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowPubForm(false)}
                    className="rounded-full border border-line bg-canvas px-4 py-1.5 text-xs text-ink-muted"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingPub}
                    className="rounded-full bg-ink px-4 py-1.5 text-xs font-medium text-canvas hover:bg-gold hover:text-obsidian disabled:opacity-60"
                  >
                    {savingPub ? 'Publishing…' : 'Publish'}
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2.5">
              {overview.publications.map((pub) => (
                <div
                  key={pub.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] text-ink-muted">
                      <span className="rounded-full border border-line bg-canvas px-2 py-0.5 text-ink">
                        {PUBLICATION_TYPE_LABELS[pub.type]}
                      </span>
                      <span>{pub.groupCode} · {pub.groupTitle}</span>
                      <span>{formatShortDate(pub.publishedAt)}</span>
                      {pub.featured && <span className="text-gold">★ Featured</span>}
                    </div>
                    <p className="mt-1.5 font-display text-lg font-medium text-ink">
                      {pub.title}
                    </p>
                    <p className="text-xs text-ink-muted">{pub.authors}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={pub.url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full border border-line bg-canvas px-3 py-1.5 text-xs text-ink hover:border-ink/40"
                    >
                      Open
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDeletePub(pub.groupSlug, pub.id)}
                      aria-label={`Remove ${pub.title}`}
                      className="grid h-8 w-8 place-items-center rounded-full border border-line bg-canvas text-ink-muted hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── USERS TAB ── */}
        {tab === 'users' && (
          <div className="mt-8 space-y-2.5">
            {overview.users.length === 0 ? (
              <div className="rounded-[22px] border border-line bg-surface p-10 text-center text-sm text-ink-muted">
                No users have signed in with Google yet.
              </div>
            ) : (
              overview.users.map((u) => {
                const isEffectiveAdmin = u.role === 'admin' || u.isEnvAdmin
                return (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface px-5 py-4"
                  >
                    <div>
                      <p className="text-sm font-medium text-ink">{u.name}</p>
                      <p className="font-mono text-xs text-ink-muted">{u.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10.5px] ${
                          isEffectiveAdmin
                            ? 'bg-gold/15 text-gold'
                            : 'bg-surface-strong text-ink-muted'
                        }`}
                      >
                        {u.isEnvAdmin ? 'Super Admin (.env)' : u.role}
                      </span>
                      {!u.isEnvAdmin && u.id !== currentUserId && (
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleRole(u.id, u.role === 'admin' ? 'member' : 'admin')
                          }
                          className="rounded-full border border-line bg-canvas px-3 py-1 text-xs font-medium text-ink hover:border-ink/40"
                        >
                          {u.role === 'admin' ? 'Make member' : 'Make admin'}
                        </button>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        )}
      </section>

      {/* Pole Create / Edit Modal */}
      {showPoleModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowPoleModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line bg-canvas p-6 shadow-2xl sm:p-8"
          >
            <div className="flex items-center justify-between gap-4 border-b border-line pb-4">
              <h2 className="font-display text-2xl font-semibold text-ink">
                {editingPoleId ? 'Edit campus pole' : 'Add campus pole'}
              </h2>
              <button
                type="button"
                onClick={() => setShowPoleModal(false)}
                aria-label="Close modal"
                className="grid h-8 w-8 place-items-center rounded-full border border-line text-ink-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSavePole} className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-ink">Pole name</span>
                <input
                  required
                  value={poleForm.name}
                  onChange={(e) => setPoleForm({ ...poleForm, name: e.target.value })}
                  placeholder="e.g., QTC ESI Alger"
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-ink">Code</span>
                <input
                  value={poleForm.code}
                  onChange={(e) => setPoleForm({ ...poleForm, code: e.target.value })}
                  placeholder="P4"
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-ink">Institution</span>
                <input
                  required
                  value={poleForm.institution}
                  onChange={(e) => setPoleForm({ ...poleForm, institution: e.target.value })}
                  placeholder="Full university or school name"
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-ink">City</span>
                <input
                  required
                  value={poleForm.city}
                  onChange={(e) => setPoleForm({ ...poleForm, city: e.target.value })}
                  placeholder="Algiers / Constantine"
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-ink">Status</span>
                <select
                  value={poleForm.status}
                  onChange={(e) =>
                    setPoleForm({ ...poleForm, status: e.target.value as PoleStatus })
                  }
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                >
                  <option value="active">Active</option>
                  <option value="establishing">Establishing</option>
                  <option value="planned">Planned</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-ink">Local President (optional)</span>
                <input
                  value={poleForm.presidentName}
                  onChange={(e) => setPoleForm({ ...poleForm, presidentName: e.target.value })}
                  placeholder="Name once confirmed"
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-ink">Local Vice President (optional)</span>
                <input
                  value={poleForm.vicePresidentName}
                  onChange={(e) => setPoleForm({ ...poleForm, vicePresidentName: e.target.value })}
                  placeholder="Name once confirmed"
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-ink">Description</span>
                <textarea
                  required
                  rows={2}
                  value={poleForm.description}
                  onChange={(e) => setPoleForm({ ...poleForm, description: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-ink">Google Maps URL (optional)</span>
                <input
                  type="url"
                  value={poleForm.mapsUrl}
                  onChange={(e) => setPoleForm({ ...poleForm, mapsUrl: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-ink">Membership Form URL (Google Form)</span>
                <input
                  type="url"
                  value={poleForm.membershipFormUrl}
                  onChange={(e) => setPoleForm({ ...poleForm, membershipFormUrl: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>

              <div className="flex flex-wrap gap-6 sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={poleForm.published}
                    onChange={(e) => setPoleForm({ ...poleForm, published: e.target.checked })}
                  />
                  Visible publicly
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={poleForm.membershipFormPublished}
                    onChange={(e) =>
                      setPoleForm({ ...poleForm, membershipFormPublished: e.target.checked })
                    }
                  />
                  Publish membership form link publicly (after validation)
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setShowPoleModal(false)}
                  className="rounded-full border border-line px-4 py-2 text-xs font-medium text-ink-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPole}
                  className="rounded-full bg-ink px-5 py-2 text-xs font-medium text-canvas hover:bg-gold hover:text-obsidian disabled:opacity-60"
                >
                  {savingPole ? 'Saving…' : editingPoleId ? 'Save changes' : 'Add pole'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Event Create / Edit Modal */}
      {showEventModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowEventModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line bg-canvas p-6 shadow-2xl sm:p-8"
          >
            <div className="flex items-center justify-between gap-4 border-b border-line pb-4">
              <h2 className="font-display text-2xl font-semibold text-ink">
                {editingEventId ? 'Edit event' : 'Publish new event'}
              </h2>
              <button
                type="button"
                onClick={() => setShowEventModal(false)}
                aria-label="Close modal"
                className="grid h-8 w-8 place-items-center rounded-full border border-line text-ink-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-ink">Event title</span>
                <input
                  required
                  value={eventForm.title}
                  onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                  placeholder="e.g., Qiskit Fall Fest 2026"
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-ink">Subtitle (optional)</span>
                <input
                  value={eventForm.subtitle}
                  onChange={(e) => setEventForm({ ...eventForm, subtitle: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-ink">Category</span>
                <input
                  required
                  value={eventForm.category}
                  onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })}
                  placeholder="Flagship Event / Workshop / Talk"
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-ink">Status</span>
                <select
                  value={eventForm.status}
                  onChange={(e) =>
                    setEventForm({ ...eventForm, status: e.target.value as ClubEventStatus })
                  }
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                >
                  <option value="upcoming">Upcoming</option>
                  <option value="past">Past</option>
                  <option value="draft">Draft</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-ink">Display date label</span>
                <input
                  required
                  value={eventForm.dateDisplay}
                  onChange={(e) => setEventForm({ ...eventForm, dateDisplay: e.target.value })}
                  placeholder="29 OCT — 02 NOV 2026"
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-ink">Location</span>
                <input
                  required
                  value={eventForm.location}
                  onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-ink">Starts at</span>
                <input
                  required
                  type="datetime-local"
                  value={eventForm.startsAt}
                  onChange={(e) => setEventForm({ ...eventForm, startsAt: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-ink">Ends at (optional)</span>
                <input
                  type="datetime-local"
                  value={eventForm.endsAt}
                  onChange={(e) => setEventForm({ ...eventForm, endsAt: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-ink">External event URL (optional)</span>
                <input
                  type="url"
                  value={eventForm.externalUrl}
                  onChange={(e) => setEventForm({ ...eventForm, externalUrl: e.target.value })}
                  placeholder="https://…"
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-ink">Description</span>
                <textarea
                  required
                  rows={3}
                  value={eventForm.description}
                  onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </label>

              <div className="flex flex-wrap gap-6 sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={eventForm.published}
                    onChange={(e) => setEventForm({ ...eventForm, published: e.target.checked })}
                  />
                  Published (visible publicly)
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={eventForm.featured}
                    onChange={(e) => setEventForm({ ...eventForm, featured: e.target.checked })}
                  />
                  Featured on homepage &amp; Events hero
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setShowEventModal(false)}
                  className="rounded-full border border-line px-4 py-2 text-xs font-medium text-ink-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEvent}
                  className="rounded-full bg-ink px-5 py-2 text-xs font-medium text-canvas hover:bg-gold hover:text-obsidian disabled:opacity-60"
                >
                  {savingEvent ? 'Saving…' : editingEventId ? 'Save changes' : 'Create event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
