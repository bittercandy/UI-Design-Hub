import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { buildRegistryArtifacts } from '../scripts/build-shadcn-registry.mjs'
import { exportTokens } from '../scripts/export-tokens-formats.mjs'
import { exportTheme, loadHub } from '../scripts/hub.mjs'
import { PROTOCOL_VERSIONS, createDecoder, createMcpHandler } from '../scripts/mcp-server.mjs'
import { synthesizeTheme } from '../scripts/synthesize-theme.mjs'
import { auditFiles } from '../scripts/taste-audit.mjs'
import { MAX_ITEMS } from '../scripts/verify-invariants.mjs'

const repo = resolve(import.meta.dirname, '..')
const handle = createMcpHandler({ root: repo })
const registry = JSON.parse(readFileSync(join(repo, 'registry/components-registry.json'), 'utf8')).items
const presetIds = readdirSync(join(repo, 'presets')).filter(f => f.endsWith('.preset.json')).map(f => f.split('.')[0]).sort()
const blockIds = registry.filter(item => item.kind === 'block').map(item => item.id)
const toolNames = ['list_presets', 'get_preset_tokens', 'search_components', 'list_primitives', 'verify_invariants',
  'compose_page', 'get_shadcn_item', 'export_tokens_format', 'check_preset_fit', 'get_preflight_brief', 'audit_taste', 'synthesize_theme']
const resourceUris = ['hub://presets', 'hub://registry/components', 'hub://primitives', 'hub://composer/templates',
  'hub://primitives/catalog', 'hub://taste/contracts']
const temps = () => readdirSync(tmpdir()).filter(name => /^hub-mcp-(?!test-)/.test(name)).sort()
const request = (method, params, id = 1) => ({ jsonrpc: '2.0', id, method, params })
const init = { protocolVersion: PROTOCOL_VERSIONS[0], capabilities: {}, clientInfo: { name: 'test', version: '1' } }

function call(name, args, handler = handle) {
  const { result, error } = handler(request('tools/call', { name, arguments: args }))
  assert.equal(error, undefined, JSON.stringify(error))
  assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent)
  return result
}

function ok(name, args, handler) {
  const result = call(name, args, handler)
  assert.equal(result.isError, false, result.content[0].text)
  return result.structuredContent
}

function fails(code, name, args, handler) {
  const result = call(name, args, handler)
  assert.equal(result.isError, true, `expected ${code} for ${JSON.stringify(args)}`)
  assert.equal(result.structuredContent.error.code, code, result.content[0].text)
  return result.structuredContent.error
}

/** 只含服务所需数据的独立仓库，可随意修改。 */
function fixture(t) {
  const base = mkdtempSync(join(tmpdir(), 'hub-mcp-test-'))
  t.after(() => rmSync(base, { recursive: true, force: true }))
  const root = join(base, 'hub')
  for (const path of ['package.json', 'presets', 'primitives', 'registry', 'templates', 'tokens', 'showroom/src/lib/composer.ts']) {
    cpSync(join(repo, path), join(root, path), { recursive: true })
  }
  return { base, root, handler: createMcpHandler({ root }) }
}

// ———————————————————————————— 协议 ————————————————————————————

test('initialize negotiates a supported version and declares tools and resources', () => {
  for (const version of PROTOCOL_VERSIONS) {
    const { id, result } = handle(request('initialize', { ...init, protocolVersion: version }, 'init'))
    assert.equal(id, 'init')
    assert.equal(result.protocolVersion, version)
    assert.deepEqual(result.capabilities, { tools: {}, resources: {} })
    assert.equal(result.serverInfo.name, 'ui-design-hub')
    assert.equal(result.serverInfo.version, '3.0.0')
    assert.match(result.instructions, /自由原创.*synthesize_theme.*audit_taste\(freeform: true\).*快速基线.*check_preset_fit/)
    assert.match(result.instructions, /check_preset_fit.*get_preflight_brief.*compose_page.*audit_taste.*verify_invariants/)
    assert.match(result.instructions, /一套预设.*已有区块和原语.*禁止裸造.*4 行定调.*tasteContract/)
  }
  const { result } = handle(request('initialize', { ...init, protocolVersion: '1999-01-01' }))
  assert.equal(result.protocolVersion, PROTOCOL_VERSIONS[0])
  assert.equal(handle(request('initialize', {})).error.code, -32602)
})

test('ping answers an empty result; notifications and responses are never answered', () => {
  assert.deepEqual(handle(request('ping', undefined, 0)), { jsonrpc: '2.0', id: 0, result: {} })
  assert.equal(handle({ jsonrpc: '2.0', method: 'notifications/initialized' }), null)
  assert.equal(handle({ jsonrpc: '2.0', method: 'notifications/unknown' }), null)
  assert.equal(handle({ jsonrpc: '2.0', id: 1, result: {} }), null)
})

test('protocol errors use the standard JSON-RPC codes', () => {
  assert.deepEqual(handle('{"jsonrpc":'), { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })
  const cases = [
    [request('no/such/method'), -32601], [request('server/discover'), -32601],
    [request('constructor'), -32601], [request('toString'), -32601],
    [{ id: 1, method: 'ping' }, -32600], [{ jsonrpc: '2.0', id: 1 }, -32600],
    [{ jsonrpc: '2.0', id: null, method: 'ping' }, -32600], [null, -32600], ['42', -32600], [[], -32600],
    [request('ping', [1]), -32602], [request('tools/call', { name: 'nope' }), -32602],
    [request('tools/call', { name: 'constructor' }), -32602],
    [request('tools/call', { name: 'list_presets', arguments: [] }), -32602],
    [request('resources/read', {}), -32602], [request('resources/read', { uri: 'hub://nope' }), -32002]
  ]
  for (const [message, code] of cases) assert.equal(handle(message).error?.code, code, JSON.stringify(message))
})

test('batches answer requests only', () => {
  const batch = [request('ping', {}, 1), { jsonrpc: '2.0', method: 'notifications/initialized' }, request('nope', {}, 2)]
  assert.deepEqual(handle(batch).map(r => [r.id, r.error?.code]), [[1, undefined], [2, -32601]])
  assert.equal(handle([batch[1]]), null)
})

test('tools/list exposes the twelve read-only tools with closed input schemas', () => {
  const { tools } = handle(request('tools/list')).result
  assert.equal(tools.length, 12)
  assert.deepEqual(tools.map(tool => tool.name), toolNames)
  const fit = tools.find(tool => tool.name === 'check_preset_fit').inputSchema
  assert.deepEqual(fit.required, ['scenario'])
  assert.deepEqual(fit.properties.mode.enum, ['light', 'dark'])
  const { type, minimum, maximum, default: count } = fit.properties.limit
  assert.deepEqual([type, minimum, maximum, count], ['integer', 1, 5, 3])
  assert.deepEqual(tools.find(tool => tool.name === 'get_preflight_brief').inputSchema.required, ['preset'])
  const audit = tools.find(tool => tool.name === 'audit_taste').inputSchema
  assert.deepEqual(audit.oneOf, [{ required: ['snippet'] }, { required: ['files'] }])
  assert.deepEqual(audit.not, { required: ['files', 'filename'] })
  assert.equal(audit.properties.filename.default, 'snippet.tsx')
  assert.equal(audit.properties.strict.default, false)
  assert.equal(audit.properties.files.minItems, 1)
  assert.equal(audit.properties.freeform.type, 'boolean')
  const theme = tools.find(tool => tool.name === 'synthesize_theme').inputSchema
  assert.deepEqual(theme.required, [])
  assert.deepEqual(Object.keys(theme.properties).sort(), Object.keys(synthesizeTheme().options).sort())
  const { hue, maxShowpiece } = theme.properties
  assert.deepEqual([hue.type, hue.minimum, hue.maximum], ['number', 0, 360])
  assert.deepEqual([maxShowpiece.type, maxShowpiece.minimum, maxShowpiece.maximum], ['integer', 0, 2])
  assert.deepEqual(audit.properties.maxShowpiece, maxShowpiece)
  for (const { description, inputSchema, annotations } of tools) {
    assert.ok(description)
    assert.equal(inputSchema.type, 'object')
    assert.equal(inputSchema.additionalProperties, false)
    assert.equal(annotations.readOnlyHint, true)
  }
})

