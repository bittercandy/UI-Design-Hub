import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { renderStarterHtml } from './starter-html.mjs'

const root = resolve(import.meta.dirname, '..')
const read = path => readFileSync(join(root, path), 'utf8')
const json = path => JSON.parse(read(path))
const stringify = data => JSON.stringify(data, null, 2) + '\n'
const hash = data => createHash('sha256').update(data).digest('hex')
const axes = ['palette', 'surface', 'density', 'typography']
const modes = ['light', 'dark']
const designLineLimit = 250
const pick = (tree, path) => path.split('.').reduce((o, key) => o?.[key], tree)

function check(ok, message) {
  if (!ok) throw new Error(message)
}

// OKLCH → OKLab → linear sRGB. WCAG luminance uses linear channels,
// so there is no gamma encoding or 8-bit rounding before comparison.
export function linearRGB([L, C, h]) {
  const angle = h * Math.PI / 180
  const a = C * Math.cos(angle), b = C * Math.sin(angle)
  const l = (L + 0.3963377774*a + 0.2158037573*b) ** 3
  const m = (L - 0.1055613458*a - 0.0638541728*b) ** 3
  const s = (L - 0.0894841775*a - 1.291485548*b) ** 3
  return [
    4.0767416621*l - 3.3077115913*m + 0.2309699292*s,
    -1.2684380046*l + 2.6097574011*m - 0.3413193965*s,
    -0.0041960863*l - 0.7034186147*m + 1.707614701*s
  ].map(v => Math.min(1, Math.max(0, v)))
}

function luminance(components) {
  const [r, g, b] = linearRGB(components)
  return 0.2126*r + 0.7152*g + 0.0722*b
}

