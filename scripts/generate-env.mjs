import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

/**
 * Generate cryptographically strong, URI-safe random secrets for QTC deployments.
 * - postgresPassword: 24 random bytes base64url (32 chars, 192-bit entropy, safe inside postgresql:// URLs)
 * - betterAuthSecret: 48 random bytes base64url (64 chars, 384-bit entropy, signs Better Auth + qtc_frontend_gate HMAC)
 * @returns {{ postgresPassword: string, betterAuthSecret: string }}
 */
export function generateSecrets() {
  return {
    postgresPassword: crypto.randomBytes(24).toString('base64url'),
    betterAuthSecret: crypto.randomBytes(48).toString('base64url'),
  }
}

/**
 * Build a complete, ready-to-paste .env configuration with fresh CSPRNG secrets
 * and empty placeholders for Google OAuth credentials to fill in later.
 * @param {{
 *   mode?: 'production' | 'local',
 *   domain?: string,
 *   adminEmails?: string,
 *   postgresUser?: string,
 *   postgresDb?: string,
 *   secrets?: { postgresPassword: string, betterAuthSecret: string }
 * }} [options]
 * @returns {string}
 */
export function generateEnvContent(options = {}) {
  const mode = options.mode === 'local' ? 'local' : 'production'
  const domain = (options.domain || 'quantum-tech-club.tech')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '')
  const adminEmails = (options.adminEmails || 'contact@quantum-tech-club.tech').trim()
  const postgresUser = (options.postgresUser || 'postgres').trim()
  const postgresDb = (options.postgresDb || 'qtc_website').trim()
  const secrets = options.secrets || generateSecrets()

  const isLocal = mode === 'local'
  const dbHost = isLocal ? 'localhost' : 'db'
  const appUrl = isLocal ? 'http://localhost:3000' : `https://${domain}`
  const trustProxy = isLocal ? '0' : '1'
  const redirectUri = `${appUrl}/api/auth/callback/google`

  return [
    `# Generated securely via scripts/generate-env.mjs (${mode} mode)`,
    '# NEVER commit this file to Git. Paste Google OAuth keys below once created.',
    '',
    '# 1. PostgreSQL (docker-compose.yml `db` service & Drizzle ORM)',
    `POSTGRES_USER=${postgresUser}`,
    `POSTGRES_PASSWORD=${secrets.postgresPassword}`,
    `POSTGRES_DB=${postgresDb}`,
    `DATABASE_URL=postgresql://${postgresUser}:${secrets.postgresPassword}@${dbHost}:5432/${postgresDb}`,
    '',
    '# 2. Better Auth & Frontend Gate HMAC Signing Secret (384-bit CSPRNG)',
    `BETTER_AUTH_SECRET=${secrets.betterAuthSecret}`,
    '',
    '# 3. Public Application URLs, Domain & Reverse Proxy Trust',
    `BETTER_AUTH_URL=${appUrl}`,
    `NEXT_PUBLIC_APP_URL=${appUrl}`,
    `FRONTEND_DOMAIN=${domain}`,
    `TRUST_PROXY_HEADERS=${trustProxy}`,
    '',
    '# 4. Google OAuth + Google Calendar API (fill in later from Google Cloud Console)',
    `# Authorized redirect URI: ${redirectUri}`,
    'GOOGLE_CLIENT_ID=',
    'GOOGLE_CLIENT_SECRET=',
    '',
    '# 5. Super Admin Emails (comma-separated, unlocks /admin)',
    `ADMIN_EMAILS=${adminEmails}`,
    '',
    '# 6. Optional Default Discord Webhook (https://discord.com/api/webhooks/...)',
    'DISCORD_WEBHOOK_URL=',
    '',
    '# 7. Analytics (keep false on self-hosted Dokploy)',
    'NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS=false',
    '',
  ].join('\n')
}

/**
 * Copy text to the OS clipboard when --copy is requested.
 * @param {string} text
 * @returns {boolean}
 */
function copyToClipboard(text) {
  /** @type {Array<[string, string[]]>} */
  const candidates =
    process.platform === 'win32'
      ? [['clip', []]]
      : process.platform === 'darwin'
        ? [['pbcopy', []]]
        : [
            ['wl-copy', []],
            ['xclip', ['-selection', 'clipboard']],
          ]

  for (const [cmd, args] of candidates) {
    const res = spawnSync(cmd, args, { input: text, encoding: 'utf8' })
    if (res.status === 0) return true
  }
  return false
}

/**
 * @param {string[]} argv
 */
function parseArgs(argv) {
  /** @type {'production' | 'local'} */
  let mode = 'production'
  let domain = 'quantum-tech-club.tech'
  let adminEmails = 'contact@quantum-tech-club.tech'
  let copy = false
  let outPath = ''

  for (const arg of argv) {
    if (arg === '--local') mode = 'local'
    else if (arg === '--prod' || arg === '--production') mode = 'production'
    else if (arg === '--copy' || arg === '--clip') copy = true
    else if (arg.startsWith('--domain=')) domain = arg.slice('--domain='.length)
    else if (arg.startsWith('--admin=')) adminEmails = arg.slice('--admin='.length)
    else if (arg.startsWith('--out=')) outPath = arg.slice('--out='.length)
  }

  return { mode, domain, adminEmails, copy, outPath }
}

function main() {
  const opts = parseArgs(process.argv.slice(2))
  const content = generateEnvContent({
    mode: opts.mode,
    domain: opts.domain,
    adminEmails: opts.adminEmails,
  })

  if (opts.outPath) {
    const base = path.basename(opts.outPath)
    if (base === '.env.example') {
      console.error('Refusing to overwrite .env.example with real generated secrets.')
      process.exit(1)
    }
    const target = path.resolve(process.cwd(), opts.outPath)
    fs.writeFileSync(target, content, { encoding: 'utf8', mode: 0o600 })
    console.error(`Wrote generated ${opts.mode} env file to ${target} (mode 0600).`)
  }

  if (opts.copy) {
    const copied = copyToClipboard(content)
    if (copied) {
      console.error(
        `Copied complete ${opts.mode} .env with fresh secrets to your clipboard. Paste into Dokploy/.env and fill in GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.`
      )
    } else {
      console.error('Clipboard utility unavailable; printing .env to stdout instead.')
      process.stdout.write(content)
    }
    return
  }

  if (!opts.outPath) {
    process.stdout.write(content)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
}
