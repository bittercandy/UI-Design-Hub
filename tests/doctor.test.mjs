import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { formatDoctorText, runDoctor } from '../scripts/doctor.mjs'
import { loadHub } from '../scripts/hub.mjs'

const repo = resolve(import.meta.dirname, '..')
const signatures = 'showroom/src/signatures'
const registry = 'registry/components-registry.json'
const craft = 'primitives/craft'
const gov = 'presets/GOV-01.preset.json'
const read = path => JSON.parse(readFileSync(path, 'utf8'))

// Use the real CLI in a private checkout with only the files it reads.
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'hub-doctor-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const path of ['scripts/hub.mjs', 'scripts/starter-html.mjs', 'scripts/doctor.mjs',
    'tokens', 'registry', 'presets', signatures, craft]) {
    cpSync(join(repo, path), join(root, path), { recursive: true })
  }
  return root
}

function edit(root, path, change) {
  const file = join(root, path)
  const data = read(file)
  change(data)
  writeFileSync(file, JSON.stringify(data))
}

function cli(root, expected, ...args) {
  const result = spawnSync(process.execPath, ['scripts/hub.mjs', 'doctor', ...args], {
    cwd: root, encoding: 'utf8'
  })
  assert.ifError(result.error)
  assert.equal(result.status, expected, result.stderr || result.stdout)
  assert.equal(result.stderr, '')
  return result.stdout
}

function failure(root, id) {
  const report = JSON.parse(cli(root, 1, '--json'))
  assert.equal(report.ok, false)
  assert.equal(report.summary.failed, 1)
  const failed = report.checks.filter(check => !check.ok)
  assert.deepEqual(failed.map(check => check.id), [id])
  return failed[0].errors.join('\n')
}

test('doctor text CLI exits 0 and renders the same report as the API', () => {
  const output = cli(repo, 0)
  assert.match(output, /Hub doctor: PASS/)
  assert.equal(output, formatDoctorText(runDoctor()) + '\n')
})

test('doctor --json exits 0 with four successful checks and no text mixed in', () => {
  const report = JSON.parse(cli(repo, 0, '--json'))
  assert.equal(report.ok, true)
  assert.deepEqual(report.summary, { total: 4, passed: 4, failed: 0 })
  assert.deepEqual(report.checks.map(c => c.id), ['presets', 'signatures', 'components', 'primitives'])
  for (const check of report.checks) {
    assert.ok(check.ok)
    assert.deepEqual(check.errors, [])
  }
})

test('counts come from the catalog, contrast audit and all unordered pairs', () => {
  const { catalog, contrasts } = loadHub()
  const n = catalog.presets.length
  const detail = runDoctor().checks.find(c => c.id === 'presets').detail
  assert.ok(detail.includes(`${n} presets`))
  assert.ok(detail.includes(`${contrasts.length} contrasts`))
  assert.ok(detail.includes(`${n * (n - 1) / 2} 4D distances`))
})

test('a smaller consistent repository passes without counting staged pages', t => {
  const root = fixture(t)
  rmSync(join(root, gov))
  rmSync(join(root, signatures, 'GOV-01.tsx'))
  edit(root, registry, ({ items }) => {
    for (const item of items) item.compatiblePresets = item.compatiblePresets.filter(id => id !== 'GOV-01')
  })
  const report = runDoctor({ root })
  assert.ok(report.ok, formatDoctorText(report))
  assert.ok(formatDoctorText(report).includes(`${loadHub().catalog.presets.length - 1} presets`))
  assert.deepEqual(report, JSON.parse(cli(root, 0, '--json')))
})

test('missing signature names the exact file in both failure formats', t => {
  const root = fixture(t)
  rmSync(join(root, signatures, 'GOV-01.tsx'))
  const message = failure(root, 'signatures')
  assert.match(message, /Missing signature: showroom\/src\/signatures\/GOV-01\.tsx/)
  assert.ok(cli(root, 1).includes(message))
})

test('orphan signature is reported even when it has a non-preset filename', t => {
  const root = fixture(t)
  writeFileSync(join(root, signatures, 'leftover.tsx'), '')
  assert.match(failure(root, 'signatures'), /Orphan signature: .*leftover\.tsx/)
})

