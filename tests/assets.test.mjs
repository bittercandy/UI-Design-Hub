import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  AssetError, doctor, gcCache, loadManifest, objectCachePath,
  planAssets, publishAsset, pullAssets, resolveCacheDir, validateManifest
} from '../scripts/assets.mjs'

const sha256 = buf => createHash('sha256').update(buf).digest('hex')

/**
 * Create a local mock rclone executable backed by a temp directory.
 * Supports: version, listremotes, lsd, lsjson, copyto (including --immutable & fault flags).
 */
function createMockRclone(baseDir) {
  const remoteRoot = join(baseDir, 'mock-remote')
  const logFile = join(baseDir, 'rclone.log')
  const binPath = join(baseDir, 'mock-rclone.mjs')
  mkdirSync(join(remoteRoot, 'UIDesignAssets'), { recursive: true })

  const script = `#!/usr/bin/env node
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const REMOTE_ROOT = ${JSON.stringify(remoteRoot)}
const LOG_FILE = ${JSON.stringify(logFile)}
const args = process.argv.slice(2)
appendFileSync(LOG_FILE, JSON.stringify(args) + '\\n')

const cmd = args[0]
const resolveRemote = spec => {
  const idx = spec.indexOf(':')
  if (idx === -1) return null
  return join(REMOTE_ROOT, spec.slice(idx + 1))
}

if (cmd === 'version') {
  console.log('rclone v1.76.1-mock')
  process.exit(0)
}
if (cmd === 'listremotes') {
  if (process.env.MOCK_NO_REMOTE === '1') process.exit(0)
  console.log('gdrive:')
  process.exit(0)
}
if (cmd === 'lsd') {
  const p = resolveRemote(args[1])
  if (!existsSync(p)) { console.error('directory not found'); process.exit(3) }
  process.exit(0)
}
if (cmd === 'lsjson') {
  const p = resolveRemote(args[1])
  const items = existsSync(p)
    ? readdirSync(p).map(name => ({ Name: name, Size: statSync(join(p, name)).size }))
    : []
  if (process.env.MOCK_DUPLICATE_NAME) {
    items.push({ Name: process.env.MOCK_DUPLICATE_NAME, Size: 1 })
    items.push({ Name: process.env.MOCK_DUPLICATE_NAME, Size: 1 })
  }
  console.log(JSON.stringify(items))
  process.exit(0)
}
if (cmd === 'copyto') {
  const src = args[1]
  const dst = args[2]
  const immutable = args.includes('--immutable')
  const srcRemote = resolveRemote(src)
  const dstRemote = resolveRemote(dst)
  if (srcRemote && !dstRemote) {
    // Download remote -> local
    if (!existsSync(srcRemote)) { console.error('object not found'); process.exit(3) }
    mkdirSync(dirname(dst), { recursive: true })
    if (process.env.MOCK_CORRUPT_DOWNLOAD === '1') {
      writeFileSync(dst, 'CORRUPTED_BYTES')
    } else {
      copyFileSync(srcRemote, dst)
    }
    process.exit(0)
  }
  if (!srcRemote && dstRemote) {
    // Upload local -> remote
    if (immutable && existsSync(dstRemote)) {
      console.error('immutable destination exists')
      process.exit(1)
    }
    mkdirSync(dirname(dstRemote), { recursive: true })
    copyFileSync(src, dstRemote)
    process.exit(0)
  }
}
console.error('unsupported mock rclone args: ' + args.join(' '))
process.exit(2)
`
  writeFileSync(binPath, script, 'utf8')
  chmodSync(binPath, 0o755)
  return { binPath, remoteRoot, logFile }
}

test('manifest.json at repo root satisfies v1 schema contract', () => {
  const { data } = loadManifest()
  assert.equal(data.schemaVersion, 1)
  assert.ok(Array.isArray(data.assets))
})

