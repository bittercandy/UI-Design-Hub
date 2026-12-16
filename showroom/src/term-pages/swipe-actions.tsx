import { useRef, useState, type PointerEvent } from 'react'
import { Archive, MailOpen, MessagesSquare, MoreHorizontal, RotateCcw, Trash2 } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 滑动操作 · Swipe Actions —— 「Relay 消息」：左滑露出 归档/删除，过半宽吸附打开，滑过 60% 直接删除；右滑标为已读
interface Msg { id: number; from: string; text: string; time: string; unread: boolean }
const MSGS: Msg[] = [
  { id: 1, from: '陈默', text: '周五的发布评审改到下午三点了', time: '10:24', unread: true },
  { id: 2, from: '设计组', text: '新版图标已上传到共享盘', time: '09:58', unread: true },
  { id: 3, from: '许多', text: '接口文档我补完了，你看下第 4 节', time: '09:11', unread: false },
  { id: 4, from: '运维值班', text: '凌晨 2 点数据库例行维护 30 分钟', time: '昨天', unread: false },
  { id: 5, from: '苏禾', text: '午饭一起吗？楼下新开了面馆', time: '昨天', unread: true },
  { id: 6, from: '周远', text: '测试环境已经部署好 v2.3.0-rc1', time: '周二', unread: false }
]
const EASE = 'cubic-bezier(.2,.8,.2,1)'

function Row({ msg, actionW, fullFrac, open, showMore, reduced, onOpen, onAct }: {
  msg: Msg; actionW: number; fullFrac: number; open: 'left' | 'right' | null; showMore: boolean; reduced: boolean
  onOpen: (side: 'left' | 'right' | null) => void; onAct: (kind: 'archive' | 'delete' | 'read', how: string) => void
}) {
  const [drag, setDrag] = useState<number | null>(null)
  const [leaving, setLeaving] = useState(false)
  const start = useRef<{ x: number; y: number; base: number; axis: 'x' | 'y' | null } | null>(null)
  const el = useRef<HTMLLIElement>(null)
  const width = () => el.current?.offsetWidth ?? 600
  const rest = open === 'left' ? -actionW * 2 : open === 'right' ? actionW : 0
  const x = leaving ? -width() : drag ?? rest
  const full = drag != null && drag < -width() * fullFrac

  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return
    start.current = { x: e.clientX, y: e.clientY, base: rest, axis: null }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const s = start.current
    if (!s) return
    const dx = e.clientX - s.x, dy = e.clientY - s.y
    if (!s.axis) { if (Math.hypot(dx, dy) < 6) return; s.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y' }
    if (s.axis !== 'x') return
    let nx = s.base + dx
    if (nx > actionW) nx = actionW + (nx - actionW) * 0.25
    setDrag(Math.max(-width(), nx))
  }
  function up() {
    const s = start.current
    start.current = null
    if (drag == null) { if (s?.axis == null && open) onOpen(null); return }
    const w = width()
    setDrag(null)
    if (drag < -w * fullFrac) { setLeaving(true); window.setTimeout(() => onAct('delete', '滑到底直接删除'), reduced ? 0 : 240); return }
    if (drag > actionW * 0.75) { onAct('read', '右滑切换已读'); onOpen(null); return }
    if (drag < -actionW / 2) onOpen('left')
    else onOpen(null)
  }

  return (
    <li ref={el} className="relative overflow-hidden border-b border-border last:border-b-0">
      <div aria-hidden={open !== 'right'} className="absolute inset-y-0 left-0 flex items-center bg-info px-6 text-info-foreground" style={{ width: Math.max(actionW, x) }}>
        <span className="flex items-center gap-2 text-sm font-strong"><MailOpen aria-hidden className="size-4" />{msg.unread ? '标为已读' : '标为未读'}</span>
      </div>
      <div className="absolute inset-y-0 right-0 flex" style={{ width: Math.max(actionW * 2, -x) }}>
        {!full && (
          <button type="button" tabIndex={open === 'left' ? 0 : -1} onClick={() => onAct('archive', '点击归档')} className="flex flex-1 flex-col items-center justify-center gap-1 bg-warning text-sm text-warning-foreground">
            <Archive aria-hidden className="size-4" />归档
          </button>
        )}
        <button type="button" tabIndex={open === 'left' ? 0 : -1} onClick={() => onAct('delete', '点击删除')} className="flex flex-1 flex-col items-center justify-center gap-1 bg-destructive text-sm text-destructive-foreground">
          <Trash2 aria-hidden className="size-4" />{full ? '松手删除' : '删除'}
        </button>
      </div>
      <div onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        className="relative flex touch-pan-y select-none items-center gap-4 bg-card px-5 py-4"
        style={{ transform: `translateX(${x}px)`, transition: drag != null || reduced ? 'none' : `transform 240ms ${EASE}` }}>
        <span aria-hidden className={cn('size-2 shrink-0 rounded-full', msg.unread ? 'bg-primary' : 'bg-transparent')} />
        <div className="min-w-0 flex-1">
          <p className="flex justify-between gap-2 text-sm"><span className={cn(msg.unread && 'font-strong')}>{msg.from}</span><span className="font-mono text-xs text-muted-foreground">{msg.time}</span></p>
          <p className="truncate text-sm text-muted-foreground">{msg.text}</p>
        </div>
        {showMore && (
          <button type="button" aria-label={`${msg.from} 的更多操作`} aria-expanded={open === 'left'} onPointerDown={e => e.stopPropagation()} onClick={() => onOpen(open === 'left' ? null : 'left')}
            className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground"><MoreHorizontal aria-hidden className="size-4" /></button>
        )}
      </div>
    </li>
  )
}

