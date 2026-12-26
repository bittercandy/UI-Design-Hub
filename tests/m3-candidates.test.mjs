import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { loadHub } from '../scripts/hub.mjs'
import { validateCandidate } from '../scripts/validate-preset-candidate.mjs'

// 首批三套候选已转正。准入口径继续对“转正前的库”（即 15 套冻结基线）回归，避免与自身撞 ID。
const root = resolve(import.meta.dirname, '..')
const batch = ['EDIT-16', 'FIN-17', 'SHOP-18']
const axes = ['palette', 'surface', 'density', 'typography']
const hub = loadHub()
const frozen = hub.catalog.presets.filter(p => Number(p.id.split('-')[1]) <= 15)
const baseline = { ...hub, catalog: { ...hub.catalog, presets: frozen } }
const read = id => readFileSync(join(root, 'presets', id + '.preset.json'), 'utf8')

for (const id of batch) {
  test(`转正预设 ${id} — 对冻结基线五关全过，无违规、无提醒`, () => {
    const text = read(id)
    const report = validateCandidate(JSON.parse(text), baseline, text)
    assert.equal(report.id, id)
    assert.equal(report.ok, true)
    assert.deepEqual(report.violations, [])
    assert.deepEqual(report.warnings, [])
    assert.ok(report.nearest.distance >= 2)
  })
}

test('首批三套均为本仓原创且已转正，彼此至少相差两维', () => {
  for (const id of batch) assert.equal(existsSync(join(root, 'candidates', id + '.preset.json')), false)
  const presets = batch.map(id => {
    const preset = JSON.parse(read(id))
    assert.equal(preset.id, id)
    assert.equal(preset.status, 'approved')
    assert.deepEqual(preset.provenance, { source: 'UI-Design-Hub', license: 'original' })
    return preset
  })
  for (const [i, a] of presets.entries()) {
    for (const b of presets.slice(i + 1)) {
      const distance = axes.filter(axis => a.dims[axis] !== b.dims[axis]).length
      assert.ok(distance >= 2, `${a.id} 与 ${b.id} 仅相差 ${distance} 维`)
    }
  }
})

test('冻结库 15 套预设的文件名和内容与 e782104 一致', () => {
  const names = frozen.map(p => p.id + '.preset.json').sort()
  assert.equal(names.length, 15)
  // 在不依赖 Git 历史的环境中也能检测已提交的改动。
  const digest = createHash('sha256')
  for (const name of names) {
    digest.update(name).update('\0').update(readFileSync(join(root, 'presets', name))).update('\0')
  }
  assert.equal(digest.digest('hex'), '5ffb4827f0e8b3af36eed6195e8fedb925e3f381aef04d6bc4e72dd58a2da0fd')
})
