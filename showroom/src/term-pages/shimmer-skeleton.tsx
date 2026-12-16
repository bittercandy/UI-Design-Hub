import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Bookmark, Loader, MessageCircle, Newspaper, RefreshCw, Ruler } from 'lucide-react'
import { useRaf, useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 骨架屏扫光 · Shimmer Skeleton —— 「Pulse 资讯」：与真实内容同尺寸的占位块 + 1.4s 扫光，加载后原位替换不跳动
type Fx = 'shimmer' | 'pulse' | 'static' | 'spinner'
const FX: { id: Fx; label: string }[] = [{ id: 'shimmer', label: '扫光' }, { id: 'pulse', label: '脉冲' }, { id: 'static', label: '静态' }, { id: 'spinner', label: '转圈（对照）' }]
const ARTICLES = [
  { title: '城市更新进入“微改造”时代：老街区如何留住烟火气', src: '城市观察', time: '12 分钟前', tone: 'bg-chart-1', comments: 86 },
  { title: '国产大模型推理成本一年下降九成，应用层迎来窗口期', src: '科技前沿', time: '38 分钟前', tone: 'bg-chart-2', comments: 214 },
  { title: '冬季骑行装备指南：保暖、防风与可见性的平衡', src: '生活方式', time: '1 小时前', tone: 'bg-chart-3', comments: 47 }
]
const PERIOD = 1400

function Sk({ fx, t, className }: { fx: Fx; t: number; className?: string }) {
  const phase = (t % PERIOD) / PERIOD
  return (
    <div aria-hidden className={cn('relative overflow-hidden rounded-md bg-muted', className)} style={fx === 'pulse' ? { opacity: 0.725 + 0.275 * Math.cos(phase * Math.PI * 2) } : undefined}>
      {fx === 'shimmer' && <div className="absolute inset-y-0 left-0 w-full -skew-x-12 bg-background/70 blur-md" style={{ transform: `translateX(${(phase * 2 - 1) * 100}%) scaleX(0.45)` }} />}
    </div>
  )
}

function Card({ a, loading, fx, t }: { a: (typeof ARTICLES)[number]; loading: boolean; fx: Fx; t: number }) {
  return (
    <article className="grid grid-cols-[112px_minmax(0,1fr)] gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-[160px_minmax(0,1fr)]">
      {loading ? <Sk fx={fx} t={t} className="aspect-[4/3] rounded-lg" /> : <div className={cn('aspect-[4/3] rounded-lg', a.tone)} />}
      <div className="flex min-w-0 flex-col gap-2">
        {loading ? <>
          <Sk fx={fx} t={t} className="h-4 w-11/12" />
          <Sk fx={fx} t={t} className="h-4 w-2/3" />
          <Sk fx={fx} t={t} className="mt-auto h-3 w-1/3" />
        </> : <>
          <h3 className="line-clamp-2 min-h-12 font-strong leading-6">{a.title}</h3>
          <p className="mt-auto flex items-center gap-3 text-xs text-muted-foreground">
            <span>{a.src}</span><span>{a.time}</span>
            <span className="ml-auto flex items-center gap-1"><MessageCircle aria-hidden className="size-3.5" />{a.comments}</span>
            <Bookmark aria-hidden className="size-3.5" />
          </p>
        </>}
      </div>
    </article>
  )
}

export default function ShimmerSkeletonPage() {
  const reduced = useReducedMotion()
  const [fx, setFx] = useState<Fx>('shimmer')
  const [latency, setLatency] = useState(1800)
  const [delayShow, setDelayShow] = useState(true)
  const [phase, setPhase] = useState<'idle' | 'wait' | 'loading' | 'done'>('done')
  const [t, setT] = useState(0)
  const [shift, setShift] = useState<Record<Fx, number | null>>({ shimmer: null, pulse: null, static: null, spinner: null })
  const [flashes, setFlashes] = useState(0)
  const feed = useRef<HTMLDivElement>(null)
  const loadingH = useRef(0)
  const timers = useRef<number[]>([])
  const fxAtLoad = useRef<Fx>(fx)
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const effective: Fx = reduced && fx !== 'spinner' ? 'static' : fx

  useRaf(dt => setT(v => v + dt), phase === 'loading' && (effective === 'shimmer' || effective === 'pulse'))
  useEffect(() => () => timers.current.forEach(id => window.clearTimeout(id)), [])
  useLayoutEffect(() => {
    if (phase === 'loading') loadingH.current = feed.current?.offsetHeight ?? 0
    if (phase === 'done' && loadingH.current) {
      const d = Math.abs((feed.current?.offsetHeight ?? 0) - loadingH.current)
      const f = fxAtLoad.current
      setShift(s => ({ ...s, [f]: d }))
      loadingH.current = 0
    }
  }, [phase])

  function load() {
    timers.current.forEach(id => window.clearTimeout(id))
    fxAtLoad.current = fx
    const gate = delayShow ? 200 : 0
    setPhase(gate ? 'wait' : 'loading')
    if (gate) timers.current.push(window.setTimeout(() => setPhase(p => (p === 'wait' ? 'loading' : p)), gate))
    timers.current.push(window.setTimeout(() => {
      if (phaseRef.current === 'loading' && latency < 300) setFlashes(n => n + 1)
      setPhase('done')
    }, latency))
  }

  const loading = phase === 'loading'
  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Newspaper aria-hidden className="size-6 text-primary" />Pulse 资讯
        </div>
        <span className="font-mono text-sm text-muted-foreground">骨架屏扫光 · Shimmer Skeleton</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">translateX(-100% → 100%) · {PERIOD / 1000}s</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">内容还没到，形状先到</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">骨架块与真实标题、封面、元信息逐一同尺寸，扫光暗示“正在加载”；数据回来后原位替换，页面不跳。切到“转圈”对照组，看看布局位移从哪里来。{reduced && ' 已开启“减少动态效果”：扫光与脉冲改为静态。'}</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-muted p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-strong">今日要闻</h2>
            <button type="button" onClick={load} disabled={phase === 'wait' || loading} className="inline-flex items-center gap-2 rounded-md border border-border bg-background px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-60">
              <RefreshCw aria-hidden className="size-4" />刷新
            </button>
          </div>
          <div ref={feed} aria-busy={loading || phase === 'wait'} aria-live="polite" className="grid gap-4">
            {loading && effective === 'spinner' ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card py-8 text-sm text-muted-foreground"><Loader aria-hidden className="size-4" />加载中…</div>
            ) : (
              ARTICLES.map(a => <Card key={a.title} a={a} loading={loading} fx={effective} t={t} />)
            )}
            {loading && <span className="sr-only">正在加载资讯</span>}
          </div>
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <fieldset className="grid gap-2 text-sm">
            <legend className="mb-2">加载占位</legend>
            <div className="grid grid-cols-2 gap-2">
              {FX.map(f => (
                <button key={f.id} type="button" aria-pressed={fx === f.id} onClick={() => setFx(f.id)}
                  className="rounded-md border border-border px-3 py-2 text-left hover:bg-accent aria-pressed:border-primary aria-pressed:text-primary">{f.label}</button>
              ))}
            </div>
          </fieldset>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">模拟加载耗时<span className="font-mono text-primary tabular-nums">{latency} ms</span></span>
            <input type="range" min={100} max={4000} step={100} value={latency} onChange={e => setLatency(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" aria-pressed={delayShow} onClick={() => setDelayShow(!delayShow)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-primary aria-pressed:text-primary">
            超过 200ms 才显示骨架（防闪烁）
          </button>
          <div className="rounded-lg bg-muted p-3">
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><Ruler aria-hidden className="size-4" />替换时的布局位移</p>
            <dl className="mt-2 grid grid-cols-2 gap-1.5 font-mono text-xs">
              {FX.map(f => <div key={f.id} className="contents"><dt>{f.label}</dt><dd className={cn('text-right tabular-nums', (shift[f.id] ?? 0) > 0 ? 'text-destructive' : 'text-success')}>{shift[f.id] == null ? '—' : `${shift[f.id]} px`}</dd></div>)}
              <dt>骨架闪烁</dt><dd className="text-right tabular-nums">{flashes} 次</dd>
            </dl>
          </div>
          <button type="button" onClick={load} disabled={phase === 'wait' || loading} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-60">
            <RefreshCw aria-hidden size={16} />重新加载
          </button>
          <p className="text-sm text-muted-foreground">忌用：加载 &lt; 300ms 时会闪烁；内容结构未知时骨架会与实际不符。</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>::after translateX(-100% → 100%) {PERIOD / 1000}s infinite</span><span>highlight: bg-background/70</span><span>同尺寸占位 · 原位替换</span>
      </footer>
    </main>
  )
}