test('resources/list entries are all readable and mirror the repository', () => {
  const { resources } = handle(request('resources/list')).result
  assert.equal(resources.length, 6)
  assert.deepEqual(resources.map(r => r.uri), resourceUris)
  const [presets, components, primitives, composer, catalog, taste] = resources.map(({ uri, mimeType }) => {
    const { contents } = handle(request('resources/read', { uri })).result
    assert.equal(contents.length, 1)
    assert.deepEqual([contents[0].uri, contents[0].mimeType], [uri, mimeType])
    return JSON.parse(contents[0].text)
  })
  assert.deepEqual(presets.presets.map(p => p.id).sort(), presetIds)
  assert.deepEqual(components.items, registry)
  assert.deepEqual(primitives, ok('list_primitives'))
  assert.equal(composer.total, 4)
  assert.deepEqual(composer.templates.map(t => t.id), ['saas-website', 'ai-landing', 'admin-overview', 'docs-changelog'])
  assert.ok(catalog.total >= 11)
  if (readdirSync(join(repo, 'registry')).includes('taste-contracts.json')) {
    assert.deepEqual(taste, JSON.parse(readFileSync(join(repo, 'registry/taste-contracts.json'), 'utf8')))
  } else {
    assert.equal(taste.available, false)
    assert.match(taste.message, /registry\/taste-contracts\.json/)
  }
})

// ———————————————————————————— 工具 ————————————————————————————

test('list_presets returns every approved preset and filters by keyword', () => {
  const all = ok('list_presets')
  assert.equal(all.total, presetIds.length)
  const pro = all.presets.find(p => p.id === 'PRO-02')
  assert.deepEqual(pro.dims, { palette: 'graphite', surface: 'flat', density: 'compact', typography: 'mono-tech' })
  assert.equal(pro.dimNames.palette, '石墨')
  assert.ok(pro.scenes.includes('API 管理'))
  assert.deepEqual(ok('list_presets', { query: 'pro-02' }).presets, [pro])
  assert.ok(ok('list_presets', { query: '控制台 graphite' }).presets.some(p => p.id === 'PRO-02'))
  assert.deepEqual(ok('list_presets', { query: '不存在的关键字' }), { total: 0, presets: [] })
})

test('get_preset_tokens matches the exported tokens.css in both modes', () => {
  const hub = loadHub()
  for (const id of presetIds) {
    const [light, dark] = exportTheme(hub, { preset: id })['tokens.css'].split('\n\n')
    for (const [mode, css] of [['light', light], ['dark', dark]]) {
      const { tokens } = ok('get_preset_tokens', { preset: id, mode })
      assert.deepEqual(Object.entries(tokens).map(([k, v]) => `  ${k}: ${v};`),
        css.split('\n').filter(line => line.startsWith('  --')), `${id}.${mode}`)
    }
  }
})

test('get_preset_tokens summarises the contract and defaults to the preset mode', () => {
  const data = ok('get_preset_tokens', { preset: 'READ-05' })
  assert.equal(data.mode, 'dark')
  assert.equal(data.summary.keyValues.primary, data.tokens['--primary'])
  assert.ok(data.summary.minContrast >= 3)
  assert.ok(data.summary.rules.length >= 5)
  assert.ok(data.summary.rules.every(rule => !rule.includes('{{')))
  assert.deepEqual(fails('UNKNOWN_PRESET', 'get_preset_tokens', { preset: 'NOPE-99' }).available.sort(), presetIds)
  fails('INVALID_ARGUMENT', 'get_preset_tokens', {})
  fails('INVALID_ARGUMENT', 'get_preset_tokens', { preset: 'PRO-02', mode: 'sepia' })
})

test('check_preset_fit ranks Chinese scenes, explains exclusions and returns the same contract as tokens', () => {
  const scenario = '政务内网后台审批流'
  const result = ok('check_preset_fit', { scenario })
  assert.equal(result.scenario, scenario)
  const [first] = result.recommended
  assert.equal(first.id, 'GOV-01')
  const tokens = ok('get_preset_tokens', { preset: first.id })
  assert.deepEqual([first.name, first.mode], [tokens.name, tokens.mode])
  assert.deepEqual(first.tasteContract, tokens.tasteContract)
  assert.deepEqual(first.densityRhythm, tokens.tasteContract.densityRhythm)
  assert.ok(first.reasons.some(reason => reason.includes('审批')))
  assert.ok(result.recommended.every((item, i, list) => item.score > 0 && (!i || item.score <= list[i - 1].score)))
  const warning = result.avoid.find(item => item.id === 'CRE-09')
  assert.ok(warning.reasons.some(reason => reason.includes('政务')))
  assert.deepEqual(Object.keys(warning).sort(), ['id', 'name', 'reasons'])
  assert.ok(result.avoid.every(item => !result.recommended.some(r => r.id === item.id)))
  assert.deepEqual(ok('check_preset_fit', { scenario, limit: 1 }).avoid, result.avoid)
})

test('check_preset_fit recognises English scene words, filters both lists by default mode and respects limit', () => {
  const presets = ok('list_presets').presets
  for (const [scenario, id] of [['SaaS ANALYTICS dashboard', 'PRO-15'], ['portfolio', 'CRE-09'],
    ['government approval', 'GOV-01'], ['logs and alerts', 'DATA-12'], ['financial reconciliation', 'FIN-17']]) {
    const { recommended } = ok('check_preset_fit', { scenario, limit: 1 })
    assert.deepEqual(recommended.map(r => r.id), [id], scenario)
  }
  const scenario = 'admin dashboard'
  const all = ok('check_preset_fit', { scenario, limit: 5 })
  for (const mode of ['dark', 'light']) {
    const result = ok('check_preset_fit', { scenario, mode })
    assert.ok(result.recommended.length && result.avoid.length)
    const inMode = item => presets.find(p => p.id === item.id).defaultMode === mode
    assert.deepEqual(result.recommended, all.recommended.filter(inMode).slice(0, 3))
    assert.deepEqual(result.avoid, all.avoid.filter(inMode))
    assert.ok(result.recommended.every(r => r.mode === mode))
  }
  const editors = ok('check_preset_fit', { scenario: 'editor', limit: 5 }).recommended
  assert.equal(editors.length, 5)
  assert.ok(editors.every(r => r.tasteContract.intent === 'editor' && r.reasons.some(reason => reason.includes('editor'))))
  assert.deepEqual(ok('check_preset_fit', { scenario: 'EDITOR editor' }).recommended, editors.slice(0, 3))
  assert.deepEqual(ok('check_preset_fit', { scenario: 'zzzzzzz' }), { scenario: 'zzzzzzz', recommended: [], avoid: [] })
})

test('every published scene ranks its own preset first or warns against it as specified', () => {
  const { presets } = JSON.parse(readFileSync(join(repo, 'registry/taste-contracts.json'), 'utf8'))
  for (const id of presetIds) {
    for (const scenario of presets[id].suitableScenes) {
      const { recommended } = ok('check_preset_fit', { scenario, limit: 1 })
      assert.equal(recommended[0]?.id, id, scenario)
    }
    for (const reason of presets[id].unsuitableScenes) {
      const { avoid } = ok('check_preset_fit', { scenario: reason.split('，')[0] })
      assert.ok(avoid.some(item => item.id === id && item.reasons.includes(reason)), id + ' ' + reason)
    }
  }
})

test('get_preflight_brief emits four pasteable lines grounded in each default theme and its contract', () => {
  for (const preset of presetIds) {
    const { tokens, mode, tasteContract } = ok('get_preset_tokens', { preset })
    const brief = ok('get_preflight_brief', { preset })
    assert.equal(brief.preset, preset)
    assert.equal(brief.mode, mode)
    assert.equal(brief.lines.length, 4)
    assert.deepEqual(brief.markdown.split('\n'), brief.lines)
    brief.lines.forEach((line, i) => assert.ok(line.startsWith((i + 1) + '. ')))
    const [color, scale, focus, cut] = brief.lines
    const accent = preset === 'READ-04' ? '--brand' : '--primary'
    for (const key of ['--background', accent]) {
      assert.ok(color.includes('var(' + key + ')') && color.includes(tokens[key]), preset)
    }
    const { densityRhythm, typeAndContrastAnchors, antiPatterns } = tasteContract
    for (const value of [typeAndContrastAnchors.l1Scale, tokens['--density-text-base'], tokens['--density-leading'],
      tokens['--density-unit'], densityRhythm.level, densityRhythm.whitespace]) assert.ok(scale.includes(value), preset + ' ' + value)
    assert.ok(focus.includes(densityRhythm.singleScreenFocus))
    assert.ok(antiPatterns.filter(rule => cut.includes(rule)).length >= 2)
  }
  const brief = ok('get_preflight_brief', { preset: 'PRO-02', pageGoal: '  核对发布\r\n状态\u2028和版本  ' })
  assert.match(brief.lines[2], /核对发布 状态 和版本/)
  assert.deepEqual(brief.markdown.split(/[\r\n\u2028\u2029]/u), brief.lines)
})

