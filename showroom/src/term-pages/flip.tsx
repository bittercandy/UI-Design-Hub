import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowDownWideNarrow, CalendarDays, Flag, KanbanSquare, Plus, Shuffle, User } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// FLIP 动画 · FLIP Animation —— 「Sprintboard」迭代看板：排序、筛选、新增时卡片从旧位置滑到新位置
type Task = { id: string; title: string; owner: string; mine: boolean; pri: 1 | 2 | 3; due: number }
const SEED: Task[] = [
  { id: 'T-101', title: '支付回调签名校验', owner: '周远', mine: true, pri: 1, due: 3 },
  { id: 'T-102', title: '首页首屏图片懒加载', owner: '林夏', mine: false, pri: 2, due: 6 },
  { id: 'T-103', title: '导出报表支持 CSV', owner: '我', mine: true, pri: 3, due: 9 },
  { id: 'T-104', title: '修复深色模式下的图表对比度', owner: '苏禾', mine: false, pri: 1, due: 2 },
  { id: 'T-105', title: '埋点：注册漏斗第三步', owner: '我', mine: true, pri: 2, due: 5 },
  { id: 'T-106', title: '移动端底部导航改版', owner: '陈默', mine: false, pri: 3, due: 12 },
  { id: 'T-107', title: '消息中心分页接口', owner: '周远', mine: false, pri: 2, due: 7 }
]
const EXTRA = ['客服工单自动分派', '登录页验证码降级', '订单搜索支持拼音', '团队空间权限审计']
const PRI = { 1: { label: 'P1 紧急', tone: 'text-destructive' }, 2: { label: 'P2 常规', tone: 'text-warning' }, 3: { label: 'P3 可延后', tone: 'text-muted-foreground' } }

export default function FlipBoard() {
  const reduced = useReducedMotion()
  const [tasks, setTasks] = useState(SEED)
  const [mineOnly, setMineOnly] = useState(false)
  const [duration, setDuration] = useState(460)
  const [enabled, setEnabled] = useState(true)
  const [sortBy, setSortBy] = useState('默认')
  const nodes = useRef(new Map<string, HTMLLIElement>())
  const rects = useRef(new Map<string, DOMRect>())
  const visible = mineOnly ? tasks.filter(t => t.mine) : tasks
  const key = visible.map(t => t.id).join('|')

  useLayoutEffect(() => {
    const next = new Map<string, DOMRect>()
    nodes.current.forEach((el, id) => {
      const last = el.getBoundingClientRect()
      next.set(id, last)
      if (!enabled || reduced || !el.animate) return
      const first = rects.current.get(id)
      if (first) {
        const dx = first.left - last.left, dy = first.top - last.top
        if (dx || dy) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration, easing: 'cubic-bezier(.2,.9,.25,1)' })
      } else if (rects.current.size) {
        el.animate([{ opacity: 0, transform: 'scale(0.92)' }, { opacity: 1, transform: 'none' }], { duration: duration * 0.8, easing: 'ease-out' })
      }
    })
    rects.current = next
  }, [key, enabled, reduced, duration])

  const sort = (label: string, fn: (a: Task, b: Task) => number) => { setSortBy(label); setTasks(t => [...t].sort(fn)) }
  const shuffle = () => { setSortBy('随机'); setTasks(t => [...t].map(x => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(x => x[1])) }
  const add = () => setTasks(t => {
    const n = t.length - SEED.length
    if (n >= EXTRA.length) return t
    return [{ id: `T-${108 + n}`, title: EXTRA[n], owner: '我', mine: true, pri: 2, due: 4 + n }, ...t]
  })

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <KanbanSquare aria-hidden className="size-6 text-primary" />Sprintboard · 迭代 24
        </div>
        <span className="font-mono text-sm text-muted-foreground">FLIP 动画 · FLIP Animation</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">First · Last · Invert · Play</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">重新排序时，每张卡都知道自己从哪儿来</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">布局变化瞬间完成，再用 transform 把每张卡“倒放”回旧位置并归零——只动 transform，不触发逐帧布局。</p>
      </section>

      <div className="flex flex-wrap items-center gap-2 pb-4">
        <button type="button" onClick={() => sort('优先级', (a, b) => a.pri - b.pri)} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent"><Flag aria-hidden className="size-4" />按优先级</button>
        <button type="button" onClick={() => sort('截止日', (a, b) => a.due - b.due)} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent"><CalendarDays aria-hidden className="size-4" />按截止日</button>
        <button type="button" onClick={shuffle} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent"><Shuffle aria-hidden className="size-4" />随机打乱</button>
        <button type="button" aria-pressed={mineOnly} onClick={() => setMineOnly(!mineOnly)} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background"><User aria-hidden className="size-4" />只看我的</button>
        <button type="button" onClick={add} disabled={tasks.length - SEED.length >= EXTRA.length} className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50"><Plus aria-hidden className="size-4" />新建任务</button>
        <span className="ml-auto flex items-center gap-1 text-sm text-muted-foreground"><ArrowDownWideNarrow aria-hidden className="size-4" />当前排序：{sortBy} · {visible.length} 项</span>
      </div>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <ul aria-label="任务卡片" className="grid min-w-0 content-start gap-3 rounded-xl border border-border bg-muted p-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map(t => (
            <li
              key={t.id}
              ref={el => { if (el) nodes.current.set(t.id, el); else nodes.current.delete(t.id) }}
              className="grid gap-3 rounded-lg border border-border bg-card p-4 shadow-sm"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-muted-foreground">{t.id}</span>
                <span className={cn('flex items-center gap-1 font-strong', PRI[t.pri].tone)}><Flag aria-hidden className="size-3" />{PRI[t.pri].label}</span>
              </div>
              <p className="font-strong">{t.title}</p>
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span className="flex items-center gap-1"><User aria-hidden className="size-3.5" />{t.owner}</span>
                <span className="tabular-nums">{t.due} 天后截止</span>
              </div>
            </li>
          ))}
        </ul>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">Play 时长<span className="font-mono text-primary tabular-nums">{duration} ms</span></span>
            <input type="range" min={150} max={1600} step={50} value={duration} onChange={e => setDuration(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" aria-pressed={!enabled} onClick={() => setEnabled(!enabled)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-destructive aria-pressed:text-destructive">{enabled ? '关闭 FLIP，对比瞬移' : '已关闭：卡片直接瞬移'}</button>
          <p className="text-sm text-muted-foreground">忌用：成百上千个元素或持续抖动的布局——批量 getBoundingClientRect 会引发强制同步布局。</p>
          <button type="button" onClick={shuffle} disabled={reduced} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50">
            <Shuffle aria-hidden size={16} />再打乱一次
          </button>
          {reduced && <p className="text-sm text-muted-foreground">已开启“减少动态效果”：卡片直接到位。</p>}
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>{"el.animate([{transform:'translate(dx,dy)'},{transform:'none'}], {duration: " + duration + ", easing: 'cubic-bezier(.2,.9,.25,1)'})"}</span>
      </footer>
    </main>
  )
}
