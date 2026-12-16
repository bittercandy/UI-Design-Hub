import { useRef, useState, type UIEvent } from 'react'
import { ArrowDown, Film, Smartphone } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 滚动逐帧控制 · Scroll Scrubbing —— 「Fold X」折叠屏发布页：滚动进度量化为帧号，向下正放展开，向上倒放合上
const COUNTS = [12, 24, 48]
const CAPTIONS = [
  { at: 0, title: '合上，是一部手机', body: '6.3 英寸外屏，单手就能回消息。' },
  { at: 0.3, title: '轻轻一掰', body: '水滴铰链 120 个零件，开合 40 万次无折痕。' },
  { at: 0.55, title: '半开，就是支架', body: '任意角度悬停，视频通话不用再找东西靠着。' },
  { at: 0.85, title: '展开，是一块大屏', body: '7.8 英寸内屏，两个应用并排也不局促。' }
]

function Phone({ t }: { t: number }) {
  const hinge = 200, W = 92, H = 184
  const xEnd = hinge - W * Math.cos(Math.PI * t)
  const grow = H * (1 + 0.12 * Math.sin(Math.PI * t))
  const back = xEnd < hinge
  const screen = Math.max(0, Math.min(1, (t - 0.5) / 0.35))
  const shift = 46 * (1 - t)
  const right = `${hinge},${150 - H / 2} ${xEnd.toFixed(1)},${(150 - grow / 2).toFixed(1)} ${xEnd.toFixed(1)},${(150 + grow / 2).toFixed(1)} ${hinge},${150 + H / 2}`
  return (
    <svg viewBox="0 0 400 300" className="h-full w-full" role="img" aria-label={`折叠屏展开 ${Math.round(t * 100)}%`}>
      <ellipse cx="200" cy="262" rx={70 + 60 * t} ry="8" className="fill-shade-soft" />
      <g transform={`translate(${shift.toFixed(1)} 0)`}>
        <rect x={hinge - W} y={150 - H / 2} width={W} height={H} rx="10" className="fill-card stroke-border" strokeWidth="2" />
        <rect x={hinge - W + 6} y={150 - H / 2 + 6} width={W - 6} height={H - 12} rx="6" className="fill-primary" opacity={screen} />
        <polygon points={right} className={back ? 'fill-foreground' : 'fill-card stroke-border'} strokeWidth="2" strokeLinejoin="round" />
        {back && Math.abs(xEnd - hinge) > 20 && <circle cx={(hinge + xEnd) / 2 - (hinge - xEnd) * 0.25} cy={150 - H / 2 + 22} r="7" className="fill-muted-foreground" />}
        {!back && <polygon points={right} className="fill-primary" opacity={screen} />}
        <line x1={hinge} x2={hinge} y1={150 - H / 2} y2={150 + H / 2} className="stroke-muted-foreground" strokeWidth="2" />
        {screen > 0.95 && <text x={hinge} y="128" textAnchor="middle" className="fill-primary-foreground font-mono text-2xl">09:41</text>}
      </g>
    </svg>
  )
}

export default function ScrollScrubbingFold() {
  const reduced = useReducedMotion()
  const [n, setN] = useState(24)
  const [smooth, setSmooth] = useState(false)
  const [frame, setFrame] = useState(0)
  const [p, setP] = useState(0)
  const draws = useRef(0)
  const box = useRef<HTMLDivElement>(null)

  function onScroll(e: UIEvent<HTMLDivElement>) {
    const el = e.currentTarget
    const pp = el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight)
    const f = Math.max(0, Math.min(n - 1, Math.floor(pp * n)))
    if (smooth) setP(pp)
    if (f !== frame) setFrame(f)
  }
  const t = reduced ? (frame >= n / 2 ? 1 : 0) : smooth ? p : frame / (n - 1)
  draws.current++
  const cap = [...CAPTIONS].reverse().find(c => t >= c.at) ?? CAPTIONS[0]
  const go = (f: number) => {
    const el = box.current
    if (el) el.scrollTo({ top: ((f + 0.5) / n) * (el.scrollHeight - el.clientHeight), behavior: 'auto' })
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Smartphone aria-hidden className="size-6 text-primary" />FOLD X
        </div>
        <span className="font-mono text-sm text-muted-foreground">滚动逐帧控制 · Scroll Scrubbing</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">frame = clamp(floor(p × {n}), 0, {n - 1})</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">滚轮就是进度条：往下展开，往上合上</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">容器内容高 400%，舞台吸附在顶部。滚动进度被量化为 {n} 帧之一，只有帧号变化时才重绘——停在任何位置，画面都定格在那一帧。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div ref={box} onScroll={onScroll} tabIndex={0} aria-label="折叠屏展开演示，滚动控制" className="relative h-svh max-h-160 min-w-0 overflow-y-auto rounded-xl border border-border bg-muted">
          <div style={{ height: '400%' }}>
            <div className="sticky top-0 grid h-1/4 grid-rows-[auto_minmax(0,1fr)_auto] gap-2 p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-heading text-2xl font-strong tracking-tight sm:text-3xl">{cap.title}</p>
                  <p className="mt-1 text-muted-foreground">{cap.body}</p>
                </div>
                <span className="rounded-md bg-foreground px-2 py-1 font-mono text-xs text-background tabular-nums">{smooth ? `t ${t.toFixed(3)}` : `F ${String(frame + 1).padStart(2, '0')}/${n}`}</span>
              </div>
              <Phone t={t} />
              <div className="flex gap-0.5" aria-label="帧条">
                {Array.from({ length: n }, (_, i) => (
                  <button key={i} type="button" aria-label={`跳到第 ${i + 1} 帧`} onClick={() => go(i)} className={cn('h-3 flex-1 rounded-sm', i === frame ? 'bg-primary' : i < frame ? 'bg-muted-foreground' : 'bg-border')} />
                ))}
              </div>
            </div>
          </div>
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <p className="flex items-center gap-2 rounded-lg bg-muted p-3 text-sm"><ArrowDown aria-hidden className="size-4 text-primary" />在左侧画框内滚动</p>
          <div role="group" aria-label="序列帧数" className="flex gap-2">
            {COUNTS.map(c => <button key={c} type="button" aria-pressed={n === c} onClick={() => { setN(c); setFrame(f => Math.min(c - 1, Math.round((f / n) * c))) }} className="flex-1 rounded-md border border-border px-2 py-2 font-mono text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">{c} 帧</button>)}
          </div>
          <button type="button" aria-pressed={smooth} onClick={() => setSmooth(!smooth)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">{smooth ? '连续插值（每次滚动都重绘）' : '逐帧量化（仅帧号变化时重绘）'}</button>
          <dl className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-3 font-mono text-xs">
            <dt>当前帧</dt><dd className="text-right tabular-nums">{frame + 1} / {n}</dd>
            <dt>组件渲染次数</dt><dd className="text-right text-primary tabular-nums">{draws.current}</dd>
          </dl>
          <p className="mt-auto flex gap-2 text-sm text-muted-foreground"><Film aria-hidden className="size-4 shrink-0" />忌用：帧资源很重的移动端页面，或用户需要快速跳过内容时。{reduced && ' 已开启“减少动态效果”：只显示合上与展开两个关键帧。'}</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>frame = clamp(floor(p × {n}), 0, {n - 1})</span><span>容器内容高 400%，sticky 舞台高 25%</span><span>仅帧号变化时重绘</span>
      </footer>
    </main>
  )
}