test('invalid compatiblePresets reference reports both the component and the preset', t => {
  const root = fixture(t)
  edit(root, registry, ({ items }) => items.at(-1).compatiblePresets.push('UNKNOWN-99'))
  const id = read(join(root, registry)).items.at(-1).id
  const message = failure(root, 'components')
  assert.ok(message.includes(id + '.compatiblePresets'))
  assert.match(message, /UNKNOWN-99/)
})

test('missing compatiblePresets is not treated as an empty success', t => {
  const root = fixture(t)
  edit(root, registry, ({ items }) => { delete items[0].compatiblePresets })
  assert.match(failure(root, 'components'), /compatiblePresets: expected a non-empty array/)
})

test('malformed registry JSON stays inside a structured failed check', t => {
  const root = fixture(t)
  writeFileSync(join(root, registry), '{')
  assert.ok(failure(root, 'components').includes(registry))
})

test('a broken preset does not turn the remaining signatures into orphans', t => {
  const root = fixture(t)
  writeFileSync(join(root, gov), '{')
  const report = JSON.parse(cli(root, 1, '--json'))
  assert.ok(report.checks.find(c => c.id === 'signatures').ok)
  assert.ok(report.checks.find(c => c.id === 'presets').errors.some(message => message.includes(gov)))
  assert.doesNotMatch(formatDoctorText(report), /unapproved preset "PRO-02"/)
})

test('a preset without approval cannot authorize component references', t => {
  const root = fixture(t)
  edit(root, gov, preset => { preset.status = 'candidate' })
  const report = JSON.parse(cli(root, 1, '--json'))
  assert.deepEqual(report.checks.filter(c => !c.ok).map(c => c.id), ['presets', 'components'])
  assert.match(formatDoctorText(report), /compatiblePresets: .*GOV-01/)
})

for (const file of ['press.css', 'disclosure.mjs']) {
  test(`missing primitive ${file} is identified once per module`, t => {
    const root = fixture(t)
    rmSync(join(root, craft, file))
    assert.equal(failure(root, 'primitives'), `Missing primitive file: ${craft}/${file}`)
  })
}

test('new barrel exports are audited without executing them or reading commented exports', t => {
  const root = fixture(t)
  appendFileSync(join(root, craft, 'index.mjs'), `
    /* export * from './ignored.mjs' */
    export * from "./new-module.mjs"
  `)
  writeFileSync(join(root, craft, 'new-module.mjs'), 'throw new Error("do not execute")')
  assert.equal(failure(root, 'primitives'), 'Missing primitive file: primitives/craft/new-module.css')
})

test('a 4D distance below two fails inside the report, including for an alternate root', t => {
  const root = fixture(t)
  edit(root, gov, p => { p.dims.typography = 'mono-tech' })
  assert.match(failure(root, 'presets'), /Insufficient preset distance: PRO-02 \/ GOV-01/)
  assert.deepEqual(runDoctor({ root }), JSON.parse(cli(root, 1, '--json')))
})

test('R1 is enforced in light mode even for a dark default', t => {
  const root = fixture(t)
  edit(root, gov, p => {
    p.defaultMode = 'dark'
    p.dims.surface = 'glass'
  })
  assert.match(failure(root, 'presets'), /GOV-01\.light: R1/)
})

test('removing a required compatibility rule fails the audit', t => {
  const root = fixture(t)
  edit(root, 'registry/compat-rules.json', data => { data.rules = data.rules.filter(r => r.id !== 'R4') })
  assert.match(failure(root, 'presets'), /Missing rule: R4/)
})

test('an additional failing registered contrast pair produces exit 1 with details', t => {
  const root = fixture(t)
  edit(root, 'registry/token-registry.json', ({ contrastPairs }) => {
    const { foreground } = contrastPairs[0]
    contrastPairs.push({ foreground, background: foreground, min: 4.5 })
  })
  assert.match(failure(root, 'presets'), /\.light .* 1 < /)
})

test('one bad token audit does not mask other independent failures', t => {
  const root = fixture(t)
  edit(root, gov, p => { p.dims.surface = 'unknown' })
  rmSync(join(root, signatures, 'GOV-01.tsx'))
  rmSync(join(root, craft, 'press.css'))
  const report = JSON.parse(cli(root, 1, '--json'))
  assert.deepEqual(report.summary, { total: 4, passed: 1, failed: 3 })
  const text = formatDoctorText(report)
  assert.match(text, /Unknown surface unknown/)
  assert.match(text, /GOV-01\.tsx/)
  assert.match(text, /press\.css/)
})
