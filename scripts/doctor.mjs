import { randomUUID } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { loadHub, loadHubFrom } from './hub.mjs'

const repo = resolve(import.meta.dirname, '..')
const signatures = 'showroom/src/signatures'
const components = 'registry/components-registry.json'
const craft = 'primitives/craft'
const require = createRequire(import.meta.url)

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isFile())
    .map(entry => entry.name).sort()
}

function readJson(root, path) {
  try {
    return JSON.parse(readFileSync(join(root, path), 'utf8'))
  } catch (error) {
    throw new Error(`${path}: ${error.message}`, { cause: error })
  }
}

// Inventory file names and approvals independently so a failing token audit
// does not hide unrelated missing pages or invalid registry references.
function checkPresets(root, pages, approved, errors) {
  const suffix = '.preset.json'
  for (const file of files(join(root, 'presets'))) {
    if (!file.endsWith(suffix)) continue
    const id = file.slice(0, -suffix.length)
    pages.add(id + '.tsx')
    try {
      const preset = readJson(root, 'presets/' + file)
      if (!id || preset?.id !== id || preset.status !== 'approved') {
        errors.push(`presets/${file}: expected id=${id}, status=approved`)
      } else {
        approved.set(id, preset.dims?.density)
      }
    } catch (error) {
      errors.push(error.message)
    }
  }

  // loadHub checks every registered contrast pair and every 4D distance.
  const { catalog, contrasts, validate } = root === repo ? loadHub() : loadHubFrom(root)
  const count = catalog.presets.length
  if (!count) errors.push('presets/: no approved presets')
  if (!contrasts.length) errors.push('registry/token-registry.json: no contrast pairs')
  for (const id of ['R1', 'R2', 'R3', 'R4']) {
    if (!catalog.rules.some(rule => rule.id === id)) errors.push(`Missing rule: ${id}`)
  }
  for (const preset of catalog.presets) {
    for (const mode of catalog.modes) {
      try {
        validate(preset.dims, mode)
      } catch (error) {
        errors.push(`${preset.id}.${mode}: ${error.message}`)
      }
    }
  }
  return `${count} presets, R1–R4, ${contrasts.length} contrasts, ${count * (count - 1) / 2} 4D distances ≥ 2`
}

function checkSignatures(root, expected, errors) {
  const pages = new Set(files(join(root, signatures)).filter(file => file.endsWith('.tsx')))
  for (const page of expected) {
    if (!pages.has(page)) errors.push(`Missing signature: ${signatures}/${page}`)
  }
  for (const page of pages) {
    if (!expected.has(page)) errors.push(`Orphan signature: ${signatures}/${page}`)
  }
  return `${pages.size} signature pages`
}

function checkComponents(root, approved, errors) {
  const { items } = readJson(root, components)
  if (!Array.isArray(items) || !items.length) throw new Error(`${components}: expected non-empty items`)
  for (const [index, item] of items.entries()) {
    const label = `${components}: ${item?.id ?? 'items[' + index + ']'}.compatiblePresets`
    const ids = item?.compatiblePresets
    if (!Array.isArray(ids) || !ids.length) {
      errors.push(`${label}: expected a non-empty array`)
      continue
    }
    for (const id of ids) {
      if (!approved.has(id)) errors.push(`${label}: unknown or unapproved preset ${JSON.stringify(id)}`)
    }
  }
  return `${items.length} registry items`
}

function checkPrimitives(root, primitives, errors) {
  // Inspect the barrel without executing modules or stopping at the first missing import.
  const dir = join(root, craft)
  const source = readFileSync(join(dir, 'index.mjs'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ' ')
  const exports = /\bexport\s*(?:\{[^}]*\}|\*(?:\s+as\s+\w+)?)\s*from\s*['"]([^'"]+)['"]/g
  const modules = new Set()
  for (const [, path] of source.matchAll(exports)) {
    const match = /^\.\/([^/]+)\.mjs$/.exec(path)
    if (match) modules.add(match[1])
    else errors.push(`${craft}/index.mjs: expected a local .mjs export, got ${path}`)
  }
  if (!modules.size) errors.push(`${craft}/index.mjs: no primitive exports`)
  const names = new Set(files(dir))
  for (const name of modules) {
    if (names.has(name + '.mjs') && names.has(name + '.css')) primitives.add(name)
    for (const ext of ['mjs', 'css']) {
      if (!names.has(name + '.' + ext)) errors.push(`Missing primitive file: ${craft}/${name}.${ext}`)
    }
  }
  return `${modules.size} module pairs`
}

// Load each script inside its own check so a broken import still produces a
// synchronous, structured report. Resolve against the checkout being audited.
function probe(root, script, errors, inspect) {
  const path = resolve(root, 'scripts', script)
  try {
    if (!statSync(path, { throwIfNoEntry: false })?.isFile()) throw new Error('Missing script')
    return inspect(require(path))
  } catch (error) {
    errors.push('scripts/' + script + ': ' + (error?.message ?? String(error)))
    return ''
  }
}

function checkRegistry(root, approved, errors) {
  return probe(root, 'build-shadcn-registry.mjs', errors, ({ buildRegistryArtifacts, checkRegistryArtifacts }) => {
    if (typeof buildRegistryArtifacts !== 'function') throw new Error('Missing buildRegistryArtifacts')
    const { items } = readJson(root, components)
    // The read-only checker runs the full compiler. Against an absent directory
    // "missing" is exactly its in-memory output manifest, independent of dist/.
    const result = checkRegistryArtifacts({ root, outDir: '.doctor-' + randomUUID() })
    const manifest = new Set(result.missing)
    if (!items.length || result.itemCount !== items.length || result.presetCount !== approved.size) {
      throw new Error('Expected ' + items.length + ' items and ' + approved.size + ' approved themes, got ' +
        result.itemCount + ' items and ' + result.presetCount + ' themes')
    }
    for (const { id } of items) {
      if (!manifest.has(id + '.json')) errors.push('Missing registry-item: ' + id + '.json')
    }
    for (const id of approved.keys()) {
      const name = 'theme-' + id.toLowerCase() + '.json'
      if (!manifest.has(name)) errors.push('Missing registry theme: ' + name)
    }
    return result.itemCount + ' shadcn items, ' + result.presetCount + ' themes'
  })
}

