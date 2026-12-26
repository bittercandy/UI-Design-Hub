// 活体主页的浮层：⌘K 命令面板、快捷键指挥手册、风格档案抽屉、底部面板、灯箱、AI 人机审批卡、Toast、底部配方条
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Bot, Check, CornerDownLeft, FileDown, Keyboard, Layers, Search, ShieldCheck, Star, TriangleAlert, Undo2, X } from 'lucide-react'
import { AXES, AXIS_CN, AXIS_LABEL, catalog, isCustom, lookTitle, option, type Look, type Mode } from '../lib/catalog'
import { cn } from '../lib/cn'
import { isShortcutsHelpKey } from '../lib/shortcuts'
import { lintRecipe } from '../craft/recipe'
import { TERM_BY_ID } from '../craft/catalog'
import { CATEGORY_NAMES, decodeState, encodeState } from '../lib/url'
import { trapDrawerFocus } from '../shell/ExportDrawer'
import { Triad } from '../shell/Knobs'
import { ShortcutsModal } from '../shell/ShortcutsModal'
import { Art } from './Hero'
import { isPageFx, type PreviewTarget } from './living'

const shortcutsListeners = new Set<(next?: boolean) => void>()

/** 跨浮层开关全局快捷键指挥手册（不传参时取反） */
export function toggleShortcutsModal(next?: boolean) {
  for (const listener of shortcutsListeners) listener(next)
}

/** 处理全局 `?` 键盘事件：非输入框状态下消费事件并切换快捷键手册 */
export function handleShortcutsKeyEvent(event: KeyboardEvent, toggle: () => void): boolean {
  if (!isShortcutsHelpKey(event)) return false
  event.preventDefault()
  toggle()
  return true
}

/** 全局快捷键指挥手册控制器：监听 `?` 开关，并在页面角落提供轻量唤起入口 */
export function ShortcutsOverlay({ initialOpen = false, showTrigger = true }: { initialOpen?: boolean; showTrigger?: boolean }) {
  const [open, setOpen] = useState(initialOpen)

  useEffect(() => {
    const sync = (next?: boolean) => setOpen(prev => (typeof next === 'boolean' ? next : !prev))
    shortcutsListeners.add(sync)
    return () => { shortcutsListeners.delete(sync) }
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      handleShortcutsKeyEvent(event, () => setOpen(prev => !prev))
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  return (
    <>
      {showTrigger ? (
        <button
          type="button"
          onClick={() => setOpen(prev => !prev)}
          aria-label="快捷键指挥手册（?）"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-keyshortcuts="?"
          title="快捷键指挥手册（按 ? 开关）"
          className="fixed right-5 bottom-40 z-[64] inline-flex size-10 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground motion-reduce:transition-none"
        >
          <Keyboard className="size-4" aria-hidden="true" />
        </button>
      ) : null}
      {open ? <ShortcutsModal onClose={() => setOpen(false)} /> : null}
    </>
  )
}

function useEsc(onClose: () => void) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [onClose])
}

// ---------- ⌘K 命令面板 ----------

export interface Cmd {
  id: string
  group: '操作' | '基准预设' | '整页联动' | '交互体验' | '组件与区块'
  label: string
  sub?: string
  keywords?: string
  active?: boolean
  preview?: PreviewTarget
  run: () => void
}

/** 原有命令：整串包含匹配，最多列 60 条 */
export function searchCmds(cmds: Cmd[], query: string) {
  const k = query.trim().toLowerCase()
  const hit = k ? cmds.filter(c => [c.label, c.sub ?? '', c.keywords ?? '', c.id].some(s => s.toLowerCase().includes(k))) : cmds
  return hit.slice(0, 60)
}

type Kit = typeof import('../components-kit')
let kit: Kit | null = null
/** 组件注册表带着 28 份 Demo 与源码（独立分包），首次打开面板时才加载，不拖慢总览首屏 */
export const loadKit = async () => (kit ??= await import('../components-kit'))

/** 从任意视图直达某个组件的地址；主题四维与深浅色沿用当前地址，category=all 是默认值，规范地址里会省略 */
export function componentSearch(id: string, search: string) {
  return '?' + encodeState({ ...decodeState(search), view: 'components', category: 'all', component: id, split: false })
}

/** 走应用已有的浏览历史通道（App 的 popstate → decodeState）：新增一条历史，后退可回到原页 */
function openComponent(id: string) {
  const now = decodeState(location.search)
  if (now.view === 'components' && now.category === 'all' && now.component === id) return
  history.pushState(null, '', componentSearch(id, location.search))
  dispatchEvent(new PopStateEvent('popstate'))
}

