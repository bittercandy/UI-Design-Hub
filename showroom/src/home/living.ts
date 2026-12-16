// 活体主页（Living Showcase）纯逻辑：术语 → 整页特效映射、槽位互斥、悬停预览合成、120ms 悬停防抖。
// 无 DOM 依赖，供单测与 UI 共用。
import { catalog, findPreset, lookOf, sameDims, type Axis, type Catalog, type Look, type Mode } from '../lib/catalog'
import { TERM_BY_ID, TERMS } from '../craft/catalog'
import type { CategoryId } from '../craft/types'

/** 悬停预览防抖（毫秒） */
export const HOVER_DELAY = 120
/** 移开后恢复的宽限（毫秒）：在相邻卡片间移动时不闪回原状 */
export const LEAVE_DELAY = 60

/**
 * 槽位：同一槽位内的效果互斥（后加入者生效，先加入者标记为“被覆盖”）；
 * 不在 EXCLUSIVE_SLOTS 中的槽位可自由叠加。
 */
export type Slot =
  | 'bg' | 'grain' | 'tone' | 'material' | 'depth' | 'edge' | 'sheen' | 'glow' | 'shape' | 'chroma' | 'blur' | 'pblur'
  | 'enter' | 'morph' | 'flip' | 'hitstop' | 'impact'
  | 'magnetic' | 'tilt' | 'reveal' | 'lift' | 'cursor' | 'ripple' | 'cursor-glow'
  | 'parallax' | 'scroll-reveal' | 'progress'
  | 'title' | 'marquee' | 'count'
  | 'hero-layout' | 'wall-layout' | 'preset-layout' | 'nav' | 'fab'

export const EXCLUSIVE_SLOTS: ReadonlySet<Slot> = new Set<Slot>([
  'bg', 'material', 'depth', 'edge', 'sheen', 'enter', 'cursor', 'title', 'hero-layout', 'wall-layout'
])

export const SLOT_LABEL: Partial<Record<Slot, string>> = {
  bg: '页面背景', material: '卡片材质', depth: '卡片阴影', edge: '卡片边框', sheen: '卡片光泽', enter: '入场动效',
  cursor: '光标特效', title: '标题排印', 'hero-layout': '首屏布局', 'wall-layout': '术语墙布局'
}

export interface PageFx {
  /** 写到根容器上的属性名：data-fx-<attr> */
  attr: string
  slot: Slot
  /** 作用层（徽标与说明用） */
  layer: '背景层' | '材质层' | '光标层' | '标题层' | '布局层' | '动效层' | '导航层'
  /**
   * 会改变文档流几何（网格列数、区块高度、首屏结构）的布局类特效：禁止悬停预览，只能点击锁定生效。
   * 悬停改高度 → 指针移出 → 复原 → 指针移入 会形成无限震荡（“仰卧起坐”）。
   */
  layoutShift?: true
}

const fx = (attr: string, slot: Slot, layer: PageFx['layer'], layoutShift = false): PageFx =>
  (layoutShift ? { attr, slot, layer, layoutShift: true } : { attr, slot, layer })