export function contrast(a, b) {
  const x = luminance(a), y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

function dimension({ value, unit }) {
  check(Number.isFinite(value) && ['px', 'rem', 'ms', 's'].includes(unit), 'Invalid dimension')
  return value + unit
}

function shadow(layer) {
  const { inset, offsetX, offsetY, blur, spread, color } = layer
  const name = /^\{semantic\.color\.([\w-]+)\}$/.exec(color)?.[1]
  check(name, 'Expected palette shadow reference')
  return (inset ? 'inset ' : '') + [offsetX, offsetY, blur, spread].map(dimension).join(' ') + ` var(--${name})`
}

function cssValue({ type, css }, value) {
  switch (type) {
    case 'color': {
      const { colorSpace, components, alpha = 1 } = value
      check(colorSpace === 'oklch' && components.length === 3 && components.every(Number.isFinite)
        && components[0] >= 0 && components[0] <= 1 && components[1] >= 0
        && alpha >= 0 && alpha <= 1, 'Invalid OKLCH ' + css)
      return `${colorSpace}(${components.join(' ')}${alpha === 1 ? '' : ' / ' + alpha})`
    }
    case 'duration':
    case 'dimension': return dimension(value)
    case 'shadow': return value.every(v => v.color === '{semantic.color.shade-clear}') ? 'none' : value.map(shadow).join(', ')
    case 'cubicBezier': return 'cubic-bezier(' + value.join(', ') + ')'
    case 'fontFamily': return value.map(f => /^(sans-serif|serif|monospace)$/.test(f) ? f : JSON.stringify(f)).join(', ')
    case 'fontWeight':
    case 'number':
      check(Number.isFinite(value), 'Invalid number ' + css)
      if (css === '--typo-tracking-heading') return value + 'em'
      if (css === '--surface-texture') {
        if (!value) return 'none'
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><filter id="n"><feTurbulence baseFrequency=".85" numOctaves="3" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#n)" opacity="${value}"/></svg>`
        return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'
      }
      return String(value)
    default: throw new Error('Unsupported token type ' + type)
  }
}

function paths(tree, prefix = '') {
  if (Object.hasOwn(tree, '$value')) return [prefix]
  return Object.keys(tree).filter(k => !k.startsWith('$'))
    .flatMap(k => paths(tree[k], prefix ? prefix + '.' + k : k))
}

function compile(registry, owner, tree) {
  const entries = registry.tokens.filter(t => t.owner === owner)
  const keys = new Set(paths(tree))
  const vars = {}
  for (const entry of entries) {
    const { path, type, css } = entry
    const token = pick(tree, path)
    check(keys.delete(path) && token.$type === type, 'Missing or mistyped ' + path)
    if (css) vars[css] = cssValue(entry, token.$value)
  }
  check(!keys.size, 'Unregistered tokens: ' + [...keys].join(', '))
  return { semantic: tree.semantic, vars }
}

// M0 resolver profile: independent groups and a mode alias layer.
// Each palette loads both branches, so no interpolated file references are needed.
function loadSets(registry, json) {
  const resolver = json('tokens/resolver.json')
  const source = ref => json('tokens/' + ref.$ref)
  const order = resolver.resolutionOrder.map(ref => ref.$ref)
  const expected = ['#/sets/base', '#/modifiers/palette', '#/modifiers/mode',
    '#/modifiers/surface', '#/modifiers/density', '#/modifiers/typography']
  check(resolver.version === '2025.10' && order.join() === expected.join(), 'Unsupported resolver profile')
  const sets = { base: compile(registry, 'base', source(resolver.sets.base.sources[0])) }
  for (const axis of axes) {
    sets[axis] = {}
    for (const { id } of registry.dimensions[axis]) {
      const sources = resolver.modifiers[axis].contexts[id].map(source)
      if (axis !== 'palette') {
        sets[axis][id] = compile(registry, axis, sources[0])
        continue
      }
      sets.palette[id] = {}
      for (const mode of modes) {
        const tree = sources.find(s => s.modes[mode])
        const aliases = resolver.modifiers.mode.contexts[mode][0].semantic.color
        const color = {}
        for (const [key, alias] of Object.entries(aliases)) {
          const path = `modes.${mode}.color.${key}`
          check(alias.$value === '{' + path + '}' && pick(tree, path), 'Broken alias ' + path)
          color[key] = pick(tree, path)
        }
        check(paths(tree).length === Object.keys(color).length, 'Unexpected keys in ' + id + '.' + mode)
        sets.palette[id][mode] = compile(registry, axis, { semantic: { color } })
      }
    }
  }
  return sets
}

function audit(registry, sets) {
  const results = []
  for (const [id, palette] of Object.entries(sets.palette)) {
    for (const mode of modes) {
      const { color } = palette[mode].semantic
      const channels = key => {
        const v = color[key.slice(2)]?.$value
        check(v && (v.alpha ?? 1) === 1, 'Expected opaque ' + key)
        return v.components
      }
      for (const { foreground, background, min } of registry.contrastPairs) {
        const ratio = contrast(channels(foreground), channels(background))
        const required = id === 'signal' ? 7 : min
        check(ratio >= required, `${id}.${mode} ${foreground}/${background} ${ratio} < ${required}`)
        results.push({ id, mode, foreground, background, ratio, required })
      }
    }
  }
  return results
}

function violation(rules, selection) {
  const matches = ([axis, ids]) => ids.includes(selection[axis])
  return rules.find(rule => Object.entries(rule.when).every(matches) &&
    (!Object.entries(rule.require ?? {}).every(matches) || Object.entries(rule.exclude ?? {}).some(matches)))
}

export function loadHub() {
  return loadHubFrom(root)
}

// Allow a read-only audit of an isolated repository without changing process.cwd().
export function loadHubFrom(root) {
  const json = path => JSON.parse(readFileSync(join(root, path), 'utf8'))
  const registry = json('registry/token-registry.json')
  const { rules } = json('registry/compat-rules.json')
  const names = registry.tokens.map(t => t.css).filter(Boolean)
  check(new Set(names).size === names.length, 'Duplicate CSS variable')
  const sets = loadSets(registry, json)
  const contrasts = audit(registry, sets)
  const presets = readdirSync(join(root, 'presets')).filter(f => f.endsWith('.preset.json'))
    .sort().map(f => json('presets/' + f)).sort((a, b) => Number(a.id.split('-')[1]) - Number(b.id.split('-')[1]))
  function validate(dims, mode) {
    check(modes.includes(mode), 'Unknown mode ' + mode)
    for (const k of axes) check(Object.hasOwn(sets[k], dims[k]), 'Unknown ' + k + ' ' + dims[k])
    const rule = violation(rules, { ...dims, mode })
    if (rule) throw new Error(rule.id + ' ' + rule.reason)
  }
  for (const [i, p] of presets.entries()) {
    validate(p.dims, p.defaultMode)
    for (const q of presets.slice(0, i)) {
      check(p.id !== q.id && axes.filter(k => p.dims[k] !== q.dims[k]).length >= 2,
        'Insufficient preset distance: ' + p.id + ' / ' + q.id)
    }
  }
  const catalog = { version: registry.version, dimensions: registry.dimensions, modes, presets, rules }
  return { catalog, sets, contrasts, validate }
}

export function combos({ catalog }, mode = 'light', valid = true) {
  check(modes.includes(mode), 'Unknown mode ' + mode)
  const all = axes.reduce((rows, axis) => rows.flatMap(row =>
    catalog.dimensions[axis].map(({ id }) => ({ ...row, [axis]: id }))), [{}])
  const combinations = valid ? all.filter(d => !violation(catalog.rules, { ...d, mode })) : all
  return { mode, total: all.length, count: combinations.length, combinations }
}

function block(selector, vars) {
  const lines = Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`)
  return selector + ' {\n' + lines.join('\n') + '\n}\n'
}

export function build({ catalog, sets }) {
  const blocks = [block(':root', sets.base.vars)]
  for (const axis of axes) {
    const attr = axis === 'typography' ? 'typo' : axis
    for (const [id, set] of Object.entries(sets[axis])) {
      const selector = `[data-${attr}="${id}"]`
      if (axis === 'palette') {
        blocks.push(block(selector, set.light.vars))
        blocks.push(block(`.dark ${selector},\n${selector}.dark`, set.dark.vars))
      } else {
        blocks.push(block(selector, set.vars))
      }
    }
  }
  return { 'showroom-themes.css': blocks.join('\n'), 'catalog.json': stringify(catalog) }
}

function compatibility(vars, palette) {
  const legacy = ({ vars: c }) => ({
    bg: c['--background'], surface: c['--card'], textPrimary: c['--foreground'],
    textSecondary: c['--muted-foreground'], brand: c['--primary'], highlight: c['--brand'],
    border: c['--border'], success: c['--success'], warning: c['--warning'], danger: c['--destructive']
  })
  const duration = Object.fromEntries(['hover', 'press', 'enter'].map(k => [k, vars['--base-duration-' + k]]))
  return {
    light: legacy(palette.light), dark: legacy(palette.dark),
    primitive: { radius: { md: vars['--radius'] }, duration },
    component: { button: { minTouchTarget: vars['--base-touch-min'], radius: vars['--radius'] } }
  }
}

function selectItems(options, preset) {
  const ids = {}
  const groups = []
  if (options.components === undefined && options.blocks === undefined) return { ids, groups }

  const { items } = json('registry/components-registry.json')
  const byId = new Map(items.map(item => [item.id, item]))
  for (const [flag, kind, title] of [['components', 'component', '组件'], ['blocks', 'block', '页面区块']]) {
    if (options[flag] === undefined) continue
    ids[flag] = [...new Set(options[flag].split(',').map(id => id.trim()))]
    const entries = ids[flag].map(id => {
      check(id, `Empty ID in --${flag}`)
      const item = byId.get(id)
      check(item?.kind === kind, `Unknown ${kind} in --${flag}: ${id}`)
      check(item.compatiblePresets.includes(preset), `${id} is incompatible with ${preset}`)
      const star = item.tier === 'showpiece' ? ' ★' : ''
      return `\`${id}\` ${item.name}${star}`
    })
    groups.push({ title, entries })
  }
  return { ids, groups }
}