/** 「组件与区块」分组：中文名 / ID / 分类名 / Token 检索与展厅搜索框同一套规则 */
export function componentCmds({ filterGallery }: Pick<Kit, 'filterGallery'>, query: string, open = openComponent): Cmd[] {
  return filterGallery('all', query).map(item => ({
    id: item.id, group: '组件与区块', label: item.name, sub: `${item.id} · ${CATEGORY_NAMES[item.category]}`, run: () => open(item.id)
  }))
}

export function CommandPalette({ cmds, onClose, onPreview }: { cmds: Cmd[]; onClose: () => void; onPreview: (t: PreviewTarget | null) => void }) {
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const list = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLElement>(null)
  const [lib, setLib] = useState(kit)
  const [libFailed, setLibFailed] = useState(false)
  const close = () => { onPreview(null); onClose() }
  const closeRef = useRef(close)
  closeRef.current = close
  // 焦点圈在面板内、Esc 关闭、关闭后还给触发元素（与导出抽屉同一套）
  useLayoutEffect(() => trapDrawerFocus(panel.current!, () => closeRef.current()), [])
  useEffect(() => {
    let live = true
    loadKit().then(k => { if (live) setLib(k) }, () => { if (live) setLibFailed(true) })
    return () => { live = false }
  }, [])
  // 组件分组排在最后：异步到位时不会挤动已显示的结果，原有命令的回车首选也不变
  const items = useMemo(() => [...searchCmds(cmds, q), ...(lib ? componentCmds(lib, q) : [])], [cmds, q, lib])
  useEffect(() => { setSel(0) }, [q])
  const cur = items[Math.min(sel, items.length - 1)]
  // 方向键选中即预览（与悬停同一套 120ms 防抖）
  useEffect(() => { onPreview(cur?.preview ?? null) }, [cur, onPreview])
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [sel])
  const run = (c: Cmd | undefined) => { if (!c) return; onPreview(null); c.run(); onClose() }
  let lastGroup = ''

  return (
    <div className="fixed inset-0 z-[88] flex items-start justify-center px-4 pt-24">
      <div className="lv-scrim absolute inset-0" onClick={close} />
      <section ref={panel} role="dialog" aria-modal="true" aria-label="命令面板" tabIndex={-1} className="lv-island-pop sr-pop relative flex max-h-7/10 w-[min(640px,100%)] flex-col overflow-hidden">
        <div className="flex items-center gap-2 border-b border-border px-4">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="搜预设、术语、组件或操作…（↑↓ 选中即预览，回车执行）"
            role="combobox" aria-expanded="true" aria-controls="lv-cmd-list" aria-activedescendant={cur ? `cmd-${cur.group}-${cur.id}` : undefined}
            onKeyDown={e => {
              if (e.nativeEvent.isComposing) return // 中文输入法选词的回车 / 方向键不当作命令
              if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(items.length - 1, s + 1)) }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(0, s - 1)) }
              else if (e.key === 'Enter') { e.preventDefault(); run(cur) }
            }}
            className="h-13 min-w-0 flex-1 bg-transparent text-base outline-none" />
          <kbd className="rounded border border-border px-1.5 font-mono text-xs text-muted-foreground">Esc</kbd>
        </div>
        <div ref={list} id="lv-cmd-list" role="listbox" aria-label="结果" className="min-h-0 flex-1 overflow-y-auto p-2">
          {items.length === 0 && (lib || libFailed) && <p className="px-3 py-8 text-center text-sm text-muted-foreground">没有匹配项，试试「玻璃」「DATA」「按钮」。</p>}
          {items.map((c, i) => {
            const head = c.group !== lastGroup ? (lastGroup = c.group) : null
            return (
              <div key={`${c.group}-${c.id}`}>
                {head && <p className="px-3 pt-2 pb-1 text-xs text-muted-foreground">{head}</p>}
                <button type="button" id={`cmd-${c.group}-${c.id}`} role="option" aria-selected={i === sel} tabIndex={-1}
                  onMouseMove={() => setSel(i)} onClick={() => run(c)}
                  className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm aria-selected:bg-accent">
                  <span className="min-w-0 flex-1 truncate">{c.label}{c.sub && <span className="ml-2 text-xs text-muted-foreground">{c.sub}</span>}</span>
                  {c.active && <Check className="size-4 shrink-0 text-success" />}
                  {i === sel && <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" />}
                </button>
              </div>
            )
          })}
          {!lib && <p role="status" className="px-3 py-2 text-xs text-muted-foreground">{libFailed ? '组件与区块加载失败，请检查网络后刷新页面。' : '正在加载组件与区块…'}</p>}
        </div>
        <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-border px-4 py-2 text-xs text-muted-foreground">
          <span>↑↓ 选择预览 · Enter 执行</span>
          <button
            type="button"
            onClick={() => { close(); toggleShortcutsModal(true) }}
            aria-haspopup="dialog"
            className="inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground motion-reduce:transition-none"
          >
            <Keyboard className="size-3.5" aria-hidden="true" />
            <span>快捷键手册</span>
            <kbd className="rounded border border-border px-1 font-mono text-xs">?</kbd>
          </button>
        </footer>
      </section>
    </div>
  )
}

