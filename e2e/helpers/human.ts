import { expect, type Locator, type Page } from '@playwright/test'

export const HUMAN_TYPE_DELAY = Number(process.env.HUMAN_TYPE_DELAY ?? 32)
export const HUMAN_CLICK_PAUSE_MS = Number(process.env.HUMAN_CLICK_PAUSE_MS ?? 240)
export const HUMAN_AFTER_NAV_MS = Number(process.env.HUMAN_AFTER_NAV_MS ?? 850)

const cursorPos = new WeakMap<Page, { x: number; y: number }>()

export async function installCursorTracker(page: Page) {
  await page.addInitScript(() => {
    const STYLE_ID = 'qtc-cursor-tracker-style'
    const POINTER_ID = 'qtc-cursor-pointer'
    const RING_ID = 'qtc-cursor-ring'
    const CAPTION_ID = 'qtc-demo-caption'

    type WinState = Window & {
      __qtcCursor?: { x: number; y: number; rx: number; ry: number }
      __qtcCursorRaf?: number
    }
    const w = window as WinState
    if (!w.__qtcCursor) {
      const cx = Math.round(window.innerWidth / 2)
      const cy = Math.round(window.innerHeight / 2)
      w.__qtcCursor = { x: cx, y: cy, rx: cx, ry: cy }
    }
    let clickScale = 1
    let ringClickScale = 1

    function startRafLoop() {
      if (w.__qtcCursorRaf) return
      const tick = () => {
        const st = w.__qtcCursor!
        st.rx += (st.x - st.rx) * 0.22
        st.ry += (st.y - st.ry) * 0.22

        const dot = document.getElementById(POINTER_ID)
        const ring = document.getElementById(RING_ID)
        if (dot) {
          dot.style.transform = `translate3d(${st.x.toFixed(2)}px, ${st.y.toFixed(2)}px, 0) translate(-50%, -50%) scale(${clickScale})`
        }
        if (ring) {
          ring.style.transform = `translate3d(${st.rx.toFixed(2)}px, ${st.ry.toFixed(2)}px, 0) translate(-50%, -50%) scale(${ringClickScale})`
        }
        w.__qtcCursorRaf = requestAnimationFrame(tick)
      }
      w.__qtcCursorRaf = requestAnimationFrame(tick)
    }

    function mount() {
      if (!document.head || !document.body) return
      if (!document.getElementById(STYLE_ID)) {
        const style = document.createElement('style')
        style.id = STYLE_ID
        style.textContent = `
          @keyframes qtcRipple {
            0% { transform: translate(-50%, -50%) scale(0.45); opacity: 0.92; }
            100% { transform: translate(-50%, -50%) scale(2.85); opacity: 0; }
          }
          #${POINTER_ID} {
            position: fixed;
            left: 0;
            top: 0;
            width: 14px;
            height: 14px;
            border-radius: 9999px;
            background: #2563eb;
            border: 2.5px solid #ffffff;
            box-shadow: 0 2px 10px rgba(15, 23, 42, 0.45), 0 0 0 1.5px rgba(15, 23, 42, 0.85);
            pointer-events: none;
            z-index: 2147483647;
            will-change: transform;
          }
          #${RING_ID} {
            position: fixed;
            left: 0;
            top: 0;
            width: 34px;
            height: 34px;
            border-radius: 9999px;
            border: 2px solid rgba(56, 189, 248, 0.95);
            background: rgba(37, 99, 235, 0.14);
            box-shadow: 0 0 0 2px rgba(15, 23, 42, 0.12);
            pointer-events: none;
            z-index: 2147483646;
            will-change: transform;
          }
          .qtc-click-ripple {
            position: fixed;
            width: 24px;
            height: 24px;
            border-radius: 9999px;
            border: 3px solid #38bdf8;
            background: rgba(37, 99, 235, 0.22);
            pointer-events: none;
            z-index: 2147483645;
            animation: qtcRipple 480ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
          }
          #${CAPTION_ID} {
            position: fixed;
            left: 22px;
            bottom: 22px;
            z-index: 2147483644;
            max-width: 470px;
            background: rgba(11, 15, 25, 0.92);
            color: #f8fafc;
            border: 1.5px solid #38bdf8;
            border-radius: 8px;
            padding: 10px 15px;
            box-shadow: 0 10px 28px rgba(2, 6, 23, 0.42);
            font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif;
            pointer-events: none;
            opacity: 0;
            transform: translateY(8px);
            transition: opacity 240ms ease, transform 240ms ease;
          }
          #${CAPTION_ID}.is-visible {
            opacity: 1;
            transform: translateY(0);
          }
          #${CAPTION_ID} .qtc-cap-badge {
            display: block;
            font-family: "IBM Plex Mono", "SF Mono", Menlo, monospace;
            font-size: 10.5px;
            font-weight: 700;
            letter-spacing: 0.12em;
            text-transform: uppercase;
            color: #38bdf8;
            margin-bottom: 3px;
          }
          #${CAPTION_ID} .qtc-cap-title {
            display: block;
            font-size: 13.5px;
            font-weight: 600;
            line-height: 1.3;
            color: #f8fafc;
          }
          @media (max-width: 520px) {
            #${CAPTION_ID} {
              left: 12px;
              right: 12px;
              bottom: 14px;
              max-width: none;
              padding: 8px 12px;
            }
            #${CAPTION_ID} .qtc-cap-badge {
              font-size: 9.5px;
              margin-bottom: 2px;
            }
            #${CAPTION_ID} .qtc-cap-title {
              font-size: 12px;
            }
          }
        `
        document.head.appendChild(style)
      }

      if (!document.getElementById(RING_ID)) {
        const ring = document.createElement('div')
        ring.id = RING_ID
        document.body.appendChild(ring)
      }
      if (!document.getElementById(POINTER_ID)) {
        const dot = document.createElement('div')
        dot.id = POINTER_ID
        document.body.appendChild(dot)
      }
      if (!document.getElementById(CAPTION_ID)) {
        const cap = document.createElement('div')
        cap.id = CAPTION_ID
        cap.innerHTML =
          '<span class="qtc-cap-badge"></span><span class="qtc-cap-title"></span>'
        document.body.appendChild(cap)
      }

      try {
        const savedPos = sessionStorage.getItem('__qtc_demo_cursor')
        if (savedPos) {
          const parsed = JSON.parse(savedPos)
          if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
            w.__qtcCursor = {
              x: parsed.x,
              y: parsed.y,
              rx: parsed.x,
              ry: parsed.y,
            }
          }
        }
        const savedCaption = sessionStorage.getItem('__qtc_demo_caption')
        if (savedCaption) {
          const { badge, title } = JSON.parse(savedCaption)
          const cap = document.getElementById(CAPTION_ID)
          if (cap && title) {
            const b = cap.querySelector('.qtc-cap-badge')
            const t = cap.querySelector('.qtc-cap-title')
            if (b) b.textContent = badge || ''
            if (t) t.textContent = title
            cap.classList.add('is-visible')
          }
        }
      } catch {
        // ignore
      }

      startRafLoop()
    }

    const move = (x: number, y: number) => {
      w.__qtcCursor!.x = x
      w.__qtcCursor!.y = y
      try {
        sessionStorage.setItem('__qtc_demo_cursor', JSON.stringify({ x, y }))
      } catch {
        // ignore
      }
    }

    const ripple = (x: number, y: number) => {
      move(x, y)
      clickScale = 0.74
      ringClickScale = 1.48
      setTimeout(() => {
        clickScale = 1
        ringClickScale = 1
      }, 150)
      if (!document.body) return
      const el = document.createElement('div')
      el.className = 'qtc-click-ripple'
      el.style.left = `${x}px`
      el.style.top = `${y}px`
      document.body.appendChild(el)
      setTimeout(() => el.remove(), 520)
    }

    window.addEventListener('mousemove', (e) => move(e.clientX, e.clientY), {
      passive: true,
    })
    window.addEventListener('mousedown', (e) => ripple(e.clientX, e.clientY), {
      passive: true,
    })
    window.addEventListener('DOMContentLoaded', mount)
    if (document.readyState !== 'loading') mount()

    const obs = new MutationObserver(() => {
      if (document.body && !document.getElementById(POINTER_ID)) mount()
    })
    window.addEventListener('DOMContentLoaded', () => {
      if (document.body) obs.observe(document.body, { childList: true })
    })
  })
}

