#!/usr/bin/env node
// assets.mjs — UI Design Hub Google Drive 冷层资产协议与 rclone 同步引擎
// 零外部依赖（Node 24+ ESM），遵循 RFC-CODEX-ENGINEERING §2 契约。
//
// 用法：
//   node scripts/assets.mjs doctor [--online] [--remote gdrive] [--json]
//   node scripts/assets.mjs plan [--manifest manifest.json] [--phase review] [--asset <id>] [--json]
//   node scripts/assets.mjs pull [--manifest manifest.json] [--phase review] [--asset <id>] [--dry-run] [--offline] [--json]
//   node scripts/assets.mjs publish <file> --id <id> --kind <kind> --source-ref <ref> --license-ref <ref> --usage <u1,u2> [--mime <mime>] [--derived-from <id>] [--manifest manifest.json] [--dry-run] [--json]
//   node scripts/assets.mjs gc [--max-bytes 5368709120] [--apply] [--json]
//
// 退出码：0 成功 / 2 参数或清单契约不合法 / 3 资产、缓存、校验或远端不可用

import { createHash, randomBytes } from 'node:crypto'
import { execFile } from 'node:child_process'
import {
  accessSync, constants as fsConstants, createReadStream, existsSync, mkdirSync,
  readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, extname, join, resolve } from 'node:path'
import { parseArgs, promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const ROOT = resolve(import.meta.dirname, '..')
const DEFAULT_REMOTE = 'gdrive'
const REMOTE_ROOT_DIR = 'UIDesignAssets'
const DEFAULT_MAX_CACHE_BYTES = 5 * 1024 * 1024 * 1024 // 5 GiB

const ID_RE = /^[a-z][a-z0-9-]{0,62}$/
const SEMVER_RE = /^[0-9]+\.[0-9]+\.[0-9]+$/
const SHA256_RE = /^[a-f0-9]{64}$/
const MIME_RE = /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/
const VALID_KINDS = new Set(['reference', 'font', 'texture', 'original', 'preview'])
const VALID_USAGES = new Set(['reference', 'review', 'runtime'])
const RESERVED_NAMES = new Set([
  'con', 'prn', 'aux', 'nul',
  'com1', 'com2', 'com3', 'com4', 'com5', 'com6', 'com7', 'com8', 'com9',
  'lpt1', 'lpt2', 'lpt3', 'lpt4', 'lpt5', 'lpt6', 'lpt7', 'lpt8', 'lpt9'
])
const ALLOWED_ASSET_KEYS = new Set([
  'id', 'kind', 'sha256', 'bytes', 'mime', 'sourceRef', 'licenseRef', 'usage', 'derivedFrom'
])
const MIME_BY_EXT = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.pdf': 'application/pdf'
}

export class AssetError extends Error {
  constructor(message, exitCode = 2) {
    super(message)
    this.exitCode = exitCode
  }
}

export function resolveCacheDir(env = process.env, platform = process.platform, home = homedir()) {
  if (env.UI_KIT_CACHE && env.UI_KIT_CACHE.trim()) {
    return resolve(env.UI_KIT_CACHE.trim())
  }
  if (platform === 'darwin') {
    return join(home, 'Library', 'Caches', 'ui-design-hub', 'v1')
  }
  if (platform === 'win32') {
    const base = env.LOCALAPPDATA || join(home, 'AppData', 'Local')
    return join(base, 'ui-design-hub', 'v1')
  }
  const base = env.XDG_CACHE_HOME || join(home, '.cache')
  return join(base, 'ui-design-hub', 'v1')
}

export function objectCachePath(cacheDir, sha256) {
  return join(cacheDir, 'objects', 'sha256', sha256.slice(0, 2), sha256)
}

export function remoteObjectPath(remote, sha256) {
  return `${remote}:${REMOTE_ROOT_DIR}/objects/sha256/${sha256.slice(0, 2)}/${sha256}`
}

