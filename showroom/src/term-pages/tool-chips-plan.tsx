import { useEffect, useState } from 'react'
import { CheckCircle2, Circle, CircleAlert, Clock, ListChecks, RotateCcw } from 'lucide-react'

const plan = [
  ['收集报名表', 'forms.read', '读取到 36 份报名记录'],
  ['按邮箱去重', 'table.unique', '合并 4 条重复记录，剩余 32 人'],
  ['匹配可用场地', 'rooms.lookup', '找到可容纳 40 人的二楼阅览室'],
  ['生成签到表', 'sheet.create', '签到表已生成，共 32 行']
]
const labels = { todo: '待执行', running: '执行中', ok: '完成', fail: '失败' }
const icons = { todo: Circle, running: Clock, ok: CheckCircle2, fail: CircleAlert }

export default function ToolPlan() {
  const [durations, setDurations] = useState<number[]>([])
  const [running, setRunning] = useState(false)
  const [failed, setFailed] = useState<number | null>(null)
  const [simulate, setSimulate] = useState(true)
  const [retried, setRetried] = useState(false)
  const step = durations.length
  const done = step === plan.length

  useEffect(() => {
    if (!running) return
    const started = performance.now()
    const timer = window.setTimeout(() => {
      const ms = Math.round(performance.now() - started)
      if (simulate && step === 2 && !retried) {
        setFailed(ms)
        setRunning(false)
      } else {
        setDurations(prev => [...prev, ms])
        if (step + 1 === plan.length) setRunning(false)
      }
    }, 700 + 120 * step)
    return () => window.clearTimeout(timer)
  }, [step, running, retried, simulate])

  function reset() {
    setRunning(false)
    setDurations([])
    setFailed(null)
    setRetried(false)
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-screen-2xl flex-col gap-6 bg-background px-4 pb-8 text-foreground sm:px-8 lg:gap-9 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading font-strong tracking-tight">
          <ListChecks className="size-6 text-primary" aria-hidden />活动助理 / 计划
        </div>
        <span className="font-mono text-sm text-muted-foreground">本地模拟 · AGENT / 04</span>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl font-strong tracking-tight sm:text-4xl">准备读书会签到表</h1>
          <p className="mt-2 leading-relaxed text-muted-foreground">检查执行顺序后启动。可模拟场地查询失败，重试时保留前两步的结果。</p>
        </div>
        <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={reset}><RotateCcw size={16} />重置</button>
      </div>
      <div className="grid flex-1 items-stretch gap-5 lg:grid-cols-3">
        <ol className="divide-y divide-border border-y border-border lg:col-span-2">
          {plan.map(([title, tool, result], i) => {
            const state = i < step ? 'ok' : i !== step ? 'todo' : failed !== null ? 'fail' : running ? 'running' : 'todo'
            const Icon = icons[state]
            const duration = durations[i] ?? (state === 'fail' ? failed : null)
            return (
              <li key={tool} className="flex gap-4 py-6" aria-current={state === 'running' ? 'step' : undefined}>
                <Icon className={state === 'fail' ? 'text-destructive' : state === 'todo' ? 'text-muted-foreground' : 'text-primary'} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-strong">{title}</h2>
                    <span className="rounded-full bg-muted px-3 py-1 font-mono text-xs">{tool} · {labels[state]} {duration !== null && `${duration} ms`}</span>
                  </div>
                  {state === 'ok' && <p className="mt-2 text-muted-foreground">{result}</p>}
                  {state === 'fail' && <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive/10 p-3">
                    <span role="alert">503 · 场地服务暂时不可用</span>
                    <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => { setFailed(null); setRetried(true); setRunning(true) }}>重试此步</button>
                  </div>}
                </div>
              </li>
            )
          })}
        </ol>
        <aside className="flex min-w-0 flex-col gap-5 rounded-xl border border-border bg-card p-5 sm:p-7">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">执行进度</p>
          <p role="status" className="text-3xl font-strong">{step} / {plan.length}</p>
          <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full origin-left bg-primary motion-safe:transition-transform" style={{ transform: `scaleX(${step / plan.length})` }} /></div>
          <label className="flex items-center gap-2"><input type="checkbox" className="accent-primary" checked={simulate} disabled={running || step > 0}
            onChange={e => setSimulate(e.target.checked)} />首次查询模拟失败</label>
          <p className="text-sm text-muted-foreground">{done ? '二楼阅览室 · 32 人 · 余 8 席' : failed !== null ? '等待重试，已完成的结果会保留。' : running ? plan[step][0] : '计划尚未执行'}</p>
          <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50 mt-auto" disabled={running || failed !== null}
            onClick={() => { if (done) reset(); setRunning(true) }}>{done ? '再执行一次' : running ? '执行中' : '开始执行'}</button>
        </aside>
      </div>
    </main>
  )
}