test('validateManifest rejects duplicate ids, derivation cycles, sha256 conflicts, and reserved names', () => {
  const validSha = sha256('hello')
  const baseAsset = {
    id: 'paper-grain',
    kind: 'texture',
    sha256: validSha,
    bytes: 5,
    mime: 'image/webp',
    sourceRef: 'studio-v1',
    licenseRef: 'mit-v1',
    usage: ['review', 'runtime']
  }

  assert.doesNotThrow(() => validateManifest({ schemaVersion: 1, release: '1.0.0', assets: [baseAsset] }))

  // Duplicate ID
  assert.throws(
    () => validateManifest({ schemaVersion: 1, release: '1.0.0', assets: [baseAsset, { ...baseAsset }] }),
    /Duplicate asset id/
  )

  // Reserved Windows filename as ID
  assert.throws(
    () => validateManifest({ schemaVersion: 1, release: '1.0.0', assets: [{ ...baseAsset, id: 'con' }] }),
    /Invalid asset\.id/
  )

  // Same sha256 with conflicting byte length
  assert.throws(
    () => validateManifest({
      schemaVersion: 1,
      release: '1.0.0',
      assets: [baseAsset, { ...baseAsset, id: 'paper-grain-copy', bytes: 99 }]
    }),
    /Conflicting metadata/
  )

  // Derivation cycle A -> B -> A
  assert.throws(
    () => validateManifest({
      schemaVersion: 1,
      release: '1.0.0',
      assets: [
        { ...baseAsset, id: 'a-asset', derivedFrom: 'b-asset' },
        { ...baseAsset, id: 'b-asset', derivedFrom: 'a-asset' }
      ]
    }),
    /Derivation cycle/
  )
})

test('resolveCacheDir respects UI_KIT_CACHE and OS defaults (macOS / Windows / Linux)', () => {
  assert.equal(resolveCacheDir({ UI_KIT_CACHE: '/tmp/custom cache 中文' }, 'darwin', '/Users/u'), '/tmp/custom cache 中文')
  assert.equal(resolveCacheDir({}, 'darwin', '/Users/u'), '/Users/u/Library/Caches/ui-design-hub/v1')
  assert.equal(
    resolveCacheDir({ LOCALAPPDATA: 'C:\\Users\\u\\AppData\\Local' }, 'win32', 'C:\\Users\\u'),
    join('C:\\Users\\u\\AppData\\Local', 'ui-design-hub', 'v1')
  )
})

