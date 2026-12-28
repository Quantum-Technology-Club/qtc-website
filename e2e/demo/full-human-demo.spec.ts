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

test.describe('QTC Website — Smooth 60fps Human-Pace Full Feature Demo', () => {
  const marker = `DEMO-${Date.now().toString().slice(-5)}`
  const memberEmail = `e2e-demo-member-${marker.toLowerCase()}@qtc.test`
  const adminEmail = `e2e-demo-admin-${marker.toLowerCase()}@qtc.test`
  const demoOutputTitle = `E2E Demo VQE Notes ${marker}`
  const demoSessionTitle = `E2E Weekly Sync ${marker}`
  const demoGroupTitle = `E2E Quantum Simulation ${marker}`
  const demoEventTitle = `E2E Quantum Workshop ${marker}`

  test.beforeAll(async () => {
    await cleanupTestData()
  })

  test.afterAll(async () => {
    await cleanupTestData()
    await closePool()
  })

  test('Continuous zero-jump 60fps walkthrough of all QTC features', async ({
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
      viewport: { width: 1280, height: 720 },
      permissions: ['clipboard-read', 'clipboard-write'],
      colorScheme: 'light',
    })
    const page = await context.newPage()
    const pageErrors = trackErrors(page)
    const recorder = new CdpScreencastRecorder(page)

    try {
      await installCursorTracker(page)
      await page.goto('/', { waitUntil: 'load' })
      await recorder.start()

      const headerNav = page.getByRole('navigation', { name: 'Main navigation' })
      const brandHome = page.getByRole('banner').getByRole('link', {
        name: /Quantum Technology Club logo|QTC Algeria/i,
      })

      // ─── Chapter 1: Pixel Glitch Hero & Slow Continuous Scroll Reveal ───
      await setDemoCaption(
        page,
        '01 / PIXEL GLITCH HERO',
        'Dancing pixel aperture dissolving smoothly as you scroll',
      )
      await humanPause(page, 2100)
      await humanSlowScrollTo(page, 1180, 3400)
      await humanPause(page, 500)

      // ─── Chapter 2: Quantum Particle Field & Light / Dark Mode ──────────
      await setDemoCaption(
        page,
        '02 / PARTICLES & THEME',
        'Interactive qubit particle field + instant Light / Dark mode',
      )
      await humanSlowScrollTo(page, 1850, 1900)
      await humanPause(page, 400)

      const canvas = page.locator('canvas').first()
      if ((await canvas.count()) > 0 && (await canvas.isVisible())) {
        const box = await canvas.boundingBox()
        if (box) {
          await smoothMoveTo(
            page,
            box.x + box.width * 0.24,
            box.y + box.height * 0.42,
            950,
          )
          await humanPause(page, 260)
          await smoothMoveTo(
            page,
            box.x + box.width * 0.68,
            box.y + box.height * 0.56,
            1050,
          )
          await humanPause(page, 260)
        }
      }

      const q1Btn = page.getByRole('button', { name: /Q1/i }).first()
      if ((await q1Btn.count()) > 0 && (await q1Btn.isVisible())) {
        await humanClick(page, q1Btn, 260)
        await humanPause(page, 950)
        await page.keyboard.press('Escape')
        await humanPause(page, 380)
      }

      // Smoothly glide back up to top & toggle Dark Mode
      await humanSlowScrollTo(page, 0, 2200)
      await humanPause(page, 350)
      const toDark = page.getByRole('button', {
        name: /Switch to dark mode|Toggle color theme/i,
      })
      await humanClick(page, toDark, 300)
      await humanPause(page, 900)
      await humanSlowScrollTo(page, 1180, 2600)
      await humanPause(page, 550)
      await humanSlowScrollTo(page, 0, 1900)
      await humanPause(page, 350)
      const toLight = page.getByRole('button', {
        name: /Switch to light mode|Toggle color theme/i,
      })
      await humanClick(page, toLight, 280)
      await humanPause(page, 500)

      // ─── Chapter 3: Dynamic Events & 3 Campus Poles via Header Nav ──────
      await setDemoCaption(
        page,
        '03 / EVENTS & POLES',
        'Dynamic Qiskit Fall Fest 2026 & unified 3-campus structure',
      )
      await humanClick(page, headerNav.getByRole('link', { name: 'Events' }))
      await humanWaitForRoute(page, '/events')
      await expect(page.getByText('Qiskit Fall Fest 2026').first()).toBeVisible()
      await humanCruisePage(page, { maxY: 680, speedPxPerSec: 210, pauseAtBottomMs: 600 })

      await humanClick(page, headerNav.getByRole('link', { name: 'Team' }))
      await humanWaitForRoute(page, '/team')
      await expect(page.getByText('QTC USTHB').first()).toBeVisible()
      await expect(page.getByText('QTC ESI Alger').first()).toBeVisible()
      await expect(page.getByText('QTC Constantine 2').first()).toBeVisible()
      await humanCruisePage(page, { maxY: 820, speedPxPerSec: 210, pauseAtBottomMs: 650 })

      // ─── Chapter 4: Study Groups Hub & Constellation View ───────────────
      await setDemoCaption(
        page,
        '04 / STUDY GROUPS HUB',
        'Filter Open, Active & Finished tracks + Constellation view',
      )
      await humanClick(page, headerNav.getByRole('link', { name: 'Study Groups' }))
      await humanWaitForRoute(page, '/study-groups')
      await humanPause(page, 550)

      const statusFilter = page.getByRole('group', {
        name: 'Filter study groups by status',
      })
      await humanClick(page, statusFilter.getByRole('button', { name: 'Open (2)' }))
      await humanPause(page, 500)
      await humanClick(
        page,
        statusFilter.getByRole('button', { name: 'Closed (Active) (1)' }),
      )
      await humanPause(page, 500)
      await humanClick(
        page,
        statusFilter.getByRole('button', { name: 'Finished (1)' }),
      )
      await humanPause(page, 500)
      await humanClick(page, statusFilter.getByRole('button', { name: 'All (4)' }))
      await humanType(page, page.locator('#study-groups-search'), 'Post-Quantum', 38)
      await humanPause(page, 550)
      await humanType(page, page.locator('#study-groups-search'), '', 10)
      await humanPause(page, 300)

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
          800,
        )
        await humanPause(page, 350)
        await smoothMoveTo(
          page,
          cBox.x + cBox.width * 0.65,
          cBox.y + cBox.height * 0.44,
          850,
        )
      }
      await humanPause(page, 600)
      await humanClick(page, viewMode.getByRole('button', { name: 'Grid' }))
      await humanPause(page, 450)

      // ─── Chapter 5: Publications Archive ────────────────────────────────
      await setDemoCaption(
        page,
        '05 / PUBLICATIONS',
        'Public research outputs archive — filter, search & copy citations',
      )
      await humanClick(page, headerNav.getByRole('link', { name: 'Publications' }))
      await humanWaitForRoute(page, '/publications')
      await humanPause(page, 500)

      const preprintBtn = page.getByRole('button', { name: /^Preprints/i }).first()
      if ((await preprintBtn.count()) > 0 && (await preprintBtn.isVisible())) {
        await humanClick(page, preprintBtn)
        await humanPause(page, 520)
      }
      const allBtn = page.getByRole('button', { name: /^All/i }).first()
      if ((await allBtn.count()) > 0 && (await allBtn.isVisible())) {
        await humanClick(page, allBtn)
        await humanPause(page, 420)
      }
      const citeBtn = page.getByRole('button', { name: /Copy/i }).first()
      if ((await citeBtn.count()) > 0 && (await citeBtn.isVisible())) {
        await humanClick(page, citeBtn)
        await humanPause(page, 600)
      }
      await humanCruisePage(page, { maxY: 620, speedPxPerSec: 230, pauseAtBottomMs: 400 })

      // ─── Chapter 6: Apply → Lead Approve → Unlocked Workspace ───────────
      await setDemoCaption(
        page,
        '06 / APPLY & UNLOCK',
        'Member applies → Lead approves → Private workspace unlocks',
      )
      await context.addCookies([memberSession.cookie])
      await humanClick(page, headerNav.getByRole('link', { name: 'Study Groups' }))
      await humanWaitForRoute(page, '/study-groups')
      await humanClick(
        page,
        page.locator(`main a[href="/study-groups/${VQA_SLUG}"]`).first(),
      )
      await humanWaitForRoute(page, `/study-groups/${VQA_SLUG}`)
      await humanPause(page, 600)

      await humanType(
        page,
        page.getByPlaceholder('Discord handle (e.g., @username)'),
        '@amine_qtc',
        32,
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
        18,
      )
      await humanClick(page, page.getByRole('button', { name: 'Apply to join' }))
      await expect(
        page.getByRole('heading', { name: 'Application pending review' }),
      ).toBeVisible()
      await humanPause(page, 700)

      // Smoothly return to top before reloading as Lead/Admin
      await humanSlowScrollTo(page, 0, 950)
      await context.addCookies([adminSession.cookie])
      await page.reload({ waitUntil: 'load' })
      await setDemoCaption(
        page,
        '06 / LEAD APPROVAL',
        'Approving applicant — unlocks Classroom, Meet & Discord links',
      )
      await humanPause(page, 500)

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

      // Add a weekly session & trigger Calendar sync
      const schedule = page.locator('#schedule')
      await humanClick(page, schedule.getByRole('button', { name: 'Add session' }))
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
        'Review QAOA benchmark results and update shared slides.',
        18,
      )
      await humanClick(page, schedule.getByRole('button', { name: 'Save session' }))
      await expect(
        schedule.getByRole('heading', { name: demoSessionTitle }),
      ).toBeVisible()
      await humanPause(page, 550)

      const syncBtn = schedule
        .getByRole('button', { name: 'Sync to Calendar' })
        .first()
      if ((await syncBtn.count()) > 0 && (await syncBtn.isVisible())) {
        await humanClick(page, syncBtn)
        await humanPause(page, 850)
      }

      // Publish a research output on the track
      await setDemoCaption(
        page,
        '06 / PUBLISH OUTPUT',
        'Publishing notes live to the group showcase & /publications',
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
        'https://example.com/qtc-vqe-demo-notes',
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
        'Live demo benchmark notes published straight from the workspace.',
        16,
      )
      await humanClick(
        page,
        outputsSection.getByRole('button', { name: 'Publish', exact: true }),
      )
      await expect(
        outputsSection.getByRole('heading', { name: demoOutputTitle }),
      ).toBeVisible()
      await humanPause(page, 700)

      // ─── Chapter 7: Launch a Study Group via Header Nav ─────────────────
      await setDemoCaption(
        page,
        '07 / LAUNCH TRACK',
        'Launching a new QTC study group with gated workspace links',
      )
      await humanSlowScrollTo(page, 0, 1200)
      await humanClick(page, headerNav.getByRole('link', { name: 'Study Groups' }))
      await humanWaitForRoute(page, '/study-groups')
      await humanClick(page, page.getByRole('button', { name: 'Launch a group' }))

      const dialog = page.getByRole('dialog', { name: 'Launch a Study Group' })
      await expect(dialog).toBeVisible()
      await humanPause(page, 350)
      await humanType(page, dialog.getByLabel('Track title'), demoGroupTitle, 22)
      await humanType(
        page,
        dialog.getByLabel('Short tagline'),
        'Hands-on tensor-network & noisy circuit simulation track.',
        16,
      )
      await humanType(
        page,
        dialog.getByLabel('Overview'),
        'Collaborative QTC cohort building open notebooks and reproducible benchmarks.',
        15,
      )
      await humanType(
        page,
        dialog.getByLabel('Target output / goal'),
        'Publish a shared GitHub repository and seminar deck.',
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
      await humanPause(page, 900)

      // ─── Chapter 8: Super Admin Studio via Header Nav ───────────────────
      await setDemoCaption(
        page,
        '08 / SUPER ADMIN STUDIO',
        'Managing Events, 3 Campus Poles, Groups, Publications & Users',
      )
      await humanSlowScrollTo(page, 0, 900)
      await humanClick(page, headerNav.getByRole('link', { name: 'Admin' }))
      await humanWaitForRoute(page, '/admin')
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
          await humanPause(page, 450)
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
          await humanPause(page, 700)
        }
      }

      // Smooth return home via header brand link for clean finale
      await setDemoCaption(
        page,
        '09 / COMPLETE',
        'True 60fps capture · HttpOnly cookies · Flat QTC design',
      )
      await humanSlowScrollTo(page, 0, 800)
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