export function remoteBucketDir(remote, sha256) {
  return `${remote}:${REMOTE_ROOT_DIR}/objects/sha256/${sha256.slice(0, 2)}`
}

export function validateId(val, label) {
  if (typeof val !== 'string' || !ID_RE.test(val) || RESERVED_NAMES.has(val)) {
    throw new AssetError(`Invalid ${label}: ${JSON.stringify(val)}`, 2)
  }
}

export function validateManifest(manifest) {
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    throw new AssetError('Manifest must be a JSON object', 2)
  }
  const topKeys = Object.keys(manifest)
  for (const k of topKeys) {
    if (!['schemaVersion', 'release', 'assets'].includes(k)) {
      throw new AssetError(`Unexpected top-level manifest field: ${k}`, 2)
    }
  }
  if (manifest.schemaVersion !== 1) {
    throw new AssetError(`Unsupported manifest schemaVersion: ${manifest.schemaVersion}`, 2)
  }
  if (typeof manifest.release !== 'string' || !SEMVER_RE.test(manifest.release)) {
    throw new AssetError(`Invalid manifest release semver: ${manifest.release}`, 2)
  }
  if (!Array.isArray(manifest.assets)) {
    throw new AssetError('Manifest assets must be an array', 2)
  }

  const byId = new Map()
  const bySha = new Map()

  for (const asset of manifest.assets) {
    if (!asset || typeof asset !== 'object' || Array.isArray(asset)) {
      throw new AssetError('Each asset entry must be an object', 2)
    }
    for (const k of Object.keys(asset)) {
      if (!ALLOWED_ASSET_KEYS.has(k)) {
        throw new AssetError(`Unexpected asset field: ${k}`, 2)
      }
    }
    validateId(asset.id, 'asset.id')
    if (byId.has(asset.id)) {
      throw new AssetError(`Duplicate asset id: ${asset.id}`, 2)
    }
    if (!VALID_KINDS.has(asset.kind)) {
      throw new AssetError(`Invalid kind for ${asset.id}: ${asset.kind}`, 2)
    }
    if (typeof asset.sha256 !== 'string' || !SHA256_RE.test(asset.sha256)) {
      throw new AssetError(`Invalid sha256 for ${asset.id}`, 2)
    }
    if (!Number.isInteger(asset.bytes) || asset.bytes < 1 || asset.bytes > Number.MAX_SAFE_INTEGER) {
      throw new AssetError(`Invalid bytes for ${asset.id}: ${asset.bytes}`, 2)
    }
    if (typeof asset.mime !== 'string' || !MIME_RE.test(asset.mime)) {
      throw new AssetError(`Invalid mime for ${asset.id}: ${asset.mime}`, 2)
    }
    validateId(asset.sourceRef, `${asset.id}.sourceRef`)
    validateId(asset.licenseRef, `${asset.id}.licenseRef`)
    if (!Array.isArray(asset.usage) || asset.usage.length === 0) {
      throw new AssetError(`Invalid usage for ${asset.id}`, 2)
    }
    const seenUsage = new Set()
    for (const u of asset.usage) {
      if (!VALID_USAGES.has(u) || seenUsage.has(u)) {
        throw new AssetError(`Invalid or duplicate usage "${u}" for ${asset.id}`, 2)
      }
      seenUsage.add(u)
    }
    if (asset.derivedFrom !== undefined) {
      validateId(asset.derivedFrom, `${asset.id}.derivedFrom`)
    }
    const prevSha = bySha.get(asset.sha256)
    if (prevSha && (prevSha.bytes !== asset.bytes || prevSha.mime !== asset.mime)) {
      throw new AssetError(
        `Conflicting metadata for sha256 ${asset.sha256.slice(0, 12)} (${prevSha.id} vs ${asset.id})`,
        2
      )
    }
    bySha.set(asset.sha256, asset)
    byId.set(asset.id, asset)
  }

  // Verify derivedFrom references exist and contain no cycles
  for (const asset of manifest.assets) {
    if (!asset.derivedFrom) continue
    if (!byId.has(asset.derivedFrom)) {
      throw new AssetError(`Asset ${asset.id} references unknown derivedFrom: ${asset.derivedFrom}`, 2)
    }
    const visited = new Set([asset.id])
    let cur = asset.derivedFrom
    while (cur) {
      if (visited.has(cur)) {
        throw new AssetError(`Derivation cycle detected involving ${asset.id}`, 2)
      }
      visited.add(cur)
      cur = byId.get(cur)?.derivedFrom
    }
  }
  return manifest
}

