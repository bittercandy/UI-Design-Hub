import { useRef, useState, type PointerEvent } from 'react'
import { ArrowDownUp, Bike, RotateCcw } from 'lucide-react'
import { springStep, useRaf, useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 橡皮筋效果 · Rubber Banding —— 「Cadence 骑行记录」：越过边界后位移按阻尼公式递减，松手弹簧回到边界
const RIDES = [
  ['滨江绿道晨骑', 32.4, '1:12'], ['环湖夜骑', 41.8, '1:35'], ['山顶爬坡训练', 18.2, '1:05'], ['通勤 · 去公司', 9.6, '0:28'],
  ['周末长途 · 古镇', 86.3, '3:40'], ['间歇冲刺', 22.0, '0:52'], ['通勤 · 回家', 9.8, '0:31'], ['雨后林道', 27.5, '1:18'],
  ['城市夜景线', 35.1, '1:22'], ['恢复骑', 15.4, '0:45'], ['跨江大桥往返', 44.9, '1:48'], ['早高峰避堵线', 11.2, '0:34']
] as const
const VIEW_H = 420
const ROW_H = 64
const CONTENT_H = RIDES.length * ROW_H
const MIN_Y = VIEW_H - CONTENT_H

const rubber = (d: number, c: number, dim: number) => (1 - 1 / ((d * c) / dim + 1)) * dim

export default function RubberBandingPage() {
  const reduced = useReducedMotion()
  const [c, setC] = useState(0.55)
  const [stiffness, setStiffness] = useState(320)
  const [damping, setDamping] = useState(30)
  const [linear, setLinear] = useState(false)
  const [y, setY] = useState(0)
  const [pull, setPull] = useState(0)
  const [springing, setSpringing] = useState(false)
  const [bounces, setBounces] = useState(0)
  const drag = useRef<{ start: number; base: number } | null>(null)
  const vel = useRef(0)

  const bound = y > 0 ? 0 : y < MIN_Y ? MIN_Y : null
  useRaf(dt => {
    if (bound == null) { setSpringing(false); return }
    const [nx, nv] = springStep(y, vel.current, bound, dt, stiffness, damping)
    vel.current = nv
    if (Math.abs(nx - bound) < 0.4 && Math.abs(nv) < 4) { setY(bound); vel.current = 0; setSpringing(false) }
    else setY(nx)
  }, springing)

  function place(raw: number) {
    if (raw > 0) { setPull(raw); return linear ? raw : rubber(raw, c, VIEW_H) }
    if (raw < MIN_Y) { setPull(MIN_Y - raw); return linear ? raw : MIN_Y - rubber(MIN_Y - raw, c, VIEW_H) }
    setPull(0)
    return raw
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setSpringing(false)
    vel.current = 0
    const base = y > 0 ? (linear ? y : inverse(y)) : y < MIN_Y ? MIN_Y - (linear ? MIN_Y - y : inverse(MIN_Y - y)) : y
    drag.current = { start: e.clientY, base }
  }
  const inverse = (o: number) => { const r = Math.min(0.999, o / VIEW_H); return (VIEW_H * (1 / (1 - r) - 1)) / c }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return
    setY(place(drag.current.base + e.clientY - drag.current.start))
  }
  function up() {
    if (!drag.current) return
    drag.current = null
    setPull(0)
    if (y > 0 || y < MIN_Y) {
      setBounces(b => b + 1)
      if (reduced) setY(y > 0 ? 0 : MIN_Y)
      else setSpringing(true)
    }
  }
  function nudge(dir: 1 | -1) {
    setY(v => Math.max(MIN_Y, Math.min(0, v + dir * ROW_H * 3)))
  }

  // 曲线：手指位移 d（0~VIEW_H）→ 实际偏移
  const W = 300, H = 180
  const pts = (fn: (d: number) => number) => Array.from({ length: 41 }, (_, i) => { const d = (i / 40) * VIEW_H; return `${(d / VIEW_H) * W},${H - (Math.min(fn(d), VIEW_H) / VIEW_H) * H}` }).join(' ')
  const cur = Math.min(pull, VIEW_H)
  const over = y > 0 ? y : y < MIN_Y ? MIN_Y - y : 0

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Bike aria-hidden className="size-6 text-primary" />Cadence 骑行记录
        </div>
        <span className="font-mono text-sm text-muted-foreground">橡皮筋效果 · Rubber Banding</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">offset = (1 − 1 / (d × c / dim + 1)) × dim</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">拉过头了？越拉越费力，松手就弹回</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">在列表上按住上下拖动。到顶或到底后继续拉，位移会按阻尼公式递减——手指走 200px，内容只动几十像素，告诉你“到头了”而不是生硬卡住。松手后由弹簧（stiffness {stiffness}、damping {damping}）带回边界。切换“线性”对比没有阻尼时的廉价感。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 items-start gap-6 rounded-xl border border-border bg-card p-6 md:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <div className="mx-auto w-full max-w-sm">
            <div className="mb-2 flex justify-between font-mono text-xs text-muted-foreground">
              <span>本月 {RIDES.length} 次骑行</span><span className={cn(over > 0 && 'text-primary')}>越界 {over.toFixed(0)}px</span>
            </div>
            <div onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="region" aria-label="骑行列表，可拖动" tabIndex={0}
              onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); nudge(-1) } else if (e.key === 'ArrowUp') { e.preventDefault(); nudge(1) } }}
              className="relative cursor-grab touch-none select-none overflow-hidden rounded-xl border border-border bg-muted active:cursor-grabbing" style={{ height: VIEW_H }}>
              <ul style={{ transform: `translateY(${y}px)` }}>
                {RIDES.map(([name, km, time], i) => (
                  <li key={name} className="flex items-center gap-3 border-b border-border bg-card px-4" style={{ height: ROW_H }}>
                    <span className="grid size-9 place-items-center rounded-full bg-muted font-mono text-xs text-muted-foreground">{String(i + 1).padStart(2, '0')}</span>
                    <span className="flex-1 text-sm font-strong">{name}</span>
                    <span className="text-right font-mono text-xs text-muted-foreground tabular-nums">{km} km<br />{time}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <h2 className="flex items-center gap-2 text-sm font-strong"><ArrowDownUp aria-hidden className="size-4" />阻尼曲线：手指位移 → 实际偏移</h2>
            <svg viewBox={`-8 -8 ${W + 16} ${H + 28}`} className="w-full" role="img" aria-label={`当前系数 c=${c} 的阻尼曲线`}>
              <line x1={0} y1={H} x2={W} y2={H} className="stroke-border" />
              <line x1={0} y1={0} x2={0} y2={H} className="stroke-border" />
              <polyline points={pts(d => d)} className="fill-none stroke-muted-foreground" strokeDasharray="4 4" strokeWidth={1.5} />
              <polyline points={pts(d => rubber(d, c, VIEW_H))} className="fill-none stroke-primary" strokeWidth={2.5} />
              {cur > 0 && <circle cx={(cur / VIEW_H) * W} cy={H - (Math.min(linear ? cur : rubber(cur, c, VIEW_H), VIEW_H) / VIEW_H) * H} r={6} className="fill-primary" />}
              <text x={W} y={H + 18} textAnchor="end" className="fill-muted-foreground font-mono text-xs">手指 {VIEW_H}px</text>
              <text x={W - 4} y={(1 - rubber(VIEW_H, c, VIEW_H) / VIEW_H) * H - 6} textAnchor="end" className="fill-primary font-mono text-xs">c = {c}</text>
            </svg>
            <dl className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-3 font-mono text-xs">
              <dt>手指越界</dt><dd className="text-right tabular-nums">{pull.toFixed(0)} px</dd>
              <dt>实际越界</dt><dd className="text-right text-primary tabular-nums">{over.toFixed(0)} px</dd>
              <dt>阻尼比</dt><dd className="text-right tabular-nums">{pull > 0 ? `${Math.round((over / pull) * 100)}%` : '—'}</dd>
              <dt>回弹次数</dt><dd className="text-right tabular-nums">{bounces}</dd>
            </dl>
          </div>
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">阻尼系数 c<span className="font-mono text-primary tabular-nums">{c.toFixed(2)}</span></span>
            <input type="range" min={0.15} max={1.2} step={0.05} value={c} onChange={e => setC(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">弹簧刚度 stiffness<span className="font-mono text-primary tabular-nums">{stiffness}</span></span>
            <input type="range" min={80} max={800} step={20} value={stiffness} onChange={e => setStiffness(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">阻尼 damping<span className="font-mono text-primary tabular-nums">{damping}</span></span>
            <input type="range" min={6} max={60} step={2} value={damping} onChange={e => setDamping(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" aria-pressed={linear} onClick={() => setLinear(!linear)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-destructive aria-pressed:text-destructive">对比：线性越界（无阻尼）</button>
          <button type="button" onClick={() => { setC(0.55); setStiffness(320); setDamping(30); setLinear(false); setY(0) }} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90">
            <RotateCcw aria-hidden size={16} />恢复推荐参数
          </button>
          <p className="text-sm text-muted-foreground">忌用：有明确硬边界语义（如进度、音量）的控件不该“拉过头”。</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>c: {c.toFixed(2)}</span><span>dim: {VIEW_H}px</span><span>spring: stiffness {stiffness}, damping {damping}</span><span>touch-action: none</span>
      </footer>
    </main>
  )
}
