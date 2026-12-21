import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import {
  FRONTEND_CLIENT_HEADER,
  FRONTEND_CLIENT_VALUE,
  FRONTEND_GATE_COOKIE,
  isAllowedOrigin,
  isSecureRequest,
  mintFrontendGateToken,
  verifyFrontendGateToken,
} from '@/lib/frontend-gate'

function withApiNoStore(response: NextResponse): NextResponse {
  response.headers.set('Cache-Control', 'no-store')
  return response
}

function setGateCookie(response: NextResponse, request: NextRequest, value: string) {
  response.cookies.set(FRONTEND_GATE_COOKIE, value, {
    httpOnly: true,
    secure: isSecureRequest(request),
    sameSite: 'strict',
    path: '/',
    maxAge: 12 * 3600,
  })
}

async function rejectExternalApiRequest(
  request: NextRequest,
): Promise<NextResponse | null> {
  const { pathname } = request.nextUrl
  if (!pathname.startsWith('/api/')) return null

  if (request.headers.has('authorization')) {
    return withApiNoStore(
      NextResponse.json({ error: 'External token auth disabled' }, { status: 403 }),
    )
  }

  // Allow Google OAuth top-level redirect callbacks arriving cross-site as browser navigations.
  if (request.method === 'GET' && pathname.startsWith('/api/auth/callback/')) {
    const fetchMode = request.headers.get('sec-fetch-mode')
    const fetchDest = request.headers.get('sec-fetch-dest')
    if (fetchMode === 'navigate' || fetchDest === 'document') {
      return null
    }
  }

  const originHeader = request.headers.get('origin')
  if (originHeader && !isAllowedOrigin(request)) {
    return withApiNoStore(
      NextResponse.json({ error: 'Invalid request origin' }, { status: 403 }),
    )
  }

  const fetchSite = request.headers.get('sec-fetch-site')
  if (fetchSite !== 'same-origin') {
    return withApiNoStore(
      NextResponse.json(
        { error: 'Direct or cross-site backend access blocked' },
        { status: 403 },
      ),
    )
  }

  if (request.headers.get(FRONTEND_CLIENT_HEADER) !== FRONTEND_CLIENT_VALUE) {
    return withApiNoStore(
      NextResponse.json({ error: 'Direct backend access blocked' }, { status: 403 }),
    )
  }

  const gateToken = request.cookies.get(FRONTEND_GATE_COOKIE)?.value
  const validGate = await verifyFrontendGateToken(gateToken)
  if (!validGate) {
    return withApiNoStore(
      NextResponse.json({ error: 'Frontend session gate required' }, { status: 403 }),
    )
  }

  if (
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method) &&
    !isAllowedOrigin(request)
  ) {
    return withApiNoStore(
      NextResponse.json({ error: 'Invalid request origin' }, { status: 403 }),
    )
  }

  return null
}

async function rejectExternalServerAction(
  request: NextRequest,
): Promise<NextResponse | null> {
  const isServerAction =
    request.method === 'POST' && request.headers.has('next-action')
  if (!isServerAction) return null

  if (request.headers.has('authorization')) {
    return withApiNoStore(
      NextResponse.json({ error: 'External token auth disabled' }, { status: 403 }),
    )
  }

  if (request.headers.get('sec-fetch-site') !== 'same-origin') {
    return withApiNoStore(
      NextResponse.json(
        { error: 'Direct or cross-site action blocked' },
        { status: 403 },
      ),
    )
  }

  if (!isAllowedOrigin(request)) {
    return withApiNoStore(
      NextResponse.json({ error: 'Invalid request origin' }, { status: 403 }),
    )
  }

  const gateToken = request.cookies.get(FRONTEND_GATE_COOKIE)?.value
  const validGate = await verifyFrontendGateToken(gateToken)
  if (!validGate) {
    return withApiNoStore(
      NextResponse.json({ error: 'Frontend session gate required' }, { status: 403 }),
    )
  }

  return null
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  const externalApiResponse = await rejectExternalApiRequest(request)
  if (externalApiResponse) return externalApiResponse

  const externalActionResponse = await rejectExternalServerAction(request)
  if (externalActionResponse) return externalActionResponse

  const response = NextResponse.next()

  if (pathname.startsWith('/api/')) {
    return withApiNoStore(response)
  }

  if (request.method === 'GET') {
    const existingGate = request.cookies.get(FRONTEND_GATE_COOKIE)?.value
    const hasValidGate = await verifyFrontendGateToken(existingGate)
    if (!hasValidGate) {
      const freshGate = await mintFrontendGateToken()
      setGateCookie(response, request, freshGate)
    }
    response.headers.set('Cache-Control', 'private, no-cache, must-revalidate')
    response.headers.append('Vary', 'Cookie')
  }

  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
