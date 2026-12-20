import { asc, eq } from 'drizzle-orm'
import { db, schema } from '@/db'
import type { PoleStatus } from '@/db/schema'

export type CampusPoleItem = {
  id: string
  slug: string
  code: string
  name: string
  institution: string
  city: string
  status: PoleStatus
  presidentName: string | null
  vicePresidentName: string | null
  description: string
  mapsUrl: string | null
  membershipFormUrl: string | null
  membershipFormPublished: boolean
  published: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

function mapPole(
  row: typeof schema.campusPoles.$inferSelect,
  includePrivateForm = false,
): CampusPoleItem {
  return {
    id: row.id,
    slug: row.slug,
    code: row.code,
    name: row.name,
    institution: row.institution,
    city: row.city,
    status: row.status,
    presidentName: row.presidentName,
    vicePresidentName: row.vicePresidentName,
    description: row.description,
    mapsUrl: row.mapsUrl,
    // Keep the Google Membership Form URL hidden from public responses until validated & published by Super Admin
    membershipFormUrl:
      includePrivateForm || row.membershipFormPublished
        ? row.membershipFormUrl
        : null,
    membershipFormPublished: row.membershipFormPublished,
    published: row.published,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function listPublicPoles(): Promise<CampusPoleItem[]> {
  try {
    const rows = await db
      .select()
      .from(schema.campusPoles)
      .where(eq(schema.campusPoles.published, true))
      .orderBy(asc(schema.campusPoles.sortOrder), asc(schema.campusPoles.code))
    return rows.map((r) => mapPole(r, false))
  } catch (err) {
    console.warn('listPublicPoles fallback:', err)
    return []
  }
}

export async function listAllPolesAdmin(): Promise<CampusPoleItem[]> {
  try {
    const rows = await db
      .select()
      .from(schema.campusPoles)
      .orderBy(asc(schema.campusPoles.sortOrder), asc(schema.campusPoles.code))
    return rows.map((r) => mapPole(r, true))
  } catch (err) {
    console.warn('listAllPolesAdmin fallback:', err)
    return []
  }
}
