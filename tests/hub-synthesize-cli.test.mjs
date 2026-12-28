import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { synthesizeTheme } from '../scripts/synthesize-theme.mjs'

const hub = join(import.meta.dirname, '../scripts/hub.mjs')
const warm = ['synthesize', '--hue', '28', '--surface', 'warm-paper']

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'hub-synthesize-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  function run(status, ...args) {
    const result = spawnSync(process.execPath, [hub, ...args], { cwd, encoding: 'utf8', timeout: 10000 })
    assert.ifError(result.error)
    assert.equal(result.status, status, args.join(' ') + '\n' + result.stderr)
    return result
  }
  return { cwd, run }
}

test('synthesize prints engine JSON, CSS or the four-line brief', t => {
  const { run } = fixture(t)
  const theme = synthesizeTheme({ hue: 28, surfaceTone: 'warm-paper' })
  assert.deepEqual(JSON.parse(run(0, ...warm, '--json').stdout), theme)
  assert.equal(run(0, ...warm, '--css').stdout, theme.tokensCss)
  assert.deepEqual(run(0, ...warm).stdout.trimEnd().split('\n'), theme.preflightBrief.lines)
})

test('synthesize --out writes both modes and a compact design contract for the selected options', t => {
  const { cwd, run } = fixture(t)
  const dir = join(cwd, 'my theme')
  const { stdout } = run(0, ...warm, '--mode', 'dark', '--density', 'spacious', '--radius', 'sharp',
    '--typography', 'editorial-serif', '--chroma', 'muted', '--max-showpiece', '0', '--intent', '专注阅读', '--out', dir)
  const theme = synthesizeTheme({ hue: 28, surfaceTone: 'warm-paper', mode: 'dark', density: 'spacious',
    radius: 'sharp', typography: 'editorial-serif', chroma: 'muted', maxShowpiece: 0, intent: '专注阅读' })
  assert.deepEqual(readdirSync(dir).sort(), ['DESIGN.md', 'tokens.css'])
  for (const file of readdirSync(dir)) assert.ok(stdout.includes(join(dir, file)))
  assert.equal(readFileSync(join(dir, 'tokens.css'), 'utf8'), theme.tokensCss)
  const design = readFileSync(join(dir, 'DESIGN.md'), 'utf8')
  assert.ok(design.split('\n').length <= 250)
  assert.ok(design.includes(theme.preflightBrief.markdown))
  assert.ok(design.includes(JSON.stringify(theme.tasteContract, null, 2)))
  assert.match(design, /WCAG 2\.1/)
  for (const [mode, rows] of Object.entries(theme.contrastAudit)) {
    for (const row of rows) {
      assert.ok(design.includes([mode, row.foreground, row.background, row.ratio.toFixed(2) + ':1', row.threshold + ':1', 'PASS'].join(' | ')))
    }
  }
  const registry = JSON.parse(readFileSync(join(import.meta.dirname, '../registry/taste-contracts.json'), 'utf8'))
  for (const { id, rule } of registry.globalAntiPatterns) assert.ok(design.includes(id + ' ' + rule))
})

test('--to resolves relative to the caller and keeps JSON parseable', t => {
  const { cwd, run } = fixture(t)
  const { stdout, stderr } = run(0, ...warm, '--to', 'theme', '--json')
  assert.equal(readFileSync(join(cwd, 'theme/tokens.css'), 'utf8'), JSON.parse(stdout).tokensCss)
  assert.match(stderr, /DESIGN\.md/)
})

test('invalid options exit 2 before creating output', t => {
  const { cwd, run } = fixture(t)
  for (const args of [['--hue', '361'], ['--hue', ''], ['--surface', 'unknown'], ['--max-showpiece', '1.5'],
    ['--css', '--json'], ['--to', 'other'], ['--unknown'], ['--intent']]) {
    const { stdout, stderr } = run(2, 'synthesize', '--out', 'theme', ...args)
    assert.equal(stdout, '')
    assert.match(stderr, /^hub: .+/)
  }
  assert.deepEqual(readdirSync(cwd), [])
})

test('audit passes freeform, zero Showpiece limit and Markdown to the scanner', t => {
  const { cwd, run } = fixture(t)
  writeFileSync(join(cwd, 'page.tsx'), '<SpotlightCard style={{color:"#abc"}} />')
  const { stdout } = run(1, 'audit', '--freeform', '--max-showpiece', '0', '--markdown', '--files', 'page.tsx')
  assert.match(stdout, /^## 审美审计报告/)
  assert.match(stdout, /freeform.*Showpiece 上限 0/)
  assert.match(stdout, /AP-07/)
  assert.match(stdout, /AP-08/)
})

test('help includes synthesis and freeform audit examples', t => {
  const { stdout } = fixture(t).run(0, '--help')
  assert.match(stdout, /hub\.mjs synthesize .*--out/)
  assert.match(stdout, /hub\.mjs audit --freeform --max-showpiece 0 --markdown/)
})
