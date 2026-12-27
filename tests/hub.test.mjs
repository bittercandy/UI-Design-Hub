import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { build, combos, contrast, exportTheme, linearRGB, loadHub } from '../scripts/hub.mjs'

const root = resolve(import.meta.dirname, '..')
const read = name => readFileSync(join(root, name), 'utf8')
const registry = JSON.parse(read('registry/token-registry.json'))
const hub = loadHub()
const { catalog, sets } = hub
const axes = Object.keys(catalog.dimensions)
const ids = axis => catalog.dimensions[axis].map(d => d.id)
const presetIds = 'GOV-01 PRO-02 PRO-03 READ-04 READ-05 READ-06 DESK-07 DESK-08 CRE-09 CRE-10 DATA-11 DATA-12 A11Y-13 MOB-14 PRO-15 EDIT-16 FIN-17 SHOP-18 EDU-19 MED-20'.split(' ')

function cli(...args) {
  const { status, stdout, stderr } = spawnSync(process.execPath, ['scripts/hub.mjs', ...args], {
    cwd: root, encoding: 'utf8'
  })
  assert.equal(status, 0, stderr)
  assert.equal(stderr, '')
  return stdout
}

function sandbox(t) {
  mkdirSync(join(root, 'dist'), { recursive: true })
  const dir = mkdtempSync(join(root, 'dist', 'hub-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function scopes(css) {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({
    selector: selector.trim(),
    vars: Object.fromEntries([...body.matchAll(/^  (--[\w-]+): (.+);$/gm)].map(([, k, v]) => [k, v]))
  }))
}

test('DTCG 2025.10 resolver covers exactly the four axes, both modes and all 35 dimension files', () => {
  const resolver = JSON.parse(read('tokens/resolver.json'))
  assert.equal(resolver.version, '2025.10')
  assert.deepEqual(axes, ['palette', 'surface', 'density', 'typography'])
  assert.deepEqual(axes.map(k => ids(k).length), [10, 6, 3, 6])
  for (const k of [...axes, 'mode']) {
    const { contexts, default: fallback } = resolver.modifiers[k]
    assert.deepEqual(Object.keys(contexts), k === 'mode' ? ['light', 'dark'] : ids(k))
    assert.ok(Object.hasOwn(contexts, fallback))
    if (k !== 'mode') assert.deepEqual(Object.values(contexts).flat().map(r => r.$ref).sort(),
      readdirSync(join(root, 'tokens', k)).filter(f => f.endsWith('.tokens.json')).map(f => k + '/' + f).sort())
  }
})

test('registry ownership, base invariants and theme mappings', () => {
  const theme = read('templates/theme.css')
  assert.match(theme, /@theme inline/)
  const names = new Set(registry.tokens.map(t => t.css))
  for (const [, key] of theme.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(names.has(key), key)
  for (const { owner, css } of registry.tokens) {
    if (owner === 'palette') assert.ok(theme.includes('--color-' + css.slice(2) + ': var(' + css + ');'))
  }
  assert.equal(sets.base.vars['--base-touch-min'], '44px')
  assert.equal(sets.base.vars['--base-icon-stroke'], '1.75')
  assert.equal(sets.surface.flat.vars['--surface-shadow-md'], 'none')
  assert.equal(sets.surface.glass.vars['--surface-card-alpha'], '0.72')
  assert.equal(sets.surface.brutal.vars['--radius'], '0px')
  assert.match(theme, /--spacing: var\(--density-unit\)/)
})

test('OKLCH reference vectors for black, white, neutral gray and sRGB red', () => {
  const black = [0, 0, 0]
  assert.ok(Math.abs(contrast(black, [1, 0, 0]) - 21) < 1e-7)
  assert.ok(Math.abs(contrast(black, [0.5, 0, 0]) - 3.5) < 1e-7)
  assert.ok(Math.abs(contrast(black, [0.62795536, 0.25768331, 29.233885]) - 5.252) < 1e-5)
  assert.equal(contrast(black, black), 1)
})

// Independent CSS-side check via OKLab → XYZ D65 → sRGB and WCAG 2.2 decoding.
function wcag(css) {
  const [L, C, h] = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/.exec(css).slice(1).map(Number)
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180)
  const l = (L + .3963377774*a + .2158037573*b) ** 3
  const m = (L - .1055613458*a - .0638541728*b) ** 3
  const s = (L - .0894841775*a - 1.291485548*b) ** 3
  const x = 1.2268798734*l - .5578149966*m + .2813910502*s
  const y = -.0405757626*l + 1.1122868294*m - .0717110667*s
  const z = -.0763729497*l - .421493324*m + 1.5869240244*s
  const channels = [
    3.2409699419*x - 1.5373831776*y - .4986107603*z,
    -.9692436363*x + 1.8759675015*y + .0415550574*z,
    .0556300797*x - .2039769589*y + 1.0569715142*z
  ].map(c => c <= .0031308 ? 12.92*c : 1.055*c**(1/2.4) - .055)
  const [r, g, blue] = channels.map(c => c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4)
  return .2126*r + .7152*g + .0722*blue
}

