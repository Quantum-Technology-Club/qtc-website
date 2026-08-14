'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'

const links = [
  { href: '/', label: 'Home' },
  { href: '/events', label: 'Past events' },
  { href: '/team', label: 'The team' },
]

export function SiteHeader() {
  const [open, setOpen] = useState(false)
  return (
    <header className="site-header">
      <div className="container nav-wrap">
        <Link href="/" className="brand" onClick={() => setOpen(false)}>
          <span className="brand-mark">Q</span>
          <span><strong>QTC</strong><small>Quantum Technology Club</small></span>
        </Link>
        <nav className={open ? 'nav-links is-open' : 'nav-links'} aria-label="Main navigation">
          {links.map((link) => <Link key={link.href} href={link.href} onClick={() => setOpen(false)}>{link.label}</Link>)}
          <a className="nav-cta" href="mailto:qtc@usthb.dz">Join the club <ArrowUpRight aria-hidden="true" /></a>
        </nav>
        <button className="menu-button" type="button" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>
    </header>
  )
}

export function SiteFooter() {
  return <footer className="site-footer"><div className="container footer-grid"><div><Link href="/" className="brand"><span className="brand-mark">Q</span><span><strong>QTC</strong><small>Quantum Technology Club</small></span></Link><p>Curious minds exploring what comes after classical.</p></div><div className="footer-links"><span>Find us at USTHB</span><a href="mailto:qtc@usthb.dz">qtc@usthb.dz</a><a href="https://www.instagram.com" target="_blank" rel="noreferrer">Instagram <ArrowUpRight aria-hidden="true" /></a></div><div className="footer-note">Algiers, Algeria<br />© 2026 QTC USTHB</div></div></footer>
}

export function PageFrame({ children }: { children: React.ReactNode }) { return <><SiteHeader />{children}<SiteFooter /></> }

export const qtcLogo = 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/QTC-LOGO-P3tTuAv0Y7J0mZnEOf7WRb9rUKn9sa.png'
export const usthbLogo = 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-SZWuBTbW8gFpmDAphFfH3MQ8AoZOWS.png'
export const qtcIcon = 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/QTC-ICON-9CrFsFEFbKlt9u6zP0UFYufgxWhnmZ.png'

export const eventData = [
  { year: '2026', category: 'Workshop', date: '18 APR 2026', title: 'Quantum Circuits, From Zero', description: 'A hands-on introduction to building and measuring your first quantum circuit with Qiskit.', tag: 'Workshop', color: 'gold' },
  { year: '2026', category: 'Talk', date: '06 MAR 2026', title: 'The Quantum Internet', description: 'What happens when entanglement becomes infrastructure? A conversation on networks, security, and scale.', tag: 'Talk', color: 'violet' },
  { year: '2025', category: 'Hackathon', date: '21 DEC 2025', title: 'Qubit Jam / 01', description: '48 hours, five teams, one question: can we solve a real problem with quantum thinking?', tag: 'Hackathon', color: 'blue' },
  { year: '2025', category: 'Meetup', date: '14 NOV 2025', title: 'QTC Open Night', description: 'An evening for curious students to meet the club, see live demos, and find their place in the community.', tag: 'Meetup', color: 'pink' },
]

export const teamData = [
  { name: 'Meriem B.', role: 'President · Quantum Research', initials: 'MB', accent: 'gold' },
  { name: 'Yacine K.', role: 'Vice President · Partnerships', initials: 'YK', accent: 'violet' },
  { name: 'Lina S.', role: 'Tech Lead · Workshops', initials: 'LS', accent: 'blue' },
  { name: 'Rayane M.', role: 'Creative Lead · Comms', initials: 'RM', accent: 'pink' },
  { name: 'Nour E.', role: 'Community · Events', initials: 'NE', accent: 'gold' },
  { name: 'Adam H.', role: 'Research · Algorithms', initials: 'AH', accent: 'violet' },
]

export function Eyebrow({ children }: { children: React.ReactNode }) { return <div className="eyebrow"><span />{children}</div> }
export function ArrowLink({ href, children }: { href: string, children: React.ReactNode }) { return <Link className="arrow-link" href={href}>{children}<ArrowUpRight aria-hidden="true" /></Link> }
export function LogoImage({ className = '' }: { className?: string }) { return <img className={className} src={qtcLogo} alt="QTC split quantum cat logo" /> }
export function USTHBImage() { return <img className="usthb-logo" src={usthbLogo} alt="USTHB - University of Science and Technology Houari Boumediene" /> }

export function EventCard({ event, featured = false }: { event?: typeof eventData[number], featured?: boolean }) { const item = event ?? eventData[0]; return <article className={`event-card ${featured ? 'featured' : ''}`}><div className={`event-art ${item.color}`}><div className="art-grid" /><span>{item.tag}</span><div className="art-symbol">{item.tag === 'Hackathon' ? '∞' : item.tag === 'Talk' ? '◌' : '⌁'}</div></div><div className="event-body"><div className="event-meta"><span>{item.date}</span><span>QTC / USTHB</span></div><h3>{item.title}</h3><p>{item.description}</p><ArrowLink href="/events">View event</ArrowLink></div></article> }

export function TeamCard({ member }: { member: typeof teamData[number] }) { return <article className="team-card"><div className={`avatar ${member.accent}`}>{member.initials}</div><h3>{member.name}</h3><p>{member.role}</p></article> }

export function Stats() { return <div className="stats"><div><strong>04</strong><span>events this year</span></div><div><strong>60+</strong><span>curious minds</span></div><div><strong>01</strong><span>shared mission</span></div></div> }

export function JoinBand() { return <section className="join-band"><div><Eyebrow>Open invitation</Eyebrow><h2>Bring your questions.<br /><em>Leave with better ones.</em></h2></div><a className="button button-dark" href="mailto:qtc@usthb.dz">Join QTC <ArrowUpRight aria-hidden="true" /></a></section> }

export function QuantumLines() { return <div className="quantum-lines" aria-hidden="true"><span /><span /><span /></div> }

export function SectionHeading({ eyebrow, title, copy }: { eyebrow: string, title: React.ReactNode, copy?: string }) { return <div className="section-heading"><div><Eyebrow>{eyebrow}</Eyebrow><h2>{title}</h2></div>{copy && <p>{copy}</p>}</div> }

export function ScrollTop() { return null }
