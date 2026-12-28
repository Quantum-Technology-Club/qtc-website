import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { isValidDiscordWebhookUrl, sendDiscordWelcomePing } from '@/lib/discord'

const originalFetch = globalThis.fetch
const originalWebhookEnv = process.env.DISCORD_WEBHOOK_URL

afterEach(() => {
  globalThis.fetch = originalFetch
  if (originalWebhookEnv === undefined) delete process.env.DISCORD_WEBHOOK_URL
  else process.env.DISCORD_WEBHOOK_URL = originalWebhookEnv
})

describe('isValidDiscordWebhookUrl', () => {
  it('accepts official Discord HTTPS webhook URLs', () => {
    const valid = [
      'https://discord.com/api/webhooks/123456789012345678/AbCdEf0123456789_-token',
      'https://discordapp.com/api/webhooks/9876543210/token.value_123',
      'https://ptb.discord.com/api/webhooks/111111/abc123',
      'https://canary.discord.com/api/webhooks/222222/xyz-789',
    ]
    for (const url of valid) {
      assert.equal(isValidDiscordWebhookUrl(url), true, `Expected valid: ${url}`)
    }
  })

  it('rejects SSRF vectors, non-HTTPS, loopback, custom ports, userinfo, and spoofed hosts', () => {
    const invalid = [
      '',
      'not-a-url',
      'http://discord.com/api/webhooks/123/token',
      'http://127.0.0.1:9999/api/webhooks/123/token',
      'https://127.0.0.1/api/webhooks/123/token',
      'https://169.254.169.254/latest/meta-data/',
      'https://[::1]/api/webhooks/123/token',
      'https://discord.com:8443/api/webhooks/123/token',
      'https://user:pass@discord.com/api/webhooks/123/token',
      'https://discord.com.evil.com/api/webhooks/123/token',
      'https://evil.com/api/webhooks/123/token',
      'https://discord.com/api/webhooks/not-numeric/token',
      'https://discord.com/api/webhooks/123/token/extra',
      'javascript:alert(1)',
    ]
    for (const url of invalid) {
      assert.equal(isValidDiscordWebhookUrl(url), false, `Expected invalid: ${url}`)
    }
  })
})

describe('sendDiscordWelcomePing', () => {
  it('returns soft failure when no webhook URL is configured', async () => {
    delete process.env.DISCORD_WEBHOOK_URL
    let called = false
    globalThis.fetch = (async () => {
      called = true
      return new Response(null, { status: 204 })
    }) as typeof fetch

    const res = await sendDiscordWelcomePing({
      groupTitle: 'VQA',
      groupSlug: 'vqa',
      memberName: 'Amine',
    })
    assert.deepEqual(res, { sent: false, reason: 'No webhook URL configured' })
    assert.equal(called, false)
  })

  it('blocks invalid SSRF webhook URLs without issuing any fetch request', async () => {
    let called = false
    globalThis.fetch = (async () => {
      called = true
      return new Response(null, { status: 200 })
    }) as typeof fetch

    const res = await sendDiscordWelcomePing({
      webhookUrl: 'http://127.0.0.1:8080/internal',
      groupTitle: 'VQA',
      groupSlug: 'vqa',
      memberName: 'Amine',
    })
    assert.deepEqual(res, { sent: false, reason: 'Invalid webhook URL' })
    assert.equal(called, false)
  })

  it('sends a formatted Discord embed payload for a valid webhook URL', async () => {
    let capturedUrl = ''
    let capturedInit: RequestInit | undefined
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      capturedUrl = String(input)
      capturedInit = init
      return new Response(null, { status: 204 })
    }) as typeof fetch

    const webhook = 'https://discord.com/api/webhooks/123456789/validToken_01'
    const res = await sendDiscordWelcomePing({
      webhookUrl: webhook,
      groupTitle: 'Variational Quantum Algorithms',
      groupSlug: 'variational-quantum-algorithms',
      memberName: 'Amine Benali',
      discordHandle: '@amine_qtc',
    })

    assert.deepEqual(res, { sent: true })
    assert.equal(capturedUrl, webhook)
    assert.equal(capturedInit?.method, 'POST')
    assert.equal(capturedInit?.redirect, 'error')
    const parsed = JSON.parse(String(capturedInit?.body))
    assert.equal(parsed.username, 'QTC Study Groups')
    assert.match(parsed.embeds[0].title, /Variational Quantum Algorithms/)
    assert.match(parsed.embeds[0].description, /Amine Benali/)
    assert.match(parsed.embeds[0].description, /@amine_qtc/)
  })

  it('fails softly on non-2xx HTTP status or network error', async () => {
    const webhook = 'https://discord.com/api/webhooks/123456789/validToken_01'

    globalThis.fetch = (async () => new Response('err', { status: 500 })) as typeof fetch
    const httpErr = await sendDiscordWelcomePing({
      webhookUrl: webhook,
      groupTitle: 'VQA',
      groupSlug: 'vqa',
      memberName: 'Amine',
    })
    assert.deepEqual(httpErr, { sent: false, reason: 'HTTP 500' })

    globalThis.fetch = (async () => {
      throw new Error('ECONNREFUSED')
    }) as typeof fetch
    const netErr = await sendDiscordWelcomePing({
      webhookUrl: webhook,
      groupTitle: 'VQA',
      groupSlug: 'vqa',
      memberName: 'Amine',
    })
    assert.deepEqual(netErr, { sent: false, reason: 'Network error' })
  })
})
