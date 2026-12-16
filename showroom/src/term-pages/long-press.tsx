import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Archive, Check, Hand, Heart, Image, RotateCcw, Share2, Trash2 } from 'lucide-react'
import { useRaf } from '../craft/kit'
import { cn } from '../lib/cn'

// 长按 · Long Press —— 「Lumio 相册」：按住计时，环形进度显示剩余时间，满时触发；提前松手 220ms 回退取消
const RETRACT = 220
const PHOTOS = [
  { id: 1, title: '盐田日落', tone: 'bg-chart-1' }, { id: 2, title: '旧城门的猫', tone: 'bg-chart-2' },
  { id: 3, title: '雪后的操场', tone: 'bg-chart-3' }, { id: 4, title: '霓虹雨夜', tone: 'bg-chart-4' },
  { id: 5, title: '退潮的贝壳', tone: 'bg-chart-5' }, { id: 6, title: '屋顶花园', tone: 'bg-chart-6' }
]

function useHold(duration: number, onDone: () => void, onCancel: () => void, onTap?: () => void) {
  const [p, setP] = useState(0)
  const [pressing, setPressing] = useState(false)
  const [done, setDone] = useState(false)
  const fired = useRef(false)
  const startAt = useRef(0)
  const active = useRef(false)
  const cbs = useRef({ onDone, onCancel, onTap })
  cbs.current = { onDone, onCancel, onTap }

  useRaf(dt => setP(v => (pressing ? Math.min(1, v + dt / duration) : Math.max(0, v - dt / RETRACT))), pressing || p > 0)
  useEffect(() => {
    if (p >= 1 && pressing && !fired.current) {
      fired.current = true
      active.current = false
      setPressing(false)
      setP(0)
      setDone(true)
      cbs.current.onDone()
    }
  }, [p, pressing])
  useEffect(() => { if (!done) return; const id = window.setTimeout(() => setDone(false), 700); return () => window.clearTimeout(id) }, [done])

  const start = () => { fired.current = false; active.current = true; startAt.current = performance.now(); setPressing(true) }
  const end = () => {
    if (!active.current || fired.current) return
    active.current = false
    setPressing(false)
    if (performance.now() - startAt.current < 180 && cbs.current.onTap) { setP(0); cbs.current.onTap() }
    else cbs.current.onCancel()
  }
  return {
    p, pressing, done,
    handlers: {
      onPointerDown: (e: PointerEvent<HTMLElement>) => { if (e.button === 0) { e.currentTarget.setPointerCapture(e.pointerId); start() } },
      onPointerUp: end, onPointerCancel: end, onLostPointerCapture: end,
      onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
      onKeyDown: (e: KeyboardEvent<HTMLElement>) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start() } },
      onKeyUp: (e: KeyboardEvent<HTMLElement>) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); end() } }
    }
  }
}

function Ring({ p, r, className }: { p: number; r: number; className?: string }) {
  const c = 2 * Math.PI * r
  const s = r * 2 + 8
  return (
    <svg aria-hidden viewBox={`0 0 ${s} ${s}`} className={cn('pointer-events-none -rotate-90', className)}>
      <circle cx={s / 2} cy={s / 2} r={r} className="fill-none stroke-border" strokeWidth={4} />
      <circle cx={s / 2} cy={s / 2} r={r} className="fill-none stroke-primary" strokeWidth={4} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - p)} />
    </svg>
  )
}

