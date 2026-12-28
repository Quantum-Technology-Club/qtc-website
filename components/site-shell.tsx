'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import type { IconType } from 'react-icons'
import {
  SiDiscord,
  SiFacebook,
  SiInstagram,
  SiKick,
  SiThreads,
  SiTiktok,
  SiTwitch,
  SiX,
  SiYoutube,
} from 'react-icons/si'
import { site, socials } from '@/lib/data'
import type { Social } from '@/lib/data'
import { AuthHeaderMenu } from '@/components/auth-button'
import { ThemeToggle } from '@/components/theme-toggle'

const iconMap: Record<string, IconType> = {
  instagram: SiInstagram,
  youtube: SiYoutube,
  x: SiX,
  tiktok: SiTiktok,
  threads: SiThreads,
  facebook: SiFacebook,
  twitch: SiTwitch,
  kick: SiKick,
  discord: SiDiscord,
}

const navLinks = [
  { href: '/study-groups', label: 'Study Groups' },
  { href: '/publications', label: 'Publications' },
  { href: '/events', label: 'Events' },
  { href: '/team', label: 'Team' },
  { href: '/community', label: 'Community' },
  { href: '/contact', label: 'Contact' },
]

export function ScrollProgressBar() {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const update = () => {
      const scrollTop = window.scrollY
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight
      setProgress(docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  return (
    <div
      className="pointer-events-none fixed left-0 right-0 top-0 z-50 h-[2px] bg-transparent"
      aria-hidden="true"
    >
      <div
        className="h-full bg-gold transition-[width] duration-75"
        style={{ width: `${progress * 100}%` }}
      />
    </div>
  )
}

export function SiteHeader({
  googleConfigured = true,
  isAdmin = false,
}: {
  googleConfigured?: boolean
  isAdmin?: boolean
}) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setOpen(false)
  }, [pathname])

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-canvas/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-4 px-5 sm:px-8">
        {/* Official QTC logo (unchanged, swaps cleanly for light & dark mode) */}
        <Link
          href="/"
          className="group inline-flex min-h-[44px] shrink-0 items-center gap-2.5 py-1.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-text sm:min-h-0 sm:py-0"
        >
          <span
            role="img"
            aria-label="Quantum Technology Club logo"
            className="qtc-logo-mark h-8 w-8 shrink-0 transition-transform duration-200 group-hover:scale-105"
          />
          <span className="flex flex-col leading-none">
            <span className="font-display text-[15px] font-semibold tracking-tight text-ink">
              QTC
            </span>
            <span className="mt-0.5 text-[10px] text-ink-muted">Algeria</span>
          </span>
        </Link>

        {/* Floating pill navigation (Shopify Design style) */}
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-1 rounded-full border border-line bg-surface/85 p-1 backdrop-blur-md lg:flex"
        >
          {navLinks.map((link) => {
            const active =
              pathname === link.href || pathname.startsWith(`${link.href}/`)
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-text ${
                  active
                    ? 'bg-canvas text-ink'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {link.label}
              </Link>
            )
          })}
          {isAdmin && (
            <Link
              href="/admin"
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-text ${
                pathname.startsWith('/admin')
                  ? 'bg-gold text-obsidian'
                  : 'text-gold-text hover:text-ink'
              }`}
            >
              Admin
            </Link>
          )}
        </nav>

        {/* Right actions: Theme toggle + Auth pill + Discord circle + Mobile toggle */}
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <div className="hidden sm:block">
            <AuthHeaderMenu googleConfigured={googleConfigured} isAdmin={isAdmin} />
          </div>
          <a
            href={site.discord}
            target="_blank"
            rel="noreferrer"
            aria-label="Join QTC on Discord"
            className="hidden h-9 w-9 place-items-center rounded-full border border-line bg-canvas text-ink transition-colors hover:border-ink hover:bg-ink hover:text-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-text sm:grid"
          >
            <SiDiscord size={15} aria-hidden="true" focusable="false" />
          </a>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={open}
            className="grid h-11 w-11 place-items-center rounded-full border border-line bg-canvas text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-text sm:h-9 sm:w-9 lg:hidden"
          >
            {open ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="border-t border-line bg-canvas px-5 py-4 lg:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {navLinks.map((link) => {
              const active =
                pathname === link.href || pathname.startsWith(`${link.href}/`)
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex min-h-[44px] items-center rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-text ${
                    active ? 'bg-surface text-ink' : 'text-ink-muted hover:bg-surface/60 hover:text-ink'
                  }`}
                >
                  {link.label}
                </Link>
              )
            })}
            {isAdmin && (
              <Link
                href="/admin"
                className="flex min-h-[44px] items-center rounded-xl px-3.5 py-2.5 text-sm font-medium text-gold-text hover:bg-surface/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-text"
              >
                Super Admin Studio
              </Link>
            )}
          </nav>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <AuthHeaderMenu googleConfigured={googleConfigured} isAdmin={isAdmin} />
            <a
              href={site.discord}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-medium text-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-text"
            >
              Join Discord <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      )}
    </header>
  )
}

