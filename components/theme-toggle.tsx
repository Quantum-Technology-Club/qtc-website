'use client'

import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'

export function ThemeToggle() {
  const [dark, setDark] = useState<boolean>(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'))
    setMounted(true)
  }, [])

  const toggle = () => {
    const next = !dark
    setDark(next)
    document.documentElement.classList.toggle('dark', next)
    try {
      localStorage.setItem('qtc-theme', next ? 'dark' : 'light')
    } catch {
      // Storage blocked
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={mounted ? (dark ? 'Switch to light mode' : 'Switch to dark mode') : 'Toggle color theme'}
      title={mounted ? (dark ? 'Switch to light mode' : 'Switch to dark mode') : 'Toggle color theme'}
      className="grid h-11 w-11 place-items-center rounded-full border border-line bg-canvas/90 text-ink backdrop-blur-md transition-colors hover:border-ink/40 hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-text sm:h-9 sm:w-9"
    >
      {mounted && dark ? (
        <Sun className="h-3.5 w-3.5 text-gold-bright" aria-hidden="true" />
      ) : (
        <Moon className="h-3.5 w-3.5" aria-hidden="true" />
      )}
    </button>
  )
}
