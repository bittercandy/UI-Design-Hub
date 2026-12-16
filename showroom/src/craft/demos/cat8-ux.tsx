import { useEffect, useId, useRef, useState, type KeyboardEvent as RKeyboardEvent, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import type { DemoMap, DemoProps } from '../types'
import { springStep, useInView, useRaf } from '../kit'
import './cat8-ux.css'

// UX 模式 · UX Patterns：14 个真实可交互微型 Demo

/* ───────────────────────── 本文件内部小工具 ───────────────────────── */

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const MONO = { fontFamily: 'var(--typo-mono)' } as const
const HEAD = { fontFamily: 'var(--typo-heading)' } as const

/** 舞台底部的一行玩法提示 */
function Tip({ children }: { children: ReactNode }) {
  return (
    <p className="pointer-events-none absolute inset-x-0 bottom-1.5 z-30 select-none truncate px-2 text-center text-[11px] leading-none text-muted-foreground">
      {children}
    </p>
  )
}

/** 分段开关（位置由调用方包裹决定；右上角留给卡片外壳的提示与重播） */
function Seg<T extends string | number>({ label, value, options, onChange, disabled = false }: {
  label: string
  value: T
  options: readonly { v: T; t: string }[]
  onChange: (v: T) => void
  disabled?: boolean
}) {
  return (
    <div role="group" aria-label={label}
      className="inline-flex items-center gap-0.5 rounded-md border border-border bg-card p-0.5 text-[11px] leading-none shadow-sm">
      <span className="px-1 text-muted-foreground">{label}</span>
      {options.map(o => (
        <button key={String(o.v)} type="button" aria-pressed={value === o.v} disabled={disabled} onClick={() => onChange(o.v)}
          className={`cursor-pointer rounded-sm px-1.5 py-1 disabled:cursor-not-allowed disabled:opacity-50 ${value === o.v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}>
          {o.t}
        </button>
      ))}
    </div>
  )
}

/** 让 rAF / 定时器回调里总能读到最新值 */
function useLatest<T>(v: T) {
  const r = useRef(v)
  useEffect(() => { r.current = v })
  return r
}

/** 用 WAAPI 抖动元素（不重新挂载，保留焦点） */
function shakeEl(el: Element | null) {
  el?.animate(
    [{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }],
    { duration: 360, easing: 'ease-out' })
}

function IconSearch() {
  return <svg aria-hidden viewBox="0 0 16 16" className="size-3.5 shrink-0 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" strokeLinecap="round" /></svg>
}
function IconTrash({ className = 'size-3.5' }: { className?: string }) {
  return <svg aria-hidden viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" /></svg>
}
function IconCheck({ className = 'size-3.5' }: { className?: string }) {
  return <svg aria-hidden viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3.5 8.5 3 3 6-7" /></svg>
}

/* ───────────────────────── 1. 命令面板 ───────────────────────── */

interface PalState { docs: number; grid: boolean; accent: number; star: boolean; big: boolean }
interface Cmd { id: string; label: string; kw: string; keys: string; icon: string; run: (s: PalState) => PalState }

const CMDS: Cmd[] = [
  { id: 'new', label: '新建文档', kw: 'new doc create xinjian', keys: '⌘N', icon: '+', run: s => ({ ...s, docs: Math.min(5, s.docs + 1) }) },
  { id: 'view', label: '切换网格 / 列表视图', kw: 'view grid list toggle shitu', keys: '⌘G', icon: '▦', run: s => ({ ...s, grid: !s.grid }) },
  { id: 'accent', label: '更换强调色', kw: 'color accent theme yanse', keys: '⌘⇧C', icon: '◐', run: s => ({ ...s, accent: (s.accent % 5) + 1 }) },
  { id: 'star', label: '收藏 / 取消收藏', kw: 'star favorite shoucang', keys: '⌘D', icon: '★', run: s => ({ ...s, star: !s.star }) },
  { id: 'zoom', label: '切换大号字体', kw: 'font size zoom zihao', keys: '⌘+', icon: 'A', run: s => ({ ...s, big: !s.big }) },
  { id: 'clear', label: '清空多余文档', kw: 'clear delete reset qingkong', keys: '⌘⌫', icon: '⌫', run: s => ({ ...s, docs: 1 }) }
]

/** 子序列模糊匹配：返回命中的字符下标，未命中返回 null */
function subseq(text: string, q: string): number[] | null {
  const t = text.toLowerCase()
  const idx: number[] = []
  let j = 0
  for (let i = 0; i < t.length && j < q.length; i++) if (t[i] === q[j]) { idx.push(i); j++ }
  return j === q.length ? idx : null
}

function CommandPalette({ reduced }: DemoProps) {
  const root = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const [st, setSt] = useState<PalState>({ docs: 3, grid: false, accent: 1, star: false, big: false })
  const [last, setLast] = useState('')

  const ql = q.trim().toLowerCase()
  const results = CMDS.flatMap(c => {
    if (!ql) return [{ c, hit: [] as number[] }]
    const hit = subseq(c.label, ql)
    if (hit) return [{ c, hit }]
    return subseq(c.kw, ql) ? [{ c, hit: [] as number[] }] : []
  })
  const act = clamp(active, 0, Math.max(0, results.length - 1))

  useEffect(() => { if (open) input.current?.focus({ preventScroll: true }) }, [open])
  // 让选中项保持在列表可视区（不用 scrollIntoView，避免带动外层页面滚动）
  useEffect(() => {
    const ul = list.current
    const li = ul?.children[act] as HTMLElement | undefined
    if (!ul || !li) return
    if (li.offsetTop < ul.scrollTop) ul.scrollTop = li.offsetTop - 4
    else if (li.offsetTop + li.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = li.offsetTop + li.offsetHeight - ul.clientHeight + 4
  }, [act, open])

  const openP = () => { setQ(''); setActive(0); setOpen(true) }
  const close = () => { setOpen(false); root.current?.focus({ preventScroll: true }) }
  const run = (c: Cmd) => { setSt(c.run); setLast(c.label); close() }

  const onKeyDown = (e: RKeyboardEvent<HTMLDivElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      if (open) close(); else openP()
      return
    }
    if (!open) return
    const n = results.length
    if (e.key === 'ArrowDown' && n) { e.preventDefault(); setActive((act + 1) % n) }
    else if (e.key === 'ArrowUp' && n) { e.preventDefault(); setActive((act - 1 + n) % n) }
    else if (e.key === 'Enter') { e.preventDefault(); const r = results[act]; if (r) run(r.c) }
    else if (e.key === 'Escape') { e.preventDefault(); close() }
  }

  const accent = `var(--chart-${st.accent})`
  return (
    <div ref={root} role="group" tabIndex={0} onKeyDown={onKeyDown} aria-label="命令面板演示：聚焦后按 ⌘K 或 Ctrl+K 打开"
      className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
      {/* 背景中的“应用” */}
      <div className="absolute inset-x-3 top-2 bottom-6 flex flex-col gap-1.5 overflow-hidden rounded-lg border border-border bg-card p-2 shadow-sm">
        <div className="flex items-center gap-1.5 pr-20">
          <span className="size-2.5 rounded-sm" style={{ background: accent }} />
          <span className={st.big ? 'text-sm font-semibold' : 'text-xs font-semibold'} style={HEAD}>我的工作区</span>
          {st.star && <span className="text-xs text-warning" aria-label="已收藏">★</span>}
        </div>
        <div className={`min-h-0 flex-1 overflow-hidden ${st.grid ? 'grid auto-rows-min grid-cols-3 gap-1.5' : 'flex flex-col gap-1'}`}>
          {Array.from({ length: st.docs }, (_, i) => (
            <div key={i} className={`flex items-center gap-1.5 rounded-md ${st.grid ? 'h-7 justify-center' : 'h-3.5 shrink-0 px-1'}`}
              style={{ background: `color-mix(in oklch, ${accent} ${st.grid ? 22 : 12}%, transparent)` }}>
              {!st.grid && <span className="size-1.5 rounded-full" style={{ background: accent }} />}
              <span className={`${st.big ? 'text-[11px]' : 'text-[9px]'} leading-none text-foreground`}>文档 {i + 1}</span>
            </div>
          ))}
        </div>
        <div className="mt-auto flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-[11px] text-muted-foreground" aria-live="polite">{last ? `已执行：${last}` : '尚未执行命令'}</span>
          <button type="button" onClick={openP}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] hover:bg-accent">
            <kbd style={MONO}>⌘K</kbd>打开
          </button>
        </div>
      </div>

      {open && (
        <div className="absolute inset-0 z-20 flex items-start justify-center bg-background/60 px-3 pt-8 pb-2 backdrop-blur-[2px]"
          onPointerDown={e => { if (e.target === e.currentTarget) close() }}>
          <div role="dialog" aria-label="命令面板" onMouseDown={e => { if (e.target !== input.current) e.preventDefault() }}
            className={`flex max-h-full w-full max-w-[300px] flex-col overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-lg ${reduced ? '' : 'c8-pop'}`}>
            <div className="flex items-center gap-2 border-b border-border px-2.5 py-1.5">
              <IconSearch />
              <input ref={input} value={q} onChange={e => { setQ(e.target.value); setActive(0) }}
                placeholder="输入命令，如 新建 / grid" role="combobox" aria-expanded aria-controls={listId} aria-autocomplete="list"
                aria-activedescendant={results[act] ? `${listId}-${results[act].c.id}` : undefined}
                className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground" />
              <kbd className="rounded-sm border border-border px-1 text-[10px] text-muted-foreground" style={MONO}>esc</kbd>
            </div>
            <ul ref={list} id={listId} role="listbox" aria-label="命令" className="relative min-h-0 flex-1 overflow-y-auto p-1">
              {results.length === 0 && <li className="px-2 py-3 text-center text-[11px] text-muted-foreground">无匹配命令</li>}
              {results.map((r, i) => (
                <li key={r.c.id} id={`${listId}-${r.c.id}`} role="option" aria-selected={i === act}
                  onPointerMove={() => { if (i !== act) setActive(i) }} onClick={() => run(r.c)}
                  className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-xs ${i === act ? 'bg-accent text-accent-foreground' : ''}`}>
                  <span aria-hidden className="grid size-4 shrink-0 place-items-center rounded-sm bg-muted text-[10px]">{r.c.icon}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {r.c.label.split('').map((ch, k) => r.hit.includes(k)
                      ? <span key={k} className="font-semibold text-primary">{ch}</span>
                      : <span key={k}>{ch}</span>)}
                  </span>
                  <kbd className="text-[10px] text-muted-foreground" style={MONO}>{r.c.keys}</kbd>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <Tip>按 ⌘K / Ctrl+K 打开，↑↓ 选择，回车执行</Tip>
    </div>
  )
}

/* ───────────────────────── 2. 拖放 ───────────────────────── */

type ColId = 'todo' | 'done'
interface DItem { id: string; text: string; tone: number }
interface DragState { id: string; from: ColId; gx: number; gy: number; x: number; y: number; w: number; over: ColId; idx: number }
const COLS: ColId[] = ['todo', 'done']

function DragDrop({ reduced }: DemoProps) {
  const root = useRef<HTMLDivElement>(null)
  const lists = useRef<Record<ColId, HTMLDivElement | null>>({ todo: null, done: null })
  const cards = useRef<Record<string, HTMLButtonElement | null>>({})
  const refocus = useRef<string | null>(null)
  const [cols, setCols] = useState<Record<ColId, DItem[]>>({
    todo: [{ id: 'a', text: '设计稿评审', tone: 1 }, { id: 'b', text: '接口联调', tone: 2 }, { id: 'c', text: '补单元测试', tone: 3 }],
    done: [{ id: 'd', text: '需求澄清', tone: 4 }]
  })
  const [drag, setDrag] = useState<DragState | null>(null)
  const [moves, setMoves] = useState(0)
  // 槽位高度随舞台高度（密度）自适应：列表区可容纳 4 张卡片
  const [slot, setSlot] = useState(30)
  const rowH = Math.round(slot * 0.82)
  useEffect(() => {
    const el = lists.current.todo
    if (!el) return
    const ro = new ResizeObserver(() => setSlot(Math.max(18, Math.floor(el.clientHeight / 3.82))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // 键盘跨列移动后元素会重新挂载，这里把焦点还给它
  useEffect(() => {
    if (refocus.current) { cards.current[refocus.current]?.focus({ preventScroll: true }); refocus.current = null }
  }, [cols])

  const locate = (cx: number, cardTop: number, id: string) => {
    let over: ColId = 'todo'
    let best = Infinity
    for (const c of COLS) {
      const el = lists.current[c]
      if (!el) continue
      const r = el.getBoundingClientRect()
      const d = Math.abs(cx - (r.left + r.width / 2))
      if (d < best) { best = d; over = c }
    }
    const top = lists.current[over]?.getBoundingClientRect().top ?? 0
    const n = cols[over].filter(it => it.id !== id).length
    return { over, idx: clamp(Math.round((cardTop - top) / slot), 0, n) }
  }

  const onDown = (e: RPointerEvent<HTMLButtonElement>, it: DItem, from: ColId) => {
    if (e.button !== 0 || !root.current) return
    const rr = root.current.getBoundingClientRect()
    const cr = e.currentTarget.getBoundingClientRect()
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({
      id: it.id, from, gx: e.clientX - cr.left, gy: e.clientY - cr.top, x: cr.left - rr.left, y: cr.top - rr.top, w: cr.width,
      over: from, idx: cols[from].findIndex(x => x.id === it.id)
    })
  }
  const onMove = (e: RPointerEvent<HTMLButtonElement>) => {
    if (!drag || !root.current) return
    const rr = root.current.getBoundingClientRect()
    const x = clamp(e.clientX - rr.left - drag.gx, 0, rr.width - drag.w)
    const y = clamp(e.clientY - rr.top - drag.gy, 0, rr.height - rowH)
    setDrag({ ...drag, x, y, ...locate(e.clientX, e.clientY - drag.gy, drag.id) })
  }
  const moveTo = (id: string, from: ColId, to: ColId, idx: number) => {
    setCols(prev => {
      const item = prev[from].find(x => x.id === id)
      if (!item) return prev
      const next: Record<ColId, DItem[]> = { todo: prev.todo.filter(x => x.id !== id), done: prev.done.filter(x => x.id !== id) }
      const at = clamp(idx, 0, next[to].length)
      next[to] = [...next[to].slice(0, at), item, ...next[to].slice(at)]
      return next
    })
  }
  const onUp = () => {
    if (!drag) return
    const oldIdx = cols[drag.from].findIndex(x => x.id === drag.id)
    if (drag.over !== drag.from || drag.idx !== oldIdx) { moveTo(drag.id, drag.from, drag.over, drag.idx); setMoves(m => m + 1) }
    setDrag(null)
  }
  // 键盘替代：↑↓ 同列排序，←→ 跨列移动
  const onKey = (e: RKeyboardEvent<HTMLButtonElement>, it: DItem, from: ColId) => {
    const i = cols[from].findIndex(x => x.id === it.id)
    let to = from
    let idx = i
    if (e.key === 'ArrowUp') idx = i - 1
    else if (e.key === 'ArrowDown') idx = i + 1
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') to = e.key === 'ArrowLeft' ? 'todo' : 'done'
    else return
    e.preventDefault()
    if (to === from && (idx < 0 || idx >= cols[from].length)) return
    if (to === from && idx === i) return
    refocus.current = it.id
    moveTo(it.id, from, to, idx)
    setMoves(m => m + 1)
  }

  const dragItem = drag ? cols[drag.from].find(x => x.id === drag.id) : undefined
  const ease = reduced ? 'none' : 'transform 180ms cubic-bezier(0.2, 0.8, 0.2, 1)'
  return (
    <div ref={root} className="absolute inset-0 flex select-none flex-col gap-1 px-2 pt-2 pb-6">
      <p className="h-5 shrink-0 px-1 text-[11px] leading-5 text-muted-foreground">看板 · 已移动 <span className="sr-num text-foreground">{moves}</span> 次</p>
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-2">
        {COLS.map(c => {
          const others = cols[c].filter(it => it.id !== drag?.id)
          const isOver = drag?.over === c
          return (
            <div key={c} className={`flex min-h-0 min-w-0 flex-col rounded-lg border p-1.5 transition-colors ${isOver ? 'border-ring bg-accent/50' : 'border-border bg-muted/50'}`}>
              <div className="mb-1 flex shrink-0 items-center justify-between px-0.5 text-[11px] leading-4">
                <span className="font-semibold" style={HEAD}>{c === 'todo' ? '待办' : '已完成'}</span>
                <span className="sr-num text-muted-foreground">{others.length + (isOver ? 1 : 0)}</span>
              </div>
              <div ref={el => { lists.current[c] = el }} className="relative min-h-0 flex-1">
                {isOver && drag && (
                  <div aria-hidden className="absolute inset-x-0 rounded-md border border-dashed border-ring bg-background/60"
                    style={{ top: 0, height: rowH, transform: `translateY(${drag.idx * slot}px)`, transition: ease }} />
                )}
                {cols[c].map((it, ci) => {
                  const dragging = drag?.id === it.id
                  const oi = others.indexOf(it)
                  const pos = dragging ? ci : oi + (drag && isOver && oi >= drag.idx ? 1 : 0)
                  return (
                    <button key={it.id} ref={el => { cards.current[it.id] = el }} type="button"
                      aria-label={`${it.text}（${c === 'todo' ? '待办' : '已完成'}），拖动或用方向键移动`}
                      onPointerDown={e => onDown(e, it, c)} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
                      onKeyDown={e => onKey(e, it, c)}
                      className="absolute inset-x-0 top-0 flex cursor-grab items-center gap-1.5 rounded-md border border-border bg-card px-2 text-left text-[11px] shadow-sm active:cursor-grabbing"
                      style={{ height: rowH, transform: `translateY(${pos * slot}px)`, opacity: dragging ? 0 : 1, touchAction: 'none', transition: ease }}>
                      <span className="size-2 shrink-0 rounded-full" style={{ background: `var(--chart-${it.tone})` }} />
                      <span className="truncate">{it.text}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
      {drag && dragItem && (
        <div aria-hidden className="pointer-events-none absolute z-20 flex items-center gap-1.5 rounded-md border border-ring bg-card px-2 text-[11px] shadow-lg"
          style={{ left: drag.x, top: drag.y, width: drag.w, height: rowH, transform: reduced ? undefined : 'rotate(-2deg) scale(1.04)' }}>
          <span className="size-2 shrink-0 rounded-full" style={{ background: `var(--chart-${dragItem.tone})` }} />
          <span className="truncate">{dragItem.text}</span>
        </div>
      )}
      <Tip>拖动卡片排序或跨列移动（也可聚焦后用方向键）</Tip>
    </div>
  )
}

/* ───────────────────────── 3. 自动补全 ───────────────────────── */

const WORDS = ['accordion', 'alert', 'avatar', 'badge', 'breadcrumb', 'button', 'calendar', 'card', 'carousel', 'checkbox', 'combobox',
  'command', 'dialog', 'drawer', 'dropdown', 'input', 'menubar', 'pagination', 'popover', 'progress', 'radio', 'select', 'separator',
  'sheet', 'skeleton', 'slider', 'switch', 'table', 'tabs', 'textarea', 'toast', 'toggle', 'tooltip']

function Autocomplete({ reduced }: DemoProps) {
  const listId = useId()
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<string[]>([])

  const ql = q.trim().toLowerCase()
  const matches = ql
    ? [...WORDS.filter(w => w.startsWith(ql)), ...WORDS.filter(w => !w.startsWith(ql) && w.includes(ql))].slice(0, 4)
    : []
  const act = clamp(active, 0, Math.max(0, matches.length - 1))
  const top = matches[act]
  // 行内幽灵补全：只有前缀命中时才显示剩余部分
  const ghost = open && top && q.length > 0 && top.startsWith(q.toLowerCase()) ? top.slice(q.length) : ''

  const commit = (w: string) => { setPicked(p => [w, ...p.filter(x => x !== w)].slice(0, 3)); setQ(''); setOpen(false); setActive(0) }
  const onKeyDown = (e: RKeyboardEvent<HTMLInputElement>) => {
    const n = matches.length
    if (e.key === 'ArrowDown' && n) { e.preventDefault(); setOpen(true); setActive((act + 1) % n) }
    else if (e.key === 'ArrowUp' && n) { e.preventDefault(); setOpen(true); setActive((act - 1 + n) % n) }
    else if ((e.key === 'Tab' || (e.key === 'ArrowRight' && e.currentTarget.selectionStart === q.length)) && ghost && top) { e.preventDefault(); setQ(top) }
    else if (e.key === 'Enter' && open && top) { e.preventDefault(); commit(top) }
    else if (e.key === 'Escape' && open) { e.preventDefault(); setOpen(false) }
  }

  const showList = open && matches.length > 0
  return (
    <div className="absolute inset-0">
      <p className="absolute left-3 top-2.5 text-[11px] text-muted-foreground">组件搜索 · 共 {WORDS.length} 项</p>
      <div className="absolute inset-x-3 top-8 bottom-1 z-10 flex flex-col">
        <div className="flex h-8 shrink-0 items-center rounded-md border border-input bg-background px-2 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30">
          <IconSearch />
          <div className="relative ml-1.5 min-w-0 flex-1 text-xs">
            <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre">
              <span className="invisible">{q}</span><span className="text-muted-foreground opacity-70">{ghost}</span>
            </div>
            <input value={q} onChange={e => { setQ(e.target.value); setOpen(true); setActive(0) }} onKeyDown={onKeyDown}
              onBlur={() => setOpen(false)} onFocus={() => setOpen(true)}
              placeholder="输入组件名，如 to / ca" role="combobox" aria-expanded={showList} aria-controls={listId} aria-autocomplete="both"
              aria-activedescendant={showList && top ? `${listId}-${top}` : undefined}
              className="relative w-full bg-transparent outline-none placeholder:text-muted-foreground" />
          </div>
          {ghost && <kbd className="ml-1 rounded-sm border border-border px-1 text-[10px] text-muted-foreground" style={MONO}>Tab</kbd>}
        </div>
        {showList && (
          <ul id={listId} role="listbox" aria-label="建议"
            className={`mt-1 min-h-0 overflow-y-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md ${reduced ? '' : 'c8-pop'}`}>
            {matches.map((w, i) => {
              const at = w.indexOf(ql)
              return (
                <li key={w} id={`${listId}-${w}`} role="option" aria-selected={i === act}
                  onPointerDown={e => { e.preventDefault(); commit(w) }} onPointerMove={() => { if (i !== act) setActive(i) }}
                  className={`flex cursor-pointer items-center justify-between rounded-sm px-2 py-1 text-xs ${i === act ? 'bg-accent text-accent-foreground' : ''}`} style={MONO}>
                  <span>{w.slice(0, at)}<span className="font-semibold text-primary">{w.slice(at, at + ql.length)}</span>{w.slice(at + ql.length)}</span>
                  {i === act && <span className="text-[10px] text-muted-foreground">↵</span>}
                </li>
              )
            })}
          </ul>
        )}
        {open && ql && matches.length === 0 && <p className="mt-1 rounded-md bg-popover px-1 text-[11px] text-muted-foreground">没有匹配的组件</p>}
      </div>
      <div className="absolute inset-x-3 bottom-6 flex items-center gap-1 overflow-hidden text-[11px]">
        <span className="shrink-0 text-muted-foreground">已选：</span>
        {picked.length === 0 && <span className="text-muted-foreground">—</span>}
        {picked.map(w => <span key={w} className="truncate rounded-sm bg-primary/12 px-1.5 py-0.5 text-primary" style={MONO}>{w}</span>)}
      </div>
      <Tip>输入字母，↑↓ 选择，Tab 补全，回车确认</Tip>
    </div>
  )
}

/* ───────────────────────── 4. 防抖 ───────────────────────── */

const DEB_WIN = 24

function Debounce({ reduced }: DemoProps) {
  const [delay, setDelay] = useState(300)
  const [text, setText] = useState('')
  const [raw, setRaw] = useState(0)
  const [fires, setFires] = useState<number[]>([])
  const [query, setQuery] = useState('')
  const [pending, setPending] = useState(0)
  const [waiting, setWaiting] = useState(false)
  const timer = useRef(0)
  const rawRef = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])

  const onChange = (v: string) => {
    setText(v)
    rawRef.current += 1
    setRaw(rawRef.current)
    setPending(p => p + 1)
    setWaiting(true)
    clearTimeout(timer.current)
    // 停止输入 delay 毫秒后才真正触发一次“请求”
    timer.current = window.setTimeout(() => {
      setFires(f => [...f, rawRef.current].slice(-40))
      setQuery(v)
      setWaiting(false)
    }, delay)
  }

  const start = Math.max(0, raw - DEB_WIN)
  const slots = Array.from({ length: raw - start }, (_, k) => start + k + 1)
  const visibleFires = fires.filter(f => f > start)
  const saved = raw ? Math.round((1 - fires.length / raw) * 100) : 0
  const left = (i: number) => `${((i - start - 1) / DEB_WIN) * 100}%`
  return (
    <div className="absolute inset-0">
      <p className="absolute left-3 top-2.5 text-[11px] text-muted-foreground">搜索框 · 防抖</p>
      <div className="absolute inset-x-3 top-8 bottom-6 flex flex-col justify-between gap-0.5">
        <div className="relative shrink-0">
          <input value={text} onChange={e => onChange(e.target.value)} placeholder="快速连续输入试试…" aria-label="搜索（防抖）"
            className="h-7 w-full rounded-md border border-input bg-background px-2 text-xs outline-none focus:border-ring focus:ring-2 focus:ring-ring/30" />
          <div className="absolute inset-x-1 bottom-0.5 h-0.5 overflow-hidden rounded-full">
            {waiting && <div key={pending} className={`h-full w-full bg-primary ${reduced ? 'opacity-50' : 'c8-deb-bar'}`} style={{ animationDuration: `${delay}ms` }} />}
          </div>
        </div>
        <p className="truncate text-[11px] leading-4 text-muted-foreground" aria-live="polite">
          {waiting ? `等待 ${delay}ms 静默…` : query ? <>已请求：<span className="text-foreground" style={MONO}>q={query}</span></> : '尚未发出请求'}
        </p>
        {[{ name: '原始', marks: slots, cls: 'bg-muted-foreground/50' }, { name: '防抖后', marks: visibleFires, cls: 'bg-primary' }].map(row => (
          <div key={row.name} className="flex items-center gap-2">
            <span className="w-10 shrink-0 whitespace-nowrap text-[10px] leading-3 text-muted-foreground">{row.name}</span>
            <div className="relative h-2.5 flex-1 rounded-sm bg-muted">
              {row.marks.map(i => (
                <span key={i} className={`absolute top-0.5 bottom-0.5 rounded-[2px] ${row.cls}`} style={{ left: left(i), width: `calc(${100 / DEB_WIN}% - 2px)` }} />
              ))}
            </div>
          </div>
        ))}
        <p className="truncate text-[11px] leading-4">
          原始输入 <b className="sr-num">{raw}</b> 次 → 触发 <b className="sr-num text-primary">{fires.length}</b> 次
          {raw > 0 && <span className="text-muted-foreground"> · 省掉 {saved}%</span>}
        </p>
        <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
          延迟
          <input type="range" min={100} max={1000} step={50} value={delay} onChange={e => setDelay(Number(e.target.value))}
            aria-label="防抖延迟毫秒" className="min-w-0 flex-1 accent-primary" />
          <span className="sr-num w-12 text-right text-foreground">{delay}ms</span>
        </label>
      </div>
      <Tip>连续打字，对比原始输入与防抖触发次数</Tip>
    </div>
  )
}

/* ───────────────────────── 5. 内联编辑 ───────────────────────── */

interface Field { k: string; label: string; v: string }

function InlineEdit({ reduced }: DemoProps) {
  const [fields, setFields] = useState<Field[]>([
    { k: 'name', label: '项目', v: 'Aurora 设计系统' },
    { k: 'owner', label: '负责人', v: '林晓' },
    { k: 'tag', label: '状态', v: 'v2.4 · 进行中' }
  ])
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [err, setErr] = useState(0)
  const [saved, setSaved] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const btns = useRef<Record<string, HTMLButtonElement | null>>({})
  const back = useRef<string | null>(null)
  const wrap = useRef<HTMLDivElement>(null)
  // 已通过 Enter/Esc 结束编辑：输入框卸载时浏览器可能补发 blur，忽略它以免覆盖焦点回归
  const ending = useRef(false)

  useEffect(() => {
    if (editing) { inputRef.current?.focus({ preventScroll: true }); inputRef.current?.select() }
    else if (back.current) { btns.current[back.current]?.focus({ preventScroll: true }); back.current = null }
  }, [editing])
  useEffect(() => { if (err && !reduced) shakeEl(wrap.current) }, [err, reduced])
  useEffect(() => {
    if (!saved) return
    const t = window.setTimeout(() => setSaved(null), 1600)
    return () => clearTimeout(t)
  }, [saved])

  const start = (f: Field) => { ending.current = false; setEditing(f.k); setDraft(f.v); setErr(0) }
  const commit = (refocus: boolean) => {
    if (!editing) return
    const v = draft.trim()
    if (!v) { setErr(e => e + 1); return }
    setFields(fs => fs.map(f => (f.k === editing ? { ...f, v } : f)))
    setSaved(editing)
    back.current = refocus ? editing : null
    ending.current = true
    setEditing(null)
  }
  const cancel = () => { back.current = editing; ending.current = true; setEditing(null) }

  const invalid = err > 0 && !draft.trim()
  return (
    <div className="absolute inset-0">
      <p className="absolute left-3 top-2.5 text-[11px] text-muted-foreground">项目信息</p>
      <div className="absolute inset-x-3 top-8 flex flex-col gap-0.5 rounded-lg border border-border bg-card p-1.5 shadow-sm">
        {fields.map(f => (
          <div key={f.k} className="flex h-9 items-center gap-2">
            <span className="w-12 shrink-0 whitespace-nowrap pl-1 text-[11px] text-muted-foreground">{f.label}</span>
            {editing === f.k ? (
              <div ref={wrap} className="relative min-w-0 flex-1">
                <input ref={inputRef} value={draft} aria-label={`编辑${f.label}`} aria-invalid={invalid}
                  onChange={e => setDraft(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') { e.preventDefault(); commit(true) }
                    else if (e.key === 'Escape') { e.preventDefault(); cancel() }
                  }}
                  onBlur={() => {
                    if (ending.current) return
                    if (draft.trim()) commit(false); else { back.current = null; ending.current = true; setEditing(null) }
                  }}
                  className={`h-7 w-full rounded-md border bg-background px-2 text-xs outline-none ring-2 ${invalid ? 'border-destructive ring-destructive/25' : 'border-ring ring-ring/25'}`} />
                <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
                  {invalid ? <span className="text-destructive">不能为空</span> : '↵ 保存 · Esc'}
                </span>
              </div>
            ) : (
              <button ref={el => { btns.current[f.k] = el }} type="button" onClick={() => start(f)} aria-label={`${f.label}：${f.v}，点击编辑`}
                className="group flex h-7 min-w-0 flex-1 items-center justify-between gap-2 rounded-md px-2 text-left text-xs hover:bg-muted">
                <span className="truncate">{f.v}</span>
                {saved === f.k
                  ? <span className="flex shrink-0 items-center gap-0.5 text-[10px] text-success"><IconCheck className="size-3" />已保存</span>
                  : <span aria-hidden className="shrink-0 text-[11px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">✎</span>}
              </button>
            )}
          </div>
        ))}
      </div>
      <Tip>点击文字直接编辑，Enter 保存，Esc 取消</Tip>
    </div>
  )
}

/* ───────────────────────── 6. 渐进式披露 ───────────────────────── */

function ProgressiveDisclosure({ reduced }: DemoProps) {
  const pid = useId()
  const [open, setOpen] = useState(false)
  const [fmt, setFmt] = useState<'PNG' | 'SVG' | 'PDF'>('PNG')
  const [scale, setScale] = useState(2)
  const [quality, setQuality] = useState(90)
  const [meta, setMeta] = useState(true)
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!done) return
    const t = window.setTimeout(() => setDone(false), 1400)
    return () => clearTimeout(t)
  }, [done])

  const custom = scale !== 2 || quality !== 90 || !meta
  return (
    <div className="absolute inset-0">
      <p className="absolute left-3 top-2.5 text-[11px] text-muted-foreground">导出图片</p>
      <div className="absolute inset-x-3 top-8 flex flex-col gap-1.5 rounded-lg border border-border bg-card p-2 shadow-sm">
        <div className="flex items-center gap-2">
          <Seg label="格式" value={fmt} options={[{ v: 'PNG', t: 'PNG' }, { v: 'SVG', t: 'SVG' }, { v: 'PDF', t: 'PDF' }] as const} onChange={setFmt} />
          <button type="button" onClick={() => setDone(true)} aria-live="polite"
            className="ml-auto inline-flex h-7 shrink-0 items-center gap-1 rounded-md bg-primary px-2.5 text-[11px] text-primary-foreground hover:opacity-90">
            {done ? <><IconCheck className="size-3" />已导出</> : '导出'}
          </button>
        </div>
        <button type="button" aria-expanded={open} aria-controls={pid} onClick={() => setOpen(o => !o)}
          className="flex h-6 items-center gap-1.5 rounded-md px-1 text-left text-[11px] hover:bg-muted">
          <svg aria-hidden viewBox="0 0 16 16" className={`size-3 ${reduced ? '' : 'transition-transform duration-200'} ${open ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 4 4 4-4 4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          高级选项
          {!open && <span className="shrink-0 rounded-sm bg-muted px-1 text-[10px] text-muted-foreground">已收起 3 项</span>}
          {custom && <span className="flex shrink-0 items-center gap-1 text-[10px] text-brand"><span className="size-1.5 rounded-full bg-brand" />已自定义</span>}
          <span className="ml-auto truncate text-[10px] text-muted-foreground" style={MONO}>{fmt.toLowerCase()} · {scale}x · {quality}%</span>
        </button>
        <div id={pid} inert={!open} className={`grid ${reduced ? '' : 'transition-[grid-template-rows] duration-300 ease-out'}`}
          style={{ gridTemplateRows: open ? '1fr' : '0fr' }}>
          <div className="min-h-0 overflow-hidden">
            <div className="flex flex-col gap-1 border-t border-border px-1 pt-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <Seg label="倍率" value={scale} options={[{ v: 1, t: '1x' }, { v: 2, t: '2x' }, { v: 3, t: '3x' }] as const} onChange={setScale} />
                <label className="flex items-center gap-1.5">
                  <span className="text-muted-foreground">元数据</span>
                  <input type="checkbox" checked={meta} onChange={e => setMeta(e.target.checked)} className="size-3.5 accent-primary" />
                </label>
              </div>
              <label className="flex h-5 items-center gap-2 text-[11px]">
                <span className="shrink-0 text-muted-foreground">质量</span>
                <input type="range" min={40} max={100} step={5} value={quality} onChange={e => setQuality(Number(e.target.value))} className="min-w-0 flex-1 accent-primary" />
                <span className="sr-num w-8 text-right">{quality}%</span>
              </label>
            </div>
          </div>
        </div>
      </div>
      <Tip>常用项直接给，点「高级选项」再展开细节</Tip>
    </div>
  )
}

/* ───────────────────────── 7. 撤销模式 ───────────────────────── */

interface Mail { id: number; from: string; subj: string; tone: number }
const MAILS: Mail[] = [
  { id: 1, from: '林晓', subj: '设计评审改到周四', tone: 1 },
  { id: 2, from: 'GitHub', subj: 'PR #128 已合并', tone: 2 },
  { id: 3, from: '王乐', subj: '新版图标导出好了', tone: 3 },
  { id: 4, from: '日历', subj: '明天 10:00 站会', tone: 4 }
]
const UNDO_MS = 5000

function UndoPattern({ reduced }: DemoProps) {
  const root = useRef<HTMLDivElement>(null)
  const [items, setItems] = useState<Mail[]>(MAILS)
  const [toast, setToast] = useState<{ item: Mail; idx: number; left: number; key: number } | null>(null)
  const [paused, setPaused] = useState(false)
  const [gone, setGone] = useState(0)
  const [flash, setFlash] = useState<number | null>(null)

  const toastKey = toast?.key ?? 0
  // 仅在 toast 存在且未暂停时倒计时（悬停 toast 会暂停）
  useEffect(() => {
    if (!toastKey || paused) return
    const id = window.setInterval(() => setToast(t => (t ? { ...t, left: t.left - 100 } : t)), 100)
    return () => clearInterval(id)
  }, [toastKey, paused])
  useEffect(() => {
    if (toast && toast.left <= 0) { setToast(null); setGone(g => g + 1) }
  }, [toast])

  const remove = (m: Mail) => {
    const idx = items.findIndex(x => x.id === m.id)
    if (toast) setGone(g => g + 1) // 新的删除会提交上一条
    setItems(items.filter(x => x.id !== m.id))
    setToast({ item: m, idx, left: UNDO_MS, key: (toast?.key ?? 0) + 1 })
    setPaused(false)
    root.current?.focus({ preventScroll: true })
  }
  const undo = () => {
    if (!toast) return
    const t = toast
    setItems(list => { const n = [...list]; n.splice(Math.min(t.idx, n.length), 0, t.item); return n })
    setFlash(t.item.id)
    setToast(null)
    setPaused(false)
  }

  const secs = toast ? Math.ceil(toast.left / 1000) : 0
  const C = 2 * Math.PI * 7
  return (
    <div ref={root} role="group" tabIndex={-1} aria-label="收件箱，⌘Z 或 Ctrl+Z 撤销删除" className="absolute inset-0 outline-none"
      onKeyDown={e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && toast) { e.preventDefault(); undo() } }}>
      <p className="absolute left-3 top-2.5 text-[11px] text-muted-foreground">收件箱 · 已永久删除 <span className="sr-num text-foreground">{gone}</span></p>
      <ul className="absolute inset-x-3 top-8 flex flex-col gap-0.5">
        {items.map(m => (
          <li key={m.id} className={`flex h-7 items-center gap-2 rounded-md px-1.5 text-[11px] hover:bg-muted ${flash === m.id && !reduced ? 'c8-flash' : ''}`}>
            <span className="size-2 shrink-0 rounded-full" style={{ background: `var(--chart-${m.tone})` }} />
            <span className="w-14 shrink-0 truncate font-semibold">{m.from}</span>
            <span className="min-w-0 flex-1 truncate text-muted-foreground">{m.subj}</span>
            <button type="button" aria-label={`删除：${m.subj}`} onClick={() => remove(m)}
              className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-destructive/12 hover:text-destructive">
              <IconTrash />
            </button>
          </li>
        ))}
        {items.length === 0 && !toast && (
          <li className="flex h-20 flex-col items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            收件箱已清空
            <button type="button" onClick={() => setItems(MAILS)} className="rounded-md border border-border px-2 py-0.5 text-foreground hover:bg-accent">恢复示例</button>
          </li>
        )}
      </ul>
      {toast && (
        <div key={toast.key} role="status" onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}
          className={`absolute inset-x-3 bottom-6 z-20 flex items-center gap-2 overflow-hidden rounded-lg bg-foreground px-2.5 py-1.5 text-[11px] text-background shadow-lg ${reduced ? '' : 'c8-pop'}`}>
          <svg aria-hidden viewBox="0 0 18 18" className="size-[18px] shrink-0 -rotate-90">
            <circle cx="9" cy="9" r="7" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
            <circle cx="9" cy="9" r="7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
              strokeDasharray={C} strokeDashoffset={C * (1 - toast.left / UNDO_MS)} />
          </svg>
          <span className="sr-num w-3 shrink-0 text-center">{secs}</span>
          <span className="min-w-0 flex-1 truncate">{paused ? '已暂停 · ' : ''}已删除「{toast.item.subj}」</span>
          <button type="button" onClick={undo} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
            className="shrink-0 rounded-md px-2 py-0.5 font-semibold text-background underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring">
            撤销
          </button>
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-primary"
            style={{ transform: `scaleX(${toast.left / UNDO_MS})`, transition: reduced ? 'none' : 'transform 100ms linear' }} />
        </div>
      )}
      <Tip>点垃圾桶删除，5 秒内可撤销（⌘Z / 悬停暂停）</Tip>
    </div>
  )
}

/* ───────────────────────── 8. 长按 ───────────────────────── */

function LongPress({ reduced }: DemoProps) {
  const [dur, setDur] = useState(700)
  const [phase, setPhase] = useState<'idle' | 'press' | 'back' | 'done'>('idle')
  const [p, setP] = useState(0)
  const [count, setCount] = useState(0)
  const [note, setNote] = useState('按住按钮直到圆环走满')
  const pRef = useRef(0)

  // 仅在按住或回退过程中运行 rAF
  useRaf(dt => {
    if (phase === 'press') {
      if (pRef.current >= 1) return
      const n = Math.min(1, pRef.current + dt / dur)
      pRef.current = n
      setP(n)
      if (n >= 1) { setPhase('done'); setCount(c => c + 1); setNote('已确认删除') }
    } else if (phase === 'back') {
      const n = Math.max(0, pRef.current - dt / 220)
      pRef.current = n
      setP(n)
      if (n <= 0) setPhase('idle')
    }
  }, phase === 'press' || phase === 'back')

  useEffect(() => {
    if (phase !== 'done') return
    const t = window.setTimeout(() => { pRef.current = 0; setP(0); setPhase('idle'); setNote('再试一次，或提前松手看看') }, 1300)
    return () => clearTimeout(t)
  }, [phase])

  const start = () => { if (phase === 'done') return; setPhase('press'); setNote('继续按住…') }
  const release = () => {
    if (phase !== 'press' || pRef.current >= 1) return
    setNote(`松手太早：${Math.round(pRef.current * dur)} / ${dur}ms`)
    if (reduced) { pRef.current = 0; setP(0); setPhase('idle') } else setPhase('back')
  }

  const R = 38
  const C = 2 * Math.PI * R
  const isDone = phase === 'done'
  return (
    <div className="absolute inset-0">
      <p className="absolute left-3 top-2.5 text-[11px] text-muted-foreground">已删除 <span className="sr-num text-foreground">{count}</span> 项</p>
      <div className="absolute inset-x-3 top-6 bottom-12 flex flex-col items-center justify-center gap-1">
        <div className="relative grid size-22 shrink-0 place-items-center">
          <svg aria-hidden viewBox="0 0 88 88" className="absolute inset-0 size-full -rotate-90">
            <circle cx="44" cy="44" r={R} fill="none" stroke="var(--muted)" strokeWidth="5" />
            <circle cx="44" cy="44" r={R} fill="none" stroke={isDone ? 'var(--success)' : 'var(--destructive)'} strokeWidth="5" strokeLinecap="round"
              strokeDasharray={C} strokeDashoffset={C * (1 - p)} />
          </svg>
          {isDone && !reduced && <span aria-hidden className="c8-ring-done absolute inset-1 rounded-full border-2 border-success" />}
          <button type="button" aria-label={`长按 ${dur} 毫秒删除`}
            onPointerDown={e => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); start() }}
            onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
            onContextMenu={e => e.preventDefault()}
            onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) start() } }}
            onKeyUp={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); release() } }}
            className={`grid size-[75%] place-items-center rounded-full shadow-md select-none ${isDone ? 'bg-success text-success-foreground' : 'bg-card text-destructive'}`}
            style={{ touchAction: 'none', WebkitTouchCallout: 'none', transform: reduced ? undefined : `scale(${1 - 0.08 * p})` }}>
            {isDone ? <IconCheck className="size-6" /> : <IconTrash className="size-6" />}
          </button>
        </div>
        <p className="h-4 shrink-0 text-[11px] leading-4" aria-live="polite">{note}</p>
      </div>
      <label className="absolute inset-x-3 bottom-6 flex items-center gap-2 text-[11px] text-muted-foreground">
        时长
        <input type="range" min={300} max={1500} step={100} value={dur} onChange={e => setDur(Number(e.target.value))} aria-label="长按时长毫秒" className="min-w-0 flex-1 accent-primary" />
        <span className="sr-num w-14 text-right text-foreground">{dur}ms</span>
      </label>
      <Tip>按住按钮（或聚焦后按住空格），提前松手会回退</Tip>
    </div>
  )
}

/* ───────────────────────── 9. 滑动操作 ───────────────────────── */

interface SMsg { id: number; from: string; text: string; tone: number; time: string }
const SMSGS: SMsg[] = [
  { id: 1, from: '林晓', text: '晚上一起过一下动效稿？', tone: 1, time: '09:41' },
  { id: 2, from: '设计周报', text: '本周 12 个组件更新', tone: 3, time: '08:20' },
  { id: 3, from: '王乐', text: '图标已经替换完了', tone: 5, time: '昨天' }
]
const ACT_W = 112

function SwipeRow({ m, open, onOpen, onClose, onAct, reduced }: {
  m: SMsg; open: boolean; onOpen: () => void; onClose: () => void; onAct: (kind: 'archive' | 'delete') => void; reduced: boolean
}) {
  const ref = useRef<HTMLLIElement>(null)
  const [dx, setDx] = useState<number | null>(null)
  const [w, setW] = useState(300)
  const [leaving, setLeaving] = useState(false)
  const st = useRef({ x0: 0, base: 0, moved: false })
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])

  const base = open ? -ACT_W : 0
  const x = leaving ? -w - 8 : dx ?? base
  const full = dx !== null && dx < -w * 0.6

  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || leaving) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setW(ref.current?.offsetWidth ?? 300)
    st.current = { x0: e.clientX, base, moved: false }
    setDx(base)
  }
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (dx === null) return
    const d = e.clientX - st.current.x0
    if (Math.abs(d) > 4) st.current.moved = true
    let t = st.current.base + d
    if (t > 0) t *= 0.25 // 向右越界：强阻尼
    setDx(t)
  }
  const onUp = () => {
    if (dx === null) return
    const t = dx
    setDx(null)
    if (!st.current.moved) { if (open) onClose(); return }
    if (t < -w * 0.6) {
      // 全程滑动：直接删除
      setLeaving(true)
      timer.current = window.setTimeout(() => onAct('delete'), reduced ? 0 : 200)
    } else if (t < -ACT_W / 2) onOpen()
    else onClose()
  }

  return (
    <li ref={ref} className="relative h-11 overflow-hidden rounded-lg border border-border bg-muted">
      <div className="absolute inset-y-0 right-0 flex" style={{ width: Math.max(ACT_W, -x) }}>
        {!full && (
          <button type="button" tabIndex={open ? 0 : -1} aria-label={`归档：${m.from}`} onClick={() => onAct('archive')}
            className="w-14 shrink-0 bg-info text-[11px] text-info-foreground">归档</button>
        )}
        <button type="button" tabIndex={open ? 0 : -1} aria-label={`删除：${m.from}`} onClick={() => onAct('delete')}
          className="flex min-w-14 flex-1 items-center justify-center gap-1 bg-destructive text-[11px] text-destructive-foreground">
          <IconTrash className="size-3" />删除
        </button>
      </div>
      <div tabIndex={0} role="group" aria-label={`${m.from}：${m.text}。左方向键显示操作，右方向键收起`}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        onKeyDown={e => {
          if (e.key === 'ArrowLeft') { e.preventDefault(); onOpen() }
          else if (e.key === 'ArrowRight' || e.key === 'Escape') { if (open) { e.preventDefault(); onClose() } }
        }}
        className="absolute inset-0 flex cursor-grab items-center gap-2 bg-card px-2.5 outline-none select-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring active:cursor-grabbing"
        style={{ transform: `translateX(${x}px)`, touchAction: 'none', transition: dx === null && !reduced ? 'transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1)' : 'none' }}>
        <span className="size-6 shrink-0 rounded-full" style={{ background: `linear-gradient(135deg, var(--chart-${m.tone}), color-mix(in oklch, var(--chart-${m.tone}) 50%, var(--card)))` }} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2 text-[11px] leading-4">
            <span className="truncate font-semibold">{m.from}</span>
            <span className="shrink-0 text-[10px] text-muted-foreground">{m.time}</span>
          </div>
          <p className="truncate text-[11px] leading-4 text-muted-foreground">{m.text}</p>
        </div>
      </div>
    </li>
  )
}

function SwipeActions({ reduced }: DemoProps) {
  const [rows, setRows] = useState<SMsg[]>(SMSGS)
  const [openId, setOpenId] = useState<number | null>(null)
  const [log, setLog] = useState('')
  const act = (m: SMsg, kind: 'archive' | 'delete') => {
    setRows(r => r.filter(x => x.id !== m.id))
    setOpenId(null)
    setLog(kind === 'archive' ? `已归档 ${m.from}` : `已删除 ${m.from}`)
  }
  return (
    <div className="absolute inset-0">
      <div className="absolute left-3 top-2 flex max-w-[calc(100%-112px)] items-center gap-2 text-[11px] text-muted-foreground">
        <span className="truncate" aria-live="polite">{log || '消息'}</span>
        {rows.length < SMSGS.length && (
          <button type="button" onClick={() => { setRows(SMSGS); setOpenId(null); setLog('') }}
            className="shrink-0 rounded-md border border-border px-1.5 py-0.5 text-foreground hover:bg-accent">恢复</button>
        )}
      </div>
      <ul className="absolute inset-x-3 top-8 flex flex-col gap-1.5">
        {rows.map(m => (
          <SwipeRow key={m.id} m={m} open={openId === m.id} reduced={reduced}
            onOpen={() => setOpenId(m.id)} onClose={() => setOpenId(o => (o === m.id ? null : o))} onAct={k => act(m, k)} />
        ))}
      </ul>
      <Tip>列表项向左滑露出操作，滑到底直接删除</Tip>
    </div>
  )
}

/* ───────────────────────── 10. 橡皮筋效果 ───────────────────────── */

function RubberBanding({ reduced }: DemoProps) {
  const vp = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<'rubber' | 'hard'>('rubber')
  const [c, setC] = useState(0.55)
  const [y, setY] = useState(0)
  const [read, setRead] = useState({ pull: 0, disp: 0 })
  const [spring, setSpring] = useState(false)
  const s = useRef({ y: 0, v: 0, startY: 0, p0: 0, drag: false, target: 0 })

  const bounds = () => {
    const h = vp.current?.clientHeight ?? 1
    const ch = content.current?.offsetHeight ?? 0
    return { min: Math.min(0, h - ch), h }
  }
  // iOS 风格阻尼：越拉越难拉，位移渐近于容器高度
  const rubber = (d: number, dim: number) => (1 - 1 / ((d * c) / dim + 1)) * dim

  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    s.current.drag = true
    s.current.p0 = e.clientY
    s.current.startY = s.current.y
    s.current.v = 0
    setSpring(false)
  }
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const st = s.current
    if (!st.drag) return
    const raw = st.startY + (e.clientY - st.p0)
    const { min, h } = bounds()
    let ny = raw
    let pull = 0
    if (raw > 0) { pull = raw; ny = mode === 'rubber' ? rubber(raw, h) : 0 }
    else if (raw < min) { pull = min - raw; ny = mode === 'rubber' ? min - rubber(min - raw, h) : min }
    st.y = ny
    setY(ny)
    setRead({ pull: Math.round(pull), disp: Math.round(ny > 0 ? ny : ny < min ? min - ny : 0) })
  }
  const onUp = () => {
    const st = s.current
    if (!st.drag) return
    st.drag = false
    const { min } = bounds()
    const target = clamp(st.y, min, 0)
    setRead({ pull: 0, disp: 0 })
    if (target === st.y) return
    if (reduced) { st.y = target; setY(target); return }
    st.target = target
    st.v = 0
    setSpring(true)
  }
  // 松手后弹簧回到边界；静止即停止 rAF
  useRaf(dt => {
    const st = s.current
    const [nx, nv] = springStep(st.y, st.v, st.target, dt, 320, 30)
    st.y = nx
    st.v = nv
    if (Math.abs(nx - st.target) < 0.3 && Math.abs(nv) < 6) { st.y = st.target; st.v = 0; setSpring(false) }
    setY(st.y)
  }, spring)

  return (
    <div className="absolute inset-0">
      <div className="absolute left-2 top-2 z-10">
        <Seg label="边界" value={mode} options={[{ v: 'rubber', t: '橡皮筋' }, { v: 'hard', t: '硬边界' }] as const} onChange={setMode} />
      </div>
      <div ref={vp} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        className="absolute inset-x-3 top-10 bottom-12 cursor-grab select-none overflow-hidden rounded-lg border border-border bg-surface-sunken active:cursor-grabbing"
        style={{ touchAction: 'none' }}>
        <div ref={content} className="bg-card px-2 py-1" style={{ transform: `translateY(${y}px)` }}>
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="flex h-7 items-center gap-2 border-b border-border text-[11px] last:border-b-0">
              <span className="size-2 rounded-full" style={{ background: `var(--chart-${(i % 8) + 1})` }} />
              <span>通知 {i + 1}</span>
              <span className="ml-auto h-1.5 w-12 rounded-full bg-muted" />
            </div>
          ))}
        </div>
      </div>
      <div className="absolute inset-x-3 bottom-6 flex items-center gap-2 text-[11px] text-muted-foreground">
        <label className="flex min-w-0 flex-1 items-center gap-1.5">
          系数 c
          <input type="range" min={0.2} max={1} step={0.05} value={c} disabled={mode === 'hard'} onChange={e => setC(Number(e.target.value))}
            aria-label="阻尼系数" className="min-w-0 flex-1 accent-primary disabled:opacity-40" />
          <span className="sr-num w-7 text-foreground">{c.toFixed(2)}</span>
        </label>
        <span className="sr-num shrink-0">拉 {read.pull} → 移 {read.disp}px</span>
      </div>
      <Tip>上下拖动列表，越界时感受阻尼与回弹</Tip>
    </div>
  )
}

/* ───────────────────────── 11. 土狼时间 ───────────────────────── */

// 物理在 208px 高的虚拟坐标中计算，渲染时按舞台实际高度纵向缩放（适配不同密度）
const CT = { TOP: 132, P: 14, GAP: 52, SPEED: 105, G: 1900, JV: -560 }

function CoyoteTime({ reduced }: DemoProps) {
  const root = useRef<HTMLDivElement>(null)
  const playerEl = useRef<HTMLDivElement>(null)
  const graceEl = useRef<HTMLDivElement>(null)
  const inView = useInView(root)
  const [w, setW] = useState(340)
  const [k, setK] = useState(1)
  const [coyote, setCoyote] = useState(true)
  const [grace, setGrace] = useState(120)
  const [running, setRunning] = useState(false)
  const [stats, setStats] = useState({ ok: 0, fall: 0 })
  const [msg, setMsg] = useState('点击舞台或按空格开始')
  const cfg = useLatest({ coyote, grace, w, k, reduced })
  const s = useRef({ x: 12, y: CT.TOP, vy: 0, grounded: true, t: 0, leftAt: -1, used: false, fromLeft: false, idle: 0, late: -1, why: '', squash: 0 })

  useEffect(() => {
    const el = root.current
    if (!el) return
    const ro = new ResizeObserver(() => { setW(el.clientWidth); setK(el.clientHeight / 208) })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const gs = w / 2 - CT.GAP / 2
  const ge = gs + CT.GAP

  // 直接写 DOM，避免每帧 React 重渲染
  const draw = () => {
    const st = s.current
    const { coyote: on, grace: g, reduced: rd, k: ky } = cfg.current
    const sq = rd ? 0 : st.squash
    if (playerEl.current) playerEl.current.style.transform = `translate(${st.x}px, ${st.y * ky - CT.P}px) scale(${1 + 0.22 * sq}, ${1 - 0.28 * sq})`
    if (graceEl.current) {
      const left = !st.grounded && !st.used && st.leftAt >= 0 ? g - (st.t - st.leftAt) : -1
      const show = on && left > 0
      graceEl.current.style.opacity = show ? '1' : '0'
      graceEl.current.style.transform = `translate(${st.x - 3}px, ${st.y * ky - CT.P - 8}px) scaleX(${show ? left / g : 0})`
    }
  }
  useEffect(draw)

  const respawn = () => {
    Object.assign(s.current, { x: 12, y: CT.TOP, vy: 0, grounded: true, leftAt: -1, used: false, fromLeft: false, late: -1, why: '', squash: 0 })
  }

  useRaf(dt => {
    const st = s.current
    const { w: W } = cfg.current
    const L = W / 2 - CT.GAP / 2
    const R = L + CT.GAP
    const sec = dt / 1000
    const sup = (cx: number) => cx <= L || cx >= R
    st.t += dt
    st.idle += dt
    st.squash = Math.max(0, st.squash - dt / 140)
    const prev = st.y
    st.x += CT.SPEED * sec
    // 走出边缘：记录离地时刻，开始计算宽限
    if (st.grounded && !sup(st.x + CT.P / 2)) { st.grounded = false; st.vy = 0; st.leftAt = st.t; st.used = false }
    if (!st.grounded) {
      st.vy += CT.G * sec
      st.y += st.vy * sec
      if (st.y > CT.TOP + 1 && st.x + CT.P > R && st.x < R) st.x = R - CT.P // 撞到右侧平台侧壁
      if (st.vy > 0 && prev <= CT.TOP && st.y >= CT.TOP && sup(st.x + CT.P / 2)) {
        st.y = CT.TOP
        st.vy = 0
        st.grounded = true
        st.leftAt = -1
        st.squash = 1
        if (st.fromLeft && st.x + CT.P / 2 >= R) {
          setStats(v => ({ ...v, ok: v.ok + 1 }))
          setMsg(st.late >= 0 ? `成功！离开边缘 ${st.late}ms 后起跳，被宽限救回` : '成功！在边缘前起跳')
        }
        st.fromLeft = false
      }
    }
    if (st.y > 260) {
      setStats(v => ({ ...v, fall: v.fall + 1 }))
      setMsg(st.why || '没有起跳，掉下去了')
      respawn()
    }
    if (st.x > W + 4) respawn()
    if (st.idle > 15000) { setRunning(false); setMsg('闲置已暂停，点击或空格继续') }
    draw()
  }, running && inView)

  const press = () => {
    const st = s.current
    st.idle = 0
    if (!running) { setRunning(true); setMsg('自动前进中：在缺口边缘起跳'); return }
    const { coyote: on, grace: g, w: W } = cfg.current
    const R = W / 2 + CT.GAP / 2
    const jump = (late: number) => {
      st.vy = CT.JV
      st.grounded = false
      st.used = true
      st.leftAt = -1
      st.late = late
      st.fromLeft = st.x + CT.P / 2 < R
      st.why = '起跳时机不对，没跳过缺口'
    }
    if (st.grounded) { jump(-1); return }
    if (!st.used && st.leftAt >= 0) {
      const late = Math.round(st.t - st.leftAt)
      if (on && late <= g) { jump(late); return }
      st.used = true
      st.why = on ? `晚了：离开边缘 ${late}ms 才按，超出宽限 ${g}ms` : `离开边缘 ${late}ms 才按，土狼时间已关闭`
    }
  }

  return (
    <div ref={root} role="group" tabIndex={0} aria-label="土狼时间小游戏：空格或点击起跳"
      onKeyDown={e => {
        if (e.target !== e.currentTarget) return
        if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') { e.preventDefault(); if (!e.repeat) press() }
      }}
      onPointerDown={e => { if (e.button === 0) press() }}
      className="absolute inset-0 cursor-pointer overflow-hidden outline-none select-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      style={{ touchAction: 'manipulation' }}>
      <div className="absolute left-2 top-2 z-10" onPointerDown={e => e.stopPropagation()}>
        <Seg label="土狼时间" value={coyote ? 'on' : 'off'} options={[{ v: 'on', t: '开' }, { v: 'off', t: '关' }] as const} onChange={v => setCoyote(v === 'on')} />
      </div>
      <p className="pointer-events-none absolute left-3 top-9 text-[11px] leading-4 text-muted-foreground">
        成功 <b className="sr-num text-success">{stats.ok}</b> · 掉落 <b className="sr-num text-destructive">{stats.fall}</b>
      </p>
      <p className="pointer-events-none absolute inset-x-3 top-14 truncate text-[11px] leading-4" aria-live="polite">{msg}</p>

      {/* 平台与宽限区 */}
      <div className="absolute left-0 rounded-r-sm bg-foreground/75" style={{ top: CT.TOP * k, height: 12, width: gs }} />
      <div className="absolute right-0 rounded-l-sm bg-foreground/75" style={{ top: CT.TOP * k, height: 12, left: ge }} />
      {coyote && <div aria-hidden className="absolute bg-warning/25" style={{ left: gs, top: CT.TOP * k - 30, height: 30, width: (CT.SPEED * grace) / 1000 }} />}
      <div aria-hidden className="absolute w-px bg-warning" style={{ left: gs, top: CT.TOP * k - 30, height: 42 }} />
      <div ref={playerEl} aria-hidden className="absolute left-0 top-0 rounded-sm bg-primary shadow-sm"
        style={{ width: CT.P, height: CT.P, transformOrigin: '50% 100%' }}>
        <span className="absolute right-0.5 top-1 size-1 rounded-full bg-primary-foreground" />
      </div>
      <div ref={graceEl} aria-hidden className="absolute left-0 top-0 h-1 w-5 origin-left rounded-full bg-warning" style={{ opacity: 0 }} />

      <label className="absolute inset-x-3 bottom-6 z-10 flex items-center gap-2 text-[11px] text-muted-foreground" onPointerDown={e => e.stopPropagation()}>
        宽限
        <input type="range" min={0} max={250} step={10} value={grace} disabled={!coyote} onChange={e => setGrace(Number(e.target.value))}
          aria-label="土狼时间宽限毫秒" className="min-w-0 flex-1 accent-primary disabled:opacity-40" />
        <span className="sr-num w-12 text-right text-foreground">{grace}ms</span>
      </label>
      <Tip>空格 / 点击起跳：走出边缘后宽限内仍可跳</Tip>
    </div>
  )
}

/* ───────────────────────── 12. 乐观 UI ───────────────────────── */

function OptimisticUI({ reduced }: DemoProps) {
  const [mode, setMode] = useState<'opt' | 'pess'>('opt')
  const [rate, setRate] = useState(30)
  const [ui, setUi] = useState({ liked: false, count: 128 })
  const server = useRef({ liked: false, count: 128 })
  const seq = useRef(0)
  // 模拟服务端按请求顺序响应：后发请求不会先于先发请求返回，保证“仅最新请求可回滚”语义正确
  const lastDue = useRef(0)
  const timers = useRef(new Set<number>())
  const [busy, setBusy] = useState(false)
  const [inflight, setInflight] = useState(0)
  const [shake, setShake] = useState(0)
  const [pop, setPop] = useState(0)
  const [status, setStatus] = useState<{ text: string; tone: 'ok' | 'err' | 'wait' } | null>(null)
  const [stat, setStat] = useState({ req: 0, back: 0 })
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (shake && !reduced) shakeEl(btn.current) }, [shake, reduced])
  useEffect(() => {
    const set = timers.current
    return () => set.forEach(t => clearTimeout(t))
  }, [])

  const click = () => {
    if (busy) return
    const next = { liked: !ui.liked, count: ui.count + (ui.liked ? -1 : 1) }
    const id = ++seq.current
    const m = mode
    const failP = rate / 100
    const now = performance.now()
    const due = Math.max(now + 500 + Math.random() * 500, lastDue.current + 60)
    lastDue.current = due
    const lat = Math.round(due - now)
    setStat(v => ({ ...v, req: v.req + 1 }))
    setInflight(n => n + 1)
    if (m === 'opt') { setUi(next); if (next.liked) setPop(k => k + 1) } else setBusy(true)
    setStatus({ text: `#${id} 请求中…`, tone: 'wait' })
    const t = window.setTimeout(() => {
      timers.current.delete(t)
      setInflight(n => n - 1)
      const ok = Math.random() >= failP
      if (ok) {
        server.current = next
        if (m === 'pess') { setUi(next); setBusy(false); if (next.liked) setPop(k => k + 1) }
        setStatus({ text: `#${id} 成功（${lat}ms）`, tone: 'ok' })
      } else {
        // 只有最新一次请求失败才回滚到服务端确认的状态；旧请求失败已被后续操作覆盖
        const latest = id === seq.current
        if (m === 'pess') setBusy(false)
        else if (latest) {
          setUi(server.current)
          setShake(k => k + 1)
          setStat(v => ({ ...v, back: v.back + 1 }))
        }
        setStatus({ text: m === 'pess' ? `#${id} 失败，界面未变` : latest ? `#${id} 失败，已回滚` : `#${id} 失败，已被新操作覆盖`, tone: 'err' })
      }
    }, lat)
    timers.current.add(t)
  }

  const tone = status?.tone === 'ok' ? 'text-success' : status?.tone === 'err' ? 'text-destructive' : 'text-muted-foreground'
  return (
    <div className="absolute inset-0">
      <div className="absolute left-2 top-2 z-10">
        <Seg label="策略" value={mode} options={[{ v: 'opt', t: '乐观' }, { v: 'pess', t: '保守' }] as const} onChange={setMode} />
      </div>
      <div className="absolute inset-x-3 top-11 flex flex-col gap-2 rounded-lg border border-border bg-card p-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="size-6 shrink-0 rounded-full" style={{ background: 'linear-gradient(135deg, var(--chart-1), var(--chart-3))' }} />
          <div className="min-w-0 text-[11px] leading-4">
            <p className="font-semibold">林晓 <span className="font-normal text-muted-foreground">· 2 分钟前</span></p>
            <p className="truncate text-muted-foreground">新版按钮的按压反馈好舒服！</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button ref={btn} type="button" onClick={click} disabled={busy} aria-pressed={ui.liked} aria-label={ui.liked ? '取消点赞' : '点赞'}
            className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs disabled:cursor-wait ${ui.liked ? 'border-destructive/40 bg-destructive/10 text-destructive' : 'border-border hover:bg-muted'}`}>
            {busy
              ? <span aria-hidden className={`size-3.5 rounded-full border-2 border-current border-t-transparent ${reduced ? '' : 'animate-spin'}`} />
              : (
                <svg key={pop} aria-hidden viewBox="0 0 16 16" className={`size-3.5 ${pop && ui.liked && !reduced ? 'c8-heart-pop' : ''}`}
                  fill={ui.liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
                  <path d="M8 13.5S2.5 10.2 2.5 6.2A2.9 2.9 0 0 1 8 4.8a2.9 2.9 0 0 1 5.5 1.4c0 4-5.5 7.3-5.5 7.3Z" />
                </svg>
              )}
            <span className="sr-num">{ui.count}</span>
          </button>
          {inflight > 0 && <span className="text-[10px] text-muted-foreground">同步中 {inflight}</span>}
          <span className={`ml-auto truncate text-[10px] ${tone}`} aria-live="polite">{status?.text ?? '等待操作'}</span>
        </div>
      </div>
      <div className="absolute inset-x-3 bottom-6 flex items-center justify-between gap-2">
        <Seg label="失败率" value={rate} options={[{ v: 0, t: '0%' }, { v: 30, t: '30%' }, { v: 100, t: '100%' }] as const} onChange={setRate} />
        <span className="sr-num truncate text-[11px] text-muted-foreground">请求 {stat.req} · 回滚 {stat.back}</span>
      </div>
      <Tip>点赞：乐观立即生效，失败时回滚并提示</Tip>
    </div>
  )
}

/* ───────────────────────── 13. 感知延迟 ───────────────────────── */

function CommentRow({ me, dim = false, fade = false, tag }: { me?: boolean; dim?: boolean; fade?: boolean; tag?: ReactNode }) {
  return (
    <div className={`flex items-start gap-1 ${dim ? 'opacity-55' : ''} ${fade ? 'c8-fade-in' : ''}`}>
      <span className="mt-0.5 size-3.5 shrink-0 rounded-full" style={{ background: me ? 'var(--chart-2)' : 'var(--chart-5)' }} />
      <div className="min-w-0 text-[10px] leading-3.5">
        <p className="truncate font-semibold">{me ? '我' : '王乐'}{tag}</p>
        <p className="truncate text-muted-foreground">{me ? '方案 B 更好！' : '大家投票吧'}</p>
      </div>
    </div>
  )
}

function SkeletonRow({ fx }: { fx: string }) {
  return (
    <div className="flex items-start gap-1" aria-label="加载中">
      <span className="c8-sk mt-0.5 size-3.5 shrink-0 rounded-full" data-fx={fx} />
      <div className="flex min-w-0 flex-1 flex-col gap-1 pt-0.5">
        <span className="c8-sk h-2 w-1/3 rounded-sm" data-fx={fx} />
        <span className="c8-sk h-2 w-4/5 rounded-sm" data-fx={fx} />
      </div>
    </div>
  )
}

function PerceivedLatency({ reduced }: DemoProps) {
  const [lat, setLat] = useState(2000)
  const [phase, setPhase] = useState<'idle' | 'load' | 'done'>('idle')
  const [run, setRun] = useState(0)
  useEffect(() => {
    if (phase !== 'load') return
    const t = window.setTimeout(() => setPhase('done'), lat)
    return () => clearTimeout(t)
  }, [phase, run, lat])

  const send = () => { setRun(r => r + 1); setPhase('load') }
  const fade = !reduced
  const panels = [
    { key: 'none', title: '无反馈' },
    { key: 'skel', title: '骨架屏' },
    { key: 'opt', title: '进度+乐观' }
  ] as const
  return (
    <div className="absolute inset-0">
      <p className="absolute left-3 top-2.5 text-[11px] text-muted-foreground">同样等待 {lat / 1000}s，哪个感觉更快？</p>
      <div className="absolute inset-x-2 top-8 bottom-14 grid grid-cols-3 gap-1.5">
        {panels.map(pn => (
          <div key={pn.key} className="relative flex min-w-0 flex-col gap-1 overflow-hidden rounded-md border border-border bg-card p-1.5">
            {pn.key === 'opt' && phase !== 'idle' && (
              <div className="absolute inset-x-0 top-0 h-0.5">
                <div key={run} className={`h-full w-full bg-primary ${phase === 'load' ? 'c8-fake-prog' : 'c8-prog-done'}`} style={{ animationDuration: `${lat}ms` }} />
              </div>
            )}
            <p className="truncate text-[10px] font-semibold leading-3" style={HEAD}>{pn.title}</p>
            <CommentRow />
            {phase === 'done' && <CommentRow key={`d${run}`} me fade={fade} tag={pn.key === 'none' ? undefined : <span className="font-normal text-success"> · 已发送</span>} />}
            {phase === 'load' && pn.key === 'skel' && <SkeletonRow fx={reduced ? 'none' : 'shimmer'} />}
            {phase === 'load' && pn.key === 'opt' && <CommentRow me dim tag={<span className="font-normal text-muted-foreground"> · 发送中</span>} />}
          </div>
        ))}
      </div>
      <div className="absolute inset-x-3 bottom-6 flex items-center justify-between gap-2">
        <button type="button" onClick={send} disabled={phase === 'load'}
          className="h-7 shrink-0 rounded-md bg-primary px-2.5 text-[11px] text-primary-foreground hover:opacity-90 disabled:opacity-60">
          {phase === 'idle' ? '发送评论' : phase === 'load' ? '等待中…' : '再发一次'}
        </button>
        <Seg label="延迟" value={lat} disabled={phase === 'load'} options={[{ v: 1000, t: '1s' }, { v: 2000, t: '2s' }, { v: 3000, t: '3s' }] as const} onChange={setLat} />
      </div>
      <Tip>点「发送评论」，三栏真实耗时完全相同</Tip>
    </div>
  )
}

/* ───────────────────────── 14. 骨架屏扫光 ───────────────────────── */

function ShimmerSkeleton({ reduced }: DemoProps) {
  const [fx, setFx] = useState<'shimmer' | 'pulse'>('shimmer')
  const [loaded, setLoaded] = useState(false)
  const [run, setRun] = useState(0)
  useEffect(() => {
    const t = window.setTimeout(() => setLoaded(true), 1800)
    return () => clearTimeout(t)
  }, [run])
  const reload = () => { setLoaded(false); setRun(r => r + 1) }

  const f = reduced ? 'none' : fx
  const anim = reduced ? '' : 'c8-fade-in'
  const delay = (i: number) => (reduced ? undefined : { animationDelay: `${i * 60}ms` })
  return (
    <div className="absolute inset-0">
      <p className="absolute left-3 top-2.5 text-[11px] text-muted-foreground" aria-live="polite">{loaded ? '已加载 · 1.8s' : '加载中…'}</p>
      {/* 骨架与真实内容使用完全相同的尺寸，替换时不产生布局跳动 */}
      <div className="absolute inset-x-3 top-7 flex flex-col gap-2 rounded-lg border border-border bg-card p-2.5 shadow-sm" aria-busy={!loaded}>
        <div className="flex items-center gap-2.5">
          {loaded
            ? <span className={`size-10 shrink-0 rounded-full ${anim}`} style={{ background: 'linear-gradient(135deg, var(--chart-2), var(--chart-5))', ...delay(0) }} />
            : <span className="c8-sk size-10 shrink-0 rounded-full" data-fx={f} />}
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            {loaded ? (
              <>
                <p className={`h-3.5 truncate text-[13px] font-semibold leading-3.5 ${anim}`} style={{ ...HEAD, ...delay(1) }}>苏简</p>
                <p className={`h-3 truncate text-[11px] leading-3 text-muted-foreground ${anim}`} style={delay(2)}>产品设计师 · 上海</p>
              </>
            ) : (
              <>
                <span className="c8-sk h-3.5 w-20 rounded-sm" data-fx={f} />
                <span className="c8-sk h-3 w-32 max-w-full rounded-sm" data-fx={f} />
              </>
            )}
          </div>
        </div>
        {loaded
          ? <p className={`h-3 truncate text-[11px] leading-3 text-muted-foreground ${anim}`} style={delay(3)}>关注设计系统与微交互，把动效术语做成可玩的 Demo。</p>
          : <span className="c8-sk h-3 w-full rounded-sm" data-fx={f} />}
        <div className="grid grid-cols-3 gap-2">
          {[['128', '作品'], ['2.4k', '关注'], ['96', '获赞']].map(([n, l], i) => loaded
            ? (
              <div key={l} className={`flex h-7 flex-col items-center justify-center rounded-md bg-muted ${anim}`} style={delay(4 + i)}>
                <span className="sr-num text-[11px] font-semibold leading-3">{n}</span>
                <span className="text-[9px] leading-3 text-muted-foreground">{l}</span>
              </div>
            )
            : <span key={l} className="c8-sk h-7 rounded-md" data-fx={f} />)}
        </div>
      </div>
      <div className="absolute inset-x-3 bottom-6 flex items-center justify-between gap-2">
        <Seg label="骨架" value={fx} options={[{ v: 'shimmer', t: '扫光' }, { v: 'pulse', t: '脉冲' }] as const} onChange={v => { setFx(v); reload() }} />
        <button type="button" onClick={reload} className="h-7 shrink-0 rounded-md border border-border bg-card px-2.5 text-[11px] hover:bg-accent">重新加载</button>
      </div>
      <Tip>自动加载；切换扫光 / 脉冲或点重新加载</Tip>
    </div>
  )
}

/* ───────────────────────── 注册表 ───────────────────────── */

export const DEMOS_CAT8: DemoMap = {
  'command-palette': CommandPalette,
  'drag-drop': DragDrop,
  autocomplete: Autocomplete,
  debounce: Debounce,
  'inline-edit': InlineEdit,
  'progressive-disclosure': ProgressiveDisclosure,
  'undo-pattern': UndoPattern,
  'long-press': LongPress,
  'swipe-actions': SwipeActions,
  'rubber-banding': RubberBanding,
  'coyote-time': CoyoteTime,
  'optimistic-ui': OptimisticUI,
  'perceived-latency': PerceivedLatency,
  'shimmer-skeleton': ShimmerSkeleton
}
