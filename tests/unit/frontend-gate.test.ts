import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  getAllowedOrigins,
  isAllowedOrigin,
  isLocalHost,
  isSecureRequest,
  mintFrontendGateToken,
  verifyFrontendGateToken,
} from '@/lib/frontend-gate'

const savedEnv = {
  NODE_ENV: process.env.NODE_ENV,
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  FRONTEND_DOMAIN: process.env.FRONTEND_DOMAIN,
}

afterEach(() => {
  for (const [key, val] of Object.entries(savedEnv)) {
    if (val === undefined) delete process.env[key]
    else process.env[key] = val
  }
})

describe('frontend-gate HMAC tokens', () => {
  it('mints and verifies a valid v1 HMAC token', async () => {
    process.env.BETTER_AUTH_SECRET = 'unit-test-secret-with-at-least-32-chars'
    const token = await mintFrontendGateToken(60_000)
    assert.match(token, /^v1\.\d+\.[a-f0-9]{32}\.[a-f0-9]{64}$/)
    assert.equal(await verifyFrontendGateToken(token), true)
  })

  it('rejects tampered, expired, or malformed tokens', async () => {
    process.env.BETTER_AUTH_SECRET = 'unit-test-secret-with-at-least-32-chars'
    const token = await mintFrontendGateToken(60_000)
    const parts = token.split('.')
    const tampered = `${parts[0]}.${parts[1]}.${parts[2]}.${'0'.repeat(64)}`
    assert.equal(await verifyFrontendGateToken(tampered), false)

    const expired = await mintFrontendGateToken(-1000)
    assert.equal(await verifyFrontendGateToken(expired), false)

    assert.equal(await verifyFrontendGateToken(''), false)
    assert.equal(await verifyFrontendGateToken(null), false)
    assert.equal(await verifyFrontendGateToken('v2.123.abc.def'), false)
  })

  it('throws in production when BETTER_AUTH_SECRET is unset', async () => {
    ;(process.env as Record<string, string | undefined>).NODE_ENV = 'production'
    delete process.env.BETTER_AUTH_SECRET
    await assert.rejects(() => mintFrontendGateToken(), /BETTER_AUTH_SECRET must be set/)
  })
})

describe('host, secure cookie & origin helpers', () => {
  it('detects localhost vs public hosts and secure requests', () => {
    assert.equal(isLocalHost(new Request('http://localhost:3000/')), true)
    assert.equal(isLocalHost(new Request('http://127.0.0.1:3000/')), true)
    assert.equal(isLocalHost(new Request('https://quantum-tech-club.tech/')), false)

    assert.equal(isSecureRequest(new Request('http://localhost:3000/')), false)
    assert.equal(isSecureRequest(new Request('https://quantum-tech-club.tech/')), true)
    assert.equal(
      isSecureRequest(
        new Request('http://internal:3000/', {
          headers: { 'x-forwarded-proto': 'https' },
        }),
      ),
      true,
    )
  })

  it('validates allowed origins from env and localhost', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://quantum-tech-club.tech'
    process.env.FRONTEND_DOMAIN = 'quantum-tech-club.tech'

    const origins = getAllowedOrigins('http://localhost:3000/api/events')
    assert.ok(origins.includes('https://quantum-tech-club.tech'))
    assert.ok(origins.includes('http://localhost:3000'))
    assert.ok(origins.includes('http://127.0.0.1:3000'))

    assert.equal(
      isAllowedOrigin(
        new Request('http://localhost:3000/api/events', {
          headers: { origin: 'http://localhost:3000' },
        }),
      ),
      true,
    )
    assert.equal(
      isAllowedOrigin(
        new Request('http://localhost:3000/api/events', {
          headers: { referer: 'https://quantum-tech-club.tech/study-groups' },
        }),
      ),
      true,
    )
    assert.equal(
      isAllowedOrigin(
        new Request('http://localhost:3000/api/events', {
          headers: { origin: 'https://evil.example.com' },
        }),
      ),
      false,
    )
  })
})