export function loadManifest(manifestPath = join(ROOT, 'manifest.json')) {
  const abs = resolve(manifestPath)
  if (!existsSync(abs)) {
    throw new AssetError(`Manifest not found: ${abs}`, 2)
  }
  let parsed
  try {
    parsed = JSON.parse(readFileSync(abs, 'utf8'))
  } catch (err) {
    throw new AssetError(`Invalid JSON in manifest ${abs}: ${err.message}`, 2)
  }
  return { path: abs, data: validateManifest(parsed) }
}

export async function hashFileStream(filePath) {
  return new Promise((resolvePromise, reject) => {
    const h = createHash('sha256')
    let bytes = 0
    const stream = createReadStream(filePath)
    stream.on('data', chunk => {
      bytes += chunk.length
      h.update(chunk)
    })
    stream.on('error', reject)
    stream.on('end', () => resolvePromise({ sha256: h.digest('hex'), bytes }))
  })
}

function getRcloneBin(env = process.env) {
  return env.UI_KIT_RCLONE_BIN || 'rclone'
}

async function runRclone(args, env = process.env) {
  const bin = getRcloneBin(env)
  try {
    return await execFileAsync(bin, args, {
      env,
      maxBuffer: 10 * 1024 * 1024,
      windowsHide: true
    })
  } catch (err) {
    if (err.code === 'ENOENT') {
      throw new AssetError(`rclone executable not found (${bin})`, 3)
    }
    const stderr = (err.stderr || err.message || '').trim()
    throw new AssetError(`rclone ${args[0]} failed: ${stderr}`, 3)
  }
}

function ensureCacheLayout(cacheDir) {
  for (const sub of ['objects/sha256', 'tmp', 'locks', 'views']) {
    mkdirSync(join(cacheDir, sub), { recursive: true })
  }
}

async function verifyCachedObject(cacheDir, asset, quarantineCorrupt = true) {
  const objPath = objectCachePath(cacheDir, asset.sha256)
  if (!existsSync(objPath)) return { hit: false, path: objPath, quarantined: null }
  let st
  try {
    st = statSync(objPath)
  } catch {
    return { hit: false, path: objPath, quarantined: null }
  }
  if (!st.isFile()) {
    return { hit: false, path: objPath, quarantined: null }
  }
  const actual = await hashFileStream(objPath)
  if (actual.bytes === asset.bytes && actual.sha256 === asset.sha256) {
    return { hit: true, path: objPath, quarantined: null }
  }
  let quarantined = null
  if (quarantineCorrupt) {
    ensureCacheLayout(cacheDir)
    quarantined = join(cacheDir, 'tmp', `corrupted-${asset.sha256.slice(0, 12)}-${Date.now()}`)
    renameSync(objPath, quarantined)
  }
  return { hit: false, path: objPath, quarantined, corrupted: true }
}

async function acquireLock(cacheDir, sha256, timeoutMs = 15000) {
  ensureCacheLayout(cacheDir)
  const lockDir = join(cacheDir, 'locks', `${sha256}.lock`)
  const start = Date.now()
  while (true) {
    try {
      mkdirSync(lockDir)
      writeFileSync(join(lockDir, 'owner.json'), JSON.stringify({ pid: process.pid, at: new Date().toISOString() }))
      return () => {
        rmSync(lockDir, { recursive: true, force: true })
      }
    } catch (err) {
      if (err.code !== 'EEXIST') throw err
      if (Date.now() - start > timeoutMs) {
        throw new AssetError(`Timed out waiting for cache lock on ${sha256.slice(0, 12)}`, 3)
      }
      await new Promise(r => setTimeout(r, 50))
    }
  }
}

