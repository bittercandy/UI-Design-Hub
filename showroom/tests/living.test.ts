import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { catalog, lookOf } from '../src/lib/catalog'
import { TERM_BY_ID, TERMS } from '../src/craft/catalog'
import {
  applyPreview, createHoverIntent, EXCLUSIVE_SLOTS, fxAttrs, fxKind, HOVER_DELAY, LEAVE_DELAY, PAGE_DEMOS, PAGE_FX,
  pageDemoOf, pageFxStats, previewDiffers, resolveFx, targetKey, themeDirty, toggleId, type Living, type PreviewTarget
} from '../src/home/living'
import { decodeState, encodeState, defaultState, VIEWS } from '../src/lib/url'

const preset = (id: string) => catalog.presets.find(p => p.id === id)!
const base: Living = { look: lookOf(catalog.presets[0]), mode: catalog.presets[0].defaultMode, recipe: [] }

describe('整页联动映射', () => {
  it('≥45 项整页联动，ID 全部真实存在，属性名唯一且为 kebab-case', () => {
    const ids = Object.keys(PAGE_FX)
    expect(ids.length).toBeGreaterThanOrEqual(45)
    for (const id of ids) expect(TERM_BY_ID.has(id), id).toBe(true)
    const attrs = ids.map(id => PAGE_FX[id].attr)
    expect(new Set(attrs).size).toBe(attrs.length)
    for (const a of attrs) expect(a).toMatch(/^[a-z]+(-[a-z]+)*$/)
  })

  it('覆盖视觉风格 / 光影纹理 / 动画 / 鼠标交互 / 字体排印 / 布局六大类，且每类过半', () => {
    const s = pageFxStats()
    for (const c of ['style', 'light', 'motion', 'pointer', 'type'] as const) {
      expect(s[c].page / s[c].total, c).toBeGreaterThan(0.5)
    }
    expect(s.layout.page).toBeGreaterThanOrEqual(5)
    // 交互/组件类不做整页变身
    expect(s.ux.page).toBe(0)
    expect(s.ai.page).toBe(0)
    expect(Object.values(s).reduce((n, x) => n + x.total, 0)).toBe(100)
  })

  it('派单点名的特效全部整页联动，并映射到约定属性', () => {
    const want: Record<string, string> = {
      'aurora-gradient': 'aurora', 'dot-grid-pattern': 'dotgrid', 'film-grain': 'grain', spotlight: 'spotlight',
      'border-beam': 'border-beam', 'liquid-glass': 'liquid-glass', 'neo-brutalism': 'brutal', 'tilt-3d': 'tilt',
      'magnetic-button': 'magnetic'
    }
    for (const [id, attr] of Object.entries(want)) expect(PAGE_FX[id]?.attr, id).toBe(attr)
    for (const id of ['text-scramble', 'gradient-text', 'glitch', 'typewriter', 'text-stroke', 'text-mask-reveal']) {
      expect(PAGE_FX[id]?.slot, id).toBe('title')
    }
  })

  it('交互体验类：命令面板 / 人机审批 / 抽屉 / 底部面板 / 灯箱 / 乐观 UI / 撤销 都有主页真实演示', () => {
    for (const id of ['command-palette', 'hitl-approval', 'drawer', 'bottom-sheet', 'lightbox', 'optimistic-ui', 'undo-pattern']) {
      expect(fxKind(id), id).toBe('interactive')
      expect(pageDemoOf(id), id).not.toBe('stage')
    }
    for (const id of Object.keys(PAGE_DEMOS)) expect(TERM_BY_ID.has(id), id).toBe(true)
    // 其余交互类兜底：主页放大舞台
    expect(pageDemoOf('drag-drop')).toBe('stage')
    // 每个术语都恰好落入一档
    for (const t of TERMS) expect(['page', 'interactive']).toContain(fxKind(t.id))
  })
})

describe('槽位互斥与叠加', () => {
  it('同槽位后加入者生效，先加入者标记为被覆盖', () => {
    const r = resolveFx(['aurora-gradient', 'liquid-glass', 'mesh-gradient', 'neo-brutalism'])
    expect(r.active).toEqual(['mesh-gradient', 'neo-brutalism'])
    expect(r.shadowed).toEqual([{ id: 'aurora-gradient', by: 'mesh-gradient' }, { id: 'liquid-glass', by: 'neo-brutalism' }])
  })

  it('不同槽位自由叠加；交互类与未知 ID 被忽略；重复 ID 去重', () => {
    const r = resolveFx(['aurora-gradient', 'spotlight', 'command-palette', 'tilt-3d', 'nope', 'tilt-3d', 'border-beam'])
    expect(r.active).toEqual(['aurora-gradient', 'spotlight', 'tilt-3d', 'border-beam'])
    expect(r.shadowed).toEqual([])
  })

  it('非互斥槽位不会互相覆盖', () => {
    expect(EXCLUSIVE_SLOTS.has('tilt')).toBe(false)
    expect(resolveFx(['hover-lift', 'tilt-3d', 'magnetic-button', 'ripple']).active).toHaveLength(4)
  })

  it('属性映射为 data-fx-*', () => {
    expect(fxAttrs(['aurora-gradient', 'liquid-glass', 'text-scramble'])).toEqual({
      'data-fx-aurora': '', 'data-fx-liquid-glass': '', 'data-fx-scramble': ''
    })
    expect(fxAttrs([])).toEqual({})
  })

  it('点击锁定 / 再点取消', () => {
    let r: string[] = []
    r = toggleId(r, 'aurora-gradient')
    r = toggleId(r, 'border-beam')
    expect(r).toEqual(['aurora-gradient', 'border-beam'])
    r = toggleId(r, 'aurora-gradient')
    expect(r).toEqual(['border-beam'])
  })
})

