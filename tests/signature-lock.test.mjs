import test from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { exportTheme, loadHub } from '../scripts/hub.mjs'
import { verify } from '../scripts/verify-invariants.mjs'

const hub = loadHub()
assert.equal(hub.catalog.presets.length, 18)

for (const { id, dims } of hub.catalog.presets) {
  for (const mode of ['light', 'dark']) {
    test(`signature ${id} / ${mode} — full and single-file verification with lock`, t => {
      const target = mkdtempSync(join(import.meta.dirname, '.signature-'))
      t.after(() => rmSync(target, { recursive: true, force: true }))
      const design = join(target, 'design')
      mkdirSync(design)
      const bundle = exportTheme(hub, { preset: id, mode })
      assert.deepEqual(Object.keys(bundle).sort(), ['DESIGN.md', 'hub-lock.json', 'theme.css', 'tokens.css', 'tokens.json'])
      for (const [name, content] of Object.entries(bundle)) writeFileSync(join(design, name), content)
      assert.equal(JSON.parse(readFileSync(join(design, 'hub-lock.json'), 'utf8')).defaultMode, mode)

      mkdirSync(join(target, 'src'))
      const path = `src/${id}.tsx`
      copyFileSync(join(import.meta.dirname, '../showroom/src/signatures', id + '.tsx'), join(target, path))
      for (const files of [null, [path]]) {
        const { context, summary, violations, uncovered } = verify({ target, files })
        assert.equal(context.lock, 'design/hub-lock.json')
        assert.equal(context.preset, id)
        assert.equal(context.surface, dims.surface)
        assert.equal(summary.filesScanned, 1)
        assert.equal(summary.errors, 0, JSON.stringify(violations))
        assert.equal(summary.uncovered, 0, JSON.stringify(uncovered))
      }
    })
  }
}