function selectAssets(manifest, { phase, assetId } = {}) {
  let list = manifest.assets
  if (phase) {
    if (!VALID_USAGES.has(phase)) throw new AssetError(`Invalid phase: ${phase}`, 2)
    list = list.filter(a => a.usage.includes(phase))
  }
  if (assetId) {
    list = list.filter(a => a.id === assetId)
    if (list.length === 0) throw new AssetError(`Asset id not found in manifest: ${assetId}`, 2)
  }
  // Deduplicate by sha256 while preserving deterministic order
  const dedup = new Map()
  for (const a of list) {
    if (!dedup.has(a.sha256)) dedup.set(a.sha256, { ...a, ids: [a.id] })
    else dedup.get(a.sha256).ids.push(a.id)
  }
  return [...dedup.values()]
}

export async function doctor({ online = false, remote = process.env.UI_KIT_RCLONE_REMOTE || DEFAULT_REMOTE, cacheDir = resolveCacheDir(), env = process.env } = {}) {
  const result = {
    ok: true,
    cacheDir,
    cacheWritable: false,
    remote,
    rcloneVersion: null,
    remoteConfigured: false,
    onlineChecked: online,
    onlineReachable: null,
    diagnostics: []
  }

  try {
    ensureCacheLayout(cacheDir)
    accessSync(cacheDir, fsConstants.W_OK | fsConstants.R_OK)
    result.cacheWritable = true
  } catch (err) {
    result.ok = false
    result.diagnostics.push(`Cache directory not writable: ${cacheDir} (${err.message})`)
  }

  try {
    const { stdout } = await runRclone(['version'], env)
    result.rcloneVersion = stdout.split('\n')[0]?.trim() || 'unknown'
  } catch (err) {
    result.ok = false
    result.diagnostics.push(err.message)
    return result
  }

  try {
    const { stdout } = await runRclone(['listremotes'], env)
    const remotes = stdout.split('\n').map(s => s.trim().replace(/:$/, '')).filter(Boolean)
    result.remoteConfigured = remotes.includes(remote)
    if (!result.remoteConfigured) {
      result.diagnostics.push(`Remote "${remote}" is not configured in rclone (hot layer remains usable offline).`)
    }
  } catch (err) {
    result.ok = false
    result.diagnostics.push(err.message)
    return result
  }

  if (online) {
    if (!result.remoteConfigured) {
      result.ok = false
      result.onlineReachable = false
    } else {
      try {
        await runRclone(['lsd', `${remote}:${REMOTE_ROOT_DIR}`], env)
        result.onlineReachable = true
      } catch (err) {
        result.ok = false
        result.onlineReachable = false
        result.diagnostics.push(err.message)
      }
    }
  }
  return result
}

export async function planAssets({ manifestPath, phase, assetId, cacheDir = resolveCacheDir() } = {}) {
  const { path: absManifest, data: manifest } = loadManifest(manifestPath)
  const selected = selectAssets(manifest, { phase, assetId })
  const hits = []
  const missing = []
  let downloadBytes = 0

  for (const item of selected) {
    const checkRes = await verifyCachedObject(cacheDir, item, false)
    if (checkRes.hit) {
      hits.push({ id: item.id, ids: item.ids, sha256: item.sha256, bytes: item.bytes, path: checkRes.path })
    } else {
      missing.push({
        id: item.id, ids: item.ids, sha256: item.sha256, bytes: item.bytes,
        corrupted: !!checkRes.corrupted
      })
      downloadBytes += item.bytes
    }
  }

  return {
    schemaVersion: 1,
    command: 'plan',
    manifest: absManifest,
    release: manifest.release,
    cacheDir,
    totalUniqueObjects: selected.length,
    hitsCount: hits.length,
    missingCount: missing.length,
    downloadBytes,
    hits,
    missing
  }
}