export default function SwipeActionsPage() {
  const reduced = useReducedMotion()
  const [msgs, setMsgs] = useState(MSGS)
  const [openRow, setOpenRow] = useState<{ id: number; side: 'left' | 'right' } | null>(null)
  const [actionW, setActionW] = useState(112)
  const [fullPct, setFullPct] = useState(60)
  const [showMore, setShowMore] = useState(true)
  const [log, setLog] = useState<string[]>(['在消息上向左或向右滑动'])

  function act(m: Msg, kind: 'archive' | 'delete' | 'read', how: string) {
    if (kind === 'read') setMsgs(list => list.map(x => (x.id === m.id ? { ...x, unread: !x.unread } : x)))
    else setMsgs(list => list.filter(x => x.id !== m.id))
    setOpenRow(null)
    setLog(l => [`${how}：${m.from}「${m.text.slice(0, 10)}…」`, ...l].slice(0, 5))
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <MessagesSquare aria-hidden className="size-6 text-primary" />Relay 消息
        </div>
        <span className="font-mono text-sm text-muted-foreground">滑动操作 · Swipe Actions</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">snap: x &lt; −{actionW / 2} → open · fullSwipe: {fullPct}%</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">操作就藏在列表项背后</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">左滑超过 {actionW / 2}px 松手，行会吸附打开露出“归档 / 删除”；一口气滑过 {fullPct}% 宽度，删除按钮铺满整行，松手直接执行。右滑切换已读。先判定手势方向再锁轴，竖向滑动依旧可以滚动列表。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="mx-auto w-full max-w-2xl min-w-0">
          <ul className="overflow-hidden rounded-xl border border-border bg-card" aria-label="消息列表">
            {msgs.map(m => (
              <Row key={m.id} msg={m} actionW={actionW} fullFrac={fullPct / 100} showMore={showMore} reduced={reduced}
                open={openRow?.id === m.id ? openRow.side : null}
                onOpen={side => setOpenRow(side ? { id: m.id, side } : null)}
                onAct={(k, how) => act(m, k, how)} />
            ))}
            {!msgs.length && <li className="py-16 text-center text-sm text-muted-foreground">没有消息了</li>}
          </ul>
          <ol className="mt-4 grid gap-1.5 text-sm" aria-live="polite" aria-label="操作记录">
            {log.map((l, i) => <li key={`${l}${i}`} className={cn('rounded-md px-3 py-2', i === 0 ? 'bg-muted' : 'text-muted-foreground')}>{l}</li>)}
          </ol>
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">单个操作宽度 actionW<span className="font-mono text-primary tabular-nums">{actionW} px</span></span>
            <input type="range" min={72} max={160} step={8} value={actionW} onChange={e => setActionW(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">滑到底阈值 fullSwipe<span className="font-mono text-primary tabular-nums">{fullPct}%</span></span>
            <input type="range" min={45} max={90} step={5} value={fullPct} onChange={e => setFullPct(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" aria-pressed={showMore} onClick={() => setShowMore(!showMore)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-primary aria-pressed:text-primary">
            显示可见“更多”按钮（桌面 / 键盘替代）
          </button>
          <dl className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-3 font-mono text-xs">
            <dt>剩余消息</dt><dd className="text-right tabular-nums">{msgs.length}</dd>
            <dt>未读</dt><dd className="text-right text-primary tabular-nums">{msgs.filter(m => m.unread).length}</dd>
          </dl>
          <button type="button" onClick={() => { setMsgs(MSGS); setOpenRow(null); setLog(['消息已恢复']) }} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90">
            <RotateCcw aria-hidden size={16} />恢复全部消息
          </button>
          <p className="text-sm text-muted-foreground">忌用：桌面端鼠标为主或操作具破坏性且无撤销时，应提供可见按钮。</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>actionW: {actionW}px</span><span>snap: x &lt; −{actionW / 2} → open</span><span>fullSwipe: x &lt; −{fullPct}% width</span><span>transition: 240ms {EASE}</span>
      </footer>
    </main>
  )
}
