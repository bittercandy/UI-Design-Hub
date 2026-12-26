import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const batch = ['EDIT-16', 'FIN-17', 'SHOP-18']
const axes = ['palette', 'surface', 'density', 'typography']
const files = readdirSync(join(root, 'candidates')).filter(name => name.endsWith('.preset.json')).sort()

for (const file of files) {
  test(`候选准入 ${file} — CLI 通过且无违规、无提醒`, () => {
    const { status, stdout, stderr } = spawnSync(process.execPath,
      ['scripts/validate-preset-candidate.mjs', join('candidates', file), '--json'],
      { cwd: root, encoding: 'utf8' })
    assert.equal(status, 0, stderr || stdout)
    const report = JSON.parse(stdout)
    assert.equal(report.id + '.preset.json', file)
    assert.equal(report.ok, true)
    assert.deepEqual(report.violations, [])
    assert.deepEqual(report.warnings, [])
    assert.ok(report.nearest.distance >= 2)
  })
}

test('首批三套均为本仓原创候选，彼此至少相差两维', () => {
  const candidates = batch.map(id => {
    const file = id + '.preset.json'
    assert.ok(files.includes(file), `缺少 ${file}`)
    const candidate = JSON.parse(readFileSync(join(root, 'candidates', file), 'utf8'))
    assert.equal(candidate.id, id)
    assert.equal(candidate.status, 'candidate')
    assert.deepEqual(candidate.provenance, { source: 'UI-Design-Hub', license: 'original' })
    return candidate
  })
  for (const [i, a] of candidates.entries()) {
    for (const b of candidates.slice(i + 1)) {
      const distance = axes.filter(axis => a.dims[axis] !== b.dims[axis]).length
      assert.ok(distance >= 2, `${a.id} 与 ${b.id} 仅相差 ${distance} 维`)
    }
  }
})

test('冻结库 15 套预设的文件名和内容与 e782104 一致', () => {
  const dir = join(root, 'presets')
  const names = readdirSync(dir).filter(name => name.endsWith('.preset.json')).sort()
  assert.equal(names.length, 15)
  // 在不依赖 Git 历史的环境中也能检测已提交的改动。
  const frozen = createHash('sha256')
  for (const name of names) {
    frozen.update(name).update('\0').update(readFileSync(join(dir, name))).update('\0')
  }
  assert.equal(frozen.digest('hex'), '5ffb4827f0e8b3af36eed6195e8fedb925e3f381aef04d6bc4e72dd58a2da0fd')
})
