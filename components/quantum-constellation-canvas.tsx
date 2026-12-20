'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, BookOpen, Calendar, Clock, Users, X } from 'lucide-react'
import type { StudyGroupCard } from '@/lib/study-groups'
import {
  PUBLICATION_TYPE_LABELS,
  SKILL_LABELS,
  STATUS_META,
  toSuperscriptCode,
} from '@/lib/format'

type Anchor3D = {
  x: number
  y: number
  z: number
}

type Particle = {
  baseX: number
  baseY: number
  baseZ: number
  vx: number
  vy: number
  size: number
  alpha: number
  clusterIndex: number // -1 = ambient drifting starfield
  phase: number
}

type ProjectedNode = {
  index: number
  x: number
  y: number
  depth: number
}

const DEFAULT_ANCHORS: Anchor3D[] = [
  { x: -0.72, y: -0.35, z: 0.2 },
  { x: 0.85, y: -0.58, z: -0.15 },
  { x: -0.35, y: 0.6, z: -0.25 },
  { x: 0.95, y: 0.45, z: 0.25 },
  { x: 0.08, y: -0.05, z: 0.45 },
  { x: -1.05, y: 0.35, z: -0.3 },
  { x: 0.45, y: 0.72, z: 0.1 },
  { x: -0.1, y: -0.72, z: -0.2 },
]

function buildAnchors(count: number): Anchor3D[] {
  if (count <= DEFAULT_ANCHORS.length) {
    return DEFAULT_ANCHORS.slice(0, Math.max(count, 1))
  }
  const anchors: Anchor3D[] = []
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + 0.4
    const r = 1.05 + (i % 2) * 0.35
    anchors.push({
      x: Math.cos(angle) * r,
      y: Math.sin(angle * 1.1) * 0.72,
      z: Math.sin(angle * 2) * 0.35,
    })
  }
  return anchors
}

function seededRand(seed: number) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

