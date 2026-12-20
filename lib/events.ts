import { asc, desc, eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import type { ClubEventStatus } from '@/db/schema'

export type ClubEventItem = {
  id: string
  slug: string
  title: string
  subtitle: string | null
  category: string
  status: ClubEventStatus
  dateDisplay: string
  startsAt: string
  endsAt: string | null
  location: string
  description: string
  externalUrl: string | null
  featured: boolean
  published: boolean
  createdAt: string
  updatedAt: string
}

function mapEvent(row: typeof schema.clubEvents.$inferSelect): ClubEventItem {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    category: row.category,
    status: row.status,
    dateDisplay: row.dateDisplay,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt ? row.endsAt.toISOString() : null,
    location: row.location,
    description: row.description,
    externalUrl: row.externalUrl,
    featured: row.featured,
    published: row.published,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function listPublicEvents(): Promise<{
  upcoming: ClubEventItem[]
  past: ClubEventItem[]
  featured: ClubEventItem | null
}> {
  try {
    const rows = await db
      .select()
      .from(schema.clubEvents)
      .where(eq(schema.clubEvents.published, true))
      .orderBy(desc(schema.clubEvents.featured), asc(schema.clubEvents.startsAt))

    const items = rows.map(mapEvent)
    const upcoming = items.filter((e) => e.status === 'upcoming')
    const past = items
      .filter((e) => e.status === 'past')
      .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime())
    const featured =
      upcoming.find((e) => e.featured) ?? upcoming[0] ?? items.find((e) => e.featured) ?? null

    return { upcoming, past, featured }
  } catch (err) {
    console.warn('listPublicEvents fallback:', err)
    return { upcoming: [], past: [], featured: null }
  }
}

export async function listAllEventsAdmin(): Promise<ClubEventItem[]> {
  try {
    const rows = await db
      .select()
      .from(schema.clubEvents)
      .orderBy(desc(schema.clubEvents.featured), desc(schema.clubEvents.startsAt))
    return rows.map(mapEvent)
  } catch (err) {
    console.warn('listAllEventsAdmin fallback:', err)
    return []
  }
}
