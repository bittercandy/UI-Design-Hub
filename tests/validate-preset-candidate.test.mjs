import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { loadHub } from '../scripts/hub.mjs'
import { CHECKS, LICENSES, validateCandidate } from '../scripts/validate-preset-candidate.mjs'

const root = resolve(import.meta.dirname, '..')
const hub = loadHub()
const { presets } = hub.catalog

const valid = () => ({
  id: 'EDIT-21',
  name: '编辑部长文',
  version: '1.0.0',
  status: 'candidate',
  dims: { palette: 'plum', surface: 'paper', density: 'compact', typography: 'serif-reading' },
  defaultMode: 'light',
  scenes: ['专栏', '长文'],
  keywords: { positive: ['克制'], negative: ['霓虹'] },
  memoryPoint: '茄紫点缀的纸面长文',
  thumb: null,
  provenance: { source: 'https://github.com/jnsahaj/tweakcn', license: 'Apache-2.0', adaptedFrom: 'utils/theme-presets.ts' }
})

function sandbox(t) {
  const dir = mkdtempSync(join(tmpdir(), 'preset-candidate-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function run(...args) {
  const { status, stdout, stderr } = spawnSync(process.execPath,
    ['scripts/validate-preset-candidate.mjs', ...args], { cwd: root, encoding: 'utf8' })
  return { status, stdout, stderr }
}

function runText(t, text) {
  const file = join(sandbox(t), 'candidate.preset.json')
  writeFileSync(file, text)
  const { status, stdout, stderr } = run(file, '--json')
  return { status, stderr, result: JSON.parse(stdout) }
}

const runCandidate = (t, candidate) => runText(t, JSON.stringify(candidate))
const codes = result => result.violations.map(v => v.code)
const mutate = change => { const c = valid(); change(c); return c }

/** 断言候选被拒，且每条违规都来自预期代码（避免因别的原因碰巧失败）。 */
function rejects(label, change, ...expected) {
  const candidate = mutate(change)
  const result = validateCandidate(candidate, hub, JSON.stringify(candidate))
  assert.equal(result.ok, false, label)
  assert.deepEqual([...new Set(codes(result))].sort(), expected.sort(), label)
}

test('合法候选 exit 0，--json 结构完整', t => {
  const { status, stderr, result } = runCandidate(t, valid())
  assert.equal(status, 0, stderr)
  assert.equal(stderr, '')
  assert.deepEqual(Object.keys(result).sort(),
    ['checks', 'contrast', 'id', 'nearest', 'ok', 'violations', 'warnings'])
  assert.equal(result.ok, true)
  assert.equal(result.id, 'EDIT-21')
  assert.deepEqual(result.checks, Object.fromEntries(CHECKS.map(check => [check, 'pass'])))
  assert.deepEqual([result.violations, result.warnings], [[], []])
  const rows = hub.contrasts.filter(row => row.id === 'plum')
  assert.deepEqual(result.contrast,
    { palette: 'plum', pairs: rows.length, minimum: Math.min(...rows.map(row => row.ratio)) })
  assert.ok(result.nearest.distance >= 2)
})

test('文本输出以 PASS / FAIL 收尾', t => {
  const file = join(sandbox(t), 'c.preset.json')
  writeFileSync(file, JSON.stringify(valid()))
  const pass = run(file)
  assert.equal(pass.status, 0)
  assert.match(pass.stdout, /PASS "EDIT-21"\n$/)
  writeFileSync(file, JSON.stringify(mutate(c => { c.id = 'GOV-01' })))
  const fail = run(file)
  assert.equal(fail.status, 1)
  assert.match(fail.stdout, /ID_CONFLICT[\s\S]+FAIL "GOV-01"\n$/)
})

test('仅含必需字段的候选通过，并提醒补齐入库字段', t => {
  const { id, name, dims, defaultMode, provenance } = valid()
  const { status, result } = runCandidate(t, { id, name, dims, defaultMode, provenance })
  assert.equal(status, 0)
  assert.deepEqual(result.warnings.map(w => w.code), ['INCOMPLETE'])
})

test('允许列表内的协议逐一通过', () => {
  for (const license of LICENSES) {
    const provenance = license === 'original'
      ? { source: 'UI-Design-Hub 团队', license }
      : { source: 'owner/repo', license, adaptedFrom: 'themes/a.json' }
    const result = validateCandidate({ ...valid(), provenance }, hub)
    assert.equal(result.ok, true, license + ' ' + JSON.stringify(result.violations))
  }
})

test('ID 冲突 exit 1：原样、大小写、全角、空白与序号撞库', t => {
  const { status, result } = runCandidate(t, mutate(c => { c.id = 'GOV-01' }))
  assert.equal(status, 1)
  assert.deepEqual(codes(result), ['ID_CONFLICT'])
  for (const { id } of presets) rejects(id, c => { c.id = id }, 'ID_CONFLICT')
  for (const id of ['gov-01', 'Gov-01', 'ＧＯＶ-01', ' GOV-01', 'GOV-01\n']) {
    rejects(JSON.stringify(id), c => { c.id = id }, 'BAD_ID', 'ID_CONFLICT')
  }
  rejects('序号已占用', c => { c.id = 'EDIT-15' }, 'ID_CONFLICT')
})

test('ID 格式无效', () => {
  for (const id of ['', 'EDIT', 'EDIT-1', 'EDIT-021', 'EDIT-00', 'E-21', '1EDIT-21', 'EDIT_21', 'EDIT-21\n',
    'EDIT-21/../x', 'ЕDIT-21', 'A'.repeat(5000) + '-21', 21, null, ['EDIT-21']]) {
    rejects(JSON.stringify(id)?.slice(0, 40), c => { c.id = id }, 'BAD_ID')
  }
})

test('缺溯源或协议不允许 exit 1', t => {
  for (const [change, code] of [
    [c => { delete c.provenance.license }, 'BAD_LICENSE'],
    [c => { delete c.provenance.source }, 'BAD_SOURCE'],
    [c => { c.provenance.license = 'GPL-3.0' }, 'BAD_LICENSE'],
    [c => { c.provenance.license = 'Proprietary' }, 'BAD_LICENSE']
  ]) {
    const { status, result } = runCandidate(t, mutate(change))
    assert.equal(status, 1)
    assert.deepEqual(codes(result), [code])
    assert.equal(result.checks.provenance, 'fail')
  }
  rejects('整体缺失', c => { delete c.provenance }, 'MISSING_FIELD', 'MISSING_PROVENANCE')
  for (const value of [null, [], 'MIT', 1]) rejects('非对象', c => { c.provenance = value }, 'MISSING_PROVENANCE')
})

test('协议名混淆全部拒绝', () => {
  for (const license of ['mit', 'MIT ', 'MIT\u200b', 'MIT OR GPL-3.0', 'МIT', '', ' ', 'AGPL-3.0', 'CC-BY-NC-4.0',
    'UNLICENSED', 'Original', null, ['MIT'], { MIT: true }, 'constructor']) {
    rejects(JSON.stringify(license), c => { c.provenance.license = license }, 'BAD_LICENSE')
  }
})

test('空白、不可见、不可定位的 source 与 adaptedFrom 拒绝', () => {
  for (const blank of ['', '   ', '\t\n', '\u200b', '\u3164', '\u2800', '---', null, ['a/b'], 'x'.repeat(5000)]) {
    rejects('source ' + JSON.stringify(blank)?.slice(0, 20), c => { c.provenance.source = blank }, 'BAD_SOURCE')
    rejects('adaptedFrom ' + JSON.stringify(blank)?.slice(0, 20), c => { c.provenance.adaptedFrom = blank }, 'BAD_ADAPTED_FROM')
  }
  for (const source of ['unknown', 'github', 'http://github.com/a/b', 'https://', 'https://localhost/x',
    'https://user:pw@github.com/a/b', 'javascript:alert(1)', 'file:///etc/passwd', '../../etc', 'https://a.com/x y']) {
    rejects(source, c => { c.provenance.source = source }, 'BAD_SOURCE')
  }
  rejects('缺 adaptedFrom', c => { delete c.provenance.adaptedFrom }, 'BAD_ADAPTED_FROM')
})

test('以 original 掩盖上游来源被拒绝', () => {
  rejects('带 adaptedFrom', c => { c.provenance = { source: '本仓', license: 'original', adaptedFrom: 'x' } }, 'FALSE_ORIGINAL')
  for (const source of ['https://a.com/b', 'jnsahaj/tweakcn', 'github.com/jnsahaj/tweakcn', 'tweakcn.com']) {
    rejects(source, c => { c.provenance = { source, license: 'original' } }, 'FALSE_ORIGINAL')
  }
})

test('违反 R1–R4 exit 1，且标出规则与模式', t => {
  const cases = {
    R1: { palette: 'moss', surface: 'glass', density: 'spacious', typography: 'mono-tech' },
    R2: { palette: 'graphite', surface: 'brutal', density: 'spacious', typography: 'song-kai' },
    R3: { palette: 'signal', surface: 'flat', density: 'compact', typography: 'serif-reading' },
    R4: { palette: 'ocean-data', surface: 'paper', density: 'comfortable', typography: 'humanist' }
  }
  for (const [rule, dims] of Object.entries(cases)) {
    const { status, result } = runCandidate(t, { ...valid(), dims })
    assert.equal(status, 1, rule)
    assert.deepEqual([...new Set(codes(result))], [rule])
    assert.equal(result.checks.rules, 'fail')
  }
  // 深色默认不能绕过 R1：导出物同样包含浅色作用域。
  const dark = validateCandidate({ ...valid(), dims: cases.R1, defaultMode: 'dark' }, hub)
  assert.deepEqual(dark.violations.map(v => v.code), ['R1'])
  assert.match(dark.violations[0].message, /^light/)
})

test('区分度不足 2 维 exit 1：全部预设的同构与 1 维近亲', t => {
  const clone = runCandidate(t, { ...valid(), dims: presets[0].dims })
  assert.equal(clone.status, 1)
  assert.deepEqual(clone.result.nearest, { id: 'GOV-01', distance: 0 })
  const near = runCandidate(t, { ...valid(), dims: { ...presets[0].dims, palette: 'moss' } })
  assert.equal(near.status, 1)
  assert.deepEqual(codes(near.result), ['TOO_SIMILAR'])
  let checked = 0
  for (const preset of presets) {
    for (const [axis, options] of Object.entries(hub.catalog.dimensions)) {
      for (const { id } of options) {
        const result = validateCandidate({ ...valid(), dims: { ...preset.dims, [axis]: id } }, hub)
        assert.equal(result.checks.distance, 'fail', `${preset.id} ${axis}=${id}`)
        checked++
      }
    }
  }
  assert.equal(checked, presets.length * 25)
})

test('全部 1080 组四维的放行结果与 hub 规则、距离一致', () => {
  const [palettes, surfaces, densities, typographies] =
    Object.values(hub.catalog.dimensions).map(options => options.map(o => o.id))
  const legal = (dims, mode) => { try { hub.validate(dims, mode); return true } catch { return false } }
  let accepted = 0, total = 0
  for (const palette of palettes) for (const surface of surfaces)
    for (const density of densities) for (const typography of typographies) {
      const dims = { palette, surface, density, typography }
      const expected = legal(dims, 'light') && legal(dims, 'dark') &&
        presets.every(p => Object.keys(dims).filter(k => dims[k] !== p.dims[k]).length >= 2)
      assert.equal(validateCandidate({ ...valid(), dims }, hub).ok, expected, JSON.stringify(dims))
      accepted += expected
      total++
    }
  assert.equal(total, 1080)
  assert.ok(accepted > 0 && accepted < total)
})

test('对比度不达标或缺审计数据时拒绝', () => {
  const index = hub.contrasts.findIndex(row => row.id === 'plum' && row.mode === 'dark')
  const low = hub.contrasts.with(index, { ...hub.contrasts[index], ratio: 4.49 })
  const result = validateCandidate(valid(), { ...hub, contrasts: low })
  assert.deepEqual(codes(result), ['LOW_CONTRAST'])
  assert.match(result.violations[0].message, /plum\.dark .+ 4\.49 < 4\.5/)
  const absent = validateCandidate(valid(), { ...hub, contrasts: [] })
  assert.deepEqual(codes(absent), ['NO_CONTRAST_DATA', 'NO_CONTRAST_DATA'])
})

test('dims 与 defaultMode 无效时拒绝，依赖它的检查标为 skip 而非 pass', () => {
  for (const change of [
    c => { c.dims.palette = 'neon' }, c => { c.dims.palette = 'constructor' }, c => { delete c.dims.surface },
    c => { c.dims.extra = 'x' }, c => { c.dims = null }, c => { c.dims = [] }
  ]) rejects('dims', change, 'BAD_DIMS')
  // 单元素数组会被隐式转成字符串，不能借此避开规则匹配与维度比较。
  const array = validateCandidate(mutate(c => { c.dims = { ...presets[0].dims, palette: ['civic'] } }), hub)
  assert.deepEqual(codes(array), ['BAD_DIMS'])
  assert.deepEqual(array.checks,
    { structure: 'fail', provenance: 'pass', rules: 'skip', contrast: 'skip', distance: 'skip' })
  for (const mode of ['Light', 'auto', '', null, ['light']]) rejects('mode', c => { c.defaultMode = mode }, 'BAD_MODE')
})

test('原型污染、重复键、夹带字段拒绝，且不污染 Object.prototype', t => {
  const text = JSON.stringify(valid())
  for (const [label, attack, expected] of [
    ['顶层 __proto__', text.replace('{', '{"__proto__":{"polluted":1},'), 'POLLUTION_KEY'],
    ['dims.__proto__', text.replace('"dims":{', '"dims":{"__proto__":{"polluted":1},'), 'POLLUTION_KEY'],
    ['provenance 只在 __proto__ 中', text.replace('"provenance":{', '"provenance":{"__proto__":{'
      ).replace(/\}\}$/, '}}}'), 'POLLUTION_KEY'],
    ['转义写法', text.replace('{', '{"\\u005f_proto__":{},'), 'POLLUTION_KEY'],
    ['constructor', text.replace('{', '{"constructor":{"prototype":{}},'), 'POLLUTION_KEY'],
    ['重复 license', text.replace('"license":', '"license":"GPL-3.0","license":'), 'DUPLICATE_KEY'],
    ['夹带色值', text.replace('{', '{"tokens":{"--primary":"#eee"},'), 'UNKNOWN_FIELD']
  ]) {
    const { status, result } = runText(t, attack)
    assert.equal(status, 1, label)
    assert.ok(codes(result).includes(expected), label + ' ' + codes(result))
  }
  const hostile = JSON.parse(text.replace('{', '{"__proto__":{"polluted":1},'))
  validateCandidate(hostile, hub)
  assert.equal({}.polluted, undefined)
  const quoted = mutate(c => { c.name = '含 "a": \\ 的名字' })
  assert.equal(validateCandidate(quoted, hub, JSON.stringify(quoted)).ok, true)
})

