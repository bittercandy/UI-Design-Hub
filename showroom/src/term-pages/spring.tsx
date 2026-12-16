import { useMemo, useRef, useState, type PointerEvent } from 'react'
import { Archive, AlarmClock, GripVertical, Mail, RotateCcw } from 'lucide-react'
import { springStep, useRaf, useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 弹簧动画 · Spring —— 「Driftmail」邮件横滑：拖动卡片松手后由弹簧积分回到最近的锚点，可随时再次抓住打断
const ANCHORS = [
  { x: -200, label: '归档', icon: Archive, tone: 'text-success' },
  { x: 0, label: '收件箱', icon: Mail, tone: 'text-primary' },
  { x: 200, label: '稍后提醒', icon: AlarmClock, tone: 'text-warning' }
]
const PRESETS = [
  { name: '柔和', k: 380, c: 28, m: 1 },
  { name: '灵敏', k: 700, c: 30, m: 1 },
  { name: '弹跳', k: 260, c: 9, m: 1 },
  { name: '沉重', k: 180, c: 40, m: 2.5 }
]

function integrate(x: number, v: number, target: number, dt: number, k: number, c: number, m: number) {
  // 子步长 4ms，避免高刚度时半隐式欧拉发散
  let left = dt
  while (left > 0) {
    const h = Math.min(4, left)
    ;[x, v] = springStep(x, v, target, h, k, c, m)
    left -= h
  }
  return [x, v] as const
}

export default function SpringMail() {
  const reduced = useReducedMotion()
  const [k, setK] = useState(380)
  const [c, setC] = useState(28)
  const [m, setM] = useState(1)
  const [x, setX] = useState(0)
  const [running, setRunning] = useState(false)
  const [target, setTarget] = useState(0)
  const s = useRef({ x: 0, v: 0, target: 0, dragging: false, startX: 0, origin: 0, lastX: 0, lastT: 0 })
  const zeta = c / (2 * Math.sqrt(k * m))
  const kind = zeta < 0.98 ? '欠阻尼 · 有过冲' : zeta <= 1.02 ? '临界阻尼' : '过阻尼 · 缓慢趋近'

  useRaf(dt => {
    const st = s.current
    if (st.dragging) return
    const [nx, nv] = integrate(st.x, st.v, st.target, dt, k, c, m)
    st.x = nx; st.v = nv
    if (Math.abs(nx - st.target) < 0.2 && Math.abs(nv) < 2) { st.x = st.target; st.v = 0; setRunning(false) }
    setX(st.x)
  }, running)

  function release(to: number) {
    const st = s.current
    st.target = to
    setTarget(to)
    if (reduced) { st.x = to; st.v = 0; setX(to); setRunning(false) } else setRunning(true)
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    const st = s.current
    Object.assign(st, { dragging: true, startX: e.clientX, origin: st.x, lastX: e.clientX, lastT: e.timeStamp })
    setRunning(false)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const st = s.current
    if (!st.dragging) return
    const dt = Math.max(1, e.timeStamp - st.lastT)
    st.v = ((e.clientX - st.lastX) / dt) * 1000
    st.lastX = e.clientX; st.lastT = e.timeStamp
    st.x = Math.max(-280, Math.min(280, st.origin + e.clientX - st.startX))
    setX(st.x)
  }
  function up() {
    const st = s.current
    if (!st.dragging) return
    st.dragging = false
    const projected = st.x + st.v * 0.2
    const nearest = ANCHORS.reduce((a, b) => (Math.abs(b.x - projected) < Math.abs(a.x - projected) ? b : a))
    release(nearest.x)
  }
  function kick() {
    const st = s.current
    st.x = st.target > 0 ? st.target - 240 : st.target + 240
    st.v = 0
    setX(st.x)
    release(st.target)
  }

  const curve = useMemo(() => {
    let px = 1, pv = 0
    const pts: string[] = []
    for (let t = 0; t <= 1200; t += 8) {
      pts.push(`${(t / 1200) * 300},${20 + (1 - px) * 90}`)
      ;[px, pv] = integrate(px, pv, 0, 8, k, c, m)
    }
    return pts.join(' ')
  }, [k, c, m])

  const range = (label: string, value: number, set: (n: number) => void, min: number, max: number, step: number, unit = '') => (
    <label className="grid gap-2 text-sm">
      <span className="flex justify-between">{label}<span className="font-mono text-primary tabular-nums">{value}{unit}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => set(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
    </label>
  )

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Mail aria-hidden className="size-6 text-primary" />Driftmail
        </div>
        <span className="font-mono text-sm text-muted-foreground">弹簧动画 · Spring</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">F = −k·x − c·v</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">甩一下邮件，让弹簧把它送回去</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">按住卡片左右拖动并松手：松手速度会被继承，卡片投向最近的锚点。动画途中可以再次抓住——弹簧没有“时长”，随时可打断。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="flex min-w-0 flex-col gap-6">
          <div className="relative flex h-64 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted">
            {ANCHORS.map(a => {
              const Icon = a.icon
              return (
                <div key={a.x} className="absolute flex flex-col items-center gap-2 text-sm text-muted-foreground" style={{ transform: `translateX(${a.x}px)` }}>
                  <Icon aria-hidden className={cn('size-5', target === a.x && a.tone)} />
                  <span className={cn(target === a.x && 'font-strong text-foreground')}>{a.label}</span>
                </div>
              )
            })}
            <div
              role="slider"
              aria-label="邮件卡片位置"
              aria-valuemin={-280}
              aria-valuemax={280}
              aria-valuenow={Math.round(x)}
              tabIndex={0}
              onKeyDown={e => { if (e.key === 'ArrowLeft') release(ANCHORS[Math.max(0, ANCHORS.findIndex(a => a.x === target) - 1)].x); if (e.key === 'ArrowRight') release(ANCHORS[Math.min(2, ANCHORS.findIndex(a => a.x === target) + 1)].x) }}
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
              className="relative z-10 flex w-72 cursor-grab touch-none select-none items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-lg active:cursor-grabbing"
              style={{ transform: `translateX(${x}px) rotate(${x / 40}deg)` }}
            >
              <GripVertical aria-hidden className="size-5 text-muted-foreground" />
              <div className="min-w-0">
                <p className="font-strong">苏禾 · 设计评审纪要</p>
                <p className="truncate text-sm text-muted-foreground">下周二前确认首页改版的三套方向…</p>
              </div>
            </div>
          </div>
          <figure className="rounded-xl border border-border bg-card p-4">
            <figcaption className="mb-2 flex flex-wrap justify-between gap-2 text-sm"><span>阶跃响应（0 → 1200ms）</span><span className="font-mono text-muted-foreground">ζ = c / (2√(k·m)) = {zeta.toFixed(2)} · {kind}</span></figcaption>
            <svg viewBox="0 0 300 130" className="h-40 w-full" aria-hidden>
              <line x1="0" x2="300" y1="110" y2="110" className="stroke-border" strokeDasharray="4 4" />
              <line x1="0" x2="300" y1="20" y2="20" className="stroke-border" />
              <polyline points={curve} fill="none" className="stroke-primary" strokeWidth="2.5" strokeLinejoin="round" />
              <text x="4" y="106" className="fill-muted-foreground text-xs">目标</text>
            </svg>
          </figure>
        </section>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <div role="group" aria-label="预设" className="flex flex-wrap gap-2">
            {PRESETS.map(p => (
              <button key={p.name} type="button" aria-pressed={k === p.k && c === p.c && m === p.m} onClick={() => { setK(p.k); setC(p.c); setM(p.m) }} className="rounded-full border border-border px-3 py-1 text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">{p.name}</button>
            ))}
          </div>
          {range('刚度 stiffness', k, setK, 60, 900, 10)}
          {range('阻尼 damping', c, setC, 4, 70, 1)}
          {range('质量 mass', m, setM, 0.5, 3, 0.1)}
          <button type="button" onClick={kick} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90">
            <RotateCcw aria-hidden size={16} />弹一下
          </button>
          {reduced && <p className="text-sm text-muted-foreground">已开启“减少动态效果”：松手后直接落到锚点。</p>}
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>stiffness {k}</span><span>damping {c}</span><span>mass {m}</span><span>ζ ≈ 0.7 柔和无明显过冲</span><span>忌用：需与视频/进度精确同步的编排</span>
      </footer>
    </main>
  )
}
