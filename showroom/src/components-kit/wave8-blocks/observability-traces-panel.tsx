import { useEffect, useId, useReducer, useRef, type KeyboardEvent } from 'react'
import { CircleAlert, X } from 'lucide-react'

export type ServiceId = 'gateway' | 'order' | 'seat' | 'pay' | 'db'
export type Span = {
  id: string
  parent: string | null
  name: string
  service: ServiceId
  /** 相对链路起点的毫秒数 */
  start: number
  dur: number
  error?: string
  attrs?: [string, string][]
}
export type Trace = { id: string; name: string; time: string; spans: Span[] }

export const SERVICES: Record<ServiceId, { label: string; bar: string }> = {
  gateway: { label: '网关', bar: 'bg-chart-1' },
  order: { label: '订单服务', bar: 'bg-chart-2' },
  seat: { label: '座位服务', bar: 'bg-chart-3' },
  pay: { label: '支付服务', bar: 'bg-chart-4' },
  db: { label: '数据库', bar: 'bg-chart-5' }
}
const SERVICE_IDS = Object.keys(SERVICES) as ServiceId[]

export const TRACES: Trace[] = [
  {
    id: '7f3a91c2', name: 'POST /orders', time: '20:00:03',
    spans: [
      { id: 'a1', parent: null, name: '提交订单', service: 'gateway', start: 0, dur: 1840, attrs: [['http.status_code', '201'], ['show.id', 'swan-lake-0808']] },
      { id: 'a2', parent: 'a1', name: '校验登录', service: 'gateway', start: 12, dur: 46, attrs: [['user.tier', '银卡']] },
      { id: 'a3', parent: 'a1', name: '创建订单', service: 'order', start: 64, dur: 1756, attrs: [['order.seats', '2']] },
      { id: 'a4', parent: 'a3', name: '锁定座位', service: 'seat', start: 80, dur: 1160, attrs: [['seat.area', '池座 6 排'], ['lock.ttl', '600 s']] },
      { id: 'a5', parent: 'a4', name: 'SELECT seats', service: 'db', start: 92, dur: 36, attrs: [['db.rows', '2']] },
      { id: 'a6', parent: 'a4', name: 'UPDATE seats', service: 'db', start: 140, dur: 1070, attrs: [['db.rows', '2'], ['db.lock_wait', '1,018 ms'], ['db.index', '未命中，全表扫描']] },
      { id: 'a7', parent: 'a3', name: '计算优惠', service: 'order', start: 1250, dur: 80, attrs: [['promo.code', '开票首日']] },
      { id: 'a8', parent: 'a3', name: '查询会员等级', service: 'order', start: 1250, dur: 160, attrs: [['cache.hit', 'false']] },
      { id: 'a9', parent: 'a3', name: '创建支付单', service: 'pay', start: 1420, dur: 360, attrs: [['pay.channel', '银联']] },
      { id: 'a10', parent: 'a9', name: '请求收银台', service: 'pay', start: 1440, dur: 310, attrs: [['http.status_code', '200']] }
    ]
  },
  {
    id: 'b04e6d18', name: 'POST /orders', time: '20:00:07',
    spans: [
      { id: 'b1', parent: null, name: '提交订单', service: 'gateway', start: 0, dur: 3120, error: '下游返回 504，订单未创建', attrs: [['http.status_code', '504']] },
      { id: 'b2', parent: 'b1', name: '创建订单', service: 'order', start: 40, dur: 3060, error: '支付单创建失败，座位已释放', attrs: [['order.seats', '4']] },
      { id: 'b3', parent: 'b2', name: '锁定座位', service: 'seat', start: 60, dur: 120, attrs: [['seat.area', '楼座 2 排']] },
      { id: 'b4', parent: 'b2', name: '创建支付单', service: 'pay', start: 190, dur: 2880, error: '重试 1 次后仍超时', attrs: [['pay.channel', '银联'], ['retry.count', '1']] },
      { id: 'b5', parent: 'b4', name: '请求收银台', service: 'pay', start: 200, dur: 1400, error: '1,400 ms 内没有响应', attrs: [['peer', 'cashier-02']] },
      { id: 'b6', parent: 'b4', name: '再次请求收银台', service: 'pay', start: 1660, dur: 1400, error: '1,400 ms 内没有响应', attrs: [['peer', 'cashier-02']] }
    ]
  },
  {
    id: '2c95fe70', name: 'GET /seats', time: '20:00:09',
    spans: [
      { id: 'c1', parent: null, name: '打开座位图', service: 'gateway', start: 0, dur: 486, attrs: [['http.status_code', '200']] },
      { id: 'c2', parent: 'c1', name: '拼装座位图', service: 'seat', start: 10, dur: 468, attrs: [['seat.total', '1,280']] },
      { id: 'c3', parent: 'c2', name: 'SELECT areas', service: 'db', start: 16, dur: 24, attrs: [['db.rows', '4']] },
      { id: 'c4', parent: 'c2', name: 'SELECT seats，池座', service: 'db', start: 44, dur: 102, attrs: [['db.rows', '520']] },
      { id: 'c5', parent: 'c2', name: 'SELECT seats，楼座', service: 'db', start: 150, dur: 98, attrs: [['db.rows', '440']] },
      { id: 'c6', parent: 'c2', name: 'SELECT seats，包厢', service: 'db', start: 252, dur: 106, attrs: [['db.rows', '60']] },
      { id: 'c7', parent: 'c2', name: 'SELECT seats，站席', service: 'db', start: 362, dur: 96, attrs: [['db.rows', '260']] }
    ]
  },
  {
    id: 'e81b3f05', name: 'GET /shows/swan-lake', time: '20:00:12',
    spans: [
      { id: 'd1', parent: null, name: '打开演出详情', service: 'gateway', start: 0, dur: 94, attrs: [['http.status_code', '200']] },
      { id: 'd2', parent: 'd1', name: '读取演出缓存', service: 'order', start: 8, dur: 12, attrs: [['cache.hit', 'true']] },
      { id: 'd3', parent: 'd1', name: '查询余票', service: 'seat', start: 22, dur: 64, attrs: [['seat.left', '37']] }
    ]
  }
]