describe('悬停预览合成', () => {
  it('预设：套用四维与默认深浅色，不改动锁定态', () => {
    const shown = applyPreview(base, { kind: 'preset', id: 'DATA-11' })
    expect(shown.look.dims).toEqual(preset('DATA-11').dims)
    expect(shown.mode).toBe('dark')
    expect(base.look.base).toBe(catalog.presets[0].id)
    expect(previewDiffers(base, shown)).toBe(true)
  })

  it('维度：只替换该维', () => {
    const shown = applyPreview(base, { kind: 'dim', axis: 'surface', id: 'glass' })
    expect(shown.look.dims).toEqual({ ...base.look.dims, surface: 'glass' })
    expect(shown.mode).toBe(base.mode)
  })

  it('特效：临时追加并在同槽位胜出；已锁定的再悬停无差异；交互类无整页变化', () => {
    const locked: Living = { ...base, recipe: ['aurora-gradient', 'spotlight'] }
    const shown = applyPreview(locked, { kind: 'fx', id: 'mesh-gradient' })
    expect(resolveFx(shown.recipe).active).toEqual(['spotlight', 'mesh-gradient'])
    expect(locked.recipe).toEqual(['aurora-gradient', 'spotlight'])
    expect(previewDiffers(locked, applyPreview(locked, { kind: 'fx', id: 'spotlight' }))).toBe(false)
    expect(applyPreview(locked, { kind: 'fx', id: 'drawer' })).toBe(locked)
    expect(applyPreview(locked, null)).toBe(locked)
  })

  it('targetKey 区分目标', () => {
    const ts: PreviewTarget[] = [{ kind: 'preset', id: 'PRO-02' }, { kind: 'dim', axis: 'palette', id: 'plum' }, { kind: 'fx', id: 'glow' }]
    expect(new Set(ts.map(targetKey)).size).toBe(3)
    expect(targetKey(null)).toBe('')
  })

  it('themeDirty：默认首页不浮现配方条，换预设或深浅色后浮现', () => {
    expect(themeDirty(base.look, base.mode)).toBe(false)
    expect(themeDirty(lookOf(preset('READ-04')), preset('READ-04').defaultMode)).toBe(true)
    expect(themeDirty(base.look, base.mode === 'light' ? 'dark' : 'light')).toBe(true)
  })
})

describe('120ms 悬停防抖', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('停留满 120ms 才提交，移开后恢复', () => {
    const seen: (string | null)[] = []
    const h = createHoverIntent<string>(t => seen.push(t))
    h.enter('aurora')
    vi.advanceTimersByTime(HOVER_DELAY - 1)
    expect(seen).toEqual([])
    vi.advanceTimersByTime(1)
    expect(seen).toEqual(['aurora'])
    expect(h.current).toBe('aurora')
    h.leave()
    vi.advanceTimersByTime(LEAVE_DELAY)
    expect(seen).toEqual(['aurora', null])
    expect(h.current).toBeNull()
  })

  it('快速划过（< 120ms）不触发任何整页变化', () => {
    const fn = vi.fn()
    const h = createHoverIntent<string>(fn)
    for (const id of ['a', 'b', 'c', 'd']) { h.enter(id); vi.advanceTimersByTime(50) }
    h.leave()
    vi.advanceTimersByTime(1000)
    expect(fn).not.toHaveBeenCalled()
  })

  it('相邻卡片间移动：宽限期内进入新目标不闪回原状', () => {
    const seen: (string | null)[] = []
    const h = createHoverIntent<string>(t => seen.push(t))
    h.enter('a'); vi.advanceTimersByTime(HOVER_DELAY)
    h.leave(); vi.advanceTimersByTime(LEAVE_DELAY - 10)
    h.enter('b'); vi.advanceTimersByTime(HOVER_DELAY)
    expect(seen).toEqual(['a', 'b'])
  })

  it('重复进入同一目标不重置计时；点击 commit 立即清除预览与待定', () => {
    const seen: (string | null)[] = []
    const h = createHoverIntent<string>(t => seen.push(t))
    h.enter('a'); vi.advanceTimersByTime(80)
    h.enter('a'); vi.advanceTimersByTime(40)
    expect(seen).toEqual(['a'])
    h.enter('b')
    h.commit()
    vi.advanceTimersByTime(1000)
    expect(seen).toEqual(['a', null])
    h.enter('c'); h.dispose(); vi.advanceTimersByTime(1000)
    expect(seen).toEqual(['a', null])
  })
})

describe('首页 URL 兼容', () => {
  it('首页仍是默认 view=browse 且不入 URL；多视口样板为 view=samples 可往返', () => {
    expect(VIEWS).toContain('samples')
    expect(encodeState(defaultState())).toBe(`preset=${catalog.presets[0].id}`)
    const s = { ...defaultState(), view: 'samples' as const, page: 'bento' as const }
    const back = decodeState(encodeState(s))
    expect(back.view).toBe('samples')
    expect(back.page).toBe('bento')
  })
})
