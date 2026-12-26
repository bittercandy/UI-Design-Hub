import { useId, useState } from 'react'
import { ArrowDown, ArrowUp, Minus } from 'lucide-react'

export type Period = 'week' | 'month' | 'quarter'
export type Metric = 'added' | 'pending' | 'passed' | 'returned'
type Outcome = Exclude<Metric, 'added'>
type Series = { label: string; before: string; buckets: string[]; now: Record<Outcome, number[]>; previous: Record<Outcome, number> }

const METRICS: { id: Metric; label: string }[] = [
  { id: 'added', label: '新增' }, { id: 'pending', label: '待审' }, { id: 'passed', label: '通过' }, { id: 'returned', label: '退回' }
]
const DATA: Record<Period, Series> = {
  week: {
    label: '本周', before: '上周', buckets: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
    now: { passed: [2, 3, 1, 2, 4, 0, 0], returned: [1, 0, 1, 0, 1, 0, 0], pending: [0, 1, 1, 2, 1, 0, 0] },
    previous: { passed: 8, returned: 4, pending: 2 }
  },
  month: {
    label: '本月', before: '上月', buckets: ['第 1 周', '第 2 周', '第 3 周', '第 4 周'],
    now: { passed: [9, 11, 8, 12], returned: [3, 2, 4, 3], pending: [0, 1, 2, 5] },
    previous: { passed: 41, returned: 13, pending: 0 }
  },
  quarter: {
    label: '本季', before: '上季', buckets: ['10 月', '11 月', '12 月'],
    now: { passed: [38, 41, 40], returned: [11, 13, 12], pending: [0, 0, 8] },
    previous: { passed: 102, returned: 41, pending: 3 }
  }
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

/** 新增 = 待审 + 通过 + 退回；所有展示数字都由同一份分桶数据推出 */
export function summarize(period: Period) {
  const { now, previous, buckets } = DATA[period]
  const series: Record<Metric, number[]> = { ...now, added: buckets.map((_, i) => now.passed[i] + now.returned[i] + now.pending[i]) }
  const before: Record<Metric, number> = { ...previous, added: previous.passed + previous.returned + previous.pending }
  const total = { added: sum(series.added), pending: sum(series.pending), passed: sum(series.passed), returned: sum(series.returned) }
  const rate = (passed: number, added: number) => (added ? Math.round((passed / added) * 100) : 0)
  return { series, total, before, passRate: rate(total.passed, total.added), previousRate: rate(before.passed, before.added) }
}

export function compare(now: number, before: number, label: string, unit = '') {
  const diff = now - before
  return diff === 0 ? `与${label}持平` : `比${label}${diff > 0 ? '多' : '少'} ${Math.abs(diff)}${unit}`
}

const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function DashboardKpi({ defaultPeriod = 'week', defaultMetric = 'added' }: { defaultPeriod?: Period; defaultMetric?: Metric }) {
  const id = useId()
  const [period, setPeriod] = useState<Period>(defaultPeriod)
  const [metric, setMetric] = useState<Metric>(defaultMetric)
  const { label, before: beforeLabel, buckets } = DATA[period]
  const { series, total, before, passRate, previousRate } = summarize(period)
  const values = series[metric]
  const peak = Math.max(...values, 1)
  const metricLabel = METRICS.find(m => m.id === metric)!.label

  return (
    <header className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-2xl" style={HEADING}>审稿进度</h2>
          <fieldset className="min-w-0">
            <legend className="sr-only">统计周期</legend>
            <div className="inline-flex rounded-lg border border-input p-1">
              {(Object.keys(DATA) as Period[]).map(p => (
                <label key={p} className="relative inline-flex h-control-sm cursor-pointer items-center rounded-md px-4 text-sm font-strong text-muted-foreground transition-colors not-has-checked:hover:text-foreground has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring motion-reduce:transition-none max-md:min-h-touch">
                  <input type="radio" name={`${id}-period`} value={p} checked={period === p} onChange={() => setPeriod(p)} className="absolute inset-0 cursor-pointer opacity-0" />
                  {DATA[p].label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div style={{ boxShadow: 'var(--surface-shadow-sm)' }}
          className="mt-6 overflow-hidden rounded-lg border border-border bg-card text-card-foreground">
          <dl className="grid grid-cols-2 gap-px bg-border @2xl:grid-cols-4">
            {METRICS.map(m => {
              const diff = total[m.id] - before[m.id]
              const Trend = diff > 0 ? ArrowUp : diff < 0 ? ArrowDown : Minus
              const active = metric === m.id
              return (
                <div key={m.id} className="group relative bg-card p-4 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring @3xl:p-5">
                  <dt>
                    <button type="button" aria-pressed={active} aria-controls={`${id}-trend`} onClick={() => setMetric(m.id)}
                      className={`cursor-pointer outline-none after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4 ${active ? 'font-strong' : 'text-muted-foreground'}`}>
                      {m.label}
                    </button>
                  </dt>
                  <dd className="mt-1 font-numeric text-3xl tabular-nums" data-kpi={m.id}>{total[m.id]}</dd>
                  <dd className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                    <Trend aria-hidden className="size-4 shrink-0" />{compare(total[m.id], before[m.id], beforeLabel)}
                  </dd>
                  {active && <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-primary" />}
                </div>
              )
            })}
          </dl>

          <div className="grid gap-x-10 gap-y-6 border-t border-border p-4 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,1fr)] @3xl:p-5">
            <section id={`${id}-trend`} aria-labelledby={`${id}-trend-title`}>
              <h3 id={`${id}-trend-title`} className="font-strong" aria-live="polite">{label}{metricLabel}篇数</h3>
              <ol className="mt-3 flex h-40 gap-2">
                {values.map((v, i) => (
                  <li key={buckets[i]} className="flex min-w-0 flex-1 flex-col-reverse text-center text-sm">
                    <span className="mt-1.5 truncate text-muted-foreground">{buckets[i]}</span>
                    <span className="flex min-h-0 flex-1 flex-col items-center justify-end border-b border-border">
                      <span className="font-numeric tabular-nums">{v}<span className="sr-only"> 篇</span></span>
                      <span aria-hidden style={{ height: `${(v / peak) * 78}%` }}
                        className="w-full max-w-10 rounded-t-sm bg-primary transition-[height] duration-(--base-duration-enter) motion-reduce:transition-none" />
                    </span>
                  </li>
                ))}
              </ol>
            </section>
            <section aria-labelledby={`${id}-rate`} className="@2xl:self-end">
              <h3 id={`${id}-rate`} className="font-strong">通过率</h3>
              <p className="mt-1 font-numeric text-3xl tabular-nums" data-kpi="rate">{passRate}%</p>
              <div role="meter" aria-labelledby={`${id}-rate`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={passRate} aria-valuetext={`${passRate}%`}
                className="mt-3 h-2 overflow-hidden rounded-full border border-input bg-muted">
                <div style={{ width: `${passRate}%` }} className="h-full bg-primary transition-[width] duration-(--base-duration-enter) motion-reduce:transition-none" />
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{compare(passRate, previousRate, beforeLabel, ' 个百分点')}</p>
            </section>
          </div>
        </div>
      </div>
    </header>
  )
}