export const LATENCIES = [{ min: 0, label: '全部' }, { min: 300, label: '300 ms 以上' }, { min: 1000, label: '1 s 以上' }]

const endOf = (s: Span) => s.start + s.dur
export const rootOf = (t: Trace) => t.spans.find(s => s.parent === null)!
export const hasError = (t: Trace) => t.spans.some(s => s.error)
export const formatMs = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${ms} ms`)

/** 深度优先展开成瀑布的行，同级按开始时间排列 */
export function flatten(spans: Span[], parent: string | null = null, depth = 0): { span: Span; depth: number }[] {
  return spans.filter(s => s.parent === parent).toSorted((a, b) => a.start - b.start)
    .flatMap(span => [{ span, depth }, ...flatten(spans, span.id, depth + 1)])
}

/** 自身耗时：扣掉子节点覆盖的时间，并行的子节点只扣一次 */
export function selfTime(spans: Span[], span: Span) {
  let covered = 0
  let cursor = span.start
  for (const c of spans.filter(s => s.parent === span.id).toSorted((a, b) => a.start - b.start)) {
    const from = Math.max(c.start, cursor)
    const to = Math.min(endOf(c), endOf(span))
    if (to > from) { covered += to - from; cursor = to }
  }
  return span.dur - covered
}

export type Segment = { id: string; from: number; to: number }
/** 关键路径：从终点往回走，始终跟着最晚结束的子节点。各段首尾相接，合计等于总耗时 */
export function criticalPath(trace: Trace): Segment[] {
  const out: Segment[] = []
  const walk = (span: Span, end: number) => {
    let cursor = end
    for (const c of trace.spans.filter(s => s.parent === span.id).toSorted((a, b) => endOf(b) - endOf(a))) {
      const to = Math.min(endOf(c), cursor)
      if (to <= Math.max(c.start, span.start)) continue
      if (to < cursor) out.push({ id: span.id, from: to, to: cursor })
      walk(c, to)
      cursor = c.start
    }
    if (cursor > span.start) out.push({ id: span.id, from: span.start, to: cursor })
  }
  const root = rootOf(trace)
  walk(root, endOf(root))
  return out.toReversed()
}
export const criticalMs = (path: Segment[], id: string) => path.filter(p => p.id === id).reduce((n, p) => n + p.to - p.from, 0)
/** 关键路径上占时最长的节点，也就是最值得先优化的一处 */
export function bottleneck(trace: Trace) {
  const path = criticalPath(trace)
  return trace.spans.toSorted((a, b) => criticalMs(path, b.id) - criticalMs(path, a.id))[0]
}

export type TraceState = { min: number; errorsOnly: boolean; trace: string; span: string | null; cursor: string }
export type TraceAction =
  | { type: 'min'; value: number }
  | { type: 'errors-only' }
  | { type: 'clear' }
  | { type: 'trace'; id: string }
  | { type: 'open'; id: string }
  | { type: 'cursor'; id: string }
  | { type: 'close' }

export const visibleTraces = (s: Pick<TraceState, 'min' | 'errorsOnly'>) =>
  TRACES.filter(t => rootOf(t).dur >= s.min && (!s.errorsOnly || hasError(t)))
export const initialTraceState: TraceState = { min: 0, errorsOnly: false, trace: '7f3a91c2', span: null, cursor: 'a1' }

const pick = (s: TraceState, t: Trace): TraceState => (t.id === s.trace ? s : { ...s, trace: t.id, span: null, cursor: rootOf(t).id })
/** 当前链路被筛掉时换成结果里的第一条 */
const settle = (s: TraceState) => {
  const list = visibleTraces(s)
  return list.length === 0 || list.some(t => t.id === s.trace) ? s : pick(s, list[0])
}

export function traceReducer(s: TraceState, a: TraceAction): TraceState {
  switch (a.type) {
    case 'min': return settle({ ...s, min: a.value })
    case 'errors-only': return settle({ ...s, errorsOnly: !s.errorsOnly })
    case 'clear': return { ...s, min: 0, errorsOnly: false }
    case 'trace': return pick(s, TRACES.find(t => t.id === a.id)!)
    case 'open': return { ...s, span: s.span === a.id ? null : a.id, cursor: a.id }
    case 'cursor': return { ...s, cursor: a.id }
    case 'close': return { ...s, span: null }
  }
}

/** 瀑布里的方向键移动，越界时停在首尾；其他按键返回 null */
export function moveCursor(ids: string[], from: string, key: string) {
  const i = ids.indexOf(from)
  const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: ids.length - 1 }[key]
  return to === undefined ? null : ids[Math.min(ids.length - 1, Math.max(0, to))]
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const SEGMENT = 'relative inline-flex h-control-md cursor-pointer items-center px-3 text-sm has-checked:bg-primary has-checked:font-strong has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring max-md:min-h-touch'

export function ObservabilityTracesPanel({ defaultState = initialTraceState }: { defaultState?: TraceState }) {
  const id = useId()
  const [s, dispatch] = useReducer(traceReducer, defaultState)
  const rowsRef = useRef<HTMLOListElement>(null)
  const drawerRef = useRef<HTMLHeadingElement>(null)
  const moveFocus = useRef(false)
  const list = visibleTraces(s)
  const trace = TRACES.find(t => t.id === s.trace)!
  const root = rootOf(trace)
  const rows = flatten(trace.spans)
  const path = criticalPath(trace)
  const slowest = bottleneck(trace)
  const span = trace.spans.find(x => x.id === s.span)
  const longest = Math.max(...TRACES.map(t => rootOf(t).dur))
  const pct = (ms: number) => `${(ms / root.dur) * 100}%`

  const focusRow = (row: string) => rowsRef.current?.querySelector<HTMLElement>(`[data-span="${row}"]`)?.focus()
  const open = (row: string) => {
    moveFocus.current = s.span !== row
    dispatch({ type: 'open', id: row })
  }
  // 抽屉渲染后再移动焦点，窄屏下也能直接看到详情；首次渲染不抢焦点
  useEffect(() => {
    if (moveFocus.current) drawerRef.current?.focus()
    moveFocus.current = false
  }, [s.span])
  const close = () => { if (s.span) { focusRow(s.span); dispatch({ type: 'close' }) } }
  const onKey = (e: KeyboardEvent) => {
    const next = moveCursor(rows.map(r => r.span.id), s.cursor, e.key)
    if (!next) return
    e.preventDefault()
    dispatch({ type: 'cursor', id: next })
    focusRow(next)
  }

  return (
    <section aria-label="链路追踪" onKeyDown={e => { if (e.key === 'Escape') close() }} className="@container bg-background text-foreground">
      <header className="flex flex-wrap items-end justify-between gap-5 px-5 pt-8 pb-5 @3xl:px-8">
        <div>
          <h2 className="text-2xl" style={HEADING}>链路追踪</h2>
          <p className="mt-1 text-sm text-muted-foreground">《天鹅湖》开票后 15 秒内的采样请求</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <fieldset className="min-w-0 flex overflow-hidden rounded-md border border-input">
            <legend className="sr-only">按总耗时筛选</legend>
            {LATENCIES.map(l => (
              <label key={l.min} className={SEGMENT}>
                <input type="radio" name={`${id}-min`} checked={s.min === l.min} onChange={() => dispatch({ type: 'min', value: l.min })} className="sr-only" />
                {l.label}
              </label>
            ))}
          </fieldset>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm max-md:min-h-touch">
            <input type="checkbox" checked={s.errorsOnly} onChange={() => dispatch({ type: 'errors-only' })} className={`size-4 cursor-pointer accent-primary ${FOCUS}`} />
            只看出错
          </label>
        </div>
      </header>
      <p role="status" className="sr-only">{`找到 ${list.length} 条链路`}</p>

      {list.length === 0 ? (
        <div data-empty="true" className="border-t border-border px-5 py-10 text-sm @3xl:px-8">
          <p>没有符合条件的链路。</p>
          <button type="button" onClick={() => dispatch({ type: 'clear' })} className={`mt-2 cursor-pointer rounded-sm font-strong text-primary underline underline-offset-4 max-md:min-h-touch ${FOCUS}`}>清除筛选</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 border-t border-border @4xl:grid-cols-12">
          <ul aria-label="链路" className="divide-y divide-border border-border @max-4xl:border-b @4xl:col-span-3 @4xl:border-r">
            {list.map(t => {
              const { dur } = rootOf(t)
              return (
                <li key={t.id}>
                  <button type="button" data-trace={t.id} aria-current={t.id === s.trace ? 'true' : undefined} onClick={() => dispatch({ type: 'trace', id: t.id })} className={`block w-full cursor-pointer px-5 py-3 text-left aria-current:bg-secondary aria-current:text-secondary-foreground @3xl:px-8 @4xl:pr-4 max-md:min-h-touch ${FOCUS}`}>
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 font-mono text-sm break-words">{t.name}</span>
                      <span className="shrink-0 font-numeric text-sm font-strong tabular-nums">{formatMs(dur)}</span>
                    </span>
                    <span aria-hidden className="mt-2 block h-1 bg-muted"><span className={`block h-full ${hasError(t) ? 'bg-destructive' : 'bg-foreground'}`} style={{ width: `${(dur / longest) * 100}%` }} /></span>
                    <span className="mt-1.5 flex justify-between gap-3 text-sm"><span className="font-numeric tabular-nums">{t.time}</span><span>{hasError(t) ? '出错' : '成功'}</span></span>
                  </button>
                </li>
              )
            })}
          </ul>

          <div className={`min-w-0 px-5 py-6 @3xl:px-8 ${span ? '@4xl:col-span-6 @4xl:px-6' : '@4xl:col-span-9'}`}>
            <h3 className="text-lg" style={HEADING}>{hasError(trace) ? `${root.name}失败，耗时 ${formatMs(root.dur)}` : `${root.name}用了 ${formatMs(root.dur)}`}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              最该先看{SERVICES[slowest.service].label}的“{slowest.name}”，它占总耗时的 {Math.round((criticalMs(path, slowest.id) / root.dur) * 100)}%。
            </p>

            <div aria-hidden className="mt-5 grid grid-cols-12 text-sm text-muted-foreground">
              <div className="col-span-12 flex justify-between font-numeric tabular-nums @2xl:col-span-8 @2xl:col-start-5"><span>0</span><span>{formatMs(root.dur / 2)}</span><span>{formatMs(root.dur)}</span></div>
            </div>
            <ol ref={rowsRef} aria-label="节点瀑布，方向键上下移动" onKeyDown={onKey} className="mt-1 border-y border-border">
              {rows.map(({ span: x, depth }) => (
                <li key={x.id}>
                  <button type="button" data-span={x.id} data-critical={criticalMs(path, x.id) > 0} tabIndex={x.id === s.cursor ? 0 : -1} aria-expanded={x.id === s.span} aria-controls={x.id === s.span ? `${id}-drawer` : undefined} onClick={() => open(x.id)} onFocus={() => dispatch({ type: 'cursor', id: x.id })} className={`grid w-full cursor-pointer grid-cols-12 items-center gap-y-1 py-1.5 text-left aria-expanded:bg-secondary aria-expanded:text-secondary-foreground max-md:min-h-touch ${FOCUS}`}>
                    <span className="col-span-12 flex min-w-0 items-center gap-1.5 pr-3 text-sm @2xl:col-span-4" style={{ paddingLeft: `${depth * 0.75}rem` }}>
                      {x.error && <CircleAlert aria-hidden className="size-4 shrink-0 text-destructive" />}
                      <span className="min-w-0 truncate">{x.name}</span>
                      <span className="sr-only">，{SERVICES[x.service].label}{x.error ? '，出错' : ''}，耗时</span>
                      <span className="ml-auto shrink-0 font-numeric tabular-nums">{formatMs(x.dur)}</span>
                    </span>
                    <span aria-hidden className="relative col-span-12 h-4 border-x border-border @2xl:col-span-8">
                      <span className="absolute inset-y-0 left-1/2 w-px bg-border" />
                      <span className={`absolute inset-y-0.5 min-w-0.5 opacity-45 ${SERVICES[x.service].bar}`} style={{ left: pct(x.start), width: pct(x.dur) }} />
                      {path.filter(p => p.id === x.id).map(p => (
                        <span key={p.from} className={`absolute inset-y-0.5 border-b-2 border-foreground ${SERVICES[x.service].bar}`} style={{ left: pct(p.from), width: pct(p.to - p.from) }} />
                      ))}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            <ul aria-label="图例" className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
              {SERVICE_IDS.filter(k => trace.spans.some(x => x.service === k)).map(k => (
                <li key={k} className="inline-flex items-center gap-2"><span aria-hidden className={`size-3 ${SERVICES[k].bar}`} />{SERVICES[k].label}</li>
              ))}
              <li className="inline-flex items-center gap-2"><span aria-hidden className="w-5 border-b-2 border-foreground" />决定总耗时的部分</li>
            </ul>
          </div>

          {span && (
            <div id={`${id}-drawer`} role="region" aria-labelledby={`${id}-span`} data-drawer={span.id} className="border-border bg-card px-5 py-6 text-card-foreground @max-4xl:border-t @3xl:px-8 @4xl:col-span-3 @4xl:border-l @4xl:px-5">
              <div className="flex items-start justify-between gap-3">
                <h3 id={`${id}-span`} ref={drawerRef} tabIndex={-1} className="min-w-0 text-lg break-words outline-none" style={HEADING}>{span.name}</h3>
                <button type="button" onClick={close} className={`inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground max-md:min-h-touch max-md:min-w-touch ${FOCUS}`}>
                  <X aria-hidden className="size-4" /><span className="sr-only">关闭详情</span>
                </button>
              </div>
              {span.error && <p className="mt-2 flex items-start gap-1.5 text-sm text-destructive"><CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />{span.error}</p>}
              <dl className="mt-4 divide-y divide-border border-y border-border text-sm">
                {[
                  ['服务', SERVICES[span.service].label],
                  ['开始于', formatMs(span.start)],
                  ['耗时', formatMs(span.dur)],
                  ['自身耗时', formatMs(selfTime(trace.spans, span))],
                  ['影响总耗时', formatMs(criticalMs(path, span.id))]
                ].map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-muted-foreground">{k}</dt><dd className="font-numeric tabular-nums">{v}</dd></div>)}
              </dl>
              {span.attrs && (
                <>
                  <h4 className="mt-5 text-sm font-strong">属性</h4>
                  <dl className="mt-1 text-sm">
                    {span.attrs.map(([k, v]) => <div key={k} className="py-1.5"><dt className="font-mono text-muted-foreground">{k}</dt><dd className="break-words">{v}</dd></div>)}
                  </dl>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
