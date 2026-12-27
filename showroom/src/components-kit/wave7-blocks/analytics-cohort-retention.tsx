import { useId, useReducer, useRef, type KeyboardEvent } from 'react'
import { TrendingDown, TrendingUp } from 'lucide-react'

export type Unit = 'week' | 'month'
export type Shade = 'rate' | 'diff'
/** counts[0] 是加入人数，counts[n] 是第 n 周（月）仍在使用的人数；还没到的时间不写入 */
export type Cohort = { id: string; label: string; note?: string; counts: number[] }

export const COHORTS: Record<Unit, Cohort[]> = {
  week: [
    { id: 'w-0504', label: '5月4日', counts: [1180, 614, 484, 413, 366, 330, 307, 295, 283] },
    { id: 'w-0511', label: '5月11日', counts: [1235, 618, 494, 420, 371, 333, 309, 296] },
    { id: 'w-0518', label: '5月18日', counts: [1310, 642, 498, 432, 380, 341, 328] },
    { id: 'w-0525', label: '5月25日', note: '短视频投放带来的用户占六成', counts: [1092, 480, 360, 306, 262, 240] },
    { id: 'w-0601', label: '6月1日', note: '上线附近跑团推荐', counts: [1406, 773, 633, 548, 492] },
    { id: 'w-0608', label: '6月8日', counts: [1388, 791, 652, 569] },
    { id: 'w-0615', label: '6月15日', counts: [1344, 780, 645] },
    { id: 'w-0622', label: '6月22日', counts: [1421, 838] }
  ],
  month: [
    { id: 'm-01', label: '1月', counts: [4820, 1832, 1398, 1205, 1060, 964, 916] },
    { id: 'm-02', label: '2月', note: '春节假期，加入的人较少', counts: [3960, 1426, 1109, 950, 832, 792] },
    { id: 'm-03', label: '3月', counts: [5210, 2032, 1615, 1407, 1250] },
    { id: 'm-04', label: '4月', counts: [5034, 2014, 1611, 1410] },
    { id: 'm-05', label: '5月', counts: [4817, 1782, 1445] },
    { id: 'm-06', label: '6月', note: '上线附近跑团推荐', counts: [5559, 2557] }
  ]
}

export const UNITS: Record<Unit, { label: string; each: string; joined: string }> = {
  week: { label: '按周', each: '周', joined: '那周加入' },
  month: { label: '按月', each: '个月', joined: '加入' }
}
/** 色阶分界。月留存整体更低，与周留存共用一套分界会只剩最浅的两档。 */
export const RATE_CUTS: Record<Unit, number[]> = { week: [0.25, 0.35, 0.45, 0.55], month: [0.2, 0.25, 0.3, 0.4] }
export const DIFF_CUTS = [-0.03, -0.01, 0.01, 0.03]

export const periodsOf = (c: Cohort) => c.counts.length - 1
export const rateOf = (c: Cohort, period: number) => c.counts[period] / c.counts[0]
export const maxPeriod = (list: Cohort[]) => Math.max(...list.map(periodsOf))
const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length

/** 某一期的总体留存：只算已经走到这一期的批次，并按加入人数加权 */
export function periodMean(list: Cohort[], period: number) {
  const reached = list.filter(c => periodsOf(c) >= period)
  return reached.reduce((n, c) => n + c.counts[period], 0) / reached.reduce((n, c) => n + c.counts[0], 0)
}
export const rowMean = (c: Cohort) => average(c.counts.slice(1).map((_, i) => rateOf(c, i + 1)))
/** 新批次只有前几期，前几期留存天然更高；与“同样期数的总体均值”相比才公平 */
export const peerMean = (list: Cohort[], c: Cohort) => average(c.counts.slice(1).map((_, i) => periodMean(list, i + 1)))
export const rowDelta = (list: Cohort[], c: Cohort) => rowMean(c) - peerMean(list, c)

/** 只有一两期的新批次波动太大，不参与“留得最好”的结论 */
export const MIN_PERIODS = 3
export const bestCohort = (list: Cohort[]) =>
  list.filter(c => periodsOf(c) >= MIN_PERIODS).toSorted((a, b) => rowDelta(list, b) - rowDelta(list, a))[0]

/** 落在第几档：0 到 cuts.length */
export const levelOf = (value: number, cuts: number[]) => cuts.filter(cut => value >= cut).length