test('cold layer end-to-end: publish --immutable -> pull -> offline 0-transfer hit -> corruption quarantine -> duplicate abort -> gc', async () => {
  const work = mkdtempSync(join(tmpdir(), 'ui-hub-assets-'))
  try {
    const cacheDir = join(work, '缓存 目录 with spaces')
    const manifestPath = join(work, 'manifest.json')
    writeFileSync(manifestPath, JSON.stringify({ schemaVersion: 1, release: '1.0.0', assets: [] }, null, 2) + '\n')
    const { binPath, logFile } = createMockRclone(work)
    const env = { ...process.env, UI_KIT_RCLONE_BIN: binPath }

    // 1. doctor offline & online
    const doc = await doctor({ online: true, cacheDir, env })
    assert.equal(doc.ok, true)
    assert.equal(doc.remoteConfigured, true)
    assert.equal(doc.onlineReachable, true)

    // 2. publish with --immutable & read-back verification
    const payload = Buffer.from('UI-Design-Hub cold texture payload v1')
    const sampleFile = join(work, '纸张 纹理.webp')
    writeFileSync(sampleFile, payload)

    const pub = await publishAsset({
      filePath: sampleFile,
      id: 'ledger-paper',
      kind: 'texture',
      sourceRef: 'studio-paper-v1',
      licenseRef: 'studio-grant-v1',
      usage: ['review', 'runtime'],
      manifestPath,
      cacheDir,
      env
    })
    assert.equal(pub.ok, true)
    assert.equal(pub.uploaded, true)
    assert.equal(pub.verifiedReadback, true)
    assert.equal(pub.entry.sha256, sha256(payload))
    assert.equal(pub.entry.bytes, payload.length)

    // Verify --immutable flag was passed to rclone
    const logLines = readFileSync(logFile, 'utf8').trim().split('\n').map(l => JSON.parse(l))
    assert.ok(logLines.some(a => a[0] === 'copyto' && a.includes('--immutable')))

    // 3. plan shows 0 hits, 1 missing
    const plan1 = await planAssets({ manifestPath, phase: 'runtime', cacheDir })
    assert.equal(plan1.hitsCount, 0)
    assert.equal(plan1.missingCount, 1)
    assert.equal(plan1.downloadBytes, payload.length)

    // 4. pull downloads & verifies sha256 into cache
    const pull1 = await pullAssets({ manifestPath, phase: 'runtime', cacheDir, env })
    assert.equal(pull1.downloaded.length, 1)
    assert.equal(pull1.hits.length, 0)
    const cachedFile = objectCachePath(cacheDir, pub.entry.sha256)
    assert.equal(existsSync(cachedFile), true)

    // 5. second pull --offline achieves 100% cache hit with zero rclone invocations
    const logCountBeforeOffline = readFileSync(logFile, 'utf8').trim().split('\n').length
    const pullOffline = await pullAssets({ manifestPath, phase: 'runtime', offline: true, cacheDir, env })
    assert.equal(pullOffline.hits.length, 1)
    assert.equal(pullOffline.downloaded.length, 0)
    const logCountAfterOffline = readFileSync(logFile, 'utf8').trim().split('\n').length
    assert.equal(logCountAfterOffline, logCountBeforeOffline)

    // 6. corrupt cached file -> offline pull quarantines it and throws exitCode 3
    writeFileSync(cachedFile, 'TAMPERED')
    await assert.rejects(
      () => pullAssets({ manifestPath, phase: 'runtime', offline: true, cacheDir, env }),
      err => err instanceof AssetError && err.exitCode === 3 && err.report?.quarantined?.length === 1
    )
    assert.equal(existsSync(cachedFile), false)

    // 7. corrupt remote download is rejected without polluting cache
    await assert.rejects(
      () => pullAssets({
        manifestPath, phase: 'runtime', cacheDir,
        env: { ...env, MOCK_CORRUPT_DOWNLOAD: '1' }
      }),
      err => err instanceof AssetError && err.exitCode === 3 && /Integrity mismatch/.test(err.message)
    )
    assert.equal(existsSync(cachedFile), false)

    // 8. clean re-pull restores cache
    const pullRestore = await pullAssets({ manifestPath, phase: 'runtime', cacheDir, env })
    assert.equal(pullRestore.downloaded.length, 1)
    assert.equal(existsSync(cachedFile), true)

    // 9. duplicate objects on Google Drive abort publish
    const sample2 = join(work, 'second.webp')
    writeFileSync(sample2, 'second asset payload')
    const dupSha = sha256('second asset payload')
    await assert.rejects(
      () => publishAsset({
        filePath: sample2,
        id: 'second-paper',
        kind: 'texture',
        sourceRef: 'studio-paper-v1',
        licenseRef: 'studio-grant-v1',
        usage: ['review'],
        manifestPath,
        cacheDir,
        env: { ...env, MOCK_DUPLICATE_NAME: dupSha }
      }),
      err => err instanceof AssetError && err.exitCode === 3 && /Duplicate objects detected/.test(err.message)
    )

    // 10. gc --dry-run plans eviction without deleting, then --apply deletes LRU excess
    const oldTime = new Date(Date.now() - 100_000)
    utimesSync(cachedFile, oldTime, oldTime)
    const gcDry = gcCache({ maxBytes: 1, apply: false, cacheDir })
    assert.equal(gcDry.dryRun, true)
    assert.equal(gcDry.evictedCount, 1)
    assert.equal(existsSync(cachedFile), true)

    const gcReal = gcCache({ maxBytes: 1, apply: true, cacheDir })
    assert.equal(gcReal.dryRun, false)
    assert.equal(gcReal.evictedCount, 1)
    assert.equal(existsSync(cachedFile), false)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
})
