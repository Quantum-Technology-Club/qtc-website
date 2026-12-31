import { expect, test, type Page } from '@playwright/test'
import { frontendApiHeaders, mintFrontendGateCookie } from './helpers/auth-seed'

function gatedRequestHeaders(extra: Record<string, string> = {}) {
  const gate = mintFrontendGateCookie()
  return {
    ...frontendApiHeaders(),
    cookie: `${gate.name}=${gate.value}`,
    ...extra,
  }
}

const ROUTES = [
  '/',
  '/study-groups',
  '/study-groups/variational-quantum-algorithms',
  '/study-groups/quantum-circuits-foundations',
  '/publications',
  '/events',
  '/team',
  '/community',
  '/contact',
  '/admin',
] as const

const VIEWPORTS = [
  { name: 'Desktop', width: 1440, height: 900 },
  { name: 'Tablet', width: 768, height: 1024 },
  { name: 'Mobile', width: 390, height: 844 },
] as const

function isIgnoredConsoleError(text: string, url?: string): boolean {
  const combined = `${text} ${url ?? ''}`
  return (
    combined.includes('googletagmanager.com') ||
    combined.includes('google-analytics.com')
  )
}

async function checkRouteHealth(
  page: Page,
  route: string,
  viewportName: string,
) {
  const pageErrors: string[] = []
  const consoleErrors: string[] = []

  const onPageError = (err: Error) => {
    pageErrors.push(err.message)
  }
  const onConsole = (msg: { type: () => string; text: () => string; location: () => { url?: string } }) => {
    if (msg.type() !== 'error') return
    if (isIgnoredConsoleError(msg.text(), msg.location()?.url)) return
    consoleErrors.push(msg.text())
  }

  page.on('pageerror', onPageError)
  page.on('console', onConsole)

  try {
    const response = await page.goto(route, { waitUntil: 'load' })
    expect(response, `No response for ${route} on ${viewportName}`).not.toBeNull()
    expect(
      response!.status(),
      `Expected HTTP 200 for ${route} on ${viewportName}`,
    ).toBe(200)

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }))
    expect(
      overflow.scrollWidth,
      `Horizontal overflow on ${route} (${viewportName}): scrollWidth=${overflow.scrollWidth} > innerWidth=${overflow.innerWidth}`,
    ).toBeLessThanOrEqual(overflow.innerWidth + 1)

    if (route === '/events') {
      await expect(page.getByText('Qiskit Fall Fest 2026').first()).toBeVisible()
      await expect(
        page.locator('.qff-carousel, .qff-glass-layer, [class*="qff-carousel"], [class*="qff-glass-layer"]'),
      ).toHaveCount(0)
      const html = await page.content()
      expect(html).not.toContain('qff-carousel')
      expect(html).not.toContain('qff-glass-layer')
    }

    if (route === '/team') {
      await expect(page.getByText('QTC USTHB').first()).toBeVisible()
      await expect(page.getByText('QTC ESI Alger').first()).toBeVisible()
      await expect(page.getByText('QTC Constantine 2').first()).toBeVisible()
    }

    expect(pageErrors, `pageerror on ${route} (${viewportName}): ${pageErrors.join(' | ')}`).toEqual([])
    expect(consoleErrors, `console.error on ${route} (${viewportName}): ${consoleErrors.join(' | ')}`).toEqual([])
  } finally {
    page.off('pageerror', onPageError)
    page.off('console', onConsole)
  }
}

