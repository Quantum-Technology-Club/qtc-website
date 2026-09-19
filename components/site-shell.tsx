'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import {
  SiInstagram, SiYoutube, SiX, SiTiktok, SiThreads,
  SiFacebook, SiTwitch, SiKick, SiDiscord,
} from 'react-icons/si'
import { site, socials, founders, upcomingEvents } from '@/lib/data'
import type { Founder, QTCEvent, Social } from '@/lib/data'

/* ── Icon map ── */
const iconMap: Record<string, React.ComponentType<{ size?: number }>> = {
  instagram: SiInstagram, youtube: SiYoutube, x: SiX,
  tiktok: SiTiktok, threads: SiThreads, facebook: SiFacebook,
  twitch: SiTwitch, kick: SiKick, discord: SiDiscord,
}

/* ── Navigation ── */
const links = [
  { href: '/', label: 'Home' },
  { href: '/events', label: 'Events' },
  { href: '/team', label: 'Team' },
  { href: '/community', label: 'Community' },
  { href: '/contact', label: 'Contact' },
]

/* ── Header ── */
export function SiteHeader() {
  const [open, setOpen] = useState(false)
  return (
    <header className="site-header">
      <div className="container nav-wrap">
        <Link href="/" className="brand" onClick={() => setOpen(false)}>
          <img src="/logo-dark.svg" alt="QTC logo" className="brand-logo" width={32} height={32} />
          <span><strong>QTC</strong><small>Quantum Technology Club</small></span>
        </Link>
        <nav className={open ? 'nav-links is-open' : 'nav-links'} aria-label="Main navigation">
          {links.map((link) => <Link key={link.href} href={link.href} onClick={() => setOpen(false)}>{link.label}</Link>)}
          <a className="nav-cta" href={site.discord} target="_blank" rel="noreferrer">Join QTC <ArrowUpRight aria-hidden="true" /></a>
        </nav>
        <button className="menu-button" type="button" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>
    </header>
  )
}

/* ── Social Icon Link ── */
export function SocialIcon({ social }: { social: Social }) {
  const Icon = iconMap[social.key]
  if (!Icon) return null
  return (
    <a href={social.url} target="_blank" rel="noreferrer" aria-label={social.label} className="social-icon">
      <Icon size={16} />
    </a>
  )
}

/* ── Social Grid ── */
export function SocialGrid() {
  return (
    <div className="social-grid">
      {socials.map((s) => <SocialIcon key={s.key} social={s} />)}
    </div>
  )
}

/* ── Footer ── */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <Link href="/" className="brand">
            <img src="/logo-dark.svg" alt="QTC logo" className="brand-logo" width={32} height={32} />
            <span><strong>QTC</strong><small>Quantum Technology Club</small></span>
          </Link>
          <p>{site.description}</p>
          <a href={`mailto:${site.email}`} className="footer-email">{site.email}</a>
        </div>
        <div className="footer-links">
          <span>{site.institution} · Algiers, Algeria</span>
          {links.map((link) => <Link key={link.href} href={link.href}>{link.label}</Link>)}
        </div>
        <div className="footer-social-col">
          <SocialGrid />
          <div className="footer-note">© 2026 Quantum Technology Club · USTHB</div>
        </div>
      </div>
    </footer>
  )
}

/* ── Page Frame ── */
export function PageFrame({ children }: { children: React.ReactNode }) {
  return <><SiteHeader />{children}<SiteFooter /></>
}

/* ── Assets ── */
export const qtcLogo = '/logo-dark.svg'
export const usthbLogo = 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-SZWuBTbW8gFpmDAphFfH3MQ8AoZOWS.png'
export const qtcIcon = '/logo-dark.svg'

/* ── Shared UI ── */
export function Eyebrow({ children }: { children: React.ReactNode }) {
  return <div className="eyebrow"><span />{children}</div>
}

export function ArrowLink({ href, children, external = false }: { href: string; children: React.ReactNode; external?: boolean }) {
  if (external) {
    return <a className="arrow-link" href={href} target="_blank" rel="noreferrer">{children}<ArrowUpRight aria-hidden="true" /></a>
  }
  return <Link className="arrow-link" href={href}>{children}<ArrowUpRight aria-hidden="true" /></Link>
}

export function LogoImage({ className = '' }: { className?: string }) {
  return <img className={className} src={qtcLogo} alt="Quantum Technology Club Logo" />
}

export function USTHBImage() {
  return <img className="usthb-logo" src={usthbLogo} alt="USTHB - University of Science and Technology Houari Boumediene" />
}

/* ── Stats ── */
export function Stats() {
  return (
    <div className="stats">
      <div><strong>01</strong><span>upcoming major event</span></div>
      <div><strong>05</strong><span>days of Qiskit Fall Fest</span></div>
      <div><strong>02</strong><span>founders</span></div>
    </div>
  )
}

/* ── Event Card ── */
export function EventCard({ event, featured = false }: { event: QTCEvent; featured?: boolean }) {
  return (
    <article className={`event-card ${featured ? 'featured' : ''}`}>
      <div className={`event-art ${event.accent}`}>
        <div className="art-grid" />
        <span>{event.category}</span>
        <div className="art-symbol">⌁</div>
      </div>
      <div className="event-body">
        <div className="event-meta">
          <span>{event.date}</span>
          <span>{event.location}</span>
        </div>
        <h3>{event.title}</h3>
        <p>{event.description}</p>
        {event.url
          ? <ArrowLink href={event.url} external>Explore event</ArrowLink>
          : <ArrowLink href="/events">View event</ArrowLink>
        }
      </div>
    </article>
  )
}

/* ── Founder Card ── */
export function FounderCard({ founder }: { founder: Founder }) {
  return (
    <article className="founder-card">
      {founder.image ? (
        <div className="founder-photo">
          <img src={founder.image} alt={founder.name} />
        </div>
      ) : (
        <div className={`avatar ${founder.accent}`}>{founder.initials}</div>
      )}
      <h3>{founder.name}</h3>
      <p className="founder-role">{founder.role}</p>
      <p className="founder-title">{founder.title}</p>
      <p className="founder-bio">{founder.bio}</p>
      {founder.linkedin && (
        <a href={founder.linkedin} target="_blank" rel="noreferrer" className="text-link">
          LinkedIn <ArrowUpRight aria-hidden="true" />
        </a>
      )}
    </article>
  )
}

/* ── Team Card (legacy compat, redirects to FounderCard) ── */
export function TeamCard({ member }: { member: Founder }) {
  return <FounderCard founder={member} />
}

/* ── Join Band ── */
export function JoinBand() {
  return (
    <section className="join-band">
      <div>
        <Eyebrow>Open invitation</Eyebrow>
        <h2>Join the QTC<br /><em>community.</em></h2>
        <p className="join-band-copy">Meet other students, follow announcements, share resources, and participate in QTC activities.</p>
      </div>
      <a className="button button-dark" href={site.discord} target="_blank" rel="noreferrer">
        Join the QTC community <ArrowUpRight aria-hidden="true" />
      </a>
    </section>
  )
}

/* ── Quantum Lines ── */
export function QuantumLines() {
  return <div className="quantum-lines" aria-hidden="true"><span /><span /><span /></div>
}

/* ── Section Heading ── */
export function SectionHeading({ eyebrow, title, copy }: { eyebrow: string; title: React.ReactNode; copy?: string }) {
  return (
    <div className="section-heading">
      <div><Eyebrow>{eyebrow}</Eyebrow><h2>{title}</h2></div>
      {copy && <p>{copy}</p>}
    </div>
  )
}

export function ScrollTop() { return null }
