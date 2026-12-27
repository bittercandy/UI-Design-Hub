import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { BadgeCheck, Check, Code2, Copy, FileDown, Moon, PanelLeft, Search, SlidersHorizontal, Sun, Terminal, X } from 'lucide-react'
import { filterGallery, galleryItems, type GalleryItem } from '../components-kit'
import { selectionCommand, useSelection } from '../components/ExportDrawer'
import { catalog, type Look, type Mode } from '../lib/catalog'
import { CATEGORY_NAMES, COMPONENT_FILTERS, type AppState } from '../lib/url'
import { Kbd } from './controls'
import { Knobs } from './Knobs'
import { copyText, type Actions } from './state'

interface GalleryProps {
  state: AppState
  actions: Pick<Actions, 'patch' | 'selectPreset' | 'toggleMode' | 'setDim'>
  onOpenMenu: () => void
  onExport: () => void
}

type Copied = { id: string; ok: boolean } | null
type GallerySort = 'default' | 'selected' | 'name'
const byName = new Intl.Collator('zh-CN')

/** 以注册表 compatiblePresets 为准，与 hub.mjs export 的兼容性校验同源。 */
export function fitsPreset(item: Pick<GalleryItem, 'compatiblePresets'>, presetId: string) {
  return item.compatiblePresets.includes(presetId)
}

/** 单项导出命令：组件走 --components，区块走 --blocks；维度微调与深浅色一并带上，粘贴即可运行。 */
export function itemCommand(look: Look, mode: Mode, id: string) {
  return selectionCommand(look, mode, './design', [id])
}

const NON_TEXT_INPUT = /^(?:button|checkbox|color|file|image|radio|range|reset|submit)$/
function isTyping(target: HTMLElement | null) {
  if (!target) return false
  if (target.isContentEditable || /^(?:TEXTAREA|SELECT)$/.test(target.tagName)) return true
  return target.tagName === 'INPUT' && !NON_TEXT_INPUT.test((target as HTMLInputElement).type)
}

