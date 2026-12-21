import { expect, type Locator, type Page } from '@playwright/test'

export const HUMAN_TYPE_DELAY = Number(process.env.HUMAN_TYPE_DELAY ?? 34)
export const HUMAN_CLICK_PAUSE_MS = Number(process.env.HUMAN_CLICK_PAUSE_MS ?? 300)
export const HUMAN_AFTER_NAV_MS = Number(process.env.HUMAN_AFTER_NAV_MS ?? 850)

const cursorPos = new WeakMap<Page, { x: number; y: number }>()

export async function installCursorTracker(page: Page) {
  await page.addInitScript(() => {
    const STYLE_ID = 'qtc-cursor-tracker-style'
    const POINTER_ID = 'qtc-cursor-pointer'
    const RING_ID = 'qtc-cursor-ring'
    const CAPTION_ID = 'qtc-demo-caption'

    function mount() {
      if (!document.head || !document.body) return
      if (!document.getElementById(STYLE_ID)) {
        const style = document.createElement('style')
        style.id = STYLE_ID
        style.textContent = `
          @keyframes qtcRipple {
            0% { transform: translate(-50%, -50%) scale(0.45); opacity: 0.95; }
            100% { transform: translate(-50%, -50%) scale(2.8); opacity: 0; }
          }
          #${POINTER_ID} {
            position: fixed;
            width: 14px;
            height: 14px;
            border-radius: 9999px;
            background: #2563eb;
            border: 2.5px solid #ffffff;
            box-shadow: 0 2px 10px rgba(15, 23, 42, 0.45), 0 0 0 1.5px rgba(15, 23, 42, 0.85);
            pointer-events: none;
            z-index: 2147483647;
            transform: translate(-50%, -50%);
            left: -100px;
            top: -100px;
            transition: transform 90ms ease;
          }
          #${RING_ID} {
            position: fixed;
            width: 34px;
            height: 34px;
            border-radius: 9999px;
            border: 2px solid rgba(56, 189, 248, 0.95);
            background: rgba(37, 99, 235, 0.16);
            box-shadow: 0 0 0 2px rgba(15, 23, 42, 0.14);
            pointer-events: none;
            z-index: 2147483646;
            transform: translate(-50%, -50%);
            left: -100px;
            top: -100px;
            transition: transform 120ms ease, border-color 120ms ease;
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
            animation: qtcRipple 460ms ease-out forwards;
          }
          #${CAPTION_ID} {
            position: fixed;
            left: 22px;
            bottom: 22px;
            z-index: 2147483644;
            max-width: 470px;
            background: rgba(11, 15, 25, 0.94);
            color: #f8fafc;
            border: 1.5px solid #38bdf8;
            border-radius: 8px;
            padding: 10px 15px;
            box-shadow: 0 10px 28px rgba(2, 6, 23, 0.42);
            font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif;
            pointer-events: none;
            opacity: 0;
            transform: translateY(8px);
            transition: opacity 220ms ease, transform 220ms ease;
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

      const last = (
        window as unknown as { __qtcCursor?: { x: number; y: number } }
      ).__qtcCursor
      if (last) {
        const dot = document.getElementById(POINTER_ID)
        const ring = document.getElementById(RING_ID)
        if (dot) {
          dot.style.left = `${last.x}px`
          dot.style.top = `${last.y}px`
        }
        if (ring) {
          ring.style.left = `${last.x}px`
          ring.style.top = `${last.y}px`
        }
      }

      try {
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
    }

    const move = (x: number, y: number) => {
      ;(
        window as unknown as { __qtcCursor?: { x: number; y: number } }
      ).__qtcCursor = { x, y }
      const dot = document.getElementById(POINTER_ID)
      const ring = document.getElementById(RING_ID)
      if (dot) {
        dot.style.left = `${x}px`
        dot.style.top = `${y}px`
      }
      if (ring) {
        ring.style.left = `${x}px`
        ring.style.top = `${y}px`
      }
    }

    const ripple = (x: number, y: number) => {
      move(x, y)
      const dot = document.getElementById(POINTER_ID)
      const ring = document.getElementById(RING_ID)
      if (dot) dot.style.transform = 'translate(-50%, -50%) scale(0.75)'
      if (ring) ring.style.transform = 'translate(-50%, -50%) scale(1.45)'
      setTimeout(() => {
        if (dot) dot.style.transform = 'translate(-50%, -50%) scale(1)'
        if (ring) ring.style.transform = 'translate(-50%, -50%) scale(1)'
      }, 140)
      if (!document.body) return
      const el = document.createElement('div')
      el.className = 'qtc-click-ripple'
      el.style.left = `${x}px`
      el.style.top = `${y}px`
      document.body.appendChild(el)
      setTimeout(() => el.remove(), 500)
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

export async function smoothMoveTo(
  page: Page,
  targetX: number,
  targetY: number,
  steps = 16,
) {
  const from = cursorPos.get(page) || { x: 640, y: 360 }
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps
    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
    const x = from.x + (targetX - from.x) * ease
    const y = from.y + (targetY - from.y) * ease
    await page.mouse.move(x, y)
    await page.waitForTimeout(14)
  }
  cursorPos.set(page, { x: targetX, y: targetY })
}

export async function moveCursorToLocator(page: Page, locator: Locator) {
  const target = locator.first()
  await expect(target).toBeVisible({ timeout: 20_000 })
  await target.scrollIntoViewIfNeeded()
  await page.waitForTimeout(120)
  const box = await target.boundingBox()
  if (box) {
    await smoothMoveTo(page, box.x + box.width / 2, box.y + box.height / 2)
  }
  return target
}

export async function humanClick(
  page: Page,
  locator: Locator,
  pauseMs = HUMAN_CLICK_PAUSE_MS,
) {
  const target = await moveCursorToLocator(page, locator)
  await humanPause(page, pauseMs)
  await target.click()
}

export async function humanType(
  page: Page,
  locator: Locator,
  text: string,
  delay = HUMAN_TYPE_DELAY,
) {
  const target = await moveCursorToLocator(page, locator)
  await humanPause(page, Math.round(HUMAN_CLICK_PAUSE_MS * 0.55))
  await target.click()
  await target.fill('')
  await target.pressSequentially(String(text), { delay })
}

export async function humanSelect(
  page: Page,
  locator: Locator,
  value: string,
) {
  const target = await moveCursorToLocator(page, locator)
  await humanPause(page, Math.round(HUMAN_CLICK_PAUSE_MS * 0.55))
  await target.selectOption(value)
}

export async function humanSmoothScroll(
  page: Page,
  yOffset: number,
  pauseMs = 650,
) {
  await page.evaluate((top) => {
    window.scrollTo({ top, behavior: 'smooth' })
  }, yOffset)
  await humanPause(page, pauseMs)
}

export async function humanInspectPage(page: Page, pauseMs = HUMAN_AFTER_NAV_MS) {
  await page.waitForLoadState('domcontentloaded')
  await humanPause(page, Math.round(pauseMs * 0.55))
  await page.evaluate(() => {
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight,
    )
    if (maxScroll > 120) {
      window.scrollTo({ top: Math.min(420, maxScroll), behavior: 'smooth' })
    }
  })
  await humanPause(page, Math.round(pauseMs * 0.55))
  await page.evaluate(() => {
    if (window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  })
  await humanPause(page, 320)
}