test('fit and brief reject bad arguments and report unknown presets like get_preset_tokens', () => {
  for (const args of [{}, { scenario: '  ' }, { scenario: 42 }, { scenario: 'ops', mode: 'both' },
    { scenario: 'ops', extra: true }, ...[0, 6, 1.5, '2', null].map(limit => ({ scenario: 'ops', limit }))]) {
    fails('INVALID_ARGUMENT', 'check_preset_fit', args)
  }
  for (const args of [{}, { preset: 12 }, { preset: 'PRO-02', pageGoal: false }, { preset: 'PRO-02', mode: 'dark' }]) {
    fails('INVALID_ARGUMENT', 'get_preflight_brief', args)
  }
  const unknown = { preset: 'NOPE-99' }
  assert.deepEqual(fails('UNKNOWN_PRESET', 'get_preflight_brief', unknown), fails('UNKNOWN_PRESET', 'get_preset_tokens', unknown))
})

test('search_components combines filters and reports the untruncated total', () => {
  for (const category of ['classic-core', 'popular-motion', 'page-block']) {
    const { total, returned, items } = ok('search_components', { category, limit: 3 })
    assert.equal(total, registry.filter(item => item.category === category).length)
    assert.equal(returned, 3)
    assert.ok(items.every(item => item.category === category))
  }
  const stars = ok('search_components', { showpieceOnly: true, limit: 100 })
  assert.deepEqual(stars.items, registry.filter(item => item.tier === 'showpiece'))
  assert.equal(ok('search_components', {}).returned, 10)

  const [button] = ok('search_components', { query: 'BUTTON-GROUP' }).items
  assert.deepEqual(button, registry.find(item => item.id === 'button-group'))
  assert.ok(button.a11y.keyboard && button.tokensUsed.length && button.snippet)

  const compatible = ok('search_components', { preset: 'PRO-02', limit: 1 })
  assert.equal(compatible.total, registry.filter(item => item.compatiblePresets.includes('PRO-02')).length)
})

test('search_components returns an empty page for unknown items and rejects bad arguments', () => {
  assert.deepEqual(ok('search_components', { query: 'no-such-component' }), { total: 0, returned: 0, items: [] })
  fails('UNKNOWN_PRESET', 'search_components', { preset: 'NOPE-99' })
  for (const args of [{ category: 'nope' }, { limit: 0 }, { limit: 101 }, { limit: 1.5 }, { limit: '5' },
    { query: 1 }, { showpieceOnly: 'yes' }, { query: null }, { nope: 1 }]) {
    fails('INVALID_ARGUMENT', 'search_components', args)
  }
})

test('list_primitives reports the real module exports and optional sources', async () => {
  const { total, primitives } = ok('list_primitives')
  const modules = readdirSync(join(repo, 'primitives/craft')).filter(f => f.endsWith('.mjs') && f !== 'index.mjs')
  assert.deepEqual(primitives.map(p => p.name + '.mjs'), modules.sort())
  assert.equal(total, modules.length)
  for (const { exports, files, source } of primitives) {
    assert.deepEqual([...exports].sort(), Object.keys(await import(join(repo, files.script))).sort())
    assert.equal(source, undefined)
  }
  const [popover] = ok('list_primitives', { name: 'popover', includeSource: true }).primitives
  assert.equal(popover.source.script, readFileSync(join(repo, popover.files.script), 'utf8'))
  assert.equal(popover.source.style, readFileSync(join(repo, popover.files.style), 'utf8'))
  fails('UNKNOWN_PRIMITIVE', 'list_primitives', { name: '../../package' })
})

test('data is read on every call, so new entries appear without a restart', t => {
  const { root, handler } = fixture(t)
  const before = ok('search_components', {}, handler).total
  const path = join(root, 'registry/components-registry.json')
  const data = JSON.parse(readFileSync(path, 'utf8'))
  data.items.push({ ...data.items[0], id: 'future-wave-item', name: '后续波次组件' })
  writeFileSync(path, JSON.stringify(data))
  assert.equal(ok('search_components', {}, handler).total, before + 1)
  assert.equal(ok('search_components', { query: 'future-wave-item' }, handler).total, 1)

  writeFileSync(join(root, 'primitives/craft/future.mjs'), 'const a = 1\nexport { a as attachFuture }\n')
  assert.deepEqual(ok('list_primitives', { name: 'future' }, handler).primitives[0],
    { name: 'future', exports: ['attachFuture'], files: { script: 'primitives/craft/future.mjs', style: null } })

  rmSync(join(root, 'presets/MED-20.preset.json'))
  assert.equal(ok('list_presets', {}, handler).total, presetIds.length - 1)
  fails('UNKNOWN_PRESET', 'get_preset_tokens', { preset: 'MED-20' }, handler)
})

test('unreadable repository data is reported instead of crashing the server', t => {
  const { root, handler } = fixture(t)
  writeFileSync(join(root, 'registry/components-registry.json'), '{')
  fails('INTERNAL', 'search_components', {}, handler)
  rmSync(join(root, 'presets'), { recursive: true })
  assert.equal(handler(request('resources/read', { uri: 'hub://presets' })).error.code, -32603)
  assert.deepEqual(handler(request('ping')).result, {})
})

// ———————————————————————————— verify_invariants ————————————————————————————

test('verify_invariants checks directories and files inside the hub', () => {
  const clean = ok('verify_invariants', { target: 'tests/fixtures/verify/base' })
  assert.deepEqual([clean.ok, clean.errors, clean.target], [true, [], 'tests/fixtures/verify/base'])
  assert.ok(clean.summary.filesScanned > 0)

  const dirty = ok('verify_invariants', { target: 'tests/fixtures/verify', files: ['cases/css-color.css'] })
  assert.equal(dirty.ok, false)
  assert.deepEqual(dirty.errors.map(e => [e.rule, e.path]), Array(3).fill(['V01', 'cases/css-color.css']))
  assert.deepEqual(ok('verify_invariants', { files: [join(repo, 'tests/fixtures/verify/cases/css-color.css')] }).errors.length, 3)

  const many = ok('verify_invariants', { files: ['tests/fixtures/verify/cases/many-violations.tsx'] })
  assert.equal(many.errors.length, MAX_ITEMS)
  assert.equal(many.summary.errors, MAX_ITEMS + many.truncated.errors)

  const skipped = ok('verify_invariants', { files: ['package.json'] })
  assert.equal(skipped.summary.filesScanned, 0)
  assert.match(skipped.notes.at(-1), /没有扫描任何文件/)
})