export async function setDemoCaption(page: Page, badge: string, title: string) {
  await page.evaluate(
    ({ b, t }) => {
      try {
        sessionStorage.setItem(
          '__qtc_demo_caption',
          JSON.stringify({ badge: b, title: t }),
        )
      } catch {
        // ignore
      }
      const cap = document.getElementById('qtc-demo-caption')
      if (!cap) return
      const badgeEl = cap.querySelector('.qtc-cap-badge')
      const titleEl = cap.querySelector('.qtc-cap-title')
      if (badgeEl) badgeEl.textContent = b
      if (titleEl) titleEl.textContent = t
      cap.classList.add('is-visible')
    },
    { b: badge, t: title },
  )
}

export async function humanPause(page: Page, ms: number) {
  if (ms > 0) await page.waitForTimeout(ms)
}

export async function humanSlowScrollTo(
  page: Page,
  targetY: number,
  durationMs = 1800,
) {
  await page.evaluate(
    ({ target, duration }) =>
      new Promise<void>((resolve) => {
        const maxScroll = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight,
        )
        const clamped = Math.max(0, Math.min(maxScroll, target))
        const startY = window.scrollY
        const delta = clamped - startY
        if (Math.abs(delta) < 2 || duration <= 0) {
          window.scrollTo({ top: clamped, behavior: 'instant' as ScrollBehavior })
          resolve()
          return
        }
        const t0 = performance.now()
        const ease = (t: number) =>
          t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
        const step = (now: number) => {
          const p = Math.min(1, (now - t0) / duration)
          window.scrollTo({
            top: startY + delta * ease(p),
            behavior: 'instant' as ScrollBehavior,
          })
          if (p < 1) {
            requestAnimationFrame(step)
          } else {
            resolve()
          }
        }
        requestAnimationFrame(step)
      }),
    { target: targetY, duration: durationMs },
  )
}

