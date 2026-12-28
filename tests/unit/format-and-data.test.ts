import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  EVENT_TYPE_LABELS,
  PUBLICATION_TYPE_LABELS,
  SKILL_LABELS,
  STATUS_META,
  formatEventDateTime,
  formatShortDate,
  toSuperscriptCode,
} from '@/lib/format'
import { cn } from '@/lib/utils'
import { founders, site, socials } from '@/lib/data'

describe('format helpers', () => {
  it('formats valid ISO dates and falls back cleanly on invalid strings', () => {
    assert.match(formatShortDate('2026-10-29T10:00:00.000Z'), /2026/)
    assert.equal(formatShortDate('not-a-date'), 'not-a-date')

    const range = formatEventDateTime(
      '2026-12-26T18:00:00.000Z',
      '2026-12-26T19:30:00.000Z',
    )
    assert.match(range, /·/)
    assert.match(range, /–/)
    assert.equal(formatEventDateTime('invalid'), 'invalid')
  })

  it('converts cohort codes to superscript digits', () => {
    assert.equal(toSuperscriptCode('Q1'), 'Q¹')
    assert.equal(toSuperscriptCode('Q2'), 'Q²')
    assert.equal(toSuperscriptCode('Q10'), 'Q¹⁰')
  })

  it('exposes complete label dictionaries', () => {
    assert.deepEqual(Object.keys(STATUS_META).sort(), ['closed', 'finished', 'open'])
    assert.deepEqual(Object.keys(SKILL_LABELS).sort(), [
      'advanced',
      'beginner',
      'intermediate',
      'research',
    ])
    assert.equal(PUBLICATION_TYPE_LABELS.preprint, 'Preprint')
    assert.equal(EVENT_TYPE_LABELS.deadline, 'Classroom Deadline')
  })
})

describe('cn & static club data', () => {
  it('merges Tailwind utility classes properly', () => {
    assert.equal(cn('px-2 py-1', 'px-4', false && 'hidden'), 'py-1 px-4')
  })

  it('loads valid QTC site metadata, socials, and founders', () => {
    assert.ok(site.name.length > 0)
    assert.ok(socials.length > 0)
    assert.ok(founders.length > 0)
  })
})
