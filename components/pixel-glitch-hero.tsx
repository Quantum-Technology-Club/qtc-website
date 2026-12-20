'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUpRight } from 'lucide-react'

type HeroProps = {
  openTracksCount: number
  totalGroupsCount: number
  totalPublicationsCount: number
  polesCount: number
}

type GridSpec = {
  cols: number
  rows: number
}

type TileMeta = {
  id: number
  row: number
  col: number
  /** Whether this square opens during the initial dancing-glitch intro */
  initialOpen: boolean
  /** Scroll progress [0.06, 0.80] where this square flips open permanently */
  scrollThreshold: number
  /** Axis used when flipping away */
  axis: 'Y' | 'X'
  /** Horizontal glitch micro-jitter direction */
  jitterDir: 1 | -1
  /** Deterministic pseudo-random seed */
  seed: number
}

type DanceFlash = {
  flipped?: boolean
  tone?: 'canvas' | 'surface' | 'ink' | 'gold'
  jitterX?: number
  openOverride?: boolean
}

function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123
  return x - Math.floor(x)
}

function buildTiles(cols: number, rows: number): TileMeta[] {
  const tiles: TileMeta[] = []
  const cx = (cols - 1) / 2
  const cy = (rows - 1) / 2
  const maxDist = Math.hypot(cx, cy) || 1

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const id = row * cols + col
      const seed = hash01(id + cols * 17 + rows * 31)
      const normX = cols > 1 ? col / (cols - 1) : 0.5
      const normY = rows > 1 ? row / (rows - 1) : 0.5

      // Curated partial aperture: expose dramatic glimpses of BOTH the giant QTC logo (right/center)
      // and the bold headline (left/center) while leaving ~58% closed until scroll.
      const overLogoPeek =
        normX >= 0.56 &&
        normX <= 0.89 &&
        normY >= 0.22 &&
        normY <= 0.78 &&
        ((row + col) % 2 === 0 || seed > 0.56)

      const overTitlePeek =
        normX >= 0.11 &&
        normX <= 0.44 &&
        normY >= 0.22 &&
        normY <= 0.74 &&
        ((row + col) % 2 === 1 && seed > 0.26)

      const initialOpen = overLogoPeek || overTitlePeek

      const dist = Math.hypot(col - cx, row - cy) / maxDist
      const scrollThreshold = Math.min(
        0.8,
        Math.max(0.06, 0.08 + dist * 0.56 + (seed - 0.5) * 0.24),
      )

      tiles.push({
        id,
        row,
        col,
        initialOpen,
        scrollThreshold,
        axis: seed > 0.45 ? 'Y' : 'X',
        jitterDir: hash01(id * 13 + 7) > 0.5 ? 1 : -1,
        seed,
      })
    }
  }

  return tiles
}

function getGridForWidth(width: number): GridSpec {
  if (width < 640) return { cols: 4, rows: 6 }
  if (width < 1024) return { cols: 6, rows: 5 }
  return { cols: 8, rows: 5 }
}

