import { useId, useReducer } from 'react'
import { ArrowDown, ArrowUp, ChevronsUpDown, Trophy } from 'lucide-react'

export type Dimension = 'reasoning' | 'coding' | 'writing' | 'tools' | 'retrieval'
export type SortKey = 'overall' | Dimension | 'cost' | 'latency'
export type Preference = 'quality' | 'balanced' | 'cost' | 'speed'

export type ModelResult = {
  id: string
  name: string
  note: string
  scores: Record<Dimension, number>
  /** 元 / 百万 token，输入输出按 3:1 折算 */
  cost: number
  /** P95 端到端延迟，秒 */
  latency: number
}

export const DIMENSIONS: { id: Dimension; label: string }[] = [
  { id: 'reasoning', label: '推理' },
  { id: 'coding', label: '编码' },
  { id: 'writing', label: '中文写作' },
  { id: 'tools', label: '工具调用' },
  { id: 'retrieval', label: '长文检索' }
]

// 虚构模型与示例数据，不对应任何真实产品
export const MODELS: ModelResult[] = [
  { id: 'aster', name: 'Aster', note: '旗舰推理', scores: { reasoning: 93, coding: 91, writing: 90, tools: 92, retrieval: 88 }, cost: 48, latency: 6.8 },
  { id: 'boreal', name: 'Boreal', note: '擅长代码', scores: { reasoning: 89, coding: 94, writing: 84, tools: 90, retrieval: 86 }, cost: 30, latency: 4.6 },
  { id: 'cinder', name: 'Cinder', note: '擅长长文', scores: { reasoning: 86, coding: 85, writing: 92, tools: 83, retrieval: 90 }, cost: 22, latency: 5.4 },
  { id: 'dune', name: 'Dune', note: '最低成本', scores: { reasoning: 74, coding: 78, writing: 80, tools: 76, retrieval: 72 }, cost: 3, latency: 1.4 },
  { id: 'ember', name: 'Ember', note: '低延迟', scores: { reasoning: 81, coding: 83, writing: 82, tools: 85, retrieval: 78 }, cost: 8, latency: 0.9 },
  { id: 'fjord', name: 'Fjord', note: '可私有部署', scores: { reasoning: 79, coding: 82, writing: 71, tools: 74, retrieval: 81 }, cost: 16, latency: 3.5 }
]

export const COST_MAX = 55
export const LATENCY_MAX = 8

export const PREFERENCES: Record<Preference, { label: string; quality: number; cost: number; latency: number }> = {
  quality: { label: '质量优先', quality: 1, cost: 0, latency: 0 },
  balanced: { label: '均衡', quality: 0.75, cost: 0.125, latency: 0.125 },
  cost: { label: '成本优先', quality: 0.5, cost: 0.4, latency: 0.1 },
  speed: { label: '速度优先', quality: 0.5, cost: 0.1, latency: 0.4 }
}

export type BoardState = {
  preference: Preference
  maxCost: number
  maxLatency: number
  sort: SortKey
  descending: boolean
}

export type BoardAction =
  | { type: 'preference'; value: Preference }
  | { type: 'max-cost'; value: number }
  | { type: 'max-latency'; value: number }
  | { type: 'sort'; value: SortKey }
  | { type: 'reset-limits' }

export const initialBoardState: BoardState = { preference: 'balanced', maxCost: COST_MAX, maxLatency: LATENCY_MAX, sort: 'overall', descending: true }

const round1 = (n: number) => Math.round(n * 10) / 10
export const overall = (m: ModelResult) => round1(DIMENSIONS.reduce((sum, d) => sum + m.scores[d.id], 0) / DIMENSIONS.length)
export const withinLimits = (m: ModelResult, s: Pick<BoardState, 'maxCost' | 'maxLatency'>) => m.cost <= s.maxCost && m.latency <= s.maxLatency

/** 成本与延迟按固定量程折算成 0–100 分，因此调整上限不会改变任何模型的权衡得分。 */
export function tradeoffScore(m: ModelResult, preference: Preference) {
  const w = PREFERENCES[preference]
  return round1(w.quality * overall(m) + w.cost * (1 - m.cost / COST_MAX) * 100 + w.latency * (1 - m.latency / LATENCY_MAX) * 100)
}

