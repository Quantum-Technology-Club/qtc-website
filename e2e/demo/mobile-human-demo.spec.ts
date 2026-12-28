import path from 'node:path'
import { test, expect, type Page } from '@playwright/test'
import {
  cleanupTestData,
  closePool,
  createTestUserSession,
} from '../helpers/auth-seed'
import {
  humanClick,
  humanCruisePage,
  humanPause,
  humanSelect,
  humanSlowScrollTo,
  humanType,
  humanWaitForRoute,
  installCursorTracker,
  setDemoCaption,
  smoothMoveTo,
} from '../helpers/human'
import { CdpScreencastRecorder } from '../helpers/screencast'

const VQA_SLUG = 'variational-quantum-algorithms'

function trackErrors(page: Page) {
  const pageErrors: string[] = []
  page.on('pageerror', (err) => pageErrors.push(err.message))
  return pageErrors
}

async function openMobileNavAndGo(
  page: Page,
  linkName: string | RegExp,
  pathname: string,
) {
  const scrollY = await page.evaluate(() => window.scrollY)
  if (scrollY > 80) {
    await humanSlowScrollTo(page, 0, Math.min(1800, Math.max(700, Math.round(scrollY * 0.9))))
    await humanPause(page, 220)
  }
  const menuBtn = page.getByRole('button', { name: 'Open navigation menu' })
  await humanClick(page, menuBtn, 220)
  await humanPause(page, 360)
  const mobileNav = page.getByRole('navigation', { name: 'Mobile navigation' })
  await expect(mobileNav).toBeVisible()
  await humanClick(page, mobileNav.getByRole('link', { name: linkName }), 260)
  await humanWaitForRoute(page, pathname)
}

