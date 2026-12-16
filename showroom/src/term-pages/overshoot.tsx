import { useMemo, useState } from 'react'
import { Activity, Bell, Heart, RotateCcw, TriangleAlert } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 过冲 · Overshoot —— 「Pulse」健身 App 设置页：同一组控件，ease-out 与过冲曲线并排对比
const RANGES = ['日', '周', '月'] as const

function Row({ label, curve, ms, seg, setSeg, on, setOn, liked, setLiked, goal }: {
  label: string; curve: string; ms: number; seg: number; setSeg: (n: number) => void
  on: boolean; setOn: (b: boolean) => void; liked: boolean; setLiked: (b: boolean) => void; goal: number
}) {
  const t = { transitionDuration: `${ms}ms`, transitionTimingFunction: curve }
  return (
    <div className="grid gap-5 rounded-xl border border-border bg-card p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-strong">{label}</h2>
        <span className="truncate font-mono text-xs text-muted-foreground">{curve}</span>
      </div>
      <div role="tablist" aria-label={`${label} 统计周期`} className="relative grid grid-cols-3 rounded-lg bg-muted p-1">
        <span className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-md bg-card shadow-sm transition-transform" style={{ ...t, transform: `translateX(${seg * 100}%)` }} />
        {RANGES.map((r, i) => (
          <button key={r} role="tab" type="button" aria-selected={seg === i} onClick={() => setSeg(i)} className="relative z-10 rounded-md py-2 text-sm aria-selected:font-strong">{r}</button>
        ))}
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="flex items-center gap-2 text-sm"><Bell aria-hidden className="size-4 text-muted-foreground" />训练提醒</span>
        <button type="button" role="switch" aria-checked={on} aria-label={`${label} 训练提醒`} onClick={() => setOn(!on)} className={cn('relative h-7 w-12 rounded-full transition-colors', on ? 'bg-primary' : 'bg-muted')}>
          <span className="absolute top-1 left-1 size-5 rounded-full bg-background shadow-sm transition-transform" style={{ ...t, transform: on ? 'translateX(1.25rem)' : 'none' }} />
        </button>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm">晨跑 5.2 公里 · 林夏</span>
        <button type="button" aria-pressed={liked} aria-label="点赞" onClick={() => setLiked(!liked)} className="rounded-full p-2 hover:bg-accent">
          <Heart aria-hidden className={cn('size-6 transition-transform', liked ? 'fill-destructive text-destructive' : 'text-muted-foreground')} style={{ ...t, transform: `scale(${liked ? 1 : 0.7})` }} />
        </button>
      </div>
      <div className="grid gap-2 text-sm">
        <span className="flex justify-between"><span className="flex items-center gap-1">今日目标<TriangleAlert aria-hidden className="size-3.5 text-warning" /><span className="text-muted-foreground">数据读数</span></span><span className="tabular-nums">{goal}%</span></span>
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full origin-left rounded-full bg-success transition-transform" style={{ ...t, transform: `scaleX(${goal / 100})` }} />
        </div>
      </div>
    </div>
  )
}

export default function OvershootFitness() {
  const reduced = useReducedMotion()
  const [y1, setY1] = useState(1.56)
  const [ms, setMs] = useState(400)
  const [seg, setSeg] = useState(1)
  const [on, setOn] = useState(true)
  const [liked, setLiked] = useState(true)
  const [goal, setGoal] = useState(72)
  const curve = `cubic-bezier(0.34, ${y1.toFixed(2)}, 0.64, 1)`
  const peak = useMemo(() => {
    let max = 0
    for (let s = 0; s <= 1; s += 0.005) max = Math.max(max, 3 * (1 - s) ** 2 * s * y1 + 3 * (1 - s) * s * s + s ** 3)
    return Math.max(0, (max - 1) * 100)
  }, [y1])
  const d = reduced ? 0 : ms

  function replay() {
    setSeg(s => (s + 1) % 3)
    setOn(o => !o)
    setLiked(l => !l)
    setGoal(g => (g === 72 ? 38 : 72))
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Activity aria-hidden className="size-6 text-primary" />Pulse 训练
        </div>
        <span className="font-mono text-sm text-muted-foreground">过冲 · Overshoot</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">冲过头一点，再回到原位</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">开关“咔哒”一下，像有了质量与惯性</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">同样的设置页，左边 ease-out 平稳停下，右边越过终点约 {peak.toFixed(1)}% 再回弹。最下方的进度读数是忌用示范——数据不该“晃”。</p>
      </section>

      <div className="grid flex-1 gap-6 pb-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_320px]">
        <Row label="ease-out" curve="cubic-bezier(0.16, 1, 0.3, 1)" ms={d} {...{ seg, setSeg, on, setOn, liked, setLiked, goal }} />
        <Row label="overshoot" curve={curve} ms={d} {...{ seg, setSeg, on, setOn, liked, setLiked, goal }} />

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">控制点 y1<span className="font-mono text-primary tabular-nums">{y1.toFixed(2)}</span></span>
            <input type="range" min={1} max={2.4} step={0.02} value={y1} onChange={e => setY1(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">时长<span className="font-mono text-primary tabular-nums">{ms} ms</span></span>
            <input type="range" min={200} max={900} step={20} value={ms} onChange={e => setMs(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <div className={cn('rounded-lg p-4 text-sm', peak > 12 ? 'bg-warning text-warning-foreground' : 'bg-muted')}>
            <p className="font-strong">过冲量 ≈ {peak.toFixed(1)}%</p>
            <p className="mt-1">{peak > 12 ? '超过 10%：显得轻浮，像果冻。' : peak < 3 ? '几乎无过冲，接近 ease-out。' : '5–10% 区间：有弹性又不失稳重。'}</p>
          </div>
          <button type="button" onClick={replay} disabled={reduced} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50">
            <RotateCcw aria-hidden size={16} />同时切换全部控件
          </button>
          {reduced && <p className="text-sm text-muted-foreground">已开启“减少动态效果”：控件直接到位，无过冲。</p>}
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>{curve}</span><span>过冲 5–10%</span><span>300–500ms</span><span>忌用：金额读数、高频操作控件</span>
      </footer>
    </main>
  )
}
