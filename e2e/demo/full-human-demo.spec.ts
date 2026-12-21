import fs from 'node:fs'
import path from 'node:path'
import { test, expect, type Page } from '@playwright/test'
import {
  cleanupTestData,
  closePool,
  createTestUserSession,
} from '../helpers/auth-seed'
import {
  humanClick,
  humanInspectPage,
  humanPause,
  humanSelect,
  humanSmoothScroll,
  humanType,
  installCursorTracker,
  setDemoCaption,
  smoothMoveTo,
} from '../helpers/human'

const VQA_SLUG = 'variational-quantum-algorithms'
const RAW_DIR = path.resolve(process.cwd(), 'recordings', 'raw')
const RAW_OUT = path.join(RAW_DIR, 'qtc-full-demo.webm')

function trackErrors(page: Page) {
  const pageErrors: string[] = []
  page.on('pageerror', (err) => pageErrors.push(err.message))
  return pageErrors
}

test.describe('QTC Website — Human-Pace Full Feature Demo', () => {
  const marker = `DEMO-${Date.now().toString().slice(-5)}`
  const memberEmail = `e2e-demo-member-${marker.toLowerCase()}@qtc.test`
  const adminEmail = `e2e-demo-admin-${marker.toLowerCase()}@qtc.test`
  const demoOutputTitle = `E2E Demo VQE Notes ${marker}`
  const demoSessionTitle = `E2E Weekly Sync ${marker}`
  const demoGroupTitle = `E2E Quantum Simulation ${marker}`
  const demoEventTitle = `E2E Quantum Workshop ${marker}`

  test.beforeAll(async () => {
    await cleanupTestData()
    fs.mkdirSync(RAW_DIR, { recursive: true })
  })

  test.afterAll(async () => {
    await cleanupTestData()
    await closePool()
  })

  test('Full feature walkthrough with smooth cursor tracker and captions', async ({
    browser,
  }) => {
    test.setTimeout(240_000)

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
      recordVideo: { dir: RAW_DIR, size: { width: 1280, height: 720 } },
      permissions: ['clipboard-read', 'clipboard-write'],
      colorScheme: 'light',
    })
    const page = await context.newPage()
    const pageErrors = trackErrors(page)

    try {
      await installCursorTracker(page)

      // ─── Chapter 1: Pixel Glitch Hero & Scroll Reveal ──────────────────
      await page.goto('/', { waitUntil: 'load' })
      await setDemoCaption(
        page,
        '01 / PIXEL GLITCH HERO',
        'QTC Hero — dancing pixel aperture revealing the logo on scroll',
      )
      await humanPause(page, 2100)
      await humanSmoothScroll(page, 520, 700)
      await humanSmoothScroll(page, 1020, 950)
      await humanPause(page, 700)

      // ─── Chapter 2: Quantum Particle Field & Light / Dark Mode ─────────
      await setDemoCaption(
        page,
        '02 / PARTICLES & THEME',
        'Interactive qubit particle field + instant Light / Dark mode',
      )
      const canvas = page.locator('canvas').first()
      await canvas.scrollIntoViewIfNeeded()
      await humanPause(page, 500)
      const box = await canvas.boundingBox()
      if (box) {
        await smoothMoveTo(page, box.x + box.width * 0.25, box.y + box.height * 0.4)
        await humanPause(page, 400)
        await smoothMoveTo(page, box.x + box.width * 0.65, box.y + box.height * 0.55)
        await humanPause(page, 350)
      }
      const q1Btn = page.getByRole('button', { name: /Q1/i }).first()
      if ((await q1Btn.count()) > 0 && (await q1Btn.isVisible())) {
        await humanClick(page, q1Btn)
        await humanPause(page, 850)
        await page.keyboard.press('Escape')
        await humanPause(page, 350)
      }

      const toDark = page.getByRole('button', {
        name: /Switch to dark mode|Toggle color theme/i,
      })
      await humanClick(page, toDark)
      await humanSmoothScroll(page, 0, 750)
      await humanPause(page, 1200)
      await humanSmoothScroll(page, 980, 750)
      await humanPause(page, 700)
      const toLight = page.getByRole('button', {
        name: /Switch to light mode|Toggle color theme/i,
      })
      await humanClick(page, toLight)
      await humanPause(page, 600)

      // ─── Chapter 3: Dynamic Events & 3 Campus Poles ────────────────────
      await setDemoCaption(
        page,
        '03 / EVENTS & POLES',
        'Dynamic Qiskit Fall Fest 2026 & unified 3-campus structure',
      )
      await page.goto('/events', { waitUntil: 'load' })
      await expect(page.getByText('Qiskit Fall Fest 2026').first()).toBeVisible()
      await humanInspectPage(page, 950)

      await page.goto('/team', { waitUntil: 'load' })
      await expect(page.getByText('QTC USTHB').first()).toBeVisible()
      await expect(page.getByText('QTC ESI Alger').first()).toBeVisible()
      await expect(page.getByText('QTC Constantine 2').first()).toBeVisible()
      await humanInspectPage(page, 1000)

      // ─── Chapter 4: Study Groups Hub & Constellation View ──────────────
      await setDemoCaption(
        page,
        '04 / STUDY GROUPS HUB',
        'Filter Open, Active & Finished tracks + Constellation view',
      )
      await page.goto('/study-groups', { waitUntil: 'load' })
      await humanPause(page, 700)
      const statusFilter = page.getByRole('group', {
        name: 'Filter study groups by status',
      })
      await humanClick(page, statusFilter.getByRole('button', { name: 'Open (2)' }))
      await humanPause(page, 550)
      await humanClick(
        page,
        statusFilter.getByRole('button', { name: 'Closed (Active) (1)' }),
      )
      await humanPause(page, 550)
      await humanClick(
        page,
        statusFilter.getByRole('button', { name: 'Finished (1)' }),
      )
      await humanPause(page, 550)
      await humanClick(page, statusFilter.getByRole('button', { name: 'All (4)' }))
      await humanType(page, page.locator('#study-groups-search'), 'Post-Quantum', 38)
      await humanPause(page, 600)
      await humanType(page, page.locator('#study-groups-search'), '', 10)
      await humanPause(page, 350)

      const viewMode = page.getByRole('group', { name: 'View mode' })
      await humanClick(page, viewMode.getByRole('button', { name: 'Constellation' }))
      await expect(page.locator('main canvas')).toBeVisible()
      await humanPause(page, 1200)
      await humanClick(page, viewMode.getByRole('button', { name: 'Grid' }))
      await humanPause(page, 500)

      // ─── Chapter 5: Publications Archive ───────────────────────────────
      await setDemoCaption(
        page,
        '05 / PUBLICATIONS',
        'Public research outputs archive — filter, search & copy citations',
      )
      await page.goto('/publications', { waitUntil: 'load' })
      await humanPause(page, 650)
      const preprintBtn = page.getByRole('button', { name: /^Preprints/i }).first()
      if ((await preprintBtn.count()) > 0 && (await preprintBtn.isVisible())) {
        await humanClick(page, preprintBtn)
        await humanPause(page, 600)
      }
      const allBtn = page.getByRole('button', { name: /^All/i }).first()
      if ((await allBtn.count()) > 0 && (await allBtn.isVisible())) {
        await humanClick(page, allBtn)
        await humanPause(page, 500)
      }
      const citeBtn = page.getByRole('button', { name: /Copy/i }).first()
      if ((await citeBtn.count()) > 0 && (await citeBtn.isVisible())) {
        await humanClick(page, citeBtn)
        await humanPause(page, 700)
      }

      // ─── Chapter 6: Apply → Approve → Unlocked Workspace ───────────────
      await setDemoCaption(
        page,
        '06 / APPLY & UNLOCK',
        'Member applies → Lead approves → Private workspace unlocks',
      )
      await context.addCookies([memberSession.cookie])
      await page.goto(`/study-groups/${VQA_SLUG}`, { waitUntil: 'load' })
      await humanPause(page, 700)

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
      await humanPause(page, 850)

      // Switch to Lead/Admin HttpOnly cookie to approve applicant & unlock workspace
      await context.addCookies([adminSession.cookie])
      await page.reload({ waitUntil: 'load' })
      await setDemoCaption(
        page,
        '06 / LEAD APPROVAL',
        'Approving applicant — unlocks Classroom, Meet & Discord links',
      )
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
      await humanPause(page, 900)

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
      await humanPause(page, 650)

      const syncBtn = schedule
        .getByRole('button', { name: 'Sync to Calendar' })
        .first()
      if ((await syncBtn.count()) > 0 && (await syncBtn.isVisible())) {
        await humanClick(page, syncBtn)
        await humanPause(page, 950)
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
        24,
      )
      await humanSelect(page, outputsSection.locator('select'), 'notes')
      await humanType(
        page,
        outputsSection.getByPlaceholder('https://arxiv.org/… or GitHub / PDF URL'),
        'https://example.com/qtc-vqe-demo-notes',
        18,
      )
      await humanType(
        page,
        outputsSection.getByPlaceholder('Authors / Contributors'),
        'Amine Benali, Hoceyne Souala',
        22,
      )
      await humanType(
        page,
        outputsSection.getByPlaceholder('Concise summary of results or contents.'),
        'Live demo benchmark notes published straight from the workspace.',
        18,
      )
      await humanClick(
        page,
        outputsSection.getByRole('button', { name: 'Publish', exact: true }),
      )
      await expect(
        outputsSection.getByRole('heading', { name: demoOutputTitle }),
      ).toBeVisible()
      await humanPause(page, 900)

      // ─── Chapter 7: Launch a Study Group ───────────────────────────────
      await setDemoCaption(
        page,
        '07 / LAUNCH TRACK',
        'Launching a new QTC study group with gated workspace links',
      )
      await page.goto('/study-groups', { waitUntil: 'load' })
      await humanClick(page, page.getByRole('button', { name: 'Launch a group' }))
      const dialog = page.getByRole('dialog', { name: 'Launch a Study Group' })
      await expect(dialog).toBeVisible()
      await humanType(page, dialog.getByLabel('Track title'), demoGroupTitle, 24)
      await humanType(
        page,
        dialog.getByLabel('Short tagline'),
        'Hands-on tensor-network & noisy circuit simulation track.',
        18,
      )
      await humanType(
        page,
        dialog.getByLabel('Overview'),
        'Collaborative QTC cohort building open notebooks and reproducible benchmarks.',
        16,
      )
      await humanType(
        page,
        dialog.getByLabel('Target output / goal'),
        'Publish a shared GitHub repository and seminar deck.',
        18,
      )
      await humanType(page, dialog.getByLabel('Topic'), 'Quantum Simulation', 24)
      await humanType(
        page,
        dialog.getByLabel('Time commitment'),
        '2 hrs / week · 6 weeks',
        24,
      )
      await humanClick(page, dialog.getByRole('button', { name: 'Launch group' }))
      await page.waitForURL((u) => u.pathname.startsWith('/study-groups/e2e-'))
      await expect(
        page.getByRole('heading', { name: demoGroupTitle }),
      ).toBeVisible()
      await humanPause(page, 1000)

      // ─── Chapter 8: Super Admin Studio ─────────────────────────────────
      await setDemoCaption(
        page,
        '08 / SUPER ADMIN STUDIO',
        'Managing Events, 3 Campus Poles, Groups, Publications & Users',
      )
      await page.goto('/admin', { waitUntil: 'load' })
      await expect(
        page.getByRole('heading', { name: 'Manage QTC' }),
      ).toBeVisible()
      await humanPause(page, 850)

      // Events tab: quick glance
      const newEventBtn = page.getByRole('button', { name: /New event/i }).first()
      if ((await newEventBtn.count()) > 0 && (await newEventBtn.isVisible())) {
        await humanClick(page, newEventBtn)
        await humanPause(page, 500)
        const titleInput = page.getByPlaceholder(/Qiskit Fall Fest/i).first()
        if ((await titleInput.count()) > 0 && (await titleInput.isVisible())) {
          await humanType(page, titleInput, demoEventTitle, 26)
          await humanPause(page, 500)
        }
        const cancelBtn = page.getByRole('button', { name: 'Cancel' }).first()
        if ((await cancelBtn.count()) > 0 && (await cancelBtn.isVisible())) {
          await humanClick(page, cancelBtn)
        }
      }

      // Tour all remaining Super Admin tabs cleanly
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
          await humanPause(page, 800)
        }
      }

      // Return home for clean finale
      await setDemoCaption(
        page,
        '09 / COMPLETE',
        'HttpOnly cookies, frontend-only gate & flat modern QTC experience',
      )
      await page.goto('/', { waitUntil: 'load' })
      await humanPause(page, 1800)

      expect(pageErrors).toEqual([])
    } finally {
      const video = page.video()
      await context.close()
      if (video) {
        const recordedPath = await video.path()
        if (fs.existsSync(recordedPath)) {
          fs.copyFileSync(recordedPath, RAW_OUT)
        }
      }
    }
  })
})
