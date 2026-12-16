import { useEffect, useRef, useState } from 'react'
import { CircleAlert, Clock, Heart, Loader, RefreshCw, RotateCcw, Send, Sparkles, Zap } from 'lucide-react'
import { cn } from '../lib/cn'

// 乐观 UI · Optimistic UI —— 「Moments 动态」：点赞 / 任务勾选 / 发评论 先按成功更新界面，失败时回滚到服务端确认状态
interface Req { id: number; side: '乐观' | '保守'; what: string; result: 'pending' | 'ok' | 'fail' | 'stale'; ms: number }
interface Comment { id: number; text: string; state: 'sending' | 'ok' | 'fail' }
const TASKS = ['整理发布说明', '回复设计评审意见', '更新依赖安全补丁']

type Server = (what: string, side: Req['side']) => Promise<{ ok: boolean; done: (r: Req['result']) => void }>

function Panel({ side, server, optimistic }: { side: Req['side']; server: Server; optimistic: boolean }) {
  const [liked, setLiked] = useState(false)
  const [likes, setLikes] = useState(128)
  const confirmed = useRef({ liked: false, likes: 128 })
  const [busy, setBusy] = useState<Record<string, boolean>>({})
  const [done, setDone] = useState([false, true, false])
  const confirmedDone = useRef([false, true, false])
  const [error, setError] = useState<string | null>(null)
  const seq = useRef<Record<string, number>>({})
  const [comments, setComments] = useState<Comment[]>([{ id: 0, text: '这张构图太棒了！', state: 'ok' }])
  const [draft, setDraft] = useState('')
  const cid = useRef(1)
  const [firstFeedback, setFirstFeedback] = useState<number | null>(null)

  async function mutate(key: string, apply: () => void, commit: () => void, rollback: () => void, label: string) {
    const t0 = performance.now()
    const n = (seq.current[key] = (seq.current[key] ?? 0) + 1)
    if (optimistic) { apply(); setFirstFeedback(Math.round(performance.now() - t0)) }
    else setBusy(b => ({ ...b, [key]: true }))
    const res = await server(label, side)
    const latest = seq.current[key] === n
    if (!optimistic) {
      setBusy(b => ({ ...b, [key]: false }))
      setFirstFeedback(Math.round(performance.now() - t0))
      if (res.ok) { apply(); commit() } else setError(`「${label}」失败，界面未改变`)
      res.done(res.ok ? 'ok' : 'fail')
      return
    }
    if (!latest) { res.done('stale'); return } // 仅最新请求可回滚 / 提交
    if (res.ok) { commit(); res.done('ok') }
    else { rollback(); setError(`「${label}」失败，已回滚到服务端状态`); res.done('fail') }
  }

  function toggleLike() {
    if (busy.like) return
    const next = !liked
    const nextCount = likes + (next ? 1 : -1)
    mutate('like', () => { setLiked(next); setLikes(nextCount) }, () => { confirmed.current = { liked: next, likes: nextCount } },
      () => { setLiked(confirmed.current.liked); setLikes(confirmed.current.likes) }, next ? '点赞' : '取消点赞')
  }
  function toggleTask(i: number) {
    const key = `task${i}`
    if (busy[key]) return
    const next = !done[i]
    mutate(key, () => setDone(d => d.map((v, j) => (j === i ? next : v))), () => { confirmedDone.current = confirmedDone.current.map((v, j) => (j === i ? next : v)) },
      () => setDone(d => d.map((v, j) => (j === i ? confirmedDone.current[i] : v))), `${next ? '完成' : '重开'}：${TASKS[i]}`)
  }
  async function send(text: string, retryId?: number) {
    if (!text.trim()) return
    const id = retryId ?? cid.current++
    setDraft('')
    if (optimistic) setComments(c => (retryId != null ? c.map(x => (x.id === id ? { ...x, state: 'sending' } : x)) : [...c, { id, text, state: 'sending' }]))
    else setBusy(b => ({ ...b, send: true }))
    const res = await server('发送评论', side)
    res.done(res.ok ? 'ok' : 'fail')
    if (optimistic) setComments(c => c.map(x => (x.id === id ? { ...x, state: res.ok ? 'ok' : 'fail' } : x)))
    else {
      setBusy(b => ({ ...b, send: false }))
      if (res.ok) setComments(c => [...c, { id, text, state: 'ok' }])
      else { setDraft(text); setError('评论发送失败，内容已放回输入框') }
    }
  }

  useEffect(() => { if (!error) return; const t = window.setTimeout(() => setError(null), 3200); return () => window.clearTimeout(t) }, [error])

  return (
    <section aria-label={`${side}更新`} className={cn('flex flex-col gap-4 rounded-xl border bg-card p-5', optimistic ? 'border-primary' : 'border-border')}>
      <h2 className="flex items-center gap-2 font-strong">
        {optimistic ? <Zap aria-hidden className="size-5 text-primary" /> : <Clock aria-hidden className="size-5 text-muted-foreground" />}
        {optimistic ? '乐观更新：先改界面' : '保守更新：等服务端确认'}
        <span className="ml-auto font-mono text-xs font-normal text-muted-foreground">首次反馈 {firstFeedback == null ? '—' : `${firstFeedback}ms`}</span>
      </h2>

      <article className="rounded-lg border border-border bg-background p-4">
        <div className="aspect-video rounded-md bg-chart-2" aria-hidden />
        <div className="mt-3 flex items-center gap-3">
          <button type="button" onClick={toggleLike} aria-pressed={liked} disabled={busy.like}
            className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm hover:bg-accent aria-pressed:border-destructive aria-pressed:text-destructive disabled:opacity-60">
            {busy.like ? <Loader aria-hidden className="size-4" /> : <Heart aria-hidden className={cn('size-4', liked && 'fill-destructive')} />}
            <span className="tabular-nums">{likes}</span>
          </button>
          <span className="text-sm text-muted-foreground">海边的第一缕光 · 林夏</span>
        </div>
      </article>

      <ul className="grid gap-1.5" aria-label="待办">
        {TASKS.map((t, i) => (
          <li key={t}>
            <button type="button" role="checkbox" aria-checked={done[i]} onClick={() => toggleTask(i)} disabled={busy[`task${i}`]}
              className="flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent disabled:opacity-60">
              <span className={cn('grid size-4 place-items-center rounded-sm border', done[i] ? 'border-primary bg-primary' : 'border-input')} aria-hidden>
                {done[i] && <span className="size-1.5 rounded-full bg-primary-foreground" />}
              </span>
              <span className={cn('flex-1', done[i] && 'text-muted-foreground line-through')}>{t}</span>
              {busy[`task${i}`] && <span className="font-mono text-xs text-muted-foreground">保存中…</span>}
            </button>
          </li>
        ))}
      </ul>

      <div className="grid gap-2">
        <ul className="grid gap-1.5 text-sm" aria-live="polite">
          {comments.map(c => (
            <li key={c.id} className={cn('flex items-center gap-2 rounded-md bg-muted px-3 py-2', c.state === 'sending' && 'opacity-55', c.state === 'fail' && 'border border-destructive')}>
              <span className="flex-1">{c.text}</span>
              {c.state === 'sending' && <span className="font-mono text-xs text-muted-foreground">发送中</span>}
              {c.state === 'fail' && <button type="button" onClick={() => send(c.text, c.id)} className="inline-flex items-center gap-1 text-xs text-destructive hover:underline"><RefreshCw aria-hidden className="size-3" />重试</button>}
            </li>
          ))}
        </ul>
        <form className="flex gap-2" onSubmit={e => { e.preventDefault(); send(draft) }}>
          <input value={draft} onChange={e => setDraft(e.currentTarget.value)} placeholder="写评论…" aria-label={`${side}：写评论`} disabled={busy.send}
            className="h-control-md min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" />
          <button type="submit" disabled={busy.send || !draft.trim()} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 text-sm text-primary-foreground hover:opacity-90 disabled:opacity-50">
            {busy.send ? <Loader aria-hidden className="size-4" /> : <Send aria-hidden className="size-4" />}发送
          </button>
        </form>
      </div>
      <p role="status" className={cn('flex min-h-9 items-center gap-2 rounded-md px-3 text-sm', error ? 'bg-destructive text-destructive-foreground' : 'text-muted-foreground')}>
        {error ? <><CircleAlert aria-hidden className="size-4" />{error}</> : '一切正常'}
      </p>
    </section>
  )
}