/** 整页变身类：悬停 120ms 临时套用到整页（布局类除外，仅点击生效），点击锁定叠加进配方 */
export const PAGE_FX: Readonly<Record<string, PageFx>> = {
  // 1 视觉风格
  'bento-grid': fx('bento', 'preset-layout', '布局层', true),
  glassmorphism: fx('glass', 'material', '材质层'),
  neumorphism: fx('neu', 'material', '材质层'),
  claymorphism: fx('clay', 'material', '材质层'),
  'neo-brutalism': fx('brutal', 'material', '材质层'),
  'mesh-gradient': fx('mesh', 'bg', '背景层'),
  'aurora-gradient': fx('aurora', 'bg', '背景层'),
  'film-grain': fx('grain', 'grain', '背景层'),
  halftone: fx('halftone', 'bg', '背景层'),
  duotone: fx('duotone', 'tone', '背景层'),
  squircle: fx('squircle', 'shape', '材质层'),
  // 2 光影与纹理
  glow: fx('glow', 'glow', '材质层'),
  'inner-shadow': fx('inner-shadow', 'depth', '材质层'),
  'layered-shadow': fx('layered-shadow', 'depth', '材质层'),
  'ambient-shadow': fx('ambient-shadow', 'depth', '材质层'),
  'backdrop-blur': fx('backdrop-blur', 'blur', '导航层'),
  spotlight: fx('spotlight', 'sheen', '光标层'),
  'gradient-border': fx('gradient-border', 'edge', '材质层'),
  'specular-highlight': fx('specular', 'sheen', '材质层'),
  'chromatic-aberration': fx('chroma', 'chroma', '标题层'),
  'liquid-glass': fx('liquid-glass', 'material', '材质层'),
  'progressive-blur': fx('progressive-blur', 'pblur', '导航层'),
  'dot-grid-pattern': fx('dotgrid', 'bg', '背景层'),
  'border-beam': fx('border-beam', 'edge', '材质层'),
  // 3 动画
  stagger: fx('stagger', 'enter', '动效层'),
  spring: fx('spring', 'enter', '动效层'),
  easing: fx('easing', 'enter', '动效层'),
  'fade-in': fx('fade-in', 'enter', '动效层'),
  'slide-in': fx('slide-in', 'enter', '动效层'),
  scale: fx('scale', 'enter', '动效层'),
  overshoot: fx('overshoot', 'enter', '动效层'),
  'clip-path-reveal': fx('clip-reveal', 'enter', '动效层'),
  morphing: fx('morph', 'morph', '动效层'),
  flip: fx('flip', 'flip', '动效层'),
  hitstop: fx('hitstop', 'hitstop', '动效层'),
  'impact-frame': fx('impact', 'impact', '动效层'),
  // 4 鼠标交互
  'magnetic-button': fx('magnetic', 'magnetic', '光标层'),
  'tilt-3d': fx('tilt', 'tilt', '光标层'),
  'hover-reveal': fx('hover-reveal', 'reveal', '光标层'),
  'hover-lift': fx('lift', 'lift', '光标层'),
  'cursor-trail': fx('cursor-trail', 'cursor', '光标层'),
  'custom-cursor': fx('custom-cursor', 'cursor', '光标层'),
  'particle-trail': fx('particles', 'cursor', '光标层'),
  ripple: fx('ripple', 'ripple', '光标层'),
  'cursor-gradient': fx('cursor-gradient', 'cursor-glow', '光标层'),
  // 5 滚动
  parallax: fx('parallax', 'parallax', '背景层'),
  'scroll-reveal': fx('scroll-reveal', 'scroll-reveal', '动效层'),
  'scroll-progress': fx('scroll-progress', 'progress', '导航层'),
  // 6 字体排印
  'kinetic-type': fx('kinetic', 'title', '标题层'),
  typewriter: fx('typewriter', 'title', '标题层'),
  'text-scramble': fx('scramble', 'title', '标题层'),
  'gradient-text': fx('gradient-text', 'title', '标题层'),
  'text-mask-reveal': fx('text-reveal', 'title', '标题层'),
  'variable-font': fx('variable-font', 'title', '标题层'),
  'text-stroke': fx('text-stroke', 'title', '标题层'),
  glitch: fx('glitch', 'title', '标题层'),
  marquee: fx('marquee', 'marquee', '布局层', true),
  'count-up': fx('count-up', 'count', '动效层'),
  // 7 布局
  'split-screen': fx('split', 'hero-layout', '布局层', true),
  'asymmetric-layout': fx('asymmetric', 'hero-layout', '布局层', true),
  masonry: fx('masonry', 'wall-layout', '布局层', true),
  'responsive-grid': fx('fluid-grid', 'wall-layout', '布局层', true),
  'sticky-nav': fx('island', 'nav', '导航层'),
  fab: fx('fab', 'fab', '布局层')
}

/** 交互体验类中，主页上有专门“真实弹出/触发”实现的术语；其余交互类点击后在主页弹出放大舞台 */
export type PageDemo =
  | 'command' | 'approval' | 'drawer' | 'sheet' | 'lightbox' | 'optimistic' | 'undo' | 'stream' | 'skeleton' | 'stage'

