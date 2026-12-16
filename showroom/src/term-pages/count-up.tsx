import { useState } from 'react'
import { ChartColumn, RotateCcw, FastForward } from 'lucide-react'
import { useRaf, useReducedMotion } from '../craft/kit'

const reports = [
  { year: 2024, sales: [15280, 18620, 16310, 21540], members: 8460, events: 72 },
  { year: 2025, sales: [19050, 22350, 20200, 28500], members: 10240, events: 89 },
  { year: 2026, sales: [24560, 28760, 26900, 38200], members: 13492, events: 124 }
]
const numbers = new Intl.NumberFormat('zh-CN')

export default function AnnualReport() {
  const [index, setIndex] = useState(2)
  const [duration, setDuration] = useState(1600)
  const [time, setTime] = useState(0)
  const reduced = useReducedMotion()
  const { year, sales, members, events } = reports[index]
  const total = sales.reduce((sum, n) => sum + n, 0)
  const metrics = [
    { name: '全年售书', value: total, unit: '册' },
    { name: '活跃会员', value: members, unit: '人' },
    { name: '线下读书会', value: events, unit: '场' }
  ]
  const end = duration + 280
  const done = reduced || time >= end
  useRaf(dt => setTime(t => Math.min(end, t + dt)), !done)

  function current(value: number, i: number) {
    const t = Math.max(0, (time - i * 140) / duration)
    const progress = reduced || t >= 1 ? 1 : 1 - 2 ** (-10 * t)
    return numbers.format(Math.round(value * progress))
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <ChartColumn aria-hidden className="size-6 text-primary" />
          里巷书店 / YEAR IN BOOKS
        </div>
        <span className="font-mono text-sm text-muted-foreground">经营年报 · 内部演示数据</span>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-4 py-8">
        <div>
          <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">年度回顾 / FY {year}</p>
          <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">这一年，书去了哪里</h1>
        </div>
        <div role="group" aria-label="统计年份" className="flex flex-wrap gap-1">
          {['2024', '2025', '2026'].map((label, i) => (
            <button
              type="button"
              key={label}
              aria-pressed={index === i}
              onClick={() => { setIndex(i); setTime(0) }}
              className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <dl className="grid gap-4 bg-primary p-6 text-primary-foreground md:grid-cols-3 md:p-10">
        {metrics.map(({ name, value, unit }, i) => (
          <div className="grid gap-3" key={name}>
            <dt>{name} / {unit}</dt>
            <dd className="font-numeric text-5xl font-strong tabular-nums xl:text-6xl">
              <span aria-hidden>{current(value, i)}</span>
              <span className="sr-only">{numbers.format(value)}</span>
            </dd>
          </div>
        ))}
      </dl>
      <div className="grid flex-1 items-center gap-8 py-8 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <h2 className="mb-6 text-2xl">季度售书明细</h2>
          <div className="grid gap-5">
            {sales.map((v, i) => (
              <div key={i} className="flex items-center gap-4 font-mono text-sm">
                <span>Q{i + 1}</span>
                <div className="h-7 flex-1 rounded-sm bg-muted">
                  <div
                    className="h-full rounded-sm bg-chart-1"
                    style={{ width: `${v / Math.max(...sales) * 100}%` }}
                  />
                </div>
                <span className="w-20 text-right">{numbers.format(v)}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="flex min-w-0 flex-col justify-center gap-6 py-8 lg:pl-8">
          <h2 className="text-xl">汇报播放</h2>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              单项时长
              <span className="font-mono tabular-nums text-primary">{duration} ms</span>
            </span>
            <input
              type="range"
              min={600}
              max={3000}
              step={100}
              value={duration}
              onChange={event => setDuration(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
              disabled={reduced}
            />
          </label>
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" disabled={reduced} onClick={() => setTime(0)}>
            <RotateCcw size={16} />重播数字
          </button>
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" disabled={done} onClick={() => setTime(end)}>
            <FastForward size={16} />直接查看终值
          </button>
        </section>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border py-5 text-sm">
        <span>统计期 / {year}.01.01 — {year}.12.31</span>
        <strong>实售合计 {numbers.format(total)} 册</strong>
      </footer>
    </main>
  )
}
