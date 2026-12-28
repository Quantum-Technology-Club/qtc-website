import { NextResponse } from 'next/server'
import { listPublicEvents } from '@/lib/events'

export async function GET() {
  const data = await listPublicEvents()
  return NextResponse.json(data)
}
