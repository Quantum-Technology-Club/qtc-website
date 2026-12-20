import { NextResponse } from 'next/server'
import { getServerSession, isClubAdmin } from '@/lib/auth'
import { getAdminOverview } from '@/lib/admin'

export async function GET() {
  const session = await getServerSession()
  if (!session) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }
  if (!isClubAdmin(session.user.email, session.user.role)) {
    return NextResponse.json({ error: 'Super Admin access required.' }, { status: 403 })
  }

  const overview = await getAdminOverview()
  return NextResponse.json(overview)
}
