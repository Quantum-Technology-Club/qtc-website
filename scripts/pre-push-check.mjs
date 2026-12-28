import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'

export const ZERO_SHA = '0'.repeat(40)
const EMPTY_TREE_SHA = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'
const CLA_BRANCH_REF = 'refs/heads/cla-signatures'

const FORBIDDEN_PATH_RE = /(^|\/)(\.env(\..+)?|.*\.pem|.*\.key|.*\.p12|.*\.pfx)$/
const ALLOWED_ENV_EXAMPLE_RE = /(^|\/)\.env\.example$/

const PRIVATE_KEY_RE = new RegExp(
  '-----BEGIN' + ' (RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----'
)
const DISCORD_WEBHOOK_RE =
  /https:\/\/(ptb\.|canary\.)?discord(app)?\.com\/api\/webhooks\/[0-9]+\/[A-Za-z0-9._-]{20,}/
const GOOGLE_OAUTH_SECRET_RE = /\bGOCSPX-[A-Za-z0-9_-]{20,}\b/
const GITHUB_PAT_RE = /\b(ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b/

/**
 * @typedef {{ localRef: string, localSha: string, remoteRef: string, remoteSha: string }} RefUpdate
 */

/**
 * Parse lines passed by Git to the pre-push hook on stdin.
 * @param {string} raw
 * @returns {RefUpdate[]}
 */
export function parsePrePushStdin(raw) {
  /** @type {RefUpdate[]} */
  const updates = []
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const parts = trimmed.split(/\s+/)
    if (parts.length < 4) continue
    updates.push({
      localRef: parts[0],
      localSha: parts[1],
      remoteRef: parts[2],
      remoteSha: parts[3],
    })
  }
  return updates
}

/**
 * Validate target refs against repository push rules.
 * @param {RefUpdate[]} updates
 * @returns {{ ok: boolean, error?: string, codeUpdates: RefUpdate[], claUpdates: RefUpdate[] }}
 */
export function validatePushedRefs(updates) {
  /** @type {RefUpdate[]} */
  const codeUpdates = []
  /** @type {RefUpdate[]} */
  const claUpdates = []

  for (const update of updates) {
    if (update.remoteRef === 'refs/heads/main') {
      return {
        ok: false,
        error:
          "Direct pushes to 'main' are forbidden. Push a feature branch and open a Pull Request.",
        codeUpdates: [],
        claUpdates: [],
      }
    }
    if (update.localSha === ZERO_SHA) {
      continue
    }
    if (update.remoteRef === CLA_BRANCH_REF) {
      claUpdates.push(update)
    } else {
      codeUpdates.push(update)
    }
  }

  return { ok: true, codeUpdates, claUpdates }
}

/**
 * Return any forbidden secret/env paths from a list of repository paths.
 * @param {string[]} paths
 * @returns {string[]}
 */
export function findForbiddenPaths(paths) {
  return paths.filter((p) => {
    const normalized = p.replace(/\\/g, '/')
    if (ALLOWED_ENV_EXAMPLE_RE.test(normalized)) return false
    return FORBIDDEN_PATH_RE.test(normalized)
  })
}

/**
 * Scan unified diff added lines for leaked private keys or credentials.
 * @param {string} diffText
 * @returns {string[]}
 */
export function findSecretLeaksInDiff(diffText) {
  /** @type {string[]} */
  const findings = []
  for (const line of diffText.split(/\r?\n/)) {
    if (!line.startsWith('+') || line.startsWith('+++')) continue
    if (PRIVATE_KEY_RE.test(line)) {
      findings.push('Private key material detected in outgoing diff.')
    }
    if (DISCORD_WEBHOOK_RE.test(line)) {
      findings.push(
        'Hardcoded Discord webhook URL detected in outgoing diff. Use DISCORD_WEBHOOK_URL env var.'
      )
    }
    if (GOOGLE_OAUTH_SECRET_RE.test(line)) {
      findings.push('Hardcoded Google OAuth client secret detected in outgoing diff.')
    }
    if (GITHUB_PAT_RE.test(line)) {
      findings.push('Hardcoded GitHub personal access token detected in outgoing diff.')
    }
  }
  return Array.from(new Set(findings))
}

/**
 * @param {string[]} args
 * @returns {string}
 */
function runGit(args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 })
}

/**
 * @param {string} ref
 * @returns {boolean}
 */
function gitRefExists(ref) {
  const res = spawnSync('git', ['rev-parse', '--verify', '--quiet', ref], {
    stdio: 'ignore',
  })
  return res.status === 0
}

/**
 * @param {string} scriptName
 */