export function pickWinner(s: Pick<BoardState, 'preference' | 'maxCost' | 'maxLatency'>, models = MODELS): ModelResult | null {
  return models.filter(m => withinLimits(m, s)).toSorted((a, b) => tradeoffScore(b, s.preference) - tradeoffScore(a, s.preference))[0] ?? null
}

export const metric = (m: ModelResult, key: SortKey) => (key === 'overall' ? overall(m) : key === 'cost' || key === 'latency' ? m[key] : m.scores[key])
const lowerIsBetter = (key: SortKey) => key === 'cost' || key === 'latency'

/** 超出上限的模型始终排在最后，其余按所选指标排序。 */
export function sortModels(s: BoardState, models = MODELS) {
  return models.toSorted((a, b) =>
    Number(withinLimits(b, s)) - Number(withinLimits(a, s)) ||
    (s.descending ? metric(b, s.sort) - metric(a, s.sort) : metric(a, s.sort) - metric(b, s.sort))
  )
}

export function bestValue(key: SortKey, models: ModelResult[]) {
  const values = models.map(m => metric(m, key))
  return values.length === 0 ? null : lowerIsBetter(key) ? Math.min(...values) : Math.max(...values)
}

export function boardReducer(s: BoardState, a: BoardAction): BoardState {
  switch (a.type) {
    case 'preference':
      return { ...s, preference: a.value }
    case 'max-cost':
      return { ...s, maxCost: Math.min(COST_MAX, Math.max(1, a.value)) }
    case 'max-latency':
      return { ...s, maxLatency: Math.min(LATENCY_MAX, Math.max(0.5, a.value)) }
    case 'sort':
      // 首次点击先显示“更好”的一端：分数从高到低，成本与延迟从低到高
      return s.sort === a.value ? { ...s, descending: !s.descending } : { ...s, sort: a.value, descending: !lowerIsBetter(a.value) }
    case 'reset-limits':
      return { ...s, maxCost: COST_MAX, maxLatency: LATENCY_MAX }
  }
}

