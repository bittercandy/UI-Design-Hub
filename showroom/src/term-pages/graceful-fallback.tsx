import { useEffect, useState } from 'react'
import { AlertTriangle, CloudOff, History, RefreshCw } from 'lucide-react'

const modes = ['超时', '服务异常', '正常']
const question = '周六的工作坊在哪里签到？'
const schedule = ['签到 · 09:30 一楼服务台', '装帧课 · 10:00 二楼工坊', '交流会 · 14:00 中庭']
type Status = 'idle' | 'loading' | 'timeout' | 'error' | 'success'

export default function GracefulFallback() {
  const [mode, setMode] = useState(0)
  const [status, setStatus] = useState<Status>('idle')
  const [input, setInput] = useState(question)
  const [sent, setSent] = useState('')
  const [retries, setRetries] = useState(0)
  const [manual, setManual] = useState(false)
  const busy = status === 'loading'
  const failed = status === 'error' || status === 'timeout'

  useEffect(() => {
    if (status !== 'loading') return
    const timer = window.setTimeout(() => {
      setStatus(mode === 0 ? 'timeout' : mode === 1 ? 'error' : 'success')
    }, mode === 0 ? 2500 : 700)
    return () => window.clearTimeout(timer)
  }, [status, mode])

  function submit(retry: boolean) {
    if (busy || !input.trim()) return
    setSent(input.trim())
    setRetries(retry ? retries + 1 : 0)
    setManual(false)
    setStatus('loading')
  }
  const match = sent.includes('签到') ? schedule[0] : sent.includes('装帧') ? schedule[1] : sent.includes('交流') ? schedule[2] : null

  return (
    <main className="mx-auto flex min-h-full w-full max-w-screen-2xl flex-col gap-6 bg-background px-4 pb-8 text-foreground sm:px-8 lg:gap-9 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading font-strong tracking-tight">
          <CloudOff className="size-6 text-primary" aria-hidden />访客服务 / 应急模式
        </div>
        <span className="font-mono text-sm text-muted-foreground">本地模拟 · AGENT / 08</span>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl font-strong tracking-tight sm:text-4xl">查询开放日安排</h1>
          <p className="mt-2 leading-relaxed text-muted-foreground">先模拟一次请求失败，再切换为正常并重试。原问题会保留，也可直接翻阅离线日程。</p>
        </div>
        <span className="font-mono text-sm">重试 {retries} 次</span>
      </div>
      <div className="grid flex-1 items-stretch gap-5 lg:grid-cols-3">
        <aside className="flex min-w-0 flex-col gap-5 rounded-xl border border-border bg-card p-5 sm:p-7">
          <h2 className="text-xl font-strong">模拟服务状态</h2>
          {modes.map((label, i) => <button key={label} disabled={busy} onClick={() => setMode(i)}
            aria-pressed={mode === i} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50 aria-pressed:border-primary aria-pressed:bg-primary/10">{label}</button>)}
          <p className="mt-auto text-sm text-muted-foreground">等待上限 2.5 秒。缓存只匹配原始签到问题，其他问题保留人工查询入口。</p>
        </aside>
        <section className="flex min-w-0 flex-col gap-5 lg:col-span-2">
          <form className="grid gap-3" onSubmit={e => { e.preventDefault(); submit(false) }}>
            <label className="grid gap-3 font-strong">想了解什么？
              <textarea className="w-full rounded-md border border-input bg-background p-3 text-foreground focus-visible:ring-2 focus-visible:ring-ring font-body" rows={3} readOnly={busy} value={input}
                onChange={e => { setInput(e.target.value); setStatus('idle'); setRetries(0); setManual(false) }} />
            </label>
            <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50 justify-self-end" disabled={busy || !input.trim()}>{busy ? '查询中…' : '查询日程'}</button>
          </form>
          <div className="flex flex-1 flex-col gap-4 rounded-xl bg-muted p-5" aria-live="polite">
            {status === 'idle' && <p>试试询问签到、装帧课或交流会。</p>}
            {busy && <p>正在连接现场服务…</p>}
            {status === 'success' && <>
              <h2 className="font-strong">已连接 · 最新安排</h2>
              <p>{match ?? '未匹配到活动，请在下方日程中核对。'}</p>
            </>}
            {failed && <>
              <div className="flex items-center gap-3 rounded-md bg-warning/15 p-4">
                <AlertTriangle className="shrink-0" />{status === 'timeout' ? '等待超过 2.5 秒' : '服务暂时不可用 · 503'}，问题已保留。
              </div>
              {sent === question ? <>
                <h2 className="flex items-center gap-2 font-strong"><History size={17} />缓存副本 · 周五 18:00</h2>
                <p>旧安排为 09:30 在入口处签到。现场位置可能有变，请核对最新日程。</p>
              </> : <p>没有匹配此问题的缓存。</p>}
              <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50 self-start" onClick={() => submit(true)}><RefreshCw size={16} />重试</button>
            </>}
            <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50 mt-auto self-start" aria-expanded={manual} onClick={() => setManual(!manual)}>
              {manual ? '收起日程' : '手动查看离线日程'}
            </button>
            {manual && <ul className="grid gap-2 border-t border-border pt-4">{schedule.map(item => <li key={item}>{item}</li>)}</ul>}
          </div>
        </section>
      </div>
    </main>
  )
}