test('verify_invariants rejects traversal, absolute and symlink escapes', t => {
  const { base, root, handler } = fixture(t)
  mkdirSync(join(base, 'outside'))
  writeFileSync(join(base, 'outside/secret.css'), '.secret { color: #123456 }')
  mkdirSync(join(root, 'app'))
  symlinkSync(join(base, 'outside'), join(root, 'app/link'))
  symlinkSync(join(base, 'outside/secret.css'), join(root, 'app/secret.css'))
  const escapes = ['..', '../outside', 'app/../../outside', 'app/..', '..\\outside', ' ../outside',
    '.[ADJACENT_PATCH]./outside', join(base, 'outside'), base, '/etc', 'a\0b', '', ' ']
  for (const target of [...escapes, 'app/link']) fails('PATH_NOT_ALLOWED', 'verify_invariants', { target }, handler)
  for (const file of [...escapes, '../../outside/secret.css', '.[ADJACENT_PATCH]./../outside/secret.css',
    'link', 'link/secret.css', 'secret.css', join(base, 'outside/secret.css')]) {
    const error = fails('PATH_NOT_ALLOWED', 'verify_invariants', { target: 'app', files: [file] }, handler)
    assert.ok(!error.message.includes('#123456'))
  }
  // 目录扫描同样不得经由链接读到外部文件；node_modules 本就不扫描，允许是链接。
  mkdirSync(join(root, 'nested/src/deep'), { recursive: true })
  symlinkSync(join(base, 'outside'), join(root, 'nested/node_modules'))
  writeFileSync(join(root, 'nested/src/a.css'), '.a { color: var(--primary) }')
  assert.equal(ok('verify_invariants', { target: 'nested' }, handler).ok, true)
  symlinkSync(join(base, 'outside/secret.css'), join(root, 'nested/src/deep/b.css'))
  fails('PATH_NOT_ALLOWED', 'verify_invariants', { target: 'nested' }, handler)
  fails('PATH_NOT_ALLOWED', 'verify_invariants', { files: ['nested/src'] }, handler)
  // 根目录之外的路径无论是否存在都返回同一错误，不泄露存在性。
  fails('PATH_NOT_ALLOWED', 'verify_invariants', { target: join(base, 'missing') }, handler)
  fails('PATH_NOT_FOUND', 'verify_invariants', { target: 'missing' }, handler)
  fails('VERIFY_FAILED', 'verify_invariants', { target: 'package.json' }, handler)
})

test('verify_invariants checks a virtual snippet, with the preset surface when given', () => {
  const before = temps()
  const code = '<div className="bg-card shadow-md">内容</div>'
  assert.equal(ok('verify_invariants', { code }).ok, true)
  assert.equal(ok('verify_invariants', { code, preset: 'GOV-01' }).context.preset, 'GOV-01')
  const flat = ok('verify_invariants', { code, preset: 'PRO-02' })
  assert.deepEqual([flat.ok, flat.target, flat.errors.map(e => e.rule)], [false, 'virtual:snippet.tsx', ['I7']])
  const css = ok('verify_invariants', { code: '.a { color: #fff; background: var(--card) }', filename: 'a.css', preset: 'PRO-02' })
  assert.deepEqual(css.errors.map(e => [e.rule, e.path, e.line]), [['V01', 'src/a.css', 1]])
  for (const preset of presetIds) {
    assert.equal(ok('verify_invariants', { code: '<p className="text-foreground">正文</p>', preset }).ok, true, preset)
  }
  for (const filename of ['../a.tsx', 'a/b.tsx', '/tmp/a.tsx', '..', '.env', '']) {
    fails('PATH_NOT_ALLOWED', 'verify_invariants', { code, filename })
  }
  for (const filename of ['a.txt', 'a.test.tsx']) fails('INVALID_ARGUMENT', 'verify_invariants', { code, filename })
  assert.deepEqual(temps(), before, 'temporary projects must be removed')
})

test('verify_invariants rejects ambiguous argument combinations', () => {
  for (const args of [{}, { files: [] }, { files: [1] }, { files: 'a' }, { code: '', target: '.' },
    { code: '', files: ['a'] }, { target: '.', preset: 'PRO-02' }, { target: '.', filename: 'a.css' }]) {
    fails('INVALID_ARGUMENT', 'verify_invariants', args)
  }
  fails('UNKNOWN_PRESET', 'verify_invariants', { code: '', preset: 'NOPE-99' })
})

// ———————————————————————————— synthesize_theme ————————————————————————————

test('synthesize_theme preserves the complete engine result and summarizes both contrast audits', () => {
  for (const options of [undefined, { hue: 0 }, { hue: 360 }, {
    hue: 174.5, chroma: 'vivid', surfaceTone: 'deep-navy', mode: 'dark', density: 'spacious',
    radius: 'soft', typography: 'editorial-serif', maxShowpiece: 0, intent: '突出文章标题与摘要'
  }]) {
    const theme = ok('synthesize_theme', options)
    const { passed, ...checks } = theme.contrastAudit
    assert.equal(passed, true)
    assert.deepEqual({ ...theme, contrastAudit: checks }, synthesizeTheme(options))
    assert.equal(theme.preflightBrief.lines.length, 4)
    assert.equal(theme.preflightBrief.markdown, theme.preflightBrief.lines.join('\n'))
  }
})

test('synthesize_theme reports invalid fields and engine validation errors as INVALID_ARGUMENT', () => {
  for (const args of [{ hue: -1 }, { hue: 361 }, { hue: '220' }, { hue: NaN }, { chroma: 'bright' },
    { surfaceTone: 'paper' }, { mode: 'both' }, { density: 'dense' }, { radius: 2 }, { typography: 'mono' },
    { maxShowpiece: 3 }, { maxShowpiece: 0.5 }, { intent: '  ' }, { intent: null }, { preset: 'PRO-02' }]) {
    const error = fails('INVALID_ARGUMENT', 'synthesize_theme', args)
    assert.ok(error.message.includes(Object.keys(args)[0]))
  }
})

// ———————————————————————————— audit_taste ————————————————————————————

test('audit_taste applies freeform token checks and respects a zero Showpiece limit', () => {
  const snippet = '<SpotlightCard style={{color:"#abc"}} />'
  const result = ok('audit_taste', { snippet, freeform: true, maxShowpiece: 0 })
  assert.deepEqual([result.passed, result.mode, result.preset, result.maxShowpiece], [false, 'freeform', null, 0])
  assert.deepEqual(result.issues.map(issue => issue.ruleId).sort(), ['AP-07', 'AP-08'])
  assert.ok(!('presetGuidance' in result))
  const normal = ok('audit_taste', { snippet, freeform: true })
  assert.equal(normal.maxShowpiece, 1)
  assert.deepEqual(normal.issues.map(issue => issue.ruleId), ['AP-07'])
})

test('audit_taste rejects conflicting modes and invalid limits without changing preset calls', () => {
  const args = { snippet: '<SpotlightCard />', preset: 'CRE-09' }
  const conflict = fails('INVALID_ARGUMENT', 'audit_taste', { ...args, freeform: true })
  assert.match(conflict.message, /freeform.*preset/)
  for (const bad of [{ freeform: 'true' }, { maxShowpiece: -1 }, { maxShowpiece: 3 }, { maxShowpiece: 1.5 }]) {
    fails('INVALID_ARGUMENT', 'audit_taste', { snippet: '', ...bad })
  }
  assert.deepEqual(ok('audit_taste', { ...args, freeform: false }), ok('audit_taste', args))
  assert.equal(ok('audit_taste', { ...args, maxShowpiece: 0 }).passed, false)
  assert.equal(ok('audit_taste', args).maxShowpiece, 2)
})

test('audit_taste scans virtual snippets and preserves auditFiles diagnostics and preset summary', () => {
  const clean = ok('audit_taste', { snippet: '<p>运行状态</p>' })
  assert.deepEqual(clean, { passed: true, score: 100, preset: null,
    summary: { filesScanned: 1, errors: 0, warnings: 0 }, issues: [] })
  const snippet = '<Card>\n  <Card>TBD</Card>\n</Card>'
  const preset = 'PRO-02'
  const result = ok('audit_taste', { snippet, preset })
  const expected = auditFiles([{ file: 'snippet.tsx', source: snippet }], { preset })
  const presetGuidance = ok('list_presets', { query: preset }).presets[0].tasteSummary
  assert.deepEqual(result, { passed: false, ...expected, presetGuidance })
  assert.deepEqual(result.summary, { filesScanned: 1, errors: 1, warnings: 1 })
  assert.equal(result.issues[0].line, 2)
  assert.equal(result.preset.id, preset)
  assert.ok(result.presetGuidance.intent)
})

test('audit_taste uses the virtual extension and strict only changes the warning verdict', () => {
  const args = { snippet: '.TBD { animation: spin 1s infinite }', filename: 'style.css' }
  const normal = ok('audit_taste', args)
  assert.deepEqual(normal.summary, { filesScanned: 1, errors: 0, warnings: 1 })
  assert.equal(normal.issues[0].file, 'style.css')
  assert.equal(normal.score, 95)
  assert.equal(normal.passed, true)
  assert.deepEqual(ok('audit_taste', { ...args, strict: true }), { ...normal, passed: false })
})

