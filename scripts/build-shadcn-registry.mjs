#!/usr/bin/env node
// node scripts/build-shadcn-registry.mjs [--out dist/r] [--base-url URL] [--preset ID] [--check] [--json]
// 0 成功，1 静态端点与源数据不一致，2 参数、输入数据或运行错误。
import { lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { loadHubFrom, themeVars } from './hub.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const ITEM_SCHEMA = 'https://ui.shadcn.com/schema/registry-item.json'
const DEFAULT_URL = 'https://ui.zzxgrid.com/r'
const readJson = path => JSON.parse(readFileSync(path, 'utf8'))
const nonempty = value => typeof value === 'string' && value.trim().length > 0
const stat = path => lstatSync(path, { throwIfNoEntry: false })

function sortedById(rows, pattern, source) {
  const ids = new Set()
  for (const row of rows) {
    const id = row?.id
    if (!nonempty(id) || !pattern.test(id) || ids.has(id)) {
      throw new Error(`Invalid or duplicate ${source} id: ${JSON.stringify(id)}`)
    }
    ids.add(id)
  }
  // 不依赖操作系统的语言环境或目录枚举顺序。
  return rows.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
}

function registryItem(row, baseUrl) {
  const { id, name, kind, category, tier, a11y, tokensUsed, compatiblePresets, snippet } = row
  const block = kind === 'block'
  if (['index', 'registry', 'presets'].includes(id)) throw new Error(`Reserved item id: ${id}`)
  if (!(block || kind === 'component') || block !== (category === 'page-block') ||
      ![name, category, tier, a11y?.keyboard, a11y?.reducedMotion, snippet].every(nonempty) ||
      ![tokensUsed, compatiblePresets].every(list => Array.isArray(list) && list.length && list.every(nonempty))) {
    throw new Error(`Invalid registry item: ${id}`)
  }

  const type = block ? 'registry:block' : 'registry:ui'
  const summary = {
    name: id,
    type,
    title: name,
    description: `${name} · ${a11y.keyboard}`,
    categories: [category],
    meta: { hubCategory: category, tier, a11y, tokensUsed, compatiblePresets, url: `${baseUrl}/${id}.json` },
  }
  // Hub v1 的 snippet 是可复制的 HTML。原样分发，安装位置跟随使用方的 components.json。
  const file = {
    path: `components/${block ? 'blocks' : 'ui'}/${id}.html`,
    type,
    target: `${block ? '@components/blocks' : '@ui'}/${id}.html`,
    content: snippet,
  }
  return { summary, file }
}

function themeItem(hub, preset, baseUrl) {
  const name = 'theme-' + preset.id.toLowerCase()
  // shadcn 的 cssVars 键不带 --，值中的 var(--...) 引用保持原样。
  const vars = mode => Object.fromEntries(Object.entries(themeVars(hub, preset.dims, mode))
    .map(([key, value]) => [key.slice(2), value]))
  const summary = {
    name, type: 'registry:theme', title: preset.name,
    meta: { preset: preset.id, defaultMode: preset.defaultMode, url: `${baseUrl}/${name}.json` },
  }
  return { summary, cssVars: { light: vars('light'), dark: vars('dark') } }
}

// 先完整校验并序列化，再接触输出目录。构建与只读检查共享同一份字节生成逻辑。
function compile({ root = ROOT, outDir = 'dist/r', baseUrl = DEFAULT_URL, preset } = {}) {
  if (!nonempty(outDir) || outDir.split(/[\\/]/).includes('..')) throw new Error('Invalid --out')
  if (!nonempty(baseUrl) || !/^https?:\/\/[^/]/i.test(baseUrl) || /[?#\\\s]/.test(baseUrl)) {
    throw new Error('Invalid --base-url: expected an HTTP(S) URL without query or fragment')
  }
  const url = new URL(baseUrl)
  if (url.username || url.password) throw new Error('Invalid --base-url: credentials are not allowed')
  baseUrl = url.href.replace(/\/+$/, '')
  outDir = resolve(root, outDir)

  const registry = readJson(join(root, 'registry/components-registry.json'))
  const rows = sortedById(registry.items, /^[a-z0-9-]+$/, 'item')
  const hub = loadHubFrom(root)
  const allPresets = sortedById(hub.catalog.presets, /^[A-Z][A-Z0-9]+-[0-9]{2}$/, 'preset')
  const presets = preset === undefined ? allPresets : allPresets.filter(p => p.id === preset)
  if (preset !== undefined && !presets.length) throw new Error('Unknown preset ' + preset)

  const files = new Map()
  let totalBytes = 0
  function add(filename, data) {
    if (files.has(filename)) throw new Error('Duplicate registry filename: ' + filename)
    const bytes = Buffer.from(JSON.stringify(data, null, 2) + '\n')
    files.set(filename, bytes)
    totalBytes += bytes.length
  }
  const items = rows.map(row => {
    const { summary, file } = registryItem(row, baseUrl)
    add(`${row.id}.json`, {
      $schema: ITEM_SCHEMA,
      ...summary,
      files: [file],
    })
    return summary
  })
  const themes = presets.map(p => {
    const { summary, cssVars } = themeItem(hub, p, baseUrl)
    add(summary.name + '.json', { $schema: ITEM_SCHEMA, ...summary, cssVars })
    return summary
  })
  const identity = { name: 'ui-design-hub', homepage: url.origin }
  // Pages 目录仅保留发现端点所需的字段，旧版两个索引维持原契约。
  add('index.json', {
    ...identity, baseUrl,
    items: [...items, ...themes].map(({ name, type, title, meta }) => ({ name, type, title, url: meta.url })),
  })
  add('presets.json', { ...identity, presets })
  add('registry.json', { $schema: 'https://ui.shadcn.com/schema/registry.json', ...identity, items })

  const dir = stat(outDir)
  if (dir && !dir.isDirectory()) throw new Error(`Invalid --out directory: ${outDir}`)
  return { files, report: { outDir, baseUrl, itemCount: items.length, presetCount: presets.length, fileCount: files.size, totalBytes } }
}

export function buildRegistryArtifacts(options) {
  const { files, report } = compile(options)
  const { outDir } = report
  mkdirSync(outDir, { recursive: true })
  for (const name of files.keys()) {
    const entry = stat(join(outDir, name))
    if (entry && (!entry.isFile() || entry.nlink !== 1)) throw new Error(`Unsafe output: ${name}`)
  }
  for (const [name, bytes] of files) writeFileSync(join(outDir, name), bytes)
  return { ok: true, ...report }
}

export function checkRegistryArtifacts(options) {
  const { files, report } = compile(options)
  const { outDir } = report
  const missing = []
  const changed = []
  for (const [name, bytes] of files) {
    const path = join(outDir, name)
    const entry = stat(path)
    if (!entry) missing.push(name)
    else if (!entry.isFile() || !bytes.equals(readFileSync(path))) changed.push(name)
  }
  // 旧端点应被发现，但不能擅自删除输出目录里的文件。
  const unexpected = stat(outDir)
    ? readdirSync(outDir).filter(name => name.endsWith('.json') && !files.has(name)).sort()
    : []
  return { ok: missing.length + changed.length + unexpected.length === 0, ...report, missing, changed, unexpected }
}

export function runRegistryCli(args, defaultOutDir) {
  try {
    const { values, tokens } = parseArgs({
      args,
      tokens: true,
      options: {
        out: { type: 'string' },
        'base-url': { type: 'string' },
        preset: { type: 'string' },
        check: { type: 'boolean' },
        json: { type: 'boolean' },
      },
    })
    if (tokens.length !== Object.keys(values).length) throw new Error('Duplicate or invalid arguments')
    const run = values.check ? checkRegistryArtifacts : buildRegistryArtifacts
    const result = run({ outDir: values.out ?? defaultOutDir, baseUrl: values['base-url'], preset: values.preset })
    if (values.json) {
      console.log(JSON.stringify(result, null, 2))
    } else {
      const status = values.check ? (result.ok ? 'PASS' : 'FAIL') : 'Built'
      console.log(`${status}: ${result.itemCount} items, ${result.presetCount} presets → ${result.outDir}`)
      if (!result.ok) {
        for (const key of ['missing', 'changed', 'unexpected']) {
          if (result[key].length) console.error(`${key}: ${result[key].join(', ')}`)
        }
      }
    }
    return result.ok ? 0 : 1
  } catch (error) {
    if (args.includes('--json')) console.log(JSON.stringify({ ok: false, error: error.message }))
    else console.error(error.message)
    return 2
  }
}

if (import.meta.main) process.exitCode = runRegistryCli(process.argv.slice(2))
