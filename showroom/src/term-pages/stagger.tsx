import { useState } from 'react'
import { Bell, CalendarClock, CircleCheck, FileText, GitPullRequest, MessageSquare, RotateCcw, Inbox, TriangleAlert } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 交错动画 · Stagger —— 「Northdesk」团队收件箱：通知卡片按固定间隔依次入场
const ITEMS = [
  { icon: GitPullRequest, title: '合并请求 MR-482 等待你的评审', meta: '前端组 · 3 分钟前', tone: 'text-primary' },
  { icon: MessageSquare, title: '林夏在「Q3 路线图」中提到了你', meta: '产品讨论 · 12 分钟前', tone: 'text-info' },
  { icon: CircleCheck, title: '部署 v2.18.0 已在生产环境完成', meta: 'CI/CD · 25 分钟前', tone: 'text-success' },
  { icon: CalendarClock, title: '周会改到明天 10:30，会议室 B2', meta: '日历 · 40 分钟前', tone: 'text-warning' },
  { icon: FileText, title: '《增长实验复盘》新增 4 条评论', meta: '文档 · 1 小时前', tone: 'text-chart-4' },
  { icon: Bell, title: '值班交接：今晚由周远负责告警', meta: '运维 · 2 小时前', tone: 'text-chart-5' }
]
const ORDERS = ['正序', '倒序', '中心扩散'] as const
type Order = (typeof ORDERS)[number]

function useReplay() {
  const [on, setOn] = useState(true)
  const replay = () => {
    setOn(false)
    requestAnimationFrame(() => requestAnimationFrame(() => setOn(true)))
  }
  return [on, replay] as const
}

export default function StaggerInbox() {
  const reduced = useReducedMotion()
  const [on, replay] = useReplay()
  const [step, setStep] = useState(60)
  const [distance, setDistance] = useState(14)
  const [order, setOrder] = useState<Order>('正序')
  const [long, setLong] = useState(false)
  const list = long ? [...ITEMS, ...ITEMS, ...ITEMS] : ITEMS
  const n = list.length
  const rank = (i: number) => order === '正序' ? i : order === '倒序' ? n - 1 - i : Math.abs(i - (n - 1) / 2)
  const spread = Math.round(rank(order === '中心扩散' ? 0 : n - 1) * step)
  const over = spread > 500

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Inbox aria-hidden className="size-6 text-primary" />
          Northdesk / 团队收件箱
        </div>
        <span className="font-mono text-sm text-muted-foreground">交错动画 · Stagger</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">今日 · {n} 条未读</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">一条接一条，视线自然往下走</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">每张卡片比上一张晚 {step}ms 出场。节奏把一堆信息变成可顺序阅读的队列；调大间隔或切到长列表，就能感到“等内容”的拖沓。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-label="通知列表" className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between text-sm text-muted-foreground">
            <span>全部通知</span>
            <span className="font-mono">transition-delay = 序号 × {step}ms</span>
          </div>
          <ul className="grid max-h-160 gap-2 overflow-y-auto pr-1">
            {list.map((it, i) => {
              const Icon = it.icon
              return (
                <li
                  key={i}
                  className="flex items-center gap-4 rounded-lg border border-border bg-background p-4 transition-[opacity,transform] ease-out"
                  style={{
                    opacity: on ? 1 : 0,
                    transform: on ? 'none' : `translateY(${distance}px)`,
                    transitionDuration: `${on && !reduced ? 420 : 0}ms`,
                    transitionDelay: `${on && !reduced ? Math.round(rank(i) * step) : 0}ms`
                  }}
                >
                  <Icon aria-hidden className={cn('size-5 shrink-0', it.tone)} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-strong">{it.title}</p>
                    <p className="text-sm text-muted-foreground">{it.meta}</p>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">+{Math.round(rank(i) * step)}ms</span>
                </li>
              )
            })}
          </ul>
        </section>

        <aside className="flex flex-col gap-6 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">单步间隔<span className="font-mono text-primary tabular-nums">{step} ms</span></span>
            <input type="range" min={20} max={160} step={10} value={step} onChange={e => setStep(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">起始位移<span className="font-mono text-primary tabular-nums">{distance} px</span></span>
            <input type="range" min={0} max={48} step={2} value={distance} onChange={e => setDistance(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <div role="group" aria-label="出场顺序" className="flex flex-wrap gap-2">
            {ORDERS.map(o => (
              <button key={o} type="button" aria-pressed={order === o} onClick={() => setOrder(o)} className="rounded-full border border-border px-3 py-1 text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">{o}</button>
            ))}
          </div>
          <button type="button" aria-pressed={long} onClick={() => setLong(!long)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-warning">
            {long ? '长列表（18 条）— 忌用场景' : '切到长列表看看累积延迟'}
          </button>
          <div className={cn('rounded-lg border p-4 text-sm', over ? 'border-warning bg-warning text-warning-foreground' : 'border-border bg-muted')}>
            <p className="flex items-center gap-2 font-strong">{over && <TriangleAlert aria-hidden className="size-4" />}错峰跨度 {spread} ms</p>
            <p className="mt-1">{over ? '超过 500ms：最后一条要等太久才可用。' : '在 500ms 以内，节奏清晰又不拖沓。'}</p>
          </div>
          <button type="button" onClick={replay} disabled={reduced} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50">
            <RotateCcw aria-hidden size={16} />重播入场
          </button>
          {reduced && <p className="text-sm text-muted-foreground">已开启“减少动态效果”：卡片直接显示，不做错峰。</p>}
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>opacity 0 → 1</span><span>translateY({distance}px) → 0</span><span>420ms ease-out</span><span>单步 30–80ms 为宜</span>
      </footer>
    </main>
  )
}