export function PixelGlitchHero({
  openTracksCount,
  totalGroupsCount,
  totalPublicationsCount,
  polesCount,
}: HeroProps) {
  const trackRef = useRef<HTMLElement>(null)
  const scrollRef = useRef(0)
  const hoverTimersRef = useRef<Map<number, number>>(new Map())

  const [grid, setGrid] = useState<GridSpec>({ cols: 8, rows: 5 })
  const [reducedMotion, setReducedMotion] = useState(false)
  const [phase, setPhase] = useState<'blank' | 'dancing' | 'ready'>('blank')
  const [scrollProgress, setScrollProgress] = useState(0)
  const [flashes, setFlashes] = useState<Record<number, DanceFlash>>({})

  const tiles = useMemo(() => buildTiles(grid.cols, grid.rows), [grid.cols, grid.rows])

  // Detect screen size & reduced motion on mount
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const applyMotion = () => {
      setReducedMotion(mq.matches)
      if (mq.matches) {
        setPhase('ready')
        setScrollProgress(1)
        setFlashes({})
      }
    }
    const applyGrid = () => {
      const next = getGridForWidth(window.innerWidth)
      setGrid((prev) =>
        prev.cols === next.cols && prev.rows === next.rows ? prev : next,
      )
    }

    applyGrid()
    applyMotion()
    window.addEventListener('resize', applyGrid)
    mq.addEventListener('change', applyMotion)
    return () => {
      window.removeEventListener('resize', applyGrid)
      mq.removeEventListener('change', applyMotion)
    }
  }, [])

  // Choreographed opening: start blank -> rapid dancing large-pixel glitch flips -> partial open
  useEffect(() => {
    if (reducedMotion) return

    let tick = 0
    const totalTicks = 18
    let intervalId: number | undefined
    let idleIntervalId: number | undefined

    setPhase('blank')
    setFlashes({})

    const startTimer = window.setTimeout(() => {
      setPhase('dancing')
      const total = grid.cols * grid.rows
      const initialTiles = buildTiles(grid.cols, grid.rows)

      intervalId = window.setInterval(() => {
        tick += 1
        const next: Record<number, DanceFlash> = {}

        if (tick < totalTicks) {
          // Pick 7–9 tiles to flip/glitch per beat so the whole matrix feels alive
          const count = 8
          for (let i = 0; i < count; i++) {
            const idx = Math.floor(Math.random() * total)
            const t = initialTiles[idx]
            const roll = Math.random()
            const tone: DanceFlash['tone'] =
              roll < 0.14
                ? 'gold'
                : roll < 0.38
                  ? 'ink'
                  : roll < 0.68
                    ? 'surface'
                    : 'canvas'

            next[idx] = {
              flipped: Math.random() > 0.32,
              tone,
              jitterX: (Math.random() > 0.5 ? 1 : -1) * (4 + Math.floor(Math.random() * 8)),
              openOverride:
                tick > 6 && t?.initialOpen
                  ? Math.random() > 0.25
                  : Math.random() > 0.62,
            }
          }

          // Progressively lock in initialOpen tiles after beat 9
          if (tick >= 9) {
            for (const t of initialTiles) {
              if (t.initialOpen && !(t.id in next) && tick / totalTicks > 0.45 + t.seed * 0.4) {
                next[t.id] = { openOverride: true, tone: 'canvas', flipped: false, jitterX: 0 }
              }
            }
          }
          setFlashes(next)
        } else {
          window.clearInterval(intervalId)
          setFlashes({})
          setPhase('ready')
        }
      }, 75)
    }, 160)

    // Subtle idle dancing pulse on closed edge squares while waiting at the top
    idleIntervalId = window.setInterval(() => {
      if (scrollRef.current > 0.12) return
      const initialTiles = buildTiles(grid.cols, grid.rows)
      const closed = initialTiles.filter((t) => !t.initialOpen)
      if (closed.length === 0) return

      const picks = [
        closed[Math.floor(Math.random() * closed.length)],
        closed[Math.floor(Math.random() * closed.length)],
      ]
      const pulse: Record<number, DanceFlash> = {}
      picks.forEach((p, idx) => {
        pulse[p.id] = {
          flipped: true,
          tone: idx === 0 && Math.random() > 0.55 ? 'gold' : Math.random() > 0.5 ? 'ink' : 'surface',
          jitterX: p.jitterDir * 6,
          openOverride: Math.random() > 0.55,
        }
      })
      setFlashes((prev) => ({ ...prev, ...pulse }))

      window.setTimeout(() => {
        setFlashes((prev) => {
          const copy = { ...prev }
          for (const p of picks) delete copy[p.id]
          return copy
        })
      }, 360)
    }, 1750)

    return () => {
      window.clearTimeout(startTimer)
      if (intervalId) window.clearInterval(intervalId)
      if (idleIntervalId) window.clearInterval(idleIntervalId)
    }
  }, [grid.cols, grid.rows, reducedMotion])

  // Scroll-driven reveal of the entire hero page
  useEffect(() => {
    if (reducedMotion) return
    let rafId = 0

    const updateScroll = () => {
      const el = trackRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const headerOffset = 64
      const scrollable = Math.max(1, el.offsetHeight - (window.innerHeight - headerOffset))
      const raw = (headerOffset - rect.top) / scrollable
      const clamped = Math.min(1, Math.max(0, raw))
      scrollRef.current = clamped
      setScrollProgress(clamped)
    }

    const onScroll = () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      rafId = window.requestAnimationFrame(updateScroll)
    }

    updateScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [reducedMotion])

  // Cleanup hover timers on unmount
  useEffect(() => {
    const timers = hoverTimersRef.current
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId))
      timers.clear()
    }
  }, [])

  // Pointer-driven local pixel flip ripple on closed squares
  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || phase !== 'ready' || scrollRef.current >= 0.84) return
    const rect = e.currentTarget.getBoundingClientRect()
    const col = Math.floor(((e.clientX - rect.left) / rect.width) * grid.cols)
    const row = Math.floor(((e.clientY - rect.top) / rect.height) * grid.rows)
    if (col < 0 || col >= grid.cols || row < 0 || row >= grid.rows) return
    const id = row * grid.cols + col
    const tile = tiles[id]
    if (!tile || tile.initialOpen) return
    if (scrollRef.current >= tile.scrollThreshold) return

    const existing = hoverTimersRef.current.get(id)
    if (existing) window.clearTimeout(existing)

    setFlashes((prev) => ({
      ...prev,
      [id]: {
        flipped: true,
        tone: tile.seed > 0.72 ? 'gold' : 'ink',
        jitterX: tile.jitterDir * 5,
        openOverride: true,
      },
    }))

    const timeout = window.setTimeout(() => {
      hoverTimersRef.current.delete(id)
      setFlashes((prev) => {
        if (!(id in prev)) return prev
        const copy = { ...prev }
        delete copy[id]
        return copy
      })
    }, 520)

    hoverTimersRef.current.set(id, timeout)
  }

  const fullyRevealed = reducedMotion || scrollProgress >= 0.84

  return (
    <section
      ref={trackRef}
      aria-label="Quantum Technology Club Hero"
      className={
        reducedMotion
          ? 'relative bg-canvas'
          : 'relative h-[215vh] bg-canvas'
      }
    >
      <div
        onPointerMove={handleStagePointerMove}
        className={
          reducedMotion
            ? 'relative flex min-h-[calc(100vh-4rem)] w-full flex-col justify-between overflow-hidden bg-canvas'
            : 'sticky top-16 flex h-[calc(100vh-4rem)] min-h-[540px] w-full flex-col justify-between overflow-hidden bg-canvas'
        }
      >
        {/* ── Monumental, Clean, Logo-First Hero Stage (Zero random floating boxes) ── */}
        <div className="mx-auto grid w-full max-w-[1320px] flex-1 items-center gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">
          {/* Left: Clean Editorial Headline & Actions */}
          <div className="order-2 flex flex-col items-start text-left lg:order-1">
            <h1 className="font-display text-[clamp(3rem,7.2vw,6.75rem)] font-semibold leading-[0.89] tracking-[-0.048em] text-ink">
              Quantum
              <br />
              Technology
              <br />
              Club
            </h1>

            <p className="mt-6 max-w-[46ch] text-[15px] leading-relaxed text-ink-muted sm:text-lg">
              One independent organization advancing quantum computing across Algeria, Africa, and globally—through campus poles, study groups, and open publications.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/study-groups"
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-medium text-canvas transition-colors hover:bg-gold hover:text-obsidian"
              >
                Explore Study Groups
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/publications"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-6 py-3 text-sm font-medium text-ink transition-colors hover:border-ink/40 hover:bg-canvas"
              >
                Browse publications
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-4 font-mono text-[11px] uppercase tracking-[0.1em] text-ink-muted">
              <span>{polesCount} Campus poles</span>
              <span>{openTracksCount} Open of {totalGroupsCount} tracks</span>
              <span>{totalPublicationsCount} Published artifacts</span>
            </div>
          </div>

          {/* Right: Official QTC Logo as the Dominant Centerpiece */}
          <div className="order-1 flex items-center justify-center lg:order-2 lg:justify-end">
            <img
              src="/logo-light.svg"
              alt="Quantum Technology Club official logo"
              width={440}
              height={440}
              className="h-48 w-48 object-contain sm:h-64 sm:w-64 lg:h-[380px] lg:w-[380px] xl:h-[440px] xl:w-[440px] dark:hidden"
            />
            <img
              src="/logo-dark.svg"
              alt="Quantum Technology Club official logo"
              width={440}
              height={440}
              className="hidden h-48 w-48 object-contain sm:h-64 sm:w-64 lg:h-[380px] lg:w-[380px] xl:h-[440px] xl:w-[440px] dark:block"
            />
          </div>
        </div>

        {/* Bottom Hairline Status & Scroll Cue */}
        <div className="mx-auto w-full max-w-[1320px] px-5 pb-6 sm:px-8">
          <div className="flex items-center justify-between gap-4 border-t border-line pt-4 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
            <span className="inline-flex items-center gap-2 text-ink">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0E7C5B] dark:bg-[#2FC497]" />
              Live cohorts
            </span>

            {!reducedMotion && (
              <span
                className="inline-flex items-center gap-1.5 text-ink transition-opacity duration-300"
                style={{ opacity: scrollProgress > 0.78 ? 0 : 1 }}
              >
                <ArrowDown className="h-3 w-3 text-gold" aria-hidden="true" />
                Scroll to reveal
              </span>
            )}

            <span>Algeria · 2026</span>
          </div>
        </div>

        {/* ── Large-Pixel Square Matrix Glitch & Scroll-Reveal Overlay ── */}
        {!reducedMotion && (
          <div
            aria-hidden="true"
            className="qtc-pixel-stage pointer-events-none absolute inset-0 z-20 grid"
            style={{
              gridTemplateColumns: `repeat(${grid.cols}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${grid.rows}, minmax(0, 1fr))`,
              opacity: fullyRevealed ? 0 : 1,
              transition: 'opacity 220ms ease',
            }}
          >
            {tiles.map((tile) => {
              const flash = flashes[tile.id]
              const isBlank = phase === 'blank'
              const isDancing = phase === 'dancing'

              // Determine whether this square is open (transparent cutout)
              const openByScroll = scrollProgress >= tile.scrollThreshold
              const glitchBand =
                phase === 'ready' &&
                !tile.initialOpen &&
                scrollProgress >= tile.scrollThreshold - 0.08 &&
                scrollProgress < tile.scrollThreshold

              let isOpen = false
              if (isBlank) {
                isOpen = false
              } else if (isDancing) {
                isOpen = Boolean(flash?.openOverride)
              } else {
                isOpen = tile.initialOpen || openByScroll || Boolean(flash?.openOverride)
              }

              // Tone selection strictly from flat palette (no gradients)
              let toneClass = 'bg-canvas border-line/65'
              if (flash?.tone === 'gold' || (glitchBand && tile.seed > 0.76)) {
                toneClass = 'bg-gold border-gold'
              } else if (flash?.tone === 'ink' || (glitchBand && tile.seed <= 0.76 && tile.seed > 0.38)) {
                toneClass = 'bg-ink border-ink'
              } else if (flash?.tone === 'surface' || glitchBand) {
                toneClass = 'bg-surface-strong border-line'
              }

              // 3D flip + crisp horizontal glitch jitter
              let transform = 'rotateY(0deg) scale(1)'
              if (isOpen) {
                transform =
                  tile.axis === 'Y'
                    ? `translateX(${tile.jitterDir * 6}px) rotateY(92deg) scale(0.9)`
                    : `translateX(${tile.jitterDir * -6}px) rotateX(92deg) scale(0.9)`
              } else if (glitchBand) {
                const bandProg =
                  (scrollProgress - (tile.scrollThreshold - 0.08)) / 0.08
                const angle = Math.min(82, Math.max(0, bandProg * 82))
                const jitter = Math.sin(bandProg * Math.PI * 3) * 8 * tile.jitterDir
                transform =
                  tile.axis === 'Y'
                    ? `translateX(${jitter}px) rotateY(${angle}deg)`
                    : `translateX(${jitter}px) rotateX(${angle}deg)`
              } else if (flash?.flipped) {
                transform =
                  tile.axis === 'Y'
                    ? `translateX(${flash.jitterX ?? 0}px) rotateY(180deg)`
                    : `translateX(${flash.jitterX ?? 0}px) rotateX(180deg)`
              }

              return (
                <div
                  key={`${grid.cols}x${grid.rows}-${tile.id}`}
                  data-glitch={isDancing || glitchBand || Boolean(flash) ? 'true' : 'false'}
                  className={`qtc-pixel-tile border ${toneClass}`}
                  style={{
                    opacity: isOpen ? 0 : 1,
                    transform,
                  }}
                />
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