test.describe('QTC Website — Smooth 60fps Vertical Mobile Full Feature Demo', () => {
  const marker = `MOB-${Date.now().toString().slice(-5)}`
  const memberEmail = `e2e-mob-member-${marker.toLowerCase()}@qtc.test`
  const adminEmail = `e2e-mob-admin-${marker.toLowerCase()}@qtc.test`
  const demoOutputTitle = `E2E Mobile VQE Notes ${marker}`
  const demoSessionTitle = `E2E Mobile Sync ${marker}`
  const demoGroupTitle = `E2E Mobile Track ${marker}`
  const demoEventTitle = `E2E Mobile Workshop ${marker}`

  test.beforeAll(async () => {
    await cleanupTestData()
  })

  test.afterAll(async () => {
    await cleanupTestData()
    await closePool()
  })

  test('Continuous zero-jump 60fps vertical mobile walkthrough of all QTC features', async ({
    browser,
  }) => {
    test.setTimeout(300_000)

    const memberSession = await createTestUserSession({
      name: 'Amine Benali',
      email: memberEmail,
      role: 'member',
    })
    const adminSession = await createTestUserSession({
      name: 'Hoceyne Souala',
      email: adminEmail,
      role: 'admin',
    })

    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      permissions: ['clipboard-read', 'clipboard-write'],
      colorScheme: 'light',
    })
    const page = await context.newPage()
    const pageErrors = trackErrors(page)
    const recorder = new CdpScreencastRecorder(page, {
      rawDir: path.resolve(process.cwd(), 'recordings', 'raw-mobile'),
      maxWidth: 780,
      maxHeight: 1688,
      quality: 92,
    })

    try {
      await installCursorTracker(page)
      await page.goto('/', { waitUntil: 'load' })
      await recorder.start()

      const brandHome = page.getByRole('banner').getByRole('link', {
        name: /Quantum Technology Club logo|QTC Algeria/i,
      })

      // ─── Chapter 1: Pixel Glitch Hero & Slow Vertical Scroll Reveal ────
      await setDemoCaption(
        page,
        '01 / PIXEL GLITCH HERO',
        'Vertical mobile pixel aperture dissolving smoothly on scroll',
      )
      await humanPause(page, 2100)
      await humanSlowScrollTo(page, 1150, 3400)
      await humanPause(page, 500)

      // ─── Chapter 2: Particles & Light / Dark Mode ──────────────────────
      await setDemoCaption(
        page,
        '02 / PARTICLES & THEME',
        'Interactive qubit canvas + instant Light / Dark mode',
      )
      await humanSlowScrollTo(page, 1950, 1900)
      await humanPause(page, 380)

      const canvas = page.locator('canvas').first()
      if ((await canvas.count()) > 0 && (await canvas.isVisible())) {
        const box = await canvas.boundingBox()
        if (box) {
          await smoothMoveTo(
            page,
            box.x + box.width * 0.25,
            box.y + box.height * 0.42,
            850,
          )
          await humanPause(page, 240)
          await smoothMoveTo(
            page,
            box.x + box.width * 0.72,
            box.y + box.height * 0.56,
            900,
          )
          await humanPause(page, 240)
        }
      }

      const q1Btn = page.getByRole('button', { name: /Q1/i }).first()
      if ((await q1Btn.count()) > 0 && (await q1Btn.isVisible())) {
        await humanClick(page, q1Btn, 260)
        await humanPause(page, 900)
        await page.keyboard.press('Escape')
        await humanPause(page, 350)
      }

      await humanSlowScrollTo(page, 0, 2200)
      await humanPause(page, 350)
      const toDark = page.getByRole('button', {
        name: /Switch to dark mode|Toggle color theme/i,
      })
      await humanClick(page, toDark, 300)
      await humanPause(page, 900)
      await humanSlowScrollTo(page, 1150, 2600)
      await humanPause(page, 550)
      await humanSlowScrollTo(page, 0, 1900)
      await humanPause(page, 320)
      const toLight = page.getByRole('button', {
        name: /Switch to light mode|Toggle color theme/i,
      })
      await humanClick(page, toLight, 280)
      await humanPause(page, 450)

      // ─── Chapter 3: Dynamic Events & 3 Campus Poles ────────────────────
      await setDemoCaption(
        page,
        '03 / EVENTS & POLES',
        'Qiskit Fall Fest 2026 & unified 3-campus structure',
      )
      await openMobileNavAndGo(page, 'Events', '/events')
      await expect(page.getByText('Qiskit Fall Fest 2026').first()).toBeVisible()
      await humanCruisePage(page, {
        maxY: 920,
        speedPxPerSec: 210,
        pauseAtBottomMs: 550,
      })

      await openMobileNavAndGo(page, 'Team', '/team')
      await expect(page.getByText('QTC USTHB').first()).toBeVisible()
      await expect(page.getByText('QTC ESI Alger').first()).toBeVisible()
      await expect(page.getByText('QTC Constantine 2').first()).toBeVisible()
      await humanCruisePage(page, {
        maxY: 1100,
        speedPxPerSec: 215,
        pauseAtBottomMs: 600,
      })

      // ─── Chapter 4: Study Groups Hub & Constellation View ──────────────
      await setDemoCaption(
        page,
        '04 / STUDY GROUPS HUB',
        'Status filters, search & interactive Constellation view',
      )
      await openMobileNavAndGo(page, 'Study Groups', '/study-groups')
      await humanPause(page, 500)

      const statusFilter = page.getByRole('group', {
        name: 'Filter study groups by status',
      })
      await humanClick(page, statusFilter.getByRole('button', { name: 'Open (2)' }))
      await humanPause(page, 450)
      await humanClick(
        page,
        statusFilter.getByRole('button', { name: 'Closed (Active) (1)' }),
      )
      await humanPause(page, 450)
      await humanClick(
        page,
        statusFilter.getByRole('button', { name: 'Finished (1)' }),
      )
      await humanPause(page, 450)
      await humanClick(page, statusFilter.getByRole('button', { name: 'All (4)' }))
      await humanType(page, page.locator('#study-groups-search'), 'Post-Quantum', 38)
      await humanPause(page, 520)
      await humanType(page, page.locator('#study-groups-search'), '', 10)
      await humanPause(page, 280)

      const viewMode = page.getByRole('group', { name: 'View mode' })
      await humanClick(page, viewMode.getByRole('button', { name: 'Constellation' }))
      await expect(page.locator('main canvas')).toBeVisible()
      const constCanvas = page.locator('main canvas').first()
      const cBox = await constCanvas.boundingBox()
      if (cBox) {
        await smoothMoveTo(
          page,
          cBox.x + cBox.width * 0.35,
          cBox.y + cBox.height * 0.48,
          750,
        )
        await humanPause(page, 300)
        await smoothMoveTo(
          page,
          cBox.x + cBox.width * 0.68,
          cBox.y + cBox.height * 0.44,
          750,
        )
      }
      await humanPause(page, 500)
      await humanClick(page, viewMode.getByRole('button', { name: 'Grid' }))
      await humanPause(page, 400)

      // ─── Chapter 5: Publications Archive ───────────────────────────────
      await setDemoCaption(
        page,
        '05 / PUBLICATIONS',
        'Research outputs archive — filter & copy citations',
      )
      await openMobileNavAndGo(page, 'Publications', '/publications')
      await humanPause(page, 450)

      const preprintBtn = page.getByRole('button', { name: /^Preprints/i }).first()
      if ((await preprintBtn.count()) > 0 && (await preprintBtn.isVisible())) {
        await humanClick(page, preprintBtn)
        await humanPause(page, 450)
      }
      const allBtn = page.getByRole('button', { name: /^All/i }).first()
      if ((await allBtn.count()) > 0 && (await allBtn.isVisible())) {
        await humanClick(page, allBtn)
        await humanPause(page, 400)
      }
      const citeBtn = page.getByRole('button', { name: /Copy/i }).first()
      if ((await citeBtn.count()) > 0 && (await citeBtn.isVisible())) {
        await humanClick(page, citeBtn)
        await humanPause(page, 520)
      }
      await humanCruisePage(page, {
        maxY: 760,
        speedPxPerSec: 220,
        pauseAtBottomMs: 400,
      })

      // ─── Chapter 6: Apply → Lead Approve → Unlocked Workspace ──────────
      await setDemoCaption(
        page,
        '06 / APPLY & UNLOCK',
        'Member applies → Lead approves → Workspace unlocks',
      )
      await context.addCookies([memberSession.cookie])
      await openMobileNavAndGo(page, 'Study Groups', '/study-groups')
      await humanClick(
        page,
        page.locator(`main a[href="/study-groups/${VQA_SLUG}"]`).first(),
      )
      await humanWaitForRoute(page, `/study-groups/${VQA_SLUG}`)
      await humanPause(page, 500)

      await humanType(
        page,
        page.getByPlaceholder('Discord handle (e.g., @username)'),
        '@amine_qtc',
        30,
      )
      await humanType(
        page,
        page.getByPlaceholder('Background (e.g., M1 Physics / L3 CS)'),
        'M1 Physics · USTHB',
        26,
      )
      await humanType(
        page,
        page.getByPlaceholder('Why do you want to join this track?'),
        'Excited to run VQE ansatz benchmarks and publish reproducible notes.',
        16,
      )
      await humanClick(page, page.getByRole('button', { name: 'Apply to join' }))
      await expect(
        page.getByRole('heading', { name: 'Application pending review' }),
      ).toBeVisible()
      await humanPause(page, 700)

      await humanSlowScrollTo(page, 0, 1100)
      await context.addCookies([adminSession.cookie])
      await page.reload({ waitUntil: 'load' })
      await setDemoCaption(
        page,
        '06 / LEAD APPROVAL',
        'Approve applicant → unlock Classroom, Meet & Discord',
      )
      await humanPause(page, 450)

      const leadRail = page.getByRole('complementary', {
        name: 'Study group membership and workspace',
      })
      const appCard = leadRail
        .locator('div')
        .filter({ hasText: memberEmail })
        .filter({ has: page.getByRole('button', { name: 'Approve' }) })
        .last()
      await humanClick(page, appCard.getByRole('button', { name: 'Approve' }))
      await expect(page.getByRole('status')).toContainText('Member approved')
      await humanPause(page, 750)

      // Smoothly pause on unlocked Private workspace card
      await humanClick(page, page.locator('#schedule').getByRole('button', { name: 'Add session' }))
      const schedule = page.locator('#schedule')
      await humanType(
        page,
        schedule.getByPlaceholder('Session or deadline title'),
        demoSessionTitle,
        24,
      )
      await schedule.getByLabel('Starts at').fill('2027-03-12T15:00')
      await schedule.getByLabel('Ends at').fill('2027-03-12T16:30')
      await humanType(
        page,
        schedule.getByPlaceholder('What to prepare or submit.'),
        'Review QAOA benchmark results on mobile.',
        18,
      )
      await humanClick(page, schedule.getByRole('button', { name: 'Save session' }))
      await expect(
        schedule.getByRole('heading', { name: demoSessionTitle }),
      ).toBeVisible()
      await humanPause(page, 500)

      const syncBtn = schedule
        .getByRole('button', { name: 'Sync to Calendar' })
        .first()
      if ((await syncBtn.count()) > 0 && (await syncBtn.isVisible())) {
        await humanClick(page, syncBtn)
        await humanPause(page, 800)
      }

      await setDemoCaption(
        page,
        '06 / PUBLISH OUTPUT',
        'Publish research notes live to the showcase & archive',
      )
      await humanClick(page, page.getByRole('button', { name: 'Publish output' }))
      const outputsSection = page.locator('#outputs')
      await humanType(
        page,
        outputsSection.getByPlaceholder('Title of paper, slides, notes, or repo'),
        demoOutputTitle,
        22,
      )
      await humanSelect(page, outputsSection.locator('select'), 'notes')
      await humanType(
        page,
        outputsSection.getByPlaceholder('https://arxiv.org/… or GitHub / PDF URL'),
        'https://example.com/qtc-vqe-mobile-notes',
        16,
      )
      await humanType(
        page,
        outputsSection.getByPlaceholder('Authors / Contributors'),
        'Amine Benali, Hoceyne Souala',
        20,
      )
      await humanType(
        page,
        outputsSection.getByPlaceholder('Concise summary of results or contents.'),
        'Published directly from the vertical mobile workspace.',
        16,
      )
      await humanClick(
        page,
        outputsSection.getByRole('button', { name: 'Publish', exact: true }),
      )
      await expect(
        outputsSection.getByRole('heading', { name: demoOutputTitle }),
      ).toBeVisible()
      await humanPause(page, 650)

      // ─── Chapter 7: Launch a Study Group ───────────────────────────────
      await setDemoCaption(
        page,
        '07 / LAUNCH TRACK',
        'Launch a new QTC study group on mobile',
      )
      await openMobileNavAndGo(page, 'Study Groups', '/study-groups')
      await humanClick(page, page.getByRole('button', { name: 'Launch a group' }))

      const dialog = page.getByRole('dialog', { name: 'Launch a Study Group' })
      await expect(dialog).toBeVisible()
      await humanPause(page, 350)
      await humanType(page, dialog.getByLabel('Track title'), demoGroupTitle, 22)
      await humanType(
        page,
        dialog.getByLabel('Short tagline'),
        'Hands-on tensor-network & noisy simulation track.',
        16,
      )
      await humanType(
        page,
        dialog.getByLabel('Overview'),
        'Collaborative QTC cohort building open quantum notebooks.',
        15,
      )
      await humanType(
        page,
        dialog.getByLabel('Target output / goal'),
        'Publish a shared GitHub repo and seminar deck.',
        16,
      )
      await humanType(page, dialog.getByLabel('Topic'), 'Quantum Simulation', 22)
      await humanType(
        page,
        dialog.getByLabel('Time commitment'),
        '2 hrs / week · 6 weeks',
        22,
      )
      await humanClick(page, dialog.getByRole('button', { name: 'Launch group' }))
      await page.waitForURL((u) => u.pathname.startsWith('/study-groups/e2e-'))
      await page.waitForLoadState('load')
      await expect(
        page.getByRole('heading', { name: demoGroupTitle }),
      ).toBeVisible()
      await humanPause(page, 850)

      // ─── Chapter 8: Super Admin Studio ─────────────────────────────────
      await setDemoCaption(
        page,
        '08 / SUPER ADMIN STUDIO',
        'Manage Events, 3 Campus Poles, Groups & Users on mobile',
      )
      await openMobileNavAndGo(page, 'Super Admin Studio', '/admin')
      await expect(
        page.getByRole('heading', { name: 'Manage QTC' }),
      ).toBeVisible()
      await humanPause(page, 650)

      const newEventBtn = page.getByRole('button', { name: /New event/i }).first()
      if ((await newEventBtn.count()) > 0 && (await newEventBtn.isVisible())) {
        await humanClick(page, newEventBtn)
        await humanPause(page, 400)
        const titleInput = page.getByPlaceholder(/Qiskit Fall Fest/i).first()
        if ((await titleInput.count()) > 0 && (await titleInput.isVisible())) {
          await humanType(page, titleInput, demoEventTitle, 24)
          await humanPause(page, 420)
        }
        const cancelBtn = page.getByRole('button', { name: 'Cancel' }).first()
        if ((await cancelBtn.count()) > 0 && (await cancelBtn.isVisible())) {
          await humanClick(page, cancelBtn)
        }
      }

      for (const tabPattern of [
        /^Poles\s*\d+/i,
        /^Study Groups\s*\d+/i,
        /^Applications\s*\d+/i,
        /^Publications\s*\d+/i,
        /^Users\s*\d+/i,
      ]) {
        const tabBtn = page.getByRole('button', { name: tabPattern }).first()
        if ((await tabBtn.count()) > 0 && (await tabBtn.isVisible())) {
          await humanClick(page, tabBtn)
          await humanPause(page, 650)
        }
      }

      // Smooth return home for finale
      await setDemoCaption(
        page,
        '09 / COMPLETE',
        '60fps vertical mobile · HttpOnly cookies · Flat QTC UI',
      )
      await humanSlowScrollTo(page, 0, 900)
      await humanClick(page, brandHome)
      await humanWaitForRoute(page, '/')
      await humanPause(page, 1800)

      expect(pageErrors).toEqual([])
    } finally {
      await recorder.stop()
      await context.close()
    }
  })
})
