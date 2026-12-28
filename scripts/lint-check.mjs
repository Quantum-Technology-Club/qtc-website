import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const CODE_DIRS = ['app', 'components', 'lib', 'db']
const EXTRA_FILES = ['proxy.ts', 'next.config.mjs']
const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs'])

const errors = []

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.next') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, out)
    else if (CODE_EXTS.has(path.extname(entry.name))) out.push(full)
  }
  return out
}

const files = [
  ...CODE_DIRS.flatMap((d) => walk(path.join(ROOT, d))),
  ...EXTRA_FILES.map((f) => path.join(ROOT, f)).filter((f) => fs.existsSync(f)),
]

const CONFLICT_RE = /^(<{7}|={7}|>{7})(\s|$)/m
const DEBUGGER_RE = /\bdebugger\b\s*;?/
const RAW_API_FETCH_RE = /\bfetch\(\s*(['"`])\/api\//
const STORAGE_TOKEN_RE = /(localStorage|sessionStorage)\.[gs]etItem\(\s*['"`][^'"`]*(session_token|frontend_gate)[^'"`]*['"`]/i

for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/')
  const content = fs.readFileSync(file, 'utf8')

  if (CONFLICT_RE.test(content)) {
    errors.push(`${rel}: unresolved Git merge conflict marker found`)
  }
  if (DEBUGGER_RE.test(content)) {
    errors.push(`${rel}: debugger statement is not allowed`)
  }
  if (STORAGE_TOKEN_RE.test(content)) {
    errors.push(`${rel}: auth/gate tokens must never be stored in web storage`)
  }

  const isClientFile = /^\s*['"]use client['"]/.test(content)
  if (isClientFile && rel !== 'lib/client-api.ts' && RAW_API_FETCH_RE.test(content)) {
    errors.push(`${rel}: client components must use frontendFetch() instead of raw fetch('/api/...')`)
  }
}

const dataDir = path.join(ROOT, 'data')
if (fs.existsSync(dataDir)) {
  for (const name of fs.readdirSync(dataDir)) {
    if (!name.endsWith('.json')) continue
    const full = path.join(dataDir, name)
    try {
      JSON.parse(fs.readFileSync(full, 'utf8'))
    } catch (err) {
      errors.push(`data/${name}: invalid JSON (${err.message})`)
    }
  }
}

if (errors.length > 0) {
  console.error('Lint check failed:\n' + errors.map((e) => `  - ${e}`).join('\n'))
  process.exit(1)
}

console.log(`Lint check passed (${files.length} source files + data/*.json verified).`)
