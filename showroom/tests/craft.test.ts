import { describe, expect, it } from 'vitest'
import { catalog, lookOf, type Look } from '../src/lib/catalog'
import { exportFiles, kit, sha256 } from '../src/lib/exporters'
import { CATEGORIES, filterTerms, TERM_BY_ID, TERMS } from '../src/craft/catalog'
import { DEMOS } from '../src/craft/demos'
import {
  appendRecipe, buildRecipePrompt, CONFLICTS, lintRecipe, normalizeRecipe, recipeSection, SHOWPIECE_LIMIT, termPrompt
} from '../src/craft/recipe'
import { SCENES } from '../src/craft/types'

const HINTS = ['悬停', '点击', '拖动', '滚动', '输入', '按键', '长按', '自动']
const preset = (id: string) => catalog.presets.find(p => p.id === id)!

describe('Craft Lab 术语表完整性', () => {
  it('精确 100 项，9 大类计数正确', () => {
    expect(TERMS).toHaveLength(100)
    expect(CATEGORIES.map(c => c.id)).toEqual(['style', 'light', 'motion', 'pointer', 'scroll', 'type', 'layout', 'ux', 'ai'])
    expect(CATEGORIES.map(c => c.count)).toEqual([11, 13, 13, 10, 10, 10, 11, 14, 8])
    for (const c of CATEGORIES) expect(TERMS.filter(t => t.cat === c.id), c.id).toHaveLength(c.count)
    expect(CATEGORIES.reduce((n, c) => n + c.count, 0)).toBe(100)
  })

  it('ID 唯一且为 kebab-case，中英文名唯一', () => {
    const ids = TERMS.map(t => t.id)
    expect(new Set(ids).size).toBe(100)
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    expect(new Set(TERMS.map(t => t.zh)).size).toBe(100)
    expect(new Set(TERMS.map(t => t.en)).size).toBe(100)
    expect(TERM_BY_ID.size).toBe(100)
  })

  it('每项都有交互提示、原理、可执行参数与忌用提示', () => {
    for (const t of TERMS) {
      expect(HINTS, t.id).toContain(t.hint)
      for (const f of ['principle', 'params', 'avoid'] as const) {
        expect(t[f].trim().length, `${t.id}.${f}`).toBeGreaterThan(4)
      }
      expect(t.principle.length, `${t.id}.principle`).toBeLessThanOrEqual(80)
      expect(t.scenes.length, t.id).toBeGreaterThan(0)
      for (const s of t.scenes) expect(SCENES).toContain(s)
    }
  })

  it('顿帧 / 冲击帧 / 土狼时间标为「游戏手感」', () => {
    const game = TERMS.filter(t => t.scenes.includes('游戏手感')).map(t => t.id).sort()
    expect(game).toEqual(['coyote-time', 'hitstop', 'impact-frame'])
    expect(TERMS.filter(t => t.cat === 'ai').every(t => t.scenes.includes('AI 原生'))).toBe(true)
  })

  it('100 个 Demo 与术语一一对应', () => {
    expect(Object.keys(DEMOS).sort()).toEqual(TERMS.map(t => t.id).sort())
    for (const t of TERMS) expect(typeof DEMOS[t.id], t.id).toBe('function')
  })
})

describe('搜索过滤', () => {
  it('中英文关键词、分类、场景', () => {
    const glassEn = filterTerms({ q: 'Glass' }).map(t => t.id)
    expect(glassEn).toEqual(expect.arrayContaining(['glassmorphism', 'liquid-glass']))
    expect(filterTerms({ q: '玻璃' }).map(t => t.id)).toEqual(expect.arrayContaining(['glassmorphism', 'liquid-glass']))
    expect(filterTerms({ q: '  spring  ' }).map(t => t.id)).toContain('spring')
    expect(filterTerms({ cat: 'ux' })).toHaveLength(14)
    expect(filterTerms({ cat: 'ai', scene: 'AI 原生' })).toHaveLength(8)
    expect(filterTerms({ scene: '游戏手感' })).toHaveLength(3)
    expect(filterTerms({ q: 'zzzz-不存在' })).toHaveLength(0)
  })
})