/** `/` 聚焦搜索，Esc 重置筛选。其他输入框、组件 Demo 与已打开的浮层保留自己的按键语义。 */
export function galleryShortcut(event: KeyboardEvent, search: HTMLInputElement | null): 'focus' | 'reset' | null {
  if (!search || event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return null
  if (event.key !== '/' && event.key !== 'Escape') return null
  const target = event.target as HTMLElement | null
  if (target !== search && isTyping(target)) return null
  if (search.ownerDocument.querySelector('[aria-modal="true"], dialog[open], [data-variant="drawer"]')) return null
  if (event.key === '/') return target === search ? null : 'focus'
  return target?.closest?.('.gallery-preview') ? null : 'reset'
}

export function CopyCommand({ item, look, mode, copied, onCopy }: {
  item: GalleryItem; look: Look; mode: Mode; copied: Copied; onCopy: (item: GalleryItem) => void
}) {
  const fits = fitsPreset(item, look.base)
  const done = copied?.id === item.id ? copied : null
  const text = !fits ? '预设不兼容' : !done ? '复制命令' : done.ok ? '已复制' : '复制失败'
  const Icon = done?.ok ? Check : Terminal
  return <button type="button" className="gallery-control min-w-26 disabled:cursor-not-allowed" disabled={!fits}
    data-copied={done?.ok || undefined} aria-label={text + '：' + item.name}
    title={fits ? itemCommand(look, mode, item.id) : item.id + ' 与 ' + look.base + ' 不兼容，无法导出'}
    onClick={() => onCopy(item)}>
    <Icon className={done?.ok ? 'size-4 text-success' : 'size-4'} />{text}
  </button>
}

export function EmptyState({ query, category, preset, showpieceOnly, selectedOnly, onReset }: {
  showpieceOnly?: boolean; selectedOnly?: boolean
  query: string; category: AppState['category']; preset: string; onReset: () => void
}) {
  const active = [
    query.trim() && '关键词「' + query.trim() + '」',
    category !== 'all' && '分类「' + CATEGORY_NAMES[category] + '」',
    preset && '仅看 ' + preset + ' 推荐',
    showpieceOnly && '仅看精选 ★',
    selectedOnly && '仅看已选'
  ].filter(Boolean)
  return <div className="col-span-full py-12 text-center">
    <p className="font-strong">未找到匹配的组件或区块</p>
    {active.length > 0 && <p className="mt-2 text-sm break-words text-muted-foreground">当前条件：{active.join('，')}</p>}
    <button className="gallery-control mt-4" type="button" aria-keyshortcuts="Escape" onClick={onReset}>
      重置全部筛选<span aria-hidden className="max-md:hidden"><Kbd>Esc</Kbd></span>
    </button>
  </div>
}

function SelectionBox({ item }: { item: GalleryItem }) {
  const selection = useSelection()
  const picked = selection.ids.includes(item.id)
  return <label className="gallery-control cursor-pointer">
    <input type="checkbox" checked={picked} onChange={() => selection.toggle(item.id)}
      aria-label={item.name + '加入导出清单'} className="size-4 accent-primary" />
    {picked ? '已加入' : '加入清单'}
  </label>
}

function Inspector({ item, command, onClose, onExport }: { item: GalleryItem; command: string; onClose: () => void; onExport: () => void }) {
  const [feedback, setFeedback] = useState('')
  const panel = useRef<HTMLElement>(null)
  const selection = useSelection()
  useEffect(() => {
    panel.current?.focus({ preventScroll: true })
    panel.current?.scrollIntoView({ block: 'nearest' })
  }, [])
  async function copy(text: string, label: string) {
    try {
      if (await copyText(text)) { setFeedback('已复制' + label); return }
    } catch { /* 受限的剪贴板环境允许手动选取 */ }
    setFeedback('复制失败，请选中文本手动复制')
  }
  const a11y = '键盘：' + item.a11y.keyboard + '\n减少动态效果：' + item.a11y.reducedMotion
  const sections = [
    { label: '代码', content: item.codeSnippet },
    ...(command ? [{ label: '导出命令', content: command }] : []),
    { label: '语义 Token', content: item.tokensUsed.join('\n') },
    { label: '无障碍说明', content: a11y }
  ]
  return <aside className="gallery-inspector" ref={panel} id="gallery-inspector" tabIndex={-1}
    aria-label={'代码检查器 · ' + item.name} onKeyDown={e => {
      // 消费本次 Esc：先收起检查器，不连带重置筛选
      if (e.key === 'Escape') { e.preventDefault(); onClose() }
    }}>
    <div className="flex items-start justify-between gap-2">
      <div>
        <h2 className="font-strong">{item.name} {item.tier === 'showpiece' && '★ Showpiece'}</h2>
        <code className="text-xs text-muted-foreground">{item.id}</code>
      </div>
      <button className="gallery-control" type="button" aria-label="关闭检查器" onClick={onClose}><X className="size-4" /></button>
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <SelectionBox item={item} />
      <button type="button" className="gallery-control gallery-primary" onClick={onExport}>导出清单（{selection.ids.length}）</button>
    </div>
    <p role="status" className="mt-1 min-h-5 text-xs text-muted-foreground">{feedback}</p>
    {sections.map(({ label, content }) => <section key={label} className="mb-4">
      <div className="mb-2 flex items-center justify-between gap-2 text-sm">
        <h3 className="font-strong">{label}</h3>
        <button type="button" className="gallery-control" onClick={() => copy(content, label)}>
          <Copy className="size-3.5" />复制{label}
        </button>
      </div>
      {label === '代码' ? <pre tabIndex={0} className="max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs leading-5"><code>{content}</code></pre>
        : label === '导出命令' ? <pre className="rounded-md bg-muted p-3 text-xs leading-5 whitespace-pre-wrap"><code>{content}</code></pre>
        : label === '语义 Token' ? <div className="flex flex-wrap gap-1">{item.tokensUsed.map(token =>
          <code key={token} className="rounded-sm bg-muted px-2 py-1 text-xs break-all">{token}</code>)}</div>
        : <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">{content}</p>}
    </section>)}
  </aside>
}

export default function ComponentsGalleryView({ state, actions, onOpenMenu, onExport }: GalleryProps) {
  const [query, setQuery] = useState('')
  const [tuning, setTuning] = useState(false)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const list = useRef<HTMLElement>(null)
  const selection = useSelection()
  const search = useRef<HTMLInputElement>(null)
  const [fitOnly, setFitOnly] = useState(false)
  const [showpieceOnly, setShowpieceOnly] = useState(false)
  const [selectedOnly, setSelectedOnly] = useState(false)
  const [sort, setSort] = useState<GallerySort>('default')
  const [notice, setNotice] = useState<Copied | 'cleared'>(null)
  const copied = notice === 'cleared' ? null : notice
  const { look, mode } = state
  const selected = new Set(selection.ids)
  const matched = filterGallery(state.category, query).filter(item =>
    (!showpieceOnly || item.tier === 'showpiece') && (!selectedOnly || selected.has(item.id)))
  const fitting = matched.filter(item => fitsPreset(item, look.base))
  const items = fitOnly ? fitting : matched
  // 两个分支都是本轮过滤生成的新数组，稳定排序保留组内注册顺序。
  if (sort === 'selected') items.sort((a, b) => Number(selected.has(b.id)) - Number(selected.has(a.id)))
  if (sort === 'name') items.sort((a, b) => byName.compare(a.name, b.name))
  const current = items.find(item => item.id === state.component)
  const copiedName = galleryItems.find(item => item.id === copied?.id)?.name
  useEffect(() => {
    if (list.current) list.current.scrollTop = 0
  }, [state.category, query, fitOnly, showpieceOnly, selectedOnly, sort])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 2000)
    return () => clearTimeout(timer)
  }, [notice])
  function closeInspector() {
    actions.patch({ component: '' })
    trigger.current?.focus()
  }
  function resetFilters() {
    // 空状态随重置卸载，先把其中的焦点交还搜索框
    if (!items.length && document.activeElement?.closest('.gallery-grid')) search.current?.focus()
    setQuery('')
    setFitOnly(false)
    setShowpieceOnly(false)
    setSelectedOnly(false)
    setSort('default')
    if (state.category !== 'all') actions.patch({ category: 'all', component: '' })
  }
  function clearSelection() {
    selection.clear()
    setNotice('cleared')
  }
  async function copyCommand(item: GalleryItem) {
    let ok = false
    try { ok = await copyText(itemCommand(look, mode, item.id)) } catch { /* 失败时引导到检查器手动选取 */ }
    setNotice({ id: item.id, ok })
  }
  const onShortcut = useEffectEvent((event: KeyboardEvent) => {
    const action = galleryShortcut(event, search.current)
    if (!action || (action === 'reset' && !query && !fitOnly && !showpieceOnly && !selectedOnly && state.category === 'all')) return
    event.preventDefault()
    if (action === 'reset') return resetFilters()
    search.current?.focus()
    search.current?.select()
  })
  useEffect(() => {
    // 只在挂载时注册一次，保证先于后开的浮层收到 Esc，浮层尚在 DOM 中即可识别
    const onKey = (event: KeyboardEvent) => onShortcut(event)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return <div className="gallery-workspace">
    <header className="gallery-tools">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="gallery-control xl:hidden" aria-label="打开目录" onClick={onOpenMenu}><PanelLeft className="size-4" /></button>
        <h1 className="mr-auto text-lg font-strong">组件与区块</h1>
        <select aria-label="切换基准预设" className="gallery-control" value={state.look.base} onChange={e => actions.selectPreset(e.target.value)}>
          {catalog.presets.map(preset => <option key={preset.id} value={preset.id}>{preset.id} · {preset.name}</option>)}
        </select>
        <button type="button" className="gallery-control" onClick={actions.toggleMode} aria-label="切换深浅主题">
          {state.mode === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>
        <button type="button" className="gallery-control" aria-expanded={tuning} onClick={() => setTuning(!tuning)}>
          <SlidersHorizontal className="size-4" />四维换肤
        </button>
        <button type="button" className="gallery-control gallery-primary" onClick={onExport}>
          <FileDown className="size-4" />导出清单（{selection.ids.length}）
        </button>
      </div>
      {tuning && <div className="gallery-knobs">
        <Knobs compact dims={state.look.dims} modes={[state.mode]} preview={state.mode} onChange={actions.setDim} />
      </div>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1" role="group" aria-label="按分类筛选">
          {COMPONENT_FILTERS.map(({ id, label, count }) => <button type="button" key={id} className="gallery-control"
            aria-pressed={state.category === id} onClick={() => actions.patch({ category: id, component: '' })}>
            {label} <span className="sr-num">{count}</span>
          </button>)}
        </div>
        <label className="gallery-control ml-auto min-w-0 max-md:w-full">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input ref={search} type="search" aria-keyshortcuts="/" aria-label="搜索组件与区块" placeholder="名称、ID 或 Token" value={query}
            className="min-w-0 flex-1" onChange={e => { setQuery(e.target.value); if (current) actions.patch({ component: '' }) }} />
          {!query && <span aria-hidden className="max-md:hidden"><Kbd>/</Kbd></span>}
          <span className="sr-num whitespace-nowrap text-muted-foreground" role="status" aria-live="polite">匹配 {items.length} 项</span>
        </label>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" className="gallery-control" aria-pressed={fitOnly} onClick={() => setFitOnly(!fitOnly)}
          title={'只显示注册表标记为兼容 ' + look.base + ' 的条目'}>
          <BadgeCheck className="size-4" />仅看当前预设推荐 <span className="sr-num">{fitting.length}</span>
        </button>
        <button type="button" className="gallery-control" aria-pressed={showpieceOnly} onClick={() => setShowpieceOnly(!showpieceOnly)}>
          仅看精选 ★
        </button>
        <button type="button" className="gallery-control" aria-pressed={selectedOnly} onClick={() => setSelectedOnly(!selectedOnly)}>
          仅看已选 <span className="sr-num rounded-full bg-muted px-2 text-foreground">{selection.ids.length}</span>
        </button>
        <button type="button" className="gallery-control disabled:cursor-not-allowed disabled:opacity-50"
          disabled={!selection.ids.length} onClick={clearSelection}>清空已选</button>
        <select aria-label="排序方式" className="gallery-control ml-auto" value={sort} onChange={e => setSort(e.target.value as GallerySort)}>
          <option value="default">默认顺序</option>
          <option value="selected">已选优先</option>
          <option value="name">按名称</option>
        </select>
      </div>
      <p className="sr-only" aria-live="polite">{notice === 'cleared' ? '已清空导出清单' : !copied ? '' : copied.ok ? '已复制' + copiedName + '的导出命令'
        : '复制' + copiedName + '的导出命令失败，请打开代码检查器手动选取'}</p>
    </header>
    <main className="gallery-stage" ref={list}>
      {current && <Inspector key={current.id} item={current} command={fitsPreset(current, look.base) ? itemCommand(look, mode, current.id) : ''}
        onClose={closeInspector} onExport={onExport} />}
      <div role="region" aria-label="实时交互预览区" className="gallery-grid">
        {items.length === 0 && <EmptyState query={query} category={state.category} preset={fitOnly ? look.base : ''}
          showpieceOnly={showpieceOnly} selectedOnly={selectedOnly} onReset={resetFilters} />}
        {items.map(item => {
          const active = current?.id === item.id
          return <article key={item.id} className="gallery-card" data-item-id={item.id} data-active={active || undefined}
            data-kind={item.kind} aria-label={item.name}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
              <div>
                <h2 className="font-strong">{item.name} {item.tier === 'showpiece' && <span className="text-xs text-primary">★ Showpiece</span>}</h2>
                <p className="mt-1 text-xs text-muted-foreground">{CATEGORY_NAMES[item.category]} · <code>{item.id}</code></p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="gallery-control" aria-expanded={active} aria-controls={active ? 'gallery-inspector' : undefined}
                  aria-label={'查看' + item.name + '代码'} onClick={e => {
                    trigger.current = e.currentTarget
                    actions.patch({ component: active ? '' : item.id })
                  }}><Code2 className="size-4" />代码</button>
                <CopyCommand item={item} look={look} mode={mode} copied={copied} onCopy={copyCommand} />
                <SelectionBox item={item} />
              </div>
            </div>
            <div role="region" aria-label={item.name + '预览'} className="gallery-preview"><item.Demo /></div>
          </article>
        })}
      </div>
    </main>
  </div>
}