export function QuantumConstellationCanvas({
  groups,
  heading = 'Study groups that ship research.',
  subheading = 'Each glowing node represents an active or archived QTC research track. Explore the constellation, inspect outputs, and open any track to apply or read its publications.',
  showIntro = true,
  heightClass = 'min-h-[640px] lg:min-h-[700px]',
}: {
  groups: StudyGroupCard[]
  heading?: string
  subheading?: string
  showIntro?: boolean
  heightClass?: string
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const introRef = useRef<HTMLDivElement>(null)
  const nodeWidthsRef = useRef<Map<number, number>>(new Map())
  const pointerRef = useRef({ x: 0, y: 0, active: false })
  const hoveredRef = useRef<number | null>(null)
  const selectedRef = useRef<number | null>(null)

  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null)
  const [projected, setProjected] = useState<ProjectedNode[]>([])
  const [bounds, setBounds] = useState<{ width: number; introRight: number }>({
    width: 0,
    introRight: 0,
  })

  const anchors = useMemo(() => buildAnchors(groups.length), [groups.length])

  useEffect(() => {
    hoveredRef.current = hoveredIdx
  }, [hoveredIdx])

  useEffect(() => {
    selectedRef.current = selectedIdx
  }, [selectedIdx])

  useEffect(() => {
    if (selectedIdx === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedIdx(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [selectedIdx])

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const rand = seededRand(137035999)

    // Create ambient drifting starfield + dense cluster attractors + filament bridges
    const particles: Particle[] = []
    const ambientCount = 340
    for (let i = 0; i < ambientCount; i++) {
      particles.push({
        baseX: (rand() - 0.5) * 4.8,
        baseY: (rand() - 0.5) * 2.8,
        baseZ: (rand() - 0.5) * 2.4,
        vx: 0,
        vy: 0,
        size: 0.7 + rand() * 1.4,
        alpha: 0.14 + rand() * 0.42,
        clusterIndex: -1,
        phase: rand() * Math.PI * 2,
      })
    }

    anchors.forEach((anchor, cIdx) => {
      const clusterSize = 85
      for (let i = 0; i < clusterSize; i++) {
        const theta = rand() * Math.PI * 2
        const phi = Math.acos(2 * rand() - 1)
        const radius = Math.pow(rand(), 1.55) * 0.34
        particles.push({
          baseX: anchor.x + radius * Math.sin(phi) * Math.cos(theta),
          baseY: anchor.y + radius * Math.sin(phi) * Math.sin(theta),
          baseZ: anchor.z + radius * Math.cos(phi),
          vx: 0,
          vy: 0,
          size: 0.8 + rand() * 1.75,
          alpha: 0.25 + rand() * 0.7,
          clusterIndex: cIdx,
          phase: rand() * Math.PI * 2,
        })
      }
    })

    // Stippled filament bridges between neighboring nodes
    const edges: Array<[number, number]> = []
    for (let i = 0; i < anchors.length; i++) {
      for (let j = i + 1; j < anchors.length; j++) {
        const dx = anchors[i].x - anchors[j].x
        const dy = anchors[i].y - anchors[j].y
        const dz = anchors[i].z - anchors[j].z
        const dist = Math.hypot(dx, dy, dz)
        if (dist < 2.35 || (i === 0 && j === anchors.length - 1)) {
          edges.push([i, j])
        }
      }
    }

    const filamentSeeds = edges.map(([a, b]) => {
      const dots: Array<{ t: number; jitterX: number; jitterY: number; jitterZ: number; alpha: number }> = []
      const steps = 28
      for (let s = 1; s < steps; s++) {
        dots.push({
          t: s / steps,
          jitterX: (rand() - 0.5) * 0.045,
          jitterY: (rand() - 0.5) * 0.045,
          jitterZ: (rand() - 0.5) * 0.045,
          alpha: 0.2 + rand() * 0.35,
        })
      }
      return { a, b, dots }
    })

    let width = 0
    let height = 0
    let rafId = 0
    let frame = 0
    let rotX = 0
    let rotY = 0

    const resize = () => {
      const rect = container.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = rect.width
      height = rect.height
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const introEl = introRef.current
      const introRight =
        showIntro && introEl ? introEl.getBoundingClientRect().right - rect.left : 0
      setBounds({ width, introRight })
    }

    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(container)

    const projectPoint = (x: number, y: number, z: number, rx: number, ry: number) => {
      const cosY = Math.cos(ry)
      const sinY = Math.sin(ry)
      const x1 = x * cosY - z * sinY
      const z1 = z * cosY + x * sinY

      const cosX = Math.cos(rx)
      const sinX = Math.sin(rx)
      const y2 = y * cosX - z1 * sinX
      const z2 = z1 * cosX + y * sinX

      const fov = 3.4
      const scale = fov / (fov + z2 + 1.4)
      const shiftX = !showIntro
        ? width * 0.5
        : width >= 1280
          ? width * 0.69
          : width >= 1024
            ? width * 0.72
            : width * 0.5
      const spreadX = !showIntro
        ? width >= 1024
          ? width * 0.3
          : width * 0.36
        : width >= 1280
          ? width * 0.2
          : width >= 1024
            ? width * 0.17
            : width * 0.36
      const spreadY = height * 0.34

      return {
        sx: shiftX + x1 * spreadX * scale,
        sy: height * 0.52 + y2 * spreadY * scale,
        scale,
        z: z2,
      }
    }

    const render = (t: number) => {
      const time = reducedMotion ? 0 : t * 0.00028
      const targetRotY =
        Math.sin(time * 0.9) * 0.22 + (pointerRef.current.active ? pointerRef.current.x * 0.24 : 0)
      const targetRotX =
        Math.cos(time * 0.7) * 0.1 + (pointerRef.current.active ? pointerRef.current.y * 0.14 : 0)

      rotY += (targetRotY - rotY) * 0.05
      rotX += (targetRotX - rotX) * 0.05

      ctx.clearRect(0, 0, width, height)

      const activeIndex = hoveredRef.current ?? selectedRef.current

      // Project anchor coordinates first
      const anchorScreen = anchors.map((a, idx) => {
        const wobbleX = reducedMotion ? 0 : Math.sin(time * 2.1 + idx * 1.7) * 0.035
        const wobbleY = reducedMotion ? 0 : Math.cos(time * 1.8 + idx * 1.3) * 0.03
        const p = projectPoint(a.x + wobbleX, a.y + wobbleY, a.z, rotX, rotY)
        return { ...p, x3: a.x + wobbleX, y3: a.y + wobbleY, z3: a.z, idx }
      })

      // Draw faint geometric filaments + stippled particles connecting clusters
      for (const f of filamentSeeds) {
        const pa = anchorScreen[f.a]
        const pb = anchorScreen[f.b]
        const isHighlighted = activeIndex === f.a || activeIndex === f.b

        ctx.beginPath()
        ctx.moveTo(pa.sx, pa.sy)
        ctx.lineTo(pb.sx, pb.sy)
        ctx.strokeStyle = isHighlighted
          ? 'rgba(232, 163, 23, 0.36)'
          : 'rgba(235, 235, 230, 0.08)'
        ctx.lineWidth = isHighlighted ? 1.15 : 0.75
        ctx.stroke()

        for (const d of f.dots) {
          const drift = reducedMotion ? 0 : Math.sin(time * 4 + d.t * 8 + f.a) * 0.012
          const px = pa.x3 + (pb.x3 - pa.x3) * d.t + d.jitterX + drift
          const py = pa.y3 + (pb.y3 - pa.y3) * d.t + d.jitterY
          const pz = pa.z3 + (pb.z3 - pa.z3) * d.t + d.jitterZ
          const proj = projectPoint(px, py, pz, rotX, rotY)
          ctx.fillStyle = isHighlighted
            ? `rgba(232, 163, 23, ${Math.min(0.9, d.alpha * 1.6)})`
            : `rgba(235, 235, 230, ${d.alpha * 0.65})`
          ctx.fillRect(proj.sx, proj.sy, 1.35 * proj.scale, 1.35 * proj.scale)
        }
      }

      // Draw drifting starfield & cluster particles
      for (const pt of particles) {
        const isClusterActive = pt.clusterIndex >= 0 && pt.clusterIndex === activeIndex
        const driftX = reducedMotion ? 0 : Math.sin(time * 2.4 + pt.phase) * (pt.clusterIndex >= 0 ? 0.028 : 0.05)
        const driftY = reducedMotion ? 0 : Math.cos(time * 2.0 + pt.phase) * (pt.clusterIndex >= 0 ? 0.028 : 0.04)

        const p = projectPoint(pt.baseX + driftX, pt.baseY + driftY, pt.baseZ, rotX, rotY)
        const radius = pt.size * p.scale * (isClusterActive ? 1.35 : 1)

        if (isClusterActive) {
          ctx.fillStyle = `rgba(232, 163, 23, ${Math.min(1, pt.alpha * 1.25)})`
        } else if (pt.clusterIndex >= 0) {
          const group = groups[pt.clusterIndex]
          const isOpen = group?.status === 'open'
          ctx.fillStyle = isOpen
            ? `rgba(235, 235, 230, ${Math.min(0.96, pt.alpha * 1.05)})`
            : `rgba(235, 235, 230, ${pt.alpha * 0.72})`
        } else {
          ctx.fillStyle = `rgba(235, 235, 230, ${pt.alpha * 0.55})`
        }

        ctx.beginPath()
        ctx.arc(p.sx, p.sy, Math.max(0.55, radius), 0, Math.PI * 2)
        ctx.fill()
      }

      // Soft radial glow around each anchor center
      for (const a of anchorScreen) {
        const isActive = activeIndex === a.idx
        const grp = groups[a.idx]
        const color = isActive
          ? 'rgba(232, 163, 23, 0.24)'
          : grp?.status === 'open'
            ? 'rgba(47, 196, 151, 0.16)'
            : 'rgba(235, 235, 230, 0.1)'
        const grad = ctx.createRadialGradient(a.sx, a.sy, 0, a.sx, a.sy, isActive ? 92 : 64)
        grad.addColorStop(0, color)
        grad.addColorStop(1, 'transparent')
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(a.sx, a.sy, isActive ? 92 : 64, 0, Math.PI * 2)
        ctx.fill()
      }

      // Throttle React overlay updates for crisp label alignment without excessive re-renders
      if (frame % 2 === 0) {
        setProjected(
          anchorScreen.map((a) => ({
            index: a.idx,
            x: a.sx,
            y: a.sy,
            depth: a.z,
          })),
        )
      }
      frame += 1

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(render)
      }
    }

    rafId = window.requestAnimationFrame(render)

    return () => {
      window.cancelAnimationFrame(rafId)
      observer.disconnect()
    }
  }, [anchors, groups, showIntro])

  const selectedGroup = selectedIdx !== null ? groups[selectedIdx] : null

  return (
    <section
      ref={containerRef}
      aria-label="Interactive Study Groups Constellation"
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        pointerRef.current = {
          x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
          y: ((e.clientY - rect.top) / rect.height) * 2 - 1,
          active: true,
        }
      }}
      onPointerLeave={() => {
        pointerRef.current.active = false
        setHoveredIdx(null)
      }}
      className={`relative w-full overflow-hidden border-y border-obsidian-line bg-obsidian text-obsidian-ink ${heightClass}`}
    >
      {/* Persistent high-DPI 3D particle constellation */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      <div className="qtc-constellation-veil pointer-events-none absolute inset-0" aria-hidden="true" />

      {/* Left editorial copy column (hbar.systems/#ideas cadence) */}
      <div className="relative z-10 mx-auto flex h-full max-w-[1320px] flex-col justify-between px-5 py-16 sm:px-8 lg:py-24">
        {showIntro && (
          <div ref={introRef} className="max-w-[380px] lg:mt-8 xl:max-w-[420px]">
            <p className="inline-flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.16em] text-obsidian-muted">
              <span className="h-px w-7 bg-obsidian-line" aria-hidden="true" />
              Research constellation
            </p>
            <h2 className="mt-6 font-display text-4xl font-light leading-[0.98] tracking-[-0.035em] text-obsidian-ink sm:text-6xl">
              {heading}
            </h2>
            <p className="mt-5 text-[15px] leading-relaxed text-obsidian-muted sm:text-base">
              {subheading}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/study-groups"
                className="inline-flex items-center gap-2 rounded-full border border-obsidian-line bg-obsidian-ink/8 px-4 py-2 text-xs font-medium text-obsidian-ink backdrop-blur-md transition-colors hover:border-gold-bright hover:text-gold-bright"
              >
                Open Study Groups Hub
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/publications"
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-obsidian-muted transition-colors hover:text-obsidian-ink"
              >
                Browse all outputs
              </Link>
            </div>
          </div>
        )}

        {/* Accessible legend + mobile track selector */}
        <div className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[11px] text-obsidian-muted">
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#2FC497]" />
            Open for contributors
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#E8A317]" />
            Closed (Active)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#9EA2AB]" />
            Finished archive
          </span>
        </div>

        {/* Mobile/tablet quick track buttons */}
        <div className="mt-5 flex flex-wrap gap-2 lg:hidden">
          {groups.map((group, idx) => {
            const meta = STATUS_META[group.status]
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-obsidian-line bg-obsidian/80 px-3 py-1.5 font-mono text-[11px] text-obsidian-ink backdrop-blur-md sm:min-h-0"
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: meta.obsidianDot }}
                />
                {toSuperscriptCode(group.code)} {group.title}
              </button>
            )
          })}
        </div>
      </div>

      {/* Desktop interactive node buttons tracked to projected 3D cluster positions */}
      <div className="pointer-events-none absolute inset-0 z-20 hidden lg:block">
        {projected.map((node) => {
          const group = groups[node.index]
          if (!group) return null
          const meta = STATUS_META[group.status]
          const isActive = hoveredIdx === node.index || selectedIdx === node.index
          const halfW = (nodeWidthsRef.current.get(node.index) ?? 310) / 2
          const minCenterX =
            showIntro && bounds.introRight > 0
              ? bounds.introRight + halfW + 24
              : halfW + 16
          const maxCenterX =
            bounds.width > 0 ? Math.max(minCenterX, bounds.width - halfW - 16) : node.x
          const clampedX =
            bounds.width > 0 ? Math.min(Math.max(node.x, minCenterX), maxCenterX) : node.x
          return (
            <button
              key={group.id}
              type="button"
              ref={(el) => {
                if (el && el.offsetWidth > 0) {
                  nodeWidthsRef.current.set(node.index, el.offsetWidth)
                }
              }}
              onMouseEnter={() => setHoveredIdx(node.index)}
              onMouseLeave={() => setHoveredIdx(null)}
              onFocus={() => setHoveredIdx(node.index)}
              onBlur={() => setHoveredIdx(null)}
              onClick={() => setSelectedIdx(node.index)}
              style={{
                left: `${clampedX}px`,
                top: `${node.y}px`,
                transform: 'translate(-50%, -50%)',
              }}
              className={`pointer-events-auto absolute inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] whitespace-nowrap backdrop-blur-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright ${
                isActive
                  ? 'border-gold-bright bg-obsidian/90 text-obsidian-ink shadow-[0_0_24px_rgba(232,163,23,0.28)]'
                  : 'border-obsidian-line bg-obsidian/65 text-obsidian-ink/85 hover:border-gold-bright/70 hover:text-obsidian-ink'
              }`}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor: isActive ? '#E8A317' : meta.obsidianDot,
                  boxShadow: `0 0 10px ${isActive ? '#E8A317' : meta.obsidianDot}`,
                }}
              />
              <span>{group.code}</span>
              <span>{group.title}</span>
            </button>
          )
        })}
      </div>

      {/* Slide-over frosted dark-glass drawer (hbar.systems Essay Drawer style) */}
      {selectedGroup && selectedIdx !== null && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={selectedGroup.title}
          onClick={() => setSelectedIdx(null)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="qtc-drawer-in flex h-full w-full max-w-lg flex-col overflow-hidden border-l border-obsidian-line bg-[#06070a]/95 text-obsidian-ink shadow-2xl backdrop-blur-xl"
          >
            <div className="flex shrink-0 items-center justify-between gap-4 border-b border-obsidian-line px-6 py-4 sm:px-8 sm:py-5">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-obsidian-muted">
                Track {String(selectedIdx + 1).padStart(2, '0')} of{' '}
                {String(groups.length).padStart(2, '0')}
              </span>
              <button
                type="button"
                onClick={() => setSelectedIdx(null)}
                className="-mr-2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-obsidian-muted transition-colors hover:bg-white/5 hover:text-obsidian-ink"
              >
                Close <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 sm:px-8 sm:py-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-obsidian-line bg-white/5 px-2.5 py-1 font-mono text-[11px] text-obsidian-ink">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: STATUS_META[selectedGroup.status].obsidianDot }}
                />
                {STATUS_META[selectedGroup.status].label}
              </span>
              <span className="rounded-full border border-obsidian-line px-2.5 py-1 font-mono text-[11px] text-obsidian-muted">
                {SKILL_LABELS[selectedGroup.skillLevel]}
              </span>
              <span className="rounded-full border border-obsidian-line px-2.5 py-1 font-mono text-[11px] text-obsidian-muted">
                {selectedGroup.cohort}
              </span>
            </div>

            <h3 className="mt-4 font-display text-3xl font-light leading-[1.04] tracking-[-0.03em] text-obsidian-ink sm:text-4xl">
              {selectedGroup.title}
            </h3>
            <p className="mt-2.5 text-[15px] leading-relaxed text-obsidian-muted">
              {selectedGroup.tagline}
            </p>

            <div className="mt-5 space-y-4 border-t border-obsidian-line pt-5">
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-obsidian-muted">
                  Research goal
                </p>
                <p className="mt-2 text-sm leading-relaxed text-obsidian-ink/85">
                  {selectedGroup.goal}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs text-obsidian-muted">
                <div className="flex items-center gap-2 rounded-xl border border-obsidian-line bg-white/[0.03] px-3 py-2.5">
                  <Clock className="h-3.5 w-3.5 text-gold-bright" />
                  <span>{selectedGroup.timeCommitment}</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-obsidian-line bg-white/[0.03] px-3 py-2.5">
                  <Users className="h-3.5 w-3.5 text-gold-bright" />
                  <span>
                    {selectedGroup.memberCount} / {selectedGroup.maxMembers} members
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-obsidian-line bg-white/[0.03] px-3 py-2.5">
                  <BookOpen className="h-3.5 w-3.5 text-gold-bright" />
                  <span>{selectedGroup.outputCount} published outputs</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-obsidian-line bg-white/[0.03] px-3 py-2.5">
                  <Calendar className="h-3.5 w-3.5 text-gold-bright" />
                  <span>{selectedGroup.upcomingEventCount} upcoming sessions</span>
                </div>
              </div>

              {selectedGroup.leadNames.length > 0 && (
                <div>
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-obsidian-muted">
                    Track leads
                  </p>
                  <p className="mt-1.5 text-sm text-obsidian-ink">
                    {selectedGroup.leadNames.join(', ')}
                  </p>
                </div>
              )}

              {selectedGroup.featuredOutputs.length > 0 && (
                <div>
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-obsidian-muted">
                    Published outputs
                  </p>
                  <div className="mt-2.5 space-y-2">
                    {selectedGroup.featuredOutputs.map((out) => (
                      <a
                        key={out.id}
                        href={out.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-start justify-between gap-3 rounded-xl border border-obsidian-line bg-white/[0.03] p-3 text-sm transition-colors hover:border-gold-bright/60"
                      >
                        <div>
                          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-gold-bright">
                            {PUBLICATION_TYPE_LABELS[out.type]}
                          </span>
                          <p className="mt-0.5 leading-snug text-obsidian-ink">
                            {out.title}
                          </p>
                        </div>
                        <ArrowUpRight className="mt-1 h-3.5 w-3.5 shrink-0 text-obsidian-muted" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
            </div>

            <div className="flex shrink-0 flex-wrap gap-3 border-t border-obsidian-line bg-[#06070a]/95 px-6 py-4 sm:px-8 sm:py-5">
              <Link
                href={`/study-groups/${selectedGroup.slug}`}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-obsidian-ink px-5 py-3 text-sm font-medium text-obsidian transition-colors hover:bg-gold-bright"
              >
                {selectedGroup.status === 'open'
                  ? 'Open page & apply'
                  : selectedGroup.status === 'finished'
                    ? 'Open public archive'
                    : 'Open track page'}
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </aside>
        </div>
      )}
    </section>
  )
}
