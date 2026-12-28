import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { Pool } from 'pg'

function loadEnvOnce() {
  const envPath = path.resolve(process.cwd(), '.env')
  if (!fs.existsSync(envPath)) return
  const raw = fs.readFileSync(envPath, 'utf8')
  for (const line of raw.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const idx = trimmed.indexOf('=')
    if (idx === -1) continue
    const key = trimmed.slice(0, idx).trim()
    const val = trimmed.slice(idx + 1).trim()
    if (!process.env[key]) process.env[key] = val
  }
}

loadEnvOnce()

const connectionString =
  process.env.DATABASE_URL ?? 'postgresql://localhost:5432/qtc_website'
const authSecret =
  process.env.BETTER_AUTH_SECRET?.trim() ||
  'dev-fallback-secret-change-in-production-32-chars'

let _pool: Pool | null = null

export function getTestPool(): Pool {
  if (!_pool) {
    _pool = new Pool({ connectionString, max: 5 })
  }
  return _pool
}

/**
 * Signs a Better Auth session token cookie identically to `better-call`'s
 * `signCookieValue(value, secret)` helper (HMAC-SHA256 base64 + URL encoding).
 */
export function signBetterAuthCookie(token: string): string {
  const sig = crypto
    .createHmac('sha256', authSecret)
    .update(token)
    .digest('base64')
  return encodeURIComponent(`${token}.${sig}`)
}

export function mintFrontendGateToken(ttlMs: number = 12 * 60 * 60 * 1000): string {
  const expiresAt = Date.now() + ttlMs
  const nonce = crypto.randomBytes(16).toString('hex')
  const payload = `v1.${expiresAt}.${nonce}`
  const sig = crypto.createHmac('sha256', authSecret).update(payload).digest('hex')
  return `${payload}.${sig}`
}

export function mintFrontendGateCookie(domain = 'localhost') {
  const expiresAt = Date.now() + 12 * 60 * 60 * 1000
  return {
    name: 'qtc_frontend_gate',
    value: mintFrontendGateToken(),
    domain,
    path: '/',
    httpOnly: true,
    sameSite: 'Strict' as const,
    expires: Math.floor(expiresAt / 1000),
  }
}

export function frontendApiHeaders(origin = 'http://localhost:3000'): Record<string, string> {
  return {
    'x-qtc-client': 'frontend',
    'sec-fetch-site': 'same-origin',
    origin,
  }
}

export async function createTestUserSession({
  name,
  email,
  role = 'member',
}: {
  name: string
  email: string
  role?: 'member' | 'admin'
}) {
  const pool = getTestPool()
  const normalizedEmail = email.toLowerCase()
  const userId = `e2e_user_${crypto.randomUUID()}`
  const sessionId = `e2e_sess_${crypto.randomUUID()}`
  const token = `e2e_tok_${crypto.randomBytes(24).toString('hex')}`
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000)

  // Clean up any stale user with the same email first
  await pool.query('DELETE FROM "user" WHERE email = $1', [normalizedEmail])

  await pool.query(
    `INSERT INTO "user" (id, name, email, email_verified, role, created_at, updated_at)
     VALUES ($1, $2, $3, true, $4, NOW(), NOW())`,
    [userId, name, normalizedEmail, role],
  )

  await pool.query(
    `INSERT INTO session (id, expires_at, token, created_at, updated_at, user_id)
     VALUES ($1, $2, $3, NOW(), NOW(), $4)`,
    [sessionId, expiresAt, token, userId],
  )

  return {
    userId,
    email: normalizedEmail,
    token,
    cookie: {
      name: 'better-auth.session_token',
      value: signBetterAuthCookie(token),
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      sameSite: 'Lax' as const,
      expires: Math.floor(expiresAt.getTime() / 1000),
    },
  }
}

export async function cleanupTestData() {
  const pool = getTestPool()
  // Delete any test outputs, events, memberships, or study groups created by E2E runs
  await pool.query(
    `DELETE FROM study_group_outputs
     WHERE created_by_id LIKE 'e2e_%' OR title LIKE '[E2E]%' OR title LIKE 'E2E %'`,
  )
  await pool.query(
    `DELETE FROM study_group_events
     WHERE created_by_id LIKE 'e2e_%' OR title LIKE '[E2E]%' OR title LIKE 'E2E %'`,
  )
  await pool.query(
    `DELETE FROM study_group_members
     WHERE user_id LIKE 'e2e_%' OR email LIKE 'e2e-%'`,
  )
  await pool.query(
    `DELETE FROM study_groups
     WHERE created_by_id LIKE 'e2e_%' OR slug LIKE 'e2e-%' OR title LIKE 'E2E %'`,
  )
  await pool.query(
    `DELETE FROM club_events
     WHERE created_by_id LIKE 'e2e_%' OR slug LIKE 'e2e-%' OR title LIKE 'E2E %'`,
  )
  await pool.query(
    `DELETE FROM campus_poles
     WHERE slug LIKE 'e2e-%' OR name LIKE 'E2E %'`,
  )
  await pool.query(
    `DELETE FROM "user"
     WHERE id LIKE 'e2e_%' OR email LIKE 'e2e-%'`,
  )
}

export async function closePool() {
  if (_pool) {
    await _pool.end()
    _pool = null
  }
}
