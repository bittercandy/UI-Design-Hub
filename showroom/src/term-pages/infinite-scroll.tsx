import { useEffect, useRef, useState } from 'react'
import { CircleAlert, Heart, LayoutGrid, Loader, RefreshCw, RotateCcw } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 无限滚动 · Infinite Scroll —— 「Pixelhaus」作品流：底部哨兵进入视口即加载下一页，直到没有更多
const TITLES = ['晨雾里的渡口', '旧城门的猫', '霓虹雨夜', '盐田日落', '山顶信号塔', '退潮后的贝壳', '地铁末班车', '雪后的操场', '菜市场早八点', '屋顶花园', '夜航的灯', '风筝节']
const AUTHORS = ['林夏', '陆遥', '许多', '苏禾', '陈默', '温言', '周远', '夏至']
const TONES = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5', 'bg-chart-6', 'bg-chart-7', 'bg-chart-8']
const RATIOS = ['aspect-square', 'aspect-[4/5]', 'aspect-video']
const MAX_PAGES = 4

const item = (i: number) => ({
  id: i,
  title: TITLES[(i * 5) % TITLES.length],
  author: AUTHORS[(i * 3) % AUTHORS.length],
  likes: 40 + ((i * 97) % 900),
  tone: TONES[i % TONES.length],
  ratio: RATIOS[(i * 7) % RATIOS.length]
})

export default function InfiniteFeed() {
  const reduced = useReducedMotion()
  const [size, setSize] = useState(6)
  const [latency, setLatency] = useState(900)
  const [margin, setMargin] = useState(24)
  const [fail, setFail] = useState(false)
  const [pages, setPages] = useState(1)
  const [count, setCount] = useState(6)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [loads, setLoads] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const sentinel = useRef<HTMLDivElement>(null)
  const timer = useRef(0)
  const done = pages >= MAX_PAGES

  function load() {
    setLoading(true)
    setError(false)
    timer.current = window.setTimeout(() => {
      setLoading(false)
      setLoads(n => n + 1)
      if (fail) { setError(true); setFail(false); return }
      setPages(p => p + 1)
      setCount(c => c + size)
    }, latency)
  }
  const loadRef = useRef(load)
  loadRef.current = load

  useEffect(() => () => window.clearTimeout(timer.current), [])
  useEffect(() => {
    const el = sentinel.current
    if (!el || loading || done || error) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); loadRef.current() } }, { root: box.current, rootMargin: `0px 0px ${margin}px 0px` })
    io.observe(el)
    return () => io.disconnect()
  }, [loading, done, error, margin])

  function reset() {
    window.clearTimeout(timer.current)
    box.current?.scrollTo({ top: 0 })
    setPages(1); setCount(size); setLoading(false); setError(false); setLoads(0)
  }
  const items = Array.from({ length: count }, (_, i) => item(i))

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <LayoutGrid aria-hidden className="size-6 text-primary" />Pixelhaus 摄影社区
        </div>
        <span className="font-mono text-sm text-muted-foreground">无限滚动 · Infinite Scroll</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">IntersectionObserver · 底部哨兵</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">滑到底，下一页已经在路上</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">列表末尾放一个看不见的哨兵；它距离视口底部 {margin}px 以内时就开始请求下一页，加载中显示骨架屏，{MAX_PAGES} 页之后明确告诉你“没有更多了”。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div ref={box} tabIndex={0} aria-label="作品流，可滚动" aria-busy={loading} className="h-svh max-h-160 min-w-0 overflow-y-auto rounded-xl border border-border bg-muted p-4">
          <ul className="columns-2 gap-4 xl:columns-3">
            {items.map(it => (
              <li key={it.id} className="mb-4 break-inside-avoid rounded-xl border border-border bg-card p-3">
                <div className={cn('rounded-lg', it.tone, it.ratio)} />
                <p className="mt-3 font-strong">{it.title}</p>
                <p className="mt-1 flex items-center justify-between text-sm text-muted-foreground">
                  <span>{it.author} · 第 {Math.floor(it.id / size) + 1} 页</span>
                  <span className="flex items-center gap-1 tabular-nums"><Heart aria-hidden className="size-3.5" />{it.likes}</span>
                </p>
              </li>
            ))}
            {loading && Array.from({ length: Math.min(size, 3) }, (_, i) => (
              <li key={`sk${i}`} aria-hidden className="mb-4 break-inside-avoid rounded-xl border border-border bg-card p-3">
                <div className="aspect-[4/3] rounded-lg bg-muted" />
                <div className="mt-3 h-4 w-2/3 rounded bg-muted" />
                <div className="mt-2 h-3 w-1/3 rounded bg-muted" />
              </li>
            ))}
          </ul>
          <div ref={sentinel} className="h-px" />
          <div className="flex min-h-16 items-center justify-center gap-2 py-4 text-sm text-muted-foreground" role="status">
            {loading && <><Loader aria-hidden className="size-4" />正在加载第 {pages + 1} 页…</>}
            {error && <><CircleAlert aria-hidden className="size-4 text-destructive" /><span className="text-destructive">加载失败</span><button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-3 py-1 text-foreground hover:bg-accent"><RefreshCw aria-hidden className="size-3.5" />重试</button></>}
            {done && !loading && <span>没有更多了 · 共 {count} 张作品</span>}
          </div>
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <dl className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-3 font-mono text-xs">
            <dt>已加载页</dt><dd className="text-right text-primary tabular-nums">{pages} / {MAX_PAGES}</dd>
            <dt>作品数</dt><dd className="text-right tabular-nums">{count}</dd>
            <dt>触发请求</dt><dd className="text-right tabular-nums">{loads} 次</dd>
          </dl>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">预加载距离 rootMargin<span className="font-mono text-primary tabular-nums">{margin} px</span></span>
            <input type="range" min={0} max={400} step={8} value={margin} onChange={e => setMargin(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">模拟网络延迟<span className="font-mono text-primary tabular-nums">{latency} ms</span></span>
            <input type="range" min={150} max={3000} step={50} value={latency} onChange={e => setLatency(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">pageSize<span className="font-mono text-primary tabular-nums">{size}</span></span>
            <input type="range" min={3} max={12} step={3} value={size} onChange={e => setSize(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" aria-pressed={fail} onClick={() => setFail(!fail)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-destructive aria-pressed:text-destructive">下一次请求模拟失败</button>
          <button type="button" onClick={reset} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90">
            <RotateCcw aria-hidden size={16} />清空并从第 1 页开始
          </button>
          <p className="text-sm text-muted-foreground">忌用：需要页脚、回访定位或明确检索目标的结果页，宜用分页。{reduced && ' 已开启“减少动态效果”：不影响加载逻辑。'}</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>rootMargin: "0px 0px {margin}px 0px"</span><span>pageSize: {size}</span><span>maxPages: {MAX_PAGES}</span><span>加载中显示骨架屏</span>
      </footer>
    </main>
  )
}
