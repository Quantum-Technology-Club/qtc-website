import siteData from '@/data/site.json'
import socialsData from '@/data/socials.json'
import teamData from '@/data/team.json'
import eventsData from '@/data/events.json'

/* ── Site ── */
export const site = siteData

/* ── Socials ── */
export type Social = { key: string; label: string; url: string }
export const socials: Social[] = socialsData

/* ── Team ── */
export type Founder = {
  name: string
  role: string
  title: string
  initials: string
  accent: string
  image: string | null
  linkedin: string | null
  bio: string
}
export type TeamMember = {
  name: string
  role: string
  title: string
  initials: string
  linkedin: string | null
}
export const founders: Founder[] = teamData.founders as Founder[]
export const members: TeamMember[] = teamData.members as TeamMember[]

/* ── Events ── */
export type QTCEvent = {
  slug: string
  status: string
  category: string
  date: string
  dateStart: string
  dateEnd: string
  title: string
  description: string
  location: string
  url: string
  accent: string
}
export const upcomingEvents: QTCEvent[] = eventsData.upcoming as QTCEvent[]
export const pastEvents: QTCEvent[] = eventsData.past as QTCEvent[]