test.describe('PixelGlitchHero opening & scroll reveal', () => {
  test('renders hero, settles partial glitch aperture, and reveals fully on scroll', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' })

    const response = await page.goto('/', { waitUntil: 'load' })
    expect(response?.status()).toBe(200)

    const hero = page.getByRole('region', { name: 'Quantum Technology Club Hero' })
    await expect(hero.getByRole('heading', { level: 1, name: /Quantum\s+Technology\s+Club/i })).toBeVisible()

    const lightLogo = hero.locator('img[src="/logo-light.svg"]')
    const darkLogo = hero.locator('img[src="/logo-dark.svg"]')
    await expect(lightLogo).toBeVisible()
    await expect(darkLogo).toBeHidden()
    await expect
      .poll(async () =>
        lightLogo.evaluate((el) => {
          const img = el as HTMLImageElement
          return img.complete && img.naturalWidth > 0
        }),
      )
      .toBe(true)

    const stage = hero.locator('.qtc-pixel-stage')
    await expect(stage).toBeVisible()

    // Wait for blank -> dancing glitch intro (~1.51s) to settle into partial open state
    await page.waitForTimeout(1900)
    await expect(stage).toHaveCSS('opacity', '1')

    const tileCounts = await hero.locator('.qtc-pixel-tile').evaluateAll((els) => {
      let open = 0
      let closed = 0
      for (const el of els) {
        const opacity = Number.parseFloat(window.getComputedStyle(el).opacity)
        if (opacity === 0) open += 1
        else if (opacity === 1) closed += 1
      }
      return { total: els.length, open, closed }
    })
    expect(tileCounts.total).toBeGreaterThan(0)
    expect(tileCounts.open).toBeGreaterThan(0)
    expect(tileCounts.closed).toBeGreaterThan(0)

    // Scroll within the sticky hero track to trigger full reveal
    await page.evaluate(() => window.scrollTo({ top: 980, behavior: 'instant' }))
    await page.waitForTimeout(400)
    await expect(stage).toHaveCSS('opacity', '0')

    await expect(hero.getByRole('link', { name: 'Explore Study Groups' })).toBeVisible()
    await expect(hero.getByRole('link', { name: 'Browse publications' })).toBeVisible()
    await expect(hero.getByText('3 Campus poles')).toBeVisible()
    await expect(hero.getByText(/\d+ Open of 4 tracks/)).toBeVisible()
  })
})

test.describe('Light / Dark theme toggle & persistence', () => {
  test('toggles dark mode, swaps hero logos, persists across reload, and toggles back', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.emulateMedia({ colorScheme: 'light' })

    await page.goto('/', { waitUntil: 'load' })
    await page.evaluate(() => localStorage.removeItem('qtc-theme'))
    await page.reload({ waitUntil: 'load' })

    const html = page.locator('html')
    const hero = page.getByRole('region', { name: 'Quantum Technology Club Hero' })
    const lightLogo = hero.locator('img[src="/logo-light.svg"]')
    const darkLogo = hero.locator('img[src="/logo-dark.svg"]')

    await expect(html).not.toHaveClass(/\bdark\b/)
    await expect(lightLogo).toBeVisible()
    await expect(darkLogo).toBeHidden()

    const toDarkBtn = page.getByRole('button', { name: /Switch to dark mode|Toggle color theme/i })
    await toDarkBtn.click()

    await expect(html).toHaveClass(/\bdark\b/)
    await expect(darkLogo).toBeVisible()
    await expect(lightLogo).toBeHidden()
    expect(await page.evaluate(() => localStorage.getItem('qtc-theme'))).toBe('dark')

    await page.reload({ waitUntil: 'load' })
    await expect(html).toHaveClass(/\bdark\b/)
    await expect(darkLogo).toBeVisible()
    await expect(lightLogo).toBeHidden()
    expect(await page.evaluate(() => localStorage.getItem('qtc-theme'))).toBe('dark')

    const toLightBtn = page.getByRole('button', { name: /Switch to light mode|Toggle color theme/i })
    await toLightBtn.click()

    await expect(html).not.toHaveClass(/\bdark\b/)
    await expect(lightLogo).toBeVisible()
    await expect(darkLogo).toBeHidden()
    expect(await page.evaluate(() => localStorage.getItem('qtc-theme'))).toBe('light')
  })
})