export async function pullAssets({
  manifestPath, phase, assetId, dryRun = false, offline = false,
  concurrency = 2, remote = process.env.UI_KIT_RCLONE_REMOTE || DEFAULT_REMOTE,
  cacheDir = resolveCacheDir(), env = process.env
} = {}) {
  const { path: absManifest, data: manifest } = loadManifest(manifestPath)
  const selected = selectAssets(manifest, { phase, assetId })
  const limit = Math.max(1, Math.min(2, Number(concurrency) || 2))

  if (dryRun) {
    const plan = await planAssets({ manifestPath: absManifest, phase, assetId, cacheDir })
    return { ...plan, command: 'pull', dryRun: true, offline, downloaded: [], quarantined: [] }
  }

  ensureCacheLayout(cacheDir)
  const hits = []
  const downloaded = []
  const quarantined = []
  const missing = []

  const queue = [...selected]
  async function worker() {
    while (queue.length > 0) {
      const item = queue.shift()
      const releaseLock = await acquireLock(cacheDir, item.sha256)
      try {
        const verified = await verifyCachedObject(cacheDir, item, true)
        if (verified.quarantined) quarantined.push({ id: item.id, sha256: item.sha256, path: verified.quarantined })
        if (verified.hit) {
          hits.push({ id: item.id, sha256: item.sha256, bytes: item.bytes, path: verified.path })
          continue
        }
        if (offline) {
          missing.push({ id: item.id, sha256: item.sha256, bytes: item.bytes })
          continue
        }
        const tmpFile = join(cacheDir, 'tmp', `dl-${item.sha256.slice(0, 12)}-${process.pid}-${randomBytes(4).toString('hex')}`)
        const remotePath = remoteObjectPath(remote, item.sha256)
        try {
          await runRclone(['copyto', remotePath, tmpFile, '--retries', '3', '--low-level-retries', '2'], env)
          const actual = await hashFileStream(tmpFile)
          if (actual.bytes !== item.bytes || actual.sha256 !== item.sha256) {
            rmSync(tmpFile, { force: true })
            throw new AssetError(
              `Integrity mismatch for ${item.id}: expected ${item.sha256} (${item.bytes}B), got ${actual.sha256} (${actual.bytes}B)`,
              3
            )
          }
          const dest = objectCachePath(cacheDir, item.sha256)
          mkdirSync(dirname(dest), { recursive: true })
          renameSync(tmpFile, dest)
          downloaded.push({ id: item.id, sha256: item.sha256, bytes: item.bytes, path: dest })
        } catch (err) {
          rmSync(tmpFile, { force: true })
          throw err
        }
      } finally {
        releaseLock()
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, Math.max(1, selected.length)) }, () => worker()))

  if (offline && missing.length > 0) {
    const err = new AssetError(
      `Offline pull incomplete: ${missing.length} object(s) missing (${missing.map(m => m.id).join(', ')})`,
      3
    )
    err.report = {
      schemaVersion: 1, command: 'pull', offline: true, ok: false,
      hits, downloaded, quarantined, missing
    }
    throw err
  }

  return {
    schemaVersion: 1,
    command: 'pull',
    ok: true,
    manifest: absManifest,
    release: manifest.release,
    cacheDir,
    offline,
    hits,
    downloaded,
    quarantined,
    missing
  }
}

