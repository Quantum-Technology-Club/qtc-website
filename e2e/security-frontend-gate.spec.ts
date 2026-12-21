import { test, expect } from '@playwright/test'
import {
  cleanupTestData,
  closePool,
  createTestUserSession,
  frontendApiHeaders,
  mintFrontendGateCookie,
} from './helpers/auth-seed'

const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3000'

test.describe('Security: Frontend-Only Gate & HttpOnly Cookie Isolation', () => {
  test.beforeAll(async () => {
    await cleanupTestData()
  })

  test.afterAll(async () => {
    await cleanupTestData()
    await closePool()
  })

  test('blocks direct backend API and Server Action calls without frontend gate & same-origin headers', async ({
    request,
  }) => {
    const gatedHeaders = frontendApiHeaders(BASE_URL)
    const gateCookie = mintFrontendGateCookie()

    // 1. Direct GET without gate, sec-fetch-site, or x-qtc-client -> 403 no-store
    for (const apiPath of [
      '/api/study-groups',
      '/api/events',
      '/api/poles',
      '/api/admin/overview',
    ]) {
      const res = await request.get(`${BASE_URL}${apiPath}`)
      expect(res.status(), apiPath).toBe(403)
      expect(res.headers()['cache-control']).toBe('no-store')
    }

    // 2. Direct POST/DELETE without gate headers -> 403 no-store
    const postRes = await request.post(`${BASE_URL}/api/study-groups`, {
      data: { title: 'Blocked' },
    })
    expect(postRes.status()).toBe(403)
    expect(postRes.headers()['cache-control']).toBe('no-store')

    const delRes = await request.delete(`${BASE_URL}/api/admin/events/fake-id`)
    expect(delRes.status()).toBe(403)
    expect(delRes.headers()['cache-control']).toBe('no-store')

    // 3. Bearer token auth is rejected even with valid gate headers
    const bearerRes = await request.get(`${BASE_URL}/api/study-groups`, {
      headers: {
        ...gatedHeaders,
        authorization: 'Bearer fake-token',
        cookie: `${gateCookie.name}=${gateCookie.value}`,
      },
    })
    expect(bearerRes.status()).toBe(403)
    expect(bearerRes.headers()['cache-control']).toBe('no-store')

    // 4. Missing x-qtc-client header -> 403
    const noClientHeader = await request.get(`${BASE_URL}/api/study-groups`, {
      headers: {
        'sec-fetch-site': 'same-origin',
        origin: BASE_URL,
        cookie: `${gateCookie.name}=${gateCookie.value}`,
      },
    })
    expect(noClientHeader.status()).toBe(403)

    // 5. Missing/tampered gate cookie -> 403
    const tamperedGate = await request.get(`${BASE_URL}/api/study-groups`, {
      headers: {
        ...gatedHeaders,
        cookie: `${gateCookie.name}=v1.9999999999999.00000000000000000000000000000000.deadbeef`,
      },
    })
    expect(tamperedGate.status()).toBe(403)

    // 6. Cross-origin GET with valid gate -> 403
    const crossOriginGet = await request.get(`${BASE_URL}/api/study-groups`, {
      headers: {
        ...gatedHeaders,
        origin: 'https://evil.example.com',
        cookie: `${gateCookie.name}=${gateCookie.value}`,
      },
    })
    expect(crossOriginGet.status()).toBe(403)

    // 7. Forged Next.js Server Action POST -> 403 no-store
    const forgedAction = await request.post(`${BASE_URL}/admin`, {
      headers: {
        'next-action': 'deadbeef',
      },
      data: '[]',
    })
    expect(forgedAction.status()).toBe(403)
    expect(forgedAction.headers()['cache-control']).toBe('no-store')

    // 8. Google OAuth top-level cross-site callback navigation MUST pass through proxy.ts (not 403)
    const oauthCallback = await request.get(
      `${BASE_URL}/api/auth/callback/google?error=access_denied`,
      {
        maxRedirects: 0,
        headers: {
          'sec-fetch-mode': 'navigate',
          'sec-fetch-dest': 'document',
          'sec-fetch-site': 'cross-site',
        },
      },
    )
    expect(oauthCallback.status()).not.toBe(403)
  })

  test('mints HttpOnly SameSite=Strict gate cookie, keeps auth cookies HttpOnly, and avoids s-maxage on HTML', async ({
    browser,
  }) => {
    const context = await browser.newContext()
    const page = await context.newPage()

    try {
      const homeRes = await page.goto('/')
      expect(homeRes?.status()).toBe(200)
      expect(homeRes?.headers()['cache-control'] || '').not.toContain('s-maxage')

      const initialCookies = await context.cookies()
      const gateCookie = initialCookies.find((c) => c.name === 'qtc_frontend_gate')
      expect(gateCookie).toBeTruthy()
      expect(gateCookie?.httpOnly).toBe(true)
      expect(gateCookie?.sameSite).toBe('Strict')
      expect(gateCookie?.value.startsWith('v1.')).toBe(true)

      // Inject authenticated member session cookie and verify zero JS/storage exposure
      const member = await createTestUserSession({
        name: 'E2E Cookie Member',
        email: `e2e-cookie-${Date.now()}@qtc.test`,
        role: 'member',
      })
      await context.addCookies([member.cookie])

      await page.goto('/study-groups')
      await expect(page.getByRole('heading', { name: 'Variational Quantum Algorithms' })).toBeVisible()

      // Repeat GET / with valid gate cookie still must NOT include s-maxage
      const repeatHome = await page.request.get(`${BASE_URL}/`)
      expect(repeatHome.status()).toBe(200)
      expect(repeatHome.headers()['cache-control'] || '').not.toContain('s-maxage')

      const exposure = await page.evaluate(() => ({
        docCookie: document.cookie,
        localKeys: Object.keys(localStorage),
        sessionKeys: Object.keys(sessionStorage),
      }))
      expect(exposure.docCookie).not.toContain('qtc_frontend_gate')
      expect(exposure.docCookie).not.toContain('better-auth.session_token')
      expect(exposure.localKeys.filter((k) => k !== 'qtc-theme')).toEqual([])
      expect(exposure.sessionKeys).toEqual([])
    } finally {
      await context.close()
    }
  })
})
