import { useMemo, useState } from 'react'
import { Circle, Heart, RotateCcw, Square, Star, Hexagon } from 'lucide-react'
import { useRaf, useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 变形 · Morphing —— 「Forma」品牌发布页：四条产品线的标识在同一轮廓间连续变形
type Pt = [number, number]
const C = 100
const circle = (): Pt[] => Array.from({ length: 241 }, (_, k) => { const a = -Math.PI / 2 + (k / 240) * Math.PI * 2; return [C + 80 * Math.cos(a), C + 80 * Math.sin(a)] })
const square = (): Pt[] => [[100, 25], [175, 25], [175, 175], [25, 175], [25, 25], [100, 25]]
const star = (): Pt[] => Array.from({ length: 11 }, (_, k) => { const a = -Math.PI / 2 + (k * Math.PI) / 5; const r = k % 2 ? 36 : 88; return [C + r * Math.cos(a), C + 4 + r * Math.sin(a)] })
const heart = (): Pt[] => Array.from({ length: 241 }, (_, k) => {
  const t = (k / 240) * Math.PI * 2
  return [C + 5 * 16 * Math.sin(t) ** 3, C - 8 - 5 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]
})
const SHAPES = [
  { name: 'Forma Core', note: '基础版 · 圆', icon: Circle, build: circle, tone: 'fill-primary' },
  { name: 'Forma Grid', note: '团队版 · 方', icon: Square, build: square, tone: 'fill-chart-2' },
  { name: 'Forma Spark', note: '创作者版 · 星', icon: Star, build: star, tone: 'fill-chart-4' },
  { name: 'Forma Care', note: '公益计划 · 心', icon: Heart, build: heart, tone: 'fill-chart-5' }
]

/** 等弧长重采样：从第 0 个点（正上方）开始顺时针取 n 个点 */
function resample(src: Pt[], n: number): Pt[] {
  const acc = [0]
  for (let i = 1; i < src.length; i++) acc.push(acc[i - 1] + Math.hypot(src[i][0] - src[i - 1][0], src[i][1] - src[i - 1][1]))
  const total = acc[acc.length - 1]
  const out: Pt[] = []
  let j = 1
  for (let k = 0; k < n; k++) {
    const d = (k / n) * total
    while (j < acc.length - 1 && acc[j] < d) j++
    const seg = acc[j] - acc[j - 1] || 1
    const f = (d - acc[j - 1]) / seg
    out.push([src[j - 1][0] + (src[j][0] - src[j - 1][0]) * f, src[j - 1][1] + (src[j][1] - src[j - 1][1]) * f])
  }
  return out
}
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

export default function MorphingBrand() {
  const reduced = useReducedMotion()
  const [n, setN] = useState(96)
  const [duration, setDuration] = useState(650)
  const [to, setTo] = useState(0)
  const [prev, setPrev] = useState(3)
  const [from, setFrom] = useState<Pt[] | null>(null)
  const [t, setT] = useState(1)
  const [dots, setDots] = useState(false)
  const [misalign, setMisalign] = useState(false)
  const shapes = useMemo(() => SHAPES.map(s => resample(s.build(), n)), [n])
  const target = misalign && to % 2 ? [...shapes[to].slice(Math.floor(n / 3)), ...shapes[to].slice(0, Math.floor(n / 3))] : shapes[to]
  const src = from && from.length === n ? from : target
  const e = ease(t)
  const pts = src.map((p, i): Pt => [p[0] + (target[i][0] - p[0]) * e, p[1] + (target[i][1] - p[1]) * e])
  const d = `M${pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('L')}Z`

  useRaf(dt => setT(v => Math.min(1, v + dt / duration)), t < 1)

  function go(i: number) {
    if (i === to && t >= 1) return
    setFrom(pts)
    setPrev(to)
    setTo(i)
    setT(reduced ? 1 : 0)
  }
  function replay() {
    setFrom(shapes[prev])
    setT(reduced ? 1 : 0)
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Hexagon aria-hidden className="size-6 text-primary" />FORMA
        </div>
        <span className="font-mono text-sm text-muted-foreground">变形 · Morphing</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">2027 产品线发布</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">一个标识，四种形态，轮廓连续流动</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">每个形状都被重采样为 {n} 个等弧长点，起点统一在正上方、顺时针排列，再逐点插值。点数太少会棱角化，起点错位会让轮廓扭成麻花。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="grid min-w-0 gap-6 rounded-xl border border-border bg-card p-6 md:grid-cols-[minmax(0,1fr)_220px]">
          <div className="grid place-items-center rounded-lg bg-muted p-6">
            <svg viewBox="0 0 200 200" className="aspect-square w-full max-w-96" role="img" aria-label={`当前标识：${SHAPES[to].name}`}>
              <path d={d} className={cn('transition-colors duration-500', SHAPES[to].tone)} />
              {dots && pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={i === 0 ? 3.5 : 1.6} className={i === 0 ? 'fill-destructive' : 'fill-foreground'} />)}
            </svg>
          </div>
          <div role="tablist" aria-label="产品线" className="grid content-center gap-2">
            {SHAPES.map((s, i) => {
              const Icon = s.icon
              return (
                <button key={s.name} role="tab" type="button" aria-selected={to === i} onClick={() => go(i)} className="flex items-center gap-3 rounded-lg border border-border p-3 text-left hover:bg-accent aria-selected:border-primary aria-selected:bg-secondary aria-selected:text-secondary-foreground">
                  <Icon aria-hidden className="size-5 shrink-0" />
                  <span><span className="block font-strong">{s.name}</span><span className="text-sm text-muted-foreground">{s.note}</span></span>
                </button>
              )
            })}
          </div>
        </section>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">重采样点数 N<span className="font-mono text-primary tabular-nums">{n}</span></span>
            <input type="range" min={6} max={160} step={2} value={n} onChange={e => setN(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">时长<span className="font-mono text-primary tabular-nums">{duration} ms</span></span>
            <input type="range" min={250} max={2000} step={50} value={duration} onChange={e => setDuration(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" aria-pressed={dots} onClick={() => setDots(!dots)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">显示采样点（红点为起点）</button>
          <button type="button" aria-pressed={misalign} onClick={() => setMisalign(!misalign)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-destructive aria-pressed:text-destructive">起点错位 1/3 圈（忌用示范）</button>
          <button type="button" onClick={replay} disabled={reduced} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50">
            <RotateCcw aria-hidden size={16} />重播 {SHAPES[prev].note.slice(-1)} → {SHAPES[to].note.slice(-1)}
          </button>
          {reduced && <p className="text-sm text-muted-foreground">已开启“减少动态效果”：直接切换到目标形状。</p>}
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>N = {n} 等弧长重采样</span><span>d = lerp(A, B, easeInOut(t))</span><span>{duration}ms</span><span>带洞或差异过大的形状改用交叉淡化</span>
      </footer>
    </main>
  )
}
