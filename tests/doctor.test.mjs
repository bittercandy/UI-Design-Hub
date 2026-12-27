import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { appendFileSync, cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { formatDoctorText, runDoctor } from '../scripts/doctor.mjs'
import { loadHub } from '../scripts/hub.mjs'

const repo = resolve(import.meta.dirname, '..')
const signatures = 'showroom/src/signatures'
const registry = 'registry/components-registry.json'
const taste = 'registry/taste-contracts.json'
const builder = 'scripts/build-shadcn-registry.mjs'
const exporter = 'scripts/export-tokens-formats.mjs'
const server = 'scripts/mcp-server.mjs'
const craft = 'primitives/craft'
const gov = 'presets/GOV-01.preset.json'
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const ids = ['presets', 'signatures', 'components', 'primitives', 'registry', 'ecosystem']

// Use the real CLI in a private checkout with only the files it reads.
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'hub-doctor-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const path of ['scripts/hub.mjs', 'scripts/starter-html.mjs', 'scripts/doctor.mjs',
    builder, exporter, server, 'scripts/verify-invariants.mjs', 'templates/theme.css',
    'schemas/taste-contracts.v1.schema.json', 'tokens', 'registry', 'presets', signatures, craft]) {
    // Keep independent failure tests isolated when the optional registry ships.
    cpSync(join(repo, path), join(root, path), { recursive: true, filter: source => source !== join(repo, taste) })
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

function failure(root, ...expected) {
  const report = JSON.parse(cli(root, 1, '--json'))
  assert.equal(report.ok, false)
  assert.deepEqual(report.checks.map(check => check.id), ids)
  assert.deepEqual(report.summary, { total: ids.length, passed: ids.length - expected.length, failed: expected.length })
  const failed = report.checks.filter(check => !check.ok)
  assert.deepEqual(failed.map(check => check.id), expected)
  for (const check of failed) {
    assert.ok(check.errors.length && check.errors.every(message => typeof message === 'string' && message))
  }
  return failed[0].errors.join('\n')
}

test('doctor text CLI exits 0 and renders the same report as the API', () => {
  const output = cli(repo, 0)
  assert.match(output, /^Hub doctor: PASS \(6\/6\)\n/)
  for (const id of ids) assert.ok(output.includes('[PASS] ' + id + ': '))
  assert.equal(output, formatDoctorText(runDoctor()) + '\n')
})

test('doctor --json exits 0 with six successful checks and no text mixed in', () => {
  const report = JSON.parse(cli(repo, 0, '--json'))
  assert.deepEqual(Object.keys(report).sort(), ['checks', 'ok', 'summary'])
  assert.equal(report.ok, true)
  assert.deepEqual(report.summary, { total: 6, passed: 6, failed: 0 })
  assert.deepEqual(report.checks.map(c => c.id), ids)
  for (const check of report.checks) {
    assert.deepEqual(Object.keys(check).sort(), ['detail', 'errors', 'id', 'ok'])
    assert.equal(check.ok, true)
    assert.match(check.detail, /\S/)
    assert.deepEqual(check.errors, [])
  }
  assert.deepEqual(report, runDoctor())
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
  assert.match(failure(root, 'components', 'registry'), /compatiblePresets: expected a non-empty array/)
})

test('malformed registry JSON stays inside a structured failed check', t => {
  const root = fixture(t)
  writeFileSync(join(root, registry), '{')
  assert.ok(failure(root, 'components', 'registry').includes(registry))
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
  assert.deepEqual(report.checks.filter(c => !c.ok).map(c => c.id), ['presets', 'components', 'registry'])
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
  const count = readdirSync(join(root, craft)).filter(name => name.endsWith('.mjs') && name !== 'index.mjs').length
  const pairs = () => runDoctor({ root }).checks.find(check => check.id === 'primitives')
  assert.equal(pairs().detail, count + ' module pairs')
  appendFileSync(join(root, craft, 'index.mjs'), `
    /* export * from './ignored.mjs' */
    export * from "./new-module.mjs"
  `)
  writeFileSync(join(root, craft, 'new-module.mjs'), 'throw new Error("do not execute")')
  assert.equal(failure(root, 'primitives'), 'Missing primitive file: primitives/craft/new-module.css')
  writeFileSync(join(root, craft, 'new-module.css'), '')
  assert.deepEqual(pairs(), { id: 'primitives', ok: true, detail: (count + 1) + ' module pairs', errors: [] })
})

test('registry compiles all items and themes and ecosystem probes both APIs without writing files', t => {
  const root = fixture(t)
  const before = readdirSync(root, { recursive: true }).sort()
  const { checks } = runDoctor({ root })
  const details = Object.fromEntries(checks.map(check => [check.id, check.detail]))
  const items = read(join(root, registry)).items.length
  assert.equal(details.registry, items + ' shadcn items, ' + loadHub().catalog.presets.length + ' themes')
  assert.match(details.ecosystem, /PRO-02 \(4 token formats\), MCP [1-9]\d* tools, 6 resources$/)
  assert.deepEqual(readdirSync(root, { recursive: true }).sort(), before)
})

test('doctor CLI isolates malformed taste contracts in ecosystem and names the failing field', t => {
  const root = fixture(t)
  writeFileSync(join(root, taste), '{')
  assert.ok(failure(root, 'ecosystem').includes(taste))
  writeFileSync(join(root, taste), JSON.stringify({
    schemaVersion: 1, globalAntiPatterns: [{ id: 'A', rule: '禁止裸造' }],
    preflightPrompt: ['少于四行'], presets: {}, templates: {}
  }))
  assert.match(failure(root, 'ecosystem'), /taste-contracts\.json.*preflightPrompt/)
})

test('registry reports a non-buildable last item even with valid compatiblePresets', t => {
  const root = fixture(t)
  edit(root, registry, ({ items }) => { items.at(-1).snippet = ' ' })
  const id = read(join(root, registry)).items.at(-1).id
  assert.ok(failure(root, 'registry').includes('Invalid registry item: ' + id))
})

test('registry detects a missing endpoint even when the builder reports the expected counts', t => {
  const root = fixture(t)
  const names = read(join(root, registry)).items.map(item => item.id + '.json')
  const omitted = names.pop()
  const themes = loadHub().catalog.presets.map(p => 'theme-' + p.id.toLowerCase() + '.json')
  const result = { itemCount: names.length + 1, presetCount: themes.length, missing: [...names, ...themes] }
  writeFileSync(join(root, builder), `
    export function buildRegistryArtifacts() { throw new Error('unexpected write') }
    export function checkRegistryArtifacts() { return ${JSON.stringify(result)} }
  `)
  assert.equal(failure(root, 'registry'), 'Missing registry-item: ' + omitted)
})

test('missing builder also prevents MCP loading, without aborting the report', t => {
  const root = fixture(t)
  rmSync(join(root, builder))
  assert.ok(failure(root, 'registry', 'ecosystem').includes(builder))
  const ecosystem = runDoctor({ root }).checks.find(c => c.id === 'ecosystem')
  assert.ok(ecosystem.errors.some(message => message.includes(server)))
  assert.match(ecosystem.detail, /4 token formats/)
})

for (const script of [exporter, server]) {
  test('ecosystem contains import failures for ' + script, t => {
    const root = fixture(t)
    writeFileSync(join(root, script), 'throw new Error("load failed")')
    assert.ok(failure(root, 'ecosystem').includes(script + ': load failed'))
  })
}

test('ecosystem rejects incomplete token output and names the missing formats', t => {
  const root = fixture(t)
  writeFileSync(join(root, exporter), 'export const exportTokens = () => ({ scss: "" })')
  const message = failure(root, 'ecosystem')
  for (const format of ['style-dictionary', 'figma-variables', 'tailwind-v4', 'scss']) {
    assert.ok(message.includes(format))
  }
})

for (const kind of ['tools', 'resources']) {
  test('ecosystem rejects empty MCP ' + kind + ' even when the server loads', t => {
    const root = fixture(t)
    writeFileSync(join(root, server), `
      export function createMcpHandler() {
        const tools = [{ name: 'example', inputSchema: { type: 'object' } }]
        const resources = [{ name: 'example', uri: 'hub://example' }]
        ${kind}.length = 0
        return ({ id, method }) => ({ jsonrpc: '2.0', id,
          result: method === 'tools/list' ? { tools } : { resources }
        })
      }
    `)
    assert.ok(failure(root, 'ecosystem').includes(kind + '/list'))
  })
}

test('a broken Tailwind template does not hide a missing MCP server in the same checkout', t => {
  const root = fixture(t)
  writeFileSync(join(root, 'templates/theme.css'), '')
  rmSync(join(root, server))
  const message = failure(root, 'ecosystem')
  assert.match(message, /Missing @theme inline/)
  assert.ok(message.includes(server))
  assert.deepEqual(runDoctor({ root }), JSON.parse(cli(root, 1, '--json')))
})

test('a 4D distance below two fails inside the report, including for an alternate root', t => {
  const root = fixture(t)
  edit(root, gov, p => { p.dims.typography = 'mono-tech' })
  assert.match(failure(root, 'presets', 'registry', 'ecosystem'), /Insufficient preset distance: PRO-02 \/ GOV-01/)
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
  assert.match(failure(root, 'presets', 'registry', 'ecosystem'), /\.light .* 1 < /)
})

test('one bad token audit does not mask other independent failures', t => {
  const root = fixture(t)
  edit(root, gov, p => { p.dims.surface = 'unknown' })
  rmSync(join(root, signatures, 'GOV-01.tsx'))
  rmSync(join(root, craft, 'press.css'))
  const report = JSON.parse(cli(root, 1, '--json'))
  assert.deepEqual(report.summary, { total: 6, passed: 1, failed: 5 })
  assert.deepEqual(report.checks.filter(c => c.ok).map(c => c.id), ['components'])
  const text = formatDoctorText(report)
  assert.match(text, /Unknown surface unknown/)
  assert.match(text, /GOV-01\.tsx/)
  assert.match(text, /press\.css/)
})