export type RetentionState = { unit: Unit; shade: Shade; row: number; period: number }
export type RetentionAction =
  | { type: 'unit'; value: Unit }
  | { type: 'shade'; value: Shade }
  | { type: 'select'; row: number; period: number }

export const initialRetentionState: RetentionState = { unit: 'week', shade: 'rate', row: 4, period: 2 }

/** 收敛到真实存在的格子，矩阵右下角是还没到来的时间 */
export function clampCell(list: Cohort[], row: number, period: number) {
  const r = Math.min(list.length - 1, Math.max(0, row))
  return { row: r, period: Math.min(periodsOf(list[r]), Math.max(1, period)) }
}

export function moveCell(list: Cohort[], from: { row: number; period: number }, key: string) {
  const { row, period } = from
  switch (key) {
    case 'ArrowUp': return clampCell(list, row - 1, period)
    case 'ArrowDown': return clampCell(list, row + 1, period)
    case 'ArrowLeft': return clampCell(list, row, period - 1)
    case 'ArrowRight': return clampCell(list, row, period + 1)
    case 'Home': return clampCell(list, row, 1)
    case 'End': return clampCell(list, row, Infinity)
    default: return null
  }
}

export function retentionReducer(s: RetentionState, a: RetentionAction): RetentionState {
  switch (a.type) {
    case 'unit': return { ...s, unit: a.value, ...clampCell(COHORTS[a.value], s.row, s.period) }
    case 'shade': return { ...s, shade: a.value }
    case 'select': return { ...s, ...clampCell(COHORTS[s.unit], a.row, a.period) }
  }
}

export const percent = (v: number) => `${(v * 100).toFixed(1)}%`
export const points = (v: number) => {
  const n = (v * 100).toFixed(1)
  return Number(n) === 0 ? '0.0' : v > 0 ? `+${n}` : n
}
const compare = (v: number) => (Math.abs(v) < 0.0005 ? '与均值持平' : `比均值${v > 0 ? '高' : '低'} ${Math.abs(v * 100).toFixed(1)} 个百分点`)

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FOCUS_WITHIN = 'has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
// 浅色档最深到 30%，正文色在全部预设的深浅模式下都读得清；最高一档换成实底反白
const RATE_TONES = ['bg-primary/5 text-foreground', 'bg-primary/12 text-foreground', 'bg-primary/20 text-foreground', 'bg-primary/30 text-foreground', 'bg-primary text-primary-foreground']
const DIFF_TONES = ['bg-destructive/25 text-foreground', 'bg-destructive/10 text-foreground', 'bg-surface-sunken text-foreground', 'bg-success/10 text-foreground', 'bg-success/25 text-foreground']

function legendOf(cuts: number[], shade: Shade) {
  const f = (v: number) => (shade === 'rate' ? `${Math.round(v * 100)}%` : `${v > 0 ? '+' : ''}${Math.round(v * 100)}`)
  return [`低于 ${f(cuts[0])}`, ...cuts.slice(1).map((c, i) => `${f(cuts[i])} 至 ${f(c)}`), `${f(cuts.at(-1)!)} 以上`]
}

function Curve({ list, cohort, period }: { list: Cohort[]; cohort: Cohort; period: number }) {
  const last = maxPeriod(list)
  const at = (p: number, rate: number) => `${(p / last) * 270 + 40},${(1 - rate) * 120 + 10}`
  const line = (n: number, rate: (p: number) => number) => Array.from({ length: n + 1 }, (_, p) => at(p, rate(p))).join(' ')
  const [x, y] = at(period, rateOf(cohort, period)).split(',')
  return (
    <svg viewBox="0 0 320 140" aria-hidden className="mt-4 w-full max-w-lg">
      {[0, 0.5, 1].map(v => (
        <g key={v}>
          <line x1="40" x2="310" y1={(1 - v) * 120 + 10} y2={(1 - v) * 120 + 10} className="stroke-border" />
          <text x="34" y={(1 - v) * 120 + 10} textAnchor="end" dominantBaseline="central" className="fill-muted-foreground font-numeric text-xs">{v * 100}%</text>
        </g>
      ))}
      <polyline points={line(last, p => periodMean(list, p))} fill="none" strokeWidth="2" strokeDasharray="4 4" className="stroke-muted-foreground" />
      <polyline points={line(periodsOf(cohort), p => rateOf(cohort, p))} fill="none" strokeWidth="2.5" strokeLinejoin="round" className="stroke-primary" />
      <circle cx={x} cy={y} r="5" strokeWidth="2" className="fill-primary stroke-card" />
    </svg>
  )
}