function checkTaste(root, data, approved, primitives, errors) {
  if (!data) return ''
  const { items } = readJson(root, components)
  const blocks = new Set(items.filter(item => item.kind === 'block').map(item => item.id))
  const report = message => errors.push('registry/taste-contracts.json: ' + message)
  let valid = 0
  for (const id of approved.keys()) {
    if (!Object.hasOwn(data.presets, id)) report('missing approved preset ' + id)
  }
  for (const [id, entry] of Object.entries(data.presets)) {
    const before = errors.length
    if (!approved.has(id)) report('unknown or unapproved preset ' + id)
    else if (entry.densityRhythm.level !== approved.get(id)) {
      report(id + '.densityRhythm.level: expected ' + approved.get(id) + ', got ' + entry.densityRhythm.level)
    }
    for (const [kind, available] of Object.entries({ blocks, primitives })) {
      for (const name of entry.recommendedPairs[kind]) {
        if (!available.has(name)) report(id + '.recommendedPairs.' + kind + ': unknown ' + name)
      }
    }
    if (errors.length === before) valid++
  }
  return 'taste ' + valid + '/' + approved.size
}

function checkEcosystem(root, approved, primitives, errors) {
  const preset = approved.has('PRO-02') ? 'PRO-02' : approved.keys().next().value
  const tokens = probe(root, 'export-tokens-formats.mjs', errors, ({ exportTokens }) => {
    const output = exportTokens({ preset, format: 'all', mode: 'both' })
    const dictionary = output?.['style-dictionary']
    const collection = output?.['figma-variables']?.collections?.[0]
    const formats = {
      'style-dictionary': ['light', 'dark'].every(mode => {
        const group = dictionary?.[mode]
        return group && typeof group === 'object' && !Array.isArray(group) && Object.keys(group).length
      }),
      'figma-variables': collection?.name === preset && Array.isArray(collection.variables) && collection.variables.length,
      'tailwind-v4': typeof output?.['tailwind-v4'] === 'string' && /^@theme\s*\{\s*--/.test(output['tailwind-v4']),
      scss: typeof output?.scss === 'string' && /^\$hub-[\w-]+:/.test(output.scss)
    }
    const invalid = Object.keys(formats).filter(key => !formats[key])
    if (invalid.length) throw new Error('Invalid ' + preset + ' output: ' + invalid.join(', '))
    return preset + ' (' + Object.keys(formats).length + ' token formats)'
  })
  const mcp = probe(root, 'mcp-server.mjs', errors, ({ createMcpHandler, readTasteContracts }) => {
    const handle = createMcpHandler({ root })
    function count(kind, valid) {
      const method = kind + '/list'
      const response = handle({ jsonrpc: '2.0', id: kind, method })
      const list = response?.result?.[kind]
      if (response?.error || !Array.isArray(list) || !list.length || !list.every(valid)) {
        throw new Error(method + ': ' + (response?.error?.message ?? 'missing or invalid declarations'))
      }
      return list.length
    }
    const named = entry => typeof entry?.name === 'string' && entry.name.trim()
    const tools = count('tools', tool => named(tool) && tool.inputSchema?.type === 'object')
    const resources = count('resources', resource => named(resource) && typeof resource.uri === 'string' && resource.uri.trim())
    const summary = 'MCP ' + tools + ' tools, ' + resources + ' resources'
    try {
      const taste = checkTaste(root, readTasteContracts(root), approved, primitives, errors)
      return taste ? summary + ', ' + taste : summary
    } catch (error) {
      errors.push(error.message)
      return summary
    }
  })
  return [tokens, mcp].filter(Boolean).join(', ')
}

/** Audit a trusted repository (defaults to this checkout) without writing or changing cwd. */
export function runDoctor({ root = repo } = {}) {
  const checks = []
  function check(id, inspect) {
    const errors = []
    let detail = ''
    try {
      detail = inspect(errors)
    } catch (error) {
      errors.push(error.message)
    }
    checks.push({ id, ok: errors.length === 0, detail, errors })
  }

  const pages = new Set()
  const approved = new Map()
  const primitives = new Set()
  check('presets', errors => checkPresets(root, pages, approved, errors))
  check('signatures', errors => checkSignatures(root, pages, errors))
  check('components', errors => checkComponents(root, approved, errors))
  check('primitives', errors => checkPrimitives(root, primitives, errors))
  check('registry', errors => checkRegistry(root, approved, errors))
  check('ecosystem', errors => checkEcosystem(root, approved, primitives, errors))
  const total = checks.length
  const passed = checks.filter(check => check.ok).length
  return { ok: passed === total, summary: { total, passed, failed: total - passed }, checks }
}

export function formatDoctorText({ ok, summary, checks }) {
  const lines = [`Hub doctor: ${ok ? 'PASS' : 'FAIL'} (${summary.passed}/${summary.total})`]
  for (const check of checks) {
    lines.push(`[${check.ok ? 'PASS' : 'FAIL'}] ${check.id}` + (check.detail ? ': ' + check.detail : ''))
    for (const error of check.errors) lines.push('  - ' + error)
  }
  return lines.join('\n')
}