export async function humanCruisePage(
  page: Page,
  options: {
    maxY?: number
    speedPxPerSec?: number
    pauseAtBottomMs?: number
    returnToTop?: boolean
  } = {},
) {
  const {
    maxY = 760,
    speedPxPerSec = 220,
    pauseAtBottomMs = 600,
    returnToTop = true,
  } = options
  const dims = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
    scrollY: window.scrollY,
  }))
  const dest = Math.min(
    Math.max(0, dims.scrollHeight - dims.innerHeight),
    maxY,
  )
  const distDown = Math.abs(dest - dims.scrollY)
  if (distDown > 40) {
    const downMs = Math.max(1200, Math.min(4000, Math.round((distDown / speedPxPerSec) * 1000)))
    await humanSlowScrollTo(page, dest, downMs)
    await humanPause(page, pauseAtBottomMs)
  }
  if (returnToTop && dest > 40) {
    const upMs = Math.max(1000, Math.min(2800, Math.round((dest / (speedPxPerSec * 1.45)) * 1000)))
    await humanSlowScrollTo(page, 0, upMs)
    await humanPause(page, 320)
  }
}

export async function humanScrollToLocator(
  page: Page,
  locator: Locator,
  durationMs = 950,
) {
  const target = locator.first()
  await expect(target).toBeVisible({ timeout: 20_000 })

  // Smoothly scroll any scrollable ancestor container (e.g., tall mobile modal inside fixed backdrop) FIRST
  const scrolledInner = await target.evaluate(
    (el) =>
      new Promise<boolean>((resolve) => {
        let cur: HTMLElement | null = el.parentElement
        while (cur && cur !== document.body && cur !== document.documentElement) {
          const st = getComputedStyle(cur)
          const overflowY = st.overflowY
          const canScroll =
            (overflowY === 'auto' || overflowY === 'scroll') &&
            cur.scrollHeight > cur.clientHeight + 8
          if (canScroll) {
            const cRect = cur.getBoundingClientRect()
            const eRect = el.getBoundingClientRect()
            if (eRect.top >= cRect.top + 24 && eRect.bottom <= cRect.bottom - 24) {
              resolve(true)
              return
            }
            const targetTop = Math.max(
              0,
              Math.min(
                cur.scrollHeight - cur.clientHeight,
                cur.scrollTop + (eRect.top - cRect.top) - (cur.clientHeight - eRect.height) / 2,
              ),
            )
            const startTop = cur.scrollTop
            const delta = targetTop - startTop
            if (Math.abs(delta) < 4) {
              resolve(true)
              return
            }
            const t0 = performance.now()
            const duration = 560
            const ease = (t: number) =>
              t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
            const step = (now: number) => {
              const p = Math.min(1, (now - t0) / duration)
              cur!.scrollTop = startTop + delta * ease(p)
              if (p < 1) requestAnimationFrame(step)
              else resolve(true)
            }
            requestAnimationFrame(step)
            return
          }
          cur = cur.parentElement
        }
        resolve(false)
      }),
  )
  if (scrolledInner) {
    await humanPause(page, 140)
    return target
  }

  const info = await target.evaluate((el) => {
    const rect = el.getBoundingClientRect()
    let hasStickyAncestor = false
    let cur: HTMLElement | null = el as HTMLElement
    while (cur && cur !== document.body) {
      const pos = getComputedStyle(cur).position
      if (pos === 'fixed') {
        return {
          top: rect.top,
          bottom: rect.bottom,
          height: rect.height,
          scrollY: window.scrollY,
          innerHeight: window.innerHeight,
          scrollHeight: document.documentElement.scrollHeight,
          isFixed: true,
          hasStickyAncestor: false,
        }
      }
      if (pos === 'sticky') hasStickyAncestor = true
      cur = cur.parentElement
    }
    return {
      top: rect.top,
      bottom: rect.bottom,
      height: rect.height,
      scrollY: window.scrollY,
      innerHeight: window.innerHeight,
      scrollHeight: document.documentElement.scrollHeight,
      isFixed: false,
      hasStickyAncestor,
    }
  })

  if (info.isFixed) return target

  const safeTop = 105
  const safeBottom = info.innerHeight - 125
  if (info.top >= safeTop && info.bottom <= safeBottom) {
    return target
  }

  const desiredCenter =
    info.scrollY + info.top - (info.innerHeight - Math.min(info.height, 260)) / 2
  const maxScroll = Math.max(0, info.scrollHeight - info.innerHeight)
  const dest = Math.max(0, Math.min(maxScroll, desiredCenter))
  const dist = Math.abs(dest - info.scrollY)
  if (dist > 6) {
    const scaledMs = Math.max(
      600,
      Math.min(2000, Math.round(durationMs * (0.65 + dist / 900))),
    )
    await humanSlowScrollTo(page, dest, scaledMs)
    await humanPause(page, 140)
  }

  // If element sits inside a sticky sidebar and is still clipped past the bottom/top edge,
  // smoothly scroll further until it enters the viewport (e.g., as sticky releases).
  if (info.hasStickyAncestor) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const check = await target.evaluate((el) => {
        const rect = el.getBoundingClientRect()
        return {
          top: rect.top,
          bottom: rect.bottom,
          scrollY: window.scrollY,
          innerHeight: window.innerHeight,
          scrollHeight: document.documentElement.scrollHeight,
        }
      })
      if (check.top >= 88 && check.bottom <= check.innerHeight - 28) break
      const maxS = Math.max(0, check.scrollHeight - check.innerHeight)
      const nudge =
        check.bottom > check.innerHeight - 28
          ? Math.min(maxS, check.scrollY + (check.bottom - check.innerHeight + 220))
          : Math.max(0, check.scrollY - (88 - check.top + 120))
      if (Math.abs(nudge - check.scrollY) < 8) break
      await humanSlowScrollTo(page, nudge, 850)
      await humanPause(page, 120)
    }
  }
  return target
}

