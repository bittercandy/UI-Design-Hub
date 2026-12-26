import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { loadHub, loadHubFrom } from './hub.mjs'

const repo = resolve(import.meta.dirname, '..')
const signatures = 'showroom/src/signatures'
const components = 'registry/components-registry.json'
const craft = 'primitives/craft'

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
        approved.add(id)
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

function checkPrimitives(root, errors) {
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
    for (const ext of ['mjs', 'css']) {
      if (!names.has(name + '.' + ext)) errors.push(`Missing primitive file: ${craft}/${name}.${ext}`)
    }
  }
  return `${modules.size} module pairs`
}

/** Audit a repository (defaults to this checkout) without writing or changing cwd. */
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
  const approved = new Set()
  check('presets', errors => checkPresets(root, pages, approved, errors))
  check('signatures', errors => checkSignatures(root, pages, errors))
  check('components', errors => checkComponents(root, approved, errors))
  check('primitives', errors => checkPrimitives(root, errors))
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
