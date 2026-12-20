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