function Tile({ photo, duration, menu, onMenu, onTap, onCancel }: {
  photo: (typeof PHOTOS)[number]; duration: number; menu: boolean
  onMenu: () => void; onTap: () => void; onCancel: () => void
}) {
  const hold = useHold(duration, onMenu, onCancel, onTap)
  return (
    <div className="relative">
      <button type="button" {...hold.handlers} aria-label={`${photo.title}：轻点预览，长按打开快捷操作`} aria-haspopup="menu" aria-expanded={menu}
        className={cn('relative grid aspect-square w-full touch-none select-none place-items-center overflow-hidden rounded-xl border border-border', photo.tone, menu && 'ring-2 ring-ring')}>
        <span className="absolute bottom-2 left-2 rounded-md bg-background px-2 py-0.5 text-xs">{photo.title}</span>
        {hold.p > 0 && <span className="grid size-16 place-items-center rounded-full bg-background"><Ring p={hold.p} r={26} className="size-16" /></span>}
      </button>
      {menu && (
        <div role="menu" aria-label={`${photo.title} 快捷操作`} className="absolute inset-x-2 top-2 z-10 grid rounded-lg border border-border bg-popover p-1 text-sm text-popover-foreground shadow-lg">
          {[{ l: '收藏', i: Heart }, { l: '分享', i: Share2 }, { l: '删除', i: Trash2 }].map(({ l, i: Icon }) => (
            <button key={l} type="button" role="menuitem" onClick={onMenu} className={cn('flex items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-accent', l === '删除' && 'text-destructive')}>
              <Icon aria-hidden className="size-4" />{l}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function LongPressPage() {
  const [duration, setDuration] = useState(650)
  const [stats, setStats] = useState({ tries: 0, done: 0, cancel: 0, taps: 0 })
  const [archived, setArchived] = useState(0)
  const [menuFor, setMenuFor] = useState<number | null>(null)
  const [last, setLast] = useState('长按按钮或任意照片')
  const bump = (k: keyof typeof stats) => setStats(s => ({ ...s, [k]: s[k] + 1, tries: k === 'taps' ? s.tries : s.tries + 1 }))

  const hold = useHold(duration, () => { bump('done'); setArchived(a => a + 12); setLast('已归档 12 张照片') }, () => { bump('cancel'); setLast('提前松手，已回退取消') })

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Image aria-hidden className="size-6 text-primary" />Lumio 相册
        </div>
        <span className="font-mono text-sm text-muted-foreground">长按 · Long Press</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">stroke-dashoffset = C × (1 − p)</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">按住 {duration}ms，确认你是认真的</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">环形进度把“还要按多久”画出来：满一圈才触发，中途松手会在 {RETRACT}ms 内倒卷回去。轻点照片是预览，长按才弹出快捷操作——两种手势共用一个目标，互不误伤。键盘可按住空格或回车。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-6 rounded-xl border border-border bg-card p-6 md:grid-cols-[280px_minmax(0,1fr)]">
          <div className="flex flex-col items-center justify-center gap-4 rounded-lg bg-muted p-6">
            <button type="button" {...hold.handlers} aria-label={`按住 ${duration} 毫秒归档 12 张照片`}
              className={cn('relative grid size-44 touch-none select-none place-items-center rounded-full border border-border bg-background', hold.pressing && 'scale-95', 'transition-transform duration-150')}>
              <Ring p={hold.p} r={80} className="absolute inset-0 size-full" />
              <span className="grid justify-items-center gap-1">
                {hold.done ? <Check aria-hidden className="size-8 text-success" /> : <Archive aria-hidden className="size-8 text-primary" />}
                <span className="text-sm font-strong">{hold.done ? '已归档' : hold.pressing ? '继续按住…' : '按住归档'}</span>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">{Math.round(hold.p * 100)}%</span>
              </span>
            </button>
            <p className="text-center text-sm text-muted-foreground" role="status" aria-live="polite">{last}</p>
          </div>
          <div>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-strong"><Hand aria-hidden className="size-4" />最近项目 · 轻点预览 / 长按操作</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {PHOTOS.map(ph => (
                <Tile key={ph.id} photo={ph} duration={duration} menu={menuFor === ph.id}
                  onMenu={() => { if (menuFor === ph.id) { setMenuFor(null); setLast(`已对「${ph.title}」执行操作`); return } bump('done'); setMenuFor(ph.id); setLast(`长按「${ph.title}」：打开快捷操作`) }}
                  onTap={() => { bump('taps'); setMenuFor(null); setLast(`轻点：预览「${ph.title}」`) }}
                  onCancel={() => { bump('cancel'); setLast('未满时长，回退取消') }} />
              ))}
            </div>
          </div>
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <dl className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-3 font-mono text-xs">
            <dt>长按尝试</dt><dd className="text-right tabular-nums">{stats.tries}</dd>
            <dt>成功触发</dt><dd className="text-right text-primary tabular-nums">{stats.done}</dd>
            <dt>回退取消</dt><dd className="text-right tabular-nums">{stats.cancel}</dd>
            <dt>轻点</dt><dd className="text-right tabular-nums">{stats.taps}</dd>
            <dt>已归档</dt><dd className="text-right tabular-nums">{archived} 张</dd>
          </dl>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">触发时长 duration<span className="font-mono text-primary tabular-nums">{duration} ms</span></span>
            <input type="range" min={300} max={1500} step={50} value={duration} onChange={e => setDuration(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
            <span className="text-xs text-muted-foreground">推荐 500–800ms；太短易误触，太长显拖沓</span>
          </label>
          <button type="button" onClick={() => { setStats({ tries: 0, done: 0, cancel: 0, taps: 0 }); setArchived(0); setMenuFor(null); setLast('计数已清零') }} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90">
            <RotateCcw aria-hidden size={16} />清零统计
          </button>
          <p className="text-sm text-muted-foreground">忌用：唯一入口不要只靠长按，用户难以发现；高频操作也会显得拖沓。</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>duration: {duration}ms</span><span>stroke-dashoffset = C × (1 − p)</span><span>retract: {RETRACT}ms</span><span>contextmenu: preventDefault</span>
      </footer>
    </main>
  )
}