test.describe('Interactive QuantumConstellationCanvas', () => {
  test('renders canvas, opens Q1 drawer on click, and closes on Escape', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/', { waitUntil: 'load' })

    const constellation = page.getByRole('region', { name: 'Interactive Study Groups Constellation' })
    await constellation.scrollIntoViewIfNeeded()

    const canvas = constellation.locator('canvas')
    await expect(canvas).toBeVisible()
    const box = await canvas.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.width).toBeGreaterThan(0)
    expect(box!.height).toBeGreaterThan(0)

    const q1Button = constellation.getByRole('button', {
      name: /Q1\s*Variational Quantum Algorithms/i,
    })
    await expect(q1Button).toBeVisible()
    await q1Button.click()

    const dialog = page.getByRole('dialog', { name: /Variational Quantum Algorithms/i })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText('Research goal')).toBeVisible()
    await expect(dialog.locator('p').filter({ hasText: 'Research goal' }).locator('xpath=following-sibling::p[1]')).not.toBeEmpty()
    await expect(dialog.getByText('Open', { exact: true })).toBeVisible()
    await expect(dialog.getByText(/hr|hour|week/i).first()).toBeVisible()
    await expect(dialog.getByRole('link', { name: /Open page & apply/i })).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  })
})

test.describe('All routes load cleanly without errors or horizontal overflow', () => {
  for (const vp of VIEWPORTS) {
    test(`${vp.name} (${vp.width}x${vp.height})`, async ({ page }) => {
      test.setTimeout(90_000)
      await page.setViewportSize({ width: vp.width, height: vp.height })

      for (const route of ROUTES) {
        await checkRouteHealth(page, route, vp.name)
      }
    })
  }
})

