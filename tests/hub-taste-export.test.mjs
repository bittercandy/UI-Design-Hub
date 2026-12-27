import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { exportTheme, loadHub } from '../scripts/hub.mjs'

const hub = loadHub()
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const { presets, preflightPrompt } = JSON.parse(read('registry/taste-contracts.json'))
const { items } = JSON.parse(read('registry/components-registry.json'))

function checkExport(options) {
  const files = exportTheme(hub, options)
  const design = files['DESIGN.md']
  const lock = JSON.parse(files['hub-lock.json'])
  const count = design.trimEnd().split('\n').length
  assert.ok(count <= 250, `${options.preset}: ${count} lines`)
  assert.doesNotMatch(design, /{{|}}|\bundefined\b/)
  assert.equal(lock.preset, options.preset)
  assert.equal(lock.sha256['DESIGN.md'], createHash('sha256').update(design).digest('hex'))
  assert.equal(exportTheme(hub, options)['hub-lock.json'], files['hub-lock.json'])

  const taste = presets[options.preset]
  const section = design.match(/^### 1\.1 预设审美契约（(.+)）\n([\s\S]*?)^## 2\./m)
  assert.ok(section, options.preset)
  assert.equal(section[1], options.preset)
  const body = section[2]
  for (const [label, scenes] of [['适用场景', taste.suitableScenes], ['不适用场景', taste.unsuitableScenes]]) {
    const line = body.split('\n').find(row => row.startsWith('- ' + label))
    for (const scene of scenes) assert.ok(line?.includes(scene), scene)
  }
  const { level, whitespace, singleScreenFocus } = taste.densityRhythm
  for (const value of [level, whitespace, singleScreenFocus]) assert.ok(body.includes(value), value)
  const { l1Scale, bodyScale, minContrastAA, maxShowpiecePerPage } = taste.typeAndContrastAnchors
  for (const value of [l1Scale, bodyScale, minContrastAA + ':1', maxShowpiecePerPage + ' 项']) {
    assert.ok(body.includes(value), value)
  }
  const [, rules, brief] = body.split(/^#### (?:预设专属反模式|开工 4 行定调)\n/m)
  assert.deepEqual(rules.trim().split('\n'), taste.antiPatterns.map(rule => '- ' + rule))
  assert.deepEqual(brief.trim().split('\n'), preflightPrompt.map(prompt => '- [ ] ' + prompt))
  return { design, lock, count }
}

test('the taste registry covers all 20 presets and supplies exactly four preflight lines', () => {
  assert.equal(hub.catalog.presets.length, 20)
  assert.deepEqual(Object.keys(presets).sort(), hub.catalog.presets.map(p => p.id).sort())
  assert.equal(preflightPrompt.length, 4)
})

for (const { id: preset } of hub.catalog.presets) {
  test(`${preset} embeds its complete brief and preserves every compatible selection within 250 lines`, t => {
    const plain = checkExport({ preset })
    const select = kind => items.filter(item => item.kind === kind && item.compatiblePresets.includes(preset))
      .map(item => item.id)
    const components = select('component')
    const blocks = select('block')
    assert.ok(components.length && blocks.length)
    const full = checkExport({ preset, components: components.join(','), blocks: blocks.join(',') })
    assert.deepEqual(full.lock.components, components)
    assert.deepEqual(full.lock.blocks, blocks)
    assert.ok(full.design.startsWith(plain.design))
    const selection = full.design.slice(plain.design.length)
    assert.deepEqual([...selection.matchAll(/`([^`]+)`/g)].map(match => match[1]), [...components, ...blocks])
    t.diagnostic(`DESIGN.md: ${plain.count} lines plain, ${full.count} with ${components.length + blocks.length} items`)
  })
}
