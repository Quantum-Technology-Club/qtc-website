import type {
  GroupEventType,
  PublicationType,
  SkillLevel,
  StudyGroupStatus,
} from '@/db/schema'

export const STATUS_META: Record<
  StudyGroupStatus,
  { label: string; shortLabel: string; dotClass: string; pillClass: string; obsidianDot: string }
> = {
  open: {
    label: 'Open',
    shortLabel: 'Open',
    dotClass: 'bg-[#0E7C5B] dark:bg-[#2FC497]',
    pillClass:
      'border-[#0E7C5B]/25 bg-[#0E7C5B]/8 text-[#0A5C43] dark:border-[#2FC497]/30 dark:bg-[#2FC497]/12 dark:text-[#4DE0B2]',
    obsidianDot: '#2FC497',
  },
  closed: {
    label: 'Closed (Active)',
    shortLabel: 'Active',
    dotClass: 'bg-[#CE8801] dark:bg-[#E8A317]',
    pillClass:
      'border-[#CE8801]/35 bg-[#CE8801]/10 text-[#8B5B00] dark:border-[#E8A317]/35 dark:bg-[#E8A317]/15 dark:text-[#F5B93A]',
    obsidianDot: '#E8A317',
  },
  finished: {
    label: 'Finished',
    shortLabel: 'Finished',
    dotClass: 'bg-[#5A5D66] dark:bg-[#9EA2AB]',
    pillClass:
      'border-[#5A5D66]/25 bg-[#5A5D66]/8 text-[#3E4148] dark:border-[#9EA2AB]/30 dark:bg-[#9EA2AB]/12 dark:text-[#C4C7CE]',
    obsidianDot: '#9EA2AB',
  },
}

export const SKILL_LABELS: Record<SkillLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  research: 'Research',
}

export const PUBLICATION_TYPE_LABELS: Record<PublicationType, string> = {
  publication: 'Publication',
  preprint: 'Preprint',
  slides: 'Slides',
  notes: 'Study Notes',
  repository: 'Code Repo',
  achievement: 'Achievement',
}

export const EVENT_TYPE_LABELS: Record<GroupEventType, string> = {
  sync: 'Weekly Sync',
  deadline: 'Classroom Deadline',
  workshop: 'Workshop',
  milestone: 'Milestone',
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatEventDateTime(startsAt: string, endsAt?: string): string {
  const s = new Date(startsAt)
  if (Number.isNaN(s.getTime())) return startsAt
  const datePart = s.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
  const startTime = s.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  if (!endsAt) return `${datePart} · ${startTime}`
  const e = new Date(endsAt)
  const endTime = Number.isNaN(e.getTime())
    ? ''
    : e.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
  return endTime ? `${datePart} · ${startTime}–${endTime}` : `${datePart} · ${startTime}`
}

export function toSuperscriptCode(code: string): string {
  const map: Record<string, string> = {
    '0': '⁰',
    '1': '¹',
    '2': '²',
    '3': '³',
    '4': '⁴',
    '5': '⁵',
    '6': '⁶',
    '7': '⁷',
    '8': '⁸',
    '9': '⁹',
  }
  return code
    .split('')
    .map((ch) => map[ch] ?? ch)
    .join('')
}