function renderSelections(groups, availableLines) {
  // Reserve a blank line and a heading per group. Pack only lists that would overflow.
  const budget = availableLines - 2 * groups.length
  check(budget >= groups.length, 'DESIGN.md exceeds 250 lines')
  let perLine = 1
  while (groups.reduce((n, group) => n + Math.ceil(group.entries.length / perLine), 0) > budget) perLine++
  const lines = []
  for (const { title, entries } of groups) {
    lines.push('', '## 选用' + title)
    for (let i = 0; i < entries.length; i += perLine) {
      lines.push('- ' + entries.slice(i, i + perLine).join('、'))
    }
  }
  return lines.join('\n') + '\n'
}

function renderDesign(catalog, preset, dims, mode, vars, digest, version, groups) {
  const metadata = axes.map(k => catalog.dimensions[k].find(entry => entry.id === dims[k]))
  const custom = mode !== preset.defaultMode || axes.some(k => dims[k] !== preset.dims[k])
  const { presets, preflightPrompt } = json('registry/taste-contracts.json')
  const taste = presets[preset.id]
  check(taste, 'Missing taste contract for ' + preset.id)
  check(preflightPrompt.length === 4, 'Expected four taste preflight prompts')
  const { densityRhythm, typeAndContrastAnchors } = taste
  const fields = {
    preset: preset.id, version, hash: digest, mode, dims: axes.map(k => dims[k]).join(' × '),
    name: custom ? metadata.map(item => item.name).join(' · ') : preset.name,
    tasteNote: custom ? '> 以下为原预设的审美基准。自定义参数以本次导出的 tokens.css 为准。\n' : '',
    suitableScenes: taste.suitableScenes.join('；'),
    unsuitableScenes: taste.unsuitableScenes.join('；'),
    density: densityRhythm.level, whitespace: densityRhythm.whitespace, focus: densityRhythm.singleScreenFocus,
    l1: typeAndContrastAnchors.l1Scale, bodyScale: typeAndContrastAnchors.bodyScale,
    contrast: typeAndContrastAnchors.minContrastAA, maxShowpiece: typeAndContrastAnchors.maxShowpiecePerPage,
    antiPatterns: taste.antiPatterns.map(rule => '- ' + rule).join('\n'),
    preflight: preflightPrompt.map(prompt => '- [ ] ' + prompt).join('\n'),
    positive: custom ? metadata[0].description : preset.keywords.positive.join('、'),
    negative: custom ? '装饰渐变、低对比、无意义动效' : preset.keywords.negative.join('、'),
    memory: custom ? metadata.slice(1).map(item => item.description).join('，') : preset.memoryPoint,
    primary: vars['--primary'], size: vars['--density-text-base'], leading: vars['--density-leading'],
    control: vars['--density-control-md'], radius: vars['--radius'],
    body: vars['--typo-body'], heading: vars['--typo-heading']
  }
  const template = read('templates/DESIGN.md.tmpl').replace(/{{(\w+)}}/g, (_, key) => {
    check(Object.hasOwn(fields, key), 'Unknown template field ' + key)
    return fields[key]
  })
  const remaining = designLineLimit - template.trimEnd().split('\n').length
  const result = groups.length ? template + renderSelections(groups, remaining) : template
  check(result.trimEnd().split('\n').length <= designLineLimit, 'DESIGN.md exceeds 250 lines')
  return result
}

