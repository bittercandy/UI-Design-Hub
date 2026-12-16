import { useState } from 'react'
import { Check, Pencil, ShieldCheck, X } from 'lucide-react'

const shifts = ['排版组', '校对组', '发行组']
const initial = '周二 10:00'
const times = ['周二 14:00', '周三 10:00', '周三 15:00']

export default function ApprovalDesk() {
  const [time, setTime] = useState(times[0])
  const [draft, setDraft] = useState(time)
  const [editing, setEditing] = useState(false)
  const [decision, setDecision] = useState<'pending' | 'approved' | 'rejected'>('pending')
  const pending = decision === 'pending'
  const approved = decision === 'approved'
  return (
    <main className="mx-auto flex min-h-full w-full max-w-screen-2xl flex-col gap-6 bg-background px-4 pb-8 text-foreground sm:px-8 lg:gap-9 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading font-strong tracking-tight">
          <ShieldCheck className="size-6 text-primary" aria-hidden />编辑部 / 操作审批
        </div>
        <span className="font-mono text-sm text-muted-foreground">本地模拟 · AGENT / 03</span>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl font-strong tracking-tight sm:text-4xl">调整终校会议</h1>
          <p className="mt-2 leading-relaxed text-muted-foreground">助理发现原时段与印厂交接冲突，提议改期。批准前，三个小组的排期保持不变。</p>
        </div>
        <span className="rounded-full bg-warning/15 px-4 py-2 text-sm">中等影响 · 涉及 3 组</span>
      </div>
      <div className="grid flex-1 items-stretch gap-5 lg:grid-cols-3">
        <section className="flex min-w-0 flex-col gap-5 rounded-xl border border-border bg-card p-5 sm:p-7 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-strong">变更预览</h2><code className="text-sm">calendar.update × 3</code>
          </div>
          <div className="grid gap-2">
            <p className="rounded-md bg-destructive/10 p-4"><span className="mr-4 font-mono">−</span>原定　{initial}</p>
            <p className="rounded-md bg-success/10 p-4"><span className="mr-4 font-mono">+</span>提议　{time}</p>
          </div>
          {editing && <form className="grid gap-4 rounded-lg bg-muted p-4" onSubmit={e => {
            e.preventDefault()
            setTime(draft)
            setEditing(false)
          }} onKeyDown={e => { if (e.key === 'Escape') setEditing(false) }}>
            <label className="grid gap-2">三组均有空的时段
              <select autoFocus value={draft} onChange={e => setDraft(e.target.value)} className="w-full rounded-md border border-input bg-background p-3 text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                {times.map(t => <option key={t}>{t}</option>)}
              </select>
            </label>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => setEditing(false)}>取消</button>
              <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50">保存修改</button>
            </div>
          </form>}
          <p className="text-sm leading-relaxed text-muted-foreground">仅更改本周的终校会议，时长仍为 30 分钟。本地演示不会发出日历邀请。</p>
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5 text-sm mt-auto" role="status">
            {pending ? <>
              <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" disabled={editing} onClick={() => setDecision('rejected')}><X size={16} />驳回</button>
              <div className="flex flex-wrap gap-2">
                <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" disabled={editing} onClick={() => { setDraft(time); setEditing(true) }}><Pencil size={16} />修改时段</button>
                <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" disabled={editing} onClick={() => setDecision('approved')}><Check size={16} />批准并执行</button>
              </div>
            </> : <>
              <span>{approved ? '已批准 · 三组排期已更新' : '已驳回 · 未更改排期'}</span>
              <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => { setTime(times[0]); setDecision('pending') }}>重置演示</button>
            </>}
          </div>
        </section>
        <aside className="flex flex-col gap-5 rounded-xl bg-muted p-6">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">本周 / 当前日历</p>
          {shifts.map(group => <div key={group} className="border-t border-border pt-4">
            <h3>{group}</h3><p className="mt-2 text-xl font-strong">{approved ? time : initial}</p>
          </div>)}
        </aside>
      </div>
    </main>
  )
}
