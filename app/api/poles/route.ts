import { NextResponse } from 'next/server'
import { listPublicPoles } from '@/lib/poles'

export async function GET() {
  const poles = await listPublicPoles()
  return NextResponse.json({ poles })
}
