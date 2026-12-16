import { useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Car, CarTaxiFront, Clock, CreditCard, LocateFixed, MapPin, Navigation, ShieldCheck, Star } from 'lucide-react'
import { cn } from '../lib/cn'
import { springStep, useRaf, useReducedMotion } from '../craft/kit'

// 底部面板 · Bottom Sheet —— 「Hop」打车：从底部拉起，按释放速度投射落点，弹簧吸附到 收起 / 半屏 / 全屏
const RIDES = [
  { id: 'eco', name: '经济', eta: '3 分钟', price: 23, seats: 4, icon: Car },
  { id: 'comfort', name: '舒适', eta: '5 分钟', price: 31, seats: 4, icon: CarTaxiFront },
  { id: 'xl', name: '六座商务', eta: '8 分钟', price: 46, seats: 6, icon: Car }
]
const SNAP_NAMES = ['收起', '半屏', '全屏']

export default function BottomSheetRideHailing() {
  const reduced = useReducedMotion()
  const frame = useRef<HTMLDivElement>(null)
  const [H, setH] = useState(704)
  const [h, setHVis] = useState(0.55 * 704)
  const [v, setV] = useState(0)
  const [target, setTarget] = useState<number | null>(null)
  const [stiff, setStiff] = useState(420)
  const [damp, setDamp] = useState(36)
  const [debug, setDebug] = useState(true)
  const [ride, setRide] = useState('comfort')
  const [booked, setBooked] = useState(false)
  const drag = useRef<{ y: number; h: number; t: number; lastY: number; vel: number } | null>(null)
  const snaps = [88, H * 0.55, H - 34]

  useLayoutEffect(() => {
    const el = frame.current
    if (!el) return
    let first = true
    const ro = new ResizeObserver(() => {
      setH(el.clientHeight)
      if (first) { setHVis(el.clientHeight * 0.55); first = false }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useRaf(dt => {
    if (target === null) return
    // 子步积分：每步 ≤ 8ms，后台/低帧率时也保持数值稳定
    let x = h, nv = v
    for (let left = dt; left > 0; left -= 8) [x, nv] = springStep(x, nv, target, Math.min(8, left), stiff, damp)
    x = Math.min(H + 40, Math.max(0, x))
    if (Math.abs(x - target) < 0.5 && Math.abs(nv) < 5) { setHVis(target); setV(0); setTarget(null); return }
    setHVis(x); setV(nv)
  }, target !== null)

  const rubber = (x: number) => {
    const lo = snaps[0], hi = snaps[2]
    if (x < lo) return lo - (lo - x) * 0.3
    if (x > hi) return hi + (x - hi) * 0.3
    return x
  }
  const snapTo = (t: number, vel = 0) => { if (reduced) { setHVis(t); setTarget(null); return } setV(vel); setTarget(t) }
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    setTarget(null)
    drag.current = { y: e.clientY, h, t: performance.now(), lastY: e.clientY, vel: 0 }
  }
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    const now = performance.now(), dt = Math.max(8, now - d.t)
    d.vel = 0.8 * ((d.lastY - e.clientY) / dt) + 0.2 * d.vel // px/ms，向上为正
    d.t = now; d.lastY = e.clientY
    setHVis(rubber(d.h + (d.y - e.clientY)))
  }
  const onUp = () => {
    const d = drag.current
    if (!d) return
    drag.current = null
    const projected = h + d.vel * 150 // 落点 = 当前 + 速度 × 150ms
    const best = snaps.reduce((a, s) => (Math.abs(s - projected) < Math.abs(a - projected) ? s : a), snaps[0])
    snapTo(best, Math.max(-4000, Math.min(4000, d.vel * 1000)))
  }
  const level = snaps.reduce((a, s, i) => (Math.abs(s - h) < Math.abs(snaps[a] - h) ? i : a), 0)
  const R = RIDES.find(r => r.id === ride)!

  return (
    <div className="mx-auto grid w-full max-w-[1680px] items-center gap-12 bg-muted px-6 py-12 text-foreground lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:px-12">
      <section>
        <p className="text-sm text-primary">Hop · 城市出行</p>
        <h1 className="sr-h mt-2 text-5xl leading-tight">地图是主角，<br />面板随手拉起</h1>
        <p className="mt-4 max-w-md text-lg text-muted-foreground">按住面板顶部的把手上下甩动：松手时按速度投射落点，再用弹簧吸附到最近的一档。拉过头会有 0.3 的阻尼。</p>
      </section>

      <div ref={frame} className="relative mx-auto h-176 w-96 max-w-full overflow-hidden rounded-4xl border-8 border-foreground bg-secondary shadow-2xl">
        <svg viewBox="0 0 400 700" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden>
          <rect width="400" height="700" className="fill-secondary" />
          {[60, 170, 290].map(x => <rect key={x} x={x} y="0" width="18" height="700" className="fill-background" />)}
          {[120, 260, 420, 560].map(y => <rect key={y} x="0" y={y} width="400" height="14" className="fill-background" />)}
          <rect x="90" y="150" width="70" height="100" rx="6" className="fill-success" opacity="0.35" />
          <path d="M69 620 L69 430 L179 430 L179 270 L300 270 L300 140" className="fill-none stroke-primary" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="69" cy="620" r="10" className="fill-primary" /><circle cx="300" cy="140" r="10" className="fill-foreground" />
        </svg>
        <button type="button" aria-label="定位" className="absolute top-10 right-4 rounded-full bg-background p-2.5 shadow-md"><LocateFixed className="size-5" /></button>

        <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col rounded-t-3xl bg-background shadow-2xl" style={{ height: h }}>
          <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
            role="slider" tabIndex={0} aria-label="面板高度" aria-valuetext={SNAP_NAMES[level]} aria-valuenow={level} aria-valuemin={0} aria-valuemax={2}
            onKeyDown={e => { if (e.key === 'ArrowUp') snapTo(snaps[Math.min(2, level + 1)]); if (e.key === 'ArrowDown') snapTo(snaps[Math.max(0, level - 1)]) }}
            className="flex shrink-0 cursor-grab touch-none flex-col items-center px-5 pt-3 pb-2 active:cursor-grabbing">
            <span className="h-1.5 w-10 rounded-full bg-border" />
            <p className="mt-3 flex w-full items-center gap-2 text-left font-strong"><Navigation className="size-4 text-primary" aria-hidden />去哪儿？<span className="ml-auto text-sm font-body text-muted-foreground">{SNAP_NAMES[level]}</span></p>
          </div>
          <div className={cn('min-h-0 flex-1 px-5 pb-6', level === 2 ? 'overflow-y-auto' : 'overflow-hidden')}>
            <div className="space-y-2 rounded-xl bg-muted p-3 text-sm">
              <p className="flex items-center gap-2"><span className="size-2 rounded-full bg-primary" />当前位置 · 静安寺地铁站 2 号口</p>
              <p className="flex items-center gap-2"><MapPin className="size-3.5" aria-hidden />浦东国际机场 T2</p>
            </div>
            <ul className="mt-4 space-y-2">
              {RIDES.map(r => (
                <li key={r.id}><button type="button" aria-pressed={ride === r.id} onClick={() => setRide(r.id)}
                  className={cn('flex w-full items-center gap-3 rounded-xl border-2 p-3 text-left', ride === r.id ? 'border-primary bg-primary/6' : 'border-transparent hover:bg-muted')}>
                  <r.icon className="size-8 text-muted-foreground" aria-hidden />
                  <span className="flex-1"><span className="block font-strong">{r.name}</span><span className="flex items-center gap-1 text-xs text-muted-foreground"><Clock className="size-3" aria-hidden />{r.eta} · {r.seats} 座</span></span>
                  <span className="sr-num text-lg font-strong">¥{r.price}</span>
                </button></li>
              ))}
            </ul>
            <button type="button" onClick={() => setBooked(true)} className="mt-4 w-full rounded-xl bg-primary py-3.5 font-strong text-primary-foreground">{booked ? `已呼叫${R.name} · 司机 ${R.eta}后到达` : `确认呼叫 ${R.name} · ¥${R.price}`}</button>
            <div className="mt-6 space-y-3 text-sm">
              <p className="flex items-center gap-2"><CreditCard className="size-4 text-muted-foreground" aria-hidden />支付方式 · 企业账户</p>
              <p className="flex items-center gap-2"><ShieldCheck className="size-4 text-muted-foreground" aria-hidden />行程分享给紧急联系人</p>
              <p className="flex items-center gap-2"><Star className="size-4 text-muted-foreground" aria-hidden />常用司机优先派单</p>
            </div>
          </div>
        </div>
      </div>

      <aside className="sr-card space-y-4 p-6">
        <p className="font-strong">调参 · 弹簧与档位</p>
        <div className="flex gap-2 text-sm">{snaps.map((s, i) => <button key={i} type="button" onClick={() => snapTo(s)} className={cn('flex-1 rounded-md py-1.5', level === i ? 'bg-foreground text-background' : 'bg-muted')}>{SNAP_NAMES[i]}</button>)}</div>
        <label className="block text-sm">stiffness <span className="sr-num text-muted-foreground">{stiff}</span>
          <input type="range" min={120} max={900} step={20} value={stiff} onChange={e => setStiff(Number(e.target.value))} className="mt-1 w-full accent-primary" /></label>
        <label className="block text-sm">damping <span className="sr-num text-muted-foreground">{damp}</span>
          <input type="range" min={8} max={60} value={damp} onChange={e => setDamp(Number(e.target.value))} className="mt-1 w-full accent-primary" /></label>
        <button type="button" aria-pressed={debug} onClick={() => setDebug(!debug)} className={cn('rounded-full px-3 py-1 text-sm', debug ? 'bg-foreground text-background' : 'bg-muted')}>显示实时数值</button>
        {debug && <dl className="sr-num grid grid-cols-2 gap-2 rounded-lg bg-muted p-3 font-mono text-xs">
          <dt className="text-muted-foreground">可见高度</dt><dd>{Math.round(h)}px</dd>
          <dt className="text-muted-foreground">档位</dt><dd>{snaps.map(s => Math.round(s)).join(' / ')}</dd>
          <dt className="text-muted-foreground">速度</dt><dd>{Math.round(v)}px/s</dd>
          <dt className="text-muted-foreground">弹簧中</dt><dd>{target !== null ? '是' : '否'}</dd>
        </dl>}
        <p className="text-xs text-muted-foreground">桌面宽屏或需要长期并排参考内容时，改用侧栏或对话框。</p>
      </aside>
    </div>
  )
}
