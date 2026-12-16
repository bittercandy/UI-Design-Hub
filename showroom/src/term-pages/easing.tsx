import { useState } from 'react'
import { Package, RotateCcw, Truck } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 缓动 · Easing —— 「Parcelwave」物流看板：同样的距离与时长，五条曲线五种手感
type Bez = [number, number, number, number]
const LANES: { name: string; bez: Bez | null; note: string; stroke: string; text: string; bad?: boolean }[] = [
  { name: 'linear', bez: [0, 0, 1, 1], note: '匀速：机械、像在“搬运”而不是“到达”', stroke: 'stroke-chart-5', text: 'text-chart-5', bad: true },
  { name: 'ease-in', bez: [0.42, 0, 1, 1], note: '起步迟缓：入场用它会被感知为卡顿', stroke: 'stroke-destructive', text: 'text-destructive', bad: true },
  { name: 'ease-out', bez: [0.16, 1, 0.3, 1], note: '先快后慢：入场首选，立刻有响应', stroke: 'stroke-primary', text: 'text-primary' },
  { name: 'in-out', bez: [0.65, 0, 0.35, 1], note: '两端柔和：适合屏内位置交换', stroke: 'stroke-chart-2', text: 'text-chart-2' },
  { name: '自定义', bez: null, note: '拖动右侧四个控制点数值', stroke: 'stroke-chart-4', text: 'text-chart-4' }
]
const fmt = (b: Bez) => `cubic-bezier(${b.map(n => +n.toFixed(2)).join(', ')})`

function useReplay() {
  const [on, setOn] = useState(true)
  const replay = () => { setOn(false); requestAnimationFrame(() => requestAnimationFrame(() => setOn(true))) }
  return [on, replay] as const
}

export default function EasingParcel() {
  const reduced = useReducedMotion()
  const [on, replay] = useReplay()
  const [duration, setDuration] = useState(400)
  const [custom, setCustom] = useState<Bez>([0.34, 1.2, 0.64, 1])
  const lanes = LANES.map(l => ({ ...l, curve: l.bez ?? custom }))
  const setPt = (i: number, v: number) => setCustom(c => c.map((n, j) => (j === i ? v : n)) as Bez)

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Package aria-hidden className="size-6 text-primary" />Parcelwave 物流看板
        </div>
        <span className="font-mono text-sm text-muted-foreground">缓动 · Easing</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">同一距离 · 同一时长 {duration}ms</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">五辆车同时出发，到达的感觉却完全不同</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">缓动只改变速度分布，不改变总时长。入场用 ease-out 先快后慢，离场用 ease-in 加速退出。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section aria-label="五条配送线" className="grid min-w-0 content-start gap-4 rounded-xl border border-border bg-card p-4 sm:p-6">
          {lanes.map(l => (
            <div key={l.name} className="grid gap-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span className={cn('font-mono font-strong', l.text)}>{l.name}</span>
                <span className={cn('text-muted-foreground', l.bad && 'text-destructive')}>{l.note}</span>
              </div>
              <div className="relative h-14 overflow-hidden rounded-lg bg-muted">
                <div
                  className="absolute inset-0 transition-transform"
                  style={{
                    transform: on ? 'translateX(calc(100% - 3.5rem))' : 'none',
                    transitionDuration: `${on && !reduced ? duration : 0}ms`,
                    transitionTimingFunction: fmt(l.curve)
                  }}
                >
                  <span className="flex size-14 items-center justify-center rounded-lg bg-card shadow-sm">
                    <Truck aria-hidden className={cn('size-6', l.text)} />
                  </span>
                </div>
              </div>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button type="button" onClick={replay} disabled={reduced} className="inline-flex min-h-10 items-center gap-2 rounded-md bg-primary px-5 py-2 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50">
              <RotateCcw aria-hidden size={16} />同时发车
            </button>
            {reduced && <span className="text-sm text-muted-foreground">已开启“减少动态效果”：车辆直接停在终点。</span>}
          </div>
        </section>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">曲线与参数</h2>
          <svg viewBox="-10 -30 120 160" className="mx-auto h-56 w-full max-w-64" aria-label="五条缓动曲线叠加对比">
            <rect x="0" y="0" width="100" height="100" fill="none" className="stroke-border" />
            {lanes.map(l => {
              const [a, b, c, d] = l.curve
              return <path key={l.name} d={`M0,100 C${a * 100},${100 - b * 100} ${c * 100},${100 - d * 100} 100,0`} fill="none" className={l.stroke} strokeWidth="2" />
            })}
            <text x="0" y="118" className="fill-muted-foreground text-xs">时间 →</text>
          </svg>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">时长<span className="font-mono text-primary tabular-nums">{duration} ms</span></span>
            <input type="range" min={150} max={1500} step={50} value={duration} onChange={e => setDuration(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <fieldset className="grid grid-cols-2 gap-3">
            <legend className="mb-2 text-sm text-muted-foreground">自定义控制点</legend>
            {(['x1', 'y1', 'x2', 'y2'] as const).map((name, i) => (
              <label key={name} className="grid gap-1 text-sm">
                <span className="flex justify-between font-mono">{name}<span className="text-chart-4 tabular-nums">{custom[i].toFixed(2)}</span></span>
                <input type="range" min={i % 2 ? -0.6 : 0} max={i % 2 ? 1.8 : 1} step={0.01} value={custom[i]} onChange={e => setPt(i, e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
              </label>
            ))}
          </fieldset>
          <p className="rounded-lg bg-muted p-3 font-mono text-xs break-all">{fmt(custom)}</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>ease-out: cubic-bezier(0.16, 1, 0.3, 1)</span><span>in-out: cubic-bezier(0.65, 0, 0.35, 1)</span><span>UI 时长 200–400ms</span>
      </footer>
    </main>
  )
}
