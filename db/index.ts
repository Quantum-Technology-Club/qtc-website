import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

const globalForDb = globalThis as unknown as {
  __qtcPgPool?: Pool
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0)
}

function getPool(): Pool {
  if (!globalForDb.__qtcPgPool) {
    globalForDb.__qtcPgPool = new Pool({
      connectionString:
        process.env.DATABASE_URL ?? 'postgresql://localhost:5432/qtc_website',
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    })
  }
  return globalForDb.__qtcPgPool
}

export const pool = getPool()
export const db = drizzle(pool, { schema })
export { schema }
