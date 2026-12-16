import { useEffect, useRef, useState } from 'react'
import { Gauge, Keyboard, RotateCcw, Search, TriangleAlert, Wand2 } from 'lucide-react'
import { cn } from '../lib/cn'

// 防抖 · Debounce —— 「Lumen 搜索」请求实验室：同一串按键同时喂给 无防抖 / 防抖 / 节流 三条通道，对比请求量与错乱结果
type Lane = 'raw' | 'debounce' | 'throttle'
const LANES: { id: Lane; label: string; note: string; dot: string }[] = [
  { id: 'raw', label: '无防抖', note: '每次按键都请求', dot: 'bg-destructive' },
  { id: 'debounce', label: '防抖 debounce', note: '停手满延迟才请求一次', dot: 'bg-primary' },
  { id: 'throttle', label: '节流 throttle', note: '每个间隔最多一次', dot: 'bg-chart-3' }
]
const WINDOW = 8000
const PHRASES = ['react hooks 教程', 'vite 插件开发', 'css 容器查询']
const hits = (q: string) => (q ? [...q].reduce((s, c) => s + c.charCodeAt(0), 0) % 97 + 3 : 0)
const zero = (): Record<Lane, number> => ({ raw: 0, debounce: 0, throttle: 0 })

export default function DebouncePage() {
  const [value, setValue] = useState('')
  const [delay, setDelay] = useState(300)
  const [latency, setLatency] = useState(450)
  const [events, setEvents] = useState<{ lane: Lane | 'key'; t: number; id: number }[]>([])
  const [now, setNow] = useState(0)
  const [counts, setCounts] = useState(zero)
  const [stale, setStale] = useState(zero)
  const [results, setResults] = useState<Record<Lane, string>>({ raw: '', debounce: '', throttle: '' })
  const [typing, setTyping] = useState(false)
  const latest = useRef('')
  const seq = useRef(0)
  const timers = useRef(new Set<number>())
  const deb = useRef(0)
  const thr = useRef({ last: -Infinity, trailing: 0 })
  const cfg = useRef({ delay, latency })
  cfg.current = { delay, latency }

  useEffect(() => () => { timers.current.forEach(id => window.clearTimeout(id)) }, [])
  useEffect(() => {
    if (!events.length) return
    const last = events[events.length - 1].t
    const id = window.setInterval(() => {
      const n = performance.now()
      setNow(n)
      if (n - last > WINDOW) window.clearInterval(id)
    }, 100)
    return () => window.clearInterval(id)
  }, [events])

  function later(fn: () => void, ms: number) {
    const id = window.setTimeout(() => { timers.current.delete(id); fn() }, ms)
    timers.current.add(id)
    return id
  }
  function log(lane: Lane | 'key') {
    const t = performance.now()
    setNow(t)
    setEvents(ev => [...ev.filter(e => t - e.t < WINDOW), { lane, t, id: seq.current++ }])
  }
  function request(lane: Lane, q: string) {
    log(lane)
    setCounts(c => ({ ...c, [lane]: c[lane] + 1 }))
    const ms = cfg.current.latency * (0.5 + Math.random())
    later(() => {
      setResults(r => ({ ...r, [lane]: q }))
      if (q !== latest.current) setStale(s => ({ ...s, [lane]: s[lane] + 1 }))
    }, ms)
  }
  function input(v: string) {
    setValue(v)
    latest.current = v
    log('key')
    request('raw', v)
    window.clearTimeout(deb.current)
    timers.current.delete(deb.current)
    deb.current = later(() => request('debounce', latest.current), cfg.current.delay)
    const t = performance.now(), th = thr.current
    if (t - th.last >= cfg.current.delay) { th.last = t; request('throttle', v) }
    else if (!th.trailing) th.trailing = later(() => { th.trailing = 0; th.last = performance.now(); request('throttle', latest.current) }, th.last + cfg.current.delay - t)
  }
  function autoType() {
    const phrase = PHRASES[seq.current % PHRASES.length]
    setTyping(true)
    input('')
    let at = 0
    const step = () => {
      at++
      input(phrase.slice(0, at))
      if (at < phrase.length) later(step, 70 + Math.random() * 150)
      else setTyping(false)
    }
    later(step, 200)
  }
  function reset() {
    timers.current.forEach(id => window.clearTimeout(id))
    timers.current.clear()
    thr.current = { last: -Infinity, trailing: 0 }
    setTyping(false); setValue(''); latest.current = ''; setEvents([]); setCounts(zero()); setStale(zero()); setResults({ raw: '', debounce: '', throttle: '' })
  }

  const saved = counts.raw ? Math.round((1 - counts.debounce / counts.raw) * 100) : 0
  const keys = events.filter(e => e.lane === 'key')
  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Search aria-hidden className="size-6 text-primary" />Lumen 站内搜索 · 请求实验室
        </div>
        <span className="font-mono text-sm text-muted-foreground">防抖 · Debounce</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">clearTimeout(t) · t = setTimeout(fn, {delay})</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">打字时别打扰服务器</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">同一串按键同时喂给三条通道。无防抖每敲一个字就发一次请求，响应还可能乱序回来，把旧结果盖在新输入上；防抖只在你停手 {delay}ms 后发一次；节流则保证连续输入时每 {delay}ms 至少刷新一次。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-6 rounded-xl border border-border bg-card p-6">
          <div className="flex flex-wrap gap-3">
            <label className="flex min-w-64 flex-1 items-center gap-3 rounded-lg border border-input bg-background px-4 focus-within:ring-2 focus-within:ring-ring">
              <Keyboard aria-hidden className="size-5 text-muted-foreground" />
              <span className="sr-only">搜索关键词</span>
              <input value={value} onChange={e => input(e.currentTarget.value)} disabled={typing} placeholder="在这里快速打字…" className="h-control-lg flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground" />
            </label>
            <button type="button" onClick={autoType} disabled={typing} className="inline-flex items-center gap-2 rounded-lg border border-border px-4 text-sm hover:bg-accent disabled:opacity-50">
              <Wand2 aria-hidden className="size-4" />{typing ? '自动输入中…' : '模拟连续打字'}
            </button>
          </div>

          <div className="rounded-lg border border-border bg-muted p-4">
            <p className="mb-3 flex justify-between font-mono text-xs text-muted-foreground"><span>最近 {WINDOW / 1000} 秒时间轴</span><span>现在</span></p>
            <div className="grid gap-3">
              {[{ id: 'key' as const, label: '按键', dot: 'bg-foreground' }, ...LANES].map(l => (
                <div key={l.id} className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-3">
                  <span className="text-xs text-muted-foreground">{l.label}</span>
                  <div className="relative h-6 rounded-md bg-background">
                    {(l.id === 'key' ? keys : events.filter(e => e.lane === l.id)).map(e => {
                      const x = 100 - ((now - e.t) / WINDOW) * 100
                      return x < 0 ? null : <span key={e.id} aria-hidden className={cn('absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full', l.dot)} style={{ left: `${Math.min(100, x)}%` }} />
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {LANES.map(l => {
              const off = results[l.id] !== value
              return (
                <section key={l.id} aria-label={l.label} className={cn('flex flex-col gap-3 rounded-lg border p-4', l.id === 'debounce' ? 'border-primary' : 'border-border')}>
                  <h2 className="flex items-center gap-2 font-strong"><span className={cn('size-2.5 rounded-full', l.dot)} />{l.label}</h2>
                  <p className="text-xs text-muted-foreground">{l.note}</p>
                  <p className="font-numeric text-4xl font-strong tabular-nums">{counts[l.id]}<span className="ml-1 text-sm font-normal text-muted-foreground">次请求</span></p>
                  <p className={cn('rounded-md px-3 py-2 text-sm', off && results[l.id] ? 'bg-warning text-warning-foreground' : 'bg-muted')} aria-live="polite">
                    {results[l.id] ? <>展示「{results[l.id]}」· {hits(results[l.id])} 条</> : '等待输入'}
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><TriangleAlert aria-hidden className="size-3.5" />过期结果覆盖 {stale[l.id]} 次</p>
                </section>
              )
            })}
          </div>
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <div className="rounded-lg bg-muted p-4">
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><Gauge aria-hidden className="size-4" />防抖节省请求</p>
            <p className="mt-1 font-numeric text-4xl font-strong text-primary tabular-nums">{saved}%</p>
          </div>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">延迟 delay<span className="font-mono text-primary tabular-nums">{delay} ms</span></span>
            <input type="range" min={50} max={1000} step={25} value={delay} onChange={e => setDelay(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
            <span className="text-xs text-muted-foreground">搜索推荐 250–400ms</span>
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">模拟服务端耗时<span className="font-mono text-primary tabular-nums">{latency} ms ± 50%</span></span>
            <input type="range" min={100} max={1500} step={50} value={latency} onChange={e => setLatency(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" onClick={reset} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90">
            <RotateCcw aria-hidden size={16} />清空计数与时间轴
          </button>
          <p className="text-sm text-muted-foreground">忌用：需要实时连续反馈（拖动、滚动跟随）时用节流 throttle 而非防抖。</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>delay: {delay}ms</span><span>clearTimeout(t); t = setTimeout(fn, delay)</span><span>卸载时 clearTimeout</span><span>throttle: leading + trailing</span>
      </footer>
    </main>
  )
}
