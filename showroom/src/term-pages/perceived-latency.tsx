import { useEffect, useRef, useState } from 'react'
import { ChartColumn, FileBarChart, Hourglass, Play, RotateCcw, Timer, Zap } from 'lucide-react'
import { Switch } from '../components/ui/form'
import { useRaf } from '../craft/kit'
import { cn } from '../lib/cn'

// 感知延迟 · Perceived Latency —— 「Ledger 月度报表」：两边真实耗时完全相同，右边用即时反馈、骨架、假进度、乐观占位填满等待
const BARS = [62, 78, 54, 91, 70, 84]
const MONTHS = ['7 月', '8 月', '9 月', '10 月', '11 月', '12 月']
const ESTIMATE = 1600
const ease = (x: number) => 1 - Math.pow(1 - x, 3) // ≈ cubic-bezier(.1,.7,.2,1)

type Tech = 'instant' | 'progress' | 'skeleton' | 'optimistic'
const TECHS: { id: Tech; label: string; hint: string }[] = [
  { id: 'instant', label: '即时反馈', hint: '100ms 内按钮变态' },
  { id: 'progress', label: '先快后慢的假进度', hint: '冲到 88% 后等待' },
  { id: 'skeleton', label: '同尺寸骨架', hint: '预告内容形状' },
  { id: 'optimistic', label: '乐观占位', hint: '已知标题先出 opacity .55' }
]

