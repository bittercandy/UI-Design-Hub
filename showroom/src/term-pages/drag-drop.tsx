import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { GripVertical, KanbanSquare, MoveHorizontal, RotateCcw } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 拖放 · Drag & Drop —— 「Sprint 23 看板」：指针捕获 + 实时计算插入槽位，松手提交；方向键提供键盘替代
type Col = 'todo' | 'doing' | 'done'
interface Task { id: number; title: string; tag: string; tone: string; pts: number }
const COLS: { id: Col; label: string }[] = [{ id: 'todo', label: '待办' }, { id: 'doing', label: '进行中' }, { id: 'done', label: '已完成' }]
const INITIAL: Record<Col, Task[]> = {
  todo: [
    { id: 1, title: '结算页支持分期付款', tag: '支付', tone: 'bg-chart-1', pts: 5 },
    { id: 2, title: '搜索结果高亮关键词', tag: '搜索', tone: 'bg-chart-2', pts: 2 },
    { id: 3, title: '导出 CSV 支持自定义列', tag: '报表', tone: 'bg-chart-3', pts: 3 }
  ],
  doing: [
    { id: 4, title: '登录页接入通行密钥', tag: '账号', tone: 'bg-chart-4', pts: 8 },
    { id: 5, title: '移动端底部导航重构', tag: '移动', tone: 'bg-chart-5', pts: 5 }
  ],
  done: [{ id: 6, title: '订单列表虚拟滚动', tag: '性能', tone: 'bg-chart-6', pts: 3 }]
}

interface Drag { id: number; from: Col; ox: number; oy: number; x: number; y: number; w: number; h: number }