export const PAGE_DEMOS: Readonly<Record<string, PageDemo>> = {
  'command-palette': 'command',
  'hitl-approval': 'approval',
  'recoverable-agency': 'undo',
  drawer: 'drawer',
  'bottom-sheet': 'sheet',
  lightbox: 'lightbox',
  'optimistic-ui': 'optimistic',
  'undo-pattern': 'undo',
  'streaming-thinking': 'stream',
  'tool-chips-plan': 'stream',
  'prompt-bar': 'stream',
  'shimmer-skeleton': 'skeleton',
  'perceived-latency': 'skeleton'
}

export type FxKind = 'page' | 'interactive'
export const fxKind = (id: string): FxKind => (id in PAGE_FX ? 'page' : 'interactive')
export const isPageFx = (id: string) => id in PAGE_FX
export const pageDemoOf = (id: string): PageDemo => PAGE_DEMOS[id] ?? 'stage'
/** 布局类整页特效：改变文档流几何，只能点击锁定 */
export const isLayoutShift = (id: string) => PAGE_FX[id]?.layoutShift === true
/** 可以悬停预览的整页特效（不改变文档流宽高） */
export const isHoverable = (id: string) => isPageFx(id) && !isLayoutShift(id)

/** 按分类统计整页联动数量 */
export function pageFxStats(): Record<CategoryId, { page: number; total: number }> {
  const out = {} as Record<CategoryId, { page: number; total: number }>
  for (const t of TERMS) {
    const s = (out[t.cat] ??= { page: 0, total: 0 })
    s.total++
    if (isPageFx(t.id)) s.page++
  }
  return out
}

export interface ResolvedFx {
  /** 实际生效（按加入顺序） */
  active: string[]
  /** 同槽位被后加入者覆盖 → 不生效 */
  shadowed: { id: string; by: string }[]
}

/** 合成生效特效：只取整页类；互斥槽位后加入者胜出 */
export function resolveFx(ids: readonly string[]): ResolvedFx {
  const winner = new Map<Slot, string>()
  const page = ids.filter((id, i) => isPageFx(id) && ids.indexOf(id) === i)
  for (const id of page) {
    const slot = PAGE_FX[id].slot
    if (EXCLUSIVE_SLOTS.has(slot)) winner.set(slot, id)
  }
  const active: string[] = []
  const shadowed: ResolvedFx['shadowed'] = []
  for (const id of page) {
    const slot = PAGE_FX[id].slot
    const w = EXCLUSIVE_SLOTS.has(slot) ? winner.get(slot)! : id
    if (w === id) active.push(id)
    else shadowed.push({ id, by: w })
  }
  return { active, shadowed }
}

/** 生效特效 → 根容器 data-fx-* 属性 */
export function fxAttrs(active: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const id of active) {
    const f = PAGE_FX[id]
    if (f) out[`data-fx-${f.attr}`] = ''
  }
  return out
}

/** 生效特效的属性名集合（运行时脚本判断用） */
export const fxSet = (active: readonly string[]) => new Set(active.map(id => PAGE_FX[id]?.attr).filter(Boolean) as string[])

/** 点击切换：在 → 移除；不在 → 追加到末尾 */
export const toggleId = (list: readonly string[], id: string) =>
  list.includes(id) ? list.filter(x => x !== id) : [...list, id]

// ---------- 悬停预览目标 ----------

export type PreviewTarget =
  | { kind: 'preset'; id: string }
  | { kind: 'dim'; axis: Axis; id: string }
  | { kind: 'fx'; id: string }

export interface Living { look: Look; mode: Mode; recipe: readonly string[] }

/** 会改变页面高度的维度：悬停时不预览，点击锁定才应用 */
export const LAYOUT_AXES: ReadonlySet<Axis> = new Set<Axis>(['density', 'typography'])

/** 悬停目标是否允许预览：布局类特效与密度/字体维度一律不做悬停预览 */
export function canPreview(t: PreviewTarget | null): boolean {
  if (!t) return false
  if (t.kind === 'fx') return isHoverable(t.id)
  if (t.kind === 'dim') return !LAYOUT_AXES.has(t.axis)
  return true
}

