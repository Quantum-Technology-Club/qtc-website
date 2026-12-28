const ALLOWED_DISCORD_WEBHOOK_HOSTS = new Set([
  'discord.com',
  'discordapp.com',
  'ptb.discord.com',
  'canary.discord.com',
])

const DISCORD_WEBHOOK_PATH_RE = /^\/api\/webhooks\/\d+\/[A-Za-z0-9._-]+$/

/**
 * Strictly validates that a URL points to an official Discord webhook endpoint
 * to prevent SSRF via arbitrary hosts, IP literals, non-HTTPS schemes, or redirects.
 */
export function isValidDiscordWebhookUrl(rawUrl: string): boolean {
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    return false
  }
  if (parsed.protocol !== 'https:') return false
  if (parsed.username || parsed.password) return false
  if (parsed.port && parsed.port !== '443') return false
  if (!ALLOWED_DISCORD_WEBHOOK_HOSTS.has(parsed.hostname.toLowerCase())) return false
  if (!DISCORD_WEBHOOK_PATH_RE.test(parsed.pathname)) return false
  return true
}

export type DiscordWelcomePayload = {
  webhookUrl?: string | null
  groupTitle: string
  groupSlug: string
  memberName: string
  discordHandle?: string | null
}

/**
 * Posts a lightweight welcome ping to the group's configured Discord webhook
 * (or global DISCORD_WEBHOOK_URL). Fails softly so membership approvals never
 * break if Discord is unreachable or unconfigured.
 */
export async function sendDiscordWelcomePing(
  payload: DiscordWelcomePayload,
): Promise<{ sent: boolean; reason?: string }> {
  const url = payload.webhookUrl?.trim() || process.env.DISCORD_WEBHOOK_URL?.trim()
  if (!url) {
    return { sent: false, reason: 'No webhook URL configured' }
  }
  if (!isValidDiscordWebhookUrl(url)) {
    console.warn('Blocked invalid Discord webhook URL')
    return { sent: false, reason: 'Invalid webhook URL' }
  }

  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || 'https://quantum-tech-club.tech'
  const groupUrl = `${baseUrl.replace(/\/$/, '')}/study-groups/${payload.groupSlug}`

  const handleText = payload.discordHandle
    ? ` (\`${payload.discordHandle.replace(/^@/, '@')}\`)`
    : ''

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({
        username: 'QTC Study Groups',
        embeds: [
          {
            title: `Welcome to ${payload.groupTitle}`,
            description: `**${payload.memberName}**${handleText} has been approved to join the track. Private Google Classroom, Meet, and Discord links are now unlocked on the group page.`,
            url: groupUrl,
            color: 0xce8801,
            footer: { text: 'Quantum Technology Club · USTHB' },
            timestamp: new Date().toISOString(),
          },
        ],
      }),
    })

    if (!res.ok) {
      console.warn(`Discord webhook returned ${res.status}`)
      return { sent: false, reason: `HTTP ${res.status}` }
    }
    return { sent: true }
  } catch (err) {
    console.warn('Discord welcome ping failed:', err)
    return { sent: false, reason: 'Network error' }
  }
}