/** Compiled CSS variables for one 4D combination in one mode. */
export function themeVars({ sets }, dims, mode) {
  const common = [sets.base, sets.surface[dims.surface], sets.density[dims.density], sets.typography[dims.typography]]
  return Object.assign({}, sets.palette[dims.palette][mode].vars, ...common.map(s => s.vars))
}

export function exportTheme({ catalog, sets, validate }, options) {
  const preset = catalog.presets.find(p => p.id === options.preset)
  check(preset, 'Unknown preset ' + options.preset)
  const dims = Object.fromEntries(axes.map(k => [k, options[k] ?? preset.dims[k]]))
  const mode = options.mode ?? preset.defaultMode
  validate(dims, mode)
  const { ids, groups } = selectItems(options, preset.id)
  const palette = sets.palette[dims.palette]
  const common = [sets.base, sets.surface[dims.surface], sets.density[dims.density], sets.typography[dims.typography]]
  const values = m => themeVars({ sets }, dims, m)
  const vars = values(mode)
  const semantic = Object.assign({}, palette[mode].semantic, ...common.map(s => s.semantic))
  const { light, dark, primitive, component } = compatibility(vars, palette)
  const { name: hub, version: hubVersion } = json('package.json')
  const meta = { hub, hubVersion, registryVersion: catalog.version, preset: preset.id, dims, defaultMode: mode }
  // Keep both full scopes, even for a dark-first export. An explicit .light
  // on the document root opts out of the dark default.
  const darkSelector = mode === 'dark' ? ':root:where(:not(.light)),\n.dark' : '.dark'
  const css = block(':root', values('light')) + '\n' + block(darkSelector, values('dark'))
  const files = {
    'tokens.css': css,
    'theme.css': read('templates/theme.css'),
    'tokens.json': stringify({ meta, primitive, semantic: { ...semantic, light, dark }, component }),
    'DESIGN.md': renderDesign(catalog, preset, dims, mode, vars, hash(css), hubVersion, groups)
  }
  if (options.starter) {
    files['starter.html'] = renderStarterHtml({ preset, mode, tokensCss: css, hubMeta: meta })
  }
  const sha256 = Object.fromEntries(Object.entries(files).map(([file, data]) => [file, hash(data)]))
  files['hub-lock.json'] = stringify({ ...meta, ...ids, sha256 })
  return files
}

