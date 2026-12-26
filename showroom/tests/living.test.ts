import { Children, createElement, isValidElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { signatures } from '../src/signatures'
import { SignaturePage } from '../src/shell/SignatureView'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { catalog, lookOf } from '../src/lib/catalog'
import { CATEGORIES, TERM_BY_ID, TERMS } from '../src/craft/catalog'
import { CATEGORY_ICONS, Sidebar, wallAnchor, type SidebarProps } from '../src/home/Sidebar'
import { Hero, HERO_STATS } from '../src/home/Hero'
import {
  anchorDelta, applyPreview, canPreview, createHoverIntent, EXCLUSIVE_SLOTS, fxAttrs, fxKind, HOVER_DELAY, isHoverable, isLayoutShift,
  LAYOUT_AXES, LEAVE_DELAY, PAGE_DEMOS, PAGE_FX,
  pageDemoOf, pageFxStats, previewDiffers, resolveFx, targetKey, themeDirty, toggleId, type Living, type PreviewTarget
} from '../src/home/living'
import { decodeState, encodeState, defaultState, VIEWS, type AppState } from '../src/lib/url'
import { Home } from '../src/home/Home'
import type { Actions } from '../src/shell/state'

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
  it('预设：只套用配色 / 材质与默认深浅色（密度与字体保持锁定值），不改动锁定态', () => {
    const shown = applyPreview(base, { kind: 'preset', id: 'DATA-11' })
    const p = preset('DATA-11').dims
    expect(shown.look.dims).toEqual({ ...base.look.dims, palette: p.palette, surface: p.surface })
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

describe('防跳：悬停预览不改变页面几何（TASK-006）', () => {
  const LAYOUT_IDS = ['bento-grid', 'split-screen', 'asymmetric-layout', 'marquee', 'masonry', 'responsive-grid']

  it('六项布局变动类术语显式标记 layoutShift，且仅它们被标记', () => {
    for (const id of LAYOUT_IDS) {
      expect(PAGE_FX[id]?.layoutShift, id).toBe(true)
      expect(isLayoutShift(id), id).toBe(true)
      expect(isHoverable(id), id).toBe(false)
    }
    expect(Object.keys(PAGE_FX).filter(isLayoutShift).sort()).toEqual([...LAYOUT_IDS].sort())
    // 其余整页联动（视觉 / 光影 / 纹理 / 动效等）继续保留悬停预览
    for (const id of Object.keys(PAGE_FX)) if (!LAYOUT_IDS.includes(id)) expect(isHoverable(id), id).toBe(true)
    // 交互类与未知 ID 不可悬停
    expect(isHoverable('drawer')).toBe(false)
    expect(isHoverable('nope')).toBe(false)
  })

  it('布局变动类术语不触发悬停布局预览：applyPreview 原样返回，无“预览中”差异', () => {
    const locked: Living = { ...base, recipe: ['aurora-gradient'] }
    for (const id of LAYOUT_IDS) {
      const t: PreviewTarget = { kind: 'fx', id }
      expect(canPreview(t), id).toBe(false)
      expect(applyPreview(locked, t), id).toBe(locked)
      expect(previewDiffers(locked, applyPreview(locked, t)), id).toBe(false)
    }
  })

  it('布局类点击锁定仍然生效（同槽位互斥照旧）', () => {
    expect(resolveFx(toggleId([], 'masonry')).active).toEqual(['masonry'])
    const r = resolveFx(['split-screen', 'asymmetric-layout'])
    expect(r.active).toEqual(['asymmetric-layout'])
    expect(fxAttrs(['bento-grid'])).toEqual({ 'data-fx-bento': '' })
  })

  it('非布局类特效悬停照常 120ms 预览', () => {
    for (const id of ['aurora-gradient', 'film-grain', 'glow', 'spotlight', 'variable-font', 'hover-lift', 'stagger']) {
      const t: PreviewTarget = { kind: 'fx', id }
      expect(canPreview(t), id).toBe(true)
      expect(resolveFx(applyPreview(base, t).recipe).active, id).toContain(id)
    }
  })

  it('全部预设悬停预览保持布局稳定：density / typography 永远等于锁定值', () => {
    for (const locked of catalog.presets) {
      const b: Living = { look: lookOf(locked), mode: locked.defaultMode, recipe: [] }
      for (const p of catalog.presets) {
        const shown = applyPreview(b, { kind: 'preset', id: p.id })
        expect(shown.look.dims.density, `${locked.id}→${p.id}`).toBe(b.look.dims.density)
        expect(shown.look.dims.typography, `${locked.id}→${p.id}`).toBe(b.look.dims.typography)
        expect(shown.look.dims.palette).toBe(p.dims.palette)
        expect(shown.look.dims.surface).toBe(p.dims.surface)
        expect(shown.mode).toBe(p.defaultMode)
        expect(shown.recipe).toBe(b.recipe)
      }
    }
  })

  it('四维悬停：密度 / 字体不预览，配色 / 材质照常预览', () => {
    expect([...LAYOUT_AXES].sort()).toEqual(['density', 'typography'])
    for (const axis of ['density', 'typography'] as const) {
      const other = catalog.dimensions[axis].find(o => o.id !== base.look.dims[axis])!
      const t: PreviewTarget = { kind: 'dim', axis, id: other.id }
      expect(canPreview(t), axis).toBe(false)
      expect(applyPreview(base, t), axis).toBe(base)
    }
    for (const axis of ['palette', 'surface'] as const) {
      const other = catalog.dimensions[axis].find(o => o.id !== base.look.dims[axis])!
      expect(applyPreview(base, { kind: 'dim', axis, id: other.id }).look.dims[axis]).toBe(other.id)
    }
  })

  it('悬停意图：布局类目标被路由为 leave，不会形成“移入 → 改高度 → 移出”循环', () => {
    vi.useFakeTimers()
    try {
      const seen: (PreviewTarget | null)[] = []
      const h = createHoverIntent<PreviewTarget>(t => seen.push(t), { key: targetKey })
      // 与 Home.tsx onHover 同一路由规则
      const onHover = (t: PreviewTarget | null) => (!t || !canPreview(t) ? h.leave() : h.enter(t))
      onHover({ kind: 'fx', id: 'masonry' })
      vi.advanceTimersByTime(1000)
      expect(seen).toEqual([])
      onHover({ kind: 'fx', id: 'glow' }); vi.advanceTimersByTime(HOVER_DELAY)
      onHover({ kind: 'dim', axis: 'density', id: 'compact' }); vi.advanceTimersByTime(LEAVE_DELAY)
      expect(seen).toEqual([{ kind: 'fx', id: 'glow' }, null])
    } finally { vi.useRealTimers() }
  })

  it('视口锚定补偿量：before/after 差值，亚像素忽略', () => {
    expect(anchorDelta(300, 420)).toBe(120)
    expect(anchorDelta(300, 180)).toBe(-120)
    expect(anchorDelta(300, 300.3)).toBe(0)
  })
})

describe('防跳：living.css 无限动画不改变文档流（TASK-006）', () => {
  const css = readFileSync(resolve(import.meta.dirname, '..', 'src', 'styles', 'living.css'), 'utf8')
  const keyframes = new Map<string, string>()
  for (const m of css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*[^{}]*)\}/g)) keyframes.set(m[1], m[2])
  const infinite = new Set([...css.matchAll(/animation:\s*([\w-]+)[^;]*\binfinite\b/g)].map(m => m[1]))
  /** 会改变文档流宽高的属性（字重单独由占位方案约束） */
  const LAYOUT_PROPS = /(^|[\s{;])(width|height|min-width|min-height|max-width|max-height|margin[\w-]*|padding[\w-]*|letter-spacing|word-spacing|font-size|line-height|top|left|right|bottom|inset|border-width|grid-[\w-]+|flex[\w-]*)\s*:/

  it('解析到全部无限循环动画', () => {
    expect(infinite.size).toBeGreaterThanOrEqual(10)
    for (const name of infinite) expect(keyframes.has(name), name).toBe(true)
  })

  it('任何无限循环动画都不触碰布局属性（只用 transform / opacity / 背景 / 裁切 / 自定义属性 / 字重）', () => {
    for (const name of infinite) expect(LAYOUT_PROPS.test(keyframes.get(name)!), name).toBe(false)
  })

  it('variable-font：lv-weight 不再拉宽 letter-spacing，且标题用最大字重隐形占位锁住行盒', () => {
    expect(keyframes.get('lv-weight')).not.toMatch(/letter-spacing/)
    expect(css).toMatch(/\[data-fx-variable-font\] \.lv-fx-ghost \{ font-weight: 800; \}/)
    expect(css).toMatch(/\.lv-fx-sized > \* \{ grid-area: 1 \/ 1;/)
  })

  it('hover-lift：不再 translateY 上移（底边不动，命中区域始终包住原位置）', () => {
    expect(css).not.toMatch(/translateY\(var\(--lv-lift/)
    expect(css).toMatch(/\[data-fx-lift\] \.lv-card \{ transform-origin: 50% 100%; \}/)
  })

  it('悬停可预览的整页特效不改变卡片边框宽度（粗野主义用内描边加粗）', () => {
    const brutal = css.match(/\[data-fx-brutal\] \.lv-card \{([^}]*)\}/)![1]
    expect(brutal).not.toMatch(/border:\s*[\d.]+px/)
  })
})

describe('专属样板注册表', () => {
  it('覆盖 全部预设，缺页时仍能渲染当前主题', () => {
    expect(signatures.size).toBe(catalog.presets.length)
    for (const p of catalog.presets) {
      expect(signatures.has(p.id)).toBe(true)
      const state = decodeState('preset=' + p.id + '&view=signature&mode=dark')
      const html = renderToStaticMarkup(createElement(SignaturePage, { state }))
      expect(html).toContain('class="dark ')
      for (const [axis, value] of Object.entries(p.dims)) {
        expect(html).toContain(`data-${axis === 'typography' ? 'typo' : axis}="${value}"`)
      }
      if (!signatures.get(p.id)) {
        expect(html).toContain(p.id)
        expect(html).toContain('专属样板尚未上线')
      }
    }
  })
})

describe('全宽侧栏画廊与紧凑首屏（TASK-013A）', () => {
  const src = (...p: string[]) => readFileSync(resolve(import.meta.dirname, '..', 'src', ...p), 'utf8')
  const css = src('styles', 'living.css')
  const xl = css.match(/@media \(min-width: 1280px\) \{([^@]*?\.lv-main \{ padding-left: 240px; \}[^@]*?)\n  \}/)?.[1] ?? ''
  const noop = () => {}
  const sideProps = (over: Partial<SidebarProps> = {}): SidebarProps => ({
    variant: 'rail', look: base.look, mode: base.mode, preview: null, recipeCount: 3, activeCount: 2, presetName: '默认',
    view: 'browse', term: 'bento-grid',
    onHover: noop, onPick: noop, onSearch: noop, onJump: noop, onExport: noop, onHome: noop, onOpenTerm: noop, onOpenSignature: noop, ...over
  })

  it('主页去掉 1680px 硬居中：Home / Hero / TermWall 不再出现 max-w-[1680px]，分区改为 w-full px-6 xl:px-8', () => {
    for (const f of ['Home.tsx', 'Hero.tsx', 'TermWall.tsx']) expect(src('home', f), f).not.toMatch(/max-w-\[1680px\]/)
    const home = src('home', 'Home.tsx')
    expect(home.match(/w-full border-t border-border\/60 px-6 xl:px-8/g)).toHaveLength(2)
    expect(home).toMatch(/lv-zone lv-zone-alt/)
    expect(src('home', 'Hero.tsx')).toMatch(/lv-hero-wrap w-full px-6 xl:px-8/)
    // 术语墙粘性筛选栏随画布内边距同步出血，大屏 4 → 5 列
    const wall = src('home', 'TermWall.tsx')
    expect(wall).toMatch(/xl:-mx-8 xl:px-8/)
    expect(wall).toMatch(/xl:\[--wall-columns:repeat\(4,minmax\(0,1fr\)\)\] min-\[1720px\]:\[--wall-columns:repeat\(5,minmax\(0,1fr\)\)\]/)
  })

  it('≥1280px：240px 常驻目录 + 主画布让位；顶栏居中于右侧画布；配方条不压侧栏；窄屏隐藏常驻侧栏', () => {
    expect(xl).not.toBe('')
    expect(css).toMatch(/\.lv-side \{\s*display: none; position: fixed; inset: 0 auto 0 0; z-index: 60; width: 240px;/)
    expect(xl).toMatch(/\.lv-side\[data-variant="rail"\] \{ display: flex; \}/)
    expect(xl).toMatch(/\.lv-side-layer, \.lv-nav \.lv-side-toggle, \.lv-nav \.lv-nav-brand \{ display: none; \}/)
    expect(xl).toMatch(/\.lv-nav, \[data-fx-island\] \.lv-nav \{ left: calc\(50% \+ 120px\); width: calc\(100% - 240px - 64px\); \}/)
    expect(xl).toMatch(/\.lv div:has\(> \.lv-dock\) \{ left: 240px; \}/)
    // 灵动岛收起态（更高优先级）仍然生效
    expect(css).toMatch(/\[data-fx-island\]\[data-scrolled\] \.lv-nav:not\(:hover\):not\(:focus-within\) \{ width: 300px;/)
  })

  it('侧栏悬停 0 跳动：.lv-side-item 只过渡颜色，hover / active 不改尺寸、字重与边框宽度', () => {
    const rule = (sel: string) => css.match(new RegExp(sel.replace(/[.[\]:]/g, m => '\\' + m) + ' \\{([^}]*)\\}'))?.[1] ?? ''
    expect(rule('.lv-side-item')).toMatch(/transition: background-color 140ms, color 140ms;/)
    for (const sel of ['.lv-side-item:hover', '.lv-side-item[data-active]', '.lv-side-item[data-previewing]']) {
      const body = rule(sel)
      expect(body, sel).not.toBe('')
      expect(/(^|[\s;])(width|height|padding|margin|font-size|font-weight|letter-spacing|border(-width)?)\s*:/.test(body), sel).toBe(false)
    }
  })

  it('Sidebar：品牌 + ⌘K、全部预设（Triad + 激活高亮 + 悬停预览）、9 大类锚点与数量角标、配方导出卡片', () => {
    const html = renderToStaticMarkup(createElement(Sidebar, sideProps()))
    expect(html).toContain('UI Design Hub')
    expect(html).toContain('⌘K')
    expect(html).toContain('⌘E')
    expect(html).toContain('data-variant="rail"')
    for (const p of catalog.presets) expect(html, p.id).toContain(p.name)
    expect(html.match(/aria-current="true"/g)).toHaveLength(1)
    expect(html).toMatch(new RegExp(`aria-pressed="true" aria-current="true" data-active="true"[^>]*title="${catalog.presets[0].memoryPoint}"`))
    // 9 大类：图标 + 中文名 + 数量角标 11/13/13/10/10/10/11/14/8，锚点指向 #wall-<cat>
    expect(CATEGORIES.map(c => c.count)).toEqual([11, 13, 13, 10, 10, 10, 11, 14, 8])
    expect(Object.keys(CATEGORY_ICONS).sort()).toEqual(CATEGORIES.map(c => c.id).sort())
    for (const c of CATEGORIES) {
      expect(html, c.id).toContain(`href="#wall-${c.id}"`)
      expect(html, c.id).toMatch(new RegExp(`${c.zh}</span><span class="lv-side-count sr-num">${c.count}</span>`))
    }
    expect(html).toContain('9 大类 · 100 展厅')
    expect(html).toContain(`${catalog.presets.length} 套基准预设`)
    expect(html).toMatch(/data-testid="side-recipe">3</)
  })

  function verifyInvariants(file: string) {
    const root = resolve(import.meta.dirname, '..', '..')
    return JSON.parse(execFileSync(process.execPath,
      [resolve(root, 'scripts/verify-invariants.mjs'), '--target', root, '--files', file, '--json'], { encoding: 'utf8' }))
  }

  it('living.css 非特效字号和阴影不引入 V02 / V03 违规（TASK-028）', () => {
    const out = verifyInvariants('showroom/src/styles/living.css')
    expect(out.summary).toMatchObject({ errors: 0, filesScanned: 1 })
  })

  it('Sidebar 字阶与圆角只用 Token 刻度：品牌 text-lg、小字 text-sm，无像素任意值（TASK-027）', () => {
    const out = verifyInvariants('showroom/src/home/Sidebar.tsx')
    expect(out.summary).toMatchObject({ errors: 0, warnings: 0, filesScanned: 1 })
    expect(out.exemptions).toEqual([])
    const html = renderToStaticMarkup(createElement(Sidebar, sideProps()))
    expect(html).toMatch(/class="[^"]*text-lg\/snug font-strong[^"]*">UI Design Hub</)
    expect(html.match(/text-sm\/snug whitespace-nowrap/g)).toHaveLength(catalog.presets.length)
    expect(html).not.toMatch(/(text|rounded)-\[/)
  })

  it('Sidebar 悬停预览项虚线高亮；抽屉模式带遮罩与关闭按钮', () => {
    const html = renderToStaticMarkup(createElement(Sidebar, sideProps({ preview: { kind: 'preset', id: 'DATA-11' } })))
    expect(html.match(/data-previewing="true"/g)).toHaveLength(1)
    const drawer = renderToStaticMarkup(createElement(Sidebar, sideProps({ variant: 'drawer', onClose: noop })))
    expect(drawer).toContain('lv-side-layer')
    expect(drawer).toContain('lv-scrim')
    expect(drawer).toContain('aria-label="关闭目录"')
    expect(drawer).toContain('data-variant="drawer"')
  })

  it('TermWall 分类标题 id 与侧栏锚点一致：wall-<cat>', () => {
    expect(src('home', 'TermWall.tsx')).toMatch(/<h3 id=\{`wall-\$\{c\.id\}`\}/)
    for (const c of CATEGORIES) expect(wallAnchor(c.id)).toBe(`wall-${c.id}`)
  })

  it('默认微点阵底纹：读 --foreground / --primary，静态无动画；开启点阵 / 极光等背景特效时让位', () => {
    const before = css.match(/  \.lv-bg::before \{([^}]*)\}/)![1]
    expect(before).toMatch(/var\(--foreground\)/)
    expect(before).toMatch(/var\(--primary\)/)
    expect(before).toMatch(/radial-gradient\(color-mix\(in oklch, var\(--foreground\) 9%, transparent\)/)
    expect(before).not.toMatch(/animation/)
    expect(css).toMatch(/\.dark \.lv-bg::before \{/)
    expect(css).toMatch(/\[data-fx-dotgrid\] \.lv-bg::before, \[data-fx-aurora\] \.lv-bg::before, \[data-fx-mesh\] \.lv-bg::before,\s*\[data-fx-halftone\] \.lv-bg::before \{ opacity: 0; \}/)
  })

  it('紧凑首屏：pt-20 pb-8，信息徽章行 预设 · 100 展厅 · 7 样板（读真实数据源）', () => {
    const hero = src('home', 'Hero.tsx')
    expect(hero).toMatch(/pt-20 pb-8/)
    expect(hero).not.toMatch(/pt-28|pb-16/)
    expect(HERO_STATS.map(s => `${s.n} ${s.label}`)).toEqual([`${catalog.presets.length} 预设`, '100 展厅', '7 样板'])
    const p = catalog.presets[0]
    const html = renderToStaticMarkup(createElement(Hero, {
      titleFx: null, enterKey: 'none', flip: false, countKey: 0, aiKey: 0, skeleton: false, dims: p.dims, mode: p.defaultMode, hover: true,
      presetName: p.name, onMode: noop, onDensity: noop, onHover: noop, onWall: noop, onExport: noop, onLightbox: noop
    }))
    const text = html.replace(/<[^>]+>/g, '')
    for (const t of [`${catalog.presets.length} 预设`, '100 展厅', '7 样板']) expect(text).toContain(t)
    expect(html).toContain('aria-label="主页概览"')
  })
})

describe('左侧目录常驻 + 右侧主画布原地打开（TASK-014）', () => {
  const src = (...p: string[]) => readFileSync(resolve(import.meta.dirname, '..', 'src', ...p), 'utf8')
  const noop = () => {}
  const sideProps = (over: Partial<SidebarProps> = {}): SidebarProps => ({
    variant: 'rail', view: 'browse', term: 'bento-grid', look: base.look, mode: base.mode, preview: null, recipeCount: 0, activeCount: 0,
    presetName: '默认', onHover: noop, onPick: noop, onSearch: noop, onJump: noop, onExport: noop, onHome: noop,
    onOpenTerm: noop, onOpenSignature: noop, ...over
  })
  interface Ctl { children?: ReactNode; 'aria-label'?: string; 'data-cat'?: string; 'data-term'?: string; onClick?: (e: { preventDefault(): void }) => void }
  function find(tree: ReactNode, match: (p: Ctl) => boolean): Ctl | undefined {
    for (const child of Children.toArray(tree)) {
      if (!isValidElement<Ctl>(child)) continue
      if (match(child.props)) return child.props
      const nested = find(child.props.children, match)
      if (nested) return nested
    }
  }
  /** 在同一 SSR 渲染周期内依次触发侧栏真实处理器（状态更新在渲染期生效） */
  function clickSide(props: SidebarProps, ...events: ((p: Ctl) => boolean)[]) {
    function Probe() {
      const tree = Sidebar(props)
      const ev = events.shift()
      if (ev) find(tree, ev)!.onClick!({ preventDefault: noop })
      return tree
    }
    const html = renderToStaticMarkup(createElement(Probe))
    expect(events).toHaveLength(0)
    return html
  }
  const actions = new Proxy({}, { get: () => vi.fn() }) as unknown as Actions
  const homeHtml = (over: Partial<AppState>) => renderToStaticMarkup(createElement(Home, {
    state: { ...defaultState(), ...over }, actions, recipe: [], setRecipe: noop, violation: undefined, mobile: false,
    exportOpen: false, setExportOpen: noop
  }))

  it('App：仅保留 termFrame / signatureFrame 纯净 iframe 路径，browse / term / signature 统一交由 Home 双栏壳层', () => {
    const app = src('shell', 'App.tsx')
    expect(app).toMatch(/state\.view === 'term' && termFrame/)
    expect(app).toMatch(/signatureFrame'\) === '1'/)
    expect(app).toMatch(/const shell = home \|\| state\.view === 'term' \|\| state\.view === 'signature'/)
    expect(app).not.toMatch(/<TermShowcaseView|<SignatureView/)
  })

  it.each(['browse', 'term', 'signature'] as const)('view=%s：左栏 Sidebar 常驻挂载，右侧 .lv-main 原地切换内容', view => {
    const html = homeHtml({ view, term: 'glassmorphism' })
    expect(html).toContain('aria-label="主页目录" data-variant="rail"')
    if (view === 'browse') {
      expect(html).toContain('aria-label="主页导航"')
      expect(html).toContain('id="themes"')
      expect(html).not.toContain('lv-main-embed')
      expect(html).toMatch(/aria-current="page" data-active="true" data-testid="side-home"/)
      return
    }
    expect(html).toContain('data-embedded="true"')
    expect(html).toContain('lv-main lv-main-embed')
    expect(html).not.toContain('aria-label="主页导航"')
    expect(html).not.toContain('id="themes"')
    expect(html).not.toMatch(/data-testid="side-home"[^>]*data-active|data-active="true" data-testid="side-home"/)
    if (view === 'term') {
      // 右侧正展示的术语：侧栏自动展开其大类并高亮
      const t = TERM_BY_ID.get('glassmorphism')!
      expect(html).toMatch(new RegExp(`data-cat="${t.cat}" aria-expanded="true"`))
      expect(html).toMatch(/aria-current="page" data-active="true" data-term-active="true" data-term="glassmorphism"/)
    } else {
      // 专属页嵌入：悬浮胶囊条相对右侧画布 absolute 定位 + 全屏切换
      expect(html).toContain('aria-label="专属风格页" class="absolute top-3')
      expect(html).toContain('aria-label="全屏"')
      expect(html).toMatch(/aria-label="打开 [^"]+ 专属页" title="在右侧打开专属风格页" data-current="true"/)
    }
  })

  it('预设行：主按钮切换全局主题，行尾快捷按钮在右侧打开该预设专属页', () => {
    const onPick = vi.fn(), onOpenSignature = vi.fn()
    const html = clickSide(sideProps({ onPick, onOpenSignature }),
      p => p['aria-label'] === '打开 ' + preset('DATA-11').name + ' 专属页')
    expect(onOpenSignature).toHaveBeenCalledWith('DATA-11')
    expect(onPick).not.toHaveBeenCalled()
    expect(html.match(/class="lv-side-go"/g)!.length).toBe(catalog.presets.length + CATEGORIES.length)
  })

  it('9 大类默认收起；点击展开该类术语列表，点术语直接在右侧打开示例页；再点收起', () => {
    const c = CATEGORIES[2]
    const list = TERMS.filter(t => t.cat === c.id)
    expect(renderToStaticMarkup(createElement(Sidebar, sideProps()))).not.toContain('lv-side-term')
    const onOpenTerm = vi.fn()
    const html = clickSide(sideProps({ onOpenTerm }), p => p['data-cat'] === c.id, p => p['data-term'] === list[3].id)
    expect(html).toMatch(new RegExp(`data-cat="${c.id}" aria-expanded="true"`))
    expect(html.match(/lv-side-item lv-side-term/g)).toHaveLength(list.length)
    for (const t of list) expect(html).toContain(`>${t.zh}</span>`)
    expect(onOpenTerm).toHaveBeenCalledWith(list[3].id)
    const closed = clickSide(sideProps(), p => p['data-cat'] === c.id, p => p['data-cat'] === c.id)
    expect(closed).not.toContain('lv-side-term')
  })

  it('总览模式分类行保留「定位到主页分类」按钮；展厅模式下隐藏，品牌与「总览首页」返回 browse', () => {
    const onJump = vi.fn()
    clickSide(sideProps({ onJump }), p => p['aria-label'] === `定位到主页「${CATEGORIES[0].zh}」分类`)
    expect(onJump).toHaveBeenCalledWith(wallAnchor(CATEGORIES[0].id))
    const term = renderToStaticMarkup(createElement(Sidebar, sideProps({ view: 'term' })))
    expect(term).not.toContain('定位到主页')
    const onHome = vi.fn()
    clickSide(sideProps({ view: 'signature', onHome }), p => p.children === 'UI Design Hub')
    expect(onHome).toHaveBeenCalledTimes(1)
  })

  it('CSS：嵌入画布定高不滚动；全屏隐藏常驻目录并收回 240px；行尾快捷按钮绝对定位不改行高', () => {
    const css = src('styles', 'living.css')
    expect(css).toMatch(/\.lv-main-embed \{ height: 100%; \}/)
    expect(css).toMatch(/\.lv\[data-full\] \.lv-side\[data-variant="rail"\] \{ display: none; \}/)
    expect(css).toMatch(/\.lv\[data-full\] \.lv-main \{ padding-left: 0; \}/)
    expect(css).toMatch(/\.lv-side-go \{\s*position: absolute;/)
  })
})