export async function publishAsset({
  filePath, id, kind, sourceRef, licenseRef, usage, mime, derivedFrom,
  manifestPath = join(ROOT, 'manifest.json'), dryRun = false,
  remote = process.env.UI_KIT_RCLONE_REMOTE || DEFAULT_REMOTE,
  cacheDir = resolveCacheDir(), env = process.env
} = {}) {
  const absFile = resolve(filePath)
  if (!existsSync(absFile) || !statSync(absFile).isFile()) {
    throw new AssetError(`Publish source file not found: ${absFile}`, 2)
  }
  const usageList = Array.isArray(usage)
    ? usage
    : String(usage || '').split(',').map(s => s.trim()).filter(Boolean)
  const inferredMime = mime || MIME_BY_EXT[extname(absFile).toLowerCase()]
  const { sha256, bytes } = await hashFileStream(absFile)
  const entry = {
    id, kind, sha256, bytes, mime: inferredMime,
    sourceRef, licenseRef, usage: usageList,
    ...(derivedFrom ? { derivedFrom } : {})
  }

  const { path: absManifest, data: manifest } = loadManifest(manifestPath)
  const nextManifest = {
    ...manifest,
    assets: [...manifest.assets, entry].sort((a, b) => a.id.localeCompare(b.id))
  }
  validateManifest(nextManifest)

  const remotePath = remoteObjectPath(remote, sha256)
  if (dryRun) {
    return { schemaVersion: 1, command: 'publish', dryRun: true, entry, remotePath, manifest: absManifest }
  }

  // Check remote bucket for duplicated files (Google Drive allows duplicate filenames)
  const bucket = remoteBucketDir(remote, sha256)
  let existingCount = 0
  try {
    const { stdout } = await runRclone(['lsjson', bucket], env)
    const entries = JSON.parse(stdout || '[]')
    if (Array.isArray(entries)) {
      const sameName = entries.filter(e => e && e.Name === sha256)
      existingCount = sameName.length
      if (existingCount > 1) {
        throw new AssetError(
          `Duplicate objects detected on remote for ${sha256} (${existingCount} copies in ${bucket}); manual resolution required.`,
          3
        )
      }
    }
  } catch (err) {
    if (err instanceof AssetError && err.message.includes('Duplicate objects')) throw err
    // Bucket directory may not exist yet on first publish; proceed to upload
  }

  if (existingCount === 0) {
    await runRclone(['copyto', absFile, remotePath, '--immutable', '--retries', '3'], env)
  }

  // Read-back verification before updating manifest.json
  ensureCacheLayout(cacheDir)
  const verifyTmp = join(cacheDir, 'tmp', `verify-${sha256.slice(0, 12)}-${process.pid}-${randomBytes(4).toString('hex')}`)
  try {
    await runRclone(['copyto', remotePath, verifyTmp, '--retries', '3'], env)
    const readback = await hashFileStream(verifyTmp)
    if (readback.bytes !== bytes || readback.sha256 !== sha256) {
      throw new AssetError(
        `Read-back verification failed for ${id}: expected ${sha256} (${bytes}B), got ${readback.sha256} (${readback.bytes}B)`,
        3
      )
    }
  } finally {
    rmSync(verifyTmp, { force: true })
  }

  writeFileSync(absManifest, JSON.stringify(nextManifest, null, 2) + '\n', 'utf8')
  return {
    schemaVersion: 1,
    command: 'publish',
    ok: true,
    uploaded: existingCount === 0,
    verifiedReadback: true,
    entry,
    remotePath,
    manifest: absManifest
  }
}