test('all emitted palette scopes have identical keys and pass every contrast pair without rounding', t => {
  const blocks = scopes(build(hub)['showroom-themes.css'])
  const minima = { regular: Infinity, signal: Infinity }
  const names = registry.tokens.filter(t => t.owner === 'palette').map(t => t.css).sort()
  assert.ok(names.includes('--muted-foreground') && names.includes('--primary-foreground'))
  assert.equal(hub.contrasts.length, 840)
  for (const id of ids('palette')) {
    const pair = blocks.filter(b => b.selector.includes(`[data-palette="${id}"]`))
    assert.equal(pair.length, 2)
    for (const [i, mode] of catalog.modes.entries()) {
      const { vars, selector } = pair[i]
      assert.equal(selector.includes('.dark'), mode === 'dark')
      assert.deepEqual(Object.keys(vars).sort(), names)
      for (const key of names) {
        assert.match(vars[key], /^oklch\(/)
        const { components } = sets.palette[id][mode].semantic.color[key.slice(2)].$value
        if (components[1]) assert.ok(linearRGB(components).every(c => c > 0 && c < 1), id + key)
      }
      for (const row of hub.contrasts.filter(r => r.id === id && r.mode === mode)) {
        const x = wcag(vars[row.foreground]), y = wcag(vars[row.background])
        const ratio = (Math.max(x, y) + .05) / (Math.min(x, y) + .05)
        assert.ok(Math.abs(row.ratio - ratio) < .00001, id + ' ' + row.foreground + ' ' + ratio)
        assert.ok(ratio >= (id === 'signal' ? 7 : 4.5))
        const group = id === 'signal' ? 'signal' : 'regular'
        minima[group] = Math.min(minima[group], ratio)
      }
    }
  }
  t.diagnostic('840 checks, minimum ratios ' + JSON.stringify(minima))
})

test('20 approved baselines cover all options and all 190 distances are at least two', () => {
  assert.deepEqual(catalog.presets.map(p => p.id), presetIds)
  for (const k of axes) assert.deepEqual(new Set(catalog.presets.map(p => p.dims[k])), new Set(ids(k)))
  for (const [i, p] of catalog.presets.entries()) {
    assert.equal(p.status, 'approved')
    assert.ok(p.name && p.memoryPoint && p.scenes.length && p.keywords.negative.length)
    for (const q of catalog.presets.slice(0, i)) assert.ok(axes.filter(k => p.dims[k] !== q.dims[k]).length >= 2)
  }
})

test('combos CLI matches an independent R1–R4 filter for all 1080 tuples per mode', () => {
  for (const mode of catalog.modes) {
    const result = JSON.parse(cli('combos', '--valid', '--json', '--mode', mode))
    const raw = combos(hub, mode, false)
    assert.equal(raw.count, 1080)
    const expected = raw.combinations.filter(({ surface, typography, density, palette }) =>
      !(surface === 'glass' && mode !== 'dark' && !['ink-night', 'ocean-data'].includes(palette)) &&
      !(surface === 'brutal' && ['serif-reading', 'song-kai'].includes(typography)) &&
      !(palette === 'signal' && (density === 'compact' || !['flat', 'brutal'].includes(surface))) &&
      !(surface === 'paper' && palette === 'ocean-data'))
    assert.deepEqual(result.combinations, expected)
    assert.equal(result.count, mode === 'light' ? 794 : 920)
    assert.equal(new Set(expected.map(d => JSON.stringify(d))).size, result.count)
  }
  assert.match(cli('combos', '--valid'), /794\/1080/)
})

test('build emits deterministic catalog and independent dimension scopes', () => {
  cli('build')
  const css = read('dist/showroom-themes.css')
  assert.equal(css, build(hub)['showroom-themes.css'])
  assert.deepEqual(JSON.parse(read('dist/catalog.json')), catalog)
  assert.deepEqual(catalog.rules.map(rule => rule.id), ['R1','R2','R3','R4'])
  const blocks = scopes(css)
  assert.equal(blocks.length, 36)
  for (const k of axes.slice(1)) {
    for (const id of ids(k)) {
      const selector = `[data-${k === 'typography' ? 'typo' : k}="${id}"]`
      assert.deepEqual(blocks.find(b => b.selector === selector).vars, sets[k][id].vars)
    }
  }
})

test('20 exports preserve one theme, both modes, legacy fields, documentation and all digests', () => {
  for (const p of catalog.presets) {
    const files = exportTheme(hub, { preset: p.id })
    assert.deepEqual(files, exportTheme(hub, { preset: p.id }))
    const lock = JSON.parse(files['hub-lock.json'])
    assert.deepEqual(lock.dims, p.dims)
    assert.equal(lock.defaultMode, p.defaultMode)
    for (const name of ['tokens.css', 'theme.css', 'tokens.json', 'DESIGN.md']) {
      assert.equal(lock.sha256[name], createHash('sha256').update(files[name]).digest('hex'))
    }
    assert.equal(files['theme.css'], read('templates/theme.css'))
    const design = files['DESIGN.md']
    assert.ok(design.trimEnd().split('\n').length <= 250)
    assert.doesNotMatch(design, /{{|}}/)
    assert.ok(design.includes(lock.sha256['tokens.css']) && design.includes(p.memoryPoint))
    const { semantic, primitive, component } = JSON.parse(files['tokens.json'])
    const blocks = scopes(files['tokens.css'])
    assert.equal(blocks.length, 2)
    assert.deepEqual(Object.keys(blocks[0].vars), Object.keys(blocks[1].vars))
    for (const [i, mode] of catalog.modes.entries()) {
      const { vars } = blocks[i]
      const palette = sets.palette[p.dims.palette][mode]
      for (const [k, v] of Object.entries(palette.vars)) assert.equal(vars[k], v)
      for (const [, key] of Object.values(vars).join(' ').matchAll(/var\((--[\w-]+)\)/g)) assert.ok(key in vars)
      assert.equal(semantic[mode].bg, vars['--background'])
      assert.equal(semantic[mode].textPrimary, vars['--foreground'])
      assert.equal(semantic[mode].textSecondary, vars['--muted-foreground'])
      assert.equal(semantic[mode].brand, vars['--primary'])
      assert.equal(semantic[mode].highlight, vars['--brand'])
      assert.equal(component.button.minTouchTarget, '44px')
      assert.equal(primitive.radius.md, vars['--radius'])
      assert.equal(primitive.duration.hover, '120ms')
      if (mode === p.defaultMode) assert.deepEqual(semantic.color, palette.semantic.color)
    }
  }
})

test('CLI export honors every override, repeats byte-for-byte and leaves baseline unchanged', t => {
  const dir = sandbox(t)
  const flags = ['export', '--preset', 'READ-04', '--palette', 'graphite', '--surface', 'glass',
    '--density', 'comfortable', '--typography', 'mono-tech', '--mode', 'dark', '--to', dir]
  const snapshot = () => Object.fromEntries(readdirSync(dir).sort().map(f => [f, readFileSync(join(dir, f), 'utf8')]))
  cli(...flags)
  const files = snapshot()
  assert.deepEqual(Object.keys(files), ['DESIGN.md', 'hub-lock.json', 'theme.css', 'tokens.css', 'tokens.json'])
  cli(...flags)
  assert.deepEqual(snapshot(), files)
  const lock = JSON.parse(files['hub-lock.json'])
  assert.equal(lock.defaultMode, 'dark')
  assert.deepEqual(lock.dims, { palette: 'graphite', surface: 'glass', density: 'comfortable', typography: 'mono-tech' })
  assert.match(files['DESIGN.md'], /graphite × glass × comfortable × mono-tech/)
  // The original preset's guidance stays confined to the explicitly labelled reference section.
  const [theme, reference] = files['DESIGN.md'].split('### 1.1 预设审美契约（READ-04）')
  const [contract, rest] = reference.split('## 2. Token 用法速查')
  assert.doesNotMatch(theme + rest, /朱砂|宋体标题/)
  assert.match(contract, /自定义参数以本次导出的 tokens\.css 为准/)
  assert.match(contract, /朱砂色取自 brand/)
  assert.match(files['tokens.css'], /--surface-blur: 16px;/)
  assert.match(files['tokens.css'], /:root:where\(:not\(\.light\)\)/)
  assert.equal(JSON.parse(files['tokens.json']).semantic.density.row.$value.value, 44)
  assert.equal(catalog.presets[3].dims.palette, 'paper')
})

test('invalid rules, IDs, modes and flags fail before any output is created', t => {
  const dir = join(sandbox(t), 'invalid')
  for (const [reason, ...args] of [
    ['R1', 'GOV-01', '--surface', 'glass'],
    ['R2', 'READ-04', '--surface', 'brutal'],
    ['R3', 'A11Y-13', '--density', 'compact'],
    ['R3', 'A11Y-13', '--surface', 'soft'],
    ['R4', 'READ-04', '--palette', 'ocean-data'],
    ['Unknown preset', 'GOV-00'],
    ['Unknown mode', 'GOV-01', '--mode', 'auto'],
    ['Unknown surface', 'GOV-01', '--surface', 'constructor'],
    ['Unknown option', 'GOV-01', '--typo', 'humanist']
  ]) {
    const result = spawnSync(process.execPath, ['scripts/hub.mjs', 'export', '--preset', ...args, '--to', dir],
      { cwd: root, encoding: 'utf8' })
    assert.equal(result.status, 2)
    assert.ok(result.stderr.includes(reason), result.stderr)
    assert.equal(existsSync(dir), false)
  }
})
