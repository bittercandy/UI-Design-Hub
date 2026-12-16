import { useState } from 'react'
import { Sparkles, Check, Pause, Play, Zap } from 'lucide-react'
import { cn } from '../lib/cn'
import { useReducedMotion } from '../craft/kit'

const plans = [
  { name: '个人', amount: 0, quota: '每月 20 次生成', features: ['1 个项目', '标准队列', '个人素材库'] },
  { name: '专业', amount: 60, quota: '每月 500 次生成', features: ['无限项目', '优先队列', '风格参考库'] },
  { name: '小队', amount: 180, quota: '每月 2,000 次生成', features: ['含 5 个席位', '并行生成', '共享素材库'] }
]

export default function StudioPlans() {
  const reduced = useReducedMotion()
  const [billing, setBilling] = useState(1)
  const [speed, setSpeed] = useState(3)
  const [paused, setPaused] = useState(false)
  const [choice, setChoice] = useState(1)
  const months = billing ? 12 : 1
  const cost = (amount: number) => billing ? amount * 0.8 : amount
  const selected = plans[choice]
  const beam = {
    animationDuration: speed + 's',
    animationPlayState: paused || reduced ? 'paused' : 'running',
    background: 'linear-gradient(90deg, transparent, var(--chart-3), var(--primary))'
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Sparkles aria-hidden className="size-6 text-primary" />
          墨流 / AI STUDIO
        </div>
        <span className="font-mono text-sm text-muted-foreground">创作空间 · 订阅试算</span>
      </header>

      <section className="flex flex-wrap items-center justify-between gap-4 py-9">
        <div>
          <h1 className="text-3xl font-strong tracking-tight sm:text-5xl">为创作选一个空间</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">按工作室计费 · 年付比逐月订阅节省 20%</p>
        </div>
        <div role="group" aria-label="账期" className="flex flex-wrap gap-1">
          {['按月', '按年'].map((label, i) => (
            <button
              type="button"
              key={label}
              aria-pressed={billing === i}
              onClick={() => setBilling(i)}
              className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {label}
            </button>
          ))}
        </div>
      </section>
      <section className="grid flex-1 gap-5 pb-8 md:grid-cols-3" aria-label="订阅方案">
        {plans.map(({ name, amount, quota, features }, i) => (
          <div key={name} className={cn(
            'relative flex overflow-hidden rounded-lg p-0.5',
            i === 1 ? 'bg-primary/50' : 'bg-border'
          )}>
            {i === 1 && !reduced && (
              <div className="c2-beam absolute left-0 top-0 h-4 w-28 rounded-full" style={beam} aria-hidden />
            )}
            <article className="relative flex w-full flex-col gap-6 rounded-lg bg-card p-6 text-card-foreground xl:p-9">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-2xl">{name}</h2>
                {i === 1 && <span className="flex flex-wrap items-center gap-3 text-sm text-primary"><Zap size={16} />主推</span>}
              </div>
              <div className="font-numeric text-5xl tabular-nums">
                ¥{cost(amount)}
                <span className="text-base text-muted-foreground"> / 月</span>
              </div>
              <p>{quota}</p>
              <ul className="grid gap-4 border-t border-border pt-6 text-sm">
                {features.map(feature => (
                  <li className="flex flex-wrap items-center gap-3" key={feature}>
                    <Check size={16} className="text-primary" />{feature}
                  </li>
                ))}
              </ul>
              <button className="mt-auto rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground" aria-pressed={choice === i} onClick={() => setChoice(i)}>
                {choice === i ? '已选择' : '选择'}{name}版
              </button>
            </article>
          </div>
        ))}
      </section>
      <footer className="grid items-center gap-6 border-t border-border py-6 md:grid-cols-3">
        <p aria-live="polite">
          {selected.name}版 · {months} 个月合计
          <strong className="ml-2 text-xl">¥{months * cost(selected.amount)}</strong>
        </p>
        <label className="grid min-w-0 gap-2 text-sm">
          <span className="flex items-center justify-between gap-4">
            主推卡流光周期
            <span className="font-mono tabular-nums text-primary">{speed} 秒</span>
          </span>
          <input
            type="range"
            min={2}
            max={8}
            step={0.5}
            value={speed}
            onChange={event => setSpeed(event.currentTarget.valueAsNumber)}
            className="w-full cursor-pointer accent-primary"
            disabled={reduced}
          />
        </label>
        <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" disabled={reduced} onClick={() => setPaused(!paused)}>
          {paused || reduced ? <Play size={16} /> : <Pause size={16} />}
          {reduced ? '已减少动效' : paused ? '继续流光' : '暂停流光'}
        </button>
      </footer>
    </main>
  )
}