export const targetKey = (t: PreviewTarget | null) =>
  !t ? '' : t.kind === 'dim' ? `dim:${t.axis}:${t.id}` : `${t.kind}:${t.id}`

/**
 * 把悬停目标临时合成到当前锁定状态上（不改动锁定状态本身）。保证预览不改变页面几何：
 * 预设：只套用不改高度的维度（palette + surface）与预设默认深浅色，density / typography 保持锁定值，点击锁定才完整应用；
 * 维度：只替换该维（density / typography 不预览）；特效：追加到末尾（同槽位中胜出），布局类不预览。
 */
export function applyPreview(base: Living, target: PreviewTarget | null, cat: Catalog = catalog): Living {
  if (!target || !canPreview(target)) return base
  if (target.kind === 'preset') {
    const p = findPreset(target.id, cat)
    if (!p) return base
    const full = lookOf(p)
    return { ...base, look: { base: full.base, dims: { ...base.look.dims, palette: full.dims.palette, surface: full.dims.surface } }, mode: p.defaultMode }
  }
  if (target.kind === 'dim') {
    return { ...base, look: { base: base.look.base, dims: { ...base.look.dims, [target.axis]: target.id } } }
  }
  return { ...base, recipe: [...base.recipe.filter(id => id !== target.id), target.id] }
}

/** 预览与锁定是否有可见差异（决定是否显示“预览中”微标） */
export function previewDiffers(base: Living, shown: Living) {
  return base.mode !== shown.mode || !sameDims(base.look.dims, shown.look.dims) ||
    resolveFx(base.recipe).active.join() !== resolveFx(shown.recipe).active.join()
}

/** 主题是否偏离默认首页状态（决定底部配方条是否浮现） */
export function themeDirty(look: Look, mode: Mode, cat: Catalog = catalog) {
  const d = cat.presets[0]
  return look.base !== d.id || !sameDims(look.dims, d.dims) || mode !== d.defaultMode
}

// ---------- 悬停防抖控制器 ----------

export interface Timers { set(fn: () => void, ms: number): unknown; clear(handle: unknown): void }
const realTimers: Timers = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: h => clearTimeout(h as ReturnType<typeof setTimeout>)
}

/**
 * 悬停意图：进入后停留 delay 才提交预览；移开后 leaveDelay 内进入别的目标不会闪回；
 * commit()（点击锁定）立即清掉预览与待定计时。
 */
export function createHoverIntent<T>(onChange: (t: T | null) => void, opts: {
  delay?: number; leaveDelay?: number; timers?: Timers; key?: (t: T) => string
} = {}) {
  const { delay = HOVER_DELAY, leaveDelay = LEAVE_DELAY, timers = realTimers, key = (t: T) => JSON.stringify(t) } = opts
  let current: T | null = null
  let pending: unknown = null
  let pendingKey: string | null = null
  const cancel = () => { if (pending != null) timers.clear(pending); pending = null; pendingKey = null }
  return {
    enter(t: T) {
      const k = key(t)
      if (pendingKey === k) return
      cancel()
      if (current != null && key(current) === k) return
      pendingKey = k
      pending = timers.set(() => { pending = null; pendingKey = null; current = t; onChange(t) }, delay)
    },
    leave() {
      cancel()
      if (current == null) return
      pendingKey = '\u0000leave'
      pending = timers.set(() => { pending = null; pendingKey = null; current = null; onChange(null) }, leaveDelay)
    },
    commit() {
      cancel()
      if (current != null) { current = null; onChange(null) }
    },
    dispose() { cancel(); current = null },
    get current() { return current }
  }
}
export type HoverIntent<T> = ReturnType<typeof createHoverIntent<T>>

/** 视口锚定补偿量：锚点元素布局前后的视口 top 差（亚像素抖动忽略），Home.tsx 据此把 scrollTop 设为“点击时 scrollTop + delta” */
export function anchorDelta(before: number, after: number) {
  const d = after - before
  return Math.abs(d) < 0.5 ? 0 : d
}

/** 术语简表（⌘K 与徽标用） */
export const termName = (id: string) => TERM_BY_ID.get(id)?.zh ?? id