function runNpmScript(scriptName) {
  console.log(`[pre-push] Running npm run ${scriptName}...`)
  const isWin = process.platform === 'win32'
  const res = spawnSync(isWin ? 'npm.cmd' : 'npm', ['run', scriptName], {
    stdio: 'inherit',
    shell: isWin,
  })
  if (res.status !== 0) {
    console.error(`[pre-push] FAILED: npm run ${scriptName} exited with code ${res.status ?? 1}.`)
    process.exit(res.status ?? 1)
  }
}

/**
 * @param {string} sha
 * @returns {string[]}
 */
function listTreeFiles(sha) {
  return runGit(['ls-tree', '-r', '--name-only', sha])
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
}

/**
 * @param {string} baseSha
 * @param {string} headSha
 */
function scanDiffRange(baseSha, headSha) {
  const diff = runGit([
    'diff',
    '-U0',
    `${baseSha}..${headSha}`,
    '--',
    '.',
    ':!package-lock.json',
    ':!pnpm-lock.yaml',
    ':!tests/unit/',
    ':!scripts/pre-push-check.mjs',
    ':!.github/workflows/ci.yml',
  ])
  const leaks = findSecretLeaksInDiff(diff)
  if (leaks.length > 0) {
    console.error('[pre-push] ERROR: Secret scan blocked this push:')
    for (const item of leaks) console.error(`  - ${item}`)
    process.exit(1)
  }
}

function main() {
  const args = process.argv.slice(2)
  const isStandalone = args.includes('--standalone') || args.length === 0

  /** @type {RefUpdate[]} */
  let updates = []

  if (isStandalone) {
    let currentRef = 'HEAD'
    try {
      currentRef = runGit(['symbolic-ref', '-q', 'HEAD']).trim()
    } catch {
      currentRef = 'HEAD'
    }
    const headSha = runGit(['rev-parse', 'HEAD']).trim()
    const baseSha = gitRefExists('origin/main')
      ? runGit(['merge-base', headSha, 'origin/main']).trim()
      : ZERO_SHA
    updates = [
      {
        localRef: currentRef,
        localSha: headSha,
        remoteRef: currentRef,
        remoteSha: baseSha,
      },
    ]
  } else {
    const raw = fs.readFileSync(0, 'utf8')
    updates = parsePrePushStdin(raw)
    if (updates.length === 0) {
      process.exit(0)
    }
  }

  const validation = validatePushedRefs(updates)
  if (!validation.ok) {
    console.error(`[pre-push] ERROR: ${validation.error}`)
    process.exit(1)
  }

  for (const claUpdate of validation.claUpdates) {
    const files = listTreeFiles(claUpdate.localSha)
    const invalid = files.filter((f) => !f.replace(/\\/g, '/').startsWith('signatures/'))
    if (invalid.length > 0) {
      console.error(
        `[pre-push] ERROR: '${CLA_BRANCH_REF}' may only contain files under signatures/. Found:\n` +
          invalid.map((f) => `  - ${f}`).join('\n')
      )
      process.exit(1)
    }
    console.log('[pre-push] Verified orphan CLA signatures branch payload (signatures/ only).')
  }

  if (validation.codeUpdates.length === 0) {
    console.log('[pre-push] Pre-push verification passed.')
    process.exit(0)
  }

  console.log('[pre-push] Scanning outgoing commits for forbidden files and leaked secrets...')
  for (const update of validation.codeUpdates) {
    const files = listTreeFiles(update.localSha)
    const forbidden = findForbiddenPaths(files)
    if (forbidden.length > 0) {
      console.error(
        '[pre-push] ERROR: Forbidden secret or .env file(s) detected in outgoing tree:\n' +
          forbidden.map((f) => `  - ${f}`).join('\n')
      )
      process.exit(1)
    }

    let baseSha = EMPTY_TREE_SHA
    if (update.remoteSha !== ZERO_SHA && gitRefExists(update.remoteSha)) {
      baseSha = update.remoteSha
    } else if (gitRefExists('origin/main')) {
      baseSha = runGit(['merge-base', update.localSha, 'origin/main']).trim()
    }
    scanDiffRange(baseSha, update.localSha)
  }
  console.log('[pre-push] Secret and .env hygiene check passed.')

  runNpmScript('lint')
  runNpmScript('test:unit')

  if (process.env.QTC_SKIP_BUILD_ON_PUSH === '1') {
    console.log('[pre-push] Skipping npm run build (QTC_SKIP_BUILD_ON_PUSH=1).')
  } else {
    runNpmScript('build')
  }

  console.log('[pre-push] All pre-push checks passed.')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
}
