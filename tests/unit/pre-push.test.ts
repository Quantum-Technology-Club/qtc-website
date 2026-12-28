import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ZERO_SHA,
  parsePrePushStdin,
  validatePushedRefs,
  findForbiddenPaths,
  findSecretLeaksInDiff,
} from '../../scripts/pre-push-check.mjs'

const SHA_A = '1'.repeat(40)
const SHA_B = '2'.repeat(40)

test('parsePrePushStdin parses multi-line ref updates cleanly', () => {
  const raw = [
    `refs/heads/redesign ${SHA_A} refs/heads/redesign ${SHA_B}`,
    '',
    `refs/heads/cla-signatures ${SHA_A} refs/heads/cla-signatures ${ZERO_SHA}`,
  ].join('\n')

  const parsed = parsePrePushStdin(raw)
  assert.equal(parsed.length, 2)
  assert.deepEqual(parsed[0], {
    localRef: 'refs/heads/redesign',
    localSha: SHA_A,
    remoteRef: 'refs/heads/redesign',
    remoteSha: SHA_B,
  })
  assert.equal(parsed[1].remoteRef, 'refs/heads/cla-signatures')
})

test('validatePushedRefs blocks direct pushes and deletions targeting main', () => {
  const pushMain = validatePushedRefs([
    {
      localRef: 'refs/heads/redesign',
      localSha: SHA_A,
      remoteRef: 'refs/heads/main',
      remoteSha: SHA_B,
    },
  ])
  assert.equal(pushMain.ok, false)
  assert.match(pushMain.error ?? '', /Direct pushes to 'main' are forbidden/)

  const deleteMain = validatePushedRefs([
    {
      localRef: '(delete)',
      localSha: ZERO_SHA,
      remoteRef: 'refs/heads/main',
      remoteSha: SHA_B,
    },
  ])
  assert.equal(deleteMain.ok, false)
})

test('validatePushedRefs separates feature branch pushes, cla-signatures, and branch deletes', () => {
  const res = validatePushedRefs([
    {
      localRef: 'refs/heads/redesign',
      localSha: SHA_A,
      remoteRef: 'refs/heads/redesign',
      remoteSha: SHA_B,
    },
    {
      localRef: 'refs/heads/cla-signatures',
      localSha: SHA_A,
      remoteRef: 'refs/heads/cla-signatures',
      remoteSha: ZERO_SHA,
    },
    {
      localRef: '(delete)',
      localSha: ZERO_SHA,
      remoteRef: 'refs/heads/old-branch',
      remoteSha: SHA_B,
    },
  ])

  assert.equal(res.ok, true)
  assert.equal(res.codeUpdates.length, 1)
  assert.equal(res.claUpdates.length, 1)
})

test('findForbiddenPaths blocks .env and private key files while allowing .env.example', () => {
  const paths = [
    '.env',
    '.env.local',
    '.env.production',
    '.env.example',
    'nested/.env.example',
    'certs/server.key',
    'tls/cert.pem',
    'app/page.tsx',
  ]
  const blocked = findForbiddenPaths(paths)
  assert.deepEqual(blocked, [
    '.env',
    '.env.local',
    '.env.production',
    'certs/server.key',
    'tls/cert.pem',
  ])
})

test('findSecretLeaksInDiff catches private keys, webhooks, Google secrets, and GitHub PATs', () => {
  const badDiff = [
    '+++ b/app/config.ts',
    `+const k = "-----BEGIN` + ` RSA PRIVATE KEY-----"`,
    '+const hook = "https://discord.com/api/webhooks/1234567890/abcdefghijklmnopqrstuvwxyz123456"',
    '+const g = "GOCSPX-1234567890abcdefghij1234"',
    '+const gh = "ghp_1234567890abcdefghijklmnopqrstuvwxyz"',
  ].join('\n')

  const findings = findSecretLeaksInDiff(badDiff)
  assert.equal(findings.length, 4)

  const cleanDiff = [
    '+++ b/app/config.ts',
    '+export const webhookUrl = process.env.DISCORD_WEBHOOK_URL',
    '-const old = "GOCSPX-1234567890abcdefghij1234"',
  ].join('\n')
  assert.deepEqual(findSecretLeaksInDiff(cleanDiff), [])
})