test.describe('Anonymous security gating (API)', () => {
  test('GET /api/study-groups returns 4 seeded groups without private links', async ({ request }) => {
    const res = await request.get('/api/study-groups', { headers: gatedRequestHeaders() })
    expect(res.status()).toBe(200)

    const body = (await res.json()) as { groups: unknown[] }
    expect(Array.isArray(body.groups)).toBe(true)
    expect(body.groups).toHaveLength(4)

    const raw = JSON.stringify(body)
    for (const forbidden of [
      'classroom.google',
      'meet.google',
      'classroomUrl',
      'meetUrl',
      'discordUrl',
      'discordWebhookUrl',
    ]) {
      expect(raw, `Leaked "${forbidden}" in /api/study-groups`).not.toContain(forbidden)
    }
  })

  test('GET /api/study-groups/variational-quantum-algorithms gates workspace', async ({ request }) => {
    const res = await request.get('/api/study-groups/variational-quantum-algorithms', {
      headers: gatedRequestHeaders(),
    })
    expect(res.status()).toBe(200)

    const body = (await res.json()) as { group: { workspace: unknown } }
    expect(body.group.workspace).toBeNull()

    const raw = JSON.stringify(body)
    expect(raw).not.toContain('classroom.google')
    expect(raw).not.toContain('meet.google')
    expect(raw).not.toContain('classroomCourseId')
    expect(raw).not.toContain('meetSpaceName')
  })

  test('GET /api/poles returns 3 seeded poles with membershipFormUrl redacted', async ({ request }) => {
    const res = await request.get('/api/poles', { headers: gatedRequestHeaders() })
    expect(res.status()).toBe(200)

    const body = (await res.json()) as {
      poles: Array<{ name: string; membershipFormUrl: string | null }>
    }
    expect(body.poles).toHaveLength(3)
    expect(body.poles.map((p) => p.name)).toEqual(
      expect.arrayContaining(['QTC USTHB', 'QTC ESI Alger', 'QTC Constantine 2']),
    )
    for (const pole of body.poles) {
      expect(pole.membershipFormUrl, `Expected membershipFormUrl to be null for ${pole.name}`).toBeNull()
    }

    const raw = JSON.stringify(body)
    expect(raw).not.toContain('docs.google.com/forms')
  })

  test('GET /api/events includes featured past qiskit-fall-fest-2026', async ({ request }) => {
    const res = await request.get('/api/events', { headers: gatedRequestHeaders() })
    expect(res.status()).toBe(200)

    const body = (await res.json()) as {
      past: Array<{ slug: string; status: string }>
      featured: { slug: string; status: string } | null
    }
    expect(
      body.past.some(
        (ev) => ev.slug === 'qiskit-fall-fest-2026' && ev.status === 'past',
      ),
    ).toBe(true)
    expect(body.featured?.slug).toBe('qiskit-fall-fest-2026')
  })

  test('protected endpoints return 401 when unauthenticated', async ({ request }) => {
    const adminRes = await request.get('/api/admin/overview', { headers: gatedRequestHeaders() })
    expect(adminRes.status()).toBe(401)

    const applyRes = await request.post(
      '/api/study-groups/variational-quantum-algorithms/apply',
      {
        headers: gatedRequestHeaders(),
        data: {
          motivation: 'I want to contribute to VQA experiments and weekly benchmarks.',
          background: 'CS student familiar with Python and linear algebra',
          discordHandle: 'anon_tester',
        },
      },
    )
    expect(applyRes.status()).toBe(401)

    const calendarRes = await request.post(
      '/api/study-groups/variational-quantum-algorithms/calendar-sync',
      { headers: gatedRequestHeaders(), data: {} },
    )
    expect(calendarRes.status()).toBe(401)

    const classroomRes = await request.post(
      '/api/study-groups/variational-quantum-algorithms/classroom',
      { headers: gatedRequestHeaders(), data: { mode: 'create' } },
    )
    expect(classroomRes.status()).toBe(401)

    const meetRes = await request.post(
      '/api/study-groups/variational-quantum-algorithms/meet',
      { headers: gatedRequestHeaders(), data: {} },
    )
    expect(meetRes.status()).toBe(401)
  })

  test('security headers are set, X-Powered-By is disabled, and cross-origin POST returns 403', async ({ request }) => {
    const pageRes = await request.get('/')
    expect(pageRes.status()).toBe(200)
    const pageHeaders = pageRes.headers()
    expect(pageHeaders['x-content-type-options']).toBe('nosniff')
    expect(pageHeaders['x-frame-options']).toBe('DENY')
    expect(pageHeaders['referrer-policy']).toBe('strict-origin-when-cross-origin')
    expect(pageHeaders['permissions-policy']).toContain('camera=()')
    expect(pageHeaders['x-powered-by']).toBeUndefined()

    const apiRes = await request.get('/api/study-groups', { headers: gatedRequestHeaders() })
    expect(apiRes.status()).toBe(200)
    expect(apiRes.headers()['cache-control']).toContain('no-store')
    expect(apiRes.headers()['x-powered-by']).toBeUndefined()

    const crossOriginRes = await request.post(
      '/api/study-groups/variational-quantum-algorithms/apply',
      {
        headers: gatedRequestHeaders({ Origin: 'https://evil.example.com' }),
        data: {
          motivation: 'Cross-origin CSRF regression probe.',
          background: 'CS student',
          discordHandle: 'csrf_probe',
        },
      },
    )
    expect(crossOriginRes.status()).toBe(403)
  })
})

test.describe('Small mobile viewport regression (320x568)', () => {
  test('/study-groups has zero horizontal overflow at 320x568', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    const res = await page.goto('/study-groups', { waitUntil: 'load' })
    expect(res?.status()).toBe(200)

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }))
    expect(
      overflow.scrollWidth,
      `Horizontal overflow on /study-groups at 320x568: scrollWidth=${overflow.scrollWidth} > clientWidth=${overflow.clientWidth}`,
    ).toBeLessThanOrEqual(overflow.clientWidth)
  })
})
