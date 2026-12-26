import { useEffect, useRef, useState } from 'react'
import { Code2, Copy, FileDown, Moon, PanelLeft, Search, SlidersHorizontal, Sun, X } from 'lucide-react'
import { filterGallery, galleryItems, type GalleryItem } from '../components-kit'
import { useSelection } from '../components/ExportDrawer'
import { catalog } from '../lib/catalog'
import { CATEGORY_NAMES, COMPONENT_FILTERS, type AppState } from '../lib/url'
import { Knobs } from './Knobs'
import { copyText, type Actions } from './state'

interface GalleryProps {
  state: AppState
  actions: Pick<Actions, 'patch' | 'selectPreset' | 'toggleMode' | 'setDim'>
  onOpenMenu: () => void
  onExport: () => void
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

function Inspector({ item, onClose, onExport }: { item: GalleryItem; onClose: () => void; onExport: () => void }) {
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
    { label: '语义 Token', content: item.tokensUsed.join('\n') },
    { label: '无障碍说明', content: a11y }
  ]
  return <aside className="gallery-inspector" ref={panel} id="gallery-inspector" tabIndex={-1}
    aria-label={'代码检查器 · ' + item.name} onKeyDown={e => { if (e.key === 'Escape') onClose() }}>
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
  const list = useRef<HTMLDivElement>(null)
  const selection = useSelection()
  const items = filterGallery(state.category, query)
  const current = galleryItems.find(item => item.id === state.component)
  useEffect(() => {
    if (list.current) list.current.scrollTop = 0
  }, [state.category, query])
  function closeInspector() {
    actions.patch({ component: '' })
    trigger.current?.focus()
  }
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
          <input type="search" aria-label="搜索组件与区块" placeholder="名称、ID 或 Token" value={query}
            className="min-w-0 flex-1" onChange={e => { setQuery(e.target.value); if (current) actions.patch({ component: '' }) }} />
          <span className="sr-num text-muted-foreground" role="status">{items.length} 项</span>
        </label>
      </div>
    </header>
    <div className="gallery-stage" ref={list}>
      {current && <Inspector key={current.id} item={current} onClose={closeInspector} onExport={onExport} />}
      <div role="region" aria-label="实时交互预览区" className="gallery-grid">
        {items.length === 0 && <div className="col-span-full py-12 text-center">
          <p className="mb-3">未找到匹配的组件或区块</p>
          <button className="gallery-control" type="button" onClick={() => { setQuery(''); actions.patch({ category: 'all' }) }}>清空筛选条件</button>
        </div>}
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
                <SelectionBox item={item} />
              </div>
            </div>
            <div role="region" aria-label={item.name + '预览'} className="gallery-preview"><item.Demo /></div>
          </article>
        })}
      </div>
    </div>
  </div>
}
