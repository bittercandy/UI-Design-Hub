import { describe, expect, it } from 'vitest'
import { catalog, type Dims } from '../src/lib/catalog'
import { allCombos, check, optionBlock, validCombos } from '../src/lib/rules'
import { contrastReport } from '../src/lib/contrast'

const base: Dims = { palette: 'graphite', surface: 'flat', density: 'comfortable', typography: 'neutral-sans' }

describe('R1–R4 剪枝规则', () => {
  it('原始组合 1080，light 有效 794（与 hub combos --valid 一致）', () => {
    expect(allCombos()).toHaveLength(1080)
    expect(validCombos(['light'])).toHaveLength(794)
  })
  it('R1：浅色下 glass 只配深墨/深海；深色下放开', () => {
    expect(check({ ...base, surface: 'glass' }, ['light'])?.rule.id).toBe('R1')
    expect(check({ ...base, surface: 'glass' }, ['dark'])).toBeUndefined()
    expect(check({ ...base, surface: 'glass', palette: 'ocean-data' }, ['light'])).toBeUndefined()
    expect(check({ ...base, surface: 'glass' }, ['light', 'dark'])?.mode).toBe('light')
  })
  it('R2：brutal 不配 serif-reading / song-kai', () => {
    expect(optionBlock({ ...base, surface: 'brutal' }, 'typography', 'song-kai', ['light'])?.rule.id).toBe('R2')
    expect(optionBlock({ ...base, surface: 'brutal' }, 'typography', 'serif-reading', ['dark'])?.rule.id).toBe('R2')
    expect(optionBlock({ ...base, surface: 'brutal' }, 'typography', 'humanist', ['light'])).toBeUndefined()
  })
  it('R3：signal 只配 flat/brutal 且不配 compact', () => {
    expect(optionBlock(base, 'palette', 'signal', ['light'])).toBeUndefined()
    expect(optionBlock({ ...base, surface: 'soft' }, 'palette', 'signal', ['light'])?.rule.id).toBe('R3')
    expect(optionBlock({ ...base, density: 'compact' }, 'palette', 'signal', ['light'])?.rule.id).toBe('R3')
    expect(optionBlock({ ...base, palette: 'signal' }, 'density', 'compact', ['dark'])?.rule.id).toBe('R3')
  })
  it('R4：paper 表面不配 ocean-data', () => {
    expect(optionBlock({ ...base, palette: 'ocean-data' }, 'surface', 'paper', ['dark'])?.rule.id).toBe('R4')
  })
  it('15 套基准预设在默认模式下全部合法', () => {
    for (const p of catalog.presets) expect(check(p.dims, [p.defaultMode]), p.id).toBeUndefined()
  })
})

describe('对比度（浏览器端移植与 hub audit 一致）', () => {
  it('10 色板 × 2 模式 × 42 对全部达标（共 840 项）', () => {
    let n = 0
    for (const { id } of catalog.dimensions.palette) for (const mode of ['light', 'dark'] as const) {
      const rows = contrastReport(id, mode)
      n += rows.length
      for (const r of rows) expect(r.pass, `${id}.${mode} ${r.foreground}/${r.background} ${r.ratio}`).toBe(true)
    }
    expect(n).toBe(840)
  })
})
