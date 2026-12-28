'use client'

import Link from 'next/link'
import { useState, useRef, useEffect } from 'react'
import { Calendar, LogOut, ChevronDown, AlertCircle, Shield } from 'lucide-react'
import { signIn, signOut, useSession } from '@/lib/auth-client'

function GoogleMark({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
      />
    </svg>
  )
}

export function GoogleSignInButton({
  callbackURL,
  label = 'Sign in with Google',
  className = '',
  googleConfigured = true,
  variant = 'light',
}: {
  callbackURL?: string
  label?: string
  className?: string
  googleConfigured?: boolean
  variant?: 'light' | 'dark' | 'ink'
}) {
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const handleClick = async () => {
    setNotice(null)
    if (!googleConfigured) {
      setNotice(
        'Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env to enable sign-in.',
      )
      return
    }
    setLoading(true)
    try {
      await signIn.social({
        provider: 'google',
        callbackURL: callbackURL || (typeof window !== 'undefined' ? window.location.pathname : '/study-groups'),
      })
    } catch {
      setNotice('Could not start Google sign-in. Verify your OAuth configuration and redirect URI.')
      setLoading(false)
    }
  }

  const baseStyles =
    variant === 'ink'
      ? 'bg-ink text-canvas hover:opacity-90 border-ink'
      : variant === 'dark'
        ? 'bg-obsidian-ink text-obsidian hover:bg-white border-obsidian-ink'
        : 'bg-canvas text-ink hover:bg-surface border-line'

  return (
    <div className="inline-flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        className={`inline-flex items-center justify-center gap-2 rounded-full border px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:opacity-60 ${baseStyles} ${className}`}
      >
        <GoogleMark />
        <span>{loading ? 'Connecting…' : label}</span>
      </button>
      {notice && (
        <p className="flex max-w-xs items-start gap-1.5 rounded-xl border border-gold/30 bg-gold/10 px-3 py-2 text-xs leading-snug text-ink">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-text" aria-hidden="true" />
          <span>{notice}</span>
        </p>
      )}
    </div>
  )
}

export function AuthHeaderMenu({
  googleConfigured,
  isAdmin = false,
}: {
  googleConfigured: boolean
  isAdmin?: boolean
}) {
  const { data: session, isPending } = useSession()
  const [open, setOpen] = useState(false)
  const [showUnconfigured, setShowUnconfigured] = useState(false)
  const [signingIn, setSigningIn] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false)
        setShowUnconfigured(false)
      }
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [])

  if (isPending) {
    return (
      <div
        className="h-9 w-[104px] animate-pulse rounded-full border border-line bg-surface"
        aria-hidden="true"
      />
    )
  }

  if (!session?.user) {
    return (
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          disabled={signingIn}
          onClick={async () => {
            if (!googleConfigured) {
              setShowUnconfigured((v) => !v)
              return
            }
            setSigningIn(true)
            try {
              await signIn.social({
                provider: 'google',
                callbackURL: window.location.pathname,
              })
            } catch {
              setShowUnconfigured(true)
              setSigningIn(false)
            }
          }}
          className="inline-flex h-9 w-[104px] items-center justify-center gap-2 whitespace-nowrap rounded-full border border-line bg-canvas/90 px-3.5 text-xs font-medium text-ink backdrop-blur-md transition-colors hover:border-ink/30 hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-text"
        >
          <GoogleMark className="h-3.5 w-3.5" />
          <span>{signingIn ? 'Opening…' : 'Sign in'}</span>
        </button>

        {showUnconfigured && (
          <div className="absolute right-0 top-12 z-50 w-72 rounded-2xl border border-line bg-canvas p-4 text-xs leading-relaxed text-ink">
            <p className="font-medium text-ink">Google OAuth setup required</p>
            <p className="mt-1.5 text-ink-muted">
              Set <code className="rounded bg-surface px-1 py-0.5 font-mono text-[11px]">GOOGLE_CLIENT_ID</code> and{' '}
              <code className="rounded bg-surface px-1 py-0.5 font-mono text-[11px]">GOOGLE_CLIENT_SECRET</code> in{' '}
              <code className="rounded bg-surface px-1 py-0.5 font-mono text-[11px]">.env</code> with redirect URI{' '}
              <code className="rounded bg-surface px-1 py-0.5 font-mono text-[11px]">/api/auth/callback/google</code>.
            </p>
          </div>
        )}
      </div>
    )
  }

  const user = session.user
  const initials = (user.name || user.email || 'Q')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-canvas/90 pl-1.5 pr-3 text-xs font-medium text-ink backdrop-blur-md transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-text"
      >
        {user.image ? (
          <img
            src={user.image}
            alt={user.name}
            className="h-6 w-6 rounded-full object-cover"
          />
        ) : (
          <span className="grid h-6 w-6 place-items-center rounded-full bg-ink text-[10px] font-semibold text-canvas">
            {initials}
          </span>
        )}
        <span className="max-w-[110px] truncate">{user.name?.split(' ')[0] || 'Member'}</span>
        <ChevronDown className="h-3 w-3 text-ink-muted" aria-hidden="true" />
      </button>

      {open && (
        <div className="absolute right-0 top-12 z-50 w-64 rounded-2xl border border-line bg-canvas p-2">
          <div className="border-b border-line px-3 py-2.5">
            <p className="truncate text-sm font-medium text-ink">{user.name}</p>
            <p className="truncate text-xs text-ink-muted">{user.email}</p>
          </div>
          <div className="py-1.5">
            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setOpen(false)}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-gold-text hover:bg-surface"
              >
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Super Admin Studio</span>
              </Link>
            )}
            <button
              type="button"
              onClick={async () => {
                setOpen(false)
                await signIn.social({
                  provider: 'google',
                  callbackURL: window.location.pathname,
                })
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-ink hover:bg-surface"
            >
              <Calendar className="h-3.5 w-3.5 text-gold-text" aria-hidden="true" />
              <span>Reconnect Google Calendar</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                setOpen(false)
                await signOut()
                window.location.reload()
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-ink-muted hover:bg-surface hover:text-ink"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
