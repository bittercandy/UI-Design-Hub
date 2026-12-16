import { useCallback, useEffect, useRef, useState } from 'react'
import { Archive, Inbox, Mail, Pause, RotateCcw, Trash2, Undo2 } from 'lucide-react'
import { Button } from '../components/ui/button'
import { Kbd } from '../components/ui/misc'
import { Dialog } from '../components/ui/overlay'
import { useRaf } from '../craft/kit'
import { cn } from '../lib/cn'

// 撤销模式 · Undo Pattern —— 「Postbox 收件箱」：删除立即从列表消失但延迟真正提交，倒计时 toast 内可撤销
interface MailItem { id: number; from: string; subject: string; time: string }
const MAILS: MailItem[] = [
  { id: 1, from: '财务部 · 周岚', subject: '11 月差旅报销已到账', time: '09:42' },
  { id: 2, from: 'GitHub', subject: '[atlas] PR #482 需要你的评审', time: '09:15' },
  { id: 3, from: '产品周会', subject: '会议纪要：Q1 路线图调整', time: '昨天' },
  { id: 4, from: '设计组 · 陆遥', subject: '图标库 v3 定稿，请查收', time: '昨天' },
  { id: 5, from: '航旅出行', subject: '您的值机已完成 · CA1859', time: '周一' },
  { id: 6, from: '人事 · 温言', subject: '年度体检预约开放通知', time: '周一' },
  { id: 7, from: '订阅周刊', subject: '本周前端精选：CSS 锚点定位', time: '12/08' }
]
interface Pending { mail: MailItem; index: number; remain: number }

