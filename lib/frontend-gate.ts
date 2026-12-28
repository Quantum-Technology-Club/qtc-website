export {
  FRONTEND_GATE_COOKIE,
  FRONTEND_CLIENT_HEADER,
  FRONTEND_CLIENT_VALUE,
} from './frontend-gate-constants'

const GATE_TTL_MS = 12 * 60 * 60 * 1000
const LOCAL_HOST_RE = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i

function getGateSecret(): string {
  const secret = (process.env.BETTER_AUTH_SECRET || '').trim()
  if (secret) return secret
  if (process.env.NODE_ENV !== 'production') {
    return 'dev-fallback-secret-change-in-production-32-chars'
  }
  throw new Error('BETTER_AUTH_SECRET must be set in production')
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function safeEqualStrings(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return diff === 0
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message))
  return bytesToHex(new Uint8Array(sig))
}

export function isLocalHost(request: Request): boolean {
  const host = (request.headers.get('host') || '').trim()
  if (LOCAL_HOST_RE.test(host)) return true
  try {
    return LOCAL_HOST_RE.test(new URL(request.url).host)
  } catch {
    return false
  }
}

export function isSecureRequest(request: Request): boolean {
  const forwardedProto = request.headers
    .get('x-forwarded-proto')
    ?.split(',')[0]
    ?.trim()
    .toLowerCase()
  if (forwardedProto === 'https') return true
  if (request.url.startsWith('https://')) return true
  if (isLocalHost(request)) return false
  return process.env.NODE_ENV === 'production'
}

export async function mintFrontendGateToken(ttlMs: number = GATE_TTL_MS): Promise<string> {
  const expiresAt = Date.now() + ttlMs
  const nonceBytes = new Uint8Array(16)
  crypto.getRandomValues(nonceBytes)
  const nonce = bytesToHex(nonceBytes)
  const payload = `v1.${expiresAt}.${nonce}`
  const sig = await hmacSha256Hex(getGateSecret(), payload)
  return `${payload}.${sig}`
}

export async function verifyFrontendGateToken(token?: string | null): Promise<boolean> {
  if (!token || typeof token !== 'string') return false
  const parts = token.split('.')
  if (parts.length !== 4 || parts[0] !== 'v1') return false
  const expiresAt = Number(parts[1])
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return false
  const nonce = parts[2]
  const providedSig = parts[3]
  if (!/^[a-f0-9]{32}$/i.test(nonce) || !/^[a-f0-9]{64}$/i.test(providedSig)) {
    return false
  }
  const payload = `v1.${parts[1]}.${nonce}`
  const expectedSig = await hmacSha256Hex(getGateSecret(), payload)
  return safeEqualStrings(providedSig.toLowerCase(), expectedSig.toLowerCase())
}

export function getAllowedOrigins(requestUrl: string): string[] {
  const origins = new Set<string>()
  const addUrl = (raw?: string | null) => {
    if (!raw) return
    const cleaned = raw.trim().replace(/\/+$/, '')
    if (!cleaned) return
    try {
      const normalized = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`
      origins.add(new URL(normalized).origin)
    } catch {
      // ignore malformed env values
    }
  }

  addUrl(process.env.NEXT_PUBLIC_APP_URL)
  addUrl(process.env.BETTER_AUTH_URL)
  addUrl(process.env.FRONTEND_DOMAIN)

  try {
    const reqUrl = new URL(requestUrl)
    if (LOCAL_HOST_RE.test(reqUrl.host)) {
      origins.add(reqUrl.origin)
      const port = reqUrl.port ? `:${reqUrl.port}` : ''
      origins.add(`http://localhost${port}`)
      origins.add(`http://127.0.0.1${port}`)
    } else if (origins.has(reqUrl.origin)) {
      origins.add(reqUrl.origin)
    }
  } catch {
    // ignore malformed url
  }

  return Array.from(origins)
}

export function isAllowedOrigin(request: Request): boolean {
  const allowed = getAllowedOrigins(request.url)
  const origin = request.headers.get('origin')
  const referer = request.headers.get('referer')
  if (origin) {
    return allowed.includes(origin)
  }
  if (referer) {
    return allowed.some((value) => referer === value || referer.startsWith(`${value}/`))
  }
  return false
}
