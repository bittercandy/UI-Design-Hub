// 主页常驻目录侧栏（TASK-013A 方案 A）：≥1280px 固定在左侧 240px；更窄时由顶栏「目录」按钮以抽屉形式展开。
// TASK-014：升级为可展开直选工作台——总览 / 基准预设（点击换肤，↗ 打开专属页）/ 9 大类可展开直选 100 术语，右侧画布原地切换。
// 只读语义 Token（--background / --foreground / --primary / --border / --accent …），随整页主题与悬停预览实时换肤。
import { useEffect, useRef, useState, type ComponentType } from 'react'
import {
  Activity, ArrowDownUp, ArrowUpRight, Bot, ChevronRight, Command, Crosshair, FileDown, House, Layers, LayoutGrid, Lightbulb, MousePointer2, Palette, Type, Workflow, X
} from 'lucide-react'
import { catalog, isCustom, type Look, type Mode } from '../lib/catalog'
import { COMPONENT_FILTERS, type ComponentCategory } from '../lib/url'
import { cn } from '../lib/cn'
import { CATEGORIES, TERM_BY_ID, TERMS } from '../craft/catalog'
import type { CategoryId } from '../craft/types'
import { Triad } from '../shell/Knobs'
import type { PreviewTarget } from './living'

/** 9 大类锚点图标（与 CATEGORIES 一一对应） */
export const CATEGORY_ICONS: Record<CategoryId, ComponentType<{ className?: string }>> = {
  style: Palette, light: Lightbulb, motion: Activity, pointer: MousePointer2, scroll: ArrowDownUp,
  type: Type, layout: LayoutGrid, ux: Workflow, ai: Bot
}

/** 分类区锚点 id：与 TermWall 分类标题 id 保持一致 */
export const wallAnchor = (cat: CategoryId) => `wall-${cat}`

/** 术语按大类分组（模块级常量，避免每次渲染重算） */
const TERMS_BY_CAT = new Map(CATEGORIES.map(c => [c.id, TERMS.filter(t => t.cat === c.id)]))

/** 可拼装的页面区块数：取自首屏已加载的筛选计数，不为角标引入拼装引擎 */
const BLOCK_COUNT = COMPONENT_FILTERS.find(f => f.id === 'page-block')!.count

export interface SidebarProps {
  /** rail：≥1280px 常驻左栏；drawer：窄屏抽屉 */
  variant: 'rail' | 'drawer'
  /** 右侧主画布当前内容：总览 / 术语示例页 / 预设专属页 */
  view: 'browse' | 'term' | 'signature' | 'components' | 'composer'
  category?: ComponentCategory
  onComponents?: (category: ComponentCategory) => void
  /** 打开区块拼装台 */
  onComposer?: () => void
  /** 当前术语 id（view=term 时高亮并自动展开其大类） */
  term: string
  look: Look
  mode: Mode
  preview: PreviewTarget | null
  /** 配方中的条目数（整页联动 + 交互体验） */
  recipeCount: number
  /** 当前整页生效的特效数 */
  activeCount: number
  presetName: string
  onHover: (t: PreviewTarget | null) => void
  onPick: (presetId: string) => void
  onSearch: () => void
  /** 跳转到主页内的某个锚点（themes / terms / wall-*） */
  onJump: (id: string) => void
  onExport: () => void
  onHome: () => void
  /** 在右侧画布原地打开某术语的完整示例页 */
  onOpenTerm: (termId: string) => void
  /** 在右侧画布原地打开某预设的专属风格页 */
  onOpenSignature: (presetId: string) => void
  onClose?: () => void
}

