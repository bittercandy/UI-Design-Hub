import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { loadHub, themeVars } from '../scripts/hub.mjs'
import { synthesizeTheme } from '../scripts/synthesize-theme.mjs'

const hub = loadHub()
const modes = ['light', 'dark']
const tones = ['pure', 'warm-paper', 'cool-slate', 'deep-charcoal', 'deep-navy']
const chromas = ['muted', 'balanced', 'vivid']
const required = [
  ['--foreground', '--background', 7],
  ['--card-foreground', '--card', 7],
  ['--primary-foreground', '--primary', 4.5],
  ['--muted-foreground', '--background', 4.5],
  ['--secondary-foreground', '--secondary', 4.5],
]

// Parse the complete two-block grammar, not just a substring or a token count.
function parseCss(css, mode) {
  const match = /^:root\s*\{([^{}]+)\}\s*([^{}]+)\{([^{}]+)\}\s*$/.exec(css)
  assert.ok(match, 'expected two CSS blocks')
  assert.equal(match[2].trim(), mode === 'dark' ? ':root:where(:not(.light)),\n.dark' : '.dark')
  function parseBlock(body) {
    const declarations = body.trim().split(';')
    assert.equal(declarations.pop(), '')
    const result = {}
    for (const declaration of declarations) {
      const parts = /^(--[\w-]+):\s*([^;{}]+)$/.exec(declaration.trim())
      assert.ok(parts, declaration)
      const [, key, value] = parts
      assert.ok(value.trim() && !Object.hasOwn(result, key), key)
      result[key] = value
    }
    return result
  }
  return { light: parseBlock(match[1]), dark: parseBlock(match[3]) }
}

