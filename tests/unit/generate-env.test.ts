import test from 'node:test'
import assert from 'node:assert/strict'
import { generateSecrets, generateEnvContent } from '../../scripts/generate-env.mjs'

test('generateSecrets produces unique, high-entropy, URI-safe secrets', () => {
  const a = generateSecrets()
  const b = generateSecrets()

  assert.notEqual(a.postgresPassword, b.postgresPassword)
  assert.notEqual(a.betterAuthSecret, b.betterAuthSecret)
  assert.ok(a.postgresPassword.length >= 32)
  assert.ok(a.betterAuthSecret.length >= 64)
  assert.match(a.postgresPassword, /^[A-Za-z0-9_-]+$/)
  assert.match(a.betterAuthSecret, /^[A-Za-z0-9_-]+$/)
})

test('generateEnvContent builds a complete production Dokploy/Compose .env block', () => {
  const secrets = generateSecrets()
  const envText = generateEnvContent({
    mode: 'production',
    domain: 'quantum-tech-club.tech',
    adminEmails: 'contact@quantum-tech-club.tech,lead@qtc.dz',
    secrets,
  })

  assert.match(envText, new RegExp(`POSTGRES_PASSWORD=${secrets.postgresPassword}`))
  assert.match(
    envText,
    new RegExp(
      `DATABASE_URL=postgresql://postgres:${secrets.postgresPassword}@db:5432/qtc_website`
    )
  )
  assert.match(envText, new RegExp(`BETTER_AUTH_SECRET=${secrets.betterAuthSecret}`))
  assert.match(envText, /BETTER_AUTH_URL=https:\/\/quantum-tech-club\.tech/)
  assert.match(envText, /NEXT_PUBLIC_APP_URL=https:\/\/quantum-tech-club\.tech/)
  assert.match(envText, /FRONTEND_DOMAIN=quantum-tech-club\.tech/)
  assert.match(envText, /TRUST_PROXY_HEADERS=1/)
  assert.match(envText, /ADMIN_EMAILS=contact@quantum-tech-club\.tech,lead@qtc\.dz/)
  assert.match(envText, /^GOOGLE_CLIENT_ID=$/m)
  assert.match(envText, /^GOOGLE_CLIENT_SECRET=$/m)
})

test('generateEnvContent supports local development mode', () => {
  const envText = generateEnvContent({ mode: 'local' })

  assert.match(envText, /@localhost:5432\/qtc_website/)
  assert.match(envText, /BETTER_AUTH_URL=http:\/\/localhost:3000/)
  assert.match(envText, /NEXT_PUBLIC_APP_URL=http:\/\/localhost:3000/)
  assert.match(envText, /TRUST_PROXY_HEADERS=0/)
})