test('audit_taste reads distinct repository files with relative diagnostic paths', t => {
  const { root, handler } = fixture(t)
  const sources = [
    { file: 'page.jsx', source: '<Card><Card /></Card>' },
    { file: 'style.css', source: '@keyframes spin {}' },
    { file: 'index.html', source: '<p>运行状态</p>' }
  ]
  for (const { file, source } of sources) writeFileSync(join(root, file), source)
  const files = [...sources.map(entry => entry.file), './page.jsx']
  const { presetGuidance, ...report } = ok('audit_taste', { files, preset: 'GOV-01' }, handler)
  assert.ok(presetGuidance.singleScreenFocus)
  assert.deepEqual(report, { passed: false, ...auditFiles(sources, { preset: 'GOV-01' }) })
  assert.deepEqual(report.summary, { filesScanned: 3, errors: 1, warnings: 1 })
  const freeform = { freeform: true, maxShowpiece: 2 }
  assert.deepEqual(ok('audit_taste', { files, ...freeform }, handler), { passed: false, ...auditFiles(sources, freeform) })
})

test('audit_taste rejects traversal, all absolute paths and file or directory symlink escapes', t => {
  const { root, base, handler } = fixture(t)
  writeFileSync(join(root, 'ok.css'), '')
  mkdirSync(join(base, 'outside'))
  const secret = join(base, 'outside/secret.css')
  writeFileSync(secret, '.card .card {}')
  symlinkSync(secret, join(root, 'secret.css'))
  symlinkSync(join(base, 'outside'), join(root, 'link'))
  for (const file of ['../outside/secret.css', '..\\outside\\secret.css', 'sub/../ok.css', '.[ADJACENT_PATCH]./ok.css',
    secret, join(root, 'ok.css'), 'C:\\src\\page.tsx', 'secret.css', 'link/secret.css', '', 'a\0b']) {
    fails('PATH_NOT_ALLOWED', 'audit_taste', { files: ['ok.css', file] }, handler)
  }
  fails('PATH_NOT_FOUND', 'audit_taste', { files: ['missing.css'] }, handler)
  mkdirSync(join(root, 'directory.css'))
  fails('INVALID_ARGUMENT', 'audit_taste', { files: ['directory.css'] }, handler)
})

test('audit_taste rejects ambiguous inputs, unsupported files and unknown presets', () => {
  const files = ['tests/fixtures/verify/cases/css-color.css']
  for (const args of [{}, { snippet: '', files }, { snippet: '', files, filename: 'a.css' }, { files, filename: 'a.css' },
    { files: [] }, { files: [1] }, { files: ['package.json'] }, { snippet: null }, { snippet: '', strict: 'true' },
    { snippet: '', filename: 'a.txt' }, { snippet: '', extra: true }]) {
    fails('INVALID_ARGUMENT', 'audit_taste', args)
  }
  fails('PATH_NOT_ALLOWED', 'audit_taste', { snippet: '', filename: '../page.tsx' })
  for (const args of [{ snippet: '' }, { files }]) {
    fails('UNKNOWN_PRESET', 'audit_taste', { ...args, preset: 'NOPE-99' })
  }
})

// ———————————————————————————— compose_page 与 get_shadcn_item ————————————————————————————

const templates = (handler = handle) =>
  JSON.parse(handler(request('resources/read', { uri: 'hub://composer/templates' })).result.contents[0].text).templates

test('missing taste file leaves tools usable and invalid JSON is not treated as missing', t => {
  const { root, handler } = fixture(t)
  const path = join(root, 'registry/taste-contracts.json')
  const resource = () => handler(request('resources/read', { uri: 'hub://taste/contracts' }))
  rmSync(path, { force: true })
  assert.equal(JSON.parse(resource().result.contents[0].text).available, false)
  assert.ok(ok('list_presets', {}, handler).presets.every(p => p.tasteSummary === null))
  assert.equal(ok('get_preset_tokens', { preset: 'PRO-02' }, handler).tasteContract, null)
  fails('MISSING_TASTE_CONTRACT', 'check_preset_fit', { scenario: 'ops' }, handler)
  fails('MISSING_TASTE_CONTRACT', 'get_preflight_brief', { preset: 'PRO-02' }, handler)
  fails('MISSING_TASTE_CONTRACT', 'audit_taste', { snippet: '', preset: 'PRO-02' }, handler)
  assert.ok(templates(handler).every(t => t.tasteContract === null))
  assert.equal(ok('compose_page', { template: 'docs-changelog' }, handler).tasteContract, null)
  writeFileSync(path, '{')
  assert.equal(resource().error.code, -32603)
  assert.match(fails('INTERNAL', 'list_presets', {}, handler).message, /taste-contracts\.json/)
  assert.deepEqual(handler(request('ping')).result, {})
})

test('composer templates mirror composer.ts and only reference real presets and blocks', () => {
  const source = readFileSync(join(repo, 'showroom/src/lib/composer.ts'), 'utf8')
  for (const { id, name, scenario, recommendedPreset, blocks } of templates()) {
    for (const text of [`id: '${id}'`, `name: '${name}'`, `description: '${scenario}'`]) assert.ok(source.includes(text), text)
    assert.ok(source.includes(`blockIds: [${blocks.map(block => `'${block}'`).join(', ')}]`), id)
    assert.ok(presetIds.includes(recommendedPreset), id)
    for (const block of blocks) {
      assert.ok(registry.find(item => item.id === block && item.kind === 'block').compatiblePresets.includes(recommendedPreset))
    }
  }
})

test('compose_page renders every template by ID or name with its recommended preset', () => {
  const hub = loadHub()
  for (const { id, name, recommendedPreset, blocks, tasteContract } of templates()) {
    const page = ok('compose_page', { template: id })
    assert.deepEqual(page.tasteContract, tasteContract)
    assert.deepEqual(ok('compose_page', { template: name }), page)
    const { defaultMode } = hub.catalog.presets.find(p => p.id === recommendedPreset)
    assert.deepEqual([page.template, page.preset, page.mode, page.blockCount], [id, recommendedPreset, defaultMode, blocks.length])
    assert.deepEqual(page.blocks.map(block => block.id), blocks)
    assert.equal(page.cliCommand,
      `node scripts/hub.mjs export --preset ${recommendedPreset} --mode ${defaultMode} --blocks ${blocks.join(',')} --to ./design`)
    assert.deepEqual([...page.html.matchAll(/ data-block="([^"]+)">/g)].map(match => match[1]), blocks)
    for (const tag of ['<main>', '<h1', '<title>']) assert.equal(page.html.split(tag).length, 2, `${id} ${tag}`)
    assert.doesNotMatch(page.html, /<script|<link|@import|\ssrc=/)
  }
})

test('compose_page embeds the exported tokens for every preset and mode', () => {
  const hub = loadHub()
  for (const preset of presetIds) {
    for (const mode of ['light', 'dark']) {
      const { html, ...page } = ok('compose_page', { preset, mode, blocks: ['block-hero-cta'] })
      assert.deepEqual([page.preset, page.mode, page.template], [preset, mode, null])
      const css = exportTheme(hub, { preset, mode })['tokens.css'].replaceAll('<', '\\3c ')
      assert.ok(html.includes(`<style>${css}</style>`), `${preset}.${mode}`)
      assert.ok(html.includes(`<html lang="zh-CN" class="${mode}" data-mode="${mode}" data-preset="${preset}">`))
    }
  }
})

test('compose_page keeps order and repeats, and its command really runs', t => {
  const { base } = fixture(t)
  const blocks = ['block-faq-help-center', 'block-hero-cta', 'block-hero-cta']
  const page = ok('compose_page', { preset: 'READ-05', blocks })
  assert.equal(page.mode, 'dark')
  assert.equal(page.blockCount, 3)
  assert.deepEqual(page.blocks.map(block => [block.section, block.id]), blocks.map((id, i) => [`section-${i + 1}`, id]))
  const ids = [...page.html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1])
  assert.equal(new Set(ids).size, ids.length, 'element IDs must stay unique')

  const [node, script, ...args] = page.cliCommand.split(' ')
  assert.equal(node, 'node')
  const result = spawnSync(process.execPath, [join(repo, script), ...args], { cwd: base, encoding: 'utf8' })
  assert.deepEqual([result.status, result.stderr], [0, ''])
  const lock = JSON.parse(readFileSync(join(base, 'design/hub-lock.json'), 'utf8'))
  assert.deepEqual([lock.preset, lock.defaultMode, lock.blocks], ['READ-05', 'dark', [...new Set(blocks)]])
  // 任一已登记区块都能单独成页。
  for (const id of blockIds) assert.equal(ok('compose_page', { blocks: [id] }).blockCount, 1, id)
})

