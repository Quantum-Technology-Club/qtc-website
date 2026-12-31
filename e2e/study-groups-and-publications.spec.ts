import { test, expect, type Page } from '@playwright/test'
import {
  cleanupTestData,
  closePool,
  createTestUserSession,
  frontendApiHeaders,
  mintFrontendGateCookie,
} from './helpers/auth-seed'

const VQA_SLUG = 'variational-quantum-algorithms'
const TEMP_GROUP_TITLE = 'E2E Test Quantum Track'
const TEMP_GROUP_SLUG = 'e2e-test-quantum-track'
const TEMP_OUTPUT_TITLE = 'E2E Verified VQE Notes'
const TEMP_OUTPUT_URL = 'https://example.com/e2e-vqe-notes'
const TEMP_EVENT_TITLE = 'E2E Test Sync'

function trackPageErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (err) => {
    errors.push(err.message)
  })
  return errors
}

test.describe('Study Groups & Publications E2E', () => {
  test.beforeAll(async () => {
    await cleanupTestData()
  })

  test.afterAll(async () => {
    await cleanupTestData()
    await closePool()
  })

  test('1. Public Study Groups Hub filtering, search, and Constellation view', async ({
    page,
  }) => {
    const errors = trackPageErrors(page)
    await page.goto('/study-groups')

    const cards = page.locator('main a[href^="/study-groups/"]')
    await expect(cards).toHaveCount(4)

    await expect(
      page.getByRole('heading', { name: 'Variational Quantum Algorithms' }),
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Quantum Error Correction' }),
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Post-Quantum Cryptography' }),
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Quantum Circuits Foundations' }),
    ).toBeVisible()

    // Filter by status tabs and verify counts match (2, 1, 1, 4)
    const statusFilter = page.getByRole('group', {
      name: 'Filter study groups by status',
    })
    await statusFilter.getByRole('button', { name: 'Open (2)' }).click()
    await expect(cards).toHaveCount(2)

    await statusFilter
      .getByRole('button', { name: 'Closed (Active) (1)' })
      .click()
    await expect(cards).toHaveCount(1)
    await expect(cards.first()).toContainText('Post-Quantum Cryptography')

    await statusFilter.getByRole('button', { name: 'Finished (1)' }).click()
    await expect(cards).toHaveCount(1)
    await expect(cards.first()).toContainText('Quantum Circuits Foundations')

    await statusFilter.getByRole('button', { name: 'All (4)' }).click()
    await expect(cards).toHaveCount(4)

    // Filter by skill level (beginner -> Quantum Circuits Foundations) and reset
    const levelSelect = page.locator('#study-groups-level')
    await levelSelect.selectOption('beginner')
    await expect(cards).toHaveCount(1)
    await expect(cards.first()).toContainText('Quantum Circuits Foundations')

    await levelSelect.selectOption('all')
    await expect(cards).toHaveCount(4)

    // Search "Post-Quantum" -> shows Post-Quantum Cryptography; clear search
    const searchInput = page.locator('#study-groups-search')
    await searchInput.fill('Post-Quantum')
    await expect(cards).toHaveCount(1)
    await expect(cards.first()).toContainText('Post-Quantum Cryptography')

    await searchInput.fill('')
    await expect(cards).toHaveCount(4)

    // Switch to Constellation view (confirm <canvas> visible) and back to Grid
    const viewMode = page.getByRole('group', { name: 'View mode' })
    await viewMode.getByRole('button', { name: 'Constellation' }).click()
    await expect(page.locator('main canvas')).toBeVisible()

    await viewMode.getByRole('button', { name: 'Grid' }).click()
    await expect(page.locator('main canvas')).toHaveCount(0)
    await expect(cards).toHaveCount(4)

    expect(errors).toEqual([])
  })

  test('2. Public Publications Archive filtering, search, and citation copy', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      permissions: ['clipboard-read', 'clipboard-write'],
    })
    const page = await context.newPage()
    const errors = trackPageErrors(page)

    try {
      await page.goto('/publications')

      const articles = page.locator('main article')
      await expect(articles).toHaveCount(10)

      // Filter by type buttons (Preprints, Code, All)
      await page.getByRole('button', { name: 'Preprints (1)' }).click()
      await expect(articles).toHaveCount(1)

      await page.getByRole('button', { name: 'Code (3)' }).click()
      await expect(articles).toHaveCount(3)

      await page.getByRole('button', { name: 'All (10)' }).click()
      await expect(articles).toHaveCount(10)

      // Filter by track dropdown (quantum-circuits-foundations)
      const groupSelect = page.locator('#publications-group')
      await groupSelect.selectOption('quantum-circuits-foundations')
      await expect(articles).toHaveCount(4)

      // Search "Grover"
      const searchInput = page.locator('#publications-search')
      await searchInput.fill('Grover')
      await expect(articles).toHaveCount(2)
      await expect(
        page.getByRole('heading', {
          name: /From Bloch Spheres to Grover’s Oracle/,
        }),
      ).toBeVisible()

      // Check clipboard availability before asserting "Copied" state
      const clipboardWorks = await page.evaluate(async () => {
        try {
          await navigator.clipboard.writeText('e2e-clipboard-probe')
          return true
        } catch {
          return false
        }
      })

      const firstArticle = articles.first()
      await firstArticle.getByRole('button', { name: 'Cite' }).click()

      if (clipboardWorks) {
        await expect(
          firstArticle.getByRole('button', { name: 'Copied' }),
        ).toBeVisible()
        const copied = await page.evaluate(() => navigator.clipboard.readText())
        expect(copied).toContain('http')
      } else {
        await expect(
          firstArticle.getByRole('button', { name: /Cite|Copied/ }),
        ).toBeVisible()
      }

      // Reset filters and verify full archive returns
      await searchInput.fill('')
      await groupSelect.selectOption('all')
      await expect(articles).toHaveCount(10)

      expect(errors).toEqual([])
    } finally {
      await context.close()
    }
  })

  test('3. Member apply → Admin approve → Unlocked workspace → Publish output → Calendar sync scope handling', async ({
    browser,
  }) => {
    const memberEmail = 'e2e-member@example.test'
    const adminEmail = 'e2e-admin@example.test'

    const memberSession = await createTestUserSession({
      name: 'E2E Member',
      email: memberEmail,
      role: 'member',
    })
    const adminSession = await createTestUserSession({
      name: 'E2E Admin',
      email: adminEmail,
      role: 'admin',
    })

    const memberCtx = await browser.newContext()
    const adminCtx = await browser.newContext()

    try {
      await memberCtx.addCookies([memberSession.cookie])
      await adminCtx.addCookies([adminSession.cookie])

      const memberPage = await memberCtx.newPage()
      const adminPage = await adminCtx.newPage()
      const memberErrors = trackPageErrors(memberPage)
      const adminErrors = trackPageErrors(adminPage)

      // --- Member visits VQA track before approval ---
      await memberPage.goto(`/study-groups/${VQA_SLUG}`)
      await expect(
        memberPage.getByRole('heading', {
          name: 'Variational Quantum Algorithms',
        }),
      ).toBeVisible()

      // Private workspace links must NOT be visible yet
      await expect(
        memberPage.getByRole('link', { name: 'Google Classroom' }),
      ).toHaveCount(0)
      await expect(
        memberPage.getByRole('link', { name: 'Google Meet' }),
      ).toHaveCount(0)
      await expect(
        memberPage.getByRole('link', { name: 'Discord Channel' }),
      ).toHaveCount(0)

      // Fill and submit the Apply to join form
      await memberPage
        .getByPlaceholder('Discord handle (e.g., @username)')
        .fill('@e2e_member')
      await memberPage
        .getByPlaceholder('Background (e.g., M1 Physics / L3 CS)')
        .fill('M1 Physics · E2E Test Cohort')
      await memberPage
        .getByPlaceholder('Why do you want to join this track?')
        .fill(
          'Automated E2E verification of the study group application and workspace unlock flow.',
        )

      const applyResPromise = memberPage.waitForResponse(
        (res) =>
          res.url().includes(`/api/study-groups/${VQA_SLUG}/apply`) &&
          res.request().method() === 'POST',
      )
      await memberPage.getByRole('button', { name: 'Apply to join' }).click()
      const applyRes = await applyResPromise
      expect(applyRes.status()).toBe(201)

      await expect(
        memberPage.getByRole('heading', { name: 'Application pending review' }),
      ).toBeVisible()

      // --- Admin reviews & approves the pending applicant ---
      await adminPage.goto(`/study-groups/${VQA_SLUG}`)
      await expect(
        adminPage.getByRole('heading', { name: 'Lead controls' }),
      ).toBeVisible()

      const leadRail = adminPage.getByRole('complementary', {
        name: 'Study group membership and workspace',
      })
      await expect(leadRail).toContainText('E2E Member')
      await expect(leadRail).toContainText(memberEmail)

      const appCard = leadRail
        .locator('div')
        .filter({ hasText: memberEmail })
        .filter({ has: adminPage.getByRole('button', { name: 'Approve' }) })
        .last()

      const approveResPromise = adminPage.waitForResponse(
        (res) =>
          res.url().includes(`/api/study-groups/${VQA_SLUG}/members/`) &&
          res.request().method() === 'PATCH',
      )
      await appCard.getByRole('button', { name: 'Approve' }).click()
      const approveRes = await approveResPromise
      expect(approveRes.status()).toBe(200)

      await expect(adminPage.getByRole('status')).toContainText(
        'Member approved',
      )
      await expect(
        leadRail.getByText('Pending applications (0)'),
      ).toBeVisible()
      await expect(leadRail.getByText(memberEmail)).toHaveCount(0)

      // --- Member reloads and sees unlocked private workspace ---
      await memberPage.reload()
      const memberRail = memberPage.getByRole('complementary', {
        name: 'Study group membership and workspace',
      })
      await expect(
        memberRail.getByRole('heading', { name: 'Private workspace' }),
      ).toBeVisible()
      await expect(memberRail).toContainText('Unlocked')
      await expect(
        memberRail.getByRole('link', { name: 'Google Classroom' }),
      ).toBeVisible()
      await expect(
        memberRail.getByRole('link', { name: 'Google Meet' }),
      ).toBeVisible()
      await expect(
        memberRail.getByRole('link', { name: 'Discord Channel' }),
      ).toBeVisible()

      // --- Member publishes a notes output ---
      await memberPage.getByRole('button', { name: 'Publish output' }).click()
      const outputsSection = memberPage.locator('#outputs')

      await outputsSection
        .getByPlaceholder('Title of paper, slides, notes, or repo')
        .fill(TEMP_OUTPUT_TITLE)
      await outputsSection.locator('select').selectOption('notes')
      await outputsSection
        .getByPlaceholder('https://arxiv.org/… or GitHub / PDF URL')
        .fill(TEMP_OUTPUT_URL)
      await outputsSection
        .getByPlaceholder('Authors / Contributors')
        .fill('E2E Member')
      await outputsSection
        .getByPlaceholder('Venue / Event (optional)')
        .fill('E2E Verification Suite')
      await outputsSection
        .getByPlaceholder('Concise summary of results or contents.')
        .fill(
          'Temporary notes entry created by Playwright to verify publishing and archive visibility.',
        )

      const publishResPromise = memberPage.waitForResponse(
        (res) =>
          res.url().includes(`/api/study-groups/${VQA_SLUG}/outputs`) &&
          res.request().method() === 'POST',
      )
      await outputsSection
        .getByRole('button', { name: 'Publish', exact: true })
        .click()
      const publishRes = await publishResPromise
      expect(publishRes.status()).toBe(201)

      await expect(
        outputsSection.getByRole('heading', { name: TEMP_OUTPUT_TITLE }),
      ).toBeVisible()

      // Verify output appears on /publications as well
      await memberPage.goto('/publications')
      await expect(
        memberPage.getByRole('heading', { name: TEMP_OUTPUT_TITLE }),
      ).toBeVisible()

      // Return to VQA group page for calendar sync check & output cleanup
      await memberPage.goto(`/study-groups/${VQA_SLUG}`)

      // --- Calendar sync gracefully handles missing Google account/scope ---
      const syncButton = memberPage
        .locator('#schedule')
        .getByRole('button', { name: 'Sync to Calendar' })
        .first()
      await expect(syncButton).toBeVisible()

      const syncResPromise = memberPage.waitForResponse(
        (res) =>
          res.url().includes(`/api/study-groups/${VQA_SLUG}/calendar-sync`) &&
          res.request().method() === 'POST',
      )
      await syncButton.click()
      const syncRes = await syncResPromise
      expect(syncRes.status()).toBe(403)
      const syncBody = await syncRes.json()
      expect(['GOOGLE_NOT_LINKED', 'CALENDAR_SCOPE_REQUIRED']).toContain(
        syncBody.code,
      )

      await expect(
        memberPage.getByRole('button', { name: 'Link Google Calendar' }),
      ).toBeVisible()
      await expect(memberPage.getByRole('status')).toBeVisible()

      // --- Member deletes the output they created ---
      const deleteOutputResPromise = memberPage.waitForResponse(
        (res) =>
          res.url().includes(`/api/study-groups/${VQA_SLUG}/outputs/`) &&
          res.request().method() === 'DELETE',
      )
      await memberPage
        .getByRole('button', { name: `Remove ${TEMP_OUTPUT_TITLE}` })
        .click()
      const deleteOutputRes = await deleteOutputResPromise
      expect(deleteOutputRes.status()).toBe(200)

      await expect(
        memberPage
          .locator('#outputs')
          .getByRole('heading', { name: TEMP_OUTPUT_TITLE }),
      ).toHaveCount(0)

      expect(memberErrors).toEqual([])
      expect(adminErrors).toEqual([])
    } finally {
      await memberCtx.close()
      await adminCtx.close()
    }
  })

  test('4. Launch a Study Group + Add/Delete Session flow', async ({
    browser,
  }) => {
    const creatorSession = await createTestUserSession({
      name: 'E2E Track Lead',
      email: 'e2e-lead@example.test',
      role: 'admin',
    })

    const context = await browser.newContext()
    try {
      await context.addCookies([creatorSession.cookie])
      const page = await context.newPage()
      const errors = trackPageErrors(page)

      await page.goto('/study-groups')
      await page.getByRole('button', { name: 'Launch a group' }).click()

      const dialog = page.getByRole('dialog', { name: 'Launch a Study Group' })
      await expect(dialog).toBeVisible()

      await dialog.getByLabel('Track title').fill(TEMP_GROUP_TITLE)
      await dialog
        .getByLabel('Short tagline')
        .fill('Temporary E2E track validating creation and session scheduling.')
      await dialog
        .getByLabel('Overview')
        .fill(
          'Automated Playwright test track created to confirm study group launch, lead workspace unlock, and session CRUD.',
        )
      await dialog
        .getByLabel('Target output / goal')
        .fill('Verify end-to-end creation and cleanup with zero leftover data.')
      await dialog.getByLabel('Topic').fill('Quantum Testing & QA')
      await dialog.getByLabel('Time commitment').fill('2 hrs / week · 4 weeks')

      await dialog
        .getByPlaceholder('Google Classroom URL')
        .fill('https://classroom.google.com/c/e2e-test-quantum-track')
      await dialog
        .getByPlaceholder('Google Meet URL')
        .fill('https://meet.google.com/e2e-test-quantum-track')
      await dialog
        .getByPlaceholder('Discord channel/invite URL')
        .fill('https://discord.com/invite/e2e-test-quantum-track')

      const createResPromise = page.waitForResponse(
        (res) =>
          res.url().endsWith('/api/study-groups') &&
          res.request().method() === 'POST',
      )
      await dialog.getByRole('button', { name: 'Launch group' }).click()
      const createRes = await createResPromise
      expect(createRes.status()).toBe(201)

      await expect(page).toHaveURL(
        new RegExp(`/study-groups/${TEMP_GROUP_SLUG}$`),
      )
      await expect(
        page.getByRole('heading', { name: TEMP_GROUP_TITLE }),
      ).toBeVisible()

      // Creator/lead immediately sees unlocked private workspace links
      const rail = page.getByRole('complementary', {
        name: 'Study group membership and workspace',
      })
      await expect(
        rail.getByRole('heading', { name: 'Private workspace' }),
      ).toBeVisible()
      await expect(rail).toContainText('Unlocked')
      await expect(
        rail.getByRole('link', { name: 'Google Classroom' }),
      ).toBeVisible()
      await expect(
        rail.getByRole('link', { name: 'Google Meet' }),
      ).toBeVisible()
      await expect(
        rail.getByRole('link', { name: 'Discord Channel' }),
      ).toBeVisible()

      // Add a session
      const schedule = page.locator('#schedule')
      await schedule.getByRole('button', { name: 'Add session' }).click()
      await schedule
        .getByPlaceholder('Session or deadline title')
        .fill(TEMP_EVENT_TITLE)
      await schedule.getByLabel('Starts at').fill('2027-02-10T17:00')
      await schedule.getByLabel('Ends at').fill('2027-02-10T18:30')
      await schedule
        .getByPlaceholder('What to prepare or submit.')
        .fill('E2E test sync session verifying add and delete persistence.')

      const addEventResPromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/study-groups/${TEMP_GROUP_SLUG}/events`) &&
          res.request().method() === 'POST',
      )
      await schedule.getByRole('button', { name: 'Save session' }).click()
      const addEventRes = await addEventResPromise
      expect(addEventRes.status()).toBe(201)

      await expect(
        schedule.getByRole('heading', { name: TEMP_EVENT_TITLE }),
      ).toBeVisible()

      // Edit the session via PATCH and verify updated title persists
      await schedule
        .getByRole('button', { name: `Edit ${TEMP_EVENT_TITLE}` })
        .click()
      const updatedEventTitle = `${TEMP_EVENT_TITLE} Updated`
      await schedule
        .getByPlaceholder('Session or deadline title')
        .fill(updatedEventTitle)

      const editEventResPromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/study-groups/${TEMP_GROUP_SLUG}/events/`) &&
          res.request().method() === 'PATCH',
      )
      await schedule.getByRole('button', { name: 'Update session' }).click()
      const editEventRes = await editEventResPromise
      expect(editEventRes.status()).toBe(200)

      await expect(
        schedule.getByRole('heading', { name: updatedEventTitle }),
      ).toBeVisible()

      // Delete the session and verify clean removal
      const deleteEventResPromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/study-groups/${TEMP_GROUP_SLUG}/events/`) &&
          res.request().method() === 'DELETE',
      )
      await schedule
        .getByRole('button', { name: `Remove ${updatedEventTitle}` })
        .click()
      const deleteEventRes = await deleteEventResPromise
      expect(deleteEventRes.status()).toBe(200)

      await expect(
        schedule.getByRole('heading', { name: updatedEventTitle }),
      ).toHaveCount(0)

      expect(errors).toEqual([])
    } finally {
      await context.close()
    }
  })

  test('5. Security regressions: discordWebhookUrl SSRF rejection & unauthorized output delete returns 403', async ({
    browser,
  }) => {
    const adminSession = await createTestUserSession({
      name: 'E2E Webhook Tester',
      email: 'e2e-webhook-tester@example.test',
      role: 'admin',
    })
    const outsiderSession = await createTestUserSession({
      name: 'E2E Outsider',
      email: 'e2e-outsider@example.test',
      role: 'member',
    })

    const adminCtx = await browser.newContext()
    const outsiderCtx = await browser.newContext()

    try {
      await adminCtx.addCookies([adminSession.cookie, mintFrontendGateCookie()])
      await outsiderCtx.addCookies([outsiderSession.cookie, mintFrontendGateCookie()])
      const gateHeaders = frontendApiHeaders()

      const badWebhookUrls = [
        'http://127.0.0.1:9999/hook',
        'https://evil.com/api/webhooks/1/abc',
      ]

      for (const badUrl of badWebhookUrls) {
        const postRes = await adminCtx.request.post('/api/study-groups', {
          headers: gateHeaders,
          data: {
            title: 'E2E Bad Webhook Group',
            tagline: 'Should be rejected by strict Discord webhook validator.',
            description: 'Attempt to supply an arbitrary SSRF webhook URL during creation.',
            goal: 'Confirm server rejects non-Discord webhook hosts with HTTP 400.',
            topic: 'Security Testing',
            skillLevel: 'intermediate',
            status: 'open',
            timeCommitment: '2 hrs / week',
            discordWebhookUrl: badUrl,
          },
        })
        expect(postRes.status(), `POST accepted bad webhook: ${badUrl}`).toBe(400)

        const patchRes = await adminCtx.request.patch(
          `/api/study-groups/${VQA_SLUG}`,
          {
            headers: gateHeaders,
            data: { discordWebhookUrl: badUrl },
          },
        )
        expect(patchRes.status(), `PATCH accepted bad webhook: ${badUrl}`).toBe(400)
      }

      // Unauthorized member deleting a nonexistent/foreign output must receive 403 (not 404)
      const unauthDeleteRes = await outsiderCtx.request.delete(
        `/api/study-groups/${VQA_SLUG}/outputs/nonexistent-output-id`,
        { headers: gateHeaders },
      )
      expect(unauthDeleteRes.status()).toBe(403)

      // Non-lead member must be blocked (403) from Google Classroom and Meet CRUD routes
      const nonLeadClassroomRes = await outsiderCtx.request.post(
        `/api/study-groups/${VQA_SLUG}/classroom`,
        { headers: gateHeaders, data: { mode: 'create' } },
      )
      expect(nonLeadClassroomRes.status()).toBe(403)

      const nonLeadMeetRes = await outsiderCtx.request.post(
        `/api/study-groups/${VQA_SLUG}/meet`,
        { headers: gateHeaders, data: { accessType: 'TRUSTED' } },
      )
      expect(nonLeadMeetRes.status()).toBe(403)

      // Admin without linked Google account gets structured 403 GOOGLE_NOT_LINKED on Classroom/Meet CRUD
      const noGoogleClassroomRes = await adminCtx.request.post(
        `/api/study-groups/${VQA_SLUG}/classroom`,
        { headers: gateHeaders, data: { mode: 'create' } },
      )
      expect(noGoogleClassroomRes.status()).toBe(403)
      expect((await noGoogleClassroomRes.json()).code).toBe('GOOGLE_NOT_LINKED')

      const noGoogleMeetRes = await adminCtx.request.post(
        `/api/study-groups/${VQA_SLUG}/meet`,
        { headers: gateHeaders, data: { accessType: 'TRUSTED' } },
      )
      expect(noGoogleMeetRes.status()).toBe(403)
      expect((await noGoogleMeetRes.json()).code).toBe('GOOGLE_NOT_LINKED')

      // Cross-origin CSRF guard on study group event DELETE and calendar-sync POST
      const evilDeleteEventRes = await adminCtx.request.delete(
        `/api/study-groups/${VQA_SLUG}/events/fake-id`,
        { headers: { ...gateHeaders, Origin: 'https://evil.example.com' } },
      )
      expect(evilDeleteEventRes.status()).toBe(403)
      expect(await evilDeleteEventRes.text()).toMatch(
        /Cross-origin request forbidden|Invalid request origin/,
      )

      const evilCalendarSyncRes = await outsiderCtx.request.post(
        `/api/study-groups/${VQA_SLUG}/calendar-sync`,
        { headers: { ...gateHeaders, Origin: 'https://evil.example.com' } },
      )
      expect(evilCalendarSyncRes.status()).toBe(403)
      expect(await evilCalendarSyncRes.text()).toMatch(
        /Cross-origin request forbidden|Invalid request origin/,
      )

      // Spoofed X-Forwarded-Host must not bypass same-origin check
      const spoofedApplyRes = await outsiderCtx.request.post(
        `/api/study-groups/${VQA_SLUG}/apply`,
        {
          headers: {
            ...gateHeaders,
            Origin: 'https://evil.example.com',
            'X-Forwarded-Host': 'evil.example.com',
          },
          data: {
            motivation: 'Attempt to bypass CSRF check via spoofed X-Forwarded-Host.',
            background: 'M1 Security Testing',
            discordHandle: '@evil_tester',
          },
        },
      )
      expect(spoofedApplyRes.status()).toBe(403)

      // Admin deleting a nonexistent event must return 404
      const missingEventRes = await adminCtx.request.delete(
        `/api/study-groups/${VQA_SLUG}/events/nonexistent-id`,
        { headers: gateHeaders },
      )
      expect(missingEventRes.status()).toBe(404)
    } finally {
      await adminCtx.close()
      await outsiderCtx.close()
    }
  })
})