function Report({ state, techs, p, label }: { state: 'idle' | 'loading' | 'done'; techs: Record<Tech, boolean>; p: number; label: string }) {
  const loading = state === 'loading'
  const sk = loading && techs.skeleton
  const ghost = loading && techs.optimistic
  return (
    <div className="flex min-h-96 flex-col gap-4 rounded-lg border border-border bg-background p-5">
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        {(loading && techs.progress) || (state === 'done' && techs.progress && p > 0) ? <div className="h-full origin-left bg-primary" style={{ transform: `scaleX(${p})` }} /> : null}
      </div>
      {state === 'idle' && <p className="grid flex-1 place-items-center text-sm text-muted-foreground">{label} · 尚未生成</p>}
      {loading && !sk && !ghost && <p className="grid flex-1 place-items-center text-sm text-muted-foreground">{techs.instant ? '正在生成…' : ''}</p>}
      {(state === 'done' || sk || ghost) && (
        <div className={cn('grid gap-4', ghost && 'opacity-55')}>
          <h3 className="font-strong">2026 年下半年营收报表</h3>
          <div className="grid grid-cols-3 gap-3">
            {['营收', '毛利率', '新客'].map((k, i) => (
              <div key={k} className="rounded-md border border-border p-3">
                <p className="text-xs text-muted-foreground">{k}</p>
                {state === 'done' ? <p className="mt-1 font-numeric text-xl font-strong tabular-nums">{['¥4.28M', '41.6%', '1,932'][i]}</p> : <div className="mt-2 h-6 w-3/4 rounded bg-muted" />}
              </div>
            ))}
          </div>
          <div className="flex h-36 gap-3 rounded-md border border-border p-3" role={state === 'done' ? 'img' : undefined} aria-label={state === 'done' ? '近 6 个月营收柱状图' : undefined}>
            {BARS.map((b, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex w-full flex-1 items-end">
                  <div className={cn('w-full rounded-t-sm', state === 'done' ? 'bg-chart-1' : 'bg-muted')} style={{ height: `${state === 'done' ? b : 40 + (i % 2) * 20}%` }} />
                </div>
                <span className="text-xs text-muted-foreground">{MONTHS[i]}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default function PerceivedLatencyPage() {
  const [latency, setLatency] = useState(2400)
  const [techs, setTechs] = useState<Record<Tech, boolean>>({ instant: true, progress: true, skeleton: true, optimistic: false })
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle')
  const [elapsed, setElapsed] = useState(0)
  const [votes, setVotes] = useState({ a: 0, b: 0 })
  const [voted, setVoted] = useState(false)
  const [doneP, setDoneP] = useState(0)
  const timer = useRef(0)
  const t0 = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  useRaf(() => setElapsed(performance.now() - t0.current), state === 'loading')
  useEffect(() => { if (state !== 'done' || doneP === 0) return; const id = window.setTimeout(() => setDoneP(0), 500); return () => window.clearTimeout(id) }, [state, doneP])

  function run() {
    window.clearTimeout(timer.current)
    t0.current = performance.now()
    setElapsed(0)
    setVoted(false)
    setDoneP(0)
    setState('loading')
    timer.current = window.setTimeout(() => { setElapsed(performance.now() - t0.current); setState('done'); setDoneP(1) }, latency)
  }
  const p = state === 'loading' ? 0.88 * ease(Math.min(1, elapsed / ESTIMATE)) : doneP
  const anyFeedback = techs.instant || techs.progress || techs.skeleton || techs.optimistic

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <FileBarChart aria-hidden className="size-6 text-primary" />Ledger 财务分析
        </div>
        <span className="font-mono text-sm text-muted-foreground">感知延迟 · Perceived Latency</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">反馈 ≤ 100ms · 进度 0 → 88% 后等待</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">一样慢，但右边感觉更快</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">点“同时生成”，左右两份报表使用同一个 {latency}ms 的真实请求。左边只是静静地变灰；右边立刻回应，用骨架和先快后慢的进度条占据注意力。生成完后投票：哪边感觉更快？</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={run} disabled={state === 'loading'} className="inline-flex min-h-10 items-center gap-2 rounded-md bg-primary px-5 py-2 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-60">
              <Play aria-hidden className="size-4" />同时生成两份报表
            </button>
            <span className="flex items-center gap-1.5 font-mono text-sm text-muted-foreground tabular-nums"><Timer aria-hidden className="size-4" />{(elapsed / 1000).toFixed(2)} s / {(latency / 1000).toFixed(1)} s</span>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <section aria-label="A 朴素等待" className="grid gap-2">
              <h2 className="flex items-center gap-2 text-sm font-strong"><Hourglass aria-hidden className="size-4 text-muted-foreground" />A · 朴素等待
                <span className="ml-auto font-mono text-xs font-normal text-muted-foreground">首次反馈 {state === 'idle' ? '—' : state === 'done' ? `${latency}ms` : '…'}</span>
              </h2>
              <div className={cn(state === 'loading' && 'opacity-60')}>
                <Report state={state} techs={{ instant: false, progress: false, skeleton: false, optimistic: false }} p={0} label="A" />
              </div>
            </section>
            <section aria-label="B 优化感知" className="grid gap-2">
              <h2 className="flex items-center gap-2 text-sm font-strong"><Zap aria-hidden className="size-4 text-primary" />B · 优化感知
                <span className="ml-auto font-mono text-xs font-normal text-muted-foreground">首次反馈 {state === 'idle' ? '—' : anyFeedback ? '≈16ms' : `${latency}ms`}</span>
              </h2>
              <Report state={state} techs={techs} p={p} label="B" />
            </section>
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-muted px-4 py-3 text-sm" role="group" aria-label="投票">
            <span className="flex-1">{state === 'done' ? (voted ? '谢谢！再换一组技巧试试？' : '哪边感觉更快？') : '生成完成后在这里投票'}</span>
            {(['a', 'b'] as const).map(k => (
              <button key={k} type="button" disabled={state !== 'done' || voted} onClick={() => { setVotes(v => ({ ...v, [k]: v[k] + 1 })); setVoted(true) }}
                className="rounded-md border border-border bg-background px-4 py-1.5 hover:bg-accent disabled:opacity-50">{k === 'a' ? 'A 更快' : 'B 更快'}</button>
            ))}
          </div>
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">真实耗时<span className="font-mono text-primary tabular-nums">{latency} ms</span></span>
            <input type="range" min={100} max={6000} step={100} value={latency} onChange={e => setLatency(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
            {latency < 300 && <span className="text-xs text-warning">低于 300ms 时，骨架与进度条只会一闪而过</span>}
          </label>
          <div className="grid gap-3">
            {TECHS.map(t => (
              <div key={t.id} className="grid gap-0.5">
                <Switch checked={techs[t.id]} onChange={v => setTechs(s => ({ ...s, [t.id]: v }))} label={t.label} />
                <span className="pl-12 text-xs text-muted-foreground">{t.hint}</span>
              </div>
            ))}
          </div>
          <div className="rounded-lg bg-muted p-4">
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><ChartColumn aria-hidden className="size-4" />投票结果</p>
            <p className="mt-1 font-numeric text-2xl font-strong tabular-nums">A {votes.a} : <span className="text-primary">{votes.b} B</span></p>
          </div>
          <button type="button" onClick={() => { setVotes({ a: 0, b: 0 }); setState('idle'); setElapsed(0) }} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90">
            <RotateCcw aria-hidden size={16} />重置实验
          </button>
          <p className="text-sm text-muted-foreground">忌用：真实延迟已低于 100ms 时，额外的加载动画反而显得更慢。</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>progress: 0 → 88% (cubic-bezier(.1,.7,.2,1)) 后等待</span><span>乐观占位 opacity: .55</span><span>反馈应在 100ms 内出现</span>
      </footer>
    </main>
  )
}
