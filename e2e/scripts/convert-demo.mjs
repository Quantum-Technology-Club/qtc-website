import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const isMobile = process.argv.includes('--mobile')
const repoRoot = path.resolve(import.meta.dirname, '../..')
const rawDir = path.join(repoRoot, 'recordings', isMobile ? 'raw-mobile' : 'raw')
const concatFile = path.join(rawDir, 'frames.ffconcat')
const outDir = path.join(repoRoot, 'recordings')
const outFile = path.join(
  outDir,
  isMobile ? 'qtc-mobile-demo.mp4' : 'qtc-full-demo.mp4',
)
const scaleFilter = isMobile
  ? 'scale=780:1688:flags=lanczos,fps=60'
  : 'scale=1280:720:flags=lanczos,fps=60'

fs.mkdirSync(outDir, { recursive: true })

if (!fs.existsSync(rawDir)) {
  console.error(`Missing raw recordings directory: ${rawDir}`)
  process.exit(1)
}

if (fs.existsSync(concatFile)) {
  console.log(`Encoding 60fps MP4 from ${concatFile} -> ${outFile}`)
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatFile,
      '-vf',
      scaleFilter,
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '22',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      '-an',
      outFile,
    ],
    { stdio: 'inherit' },
  )
} else {
  const webms = fs
    .readdirSync(rawDir)
    .filter((f) => f.endsWith('.webm'))
    .map((f) => path.join(rawDir, f))

  if (webms.length === 0) {
    console.error(`No frames.ffconcat or .webm recordings found in ${rawDir}`)
    process.exit(1)
  }

  const input = webms.sort(
    (a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs,
  )[0]
  console.log(`Converting fallback ${input} -> ${outFile}`)
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i',
      input,
      '-vf',
      scaleFilter,
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '22',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      '-an',
      outFile,
    ],
    { stdio: 'inherit' },
  )
}

const probe = execFileSync(
  'ffprobe',
  [
    '-v',
    'error',
    '-show_entries',
    'format=duration,size:stream=width,height,codec_name,avg_frame_rate',
    '-of',
    'default=noprint_wrappers=1',
    outFile,
  ],
  { encoding: 'utf8' },
)
const sizeMb = (fs.statSync(outFile).size / (1024 * 1024)).toFixed(2)
console.log(`\nDemo video ready: ${outFile} (${sizeMb} MB)\n${probe}`)
