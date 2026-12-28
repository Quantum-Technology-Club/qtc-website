import { NextResponse } from 'next/server'

function toOrigin(value?: string | null): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  try {
    return new URL(trimmed).origin
  } catch {
    return null
  }
}

/**
 * CSRF defense-in-depth: rejects cross-origin mutating requests when an
 * Origin header is present and does not match the request or configured app origin.
 * Requests without an Origin header (e.g. server-side API tests or CLI clients)
 * are allowed.
 */
export function assertSameOrigin(request: Request): NextResponse | null {
  const originHeader = request.headers.get('origin')
  if (!originHeader) return null

  const requestOrigin = toOrigin(originHeader)
  if (!requestOrigin) {
    return NextResponse.json({ error: 'Forbidden origin.' }, { status: 403 })
  }

  const allowedOrigins = new Set<string>()
  const reqUrlOrigin = toOrigin(request.url)
  if (reqUrlOrigin) allowedOrigins.add(reqUrlOrigin)

  const envAuthOrigin = toOrigin(process.env.BETTER_AUTH_URL)
  if (envAuthOrigin) allowedOrigins.add(envAuthOrigin)

  const envAppOrigin = toOrigin(process.env.NEXT_PUBLIC_APP_URL)
  if (envAppOrigin) allowedOrigins.add(envAppOrigin)

  const trustProxyHeaders = process.env.TRUST_PROXY_HEADERS === '1'
  const forwardedHost = trustProxyHeaders
    ? request.headers.get('x-forwarded-host')?.split(',')[0]?.trim()
    : undefined
  const host = forwardedHost || request.headers.get('host')?.trim()
  if (host) {
    const forwardedProto = trustProxyHeaders
      ? request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim()
      : undefined
    let reqProto = forwardedProto
    if (!reqProto) {
      try {
        reqProto = new URL(request.url).protocol.replace(/:$/, '')
      } catch {
        reqProto = 'http'
      }
    }
    const hostOrigin = toOrigin(`${reqProto}://${host}`)
    if (hostOrigin) allowedOrigins.add(hostOrigin)
  }

  if (allowedOrigins.has(requestOrigin)) {
    return null
  }

  return NextResponse.json(
    { error: 'Cross-origin request forbidden.' },
    { status: 403 },
  )
}