function save(dir, files) {
  mkdirSync(dir, { recursive: true })
  for (const [name, data] of Object.entries(files)) writeFileSync(join(dir, name), data)
}

function renderFreeformDesign({ preflightBrief, contrastAudit, tasteContract }) {
  const { globalAntiPatterns } = json('registry/taste-contracts.json')
  const lines = [
    '# 自由原创主题', '', '## 4 行开工定调', '', ...preflightBrief.lines,
    '', '## WCAG 2.1 对比度自检', '',
    '| 模式 | 前景 | 背景 | 对比度 | 最低要求 | 结果 |',
    '| --- | --- | --- | ---: | ---: | --- |',
  ]
  for (const mode of modes) {
    for (const { foreground, background, ratio, threshold, passed } of contrastAudit[mode]) {
      lines.push(`| ${mode} | ${foreground} | ${background} | ${ratio.toFixed(2)}:1 | ${threshold}:1 | ${passed ? 'PASS' : 'FAIL'} |`)
    }
  }
  lines.push('', '## 动态审美契约 tasteContract', '', '```json', stringify(tasteContract).trimEnd(), '```',
    '', '## 全局反模式守则', '', ...globalAntiPatterns.map(({ id, rule }) => `- ${id} ${rule}`))
  const design = lines.join('\n')
  check(design.split('\n').length <= designLineLimit, 'DESIGN.md exceeds 250 lines')
  return design + '\n'
}

function numericOption(name, raw) {
  if (raw === undefined) return undefined
  check(/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw), name + ' requires a non-negative number')
  return Number(raw)
}

async function synthesize(args) {
  const { synthesizeTheme } = await import('./synthesize-theme.mjs')
  const names = ['hue', 'surface', 'mode', 'density', 'radius', 'typography', 'chroma', 'max-showpiece', 'intent', 'out', 'to']
  const { values } = parseArgs({ args, options: {
    ...Object.fromEntries(names.map(name => [name, { type: 'string' }])),
    json: { type: 'boolean' }, css: { type: 'boolean' },
  } })
  const { out, to, json: asJson, css, surface, hue, 'max-showpiece': max, ...rest } = values
  check(!asJson || !css, 'Use only one of --json or --css')
  check(out === undefined || to === undefined, 'Use only one of --to or --out')
  const destination = out ?? to
  check(destination === undefined || destination.trim(), '--out/--to requires a directory')
  const theme = synthesizeTheme({
    ...rest, surfaceTone: surface, hue: numericOption('--hue', hue), maxShowpiece: numericOption('--max-showpiece', max),
  })
  if (destination !== undefined) {
    const dir = resolve(destination)
    const files = { 'tokens.css': theme.tokensCss, 'DESIGN.md': renderFreeformDesign(theme) }
    save(dir, files)
    const paths = Object.keys(files).map(name => join(dir, name)).join('\n')
    // Keep machine-readable stdout clean when exporting and printing together.
    if (asJson || css) console.error(paths)
    else console.log(paths)
  }
  if (asJson) process.stdout.write(stringify(theme))
  else if (css) process.stdout.write(theme.tokensCss)
  else if (destination === undefined) console.log(theme.preflightBrief.markdown)
}

