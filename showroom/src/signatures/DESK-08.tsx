import { useEffect, useState, type FormEvent } from 'react'
import { Coffee, Minus, Pause, Play, Plus, RotateCcw, Timer, Trash2, Wallet } from 'lucide-react'
import { Button } from '../components/ui/button'
import { Checkbox, Input } from '../components/ui/form'
import { cn } from '../lib/cn'

type Mode = 'focus' | 'short' | 'long'
const MODES: Record<Mode, { label: string; min: number }> = { focus: { label: '专注', min: 25 }, short: { label: '短休', min: 5 }, long: { label: '长休', min: 15 } }

interface Todo { id: number; text: string; done: boolean; pomo: number }
interface Txn { id: number; note: string; amount: number; cat: string }

export default function PlumProductivityDesk() {
  const [mode, setMode] = useState<Mode>('focus')
  const [left, setLeft] = useState(MODES.focus.min * 60)
  const [running, setRunning] = useState(false)
  const [rounds, setRounds] = useState(3)
  const [todos, setTodos] = useState<Todo[]>([
    { id: 1, text: '整理本周读书笔记', done: true, pomo: 2 },
    { id: 2, text: '给房东回复续租邮件', done: false, pomo: 1 },
    { id: 3, text: '个人网站换新字体', done: false, pomo: 3 },
    { id: 4, text: '预约周六的牙医', done: false, pomo: 0 }
  ])
  const [newTodo, setNewTodo] = useState('')
  const [txns, setTxns] = useState<Txn[]>([
    { id: 1, note: '午饭 · 牛肉面', amount: -32, cat: '餐饮' },
    { id: 2, note: '稿费到账', amount: 1200, cat: '收入' },
    { id: 3, note: '地铁月卡充值', amount: -100, cat: '交通' },
    { id: 4, note: '咖啡豆 250g', amount: -78, cat: '日用' }
  ])
  const [note, setNote] = useState('')
  const [amt, setAmt] = useState('')
  const [sign, setSign] = useState<-1 | 1>(-1)

  useEffect(() => {
    if (!running) return
    const id = setInterval(() => setLeft(s => (s > 0 ? s - 1 : 0)), 1000)
    return () => clearInterval(id)
  }, [running])

  useEffect(() => {
    if (left === 0 && running) {
      setRunning(false)
      if (mode === 'focus') setRounds(r => r + 1)
    }
  }, [left, running, mode])

  const switchMode = (m: Mode) => { setMode(m); setRunning(false); setLeft(MODES[m].min * 60) }
  const total = MODES[mode].min * 60
  const pct = 1 - left / total
  const R = 88
  const C = 2 * Math.PI * R
  const mm = String(Math.floor(left / 60)).padStart(2, '0')
  const ss = String(left % 60).padStart(2, '0')

  const addTodo = (e: FormEvent) => { e.preventDefault(); if (!newTodo.trim()) return; setTodos(t => [...t, { id: Date.now(), text: newTodo.trim(), done: false, pomo: 0 }]); setNewTodo('') }
  const addTxn = (e: FormEvent) => {
    e.preventDefault()
    const n = Number(amt)
    if (!note.trim() || !n) return
    setTxns(t => [{ id: Date.now(), note: note.trim(), amount: sign * Math.abs(n), cat: sign > 0 ? '收入' : '日用' }, ...t])
    setNote(''); setAmt('')
  }
  const income = txns.filter(t => t.amount > 0).reduce((n, t) => n + t.amount, 0)
  const spend = txns.filter(t => t.amount < 0).reduce((n, t) => n - t.amount, 0)
  const done = todos.filter(t => t.done).length

  return (
    <div className="mx-auto grid w-full max-w-[1680px] gap-3 bg-background p-3 text-foreground md:grid-cols-2 lg:p-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <section className="sr-card flex flex-col items-center p-5" aria-label="番茄钟">
        <div className="mb-4 flex w-full items-center gap-2">
          <Timer className="size-4 text-primary" aria-hidden /><h2 className="sr-h text-sm">番茄钟</h2>
          <span className="ml-auto text-xs text-muted-foreground">今日已完成 <span className="sr-num text-primary">{rounds}</span> 个</span>
        </div>
        <div className="sr-well mb-5 flex w-full p-0.5">
          {(Object.keys(MODES) as Mode[]).map(m => (
            <button key={m} type="button" onClick={() => switchMode(m)} aria-pressed={mode === m}
              className={cn('flex-1 rounded-sm py-1 text-sm', mode === m ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>{MODES[m].label}</button>
          ))}
        </div>
        <div className="relative">
          <svg viewBox="0 0 200 200" className="size-56" role="img" aria-label={`剩余 ${mm} 分 ${ss} 秒`}>
            <circle cx="100" cy="100" r={R} fill="none" className="stroke-muted" strokeWidth="10" />
            <circle cx="100" cy="100" r={R} fill="none" className={mode === 'focus' ? 'stroke-primary' : 'stroke-success'} strokeWidth="10" strokeLinecap="round"
              strokeDasharray={C} strokeDashoffset={C * (1 - pct)} transform="rotate(-90 100 100)" />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="sr-num text-4xl font-strong" aria-live="off">{mm}:{ss}</span>
            <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">{mode === 'focus' ? <Timer className="size-3" aria-hidden /> : <Coffee className="size-3" aria-hidden />}{MODES[mode].label}中</span>
          </div>
        </div>
        <div className="mt-5 flex gap-2">
          <Button onClick={() => setRunning(r => !r)} disabled={left === 0}>{running ? <><Pause className="size-4" aria-hidden />暂停</> : <><Play className="size-4" aria-hidden />{left === total ? '开始' : '继续'}</>}</Button>
          <Button variant="outline" onClick={() => { setRunning(false); setLeft(total) }}><RotateCcw className="size-4" aria-hidden />重置</Button>
        </div>
      </section>

      <section className="sr-card flex flex-col p-4" aria-label="今日待办">
        <div className="mb-3 flex items-center">
          <h2 className="sr-h text-sm">今日待办</h2>
          <span className="sr-num ml-auto text-xs text-muted-foreground">{done}/{todos.length}</span>
        </div>
        <div className="sr-well mb-3 h-1.5 overflow-hidden p-0"><div className="h-full bg-primary" style={{ width: `${todos.length ? (done / todos.length) * 100 : 0}%` }} /></div>
        <ul className="flex-1 space-y-1">
          {todos.map(t => (
            <li key={t.id} className="group flex items-center gap-2 rounded-md px-1 py-1 hover:bg-muted">
              <div className={cn('flex-1', t.done && 'line-through opacity-60')}>
                <Checkbox label={t.text} checked={t.done} onChange={v => setTodos(ts => ts.map(x => (x.id === t.id ? { ...x, done: v } : x)))} />
              </div>
              {t.pomo > 0 && <span className="sr-num text-xs text-primary">{t.pomo} 番茄</span>}
              <button type="button" aria-label={`删除 ${t.text}`} onClick={() => setTodos(ts => ts.filter(x => x.id !== t.id))} className="text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100 focus:opacity-100">
                <Trash2 className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <form onSubmit={addTodo} className="mt-3 flex gap-2">
          <Input value={newTodo} onChange={e => setNewTodo(e.target.value)} placeholder="添加一件小事…" aria-label="新待办" />
          <Button type="submit" size="icon" variant="secondary" aria-label="添加"><Plus className="size-4" aria-hidden /></Button>
        </form>
      </section>

      <section className="sr-card flex flex-col p-4 md:col-span-2 xl:col-span-1" aria-label="轻记账">
        <div className="mb-3 flex items-center gap-2"><Wallet className="size-4 text-primary" aria-hidden /><h2 className="sr-h text-sm">轻记账 · 12 月</h2></div>
        <div className="mb-3 grid grid-cols-3 gap-2 text-center">
          {[['收入', income, 'text-success'], ['支出', spend, 'text-foreground'], ['结余', income - spend, 'text-primary']].map(([l, v, c]) => (
            <div key={l as string} className="sr-well px-2 py-2">
              <div className="text-xs text-muted-foreground">{l}</div>
              <div className={cn('sr-num text-base font-strong', c as string)}>{(v as number).toLocaleString('zh-CN')}</div>
            </div>
          ))}
        </div>
        <form onSubmit={addTxn} className="mb-3 flex gap-2">
          <button type="button" onClick={() => setSign(s => (s === -1 ? 1 : -1))} aria-label={sign < 0 ? '切换为收入' : '切换为支出'}
            className={cn('sr-btn sr-btn-outline grid size-control-md shrink-0 place-items-center', sign > 0 ? 'text-success' : 'text-muted-foreground')}>
            {sign > 0 ? <Plus className="size-4" aria-hidden /> : <Minus className="size-4" aria-hidden />}
          </button>
          <Input value={note} onChange={e => setNote(e.target.value)} placeholder="备注" aria-label="备注" />
          <Input value={amt} onChange={e => setAmt(e.target.value.replace(/[^\d.]/g, ''))} placeholder="金额" inputMode="decimal" className="w-24 sr-num" aria-label="金额" />
          <Button type="submit" variant="secondary">记一笔</Button>
        </form>
        <ul className="divide-y divide-border text-sm">
          {txns.map(t => (
            <li key={t.id} className="flex items-center gap-2 py-1.5">
              <span className="rounded-sm bg-primary/10 px-1.5 text-xs text-primary">{t.cat}</span>
              <span className="flex-1 truncate">{t.note}</span>
              <span className={cn('sr-num', t.amount > 0 ? 'text-success' : 'text-foreground')}>{t.amount > 0 ? '+' : ''}{t.amount.toFixed(2)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
