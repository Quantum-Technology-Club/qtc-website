import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { assertSameOrigin } from '@/lib/security'

const savedEnv = {
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  TRUST_PROXY_HEADERS: process.env.TRUST_PROXY_HEADERS,
}

afterEach(() => {
  for (const [key, val] of Object.entries(savedEnv)) {
    if (val === undefined) delete process.env[key]
    else process.env[key] = val
  }
})

describe('assertSameOrigin', () => {
  it('allows requests with no Origin header', () => {
    const req = new Request('http://localhost:3000/api/study-groups', { method: 'POST' })
    assert.equal(assertSameOrigin(req), null)
  })

  it('allows matching request URL origin', () => {
    const req = new Request('http://localhost:3000/api/study-groups', {
      method: 'POST',
      headers: { origin: 'http://localhost:3000' },
    })
    assert.equal(assertSameOrigin(req), null)
  })

  it('allows configured BETTER_AUTH_URL and NEXT_PUBLIC_APP_URL origins', () => {
    process.env.BETTER_AUTH_URL = 'https://quantum-tech-club.tech'
    const req = new Request('http://internal:3000/api/study-groups', {
      method: 'POST',
      headers: { origin: 'https://quantum-tech-club.tech' },
    })
    assert.equal(assertSameOrigin(req), null)
  })

  it('rejects cross-origin and malformed Origin headers with 403', () => {
    const crossReq = new Request('http://localhost:3000/api/study-groups', {
      method: 'POST',
      headers: { origin: 'https://evil.example.com' },
    })
    const crossRes = assertSameOrigin(crossReq)
    assert.equal(crossRes?.status, 403)

    const nullReq = new Request('http://localhost:3000/api/study-groups', {
      method: 'POST',
      headers: { origin: 'null' },
    })
    const nullRes = assertSameOrigin(nullReq)
    assert.equal(nullRes?.status, 403)
  })

  it('ignores spoofed X-Forwarded-Host unless TRUST_PROXY_HEADERS=1', () => {
    delete process.env.TRUST_PROXY_HEADERS
    const spoofed = new Request('http://localhost:3000/api/study-groups', {
      method: 'POST',
      headers: {
        origin: 'https://evil.example.com',
        'x-forwarded-host': 'evil.example.com',
        'x-forwarded-proto': 'https',
      },
    })
    assert.equal(assertSameOrigin(spoofed)?.status, 403)

    process.env.TRUST_PROXY_HEADERS = '1'
    const trusted = new Request('http://127.0.0.1:3000/api/study-groups', {
      method: 'POST',
      headers: {
        origin: 'https://quantum-tech-club.tech',
        'x-forwarded-host': 'quantum-tech-club.tech',
        'x-forwarded-proto': 'https',
      },
    })
    assert.equal(assertSameOrigin(trusted), null)
  })
})
