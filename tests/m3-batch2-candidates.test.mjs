import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { loadHub } from '../scripts/hub.mjs'
import { validateCandidate } from '../scripts/validate-preset-candidate.mjs'

// 第二批两套候选已转正。准入口径继续对“转正前的库”（即 18 套冻结基线）回归，避免与自身撞 ID。
const root = resolve(import.meta.dirname, '..')
const read = path => readFileSync(join(root, path), 'utf8')
const hub = loadHub()
const { catalog, contrasts, validate } = hub
const frozen = catalog.presets.filter(p => Number(p.id.split('-')[1]) <= 18)
const baseline = { ...hub, catalog: { ...catalog, presets: frozen } }
const { contrastPairs } = JSON.parse(read('registry/token-registry.json'))
const axes = ['palette', 'surface', 'density', 'typography']
const distance = (a, b) => axes.filter(axis => a.dims[axis] !== b.dims[axis]).length
const batch = ['EDU-19', 'MED-20'].map(id => {
  const text = read('presets/' + id + '.preset.json')
  return { id, text, preset: JSON.parse(text) }
})

for (const { id, text, preset } of batch) {
  test(`${id} — 对 18 套冻结基线五项准入全过，无违规、无提醒`, () => {
    const report = validateCandidate(JSON.parse(text), baseline, text)
    assert.equal(report.id, id)
    assert.equal(report.ok, true)
    assert.deepEqual(report.checks, {
      structure: 'pass', provenance: 'pass', rules: 'pass', contrast: 'pass', distance: 'pass'
    })
    assert.deepEqual(report.violations, [])
    assert.deepEqual(report.warnings, [])
    assert.equal(report.contrast.pairs, contrastPairs.length * 2)
  })

  test(`${id} — 本仓原创且已转正，不再滞留 candidates/，只引用四维键`, () => {
    assert.equal(preset.id, id)
    assert.equal(preset.status, 'approved')
    assert.equal(existsSync(join(root, 'candidates', id + '.preset.json')), false)
    assert.ok(catalog.presets.some(p => p.id === id))
    assert.deepEqual(preset.provenance, { source: 'UI-Design-Hub', license: 'original' })
    assert.deepEqual(Object.keys(preset.dims).sort(), [...axes].sort())
    for (const key of ['tokens', 'colors']) assert.ok(!Object.hasOwn(preset, key))
  })

  test(`${id} — 版本、中文名称、场景、正反关键词和记忆点齐全`, () => {
    assert.match(preset.version, /^\d+\.\d+\.\d+$/)
    const chinese = /\p{Script=Han}/u
    assert.match(preset.name, chinese)
    assert.match(preset.memoryPoint, chinese)
    for (const list of [preset.scenes, preset.keywords.positive, preset.keywords.negative]) {
      assert.ok(Array.isArray(list) && list.length > 0)
      for (const entry of list) assert.match(entry, chinese)
    }
  })

  test(`${id} — 与其余每套正式预设至少相差两维`, () => {
    for (const other of catalog.presets) {
      if (other.id === id) continue
      const d = distance(preset, other)
      assert.ok(d >= 2, `${id} 与 ${other.id} 仅相差 ${d} 维`)
    }
  })

  for (const mode of ['light', 'dark']) {
    test(`${id} — ${mode} 满足 R1–R4 且全部登记色对达标`, () => {
      validate(preset.dims, mode)
      const rows = contrasts.filter(row => row.id === preset.dims.palette && row.mode === mode)
      assert.equal(rows.length, contrastPairs.length)
      for (const { foreground, background, min } of contrastPairs) {
        const pair = rows.find(row => row.foreground === foreground && row.background === background)
        assert.ok(pair && pair.ratio >= min, `${foreground}/${background}`)
      }
    })
  }
}

test('第二批两套预设彼此至少相差两维', () => {
  assert.ok(distance(batch[0].preset, batch[1].preset) >= 2)
})

test('冻结库 18 套预设均已批准，文件名和内容与 de288f5 一致', () => {
  assert.equal(frozen.length, 18)
  for (const preset of frozen) assert.equal(preset.status, 'approved', preset.id)
  const digest = createHash('sha256')
  for (const name of frozen.map(p => p.id + '.preset.json').sort()) {
    digest.update(name).update('\0').update(readFileSync(join(root, 'presets', name))).update('\0')
  }
  assert.equal(digest.digest('hex'), '6053e5b3b8744d9323f309429afce8585808cf476848de1eec6de567c7a1a6d5')
})