test('名称与可选字段类型错误拒绝', () => {
  for (const name of ['', '  ', '\u200b', null, 1]) rejects('name', c => { c.name = name }, 'BAD_NAME')
  for (const [key, value] of [['scenes', 'x'], ['scenes', []], ['keywords', { positive: ['a'] }], ['memoryPoint', ' '],
    ['status', 'verified'], ['version', '1'], ['thumb', {}]]) {
    rejects(key, c => { c[key] = value }, 'BAD_FIELD')
  }
})

test('合法 JSON 但顶层非对象 exit 1', t => {
  for (const text of ['null', '[]', '"EDIT-16"', '1']) {
    const { status, result } = runText(t, text)
    assert.equal(status, 1, text)
    assert.deepEqual(codes(result), ['NOT_OBJECT'])
  }
  const empty = runText(t, '{}')
  assert.equal(empty.status, 1)
  assert.equal(codes(empty.result).filter(code => code === 'MISSING_FIELD').length, 5)
})

test('参数错误、缺文件、坏 JSON exit 2', t => {
  const dir = sandbox(t)
  const file = (name, data) => { const path = join(dir, name); writeFileSync(path, data); return path }
  const good = file('good.preset.json', JSON.stringify(valid()))
  for (const [label, ...args] of [
    ['无参数'], ['空路径', ''], ['多个文件', good, good], ['未知参数', good, '--force'],
    ['缺文件', join(dir, 'missing.json')], ['目录', dir], ['超长路径', join(dir, 'x'.repeat(5000))],
    ['坏 JSON', file('bad.json', '{"id":')], ['空文件', file('empty.json', '')],
    ['BOM', file('bom.json', '\ufeff' + JSON.stringify(valid()))],
    ['非 UTF-8', file('latin.json', Buffer.from([0x22, 0xff, 0x22]))],
    ['超大文件', file('huge.json', ' '.repeat(65537))]
  ]) {
    const { status, stdout, stderr } = run(...args)
    assert.equal(status, 2, label)
    assert.equal(stdout, '', label)
    assert.match(stderr, /^validate-preset-candidate: /, label)
  }
  const { status, stdout } = run(join(dir, 'missing.json'), '--json')
  assert.equal(status, 2)
  assert.deepEqual(Object.keys(JSON.parse(stdout)), ['ok', 'error'])
})

test('既有全部预设两种模式都满足 R1–R4，准入口径未误伤存量', () => {
  for (const preset of presets) for (const mode of hub.catalog.modes) hub.validate(preset.dims, mode)
  const schema = JSON.parse(readFileSync(join(root, 'schemas/components-registry.v1.schema.json'), 'utf8'))
  const { pattern } = schema.properties.items.items.properties.compatiblePresets.items
  assert.match('EDIT-16', new RegExp(pattern))
})