describe('配方校验', () => {
  it('normalizeRecipe 过滤未知 ID 并去重', () => {
    expect(normalizeRecipe(['glow', 'nope', 'glow', 42, 'spring'])).toEqual(['glow', 'spring'])
    expect(normalizeRecipe('glow')).toEqual([])
    expect(normalizeRecipe(null)).toEqual([])
  })

  it(`Showpiece 超过 ${SHOWPIECE_LIMIT} 个给出防光污染提醒`, () => {
    const shows = TERMS.filter(t => t.showpiece).map(t => t.id)
    expect(shows.length).toBeGreaterThan(SHOWPIECE_LIMIT)
    expect(lintRecipe(shows.slice(0, 2)).filter(w => w.kind === 'glare')).toHaveLength(0)
    const w = lintRecipe(shows.slice(0, 3)).find(w => w.kind === 'glare')
    expect(w?.ids).toEqual(shows.slice(0, 3))
    expect(w?.text).toContain('光污染')
    // 非 Showpiece 不计数
    expect(lintRecipe(['bento-grid', 'inner-shadow', 'spring', 'debounce', 'drawer'])).toEqual([])
  })

  it('互斥风格给出冲突提醒', () => {
    expect(lintRecipe(['neo-brutalism', 'liquid-glass']).map(w => w.kind)).toEqual(['conflict'])
    expect(lintRecipe(['neumorphism', 'neo-brutalism']).find(w => w.kind === 'conflict')?.ids).toEqual(['neo-brutalism', 'neumorphism'])
    for (const [a, b] of CONFLICTS) {
      expect(TERM_BY_ID.has(a) && TERM_BY_ID.has(b)).toBe(true)
      expect(lintRecipe([a, b]).some(w => w.kind === 'conflict')).toBe(true)
    }
  })

  it('游戏手感混入通用产品给出提示', () => {
    expect(lintRecipe(['hitstop', 'coyote-time', 'impact-frame']).filter(w => w.kind === 'scene')).toHaveLength(0)
    const w = lintRecipe(['hitstop', 'debounce']).find(w => w.kind === 'scene')
    expect(w?.ids).toEqual(['hitstop'])
    // 纯展示官网 + 游戏手感不提示
    expect(lintRecipe(['hitstop', 'parallax']).filter(w => w.kind === 'scene')).toHaveLength(0)
  })
})

describe('Prompt 生成', () => {
  const look: Look = { base: 'READ-04', dims: { ...preset('READ-04').dims, surface: 'soft' } }

  it('单术语 Prompt 含中英文名、参数与忌用', () => {
    const t = TERM_BY_ID.get('liquid-glass')!
    const p = termPrompt(t)
    for (const s of [t.zh, t.en, t.params, t.avoid, 'prefers-reduced-motion']) expect(p).toContain(s)
  })

  it('配方 Prompt 融合四维主题、术语参数与克制红线', () => {
    const ids = ['bento-grid', 'glassmorphism', 'spotlight', 'border-beam', 'spring']
    const p = buildRecipePrompt(ids, look, 'dark')
    expect(p).toContain('READ-04')
    expect(p).toContain('（已自定义四维）')
    for (const [k, v] of Object.entries(look.dims)) expect(p, k).toContain(v)
    for (const axis of ['Palette', 'Surface', 'Density', 'Typography', 'Mode']) expect(p).toContain(axis)
    expect(p).toContain('dark')
    for (const id of ids) {
      const t = TERM_BY_ID.get(id)!
      expect(p).toContain(t.zh)
      expect(p).toContain(t.en)
      expect(p).toContain(t.params)
    }
    expect(p).toContain(`最多 ${SHOWPIECE_LIMIT} 个 Showpiece`)
    expect(p).toContain('冲突提醒')   // 3 个 Showpiece → 防光污染
    expect(p).toContain('prefers-reduced-motion')
  })

  it('无冲突时不出现冲突章节', () => {
    const p = buildRecipePrompt(['spring', 'debounce'], lookOf(preset('PRO-02')), 'light')
    expect(p).not.toContain('冲突提醒')
    expect(p).toContain('## 4. 验收')
  })
})

describe('导出融合 DESIGN.md §11', () => {
  const look = lookOf(preset('READ-04'))

  it('空配方：导出与原导出逐字节一致', async () => {
    const plain = await exportFiles(look, 'light')
    const empty = await exportFiles(look, 'light', catalog, kit, { recipe: [] })
    expect(empty).toEqual(plain)
    expect(plain['DESIGN.md']).not.toContain('## 11.')
    expect(recipeSection([])).toBe('')
    expect(appendRecipe(plain['DESIGN.md'], [])).toBe(plain['DESIGN.md'])
  })

  it('带配方：仅 DESIGN.md 追加章节，lock 哈希随之更新', async () => {
    const plain = await exportFiles(look, 'light')
    const ids = ['neo-brutalism', 'liquid-glass', 'spring']
    const withRecipe = await exportFiles(look, 'light', catalog, kit, { recipe: ids })
    const md = withRecipe['DESIGN.md']
    expect(md.startsWith(plain['DESIGN.md'].trimEnd())).toBe(true)
    expect(md).toContain('## 11. 高级质感与交互配方')
    for (const id of ids) expect(md).toContain(TERM_BY_ID.get(id)!.en)
    expect(md).toContain('配方提醒')
    expect(md.split('\n').filter(l => l.startsWith('## 11.'))).toHaveLength(1)
    for (const f of ['tokens.css', 'tokens.json', 'theme.css'] as const) expect(withRecipe[f]).toBe(plain[f])
    const lock = JSON.parse(withRecipe['hub-lock.json'])
    expect(lock.sha256['DESIGN.md']).toBe(await sha256(md))
    expect(lock.sha256['DESIGN.md']).not.toBe(JSON.parse(plain['hub-lock.json']).sha256['DESIGN.md'])
  })

  it('表格单元格转义竖线', () => {
    const s = recipeSection(TERMS.map(t => t.id))
    const rows = s.split('\n').filter(l => l.startsWith('| ') && !l.startsWith('| 术语'))
    expect(rows).toHaveLength(100)
    for (const r of rows) expect(r.replace(/\\\|/g, '').split('|')).toHaveLength(7)
  })
})
