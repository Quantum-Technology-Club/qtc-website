import fs from 'node:fs'
import path from 'node:path'
import type { CDPSession, Page } from '@playwright/test'

interface CapturedFrame {
  name: string
  ts: number
}

export interface ScreencastOptions {
  rawDir?: string
  maxWidth?: number
  maxHeight?: number
  quality?: number
}

export class CdpScreencastRecorder {
  private cdp: CDPSession | null = null
  private readonly rawDir: string
  private readonly framesDir: string
  private readonly concatPath: string
  private readonly maxWidth: number
  private readonly maxHeight: number
  private readonly quality: number
  private frames: CapturedFrame[] = []
  private pendingWrites: Promise<void>[] = []
  private index = 0
  private running = false
  private readonly onFrame: (event: {
    data: string
    metadata: { timestamp?: number }
    sessionId: number
  }) => void

  constructor(private readonly page: Page, options: ScreencastOptions = {}) {
    this.rawDir = options.rawDir ?? path.resolve(process.cwd(), 'recordings', 'raw')
    this.framesDir = path.join(this.rawDir, 'frames')
    this.concatPath = path.join(this.rawDir, 'frames.ffconcat')
    this.maxWidth = options.maxWidth ?? 1280
    this.maxHeight = options.maxHeight ?? 720
    this.quality = options.quality ?? 92

    this.onFrame = (event) => {
      if (!this.running) {
        void this.cdp
          ?.send('Page.screencastFrameAck', { sessionId: event.sessionId })
          .catch(() => {})
        return
      }

      // Immediately ack so Chromium keeps emitting at full ~60fps
      void this.cdp
        ?.send('Page.screencastFrameAck', { sessionId: event.sessionId })
        .catch(() => {})

      this.index += 1
      const name = `frame-${String(this.index).padStart(6, '0')}.jpg`
      const ts =
        typeof event.metadata?.timestamp === 'number'
          ? event.metadata.timestamp
          : Date.now() / 1000
      this.frames.push({ name, ts })

      const target = path.join(this.framesDir, name)
      const buf = Buffer.from(event.data, 'base64')
      const writePromise = fs.promises
        .writeFile(target, buf)
        .catch((err) => {
          console.error(`Failed writing screencast frame ${name}:`, err)
        })
      this.pendingWrites.push(writePromise)
    }
  }

  async start() {
    fs.rmSync(this.framesDir, { recursive: true, force: true })
    fs.mkdirSync(this.framesDir, { recursive: true })
    this.frames = []
    this.pendingWrites = []
    this.index = 0
    this.running = true

    this.cdp = await this.page.context().newCDPSession(this.page)
    this.cdp.on('Page.screencastFrame', this.onFrame)

    await this.cdp.send('Page.startScreencast', {
      format: 'jpeg',
      quality: this.quality,
      maxWidth: this.maxWidth,
      maxHeight: this.maxHeight,
      everyNthFrame: 1,
    })
  }

  async stop(): Promise<{
    concatPath: string
    frameCount: number
    durationSec: number
    avgFps: number
  }> {
    this.running = false
    if (this.cdp) {
      await this.cdp.send('Page.stopScreencast').catch(() => {})
      this.cdp.off('Page.screencastFrame', this.onFrame)
    }

    await Promise.all(this.pendingWrites)

    if (this.frames.length === 0) {
      throw new Error('CdpScreencastRecorder captured 0 frames')
    }

    const lines: string[] = ['ffconcat version 1.0']
    let totalDuration = 0

    for (let i = 0; i < this.frames.length; i += 1) {
      const curr = this.frames[i]
      const next = this.frames[i + 1]
      const rawDelta = next ? next.ts - curr.ts : 0.6
      const duration = Math.max(0.008, Math.min(4.0, rawDelta))
      totalDuration += duration
      lines.push(`file 'frames/${curr.name}'`)
      lines.push(`duration ${duration.toFixed(6)}`)
    }

    // Repeat last frame per ffmpeg concat demuxer spec so the final duration is honored
    const last = this.frames[this.frames.length - 1]
    lines.push(`file 'frames/${last.name}'`)

    fs.mkdirSync(this.rawDir, { recursive: true })
    fs.writeFileSync(this.concatPath, `${lines.join('\n')}\n`, 'utf8')

    const avgFps = totalDuration > 0 ? this.frames.length / totalDuration : 0
    console.log(
      `[screencast] Captured ${this.frames.length} frames over ${totalDuration.toFixed(2)}s (avg ${avgFps.toFixed(1)} effective fps)`,
    )

    if (this.cdp) {
      await this.cdp.detach().catch(() => {})
      this.cdp = null
    }

    return {
      concatPath: this.concatPath,
      frameCount: this.frames.length,
      durationSec: totalDuration,
      avgFps,
    }
  }
}