export default function DragDropBoard() {
  const reduced = useReducedMotion()
  const [board, setBoard] = useState(INITIAL)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [target, setTarget] = useState<{ col: Col; index: number } | null>(null)
  const [tilt, setTilt] = useState(true)
  const [threshold, setThreshold] = useState(6)
  const [log, setLog] = useState<string[]>(['拖动卡片，或聚焦后用方向键移动'])
  const [moves, setMoves] = useState(0)
  const [focusId, setFocusId] = useState<number | null>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const pending = useRef<{ id: number; from: Col; sx: number; sy: number; el: HTMLElement } | null>(null)

  useEffect(() => {
    if (focusId == null) return
    boardRef.current?.querySelector<HTMLElement>(`[data-id="${focusId}"]`)?.focus()
  }, [focusId, board])

  const find = (id: number) => {
    for (const c of COLS) { const i = board[c.id].findIndex(t => t.id === id); if (i >= 0) return { col: c.id, index: i, task: board[c.id][i] } }
    return null
  }
  function commit(id: number, to: Col, index: number, how: string) {
    const src = find(id)
    if (!src) return
    setBoard(b => {
      const next = { ...b, [src.col]: b[src.col].filter(t => t.id !== id) }
      const list = [...next[to]]
      list.splice(Math.max(0, Math.min(index, list.length)), 0, src.task)
      return { ...next, [to]: list }
    })
    setMoves(m => m + 1)
    const label = COLS.find(c => c.id === to)?.label
    setLog(l => [`${how}：「${src.task.title}」→ ${label} 第 ${index + 1} 位`, ...l].slice(0, 5))
  }

  function slotAt(x: number, y: number, id: number) {
    const root = boardRef.current
    if (!root) return null
    for (const el of root.querySelectorAll<HTMLElement>('[data-col]')) {
      const r = el.getBoundingClientRect()
      if (x < r.left || x > r.right) continue
      const cards = [...el.querySelectorAll<HTMLElement>('[data-card]')].filter(c => c.dataset.id !== String(id))
      const index = cards.filter(c => { const cr = c.getBoundingClientRect(); return cr.top + cr.height / 2 < y }).length
      return { col: el.dataset.col as Col, index }
    }
    return null
  }

  function onDown(e: PointerEvent<HTMLElement>, id: number, from: Col) {
    if (e.button !== 0) return
    pending.current = { id, from, sx: e.clientX, sy: e.clientY, el: e.currentTarget }
    boardRef.current?.setPointerCapture(e.pointerId)
  }
  function onMove(e: PointerEvent<HTMLDivElement>) {
    const b = boardRef.current?.getBoundingClientRect()
    if (!b) return
    if (!drag) {
      const p = pending.current
      if (!p || Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < threshold) return
      const r = p.el.getBoundingClientRect()
      setDrag({ id: p.id, from: p.from, ox: p.sx - r.left, oy: p.sy - r.top, x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height })
      setTarget(slotAt(e.clientX, e.clientY, p.id))
      return
    }
    setDrag({ ...drag, x: e.clientX - b.left - drag.ox, y: e.clientY - b.top - drag.oy })
    setTarget(slotAt(e.clientX, e.clientY, drag.id))
  }
  function onUp(e: PointerEvent<HTMLDivElement>) {
    if (boardRef.current?.hasPointerCapture(e.pointerId)) boardRef.current.releasePointerCapture(e.pointerId)
    if (drag && target) commit(drag.id, target.col, target.index, '拖放')
    pending.current = null
    setDrag(null)
    setTarget(null)
  }
  function onCancel() { pending.current = null; setDrag(null); setTarget(null) }

  function onKey(e: KeyboardEvent<HTMLElement>, id: number) {
    const src = find(id)
    if (!src) return
    const ci = COLS.findIndex(c => c.id === src.col)
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const ni = ci + (e.key === 'ArrowLeft' ? -1 : 1)
      if (ni < 0 || ni >= COLS.length) return
      e.preventDefault()
      commit(id, COLS[ni].id, Math.min(src.index, board[COLS[ni].id].length), '键盘')
      setFocusId(id)
    } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      const to = src.index + (e.key === 'ArrowUp' ? -1 : 1)
      if (to < 0 || to >= board[src.col].length) return
      e.preventDefault()
      commit(id, src.col, to, '键盘')
      setFocusId(id)
    }
  }

  const dragged = drag ? find(drag.id)?.task : null
  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <KanbanSquare aria-hidden className="size-6 text-primary" />Sprint 23 · 迭代看板
        </div>
        <span className="font-mono text-sm text-muted-foreground">拖放 · Drag &amp; Drop</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">setPointerCapture · 槽位实时计算</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">抓起、移动、放下，顺序即时生效</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">按住卡片移动超过 {threshold}px 才进入拖动，避免误触点击；指针所在列与卡片中线决定插入槽位，虚线位置就是松手后的落点。键盘用户：聚焦卡片后 <span className="font-mono">←/→</span> 换列，<span className="font-mono">Alt + ↑/↓</span> 排序。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div ref={boardRef} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel}
          className={cn('relative grid min-w-0 touch-none gap-4 rounded-xl border border-border bg-muted p-4 sm:grid-cols-3', drag && 'cursor-grabbing select-none')}>
          {COLS.map(col => {
            const items = board[col.id].filter(t => t.id !== drag?.id)
            const slot = target?.col === col.id ? target.index : -1
            const pts = board[col.id].reduce((s, t) => s + t.pts, 0)
            return (
              <section key={col.id} data-col={col.id} aria-label={col.label} className={cn('flex min-h-96 flex-col rounded-lg border border-border bg-background p-3', slot >= 0 && 'border-primary')}>
                <h2 className="flex items-center justify-between px-1 pb-3 text-sm font-strong">
                  {col.label}<span className="font-mono text-xs text-muted-foreground">{board[col.id].length} 张 · {pts} 点</span>
                </h2>
                <ul className="flex flex-1 flex-col gap-2">
                  {items.map((t, i) => (
                    <li key={t.id} className="contents">
                      {slot === i && <div aria-hidden className="rounded-lg border-2 border-dashed border-primary bg-card" style={{ height: drag?.h }} />}
                      <button type="button" data-card data-id={t.id} onPointerDown={e => onDown(e, t.id, col.id)} onKeyDown={e => onKey(e, t.id)} onBlur={() => setFocusId(null)}
                        aria-label={`${t.title}，${t.tag}，${t.pts} 点。左右键换列，Alt 加上下键排序`}
                        className="group flex cursor-grab items-start gap-2 rounded-lg border border-border bg-card p-3 text-left hover:border-primary focus-visible:outline-2 focus-visible:outline-ring">
                        <GripVertical aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground group-hover:text-primary" />
                        <span className="flex-1">
                          <span className="block text-sm font-strong">{t.title}</span>
                          <span className="mt-2 flex items-center gap-2 text-xs text-muted-foreground"><span className={cn('size-2 rounded-full', t.tone)} />{t.tag}<span className="ml-auto font-mono">{t.pts} pt</span></span>
                        </span>
                      </button>
                    </li>
                  ))}
                  {slot >= items.length && <li aria-hidden className="rounded-lg border-2 border-dashed border-primary bg-card" style={{ height: drag?.h }} />}
                  {!items.length && slot < 0 && <li className="grid flex-1 place-items-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">拖到这里</li>}
                </ul>
              </section>
            )
          })}
          {drag && dragged && (
            <div aria-hidden className="pointer-events-none absolute z-10 flex items-start gap-2 rounded-lg border border-primary bg-card p-3 shadow-lg"
              style={{ left: drag.x, top: drag.y, width: drag.w, transform: tilt && !reduced ? 'rotate(-2deg) scale(1.04)' : undefined }}>
              <GripVertical aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
              <span className="flex-1"><span className="block text-sm font-strong">{dragged.title}</span><span className="mt-2 block text-xs text-muted-foreground">{dragged.tag}</span></span>
            </div>
          )}
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <dl className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-3 font-mono text-xs">
            <dt>状态</dt><dd className="text-right text-primary">{drag ? '拖动中' : '空闲'}</dd>
            <dt>目标列</dt><dd className="text-right">{target ? COLS.find(c => c.id === target.col)?.label : '—'}</dd>
            <dt>插入槽位</dt><dd className="text-right tabular-nums">{target ? target.index + 1 : '—'}</dd>
            <dt>已提交移动</dt><dd className="text-right tabular-nums">{moves}</dd>
          </dl>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">拖动起始阈值<span className="font-mono text-primary tabular-nums">{threshold} px</span></span>
            <input type="range" min={0} max={20} step={1} value={threshold} onChange={e => setThreshold(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" aria-pressed={tilt} onClick={() => setTilt(!tilt)} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-primary aria-pressed:text-primary">
            <MoveHorizontal aria-hidden className="size-4" />幽灵卡片倾斜 rotate(-2deg) scale(1.04)
          </button>
          <ol className="grid gap-1.5 text-sm" aria-live="polite" aria-label="移动记录">
            {log.map((l, i) => <li key={`${l}${i}`} className={cn('rounded-md px-3 py-2', i === 0 ? 'bg-muted text-foreground' : 'text-muted-foreground')}>{l}</li>)}
          </ol>
          <button type="button" onClick={() => { setBoard(INITIAL); setMoves(0); setLog(['看板已重置']) }} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90">
            <RotateCcw aria-hidden size={16} />重置看板
          </button>
          <p className="text-sm text-muted-foreground">忌用：精确排序或无障碍要求高时，务必同时提供键盘/菜单替代方案。</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>pointerdown → setPointerCapture</span><span>touch-action: none</span><span>slot = 中线以上的卡片数</span><span>ghost: rotate(-2deg) scale(1.04)</span>
      </footer>
    </main>
  )
}