test('compose_page escapes the title and never treats it as a replacement pattern', () => {
  const title = `</title><script>alert("1")</script> $& $1 '石墨'`
  const escaped = '&lt;/title&gt;&lt;script&gt;alert(&quot;1&quot;)&lt;/script&gt; $&amp; $1 &#39;石墨&#39;'
  // block-faq-help-center 没有一级标题，页面会用标题补一个隐藏的 <h1>。
  const { html } = ok('compose_page', { blocks: ['block-faq-help-center'], title: `  ${title} ` })
  assert.ok(html.includes(`<title>${escaped}</title>`))
  assert.ok(html.includes(`<h1 class="sr-only">${escaped}</h1>`))
  assert.ok(!html.includes('<script'))
})

test('compose_page rejects unknown IDs and ambiguous arguments', t => {
  assert.deepEqual(fails('UNKNOWN_PRESET', 'compose_page', { preset: 'NOPE-99', template: 'saas-website' }).available.sort(), presetIds)
  const template = fails('UNKNOWN_TEMPLATE', 'compose_page', { template: 'saas-site' })
  assert.equal(template.suggestions[0].id, 'saas-website')
  assert.equal(template.available.length, 4)
  const block = fails('UNKNOWN_BLOCK', 'compose_page', { blocks: ['block-hero-cta', 'block-hero-ctas'] })
  assert.equal(block.suggestions[0].id, 'block-hero-cta')
  assert.match(block.message, /block-hero-ctas/)
  for (const id of ['button-group', '', '__proto__', 'constructor', '../../package.json', 'block-hero-cta; rm -rf /', 'x'.repeat(1e5)]) {
    fails('UNKNOWN_BLOCK', 'compose_page', { blocks: [id] })
  }
  for (const id of ['', '__proto__', '../saas-website']) fails('UNKNOWN_TEMPLATE', 'compose_page', { template: id })
  for (const args of [{}, { preset: 'PRO-02' }, { template: 'saas-website', blocks: ['block-hero-cta'] }, { blocks: [] },
    { blocks: 'block-hero-cta' }, { blocks: [1] }, { blocks: null }, { template: 1 }, { template: 'saas-website', mode: 'sepia' },
    { template: 'saas-website', title: ' ' }, { template: 'saas-website', title: 1 }, { template: 'saas-website', nope: 1 }]) {
    fails('INVALID_ARGUMENT', 'compose_page', args)
  }
  // schema 声明的上限与拼装引擎的 MAX_SECTIONS 一致。
  const { maxItems } = handle(request('tools/list')).result.tools.find(tool => tool.name === 'compose_page').inputSchema.properties.blocks
  assert.match(readFileSync(join(repo, 'showroom/src/lib/composer.ts'), 'utf8'), new RegExp(`MAX_SECTIONS = ${maxItems}\\b`))
  assert.equal(ok('compose_page', { blocks: Array(maxItems).fill('block-hero-cta') }).blockCount, maxItems)
  fails('INVALID_ARGUMENT', 'compose_page', { blocks: Array(maxItems + 1).fill('block-hero-cta') })

  const { root, handler } = fixture(t)
  const path = join(root, 'registry/components-registry.json')
  const data = JSON.parse(readFileSync(path, 'utf8'))
  data.items.find(item => item.id === 'block-hero-cta').compatiblePresets = ['GOV-01']
  writeFileSync(path, JSON.stringify(data))
  assert.deepEqual(fails('INCOMPATIBLE_BLOCK', 'compose_page', { preset: 'PRO-02', blocks: ['block-hero-cta'] }, handler).compatiblePresets, ['GOV-01'])
  rmSync(join(root, 'showroom'), { recursive: true })
  fails('INTERNAL', 'compose_page', { template: 'saas-website' }, handler)
  assert.deepEqual(handler(request('ping')).result, {})
})

test('get_shadcn_item equals the static endpoint for components and blocks', t => {
  const { base } = fixture(t)
  const before = temps()
  const samples = ['button-group', 'block-hero-cta', registry.find(item => item.tier === 'showpiece').id]
  for (const baseUrl of [undefined, 'http://localhost:3000/r/']) {
    const outDir = join(base, baseUrl ? 'local' : 'official')
    buildRegistryArtifacts({ root: repo, outDir, baseUrl })
    for (const id of samples) {
      const item = ok('get_shadcn_item', { id, ...baseUrl && { baseUrl } })
      assert.deepEqual(item, JSON.parse(readFileSync(join(outDir, id + '.json'), 'utf8')))
      assert.equal(item.$schema, 'https://ui.shadcn.com/schema/registry-item.json')
      assert.equal(item.type, id.startsWith('block-') ? 'registry:block' : 'registry:ui')
      assert.equal(item.files[0].content, registry.find(entry => entry.id === id).snippet)
      if (baseUrl) assert.equal(item.meta.url, `http://localhost:3000/r/${id}.json`)
    }
  }
  assert.deepEqual(temps(), before, 'temporary builds must be removed')
})

test('get_shadcn_item suggests close IDs and rejects unsafe input', () => {
  const before = temps()
  const error = fails('UNKNOWN_ITEM', 'get_shadcn_item', { id: 'buton-group' })
  assert.deepEqual(error.suggestions[0], { id: 'button-group', name: registry.find(item => item.id === 'button-group').name })
  assert.ok(error.suggestions.length <= 5)
  assert.match(error.message, /button-group/)
  assert.deepEqual(fails('UNKNOWN_ITEM', 'get_shadcn_item', { id: '../../../etc/passwd' }).suggestions, [])
  // registry / presets 是静态目录里的索引文件，不是条目。
  for (const id of ['', 'registry', 'presets', '__proto__', '../registry', 'button-group.json', 'button-group\0', '/etc/passwd']) {
    fails('UNKNOWN_ITEM', 'get_shadcn_item', { id })
  }
  for (const baseUrl of ['', 'ui.example.com', 'javascript:alert(1)', 'file:///etc', 'http://[', 'https://user:pass@example.com',
    'https://example.com/r?x=1', 'https://example.com/#r', 'https://example.com/a b']) {
    fails('INVALID_ARGUMENT', 'get_shadcn_item', { id: 'button-group', baseUrl })
  }
  for (const args of [{}, { id: 1 }, { id: null }, { id: 'button-group', baseUrl: 1 }, { id: 'button-group', outDir: '/tmp' }]) {
    fails('INVALID_ARGUMENT', 'get_shadcn_item', args)
  }
  assert.deepEqual(temps(), before, 'temporary builds must be removed after failures')
})

// ———————————————————————————— export_tokens_format 与原语目录 ————————————————————————————

const tokenFormats = ['style-dictionary', 'figma-variables', 'tailwind-v4', 'scss']

test('export_tokens_format equals the files written by the exporter CLI', t => {
  const { base } = fixture(t)
  const { properties, required } = handle(request('tools/list')).result.tools.find(tool => tool.name === 'export_tokens_format').inputSchema
  assert.deepEqual(required, ['preset', 'format'])
  assert.deepEqual(properties.format.enum, tokenFormats)
  // 导出脚本新增格式时此处失败，提醒同步工具的 enum 与文件名。
  assert.deepEqual(Object.keys(exportTokens({ preset: 'PRO-02' })), tokenFormats)
  for (const mode of ['light', 'dark', 'both']) {
    const out = join(base, mode)
    const cli = spawnSync(process.execPath, [join(repo, 'scripts/export-tokens-formats.mjs'),
      '--preset', 'PRO-02', '--format', 'all', '--mode', mode, '--out', out], { encoding: 'utf8' })
    assert.deepEqual([cli.status, cli.stderr], [0, ''])
    const results = tokenFormats.map(format => ok('export_tokens_format', { preset: 'PRO-02', format, mode }))
    assert.deepEqual(results.map(result => result.filename).sort(), readdirSync(out).sort())
    for (const [i, { content, ...meta }] of results.entries()) {
      assert.deepEqual(meta, { preset: 'PRO-02', format: tokenFormats[i], mode, filename: meta.filename })
      assert.equal(content, readFileSync(join(out, meta.filename), 'utf8'), meta.filename)
    }
  }
})

