import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { exportTheme, loadHub } from '../scripts/hub.mjs'
import { renderStarterHtml } from '../scripts/starter-html.mjs'
import { verify } from '../scripts/verify-invariants.mjs'

const hub = loadHub()
const original = ['tokens.css', 'theme.css', 'tokens.json', 'DESIGN.md', 'hub-lock.json']

function sandbox(t) {
  const dir = mkdtempSync(join(tmpdir(), 'hub-starter-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function cli(t, preset, flags = [], destination = '--to') {
  const dir = sandbox(t)
  const result = spawnSync(process.execPath, [
    join(import.meta.dirname, '../scripts/hub.mjs'), 'export', '--preset', preset, destination, dir, ...flags
  ], { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  const files = Object.fromEntries(readdirSync(dir).map(name => [name, readFileSync(join(dir, name), 'utf8')]))
  assert.deepEqual(result.stdout.trim().split(', ').sort(), Object.keys(files).sort())
  return files
}

function embeddedCss(html) {
  const match = html.match(/<link rel="stylesheet" href="data:text\/css;base64,([A-Za-z0-9+/=]+)">/)
  assert.ok(match, 'expected a self-contained CSS sheet')
  return Buffer.from(match[1], 'base64').toString('utf8')
}

test('default CLI export still writes and reports only the five original files', t => {
  const files = cli(t, 'GOV-01')
  assert.deepEqual(Object.keys(files).sort(), [...original].sort())
  assert.deepEqual(files, exportTheme(hub, { preset: 'GOV-01', starter: false }))
  assert.ok(!('starter.html' in JSON.parse(files['hub-lock.json']).sha256))
})

test('the original 15 presets retain deterministic export bytes (TASK-135 taste contract baseline)', () => {
  const digest = createHash('sha256')
  const ids = 'GOV-01 PRO-02 PRO-03 READ-04 READ-05 READ-06 DESK-07 DESK-08 CRE-09 CRE-10 DATA-11 DATA-12 A11Y-13 MOB-14 PRO-15'
  for (const id of ids.split(' ')) {
    digest.update(JSON.stringify(exportTheme(hub, { preset: id })))
  }
  assert.equal(digest.digest('hex'), '7ccfe82d4eefb2b4eee9e1ce0ae87a27bde240de8023179570badd9f7e044fe8')
})

for (const [id, mode] of [['GOV-01', 'light'], ['READ-05', 'dark'], ['READ-04', 'light'], ['DATA-11', 'dark']]) {
  test(`--starter exports standalone ${id} in its default ${mode} mode`, t => {
    const files = cli(t, id, ['--starter'])
    assert.deepEqual(Object.keys(files).sort(), [...original, 'starter.html'].sort())
    const html = files['starter.html']
    assert.match(html, /^<!doctype html>\n<html lang="zh-CN"/)
    assert.ok(html.includes(`class="${mode}" data-mode="${mode}" data-preset="${id}"`))
    assert.match(html, /<meta charset="utf-8">/)
    assert.match(html, /<main>[\s\S]+<article>[\s\S]+<form\b[\s\S]+<\/main>/)
    assert.match(html, /<script>[\s\S]+addEventListener\('click'[\s\S]+<\/script>\s*<\/body>\s*<\/html>\s*$/)
    assert.match(html, /@media \(prefers-reduced-motion: reduce\)[^@]*transition: none; transform: none;/)
    assert.doesNotMatch(html, /(?:src|href)\s*=\s*["'](?!data:)|https?:\/\/|@import|fetch\(/i)
    assert.doesNotMatch(html, /#[a-f\d]{3,8}\b|\b(?:oklch|rgba?|hsla?)\(/i)
    assert.equal(embeddedCss(html), files['tokens.css'])
    const css = files['tokens.css']
    assert.doesNotMatch(css, /@import/i)
    // Consume the entire quoted SVG data URL, including its internal filter reference.
    for (const [, , url] of css.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/gi)) {
      assert.match(url, /^data:/)
    }
  })
}

test('starter digest is the only lock change and covers the exact saved HTML', t => {
  const files = cli(t, 'PRO-02', ['--starter', '--components', 'button-group', '--blocks', 'block-hero-cta'], '--out')
  const plain = exportTheme(hub, { preset: 'PRO-02', components: 'button-group', blocks: 'block-hero-cta' })
  const lock = JSON.parse(files['hub-lock.json'])
  assert.equal(lock.sha256['starter.html'], createHash('sha256').update(files['starter.html']).digest('hex'))
  delete lock.sha256['starter.html']
  assert.deepEqual(lock, JSON.parse(plain['hub-lock.json']))
  for (const name of Object.keys(lock.sha256)) assert.equal(files[name], plain[name])
})

test('mode and dimension overrides drive the sample, including the dark-first selector', t => {
  const files = cli(t, 'GOV-01', ['--mode', 'dark', '--density', 'comfortable', '--surface', 'paper', '--starter'])
  const html = files['starter.html']
  assert.match(html, /class="dark" data-mode="dark"/)
  assert.match(html, /data-palette="civic" data-surface="paper" data-density="comfortable" data-typo="neutral-sans"/)
  assert.match(html, /<dt>密度<\/dt><dd>comfortable<\/dd>/)
  assert.match(embeddedCss(html), /:root:where\(:not\(\.light\)\)/)
  assert.equal(embeddedCss(html), files['tokens.css'])
})

for (const preset of ['GOV-01', 'READ-05']) {
  test(`${preset} toggles both ways and keeps the accessible state in sync`, () => {
    const html = exportTheme(hub, { preset, starter: true })['starter.html']
    const mode = html.match(/data-mode="(light|dark)"/)[1]
    const classes = new Set([mode])
    const root = {
      dataset: { mode },
      classList: { toggle: (name, active) => active ? classes.add(name) : classes.delete(name) }
    }
    const button = new EventTarget()
    const attrs = { 'aria-pressed': html.match(/aria-pressed="(true|false)"/)[1] }
    button.setAttribute = (key, value) => { attrs[key] = value }
    const document = { documentElement: root, getElementById: id => id === 'toggle-mode' && button }
    runInNewContext(html.match(/<script>([\s\S]+?)<\/script>/)[1], { document })
    assert.equal(attrs['aria-pressed'], String(mode === 'dark'))
    for (const expected of [mode === 'dark' ? 'light' : 'dark', mode]) {
      button.dispatchEvent(new Event('click'))
      assert.deepEqual([...classes], [expected])
      assert.equal(root.dataset.mode, expected)
      assert.equal(attrs['aria-pressed'], String(expected === 'dark'))
    }
  })
}

test('renderer escapes preset and dimension text, keeping stylesheet content isolated', () => {
  const unsafe = '"><script>alert(1)</script>&'
  const preset = { ...hub.catalog.presets[0], id: unsafe, name: unsafe }
  const tokensCss = '/* </style><script>alert(1)</script> */'
  const hubMeta = { dims: { ...preset.dims, typography: unsafe } }
  const html = renderStarterHtml({ preset, mode: 'light', tokensCss, hubMeta })
  assert.match(html, /&quot;&gt;&lt;script&gt;alert\(1\)&lt;\/script&gt;&amp;/)
  assert.doesNotMatch(html, /<script>alert/)
  assert.equal(embeddedCss(html), tokensCss)
})

test('invalid mode, unknown preset and incompatible combinations are rejected', () => {
  assert.throws(() => renderStarterHtml({ mode: 'auto' }), /Unknown mode/)
  assert.throws(() => exportTheme(hub, { preset: 'missing', starter: true }), /Unknown preset/)
  assert.throws(() => exportTheme(hub, { preset: 'GOV-01', surface: 'glass', starter: true }), /R1/)
})

test('every preset passes verify-invariants with its real lock, tokens and starter.html', t => {
  const dir = sandbox(t)
  for (const { id } of hub.catalog.presets) {
    const files = exportTheme(hub, { preset: id, starter: true })
    for (const [name, data] of Object.entries(files)) writeFileSync(join(dir, name), data)
    const report = verify({ target: dir, files: ['starter.html'] })
    assert.equal(report.context.preset, id)
    assert.equal(report.summary.filesScanned, 1)
    assert.equal(report.summary.errors, 0, id + ': ' + JSON.stringify(report.violations.slice(0, 2)))
    assert.equal(report.exitCode, 0)
  }
})