// ---------- 风格档案抽屉（抽屉 Drawer） ----------

export function StyleDrawer({ look, mode, onClose, onExport }: { look: Look; mode: Mode; onClose: () => void; onExport: () => void }) {
  useEsc(onClose)
  const preset = catalog.presets.find(p => p.id === look.base)!
  return (
    <div className="fixed inset-0 z-[84]">
      <div className="lv-scrim absolute inset-0" onClick={onClose} />
      <aside role="dialog" aria-modal="true" aria-label="当前风格档案" className="lv-drawer-in sr-pop absolute inset-y-2 right-2 flex w-[min(420px,calc(100%-16px))] flex-col overflow-y-auto p-5">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="sr-h text-xl">{lookTitle(look)}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{preset.memoryPoint}</p>
          </div>
          <button type="button" aria-label="关闭抽屉" onClick={onClose} className="inline-flex size-9 items-center justify-center rounded-full hover:bg-accent"><X className="size-4" /></button>
        </div>
        <Triad palette={look.dims.palette} mode={mode} className="mt-5 h-16 w-full rounded-[var(--radius)]!" />
        <dl className="mt-5 flex flex-col divide-y divide-border text-sm">
          {AXES.map(a => (
            <div key={a} className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="text-muted-foreground">{AXIS_LABEL[a]} · {AXIS_CN[a]}</dt>
              <dd className="text-right"><span className="font-strong">{option(a, look.dims[a])?.name}</span> <code className="font-mono text-xs text-muted-foreground">{look.dims[a]}</code></dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-4 py-2.5"><dt className="text-muted-foreground">Mode · 深浅色</dt><dd className="font-strong">{mode === 'dark' ? '深色' : '浅色'}</dd></div>
        </dl>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">适用场景：{preset.scenes.join('、')}。{isCustom(look) ? '已在预设基础上自定义四维。' : ''}</p>
        <button type="button" onClick={() => { onClose(); onExport() }} className="lv-btn lv-btn-solid mt-auto"><FileDown className="size-4" />导出这套风格</button>
      </aside>
    </div>
  )
}

// ---------- 底部面板（Bottom Sheet）：快速换预设 ----------

export function QuickSheet({ look, onPick, onClose, onHover }: { look: Look; onPick: (id: string) => void; onClose: () => void; onHover: (t: PreviewTarget | null) => void }) {
  useEsc(onClose)
  return (
    <div className="fixed inset-0 z-[84]">
      <div className="lv-scrim absolute inset-0" onClick={onClose} />
      <section role="dialog" aria-modal="true" aria-label="快速换预设" className="lv-sheet-in sr-pop absolute inset-x-0 bottom-0 mx-auto flex max-h-7/10 w-[min(880px,100%)] flex-col rounded-b-none! p-5"
        style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}>
        <span className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" aria-hidden />
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="sr-h text-lg">快速换预设</h2>
          <button type="button" aria-label="关闭底部面板" onClick={onClose} className="inline-flex size-9 items-center justify-center rounded-full hover:bg-accent"><X className="size-4" /></button>
        </div>
        <div className="grid grid-cols-3 gap-2 overflow-y-auto max-md:grid-cols-2">
          {catalog.presets.map(p => (
            <button key={p.id} type="button" onClick={() => { onPick(p.id); onClose() }} aria-pressed={p.id === look.base}
              onPointerEnter={e => e.pointerType === 'mouse' && onHover({ kind: 'preset', id: p.id })} onPointerLeave={() => onHover(null)}
              className={cn('flex items-center gap-2 rounded-md border px-2 py-2 text-left text-sm', p.id === look.base ? 'border-primary ring-1 ring-primary' : 'border-border hover:bg-accent')}>
              <Triad palette={p.dims.palette} mode={p.defaultMode} className="h-6 w-9 shrink-0" />
              <span className="min-w-0 truncate"><span className="font-strong">{p.id}</span> {p.name}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}

// ---------- 灯箱 ----------

export function Lightbox({ onClose }: { onClose: () => void }) {
  useEsc(onClose)
  return (
    <div className="fixed inset-0 z-[86] flex items-center justify-center p-6" onClick={onClose}>
      <div className="lv-scrim absolute inset-0 bg-overlay/82" />
      <figure role="dialog" aria-modal="true" aria-label="灯箱：插画大图" className="lv-island-pop relative w-[min(880px,100%)]" onClick={e => e.stopPropagation()}>
        <Art className="aspect-[16/10] w-full" />
        <figcaption className="mt-3 flex items-center justify-between gap-3 text-sm text-background">
          <span>生成式插画 · 全部颜色取自当前主题 --chart-* 与 --brand</span>
          <button type="button" onClick={onClose} aria-label="关闭灯箱" className="inline-flex size-9 items-center justify-center rounded-full bg-background/20 text-background hover:bg-background/30"><X className="size-4" /></button>
        </figcaption>
      </figure>
    </div>
  )
}

// ---------- AI 人机审批卡 ----------

export function ApprovalCard({ onApprove, onClose }: { onApprove: () => void; onClose: () => void }) {
  useEsc(onClose)
  return (
    <div className="fixed inset-0 z-[86] flex items-center justify-center p-4">
      <div className="lv-scrim absolute inset-0" onClick={onClose} />
      <section role="alertdialog" aria-modal="true" aria-labelledby="hitl-t" className="lv-island-pop sr-pop relative w-[min(480px,100%)] p-5">
        <div className="flex items-center gap-2">
          <span className="inline-flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground"><Bot className="size-4" /></span>
          <h2 id="hitl-t" className="sr-h text-lg">风格助手请求修改主页</h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed">助手想把整页切换为 <b>DATA-11</b>（深色、等宽数字），并叠加「点阵/网格底纹」。执行前需要你确认：</p>
        <ul className="mt-3 flex flex-col gap-1.5 text-sm">
          <li className="flex items-center gap-2"><ShieldCheck className="size-4 text-success" />只改主题与配方，不改你的导出文件</li>
          <li className="flex items-center gap-2"><Undo2 className="size-4 text-info" />随时可在底部配方条一键重置</li>
        </ul>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="lv-btn lv-btn-ghost">拒绝</button>
          <button type="button" autoFocus onClick={() => { onApprove(); onClose() }} className="lv-btn lv-btn-solid"><Check className="size-4" />批准并应用</button>
        </div>
      </section>
    </div>
  )
}

// ---------- Toast ----------

export interface Toast { id: number; text: ReactNode; action?: { label: string; run: () => void }; tone?: 'ok' | 'info'; ms?: number }

export function Toasts({ list, dismiss }: { list: Toast[]; dismiss: (id: number) => void }) {
  return (
    <>
      <div aria-live="polite" className="pointer-events-none fixed top-20 left-1/2 z-[92] flex w-[min(440px,calc(100%-24px))] -translate-x-1/2 flex-col gap-2">
        {list.map(t => <ToastItem key={t.id} t={t} dismiss={dismiss} />)}
      </div>
      <ShortcutsOverlay />
    </>
  )
}

function ToastItem({ t, dismiss }: { t: Toast; dismiss: (id: number) => void }) {
  const ms = t.ms ?? 5000
  useEffect(() => { const id = setTimeout(() => dismiss(t.id), ms); return () => clearTimeout(id) }, [t.id, ms, dismiss])
  return (
    <div role="status" className="lv-island-pop pointer-events-auto relative flex items-center gap-3 overflow-hidden rounded-full bg-foreground py-2 pr-2 pl-4 text-sm text-background shadow-lg">
      {t.tone === 'ok' ? <Check className="size-4 shrink-0 text-success" /> : <Layers className="size-4 shrink-0" />}
      <span className="min-w-0 flex-1">{t.text}</span>
      {t.action && (
        <button type="button" onClick={() => { t.action!.run(); dismiss(t.id) }} className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-background/15 px-3 font-strong hover:bg-background/25">
          <Undo2 className="size-3.5" />{t.action.label}
        </button>
      )}
      <button type="button" aria-label="关闭提示" onClick={() => dismiss(t.id)} className="inline-flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-background/15"><X className="size-3.5" /></button>
      <span aria-hidden className="absolute bottom-0 left-0 h-0.5 bg-background/50" style={{ width: '100%', animation: `lv-countdown ${ms}ms linear forwards` }} />
    </div>
  )
}

// ---------- 底部配方条 ----------

export function RecipeDock({ look, mode, recipe, active, shadowed, previewing, onRemove, onReset, onExport, mobile }: {
  look: Look; mode: Mode; recipe: readonly string[]; active: readonly string[]; shadowed: ReadonlyMap<string, string>; previewing: boolean
  onRemove: (id: string) => void; onReset: () => void; onExport: () => void; mobile: boolean
}) {
  const [openWarn, setOpenWarn] = useState(false)
  const warnings = lintRecipe(recipe)
  const on = new Set(active)
  return (
    <div role="region" aria-label="当前配方" className="fixed inset-x-0 bottom-3 z-[65] flex justify-center px-3"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="lv-dock lv-island-pop relative flex w-[min(1100px,100%)] items-center gap-2 rounded-full bg-foreground py-1.5 pr-1.5 pl-2 text-background max-md:gap-1.5">
        <Triad palette={look.dims.palette} mode={mode} className="h-7 w-10 shrink-0 rounded-full!" />
        {!mobile && (
          <p className="max-w-56 min-w-0 shrink-0 truncate text-sm font-strong" title={lookTitle(look)}>
            {lookTitle(look)} <span className="font-normal opacity-70">· {mode === 'dark' ? '深色' : '浅色'}</span>
          </p>
        )}
        <span className="h-5 w-px shrink-0 bg-background/25" />
        <div className="shell-scroll flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {recipe.length === 0 && <span className="px-1 text-xs whitespace-nowrap opacity-70">尚未叠加特效 · 点击术语卡锁定</span>}
          {recipe.map(id => {
            const t = TERM_BY_ID.get(id)
            if (!t) return null
            const by = shadowed.get(id)
            return (
              <span key={id} title={by ? `同槽位已被「${TERM_BY_ID.get(by)?.zh}」覆盖` : isPageFx(id) ? '整页联动中' : '交互体验（仅写入配方）'}
                className={cn('inline-flex h-7 shrink-0 items-center gap-1 rounded-full pr-1 pl-2.5 text-xs', on.has(id) ? 'bg-primary text-primary-foreground' : 'bg-background/15', by && 'line-through opacity-60')}>
                {t.showpiece && <Star className="size-3" />}{t.zh}
                <button type="button" aria-label={`取消 ${t.zh}`} onClick={() => onRemove(id)} className="inline-flex size-5 items-center justify-center rounded-full hover:bg-background/25"><X className="size-3" /></button>
              </span>
            )
          })}
        </div>
        {previewing && <span className="shrink-0 rounded-full bg-warning px-2 py-0.5 text-xs text-warning-foreground">预览中</span>}
        {warnings.length > 0 && (
          <button type="button" onClick={() => setOpenWarn(o => !o)} aria-expanded={openWarn} title="风格冲突与防光污染提醒"
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-warning px-2.5 text-xs font-strong text-warning-foreground">
            <TriangleAlert className="size-3.5" />{warnings.length}
          </button>
        )}
        <button
          type="button"
          onClick={() => toggleShortcutsModal(true)}
          aria-label="快捷键指挥手册（?）"
          aria-haspopup="dialog"
          aria-keyshortcuts="?"
          title="快捷键指挥手册（?）"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-background/15 motion-reduce:transition-none"
        >
          <Keyboard className="size-4" aria-hidden="true" />
        </button>
        <button type="button" onClick={onReset} className="inline-flex h-9 shrink-0 items-center rounded-full px-3 text-xs hover:bg-background/15 max-md:px-2">重置</button>
        <button type="button" onClick={onExport} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-background px-3.5 text-xs font-strong text-foreground">
          <FileDown className="size-3.5" />{mobile ? '导出' : '导出 Prompt / DESIGN.md'}
        </button>
        {openWarn && warnings.length > 0 && (
          <div role="status" className="sr-pop absolute right-2 bottom-full mb-2 flex w-[min(420px,calc(100vw-24px))] flex-col gap-2 p-3 text-foreground">
            {warnings.map((w, i) => (
              <p key={i} className="flex gap-2 text-xs leading-5"><TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" />{w.text}</p>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

