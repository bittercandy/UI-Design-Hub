import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { catalog, lookOf, type Look, type Mode } from '../src/lib/catalog'
import { cliCommand, draftPreset, EXPORT_FILES, exportFiles } from '../src/lib/exporters'

const root = resolve(import.meta.dirname, '..', '..')
const tmp = mkdtempSync(join(tmpdir(), 'showroom-export-'))
afterAll(() => rmSync(tmp, { recursive: true, force: true }))
const preset = (id: string) => catalog.presets.find(p => p.id === id)!

function viaCli(look: Look, mode: Mode, name: string) {
  const dir = join(tmp, name)
  const cmd = cliCommand(look, mode, dir)
  const args = cmd.replace('node scripts/hub.mjs ', '').split(' ')
  execFileSync(process.execPath, [join(root, 'scripts', 'hub.mjs'), ...args], { cwd: root })
  return Object.fromEntries(EXPORT_FILES.map(f => [f, readFileSync(join(dir, f), 'utf8')]))
}

const cases: [string, Look, Mode][] = [
  ['READ-04', lookOf(preset('READ-04')), 'light'],
  ['DATA-11', lookOf(preset('DATA-11')), 'dark'],
  ['A11Y-13 dark', lookOf(preset('A11Y-13')), 'dark'],
  ['READ-04 + soft', { base: 'READ-04', dims: { ...preset('READ-04').dims, surface: 'soft' } }, 'light'],
  ['PRO-02 custom', { base: 'PRO-02', dims: { palette: 'plum', surface: 'brutal', density: 'spacious', typography: 'mono-tech' } }, 'dark']
]

describe('导出内容生成（与 hub.mjs export 字节一致）', () => {
  for (const [name, look, mode] of cases) {
    it(name, async () => {
      const web = await exportFiles(look, mode)
      const cli = viaCli(look, mode, name.replace(/\W+/g, '_'))
      for (const f of EXPORT_FILES) expect(web[f], f).toBe(cli[f])
    })
  }
  it('违规组合拒绝导出', async () => {
    await expect(exportFiles({ base: 'GOV-01', dims: { ...preset('GOV-01').dims, surface: 'glass' } }, 'light')).rejects.toThrow('R1')
  })
  it('CLI 命令只带差异维度', () => {
    expect(cliCommand(lookOf(preset('READ-04')), 'light')).toBe('node scripts/hub.mjs export --preset READ-04 --mode light --to ./design')
    expect(cliCommand({ base: 'READ-04', dims: { ...preset('READ-04').dims, surface: 'soft' } }, 'dark'))
      .toBe('node scripts/hub.mjs export --preset READ-04 --surface soft --mode dark --to ./design')
  })
  it('草稿 preset.json 结构对齐预设文件', () => {
    const d = draftPreset({ id: 'DRAFT-01', name: '我的草稿', look: { base: 'READ-04', dims: { ...preset('READ-04').dims, surface: 'soft' } }, mode: 'light' })
    expect(Object.keys(d).sort()).toEqual(Object.keys(preset('READ-04')).sort())
    expect(d.status).toBe('draft')
  })
})
