import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { buildRegistryArtifacts } from '../scripts/build-shadcn-registry.mjs'
import { exportTokens } from '../scripts/export-tokens-formats.mjs'
import { loadHub, themeVars } from '../scripts/hub.mjs'
import { createMcpHandler } from '../scripts/mcp-server.mjs'
import { verify } from '../scripts/verify-invariants.mjs'

const root = resolve(import.meta.dirname, '..')
const read = (...path) => readFileSync(join(...path), 'utf8')
const json = (...path) => JSON.parse(read(...path))
const hub = loadHub()
const { presets } = hub.catalog
const ids = presets.map(p => p.id).sort()
const { tokens } = json(root, 'registry/token-registry.json')
const modes = ['light', 'dark']
const sandbox = mkdtempSync(join(tmpdir(), 'hub-parity-'))
after(() => rmSync(sandbox, { recursive: true, force: true }))

// Presets are source JSON files. Materialize presets/<id>/tokens.css once per
// real CLI export, and share only the resulting read-only fixtures across tests.
const exported = new Map()
function fixture(id) {
  if (!exported.has(id)) {
    const dir = join(sandbox, 'presets', id)
    execFileSync(process.execPath, [
      join(root, 'scripts/hub.mjs'), 'export', '--preset', id, '--starter', '--out', dir,
    ], { cwd: sandbox })
    exported.set(id, dir)
  }
  return exported.get(id)
}

function checkValues(value, label) {
  assert.notEqual(value, undefined, label)
  assert.notEqual(value, null, label)
  if (typeof value === 'object') {
    assert.ok(Object.keys(value).length, label)
    for (const [key, child] of Object.entries(value)) checkValues(child, label + '.' + key)
  } else if (typeof value === 'number') {
    assert.ok(Number.isFinite(value), label)
  } else if (typeof value === 'string') {
    assert.ok(value.trim(), label)
    assert.doesNotMatch(value, /\b(?:undefined|NaN|null)\b|:\s*(?:!default\s*)?;/, label)
  }
}

