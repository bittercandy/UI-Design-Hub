import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { loadHub } from '../scripts/hub.mjs'
import { createMcpHandler, readTasteContracts } from '../scripts/mcp-server.mjs'
import { runDoctor } from '../scripts/doctor.mjs'

const repo = resolve(import.meta.dirname, '..')
const file = 'registry/taste-contracts.json'
const schemaPath = 'schemas/taste-contracts.v1.schema.json'
const approved = loadHub().catalog.presets.filter(p => p.status === 'approved')
const read = path => JSON.parse(readFileSync(join(repo, path), 'utf8'))
const save = (root, data) => writeFileSync(join(root, file), JSON.stringify(data))

function contracts() {
  return {
    schemaVersion: 1,
    globalAntiPatterns: [{ id: 'A1', rule: '禁止用装饰抢占操作区' }],
    preflightPrompt: ['场景', '预设', '首屏主角', '动效预算'],
    presets: Object.fromEntries(approved.map(({ id, dims, scenes, memoryPoint }) => [id, {
      intent: memoryPoint, suitableScenes: scenes, unsuitableScenes: ['艺术展览'],
      densityRhythm: { level: dims.density, whitespace: '按信息分组留白', singleScreenFocus: scenes[0] },
      antiPatterns: ['并列主操作'],
      typeAndContrastAnchors: { l1Scale: '2rem', bodyScale: '1rem', minContrastAA: 4.5, maxShowpiecePerPage: 2 },
      recommendedPairs: { blocks: ['block-hero-cta'], primitives: ['press', 'dialog-sheet'] }
    }])),
    templates: Object.fromEntries(['saas-website', 'ai-landing', 'admin-overview', 'docs-changelog'].map(id =>
      [id, { intent: '拼装 ' + id, primaryFocus: '主操作', avoid: ['重复标题'] }]))
  }
}

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'hub-taste-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const path of [schemaPath, 'tokens', 'presets', 'templates', 'registry', 'primitives/craft',
    'showroom/src/lib/composer.ts', 'showroom/src/signatures', 'scripts/hub.mjs', 'scripts/starter-html.mjs',
    'scripts/mcp-server.mjs', 'scripts/verify-invariants.mjs', 'scripts/build-shadcn-registry.mjs',
    'scripts/export-tokens-formats.mjs']) {
    cpSync(join(repo, path), join(root, path), { recursive: true })
  }
  const data = contracts()
  save(root, data)
  return { root, data }
}

function client(root) {
  const handle = createMcpHandler({ root })
  function request(method, params) {
    const { result, error } = handle({ jsonrpc: '2.0', id: 1, method, params })
    assert.equal(error, undefined, error?.message)
    return result
  }
  return {
    readResource: uri => JSON.parse(request('resources/read', { uri }).contents[0].text),
    call(name, args = {}) {
      const result = request('tools/call', { name, arguments: args })
      assert.equal(result.isError, false, result.structuredContent.error?.message)
      assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent)
      return result.structuredContent
    }
  }
}

test('Draft 2020-12 schema requires every v1 field and closes nested records', t => {
  const { root, data } = fixture(t)
  assert.equal(read(schemaPath).$schema, 'https://json-schema.org/draft/2020-12/schema')
  assert.deepEqual(readTasteContracts(root), data)
  const preset = data.presets['PRO-02']
  for (const record of [data, data.globalAntiPatterns[0], preset, preset.densityRhythm,
    preset.typeAndContrastAnchors, preset.recommendedPairs, data.templates['docs-changelog']]) {
    for (const [key, value] of Object.entries(record)) {
      delete record[key]
      save(root, data)
      assert.throws(() => readTasteContracts(root), new RegExp('missing ' + key))
      record[key] = value
    }
    record.unexpected = 1
    save(root, data)
    assert.throws(() => readTasteContracts(root), /unknown field unexpected/)
    delete record.unexpected
  }
})

test('v1 rejects invalid maps, prompt length, content, anchors and recommended IDs', t => {
  const { root, data } = fixture(t)
  const p = data.presets['PRO-02']
  for (const [record, key, invalid] of [
    [data, 'schemaVersion', [2, '1']], [data, 'globalAntiPatterns', [[], ['A1']]],
    [data, 'preflightPrompt', [data.preflightPrompt.slice(1), [...data.preflightPrompt, '第五行'], ['a', 'b', 'c', 4]]],
    [data, 'presets', [{}, { 'not-a-preset': p }]], [data, 'templates', [[], {}]],
    [p, 'intent', ['  ', null]], [p, 'suitableScenes', [[]]], [p, 'unsuitableScenes', [[' ']]],
    [p, 'antiPatterns', ['text']], [p.densityRhythm, 'level', ['unknown']],
    [p.typeAndContrastAnchors, 'l1Scale', [0, '']], [p.typeAndContrastAnchors, 'bodyScale', [false]],
    [p.typeAndContrastAnchors, 'minContrastAA', [3, 22]],
    [p.typeAndContrastAnchors, 'maxShowpiecePerPage', [-1, 1.5, 3]],
    [p.recommendedPairs, 'blocks', [[], ['../hero']]], [p.recommendedPairs, 'primitives', [['press', 'press']]],
    [data.templates['ai-landing'], 'avoid', [[], '  ', [null]]]
  ]) {
    const previous = record[key]
    for (const bad of invalid) {
      record[key] = bad
      save(root, data)
      assert.throws(() => readTasteContracts(root), new RegExp(key), key)
    }
    record[key] = previous
  }
})

