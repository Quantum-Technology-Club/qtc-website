import { NextResponse } from 'next/server'
import { listAllPublications } from '@/lib/study-groups'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const publications = await listAllPublications({
    type: searchParams.get('type'),
    groupSlug: searchParams.get('group'),
    q: searchParams.get('q'),
  })
  return NextResponse.json({ publications })
}