test('export_tokens_format covers every preset, honours mode and defaults to both', () => {
  for (const preset of presetIds) {
    for (const format of tokenFormats) assert.ok(ok('export_tokens_format', { preset, format }).content.length > 1000, `${preset} ${format}`)
  }
  const content = (format, mode) => ok('export_tokens_format', { preset: 'PRO-02', format, mode }).content
  for (const format of tokenFormats) {
    const result = call('export_tokens_format', { preset: 'PRO-02', format }).structuredContent
    assert.equal(result.mode, 'both')
    assert.equal(result.content, content(format, 'both'))
  }
  assert.deepEqual(Object.keys(JSON.parse(content('style-dictionary', 'both'))), ['light', 'dark'])
  assert.deepEqual(Object.keys(JSON.parse(content('style-dictionary', 'dark'))), ['dark'])
  assert.deepEqual(JSON.parse(content('figma-variables', 'light')).collections[0].modes, ['light'])
  assert.match(content('tailwind-v4', 'both'), /^@theme \{[\s\S]*\[data-mode="dark"\] \{/)
  assert.doesNotMatch(content('tailwind-v4', 'light'), /data-mode/)
  assert.match(content('scss', 'dark'), /^\$hub-[\s\S]*\$hub-tokens-dark: \(/)
})

test('export_tokens_format rejects unknown presets, formats and malformed arguments', t => {
  for (const preset of ['NOPE-99', 'pro-02', 'PRO-02 ', '', '__proto__', 'constructor', '../../package', 'PRO-02\0']) {
    const error = fails('UNKNOWN_PRESET', 'export_tokens_format', { preset, format: 'scss' })
    assert.deepEqual(error.available.sort(), presetIds)
  }
  for (const format of ['all', 'SCSS', 'less', '', '__proto__', 'constructor', 'toString']) {
    const { message } = fails('INVALID_ARGUMENT', 'export_tokens_format', { preset: 'PRO-02', format })
    for (const name of ['format', ...tokenFormats]) assert.ok(message.includes(name), message)
  }
  for (const args of [{}, { preset: 'PRO-02' }, { format: 'scss' }, { preset: 1, format: 'scss' }, { preset: null, format: 'scss' },
    { preset: 'PRO-02', format: ['scss'] }, { preset: 'PRO-02', format: 'scss', mode: 'sepia' },
    { preset: 'PRO-02', format: 'scss', mode: null }, { preset: 'PRO-02', format: 'scss', out: '/tmp/x' }]) {
    fails('INVALID_ARGUMENT', 'export_tokens_format', args)
  }
  // 预设每次调用时读取，移除后立即不可导出。
  const { root, handler } = fixture(t)
  rmSync(join(root, 'presets/MED-20.preset.json'))
  fails('UNKNOWN_PRESET', 'export_tokens_format', { preset: 'MED-20', format: 'scss' }, handler)
})

test('hub://primitives/catalog scans the .mjs and .css pairs on every read', async t => {
  const read = handler => JSON.parse(handler(request('resources/read', { uri: 'hub://primitives/catalog' })).result.contents[0].text)
  const catalog = read(handle)
  const files = readdirSync(join(repo, 'primitives/craft'))
  const pairs = files.filter(f => f.endsWith('.mjs') && files.includes(f.replace(/\.mjs$/, '.css'))).map(f => f.slice(0, -4)).sort()
  assert.ok(catalog.total >= 11)
  assert.equal(catalog.total, catalog.primitives.length)
  assert.equal(catalog.entry, 'primitives/craft/index.mjs')
  assert.deepEqual(catalog.primitives.map(p => p.name), pairs)
  for (const { name, mjs, css, exports } of catalog.primitives) {
    assert.deepEqual([mjs, css], [`primitives/craft/${name}.mjs`, `primitives/craft/${name}.css`])
    const module = await import(join(repo, mjs))
    assert.deepEqual([...exports].sort(), Object.keys(module).sort())
    assert.ok(exports.length && exports.every(key => typeof module[key] === 'function'), name)
  }

  const { root, handler } = fixture(t)
  writeFileSync(join(root, 'primitives/craft/future.mjs'), 'export function attachFuture() {}\n')
  assert.equal(read(handler).total, catalog.total, 'a module without its stylesheet is not a pair')
  writeFileSync(join(root, 'primitives/craft/future.css'), '')
  const next = read(handler)
  assert.equal(next.total, catalog.total + 1)
  assert.deepEqual(next.primitives.find(p => p.name === 'future'),
    { name: 'future', mjs: 'primitives/craft/future.mjs', css: 'primitives/craft/future.css', exports: ['attachFuture'] })
})

// ———————————————————————————— 分帧与子进程 ————————————————————————————

const frame = (text, eol = '\r\n') => `Content-Length: ${Buffer.byteLength(text)}${eol}${eol}${text}`

test('decoder handles both framings at every chunk size, including split UTF-8', () => {
  const stream = Buffer.from('{"a":"石墨"}\r\n\n' + frame('{"b":"预设"}') + frame('{"c":\n3}', '\n')
    + 'Content-Type: x\r\nContent-Length: 2\r\n\r\n{}' + '{"tail":1}')
  const expected = [['{"a":"石墨"}\r', false], ['{"b":"预设"}', true], ['{"c":\n3}', true], ['{}', true], ['{"tail":1}', false]]
  for (let size = 1; size <= stream.length; size++) {
    const seen = []
    const decoder = createDecoder((text, framed) => seen.push([text, framed]))
    for (let i = 0; i < stream.length; i += size) decoder.push(stream.subarray(i, i + size))
    decoder.end()
    assert.deepEqual(seen, expected, `chunk size ${size}`)
  }
})

test('decoder recovers after a broken header and reports a truncated frame', () => {
  const decode = text => {
    const seen = []
    const decoder = createDecoder(text => seen.push(text))
    decoder.push(Buffer.from(text))
    decoder.end()
    return seen
  }
  assert.deepEqual(decode('Content-Length: x\r\n\r\n{"a":1}\n'), [null, '{"a":1}'])
  assert.deepEqual(decode('Content-Length: 7\n{"a":1}\n'), [null, '{"a":1}'])
  assert.deepEqual(decode('Content-Length: 99\r\n\r\n{"a":1}'), [null])
})

const session = [
  JSON.stringify(request('initialize', init, 1)),
  JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
  JSON.stringify(request('tools/list', {}, 2)),
  '{broken',
  JSON.stringify(request('tools/call', { name: 'list_presets', arguments: { query: '石墨' } }, 3)),
  JSON.stringify(request('nope', {}, 4))
]

function checkSession(responses) {
  assert.deepEqual(responses.map(r => [r.id, r.error?.code]),
    [[1, undefined], [2, undefined], [null, -32700], [3, undefined], [4, -32601]])
  assert.ok(responses[3].result.structuredContent.presets.some(p => p.id === 'PRO-02'))
}

for (const args of [['scripts/hub.mjs', 'mcp'], ['scripts/mcp-server.mjs']]) {
  const run = input => {
    const result = spawnSync(process.execPath, args.map((arg, i) => i ? arg : join(repo, arg)),
      { cwd: tmpdir(), input, encoding: 'utf8', timeout: 20_000 })
    assert.ifError(result.error)
    assert.deepEqual([result.status, result.stderr], [0, ''])
    return result.stdout
  }

  test(`${args.join(' ')} serves newline-delimited JSON from any cwd`, () => {
    checkSession(run(session.join('\n') + '\n').trimEnd().split('\n').map(line => JSON.parse(line)))
  })

  test(`${args.join(' ')} mirrors Content-Length framing`, () => {
    let rest = Buffer.from(run(session.map(text => frame(text)).join('')))
    const responses = []
    while (rest.length) {
      const [header, length] = /^Content-Length: (\d+)\r\n\r\n/.exec(rest.toString('latin1'))
      const end = header.length + Number(length)
      responses.push(JSON.parse(rest.toString('utf8', header.length, end)))
      rest = rest.subarray(end)
    }
    checkSession(responses)
  })
}

test('all twelve tools and six resources work end to end over stdio', () => {
  const calls = [
    ['list_presets', { query: 'PRO-02' }, data => assert.equal(data.total, 1)],
    ['get_preset_tokens', { preset: 'PRO-02' }, data => assert.ok(data.tokens['--primary'])],
    ['search_components', { query: 'button-group' }, data => assert.equal(data.items[0].id, 'button-group')],
    ['list_primitives', { name: 'popover' }, data => assert.equal(data.total, 1)],
    ['verify_invariants', { code: '<p className="text-foreground">正文</p>', preset: 'PRO-02' }, data => assert.equal(data.ok, true)],
    ['compose_page', { template: 'admin-overview', title: '石墨总览' }, data => assert.match(data.html, /<title>石墨总览<\/title>/)],
    ['get_shadcn_item', { id: 'block-hero-cta' }, data => assert.equal(data.name, 'block-hero-cta')],
    ['export_tokens_format', { preset: 'PRO-02', format: 'tailwind-v4' }, data => assert.equal(data.filename, 'PRO-02.tailwind-v4.css')],
    ['check_preset_fit', { scenario: 'DevOps console' }, data => assert.equal(data.recommended[0].id, 'PRO-02')],
    ['get_preflight_brief', { preset: 'PRO-02' }, data => assert.equal(data.markdown.split('\n').length, 4)],
    ['audit_taste', { snippet: '<Card><Card /></Card>', preset: 'PRO-02' },
      data => assert.deepEqual([data.passed, data.score, data.preset.id], [false, 85, 'PRO-02'])],
    ['synthesize_theme', { mode: 'dark', hue: 252.5 },
      data => assert.deepEqual([data.options.hue, data.contrastAudit.passed, data.preflightBrief.lines.length], [252.5, true, 4])]
  ]
  const invalid = [
    ['get_preset_tokens', { preset: 'NOPE-99' }, 'UNKNOWN_PRESET'],
    ['search_components', { limit: 0 }, 'INVALID_ARGUMENT'],
    ['list_primitives', { name: '../../package' }, 'UNKNOWN_PRIMITIVE'],
    ['verify_invariants', { target: '../..' }, 'PATH_NOT_ALLOWED'],
    ['compose_page', { blocks: ['nope'] }, 'UNKNOWN_BLOCK'],
    ['compose_page', { template: 'nope' }, 'UNKNOWN_TEMPLATE'],
    ['compose_page', {}, 'INVALID_ARGUMENT'],
    ['get_shadcn_item', { id: 'nope' }, 'UNKNOWN_ITEM'],
    ['get_shadcn_item', { id: 'button-group', baseUrl: 'file:///etc' }, 'INVALID_ARGUMENT'],
    ['export_tokens_format', { preset: 'NOPE-99', format: 'scss' }, 'UNKNOWN_PRESET'],
    ['export_tokens_format', { preset: 'PRO-02', format: 'less' }, 'INVALID_ARGUMENT'],
    ['check_preset_fit', { scenario: '审批', limit: 6 }, 'INVALID_ARGUMENT'],
    ['get_preflight_brief', { preset: 'NOPE-99' }, 'UNKNOWN_PRESET'],
    ['synthesize_theme', { intent: '' }, 'INVALID_ARGUMENT'],
    ['audit_taste', { snippet: '', preset: 'PRO-02', freeform: true }, 'INVALID_ARGUMENT'],
    ['audit_taste', { files: ['../page.tsx'] }, 'PATH_NOT_ALLOWED'],
    ['audit_taste', { snippet: '', files: ['page.tsx'] }, 'INVALID_ARGUMENT']
  ]
  assert.deepEqual(calls.map(([name]) => name), toolNames)
  const messages = [
    request('initialize', init), { jsonrpc: '2.0', method: 'notifications/initialized' },
    request('tools/list', {}), request('resources/list', {}),
    ...[...calls, ...invalid].map(([name, args]) => request('tools/call', { name, arguments: args })),
    ...resourceUris.map(uri => request('resources/read', { uri })),
    request('resources/read', { uri: 'hub://composer/../presets' })
  ].map((message, i) => 'id' in message ? { ...message, id: i } : message)
  const child = spawnSync(process.execPath, [join(repo, 'scripts/mcp-server.mjs')], {
    cwd: tmpdir(), input: messages.map(message => JSON.stringify(message) + '\n').join(''), encoding: 'utf8', timeout: 20_000, maxBuffer: 2 ** 26
  })
  assert.ifError(child.error)
  assert.deepEqual([child.status, child.stderr], [0, ''])
  const responses = child.stdout.trimEnd().split('\n').map(line => JSON.parse(line))
  assert.ok(responses.every(response => response.jsonrpc === '2.0'))
  assert.deepEqual(responses.map(response => response.id), messages.filter(message => 'id' in message).map(message => message.id))

  const [, tools, resources, ...rest] = responses
  assert.deepEqual(tools.result.tools.map(tool => tool.name), toolNames)
  assert.deepEqual(resources.result.resources.map(resource => resource.uri), resourceUris)
  for (const [name, , check] of calls) {
    const { result } = rest.shift()
    assert.equal(result.isError, false, name)
    assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent)
    check(result.structuredContent)
  }
  for (const [name, args, code] of invalid) {
    const { result } = rest.shift()
    assert.deepEqual([result.isError, result.structuredContent.error.code], [true, code], `${name} ${JSON.stringify(args)}`)
  }
  for (const uri of resourceUris) {
    const [content] = rest.shift().result.contents
    assert.equal(content.uri, uri)
    assert.ok(Object.keys(JSON.parse(content.text)).length)
  }
  assert.equal(rest.shift().error.code, -32002)
  assert.equal(rest.length, 0)
})

test('an interactive stdio client can recover from errors, compose a page and run both checks', { timeout: 20_000 }, async t => {
  const child = spawn(process.execPath, [join(repo, 'scripts/hub.mjs'), 'mcp'], { stdio: ['pipe', 'pipe', 'inherit'] })
  t.after(() => child.kill())
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]()
  const ask = async (method, params, id) => {
    child.stdin.write(JSON.stringify(request(method, params, id)) + '\n')
    return JSON.parse((await lines.next()).value)
  }
  assert.equal((await ask('initialize', init, 'a')).result.serverInfo.name, 'ui-design-hub')
  const reply = await ask('tools/call', { name: 'verify_invariants', arguments: { target: '../..' } }, 'b')
  assert.deepEqual([reply.id, reply.result.structuredContent.error.code], ['b', 'PATH_NOT_ALLOWED'])
  assert.deepEqual((await ask('ping', {}, 'c')).result, {})
  const invoke = async (name, args) => {
    const { result } = await ask('tools/call', { name, arguments: args }, name)
    assert.equal(result.isError, false, result.content[0].text)
    return result.structuredContent
  }
  const { recommended } = await invoke('check_preset_fit', { scenario: 'DevOps console' })
  const { preset, lines: brief } = await invoke('get_preflight_brief', { preset: recommended[0].id })
  assert.equal(brief.length, 4)
  const { html } = await invoke('compose_page', { preset, template: 'admin-overview' })
  const filename = 'page.html'
  const audit = await invoke('audit_taste', { preset, filename, snippet: html })
  assert.equal(audit.passed, true)
  assert.equal(audit.preset.id, preset)
  const verification = await invoke('verify_invariants', { preset, filename, code: html })
  assert.equal(verification.summary.filesScanned, 1)
  assert.equal(verification.ok, verification.summary.errors === 0)
  const exited = once(child, 'exit')
  child.stdin.end()
  assert.deepEqual(await exited, [0, null])
})

test('hub.mjs documents mcp, rejects stray arguments and keeps other commands intact', () => {
  const cli = (...args) => spawnSync(process.execPath, [join(repo, 'scripts/hub.mjs'), ...args], { input: '', encoding: 'utf8' })
  const usage = cli('nope')
  assert.equal(usage.status, 2)
  assert.match(usage.stderr, /combos\|build\|export\|assets\|doctor\|mcp/)
  const stray = cli('mcp', '--nope')
  assert.deepEqual([stray.status, stray.stdout], [2, ''])
  assert.match(cli('combos', '--valid').stdout, /^light: \d+\/\d+\n$/)
})