function verifyCatalog(root, data) {
  const { call, readResource } = client(root)
  const { globalAntiPatterns, preflightPrompt } = data
  assert.deepEqual(readResource('hub://taste/contracts'), data)
  const list = call('list_presets')
  assert.equal(list.total, 20)
  assert.deepEqual(list, readResource('hub://presets'))
  for (const { id, tasteSummary } of list.presets) {
    const preset = data.presets[id]
    assert.deepEqual(tasteSummary, {
      intent: preset.intent, unsuitableScenes: preset.unsuitableScenes,
      singleScreenFocus: preset.densityRhythm.singleScreenFocus,
      maxShowpiecePerPage: preset.typeAndContrastAnchors.maxShowpiecePerPage
    }, id)
    assert.deepEqual(call('get_preset_tokens', { preset: id }).tasteContract,
      { ...preset, globalAntiPatterns, preflightPrompt }, id)
  }
  const { templates } = readResource('hub://composer/templates')
  for (const { id, recommendedPreset, tasteContract } of templates) {
    assert.ok(data.templates[id], id)
    assert.deepEqual(tasteContract, { template: data.templates[id], preset: data.presets[recommendedPreset],
      globalAntiPatterns, preflightPrompt })
    assert.deepEqual(call('compose_page', { template: id }).tasteContract, tasteContract)
  }
  const report = runDoctor({ root })
  const ecosystem = report.checks.find(c => c.id === 'ecosystem')
  assert.ok(report.ok, JSON.stringify(report.checks.filter(c => !c.ok)))
  assert.match(ecosystem.detail, /taste 20\/20\b/)
}

test('all 20 fixture presets and all Composer templates reach MCP and pass doctor', t => {
  const { root, data } = fixture(t)
  verifyCatalog(root, data)
})

if (existsSync(join(repo, file))) {
  test('published taste contracts cover 20/20 approved presets and all templates', () => verifyCatalog(repo, read(file)))
}

test('a live MCP client sees edits and honors preset overrides and custom blocks', t => {
  const { root, data } = fixture(t)
  const { call, readResource } = client(root)
  const preset = 'PRO-02'
  const template = 'saas-website'
  const original = call('get_preset_tokens', { preset })
  data.presets[preset].intent = '更新后的定调'
  save(root, data)
  assert.notEqual(original.tasteContract.intent, data.presets[preset].intent)
  assert.equal(call('list_presets', { query: preset }).presets[0].tasteSummary.intent, data.presets[preset].intent)
  assert.equal(call('get_preset_tokens', { preset }).tasteContract.intent, data.presets[preset].intent)
  assert.deepEqual(readResource('hub://taste/contracts'), data)
  const composed = call('compose_page', { template, preset }).tasteContract
  assert.deepEqual(composed.template, data.templates[template])
  assert.deepEqual(composed.preset, data.presets[preset])
  assert.deepEqual(call('compose_page', { blocks: ['block-hero-cta'], preset }).tasteContract,
    { ...composed, template: null })
})

test('ecosystem distinguishes missing approvals, density mismatches, components and unknown primitives', t => {
  const { root, data } = fixture(t)
  data.presets['FAKE-99'] = data.presets['MED-20']
  delete data.presets['MED-20']
  const p = data.presets['PRO-02']
  p.densityRhythm.level = 'spacious'
  p.recommendedPairs.blocks.push('button-group', 'block-missing')
  p.recommendedPairs.primitives.push('unknown-primitive')
  save(root, data)
  const report = runDoctor({ root })
  assert.deepEqual(report.checks.filter(c => !c.ok).map(c => c.id), ['ecosystem'])
  const { detail, errors } = report.checks.find(c => c.id === 'ecosystem')
  assert.match(detail, /taste 18\/20/)
  for (const text of ['MED-20', 'FAKE-99', 'PRO-02.densityRhythm.level', 'button-group', 'block-missing', 'unknown-primitive']) {
    assert.ok(errors.some(error => error.includes(text)), text)
  }
})