export function Sidebar(p: SidebarProps) {
  const drawer = p.variant === 'drawer'
  const after = (fn: () => void) => () => { fn(); if (drawer) p.onClose?.() }
  const browse = p.view === 'browse'
  const termCat = p.view === 'term' ? TERM_BY_ID.get(p.term)?.cat : undefined
  const [open, setOpen] = useState<ReadonlySet<CategoryId>>(() => new Set(termCat ? [termCat] : []))
  const toggleCat = (cat: CategoryId) => setOpen(s => {
    const n = new Set(s)
    if (n.has(cat)) n.delete(cat); else n.add(cat)
    return n
  })
  // 右侧正展示某术语时，自动展开其所属大类，并把高亮项滚入目录可视区
  useEffect(() => {
    if (termCat) setOpen(s => (s.has(termCat) ? s : new Set(s).add(termCat)))
  }, [termCat])
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (p.view !== 'term') return
    scroller.current?.querySelector('[data-term-active]')?.scrollIntoView({ block: 'nearest' })
  }, [p.view, p.term, open])

  useEffect(() => {
    if (!drawer) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') p.onClose?.() }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [drawer, p.onClose])

  const body = (
    <aside aria-label="主页目录" data-variant={p.variant}
      className={cn('lv-side', drawer && 'lv-side-drawer lv-drawer-side-in')}>
      {/* ---------- 品牌 + ⌘K ---------- */}
      <div className="flex items-center gap-2 px-4 pt-4 pb-3">
        <button type="button" onClick={after(p.onHome)} title="返回总览首页" className="min-w-0 flex-1 truncate text-left text-lg/snug font-strong tracking-tight">UI Design Hub</button>
        {drawer && (
          <button type="button" onClick={p.onClose} aria-label="关闭目录" className="lv-side-icon"><X className="size-4" /></button>
        )}
      </div>
      <div className="px-3 pb-3">
        <button type="button" onClick={after(p.onSearch)} aria-label="⌘K 搜索预设、术语与操作" className="lv-side-search">
          <Command className="size-3.5 shrink-0" />
          <span className="min-w-0 flex-1 truncate text-left">搜索预设、术语…</span>
          <kbd className="lv-side-kbd">⌘K</kbd>
        </button>
      </div>

      <div className="px-2 pb-2">
        <button type="button" onClick={after(p.onHome)} aria-current={browse ? 'page' : undefined} data-active={browse || undefined}
          data-testid="side-home" className="lv-side-item">
          <House className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate text-left">总览首页</span>
        </button>
      </div>

      <div ref={scroller} className="lv-side-scroll">
        {p.onComponents && <nav aria-label="组件与区块" className="px-2 pb-3">
          <button type="button" className="lv-side-item" data-active={p.view === 'components' || undefined}
            aria-current={p.view === 'components' ? 'page' : undefined} onClick={after(() => p.onComponents?.('all'))}>
            <LayoutGrid className="size-4 shrink-0" />
            组件与区块（{COMPONENT_FILTERS[0].count}）
          </button>
          {p.view === 'components' && <ul className="lv-side-sub">
            {COMPONENT_FILTERS.map(({ id, label, count }) => <li key={id}>
              <button type="button" className="lv-side-item lv-side-term" aria-pressed={p.category === id}
                data-active={p.category === id || undefined} onClick={after(() => p.onComponents?.(id))}>
                <span className="flex-1 text-left">{label}</span><span className="lv-side-count sr-num">{count}</span>
              </button>
            </li>)}
          </ul>}
          {p.onComposer && <button type="button" className="lv-side-item" data-testid="side-composer" data-active={p.view === 'composer' || undefined}
            aria-current={p.view === 'composer' ? 'page' : undefined} onClick={after(p.onComposer)}>
            <Layers className="size-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate text-left">区块拼装台</span>
            <span className="lv-side-count sr-num" title={`${BLOCK_COUNT} 个可用区块`}>{BLOCK_COUNT}</span>
          </button>}
        </nav>}
        {/* ---------- 基准预设 ---------- */}
        <nav aria-label={`${catalog.presets.length} 套基准预设`} className="px-2 pb-3">
          <button type="button" onClick={after(() => p.onJump('themes'))} className="lv-side-label">
            <span className="flex-1 text-left">{catalog.presets.length} 套基准预设</span>
          </button>
          <ul className="flex flex-col gap-px" onPointerLeave={e => e.pointerType === 'mouse' && p.onHover(null)}>
            {catalog.presets.map(pr => {
              const active = pr.id === p.look.base && !isCustom(p.look)
              const previewing = p.preview?.kind === 'preset' && p.preview.id === pr.id
              const page = p.view === 'signature' && pr.id === p.look.base
              return (
                <li key={pr.id} className="lv-side-row">
                  <button type="button" aria-pressed={active} aria-current={active || undefined}
                    data-active={active || undefined} data-previewing={previewing || undefined}
                    title={pr.memoryPoint}
                    onPointerEnter={e => e.pointerType === 'mouse' && p.onHover({ kind: 'preset', id: pr.id })}
                    onClick={after(() => p.onPick(pr.id))}
                    className="lv-side-item pr-9">
                    <Triad palette={pr.dims.palette} mode={pr.defaultMode} className="h-3.5 w-7 shrink-0" />
                    <span className="sr-num w-[4.6em] shrink-0 text-left text-sm/snug whitespace-nowrap text-muted-foreground">{pr.id}</span>
                    <span className="min-w-0 flex-1 truncate text-left">{pr.name}</span>
                  </button>
                  <button type="button" aria-label={`打开 ${pr.name} 专属页`} title="在右侧打开专属风格页"
                    data-current={page || undefined} onClick={after(() => p.onOpenSignature(pr.id))} className="lv-side-go">
                    <ArrowUpRight className="size-3.5" />
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>

        {/* ---------- 9 大类 · 100 展厅 ---------- */}
        <nav aria-label="9 大类 · 100 展厅" className="border-t border-border/60 px-2 pt-3 pb-3">
          <button type="button" onClick={after(() => p.onJump('terms'))} className="lv-side-label">
            <span className="flex-1 text-left">{CATEGORIES.length} 大类 · {CATEGORIES.reduce((n, c) => n + c.count, 0)} 展厅</span>
          </button>
          <ul className="flex flex-col gap-px">
            {CATEGORIES.map(c => {
              const Icon = CATEGORY_ICONS[c.id]
              const expanded = open.has(c.id)
              const listId = `side-terms-${c.id}`
              return (
                <li key={c.id} className="lv-side-row">
                  <button type="button" data-cat={c.id} aria-expanded={expanded} aria-controls={listId}
                    data-holds={termCat === c.id || undefined} onClick={() => toggleCat(c.id)}
                    className={cn('lv-side-item', browse && 'pr-9')}>
                    <ChevronRight className="lv-side-chev size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                    <Icon className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate text-left">{c.zh}</span>
                    <span className="lv-side-count sr-num">{c.count}</span>
                  </button>
                  {browse && (
                    <a href={`#${wallAnchor(c.id)}`} aria-label={`定位到主页「${c.zh}」分类`} title="滚动到主页对应分类"
                      onClick={e => { e.preventDefault(); after(() => p.onJump(wallAnchor(c.id)))() }}
                      className="lv-side-go">
                      <Crosshair className="size-3.5" />
                    </a>
                  )}
                  {expanded && (
                    <ul id={listId} aria-label={c.zh + ' 术语'} className="lv-side-sub">
                      {TERMS_BY_CAT.get(c.id)!.map(t => {
                        const on = p.view === 'term' && t.id === p.term
                        return (
                          <li key={t.id}>
                            <button type="button" title={t.en} aria-current={on ? 'page' : undefined} data-active={on || undefined}
                              data-term-active={on || undefined} data-term={t.id}
                              onClick={after(() => p.onOpenTerm(t.id))} className="lv-side-item lv-side-term">
                              <span className="min-w-0 flex-1 truncate text-left">{t.zh}</span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        </nav>
      </div>

      {/* ---------- 当前配方与导出 ---------- */}
      <div className="lv-side-foot">
        <div className="flex items-center gap-2">
          <Triad palette={p.look.dims.palette} mode={p.mode} className="h-4 w-8 shrink-0 rounded-full!" />
          <span className="min-w-0 flex-1 truncate text-sm/snug font-strong" title={p.presetName}>{p.presetName}</span>
        </div>
        <p className="mt-1.5 text-sm/snug text-muted-foreground">
          已选特效 <span className="sr-num font-strong text-foreground" data-testid="side-recipe">{p.recipeCount}</span> 项
          <span className="mx-1 opacity-50">·</span>整页生效 <span className="sr-num">{p.activeCount}</span>
        </p>
        <button type="button" onClick={after(p.onExport)} className="lv-side-export" aria-label="打开导出抽屉（⌘E）">
          <FileDown className="size-4" /><span className="flex-1 text-left">导出当前配方</span><kbd className="lv-side-kbd lv-side-kbd-inv">⌘E</kbd>
        </button>
      </div>
    </aside>
  )

  if (!drawer) return body
  return (
    <div className="lv-side-layer fixed inset-0 z-[84]">
      <div className="lv-scrim absolute inset-0" onClick={p.onClose} />
      {body}
    </div>
  )
}