export function AnalyticsCohortRetention({ defaultState = initialRetentionState }: { defaultState?: RetentionState }) {
  const id = useId()
  const [s, dispatch] = useReducer(retentionReducer, defaultState)
  const gridRef = useRef<HTMLTableElement>(null)
  const list = COHORTS[s.unit]
  const unit = UNITS[s.unit]
  const periods = Array.from({ length: maxPeriod(list) }, (_, i) => i + 1)
  const cuts = s.shade === 'rate' ? RATE_CUTS[s.unit] : DIFF_CUTS
  const tones = s.shade === 'rate' ? RATE_TONES : DIFF_TONES
  const cohort = list[s.row]
  const rate = rateOf(cohort, s.period)
  const best = bestCohort(list)

  const onKeyDown = (e: KeyboardEvent) => {
    const next = moveCell(list, s, e.key)
    if (!next) return
    e.preventDefault()
    dispatch({ type: 'select', ...next })
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-cell="${next.row}:${next.period}"]`)?.focus()
  }

  const group = <T extends string>(legend: string, name: string, value: T, options: [T, string][], onChange: (v: T) => void) => (
    <fieldset className="flex overflow-hidden rounded-md border border-input">
      <legend className="sr-only">{legend}</legend>
      {options.map(([v, label]) => (
        <label key={v} className={`relative inline-flex h-control-md cursor-pointer items-center px-4 text-sm has-checked:bg-primary has-checked:font-strong has-checked:text-primary-foreground max-md:min-h-touch ${FOCUS_WITHIN}`}>
          <input type="radio" name={`${id}-${name}`} checked={value === v} onChange={() => onChange(v)} className="sr-only" />
          {label}
        </label>
      ))}
    </fieldset>
  )

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <header className="flex flex-wrap items-end justify-between gap-5 px-5 pt-8 pb-5 @3xl:px-8">
        <div className="max-w-prose">
          <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>跑步打卡用户留存</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {best.label}{unit.joined}的用户留得最好，平均留存{compare(rowDelta(list, best))}{best.note && `。那段时间${best.note}`}。
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {group('统计周期', 'unit', s.unit, [['week', '按周'], ['month', '按月']], value => dispatch({ type: 'unit', value }))}
          {group('着色方式', 'shade', s.shade, [['rate', '看留存率'], ['diff', '看与均值的差']], value => dispatch({ type: 'shade', value }))}
        </div>
      </header>

      <div role="region" aria-label="留存矩阵，可横向滚动" tabIndex={0} className={`relative overflow-x-auto px-4 pb-1 @3xl:px-7 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring`}>
        <table ref={gridRef} role="grid" aria-labelledby={`${id}-title`} data-shade={s.shade} onKeyDown={onKeyDown} className="w-full border-separate border-spacing-1 text-sm">
          <thead>
            <tr className="text-muted-foreground">
              <th scope="col" className="px-1 py-1 text-left font-body whitespace-nowrap">加入时间</th>
              <th scope="col" className="px-2 py-1 text-right font-body">人数</th>
              {periods.map(p => <th key={p} scope="col" className="px-1 py-1 text-center font-body whitespace-nowrap">第 {p} {unit.each}</th>)}
              <th scope="col" className="px-2 py-1 text-right font-body whitespace-nowrap">行均值</th>
              <th scope="col" className="px-2 py-1 text-right font-body whitespace-nowrap">较同期</th>
            </tr>
          </thead>
          <tbody>
            {list.map((c, row) => {
              const delta = rowDelta(list, c)
              const Icon = delta > 0 ? TrendingUp : TrendingDown
              return (
                <tr key={c.id} data-cohort={c.id}>
                  <th scope="row" className={`px-1 text-left whitespace-nowrap ${row === s.row ? 'font-strong' : 'font-body'}`}>{c.label}</th>
                  <td className="px-2 text-right font-numeric text-muted-foreground tabular-nums">{c.counts[0].toLocaleString('en-US')}</td>
                  {periods.map(p => {
                    if (p > periodsOf(c)) return <td key={p}><span className="sr-only">尚未到来</span></td>
                    const value = s.shade === 'rate' ? rateOf(c, p) : rateOf(c, p) - periodMean(list, p)
                    const level = levelOf(value, cuts)
                    const active = row === s.row && p === s.period
                    return (
                      <td key={p} aria-selected={active} className="p-0">
                        <button
                          type="button"
                          data-cell={`${row}:${p}`}
                          data-level={level}
                          tabIndex={active ? 0 : -1}
                          onClick={() => dispatch({ type: 'select', row, period: p })}
                          className={`relative flex h-control-md w-full min-w-14 cursor-pointer items-center justify-center rounded-sm px-1 font-numeric tabular-nums focus-visible:z-10 max-md:min-h-touch ${tones[level]} ${active ? 'font-strong ring-2 ring-foreground' : ''} ${FOCUS}`}
                        >
                          {s.shade === 'rate' ? percent(value) : points(value)}
                        </button>
                      </td>
                    )
                  })}
                  <td className="px-2 text-right font-numeric font-strong tabular-nums">{percent(rowMean(c))}</td>
                  <td data-delta={points(delta)} className={`px-2 text-right font-numeric whitespace-nowrap tabular-nums ${Math.abs(delta) < 0.005 ? 'text-muted-foreground' : delta > 0 ? 'text-success' : 'text-destructive'}`}>
                    <span className="inline-flex items-center gap-1">{Math.abs(delta) >= 0.005 && <Icon aria-hidden className="size-4" />}{points(delta)}</span>
                  </td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr className="text-muted-foreground">
              <th scope="row" className="px-1 py-2 text-left font-body whitespace-nowrap">总体均值</th>
              <td className="px-2 text-right font-numeric tabular-nums">{list.reduce((n, c) => n + c.counts[0], 0).toLocaleString('en-US')}</td>
              {periods.map(p => <td key={p} className="text-center font-numeric tabular-nums">{percent(periodMean(list, p))}</td>)}
              <td /><td />
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 pt-2 pb-6 text-sm @3xl:px-8">
        <span className="text-muted-foreground">{s.shade === 'rate' ? '留存率' : '与该期总体均值相差（百分点）'}</span>
        <ul className="flex flex-wrap gap-x-4 gap-y-2">
          {legendOf(cuts, s.shade).map((label, i) => (
            <li key={label} className="flex items-center gap-1.5"><span aria-hidden className={`size-4 rounded-sm border border-border ${tones[i]}`} />{label}</li>
          ))}
        </ul>
      </div>

      <div className="grid grid-cols-1 gap-x-10 gap-y-2 border-t border-border bg-card px-5 py-6 text-card-foreground @3xl:grid-cols-2 @3xl:px-8">
        <div aria-live="polite" data-detail={`${cohort.id}:${s.period}`}>
          <h3 className="text-lg" style={HEADING}>{cohort.label}{unit.joined}的用户，第 {s.period} {unit.each}</h3>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-3">
            <span className="font-numeric text-3xl tabular-nums" style={HEADING}>{percent(rate)}</span>
            <span className="text-sm">{cohort.counts[0].toLocaleString('en-US')} 人里还有 {cohort.counts[s.period].toLocaleString('en-US')} 人在打卡</span>
          </p>
          <p className="mt-3 text-sm">这一期{compare(rate - periodMean(list, s.period))}（{percent(periodMean(list, s.period))}）。</p>
          <p className="mt-1 text-sm">整行平均 {percent(rowMean(cohort))}，相同期数的总体均值为 {percent(peerMean(list, cohort))}。</p>
          {cohort.note && <p className="mt-3 border-l-2 border-info pl-3 text-sm">{cohort.note}</p>}
        </div>
        <div>
          <Curve list={list} cohort={cohort} period={s.period} />
          <p className="mt-1 flex flex-wrap gap-x-5 text-sm">
            <span className="inline-flex items-center gap-2"><span aria-hidden className="w-6 border-t-2 border-primary" />{cohort.label}批次</span>
            <span className="inline-flex items-center gap-2 text-muted-foreground"><span aria-hidden className="w-6 border-t-2 border-dashed border-muted-foreground" />总体均值</span>
          </p>
        </div>
      </div>
    </section>
  )
}
