import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  GOOGLE_CALENDAR_SCOPE,
  getAdminEmails,
  isClubAdmin,
  isGoogleOAuthConfigured,
  resolveAuthSecret,
} from '@/lib/auth-helpers'
import { frontendFetch } from '@/lib/client-api'
import {
  FRONTEND_CLIENT_HEADER,
  FRONTEND_CLIENT_VALUE,
} from '@/lib/frontend-gate-constants'

const originalFetch = globalThis.fetch
const savedEnv = {
  NODE_ENV: process.env.NODE_ENV,
  NEXT_PHASE: process.env.NEXT_PHASE,
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  ADMIN_EMAILS: process.env.ADMIN_EMAILS,
}

afterEach(() => {
  globalThis.fetch = originalFetch
  for (const [key, val] of Object.entries(savedEnv)) {
    if (val === undefined) delete process.env[key]
    else process.env[key] = val
  }
})

describe('auth-helpers', () => {
  it('checks Google OAuth configuration and calendar scope', () => {
    assert.equal(GOOGLE_CALENDAR_SCOPE, 'https://www.googleapis.com/auth/calendar.events')

    delete process.env.GOOGLE_CLIENT_ID
    delete process.env.GOOGLE_CLIENT_SECRET
    assert.equal(isGoogleOAuthConfigured(), false)

    process.env.GOOGLE_CLIENT_ID = 'client-id'
    assert.equal(isGoogleOAuthConfigured(), false)

    process.env.GOOGLE_CLIENT_SECRET = 'client-secret'
    assert.equal(isGoogleOAuthConfigured(), true)
  })

  it('parses ADMIN_EMAILS case-insensitively and evaluates isClubAdmin', () => {
    process.env.ADMIN_EMAILS = ' Admin@QTC.tech , second@example.com '
    assert.deepEqual(getAdminEmails(), ['admin@qtc.tech', 'second@example.com'])
    assert.equal(isClubAdmin('ADMIN@qtc.tech', 'member'), true)
    assert.equal(isClubAdmin('regular@qtc.tech', 'admin'), true)
    assert.equal(isClubAdmin('regular@qtc.tech', 'member'), false)
    assert.equal(isClubAdmin(null, 'member'), false)
  })

  it('enforces BETTER_AUTH_SECRET in production runtime while allowing build/dev', () => {
    ;(process.env as Record<string, string | undefined>).NODE_ENV = 'production'
    delete process.env.BETTER_AUTH_SECRET
    delete process.env.NEXT_PHASE
    assert.throws(() => resolveAuthSecret(), /BETTER_AUTH_SECRET must be set/)

    process.env.NEXT_PHASE = 'phase-production-build'
    assert.ok(resolveAuthSecret().length >= 32)

    delete process.env.NEXT_PHASE
    process.env.BETTER_AUTH_SECRET = 'prod-secret-value-1234567890'
    assert.equal(resolveAuthSecret(), 'prod-secret-value-1234567890')
  })
})

describe('frontendFetch', () => {
  it('injects x-qtc-client header, preserves caller headers, and enforces same-origin credentials', async () => {
    let seenInit: RequestInit | undefined
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      seenInit = init
      return new Response(JSON.stringify({ ok: true }), { status: 200 })
    }) as typeof fetch

    const res = await frontendFetch('/api/study-groups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Custom': '1' },
      body: JSON.stringify({ test: true }),
    })

    assert.equal(res.status, 200)
    assert.equal(seenInit?.credentials, 'same-origin')
    const headers = new Headers(seenInit?.headers)
    assert.equal(headers.get(FRONTEND_CLIENT_HEADER), FRONTEND_CLIENT_VALUE)
    assert.equal(headers.get('content-type'), 'application/json')
    assert.equal(headers.get('x-custom'), '1')
  })
})