const COLUMNS: { key: SortKey; label: string; unit?: string }[] = [
  { key: 'overall', label: '总分' },
  ...DIMENSIONS.map(d => ({ key: d.id, label: d.label })),
  { key: 'cost', label: '成本', unit: '元' },
  { key: 'latency', label: '延迟', unit: '秒' }
]
const Y_MIN = 70
const Y_MAX = 95
const Y_TICKS = [70, 75, 80, 85, 90, 95]
const X_TICKS = [0, 10, 20, 30, 40, 50]
const xOf = (cost: number) => (cost / COST_MAX) * 100
const yOf = (score: number) => ((score - Y_MIN) / (Y_MAX - Y_MIN)) * 100

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FOCUS_WITHIN = 'has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function AiEvalBenchmarkBoard({ defaultState = initialBoardState }: { defaultState?: BoardState }) {
  const id = useId()
  const [s, dispatch] = useReducer(boardReducer, defaultState)
  const eligible = MODELS.filter(m => withinLimits(m, s))
  const winner = pickWinner(s)
  const rows = sortModels(s)
  const limited = s.maxCost < COST_MAX || s.maxLatency < LATENCY_MAX

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8">
        <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>模型评测对比</h2>
        <p className="mt-1 max-w-prose text-sm text-muted-foreground">六个模型在同一套 1,200 题客服与研发任务上的得分，满分 100。示例数据。</p>

        <div className="mt-6 flex flex-wrap items-end gap-x-8 gap-y-5 border-y border-border py-5">
          <fieldset>
            <legend className="text-sm font-strong">选型偏好</legend>
            <div className="mt-2 flex flex-wrap overflow-hidden rounded-md border border-input">
              {(Object.keys(PREFERENCES) as Preference[]).map(p => (
                <label
                  key={p}
                  className={`inline-flex h-control-md cursor-pointer items-center px-3 text-sm transition-colors motion-reduce:transition-none max-md:min-h-touch ${FOCUS_WITHIN} ${
                    s.preference === p ? 'bg-secondary font-strong text-secondary-foreground' : 'bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                  }`}
                >
                  <input type="radio" name={`${id}-preference`} value={p} checked={s.preference === p} onChange={() => dispatch({ type: 'preference', value: p })} className="sr-only" />
                  {PREFERENCES[p].label}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="min-w-44 flex-1">
            <label htmlFor={`${id}-cost`} className="flex justify-between gap-3 text-sm">
              <span className="font-strong">成本上限</span>
              <span className="font-numeric tabular-nums">{s.maxCost} 元 / 百万 token</span>
            </label>
            <input id={`${id}-cost`} type="range" min={1} max={COST_MAX} step={1} value={s.maxCost} onChange={e => dispatch({ type: 'max-cost', value: Number(e.target.value) })} className={`mt-2 h-control-sm w-full cursor-pointer accent-primary max-md:min-h-touch ${FOCUS}`} />
          </div>
          <div className="min-w-44 flex-1">
            <label htmlFor={`${id}-latency`} className="flex justify-between gap-3 text-sm">
              <span className="font-strong">延迟上限</span>
              <span className="font-numeric tabular-nums">{s.maxLatency.toFixed(1)} 秒</span>
            </label>
            <input id={`${id}-latency`} type="range" min={0.5} max={LATENCY_MAX} step={0.1} value={s.maxLatency} onChange={e => dispatch({ type: 'max-latency', value: Number(e.target.value) })} className={`mt-2 h-control-sm w-full cursor-pointer accent-primary max-md:min-h-touch ${FOCUS}`} />
          </div>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-x-10 gap-y-7 @4xl:grid-cols-12">
          <div role="status" data-winner={winner?.id ?? 'none'} className="@4xl:col-span-4">
            {winner ? (
              <>
                <p className="flex items-center gap-2 text-sm"><Trophy aria-hidden className="size-4 text-primary" />{PREFERENCES[s.preference].label}时推荐</p>
                <p className="mt-1 text-4xl" style={HEADING}>{winner.name}</p>
                <p className="mt-3 max-w-prose text-base">
                  总分 {overall(winner)}，每百万 token {winner.cost} 元，P95 延迟 {winner.latency.toFixed(1)} 秒。
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {eligible.length === MODELS.length ? '六个模型都在上限以内。' : `${eligible.length} 个模型在上限以内，${MODELS.length - eligible.length} 个被排除。`}
                </p>
              </>
            ) : (
              <>
                <p className="text-xl" style={HEADING}>没有模型同时满足两个上限</p>
                <p className="mt-2 text-sm text-muted-foreground">放宽成本或延迟，再看推荐结果。</p>
              </>
            )}
            {limited && (
              <button type="button" onClick={() => dispatch({ type: 'reset-limits' })} className={`mt-4 h-control-md cursor-pointer rounded-md border border-input bg-background px-4 text-sm text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
                取消上限
              </button>
            )}
          </div>

          <figure className="min-w-0 @4xl:col-span-8">
            <figcaption className="text-sm"><span className="font-strong">总分与成本</span><span className="text-muted-foreground">，越靠左上越划算。空心点超出上限。</span></figcaption>
            <div className="mt-4 pr-2 pb-11 pl-9">
              <div data-plot="cost-quality" className="relative h-64 border-b border-l border-border">
                {Y_TICKS.map(t => (
                  <span key={t} aria-hidden className="absolute inset-x-0" style={{ bottom: `${yOf(t)}%` }}>
                    {t > Y_MIN && <span className="absolute inset-x-0 border-t border-border opacity-60" />}
                    <span className="absolute right-full mr-2 translate-y-1/2 font-numeric text-xs text-muted-foreground tabular-nums" style={{ bottom: 0 }}>{t}</span>
                  </span>
                ))}
                {X_TICKS.map(t => (
                  <span key={t} aria-hidden className="absolute top-full mt-1.5 -translate-x-1/2 font-numeric text-xs text-muted-foreground tabular-nums" style={{ left: `${xOf(t)}%` }}>{t}</span>
                ))}
                <span aria-hidden className="absolute top-full right-0 mt-6 text-xs text-muted-foreground">元 / 百万 token</span>
                {s.maxCost < COST_MAX && (
                  <span aria-hidden data-limit-line={s.maxCost} className="absolute inset-y-0 right-0 border-l-2 border-dashed border-primary bg-surface-sunken opacity-60" style={{ left: `${xOf(s.maxCost)}%` }} />
                )}
                <ul aria-label="各模型的总分与成本">
                  {MODELS.map(m => {
                    const inside = withinLimits(m, s)
                    const best = m.id === winner?.id
                    const flip = xOf(m.cost) > 60
                    return (
                      <li key={m.id} className="absolute hover:z-10 focus-within:z-10" style={{ left: `${xOf(m.cost)}%`, bottom: `${yOf(overall(m))}%` }}>
                        <span tabIndex={0} role="img" aria-label={`${m.name}，总分 ${overall(m)}，成本 ${m.cost} 元，延迟 ${m.latency.toFixed(1)} 秒${inside ? '' : '，超出上限'}`} data-dot={m.id} data-inside={inside} className={`group absolute flex size-7 -translate-x-1/2 translate-y-1/2 items-center justify-center rounded-full ${FOCUS}`} style={{ bottom: 0 }}>
                          <span aria-hidden className={`rounded-full border-2 ${best ? 'size-4 border-primary bg-primary' : inside ? 'size-3 border-muted-foreground bg-muted-foreground' : 'size-3 border-muted-foreground bg-background'}`} />
                          <span className={`absolute whitespace-nowrap ${flip ? 'right-full' : 'left-full'} text-sm ${best ? 'font-strong text-foreground' : 'text-muted-foreground'}`}>{m.name}</span>
                          <span className={`pointer-events-none absolute bottom-full rounded-md border border-border bg-popover px-3 py-2 text-xs whitespace-nowrap text-popover-foreground opacity-0 shadow-md group-hover:opacity-100 group-focus-visible:opacity-100 ${flip ? 'right-0' : 'left-0'}`}>
                            <span className="block">总分 {overall(m)}</span>
                            <span className="block">成本 {m.cost} 元</span>
                            <span className="block">延迟 {m.latency.toFixed(1)} 秒</span>
                            {!inside && <span className="block">超出上限</span>}
                          </span>
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </div>
          </figure>
        </div>

        <div role="region" aria-label="模型得分表" tabIndex={0} className={`relative mt-6 overflow-x-auto border-y border-border ${FOCUS}`}>
          <table className="w-full text-sm">
            <caption className="sr-only">各模型得分、成本与延迟，点击表头排序</caption>
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="px-3 py-2 text-left font-strong whitespace-nowrap">模型</th>
                {COLUMNS.map(c => {
                  const active = s.sort === c.key
                  const Icon = active ? (s.descending ? ArrowDown : ArrowUp) : ChevronsUpDown
                  return (
                    <th key={c.key} scope="col" aria-sort={active ? (s.descending ? 'descending' : 'ascending') : undefined} className="p-1 text-right">
                      <button type="button" onClick={() => dispatch({ type: 'sort', value: c.key })} className={`inline-flex h-control-sm cursor-pointer items-center gap-1 rounded-sm px-2 whitespace-nowrap transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS} ${active ? 'font-strong text-foreground' : 'text-muted-foreground'}`}>
                        {c.label}{c.unit && `（${c.unit}）`}
                        <Icon aria-hidden className="size-3.5" />
                      </button>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map(m => {
                const inside = withinLimits(m, s)
                const best = m.id === winner?.id
                return (
                  <tr key={m.id} data-model={m.id} data-eligible={inside} className={best ? 'bg-secondary text-secondary-foreground' : inside ? '' : 'text-muted-foreground'}>
                    <th scope="row" className="px-3 py-3 text-left font-normal whitespace-nowrap">
                      <span className="flex items-center gap-1.5 text-base font-strong">{m.name}{best && <><Trophy aria-hidden className="size-4" /><span className="sr-only">，当前推荐</span></>}</span>
                      <span className="text-muted-foreground">{inside ? m.note : '超出上限'}</span>
                    </th>
                    {COLUMNS.map(c => {
                      const value = metric(m, c.key)
                      const top = inside && value === bestValue(c.key, eligible)
                      return (
                        <td key={c.key} data-best={top || undefined} className="px-3 py-3 text-right font-numeric whitespace-nowrap tabular-nums">
                          <span className={top ? 'border-b-2 border-primary pb-0.5 font-strong' : ''}>{c.key === 'overall' || c.key === 'latency' ? value.toFixed(1) : value}</span>
                          {top && <span className="sr-only">，本列最佳</span>}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">下划线标出上限以内每列的最佳值。</p>
      </div>
    </section>
  )
}