const usage = `Usage: node scripts/hub.mjs combos|build|export|assets|doctor|mcp|registry|tokens|audit|synthesize
  synthesize [--hue <0..360>] [--surface <tone>] [--mode <light|dark>] [--density <level>]
    [--radius <style>] [--typography <style>] [--chroma <level>] [--max-showpiece <0|1|2>]
    [--intent <text>] [--json | --css] [--out <dir> | --to <dir>]
    Print a four-line brief by default. Export tokens.css and DESIGN.md with --out.
    node scripts/hub.mjs synthesize --hue 28 --surface warm-paper --json
    node scripts/hub.mjs synthesize --mode dark --out ./design
  audit (--files <a,b> | --dir <path>) [--preset <id> | --freeform] [--max-showpiece <0|1|2>] [--json | --markdown] [--strict]
    node scripts/hub.mjs audit --freeform --max-showpiece 0 --markdown --dir src
    Scan TSX, JSX, HTML and CSS for aesthetic anti-patterns.
    Exit 0 on success, 1 on errors (also warnings with --strict), 2 on invalid arguments or paths.
    node scripts/hub.mjs audit --files page.tsx,theme.css --preset GOV-01
    node scripts/hub.mjs audit --dir src --json --strict
  mcp: serve presets, components and primitives to AI agents over stdio (MCP)
  registry [--out <dir>] [--base-url <url>] [--preset <id>] [--json] [--check]
    Build all components and blocks plus all themes or one preset theme.
    Defaults: showroom/dist/r, https://ui.zzxgrid.com/r
    --json prints the build summary. --check verifies files without writing.
  tokens --preset <ID> --format <style-dictionary|figma-variables|tailwind-v4|scss|all>
         [--mode <light|dark|both>] [--out <dir>] [--json]
    Export both modes by default. Print to stdout or write files with --out.
    --json reports metadata and either the outputs or the written paths.`

async function main([command, ...args]) {
  if (command === '--help') {
    console.log(usage)
    return
  }
  if (command === 'synthesize') return synthesize(args)
  if (command === 'tokens' || command === 'audit') {
    // Delegate argument validation, diagnostics and exit codes to each standalone CLI.
    const { spawnSync } = await import('node:child_process')
    const script = join(import.meta.dirname, command === 'audit' ? 'taste-audit.mjs' : 'export-tokens-formats.mjs')
    const result = spawnSync(process.execPath, [script, ...args], { stdio: 'inherit' })
    if (result.error) throw result.error
    process.exitCode = result.status ?? 1
    return
  }
  if (command === 'registry') {
    const { runRegistryCli } = await import('./build-shadcn-registry.mjs')
    process.exitCode = runRegistryCli(args, 'showroom/dist/r')
    return
  }
  if (command === 'assets') {
    const { runCli } = await import('./assets.mjs')
    process.exitCode = await runCli(args)
    return
  }
  if (command === 'mcp') {
    parseArgs({ args, options: {} })
    const { serveStdio } = await import('./mcp-server.mjs')
    await serveStdio()
    return
  }
  const commands = {
    combos: ['valid', 'json', 'mode'], build: [], doctor: ['json'],
    export: ['preset', ...axes, 'mode', 'to', 'out', 'components', 'blocks', 'starter']
  }
  check(Object.hasOwn(commands, command), usage)
  const options = Object.fromEntries(commands[command].map(k => [k, {
    type: ['json', 'valid', 'starter'].includes(k) ? 'boolean' : 'string'
  }]))
  const { values } = parseArgs({ args, options })
  if (command === 'doctor') {
    const { runDoctor, formatDoctorText } = await import('./doctor.mjs')
    const report = runDoctor()
    console.log(values.json ? JSON.stringify(report) : formatDoctorText(report))
    process.exitCode = report.ok ? 0 : 1
    return
  }
  const hub = loadHub()
  if (command === 'combos') {
    const result = combos(hub, values.mode, !!values.valid)
    console.log(values.json ? JSON.stringify(result) : `${result.mode}: ${result.count}/${result.total}`)
  } else if (command === 'build') {
    save(join(root, 'dist'), build(hub))
    console.log(`dist: ${hub.catalog.presets.length} presets, ${hub.contrasts.length} contrast checks passed`)
  } else {
    check(values.to === undefined || values.out === undefined, 'Use only one of --to or --out')
    const destination = values.to ?? values.out
    check(destination && values.preset, 'export requires --preset <ID> --to <dir>')
    const files = exportTheme(hub, values)
    save(resolve(destination), files)
    console.log(Object.keys(files).join(', '))
  }
}

if (import.meta.main) {
  main(process.argv.slice(2)).catch(error => {
    console.error('hub: ' + error.message)
    process.exitCode = error.exitCode || 2
  })
}