export function gcCache({ maxBytes = DEFAULT_MAX_CACHE_BYTES, apply = false, cacheDir = resolveCacheDir() } = {}) {
  const objectsRoot = join(cacheDir, 'objects', 'sha256')
  const files = []
  if (existsSync(objectsRoot)) {
    for (const bucket of readdirSync(objectsRoot)) {
      const bDir = join(objectsRoot, bucket)
      if (!statSync(bDir).isDirectory()) continue
      for (const name of readdirSync(bDir)) {
        const p = join(bDir, name)
        const st = statSync(p)
        if (!st.isFile()) continue
        files.push({ sha256: name, path: p, bytes: st.size, atimeMs: st.atimeMs || st.mtimeMs })
      }
    }
  }

  files.sort((a, b) => a.atimeMs - b.atimeMs || a.sha256.localeCompare(b.sha256))
  let totalBytes = files.reduce((sum, f) => sum + f.bytes, 0)
  const evict = []
  for (const f of files) {
    if (totalBytes <= maxBytes) break
    evict.push(f)
    totalBytes -= f.bytes
  }
  if (apply) {
    for (const f of evict) rmSync(f.path, { force: true })
  }
  return {
    schemaVersion: 1,
    command: 'gc',
    dryRun: !apply,
    cacheDir,
    maxBytes,
    totalBefore: files.reduce((sum, f) => sum + f.bytes, 0),
    totalAfter: totalBytes,
    evictedCount: evict.length,
    evicted: evict.map(({ sha256, bytes, path }) => ({ sha256, bytes, path }))
  }
}

export async function runCli(argv = process.argv.slice(2)) {
  const [command, ...rest] = argv
  if (!command || command === '-h' || command === '--help') {
    console.log('Usage: node scripts/assets.mjs doctor|plan|pull|publish|gc [options]')
    return 0
  }
  const { values, positionals } = parseArgs({
    args: rest,
    allowPositionals: true,
    options: {
      online: { type: 'boolean', default: false },
      offline: { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
      apply: { type: 'boolean', default: false },
      json: { type: 'boolean', default: false },
      remote: { type: 'string' },
      manifest: { type: 'string' },
      phase: { type: 'string' },
      asset: { type: 'string' },
      concurrency: { type: 'string' },
      id: { type: 'string' },
      kind: { type: 'string' },
      'source-ref': { type: 'string' },
      'license-ref': { type: 'string' },
      usage: { type: 'string' },
      mime: { type: 'string' },
      'derived-from': { type: 'string' },
      'max-bytes': { type: 'string' }
    }
  })

  let out
  if (command === 'doctor') {
    out = await doctor({ online: values.online, remote: values.remote })
  } else if (command === 'plan') {
    out = await planAssets({ manifestPath: values.manifest, phase: values.phase, assetId: values.asset })
  } else if (command === 'pull') {
    out = await pullAssets({
      manifestPath: values.manifest, phase: values.phase, assetId: values.asset,
      dryRun: values['dry-run'], offline: values.offline, concurrency: values.concurrency,
      remote: values.remote
    })
  } else if (command === 'publish') {
    const filePath = positionals[0]
    if (!filePath) throw new AssetError('publish requires <file> positional argument', 2)
    out = await publishAsset({
      filePath, id: values.id, kind: values.kind, sourceRef: values['source-ref'],
      licenseRef: values['license-ref'], usage: values.usage, mime: values.mime,
      derivedFrom: values['derived-from'], manifestPath: values.manifest,
      dryRun: values['dry-run'], remote: values.remote
    })
  } else if (command === 'gc') {
    const maxBytes = values['max-bytes'] ? Number(values['max-bytes']) : DEFAULT_MAX_CACHE_BYTES
    if (!Number.isFinite(maxBytes) || maxBytes < 0) throw new AssetError('Invalid --max-bytes', 2)
    out = gcCache({ maxBytes, apply: values.apply && !values['dry-run'] })
  } else {
    throw new AssetError(`Unknown assets subcommand: ${command}`, 2)
  }

  if (values.json) console.log(JSON.stringify(out, null, 2))
  else console.log(`${command}: ok (${JSON.stringify(out.ok ?? true)})`)
  return out.ok === false ? 3 : 0
}

if (import.meta.main) {
  runCli(process.argv.slice(2))
    .then(code => { process.exitCode = code })
    .catch(err => {
      const code = err instanceof AssetError ? err.exitCode : 2
      if (process.argv.includes('--json')) {
        console.log(JSON.stringify(err.report || { ok: false, exitCode: code, error: err.message }, null, 2))
      } else {
        console.error(`assets: ${err.message}`)
      }
      process.exitCode = code
    })
}