export default function UndoPatternPage() {
  const [mode, setMode] = useState<'undo' | 'confirm'>('undo')
  const [windowMs, setWindowMs] = useState(5000)
  const [mails, setMails] = useState(MAILS)
  const [pending, setPending] = useState<Pending | null>(null)
  const [paused, setPaused] = useState(false)
  const [asking, setAsking] = useState<MailItem | null>(null)
  const [trash, setTrash] = useState<MailItem[]>([])
  const [stats, setStats] = useState({ undone: 0, clicks: 0 })

  useRaf(dt => setPending(p => (p ? { ...p, remain: p.remain - dt } : p)), !!pending && !paused)
  useEffect(() => {
    if (pending && pending.remain <= 0) { setTrash(t => [pending.mail, ...t]); setPending(null); setPaused(false) }
  }, [pending])
  const pendingRef = useRef(pending)
  pendingRef.current = pending
  const undo = useCallback(() => {
    const p = pendingRef.current
    if (!p) return
    pendingRef.current = null
    setMails(m => { const next = [...m]; next.splice(Math.min(p.index, next.length), 0, p.mail); return next })
    setStats(s => ({ ...s, undone: s.undone + 1 }))
    setPending(null)
    setPaused(false)
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undo() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo])

  function remove(mail: MailItem) {
    const index = mails.findIndex(m => m.id === mail.id)
    setMails(m => m.filter(x => x.id !== mail.id))
    if (mode === 'confirm') { setTrash(t => [mail, ...t]); return }
    if (pending) setTrash(t => [pending.mail, ...t]) // 新删除提交上一条
    setPending({ mail, index, remain: windowMs })
    setPaused(false)
  }
  function onDelete(mail: MailItem) {
    setStats(s => ({ ...s, clicks: s.clicks + 1 }))
    if (mode === 'confirm') setAsking(mail)
    else remove(mail)
  }
  const closeAsk = useCallback(() => setAsking(null), [])
  function reset() { setMails(MAILS); setPending(null); setTrash([]); setStats({ undone: 0, clicks: 0 }) }

  const secs = pending ? Math.max(0, Math.ceil(pending.remain / 1000)) : 0
  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Mail aria-hidden className="size-6 text-primary" />Postbox 邮箱
        </div>
        <span className="font-mono text-sm text-muted-foreground">撤销模式 · Undo Pattern</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">乐观删除 · 延迟提交 · ⌘Z</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">删了也不怕，{windowMs / 1000} 秒内一键找回</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">点垃圾桶，邮件立刻消失，底部出现倒计时提示。鼠标悬停或聚焦提示条时计时暂停；按 <Kbd>⌘</Kbd> <Kbd>Z</Kbd> 或点“撤销”原位恢复；倒计时结束或删除下一封时，上一封才真正进入已删除。切到“确认弹窗”模式感受多出来的那一步。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="relative flex min-h-128 min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <h2 className="flex items-center gap-2 font-strong"><Inbox aria-hidden className="size-5 text-primary" />收件箱<span className="font-mono text-sm text-muted-foreground">{mails.length}</span></h2>
            <span className="flex items-center gap-1.5 text-sm text-muted-foreground"><Archive aria-hidden className="size-4" />已删除 {trash.length}</span>
          </div>
          <ul className="flex-1 divide-y divide-border">
            {mails.map(m => (
              <li key={m.id} className="group flex items-center gap-4 px-5 py-3 hover:bg-muted">
                <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-muted font-strong text-sm text-muted-foreground group-hover:bg-background">{m.from[0]}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-strong">{m.from}</p>
                  <p className="truncate text-sm text-muted-foreground">{m.subject}</p>
                </div>
                <span className="font-mono text-xs text-muted-foreground">{m.time}</span>
                <button type="button" onClick={() => onDelete(m)} aria-label={`删除：${m.subject}`} className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-destructive focus-visible:text-destructive">
                  <Trash2 aria-hidden className="size-4" />
                </button>
              </li>
            ))}
            {!mails.length && <li className="py-16 text-center text-sm text-muted-foreground">收件箱已清空</li>}
          </ul>

          <div role="status" aria-live="polite" className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-4">
            {pending && (
              <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
                className="pointer-events-auto w-full max-w-md overflow-hidden rounded-lg border border-border bg-foreground text-background shadow-lg">
                <div className="flex items-center gap-3 px-4 py-3">
                  {paused ? <Pause aria-hidden className="size-4 shrink-0" /> : <span className="w-4 shrink-0 text-center font-mono text-sm tabular-nums">{secs}</span>}
                  <p className="min-w-0 flex-1 truncate text-sm">已删除「{pending.mail.subject}」</p>
                  <button type="button" onClick={undo} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-strong hover:bg-background hover:text-foreground">
                    <Undo2 aria-hidden className="size-4" />撤销
                  </button>
                </div>
                <div className="h-1 bg-muted-foreground">
                  <div className={cn('h-full bg-primary', paused && 'opacity-60')} style={{ width: `${(pending.remain / windowMs) * 100}%` }} />
                </div>
              </div>
            )}
          </div>
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <fieldset className="grid gap-2 text-sm">
            <legend className="mb-2">删除策略</legend>
            <div className="grid grid-cols-2 gap-2">
              {(['undo', 'confirm'] as const).map(m => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
                  className="rounded-md border border-border px-3 py-2 text-left hover:bg-accent aria-pressed:border-primary aria-pressed:text-primary">{m === 'undo' ? '可撤销 toast' : '确认弹窗'}</button>
              ))}
            </div>
          </fieldset>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">撤销窗口 undoWindow<span className="font-mono text-primary tabular-nums">{windowMs} ms</span></span>
            <input type="range" min={2000} max={10000} step={500} value={windowMs} onChange={e => setWindowMs(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <dl className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-3 font-mono text-xs">
            <dt>删除点击</dt><dd className="text-right tabular-nums">{stats.clicks}</dd>
            <dt>已撤销</dt><dd className="text-right text-primary tabular-nums">{stats.undone}</dd>
            <dt>已真正提交</dt><dd className="text-right tabular-nums">{trash.length}</dd>
            <dt>计时</dt><dd className="text-right">{pending ? (paused ? '已暂停' : '进行中') : '—'}</dd>
          </dl>
          <ol className="grid gap-1 text-sm text-muted-foreground" aria-label="已删除邮件">
            {trash.slice(0, 4).map(m => <li key={m.id} className="truncate"><span className="line-through">{m.subject}</span></li>)}
          </ol>
          <button type="button" onClick={reset} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90">
            <RotateCcw aria-hidden size={16} />恢复全部邮件
          </button>
          <p className="text-sm text-muted-foreground">忌用：不可逆的外部副作用（已发送邮件、支付）无法真正撤销时不要假装可撤。</p>
        </aside>
      </div>

      <Dialog open={!!asking} onClose={closeAsk} title="确定删除这封邮件？" description={asking ? `「${asking.subject}」将被移入已删除。` : undefined}
        footer={<>
          <Button variant="outline" onClick={closeAsk}>取消</Button>
          <Button variant="destructive" onClick={() => { if (asking) remove(asking); setStats(s => ({ ...s, clicks: s.clicks + 1 })); setAsking(null) }}>删除</Button>
        </>} />

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>undoWindow: {windowMs}ms</span><span>hover/focus 暂停计时</span><span>⌘Z 撤销</span><span>新删除提交上一条</span><span>role="status"</span>
      </footer>
    </main>
  )
}
