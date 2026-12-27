import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { exportTheme, loadHub } from '../scripts/hub.mjs'
import { PROTOCOL_VERSIONS, createDecoder, createMcpHandler } from '../scripts/mcp-server.mjs'
import { MAX_ITEMS } from '../scripts/verify-invariants.mjs'

const repo = resolve(import.meta.dirname, '..')
const handle = createMcpHandler({ root: repo })
const registry = JSON.parse(readFileSync(join(repo, 'registry/components-registry.json'), 'utf8')).items
const presetIds = readdirSync(join(repo, 'presets')).filter(f => f.endsWith('.preset.json')).map(f => f.split('.')[0]).sort()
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
  for (const path of ['package.json', 'presets', 'primitives', 'registry', 'templates', 'tokens']) {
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
    assert.ok(result.serverInfo.version)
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

test('tools/list exposes the five read-only tools with closed input schemas', () => {
  const { tools } = handle(request('tools/list')).result
  assert.deepEqual(tools.map(tool => tool.name),
    ['list_presets', 'get_preset_tokens', 'search_components', 'list_primitives', 'verify_invariants'])
  for (const { description, inputSchema, annotations } of tools) {
    assert.ok(description)
    assert.equal(inputSchema.type, 'object')
    assert.equal(inputSchema.additionalProperties, false)
    assert.equal(annotations.readOnlyHint, true)
  }
})

test('resources/list entries are all readable and mirror the repository', () => {
  const { resources } = handle(request('resources/list')).result
  assert.deepEqual(resources.map(r => r.uri), ['hub://presets', 'hub://registry/components', 'hub://primitives'])
  const [presets, components, primitives] = resources.map(({ uri, mimeType }) => {
    const { contents } = handle(request('resources/read', { uri })).result
    assert.equal(contents.length, 1)
    assert.deepEqual([contents[0].uri, contents[0].mimeType], [uri, mimeType])
    return JSON.parse(contents[0].text)
  })
  assert.deepEqual(presets.presets.map(p => p.id).sort(), presetIds)
  assert.deepEqual(components.items, registry)
  assert.deepEqual(primitives, ok('list_primitives'))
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
  const temps = () => readdirSync(tmpdir()).filter(name => /^hub-mcp-(?!test-)/.test(name)).sort()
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

test('an interactive client gets each reply while stdin stays open', { timeout: 20_000 }, async t => {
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