// Independent sRGB reference implementation using a byte lookup table.
const linear = Array.from({ length: 256 }, (_, byte) => {
  const c = byte / 255
  return byte <= 10 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
})
function luminance(css) {
  assert.match(css, /^#[0-9a-f]{6}$/i)
  const [r, g, b] = css.slice(1).match(/../g).map(byte => linear[parseInt(byte, 16)])
  return (2126 * r + 7152 * g + 722 * b) / 10000
}

test('defaults, mode-specific surface and full Hub token vocabulary', () => {
  const theme = synthesizeTheme()
  assert.deepEqual(theme.options, {
    hue: 220, chroma: 'balanced', surfaceTone: 'pure', mode: 'light', density: 'comfortable',
    radius: 'balanced', typography: 'modern-sans', maxShowpiece: 1, intent: '突出页面主题与首要操作',
  })
  assert.equal(synthesizeTheme({ mode: 'dark' }).options.surfaceTone, 'deep-charcoal')
  for (const mode of modes) {
    const vars = theme.tokens[mode]
    const reference = themeVars(hub, hub.catalog.presets[0].dims, mode)
    assert.deepEqual(Object.keys(vars).sort(), Object.keys(reference).sort())
    for (const value of Object.values(vars)) {
      assert.equal(typeof value, 'string')
      assert.doesNotMatch(value, /undefined|NaN|Infinity|url\(|@import/)
      for (const [, key] of value.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(vars[key], key)
    }
    assert.deepEqual({ ...vars, ...hub.sets.base.vars }, vars)
  }
  assert.equal(new Set(tones.map(surfaceTone => synthesizeTheme({ surfaceTone }).tokens.light['--background'])).size, 5)
  assert.equal(new Set(chromas.map(chroma => synthesizeTheme({ chroma }).tokens.light['--primary'])).size, 3)
  assert.deepEqual(synthesizeTheme({ hue: 0 }).tokens, synthesizeTheme({ hue: 360 }).tokens)
})

const registered = hub.contrasts.filter(row => row.id === 'graphite' && row.mode === 'light')
for (const surfaceTone of tones) {
  test(surfaceTone + ' · WCAG from CSS, 0..360 by 10° including 50/180/310, every chroma and mode', () => {
    for (let hue = 0; hue <= 360; hue += 10) {
      for (const chroma of chromas) {
        for (const mode of modes) {
          const theme = synthesizeTheme({ hue, chroma, surfaceTone, mode })
          const parsed = parseCss(theme.tokensCss, mode)
          assert.deepEqual(parsed, theme.tokens)
          for (const scope of modes) {
            const label = [surfaceTone, hue, chroma, mode, scope].join('/')
            const vars = parsed[scope]
            const y = {}
            function ratio(fg, bg) {
              const a = y[fg] ??= luminance(vars[fg])
              const b = y[bg] ??= luminance(vars[bg])
              return a > b ? (a + 0.05) / (b + 0.05) : (b + 0.05) / (a + 0.05)
            }
            const rows = theme.contrastAudit[scope]
            assert.equal(rows.length, required.length)
            for (const [fg, bg, minimum] of required) {
              const actual = ratio(fg, bg)
              const row = rows.find(r => r.foreground === fg && r.background === bg)
              assert.ok(actual >= minimum, label + ' ' + fg + '/' + bg + ' ' + actual)
              assert.equal(row.threshold, minimum)
              assert.equal(row.passed, true)
              assert.ok(Math.abs(row.ratio - actual) < 1e-12, label + ' ' + fg)
            }
            for (const { foreground, background, required } of registered) {
              assert.ok(ratio(foreground, background) >= required, label + ' ' + foreground + '/' + background)
            }
            assert.equal(y['--background'] > y['--foreground'], scope === 'light')
          }
        }
      }
    }
  })
}

test('density and font scales match Hub sources, radius and contract follow options', () => {
  const typographyIds = {
    'editorial-serif': 'serif-reading', 'modern-sans': 'neutral-sans',
    'technical-mono': 'mono-tech', 'display-brand': 'display-grotesk',
  }
  for (const [typography, id] of Object.entries(typographyIds)) {
    for (const density of ['compact', 'comfortable', 'spacious']) {
      for (const [radius, size] of Object.entries({ sharp: '0px', balanced: '8px', soft: '16px' })) {
        const { tokens, tasteContract: taste } = synthesizeTheme({ typography, density, radius })
        for (const vars of Object.values(tokens)) {
          assert.equal(vars['--radius'], size)
          const expected = { ...hub.sets.typography[id].vars, ...hub.sets.density[density].vars }
          for (const [key, value] of Object.entries(expected)) assert.equal(vars[key], value, key)
          assert.equal(taste.typeAndContrastAnchors.bodyScale, vars['--density-text-base'] + ' / ' + vars['--density-leading'])
        }
        assert.equal(taste.densityRhythm.level, density)
        assert.ok(taste.densityRhythm.whitespace && taste.densityRhythm.singleScreenFocus)
        assert.equal(taste.typeAndContrastAnchors.minContrastAA, 4.5)
        assert.equal(taste.maxShowpiecePerPage, density === 'compact' ? 0 : 1)
        assert.ok(taste.antiPatterns.length >= 2)
      }
    }
  }
})

test('brief uses selected colors, explicit showpiece budget and single-line intent, never injects CSS', () => {
  const intent = ' 温暖胶片感\r\n独立画廊\u2028} .bad { '
  for (const mode of modes) {
    for (const maxShowpiece of [0, 1, 2]) {
      const config = { mode, maxShowpiece, density: 'compact', intent }
      const { preflightBrief: brief, tasteContract: taste, tokens, tokensCss } = synthesizeTheme(config)
      assert.equal(taste.intent, '温暖胶片感 独立画廊 } .bad {')
      assert.equal(taste.maxShowpiecePerPage, maxShowpiece)
      assert.equal(taste.typeAndContrastAnchors.maxShowpiecePerPage, maxShowpiece)
      assert.equal(brief.lines.length, 4)
      assert.deepEqual(brief.markdown.split('\n'), brief.lines)
      brief.lines.forEach((line, i) => assert.ok(line.startsWith((i + 1) + '. ')))
      assert.ok(brief.lines[0].includes(tokens[mode]['--background']))
      assert.ok(brief.lines[0].includes(tokens[mode]['--primary']))
      assert.ok(brief.lines[2].includes(taste.intent))
      assert.ok(brief.lines[3].includes(maxShowpiece + ' 项'))
      assert.doesNotMatch(tokensCss, /\.bad/)
    }
  }
})

test('deterministic, fresh outputs, no mutation of input or shared state', () => {
  const options = Object.freeze({ hue: 28.75, chroma: 'muted', surfaceTone: 'warm-paper', intent: '温暖胶片感独立画廊' })
  const first = synthesizeTheme(options)
  const bytes = JSON.stringify(first)
  first.tokens.light['--primary'] = 'changed'
  first.tasteContract.antiPatterns.pop()
  first.contrastAudit.dark[0].passed = false
  assert.equal(JSON.stringify(synthesizeTheme(options)), bytes)
  assert.equal(JSON.stringify(synthesizeTheme(Object.fromEntries(Object.entries(options).reverse()))), bytes)
})

test('invalid API values identify the offending option', () => {
  for (const invalid of [null, 1, [], 'light']) assert.throws(() => synthesizeTheme(invalid), /options/)
  const invalid = {
    hue: [null, '0', -0.1, 360.01, NaN, Infinity], chroma: ['neon', 'toString'],
    surfaceTone: ['__proto__', 'warm'], mode: ['auto', null], density: ['regular'],
    radius: [2, 'round'], typography: ['serif'], intent: ['', '  ', false],
    maxShowpiece: [-1, 3, 0.5, '1', null], typo: ['x'],
  }
  for (const [name, values] of Object.entries(invalid)) {
    for (const value of values) assert.throws(() => synthesizeTheme({ [name]: value }), new RegExp(name))
  }
})

const script = join(import.meta.dirname, '../scripts/synthesize-theme.mjs')
function cli(args, status = 0) {
  const result = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' })
  assert.equal(result.status, status, args.join(' ') + ' ' + result.stderr)
  if (status === 0) assert.equal(result.stderr, '')
  else {
    assert.equal(result.stdout, '')
    assert.match(result.stderr, /^synthesize-theme: .+/)
  }
  return result.stdout
}

test('CLI matches API byte-for-byte for JSON, CSS, and default brief', () => {
  const intent = '温暖胶片感独立画廊'
  const args = ['--hue', '28.5', '--surface', 'warm-paper', '--mode', 'dark', '--density', 'spacious',
    '--radius', 'balanced', '--typography', 'editorial-serif', '--chroma', 'muted', '--intent', intent, '--max-showpiece', '2']
  const expected = synthesizeTheme({ hue: 28.5, surfaceTone: 'warm-paper', mode: 'dark', density: 'spacious',
    radius: 'balanced', typography: 'editorial-serif', chroma: 'muted', intent, maxShowpiece: 2 })
  const json = cli([...args, '--json'])
  assert.deepEqual(JSON.parse(json), expected)
  assert.equal(cli([...args, '--json']), json)
  assert.equal(cli([...args, '--css']), expected.tokensCss)
  assert.equal(cli(args), expected.preflightBrief.markdown + '\n')
  assert.equal(cli(['--css']), synthesizeTheme().tokensCss)
})

test('CLI rejects missing/unknown/ambiguous flags and bad values with stderr + exit 2', () => {
  for (const args of [
    ['--hue'], ['--hue', ''], ['--hue', '12foo'], ['--hue', '361'], ['--mode', 'auto'],
    ['--surface', 'stone'], ['--max-showpiece', '3'], ['--json', '--css'], ['--typo'], ['extra'],
  ]) cli(args, 2)
})