export async function smoothMoveTo(
  page: Page,
  targetX: number,
  targetY: number,
  durationMs?: number,
) {
  const vp = page.viewportSize()
  const from =
    cursorPos.get(page) || {
      x: Math.round((vp?.width ?? 1280) / 2),
      y: Math.round((vp?.height ?? 720) / 2),
    }
  const dx = targetX - from.x
  const dy = targetY - from.y
  const dist = Math.hypot(dx, dy)
  if (dist < 2) {
    await page.mouse.move(targetX, targetY)
    cursorPos.set(page, { x: targetX, y: targetY })
    return
  }

  const totalMs =
    durationMs ?? Math.max(280, Math.min(820, Math.round(220 + dist * 0.65)))
  const steps = Math.max(24, Math.min(72, Math.round(dist / 11)))
  const stepDelay = totalMs / steps

  // Subtle organic quadratic Bezier arc perpendicular to the segment
  const nx = -dy / dist
  const ny = dx / dist
  const arcMag = Math.min(36, dist * 0.08) * (dx >= 0 ? 1 : -1)
  const cx = (from.x + targetX) / 2 + nx * arcMag
  const cy = (from.y + targetY) / 2 + ny * arcMag

  const ease = (t: number) =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

  for (let i = 1; i <= steps; i += 1) {
    const p = ease(i / steps)
    const inv = 1 - p
    const x = inv * inv * from.x + 2 * inv * p * cx + p * p * targetX
    const y = inv * inv * from.y + 2 * inv * p * cy + p * p * targetY
    await page.mouse.move(x, y)
    await page.waitForTimeout(Math.max(8, Math.round(stepDelay)))
  }

  cursorPos.set(page, { x: targetX, y: targetY })
}

