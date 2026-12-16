import { useRef, useState, type PointerEvent } from 'react'
import { ArrowRight, Building2, Eye, Moon, Ruler } from 'lucide-react'
import { useRaf, useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// clip-path 遮罩微交互 · Clip-Path Reveal —— 「Lumen Studio」建筑事务所：指针所到之处，白天线稿揭开为夜景渲染
const TOWERS = [
  { x: 60, y: 150, w: 120, h: 210 },
  { x: 200, y: 60, w: 150, h: 300 },
  { x: 370, y: 120, w: 110, h: 240 },
  { x: 500, y: 190, w: 140, h: 170 }
]
const WINDOWS = TOWERS.flatMap((t, ti) => {
  const out: { x: number; y: number; lit: boolean }[] = []
  for (let r = 0; r < Math.floor((t.h - 30) / 28); r++)
    for (let c = 0; c < Math.floor((t.w - 20) / 26); c++)
      out.push({ x: t.x + 14 + c * 26, y: t.y + 16 + r * 28, lit: (r * 7 + c * 3 + ti * 5) % 4 !== 0 })
  return out
})

function Scene({ night }: { night: boolean }) {
  return (
    <svg viewBox="0 0 700 400" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full" aria-hidden>
      {!night && Array.from({ length: 15 }, (_, i) => <line key={i} x1={i * 50} x2={i * 50} y1="0" y2="400" className="stroke-border" strokeDasharray="2 6" />)}
      {night && <circle cx="600" cy="70" r="26" className="fill-warning" opacity="0.9" />}
      <line x1="0" x2="700" y1="360" y2="360" className={night ? 'stroke-muted-foreground' : 'stroke-foreground'} strokeWidth="2" />
      {TOWERS.map((t, i) => (
        <rect key={i} x={t.x} y={t.y} width={t.w} height={t.h} className={night ? 'fill-card stroke-border' : 'fill-none stroke-foreground'} strokeWidth="1.5" strokeDasharray={night ? undefined : '6 3'} />
      ))}
      {WINDOWS.map((w, i) => (
        <rect key={i} x={w.x} y={w.y} width="14" height="16" className={night ? (w.lit ? 'fill-warning' : 'fill-muted') : 'fill-none stroke-muted-foreground'} strokeWidth="0.8" />
      ))}
    </svg>
  )
}

export default function ClipPathStudio() {
  const reduced = useReducedMotion()
  const [mode, setMode] = useState<'circle' | 'inset'>('circle')
  const [radius, setRadius] = useState(140)
  const [ms, setMs] = useState(360)
  const [pos, setPos] = useState({ x: 50, y: 50, px: 0 })
  const [target, setTarget] = useState(0)
  const [r, setR] = useState(0)
  const [full, setFull] = useState(false)
  const [hover, setHover] = useState<number | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const goal = full ? 1400 : target

  useRaf(dt => setR(v => {
    const k = 1 - Math.exp(-dt / (ms / 3))
    const n = v + (goal - v) * k
    return Math.abs(goal - n) < 0.5 ? goal : n
  }), !reduced && Math.abs(goal - r) > 0.5)

  const shown = reduced ? goal : r
  function move(e: PointerEvent<HTMLDivElement>) {
    const b = e.currentTarget.getBoundingClientRect()
    setPos({ x: ((e.clientX - b.left) / b.width) * 100, y: ((e.clientY - b.top) / b.height) * 100, px: e.clientX - b.left })
  }
  const clip = mode === 'circle'
    ? `circle(${shown.toFixed(1)}px at ${pos.x.toFixed(1)}% ${pos.y.toFixed(1)}%)`
    : `inset(0 ${full ? 0 : target ? (100 - pos.x).toFixed(1) : 100}% 0 0)`

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Building2 aria-hidden className="size-6 text-primary" />Lumen Studio 建筑事务所
        </div>
        <span className="font-mono text-sm text-muted-foreground">clip-path 遮罩微交互 · Clip-Path Reveal</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">项目 07 · 河岸综合体</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">把指针移上去，线稿在你脚下亮起来</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">上层夜景被 clip-path 裁剪成一个跟随指针的圆，下层是白天的结构线稿。离开时半径收回到 0，两层图像永远对齐。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="flex min-w-0 flex-col gap-5">
          <div
            ref={box}
            onPointerEnter={() => setTarget(radius)}
            onPointerMove={move}
            onPointerLeave={() => setTarget(0)}
            className="relative aspect-video cursor-crosshair overflow-hidden rounded-xl border border-border bg-muted"
          >
            <Scene night={false} />
            <span className="absolute top-4 left-4 inline-flex items-center gap-1 rounded-md bg-background px-2 py-1 text-xs"><Ruler aria-hidden className="size-3" />结构线稿 · 白天</span>
            <div className="absolute inset-0 bg-foreground text-background" style={{ clipPath: clip, transition: mode === 'inset' && !reduced ? `clip-path ${ms}ms cubic-bezier(0.16, 1, 0.3, 1)` : 'none' }}>
              <Scene night />
              <span className="absolute top-4 right-4 inline-flex items-center gap-1 rounded-md bg-background px-2 py-1 text-xs text-foreground"><Moon aria-hidden className="size-3" />夜景渲染 · 20:40</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            {['查看完整案例', '预约到访工作室'].map((label, i) => (
              <button
                key={label}
                type="button"
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                className="relative overflow-hidden rounded-md border border-foreground px-6 py-3 font-strong"
              >
                <span className="inline-flex items-center gap-2">{label}<ArrowRight aria-hidden className="size-4" /></span>
                <span aria-hidden className="absolute inset-0 inline-flex items-center justify-center gap-2 bg-foreground text-background" style={{ clipPath: hover === i ? 'inset(0)' : 'inset(0 100% 0 0)', transition: reduced ? 'none' : `clip-path ${ms}ms cubic-bezier(0.16, 1, 0.3, 1)` }}>
                  {label}<ArrowRight className="size-4" />
                </span>
              </button>
            ))}
          </div>
        </section>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <div role="group" aria-label="裁剪形状" className="flex gap-2">
            <button type="button" aria-pressed={mode === 'circle'} onClick={() => setMode('circle')} className="flex-1 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">circle() 聚光</button>
            <button type="button" aria-pressed={mode === 'inset'} onClick={() => setMode('inset')} className="flex-1 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">inset() 擦除</button>
          </div>
          <label className={cn('grid gap-2 text-sm', mode === 'inset' && 'opacity-50')}>
            <span className="flex justify-between">揭示半径<span className="font-mono text-primary tabular-nums">{radius} px</span></span>
            <input type="range" min={40} max={280} step={10} value={radius} disabled={mode === 'inset'} onChange={e => setRadius(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">过渡时长<span className="font-mono text-primary tabular-nums">{ms} ms</span></span>
            <input type="range" min={120} max={900} step={20} value={ms} onChange={e => setMs(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" aria-pressed={full} onClick={() => setFull(!full)} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background"><Eye aria-hidden className="size-4" />{full ? '收起夜景' : '一键揭示全部（键盘可用）'}</button>
          <p className="mt-auto text-sm text-muted-foreground">忌用：承载大段可读文本的区域——裁剪边缘会切断阅读。{reduced && ' 已开启“减少动态效果”：半径直接跳变，无过渡。'}</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>clip-path: {clip}</span><span>半径过渡 {ms}ms</span><span>inset(0 100% 0 0) → inset(0)</span>
      </footer>
    </main>
  )
}
