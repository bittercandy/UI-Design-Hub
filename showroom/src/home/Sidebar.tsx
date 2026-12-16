// 主页常驻目录侧栏（TASK-013A 方案 A）：≥1280px 固定在左侧 240px；更窄时由顶栏「目录」按钮以抽屉形式展开。
// 只读语义 Token（--background / --foreground / --primary / --border / --accent …），随整页主题与悬停预览实时换肤。
import { useEffect, type ComponentType } from 'react'
import {
  Activity, ArrowDownUp, Bot, Command, FileDown, LayoutGrid, Lightbulb, MousePointer2, Palette, Type, Workflow, X
} from 'lucide-react'
import { catalog, isCustom, type Look, type Mode } from '../lib/catalog'
import { cn } from '../lib/cn'
import { CATEGORIES } from '../craft/catalog'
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

export interface SidebarProps {
  /** rail：≥1280px 常驻左栏；drawer：窄屏抽屉 */
  variant: 'rail' | 'drawer'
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
  onClose?: () => void
}

export function Sidebar(p: SidebarProps) {
  const drawer = p.variant === 'drawer'
  const after = (fn: () => void) => () => { fn(); if (drawer) p.onClose?.() }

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
        <button type="button" onClick={after(p.onHome)} className="min-w-0 flex-1 truncate text-left text-[15px] font-strong tracking-tight">UI Design Hub</button>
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

      <div className="lv-side-scroll">
        {/* ---------- 15 套基准预设 ---------- */}
        <nav aria-label="15 套基准预设" className="px-2 pb-3">
          <button type="button" onClick={after(() => p.onJump('themes'))} className="lv-side-label">
            <span className="flex-1 text-left">{catalog.presets.length} 套基准预设</span>
          </button>
          <ul className="flex flex-col gap-px" onPointerLeave={e => e.pointerType === 'mouse' && p.onHover(null)}>
            {catalog.presets.map(pr => {
              const active = pr.id === p.look.base && !isCustom(p.look)
              const previewing = p.preview?.kind === 'preset' && p.preview.id === pr.id
              return (
                <li key={pr.id}>
                  <button type="button" aria-pressed={active} aria-current={active || undefined}
                    data-active={active || undefined} data-previewing={previewing || undefined}
                    title={pr.memoryPoint}
                    onPointerEnter={e => e.pointerType === 'mouse' && p.onHover({ kind: 'preset', id: pr.id })}
                    onClick={after(() => p.onPick(pr.id))}
                    className="lv-side-item">
                    <Triad palette={pr.dims.palette} mode={pr.defaultMode} className="h-3.5 w-7 shrink-0 rounded-[3px]!" />
                    <span className="sr-num w-[4.6em] shrink-0 text-left text-[11px] whitespace-nowrap text-muted-foreground">{pr.id}</span>
                    <span className="min-w-0 flex-1 truncate text-left">{pr.name}</span>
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
              return (
                <li key={c.id}>
                  <a href={`#${wallAnchor(c.id)}`} data-cat={c.id}
                    onClick={e => { e.preventDefault(); after(() => p.onJump(wallAnchor(c.id)))() }}
                    className="lv-side-item">
                    <Icon className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">{c.zh}</span>
                    <span className="lv-side-count sr-num">{c.count}</span>
                  </a>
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
          <span className="min-w-0 flex-1 truncate text-[12px] font-strong" title={p.presetName}>{p.presetName}</span>
        </div>
        <p className="mt-1.5 text-[12px] text-muted-foreground">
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