export async function moveCursorToLocator(page: Page, locator: Locator) {
  const target = await humanScrollToLocator(page, locator)
  const box = await target.boundingBox()
  if (box) {
    await smoothMoveTo(page, box.x + box.width / 2, box.y + box.height / 2)
  }
  return { target, box }
}

/**
 * Clicks strictly via page.mouse at the element's live center so Playwright
 * never performs an instant hidden auto-scroll jump.
 */
export async function humanClick(
  page: Page,
  locator: Locator,
  pauseMs = HUMAN_CLICK_PAUSE_MS,
) {
  const { target, box } = await moveCursorToLocator(page, locator)
  await humanPause(page, pauseMs)
  if (box) {
    const freshBox = (await target.boundingBox()) || box
    const vh = page.viewportSize()?.height ?? 720
    const x = freshBox.x + freshBox.width / 2
    const y = freshBox.y + freshBox.height / 2
    if (y >= 0 && y <= vh) {
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.waitForTimeout(75)
      await page.mouse.up()
    } else {
      await target.click()
    }
  } else {
    await target.click()
  }
}

export async function humanType(
  page: Page,
  locator: Locator,
  text: string,
  delay = HUMAN_TYPE_DELAY,
) {
  await humanClick(page, locator, Math.round(HUMAN_CLICK_PAUSE_MS * 0.55))
  const selectAll = process.platform === 'darwin' ? 'Meta+a' : 'Control+a'
  await page.keyboard.press(selectAll)
  await page.keyboard.press('Backspace')
  if (text.length > 0) {
    await page.keyboard.type(String(text), { delay })
  }
}

export async function humanSelect(
  page: Page,
  locator: Locator,
  value: string,
) {
  const { target } = await moveCursorToLocator(page, locator)
  await humanPause(page, Math.round(HUMAN_CLICK_PAUSE_MS * 0.55))
  await target.selectOption(value)
}

export async function humanWaitForRoute(page: Page, pathname: string) {
  await page.waitForURL((u) => u.pathname === pathname, { timeout: 20_000 })
  await page.waitForLoadState('load')
  await humanPause(page, 420)
}
