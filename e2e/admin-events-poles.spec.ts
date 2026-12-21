import { test, expect } from '@playwright/test'
import {
  cleanupTestData,
  closePool,
  createTestUserSession,
  frontendApiHeaders,
  mintFrontendGateCookie,
} from './helpers/auth-seed'

function gatedHeaders() {
  const gate = mintFrontendGateCookie()
  return {
    ...frontendApiHeaders(),
    cookie: `${gate.name}=${gate.value}`,
  }
}

const TEST_FORM_URL =
  'https://docs.google.com/forms/d/e/e2e-test-form/viewform'

test.describe('Super Admin Studio — Events & Campus Poles', () => {
  test.beforeAll(async () => {
    await cleanupTestData()
  })

  test.afterAll(async () => {
    await cleanupTestData()
    await closePool()
  })

  test('1. Unauthenticated /admin gate blocks UI and admin API routes', async ({
    page,
    request,
  }) => {
    await page.goto('/admin')

    await expect(
      page.getByRole('heading', { name: 'Super Admin Studio' }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Sign in with Google' }),
    ).toBeVisible()

    // Ensure no private workspace or membership form URLs leak on the gated page
    const html = await page.content()
    expect(html).not.toContain('docs.google.com/forms')
    expect(html).not.toContain('classroom.google.com')
    expect(html).not.toContain('discord.gg')
    expect(html).not.toContain('discord.com/channels')
    expect(html).not.toContain('meet.google.com')

    // Admin API routes must return 401 when unauthenticated
    const overviewRes = await request.get('/api/admin/overview', { headers: gatedHeaders() })
    expect(overviewRes.status()).toBe(401)

    const createEventRes = await request.post('/api/admin/events', {
      headers: gatedHeaders(),
      data: {
        title: 'E2E Unauthorized Event',
        category: 'Workshop',
        status: 'upcoming',
        dateDisplay: '20 DEC 2026',
        startsAt: '2026-12-20T10:00:00.000Z',
        location: 'Algiers',
        description: 'Should never be created without admin authentication.',
      },
    })
    expect(createEventRes.status()).toBe(401)

    const createPoleRes = await request.post('/api/admin/poles', {
      headers: gatedHeaders(),
      data: {
        name: 'E2E Unauthorized Pole',
        institution: 'Unauthorized University',
        city: 'Algiers',
        status: 'planned',
        description: 'Should never be created without admin authentication.',
      },
    })
    expect(createPoleRes.status()).toBe(401)
  })

  test('2. Non-admin member is blocked from /admin and /api/admin/overview', async ({
    context,
    page,
  }) => {
    const member = await createTestUserSession({
      name: 'E2E Regular Member',
      email: 'e2e-regular@example.test',
      role: 'member',
    })
    await context.addCookies([member.cookie])

    await page.goto('/admin')

    await expect(
      page.getByRole('heading', { name: 'Super Admin Studio' }),
    ).toBeVisible()
    await expect(page.getByText(/Access restricted/)).toBeVisible()
    await expect(page.getByText(member.email)).toBeVisible()

    const overviewRes = await context.request.get('/api/admin/overview', {
      headers: frontendApiHeaders(),
    })
    expect(overviewRes.status()).toBe(403)
  })

  test('3. Super Admin · Events dynamic CRUD and public visibility gating', async ({
    context,
    page,
    request,
  }) => {
    const admin = await createTestUserSession({
      name: 'E2E Super Admin',
      email: 'e2e-superadmin@example.test',
      role: 'admin',
    })
    await context.addCookies([admin.cookie])

    await page.goto('/admin')

    // KPI strip and seeded flagship event render under Events tab
    await expect(page.getByText('Published events', { exact: true })).toBeVisible()
    await expect(page.getByText('Campus poles', { exact: true })).toBeVisible()
    await expect(page.getByText('Study groups', { exact: true })).toBeVisible()
    await expect(page.getByText('Pending requests', { exact: true })).toBeVisible()
    await expect(page.getByText('Archive outputs', { exact: true })).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Qiskit Fall Fest 2026', exact: true }),
    ).toBeVisible()

    // Create a new published, upcoming, non-featured event
    await page.getByRole('button', { name: 'New event', exact: true }).click()
    const eventDialog = page.getByRole('dialog')
    await expect(
      eventDialog.getByRole('heading', { name: 'Publish new event' }),
    ).toBeVisible()

    await eventDialog.getByLabel('Event title').fill('E2E Quantum Colloquium')
    await eventDialog.getByLabel('Category').fill('Colloquium')
    await eventDialog.getByLabel('Status').selectOption('upcoming')
    await eventDialog.getByLabel('Display date label').fill('15 DEC 2026')
    await eventDialog
      .getByLabel('Location')
      .fill('USTHB · Auditorium A · Algiers')
    await eventDialog.getByLabel('Starts at').fill('2026-12-15T14:00')
    await eventDialog
      .getByLabel('Description')
      .fill(
        'E2E test colloquium exploring near-term quantum algorithms and error mitigation.',
      )

    const publishedCheckbox = eventDialog.getByLabel(
      'Published (visible publicly)',
    )
    if (!(await publishedCheckbox.isChecked())) {
      await publishedCheckbox.check()
    }
    const featuredCheckbox = eventDialog.getByLabel(
      'Featured on homepage & Events hero',
    )
    if (await featuredCheckbox.isChecked()) {
      await featuredCheckbox.uncheck()
    }

    const [createRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/admin/events') &&
          res.request().method() === 'POST',
      ),
      eventDialog.getByRole('button', { name: 'Create event', exact: true }).click(),
    ])
    expect(createRes.status()).toBe(201)

    const eventCard = page.locator('article').filter({
      has: page.getByRole('heading', {
        name: 'E2E Quantum Colloquium',
        exact: true,
      }),
    })
    await expect(eventCard).toBeVisible()
    await expect(eventCard.getByText('Published', { exact: true })).toBeVisible()

    // Confirm event appears on public /events page
    await page.goto('/events')
    await expect(
      page.getByRole('heading', { name: 'E2E Quantum Colloquium', exact: true }),
    ).toBeVisible()

    // Return to /admin and unpublish the event
    await page.goto('/admin')
    await expect(eventCard).toBeVisible()

    const [unpublishRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/admin/events/') &&
          res.request().method() === 'PATCH',
      ),
      eventCard.locator('button[title="Unpublish"]').click(),
    ])
    expect(unpublishRes.status()).toBe(200)
    await expect(
      eventCard.getByText('Hidden / Draft', { exact: true }),
    ).toBeVisible()

    // Confirm unpublished event disappears from GET /api/events
    const publicEventsRes = await request.get('/api/events', { headers: gatedHeaders() })
    expect(publicEventsRes.ok()).toBe(true)
    const publicEvents = await publicEventsRes.json()
    const allPublicTitles = [
      ...(publicEvents.upcoming ?? []),
      ...(publicEvents.past ?? []),
      ...(publicEvents.featured ? [publicEvents.featured] : []),
    ].map((e: { title: string }) => e.title)
    expect(allPublicTitles).not.toContain('E2E Quantum Colloquium')

    // Edit title to E2E Quantum Colloquium Updated
    await eventCard.locator('button[title="Edit event"]').click()
    const editDialog = page.getByRole('dialog')
    await expect(
      editDialog.getByRole('heading', { name: 'Edit event' }),
    ).toBeVisible()
    await editDialog
      .getByLabel('Event title')
      .fill('E2E Quantum Colloquium Updated')

    const [editRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/admin/events/') &&
          res.request().method() === 'PATCH',
      ),
      editDialog.getByRole('button', { name: 'Save changes', exact: true }).click(),
    ])
    expect(editRes.status()).toBe(200)

    const updatedCard = page.locator('article').filter({
      has: page.getByRole('heading', {
        name: 'E2E Quantum Colloquium Updated',
        exact: true,
      }),
    })
    await expect(updatedCard).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'E2E Quantum Colloquium', exact: true }),
    ).toHaveCount(0)

    // Delete E2E Quantum Colloquium Updated and verify Qiskit Fall Fest 2026 remains
    page.once('dialog', async (dialog) => {
      expect(dialog.type()).toBe('confirm')
      await dialog.accept()
    })
    const [deleteRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/admin/events/') &&
          res.request().method() === 'DELETE',
      ),
      updatedCard.locator('button[title="Delete event"]').click(),
    ])
    expect(deleteRes.status()).toBe(200)

    await expect(updatedCard).toHaveCount(0)
    await expect(
      page.getByRole('heading', { name: 'Qiskit Fall Fest 2026', exact: true }),
    ).toBeVisible()
  })

  test('4. Super Admin · Campus Poles dynamic CRUD and membership form gating', async ({
    context,
    page,
    request,
  }) => {
    const admin = await createTestUserSession({
      name: 'E2E Super Admin',
      email: 'e2e-superadmin@example.test',
      role: 'admin',
    })
    await context.addCookies([admin.cookie])

    await page.goto('/admin')
    await page.getByRole('button', { name: /^Poles\s*\d+$/ }).click()

    // Seeded campus poles must be listed with unvalidated membership forms
    for (const poleName of ['QTC USTHB', 'QTC ESI Alger', 'QTC Constantine 2']) {
      const card = page.locator('article').filter({
        has: page.getByRole('heading', { name: poleName, exact: true }),
      })
      await expect(card).toBeVisible()
      await expect(
        card.getByText('Form awaiting validation', { exact: true }),
      ).toBeVisible()
    }

    // Create E2E QTC Oran with unpublished Google Membership Form URL
    await page.getByRole('button', { name: 'Add pole', exact: true }).click()
    const poleDialog = page.getByRole('dialog')
    await expect(
      poleDialog.getByRole('heading', { name: 'Add campus pole' }),
    ).toBeVisible()

    await poleDialog.getByLabel('Pole name').fill('E2E QTC Oran')
    await poleDialog.getByLabel('Code').fill('P99')
    await poleDialog.getByLabel('Institution').fill('University of Oran 1')
    await poleDialog.getByLabel('City').fill('Oran, Algeria')
    await poleDialog.getByLabel('Status').selectOption('planned')
    await poleDialog
      .getByLabel('Description')
      .fill(
        'E2E planned QTC campus pole supporting quantum computing outreach in Oran.',
      )
    await poleDialog
      .getByLabel('Membership Form URL (Google Form)')
      .fill(TEST_FORM_URL)

    const visibleCheckbox = poleDialog.getByLabel('Visible publicly')
    if (!(await visibleCheckbox.isChecked())) {
      await visibleCheckbox.check()
    }
    const publishFormCheckbox = poleDialog.getByLabel(
      'Publish membership form link publicly (after validation)',
    )
    if (await publishFormCheckbox.isChecked()) {
      await publishFormCheckbox.uncheck()
    }

    const [createPoleRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/admin/poles') &&
          res.request().method() === 'POST',
      ),
      poleDialog.getByRole('button', { name: 'Add pole', exact: true }).click(),
    ])
    expect(createPoleRes.status()).toBe(201)

    const oranCard = page.locator('article').filter({
      has: page.getByRole('heading', { name: 'E2E QTC Oran', exact: true }),
    })
    await expect(oranCard).toBeVisible()
    await expect(
      oranCard.getByText('Form awaiting validation', { exact: true }),
    ).toBeVisible()

    // Verify public API includes E2E QTC Oran with membershipFormUrl hidden (null)
    const getOranPublic = async () => {
      const res = await request.get('/api/poles', { headers: gatedHeaders() })
      expect(res.ok()).toBe(true)
      const data = await res.json()
      return (data.poles ?? []).find(
        (p: { name: string }) => p.name === 'E2E QTC Oran',
      ) as { name: string; membershipFormUrl: string | null } | undefined
    }

    const oranBefore = await getOranPublic()
    expect(oranBefore).toBeDefined()
    expect(oranBefore?.membershipFormUrl).toBeNull()

    // Publish form -> URL becomes exposed publicly
    const [publishFormRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/admin/poles/') &&
          res.request().method() === 'PATCH',
      ),
      oranCard.getByRole('button', { name: 'Publish form', exact: true }).click(),
    ])
    expect(publishFormRes.status()).toBe(200)
    await expect(
      oranCard.getByRole('button', { name: 'Hide form', exact: true }),
    ).toBeVisible()

    const oranLive = await getOranPublic()
    expect(oranLive?.membershipFormUrl).toBe(TEST_FORM_URL)

    // Hide form -> URL becomes null publicly again
    const [hideFormRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/admin/poles/') &&
          res.request().method() === 'PATCH',
      ),
      oranCard.getByRole('button', { name: 'Hide form', exact: true }).click(),
    ])
    expect(hideFormRes.status()).toBe(200)
    await expect(
      oranCard.getByRole('button', { name: 'Publish form', exact: true }),
    ).toBeVisible()

    const oranHiddenAgain = await getOranPublic()
    expect(oranHiddenAgain?.membershipFormUrl).toBeNull()

    // Edit pole to assign President & Vice President names
    await oranCard.locator('button[title="Edit pole"]').click()
    const editPoleDialog = page.getByRole('dialog')
    await expect(
      editPoleDialog.getByRole('heading', { name: 'Edit campus pole' }),
    ).toBeVisible()

    await editPoleDialog
      .getByLabel('Local President (optional)')
      .fill('E2E Amine Benali')
    await editPoleDialog
      .getByLabel('Local Vice President (optional)')
      .fill('E2E Sara Khelifi')

    const [editPoleRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/admin/poles/') &&
          res.request().method() === 'PATCH',
      ),
      editPoleDialog
        .getByRole('button', { name: 'Save changes', exact: true })
        .click(),
    ])
    expect(editPoleRes.status()).toBe(200)

    await expect(
      oranCard.getByText(
        'President: E2E Amine Benali · Vice President: E2E Sara Khelifi',
      ),
    ).toBeVisible()

    // Delete E2E QTC Oran and confirm removal
    page.once('dialog', async (dialog) => {
      expect(dialog.type()).toBe('confirm')
      await dialog.accept()
    })
    const [deletePoleRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/admin/poles/') &&
          res.request().method() === 'DELETE',
      ),
      oranCard.locator('button[title="Delete pole"]').click(),
    ])
    expect(deletePoleRes.status()).toBe(200)
    await expect(oranCard).toHaveCount(0)
  })

  test('5. Super Admin · Remaining tabs render cleanly and self-demotion is blocked', async ({
    context,
    page,
  }) => {
    const consoleErrors: string[] = []
    const pageErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text())
      }
    })
    page.on('pageerror', (err) => {
      pageErrors.push(err.message)
    })

    const admin = await createTestUserSession({
      name: 'E2E Super Admin',
      email: 'e2e-superadmin@example.test',
      role: 'admin',
    })
    await context.addCookies([admin.cookie])

    await page.goto('/admin')
    await expect(
      page.getByRole('heading', { name: 'Manage QTC' }),
    ).toBeVisible()

    // Study Groups tab
    await page.getByRole('button', { name: /^Study Groups\s*\d+$/ }).click()
    await expect(page.getByText(/members · \d+ outputs/).first()).toBeVisible()

    // Applications tab
    await page.getByRole('button', { name: /^Applications\s*\d+$/ }).click()
    await expect(
      page
        .getByText('All caught up — no pending study group applications right now.')
        .or(page.getByRole('button', { name: 'Approve' }).first()),
    ).toBeVisible()

    // Publications tab
    await page.getByRole('button', { name: /^Publications\s*\d+$/ }).click()
    await expect(
      page.getByRole('button', { name: 'Publish artifact', exact: true }),
    ).toBeVisible()

    // Users tab
    await page.getByRole('button', { name: /^Users\s*\d+$/ }).click()
    await expect(
      page.locator('p').filter({ hasText: new RegExp(`^${admin.email.replace(/\./g, '\\.')}$`) }),
    ).toBeVisible()

    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])

    // Self-demotion guard must return 409
    const gh = frontendApiHeaders()
    const demoteRes = await context.request.patch(
      `/api/admin/users/${admin.userId}`,
      {
        headers: gh,
        data: { role: 'member' },
      },
    )
    expect(demoteRes.status()).toBe(409)
    const demoteBody = await demoteRes.json()
    expect(demoteBody.error).toMatch(/cannot revoke your own/i)

    // Nonexistent resource IDs must return 404 on admin PATCH / DELETE
    const missingId = 'e2e-does-not-exist-0000'
    expect(
      (await context.request.delete(`/api/admin/events/${missingId}`, { headers: gh })).status(),
    ).toBe(404)
    expect(
      (
        await context.request.patch(`/api/admin/events/${missingId}`, {
          headers: gh,
          data: { title: 'Ghost Event' },
        })
      ).status(),
    ).toBe(404)
    expect(
      (await context.request.delete(`/api/admin/poles/${missingId}`, { headers: gh })).status(),
    ).toBe(404)
    expect(
      (
        await context.request.patch(`/api/admin/poles/${missingId}`, {
          headers: gh,
          data: { name: 'Ghost Pole' },
        })
      ).status(),
    ).toBe(404)
    expect(
      (
        await context.request.delete(`/api/admin/study-groups/${missingId}`, { headers: gh })
      ).status(),
    ).toBe(404)
    expect(
      (
        await context.request.patch(`/api/admin/users/${missingId}`, {
          headers: gh,
          data: { role: 'member' },
        })
      ).status(),
    ).toBe(404)
  })
})