export default function OptimisticUiPage() {
  const [latency, setLatency] = useState(900)
  const [failRate, setFailRate] = useState(20)
  const [forceFail, setForceFail] = useState(false)
  const [reqs, setReqs] = useState<Req[]>([])
  const rid = useRef(1)
  const cfg = useRef({ latency, failRate, forceFail })
  cfg.current = { latency, failRate, forceFail }
  const timers = useRef(new Set<number>())
  useEffect(() => () => timers.current.forEach(t => window.clearTimeout(t)), [])

  const server: Server = (what, side) => new Promise(resolve => {
    const id = rid.current++
    const ms = Math.round(cfg.current.latency * (0.7 + Math.random() * 0.6))
    const fail = cfg.current.forceFail || Math.random() * 100 < cfg.current.failRate
    if (cfg.current.forceFail) setForceFail(false)
    setReqs(r => [{ id, side, what, result: 'pending' as const, ms }, ...r].slice(0, 8))
    const t = window.setTimeout(() => {
      timers.current.delete(t)
      resolve({ ok: !fail, done: result => setReqs(r => r.map(x => (x.id === id ? { ...x, result } : x))) })
    }, ms)
    timers.current.add(t)
  })

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Sparkles aria-hidden className="size-6 text-primary" />Moments 动态
        </div>
        <span className="font-mono text-sm text-muted-foreground">乐观 UI · Optimistic UI</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">apply(next) → request → ok ? commit : rollback(serverState)</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">先相信会成功，失败了再体面地退回</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">同一个后端、同样 {latency}ms 左右的延迟、{failRate}% 失败率。左边点下去瞬间变红，请求在后台跑；失败就回滚到服务端最后确认的状态并提示。右边每次都要转圈等待。快速连点时，只有最新一次请求有权提交或回滚，旧响应一律忽略。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-6 md:grid-cols-2">
          <Panel side="乐观" server={server} optimistic />
          <Panel side="保守" server={server} optimistic={false} />
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">服务端延迟<span className="font-mono text-primary tabular-nums">{latency} ms</span></span>
            <input type="range" min={200} max={3000} step={100} value={latency} onChange={e => setLatency(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">失败率<span className="font-mono text-primary tabular-nums">{failRate}%</span></span>
            <input type="range" min={0} max={80} step={5} value={failRate} onChange={e => setFailRate(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" aria-pressed={forceFail} onClick={() => setForceFail(!forceFail)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-destructive aria-pressed:text-destructive">下一次请求必定失败</button>
          <div>
            <h3 className="text-sm font-strong">请求日志</h3>
            <ol className="mt-2 grid gap-1 font-mono text-xs" aria-live="polite">
              {reqs.length ? reqs.map(r => (
                <li key={r.id} className="flex items-center gap-2 rounded-md bg-muted px-2 py-1.5">
                  <span className="text-muted-foreground">{r.id}</span><span>{r.side}</span><span className="flex-1 truncate">{r.what}</span>
                  <span className={cn(r.result === 'ok' && 'text-success', r.result === 'fail' && 'text-destructive', (r.result === 'pending' || r.result === 'stale') && 'text-muted-foreground')}>
                    {{ pending: '进行中', ok: '成功', fail: '失败', stale: '过期忽略' }[r.result]}
                  </span>
                  <span className="text-muted-foreground tabular-nums">{r.ms}ms</span>
                </li>
              )) : <li className="text-muted-foreground">还没有请求</li>}
            </ol>
          </div>
          <button type="button" onClick={() => setReqs([])} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90">
            <RotateCcw aria-hidden size={16} />清空日志
          </button>
          <p className="text-sm text-muted-foreground">忌用：支付、删除账号等失败代价高或成功率低的操作，应等服务端确认。</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>apply(next) → request → ok ? commit : rollback</span><span>仅最新请求可回滚</span><span>乐观占位 opacity: .55</span><span>失败 toast 提示</span>
      </footer>
    </main>
  )
}