function styles(text, selectors, label) {
  checkValues(text, label)
  const blocks = [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  assert.deepEqual(blocks.map(m => m[1].trim()), selectors, label)
  return blocks.map(([, , body]) => {
    const vars = {}
    for (const line of body.split('\n').map(s => s.trim()).filter(Boolean)) {
      const match = /^(--[\w-]+):\s*(.+);$/.exec(line)
      assert.ok(match && match[2].trim() && !Object.hasOwn(vars, match[1]), label + ' ' + line)
      vars[match[1]] = match[2]
    }
    return vars
  })
}

function scssValues(text, mode) {
  const vars = new Map([...text.matchAll(/^(\$hub-[\w-]+): (.+) !default;$/gm)].map(m => m.slice(1)))
  const body = text.split('$hub-tokens-' + mode + ': (\n')[1].split('\n) !default;')[0]
  return Object.fromEntries(body.split('\n').map(line => {
    const [, key, ref] = line.match(/^  "([\w-]+)": (\$hub-[\w-]+),$/)
    assert.ok(vars.has(ref), ref)
    return [key, vars.get(ref)]
  }))
}

const legacyColors = {
  bg: 'background', surface: 'card', textPrimary: 'foreground', textSecondary: 'muted-foreground',
  brand: 'primary', highlight: 'brand', border: 'border', success: 'success', warning: 'warning', danger: 'destructive',
}

test('20 presets · CSS, JSON, Tailwind v4 and DTCG agree in both modes', () => {
  assert.equal(new Set(ids).size, 20)
  assert.equal(ids.length, 20)
  const paths = tokens.map(t => t.path.slice('semantic.'.length).split('.'))
  const lookup = (tree, path) => path.reduce((node, key) => node[key], tree)
  for (const { id, dims, defaultMode } of presets) {
    const dir = fixture(id)
    const css = read(dir, 'tokens.css')
    const baseline = join(root, 'presets', id, 'tokens.css')
    if (existsSync(baseline)) assert.equal(css, read(baseline), id)
    const dark = defaultMode === 'dark' ? ':root:where(:not(.light)),\n.dark' : '.dark'
    const sheets = styles(css, [':root', dark], id)
    const data = json(dir, 'tokens.json')
    checkValues(data, id)
    assert.equal(data.meta.preset, id)
    assert.equal(data.meta.defaultMode, defaultMode)
    assert.deepEqual(data.meta.dims, dims)

    const formats = exportTokens({ preset: id, format: 'all', mode: 'both' }, hub)
    checkValues(formats, id)
    const dtcg = formats['style-dictionary']
    const tailwind = styles(formats['tailwind-v4'], ['@theme', '[data-mode="dark"]'], id)
    const [figma] = formats['figma-variables'].collections
    assert.equal(figma.name, id)
    assert.deepEqual(figma.modes, modes)
    assert.deepEqual(figma.variables.map(v => v.name).sort(), paths.map(p => p.join('/')).sort())
    for (const v of figma.variables) assert.deepEqual(Object.keys(v.valuesByMode).sort(), ['dark', 'light'], v.name)

    for (const [i, mode] of modes.entries()) {
      const label = id + '/' + mode
      const vars = sheets[i]
      assert.deepEqual(vars, themeVars(hub, dims, mode), label)
      const scss = scssValues(formats.scss, mode)
      assert.equal(Object.keys(scss).length, tokens.length, label)
      for (const [key, name] of Object.entries(legacyColors)) {
        assert.equal(data.semantic[mode][key], vars['--' + name], label + '/' + key)
      }
      for (const [index, { css: key, type, path }] of tokens.entries()) {
        const context = label + '/' + path
        const keys = paths[index]
        const token = lookup(dtcg[mode], keys)
        assert.equal(token.$type, type, context)
        assert.ok(Object.hasOwn(token, '$value'), context)
        if (mode === defaultMode) {
          const source = lookup(data.semantic, keys)
          assert.equal(source.$type, type, context)
          // Style Dictionary resolves the JSON shadow color references per mode.
          if (type !== 'shadow') assert.deepEqual(token.$value, source.$value, context)
        }
        if (!key) continue // Breakpoints have no CSS alias.
        const text = vars[key].replace(/var\((--[\w-]+)\)/g, (_, ref) => vars[ref])
        assert.equal(scss[key.slice(2)], text, context)
        if (type === 'color') {
          const { colorSpace, components, alpha = 1 } = token.$value
          const opacity = alpha === 1 ? '' : ' / ' + alpha
          assert.equal(colorSpace + '(' + components.join(' ') + opacity + ')', text, context)
          assert.equal(tailwind[i]['--color-' + key.slice(2)], text, context)
        }
      }
      for (const [alias, key] of Object.entries({
        '--radius-lg': '--radius', '--text-base': '--density-text-base', '--font-sans': '--typo-body',
        '--spacing-control-md': '--density-control-md', '--ease-out': '--base-ease-out',
      })) assert.equal(tailwind[i][alias], vars[key], label + '/' + alias)
    }
  }
})

function checkInvariants(target, files) {
  const report = verify({ target, files })
  assert.equal(report.summary.filesScanned, files.length, target)
  assert.equal(report.summary.errors, 0, JSON.stringify(report.violations.slice(0, 2)))
  assert.equal(report.summary.warnings, 0, JSON.stringify(report.warnings.slice(0, 2)))
  assert.equal(report.exitCode, 0)
  return report.context
}

test('20 CLI exports · complete §0, taste contract, ≤250 lines and clean standalone starter', () => {
  const { presets: contracts, preflightPrompt } = json(root, 'registry/taste-contracts.json')
  assert.equal(ids.length, 20)
  assert.deepEqual(Object.keys(contracts).sort(), ids)
  assert.equal(preflightPrompt.length, 4)
  const section0 = text => text.match(/^## 0\. 必读硬约束[\s\S]*?(?=^## 1\. )/m)?.[0]
  const rules = section0(read(root, 'templates/DESIGN.md.tmpl'))
  assert.deepEqual([...rules.matchAll(/^(\d+)\. .+$/gm)].map(m => Number(m[1])), [1, 2, 3, 4, 5, 6, 7, 8])
  for (const id of ids) {
    const dir = fixture(id)
    const design = read(dir, 'DESIGN.md')
    const lines = design.replace(/\r?\n$/, '').split('\n').length
    assert.ok(lines <= 250, id + ' DESIGN.md: ' + lines)
    assert.doesNotMatch(design, /{{|}}|\b(?:undefined|NaN)\b/, id)
    assert.equal(section0(design), rules, id)
    const taste = contracts[id]
    const { level, whitespace, singleScreenFocus } = taste.densityRhythm
    const { l1Scale, bodyScale, minContrastAA, maxShowpiecePerPage } = taste.typeAndContrastAnchors
    const section = design.match(/^### 1\.1 预设审美契约（(.+)）\n([\s\S]*?)^## 2\./m)
    assert.equal(section?.[1], id)
    const [body, patterns, brief] = section[2].split(/^#### (?:预设专属反模式|开工 4 行定调)\n/m)
    for (const part of [
      '- 适用场景为' + taste.suitableScenes.join('；'), '- 不适用场景为' + taste.unsuitableScenes.join('；'),
      level, whitespace, singleScreenFocus, l1Scale, bodyScale, minContrastAA + ':1', maxShowpiecePerPage + ' 项',
    ]) assert.ok(body.includes(part), id + ' ' + part)
    assert.deepEqual(patterns.trim().split('\n'), taste.antiPatterns.map(rule => '- ' + rule), id)
    assert.deepEqual(brief.trim().split('\n'), preflightPrompt.map(prompt => '- [ ] ' + prompt), id)
    const html = read(dir, 'starter.html')
    assert.ok(html.includes('data-preset="' + id + '"'), id)
    const embedded = html.match(/href="data:text\/css;base64,([^"]+)"/)
    assert.equal(Buffer.from(embedded[1], 'base64').toString(), read(dir, 'tokens.css'), id)
    assert.equal(checkInvariants(dir, ['starter.html']).preset, id)
  }
})

test('shadcn · 275 files, exact discovery links, 252 component payloads and 20 themes', () => {
  const outDir = join(sandbox, 'r')
  const { items } = json(root, 'registry/components-registry.json')
  assert.equal(items.length, 252)
  assert.equal(presets.length, 20)
  const components = new Map(items.map(row => [row.id, row]))
  const themes = new Map(presets.map(p => ['theme-' + p.id.toLowerCase(), p]))
  const names = [...components.keys(), ...themes.keys()].sort()
  assert.equal(new Set(names).size, 272)
  const report = buildRegistryArtifacts({ outDir })
  assert.equal(report.fileCount, 275)
  assert.deepEqual(readdirSync(outDir).sort(), [
    'index.json', 'registry.json', 'presets.json', ...names.map(name => name + '.json'),
  ].sort())

  const index = json(outDir, 'index.json')
  const registry = json(outDir, 'registry.json')
  const catalog = json(outDir, 'presets.json')
  const schema = 'https://ui.shadcn.com/schema/'
  assert.equal(registry.$schema, schema + 'registry.json')
  for (const doc of [index, registry, catalog]) {
    assert.equal(doc.name, 'ui-design-hub')
    assert.equal(doc.homepage, 'https://ui.zzxgrid.com')
  }
  assert.equal(index.baseUrl, index.homepage + '/r')
  assert.deepEqual(index.items.map(x => x.name).sort(), names)
  assert.deepEqual(registry.items.map(x => x.name).sort(), [...components.keys()].sort())
  assert.deepEqual(catalog.presets, [...presets].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)))
  const summaries = new Map(registry.items.map(row => [row.name, row]))
  const paths = new Set(tokens.map(t => t.path))
  for (const link of index.items) {
    const { name } = link
    const item = json(outDir, name + '.json')
    const url = index.baseUrl + '/' + name + '.json'
    assert.equal(item.$schema, schema + 'registry-item.json', name)
    assert.equal(item.name, name)
    assert.equal(item.meta.url, url, name)
    assert.deepEqual(link, { name, type: item.type, title: item.title, url }, name)
    for (const ref of item.registryDependencies ?? []) assert.ok(names.includes(ref), name + ' → ' + ref)
    if (themes.has(name)) {
      const preset = themes.get(name)
      assert.equal(item.type, 'registry:theme')
      assert.equal(item.title, preset.name)
      assert.deepEqual(item.meta, { preset: preset.id, defaultMode: preset.defaultMode, url })
      for (const mode of modes) {
        const vars = item.cssVars[mode]
        const expected = Object.entries(themeVars(hub, preset.dims, mode)).map(([k, v]) => [k.slice(2), v])
        assert.deepEqual(vars, Object.fromEntries(expected), name + '/' + mode)
        for (const value of Object.values(vars)) {
          for (const [, ref] of value.matchAll(/var\(--([\w-]+)/g)) assert.ok(Object.hasOwn(vars, ref), name + ' → ' + ref)
        }
      }
      continue
    }

    const row = components.get(name)
    const block = row.kind === 'block'
    const type = block ? 'registry:block' : 'registry:ui'
    const { $schema, files, ...summary } = item
    assert.deepEqual(summary, summaries.get(name), name)
    assert.equal(item.type, type, name)
    assert.equal(item.title, row.name, name)
    assert.ok(item.description.trim(), name)
    assert.deepEqual(item.categories, [row.category], name)
    assert.deepEqual(item.meta, {
      hubCategory: row.category, tier: row.tier, a11y: row.a11y,
      tokensUsed: row.tokensUsed, compatiblePresets: row.compatiblePresets, url,
    }, name)
    for (const id of item.meta.compatiblePresets) assert.ok(ids.includes(id), name + ' → ' + id)
    for (const path of item.meta.tokensUsed) assert.ok(paths.has(path), name + ' → ' + path)
    assert.deepEqual(files, [{
      path: (block ? 'components/blocks/' : 'components/ui/') + name + '.html',
      type, target: (block ? '@components/blocks/' : '@ui/') + name + '.html', content: row.snippet,
    }], name)
  }
})

test('craft · 12 module/style pairs match the public entry and MCP catalog, zero errors or warnings', async () => {
  const target = join(sandbox, 'craft-check')
  const craft = 'primitives/craft'
  const dir = join(target, craft)
  cpSync(join(root, craft), dir, { recursive: true })
  cpSync(join(root, 'registry/token-registry.json'), join(target, 'registry/token-registry.json'))
  const files = readdirSync(dir).filter(f => /\.(mjs|css)$/.test(f)).sort()
  const names = files.filter(f => f.endsWith('.mjs') && f !== 'index.mjs').map(f => f.slice(0, -4))
  assert.equal(names.length, 12)
  assert.deepEqual(files, ['index.mjs', ...names.flatMap(n => [n + '.css', n + '.mjs'])].sort())

  // This checkout publishes its primitive registry via index.mjs and MCP.
  const uri = 'hub://primitives/catalog'
  const response = createMcpHandler({ root: target })({ jsonrpc: '2.0', id: 1, method: 'resources/read', params: { uri } })
  assert.equal(response.error, undefined)
  const catalog = JSON.parse(response.result.contents[0].text)
  assert.equal(catalog.total, 12)
  assert.equal(catalog.entry, craft + '/index.mjs')
  assert.deepEqual(catalog.primitives.map(p => p.name).sort(), names)
  const manifest = join(root, 'registry/primitives.json')
  if (existsSync(manifest)) {
    const data = json(manifest)
    const rows = data.primitives ?? data.items ?? data
    assert.deepEqual(rows.map(row => row.id ?? row.name ?? row).sort(), names)
  }

  const entry = await import(pathToFileURL(join(target, catalog.entry)))
  const exportedNames = []
  for (const { name, mjs, css, exports } of catalog.primitives) {
    assert.equal(mjs, craft + '/' + name + '.mjs')
    assert.equal(css, craft + '/' + name + '.css')
    assert.ok(read(target, css).trim(), css)
    const module = await import(pathToFileURL(join(target, mjs)))
    assert.deepEqual(exports.sort(), Object.keys(module).sort(), name)
    assert.ok(exports.length, name)
    for (const api of exports) {
      assert.equal(typeof module[api], 'function', api)
      assert.equal(entry[api], module[api], api)
      exportedNames.push(api)
    }
  }
  assert.deepEqual(Object.keys(entry).sort(), exportedNames.sort())
  checkInvariants(target, files.map(file => craft + '/' + file))
})