export function SocialIcon({
  social,
  tone = 'light',
}: {
  social: Social
  tone?: 'light' | 'dark'
}) {
  const Icon = iconMap[social.key]
  if (!Icon) return null
  return (
    <a
      href={social.url}
      target="_blank"
      rel="noreferrer"
      aria-label={social.label}
      className={`grid h-11 w-11 place-items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-text sm:h-9 sm:w-9 ${
        tone === 'dark'
          ? 'border-obsidian-line text-obsidian-muted hover:border-gold-bright hover:text-gold-bright focus-visible:outline-gold-bright'
          : 'border-line text-ink-muted hover:border-ink hover:text-ink'
      }`}
    >
      <Icon size={15} aria-hidden="true" focusable="false" />
    </a>
  )
}

export function SocialGrid({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  return (
    <div className="grid grid-cols-5 gap-2">
      {socials.map((s) => (
        <SocialIcon key={s.key} social={s} tone={tone} />
      ))}
    </div>
  )
}

export function SiteFooter() {
  return (
    <footer className="border-t border-obsidian-line bg-obsidian text-obsidian-ink">
      <div className="mx-auto max-w-[1320px] px-5 pb-12 pt-16 sm:px-8 sm:pt-20">
        {/* Top hairline meta rail */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-obsidian-line pb-6 font-mono text-[11px] uppercase tracking-[0.12em] text-obsidian-muted">
          <span>Quantum Technology Club · Algeria</span>
          <span>2026</span>
        </div>

        {/* Bold editorial CTA + official dark logo focal mark */}
        <div className="grid items-center gap-12 border-b border-obsidian-line py-16 md:grid-cols-[1.3fr_0.7fr]">
          <div>
            <h2 className="max-w-xl font-display text-4xl font-light leading-[0.98] tracking-[-0.035em] text-obsidian-ink sm:text-6xl">
              Shape what comes next in quantum science.
            </h2>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-obsidian-muted sm:text-base">
              Join a collaborative study group, publish research notes and code, or connect with QTC campus poles across Algeria.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/study-groups"
                className="inline-flex items-center gap-2 rounded-full bg-obsidian-ink px-5 py-2.5 text-sm font-medium text-obsidian transition-colors hover:bg-gold-bright hover:text-obsidian"
              >
                Explore Study Groups
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href={site.discord}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-obsidian-line px-5 py-2.5 text-sm font-medium text-obsidian-ink transition-colors hover:border-obsidian-ink"
              >
                Join Discord
              </a>
            </div>
          </div>

          <div className="flex items-center justify-start md:justify-end">
            <img
              src="/logo-dark.svg"
              alt="Quantum Technology Club logo"
              loading="lazy"
              decoding="async"
              className="h-44 w-44 object-contain opacity-95 sm:h-52 sm:w-52"
              width={208}
              height={208}
            />
          </div>
        </div>

        {/* Bottom links & socials */}
        <div className="grid gap-10 pt-10 md:grid-cols-[1.2fr_1fr_1fr]">
          <div>
            <p className="max-w-xs text-sm leading-relaxed text-obsidian-muted">
              {site.description}
            </p>
            <a
              href={`mailto:${site.email}`}
              className="mt-3 inline-flex min-h-[44px] items-center font-mono text-xs text-obsidian-ink underline decoration-obsidian-line underline-offset-4 hover:text-gold-bright focus-visible:outline-gold-bright sm:min-h-0"
            >
              {site.email}
            </a>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:gap-3">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="inline-flex min-h-[44px] items-center text-obsidian-muted transition-colors hover:text-obsidian-ink focus-visible:outline-gold-bright sm:min-h-0"
              >
                {link.label}
              </Link>
            ))}
          </div>

          <div className="flex flex-col items-start gap-4 md:items-end">
            <SocialGrid tone="dark" />
            <p className="font-mono text-[11px] text-obsidian-muted">
              © 2026 Quantum Technology Club · Algeria
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}

export function PageFrame({
  children,
  googleConfigured = true,
  isAdmin = false,
}: {
  children: React.ReactNode
  googleConfigured?: boolean
  isAdmin?: boolean
}) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:border focus:border-line focus:bg-canvas focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-ink focus:outline-2 focus:outline-offset-2 focus:outline-gold-text"
      >
        Skip to main content
      </a>
      <ScrollProgressBar />
      <SiteHeader googleConfigured={googleConfigured} isAdmin={isAdmin} />
      <div id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </div>
      <SiteFooter />
    </div>
  )
}

export const usthbLogo =
  'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-SZWuBTbW8gFpmDAphFfH3MQ8AoZOWS.png'
