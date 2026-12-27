import { useEffect, useId, useReducer, useRef } from 'react'
import { Copy, LoaderCircle, RotateCw, Search } from 'lucide-react'

export type EventType = 'order.paid' | 'order.refunded' | 'customer.created' | 'invoice.overdue'
export type StatusFilter = 'all' | 'success' | 'failed'
export type PayloadView = 'body' | 'headers' | 'response'
/** code 为 0 表示对方服务器在时限内没有响应 */
export type Attempt = { id: number; time: string; code: number; duration: number; response: string; manual?: boolean }
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json }

export type WebhookEvent = {
  id: string
  type: EventType
  time: string
  payload: Json
  /** 按时间正序，最后一条为最新结果 */
  attempts: Attempt[]
  /** 模拟对方服务器在重放时的表现 */
  replay: { code: number; duration: number; response: string }
}

export const ENDPOINT = 'https://api.example.com/hooks/orders'

const TYPES: Record<EventType, string> = {
  'order.paid': '订单已支付',
  'order.refunded': '订单已退款',
  'customer.created': '新增客户',
  'invoice.overdue': '账单逾期'
}
const OK = '{"received":true}'

export const EVENTS: WebhookEvent[] = [
  {
    id: 'evt_7Qk2',
    type: 'order.paid',
    time: '14:32:08',
    payload: { id: 'evt_7Qk2', type: 'order.paid', data: { order_id: 'SO-20931', amount: 26800, currency: 'CNY', customer: { name: '林知夏', email: 'lin@example.com' }, items: [{ sku: 'TEA-012', quantity: 2 }], coupon: null, first_order: true } },
    attempts: [
      { id: 1, time: '14:32:09', code: 500, duration: 812, response: '{"error":"inventory service unavailable"}' },
      { id: 2, time: '14:33:09', code: 500, duration: 794, response: '{"error":"inventory service unavailable"}' }
    ],
    replay: { code: 200, duration: 146, response: OK }
  },
  {
    id: 'evt_7Qh9',
    type: 'customer.created',
    time: '14:30:51',
    payload: { id: 'evt_7Qh9', type: 'customer.created', data: { customer_id: 'CU-5518', name: '周闻笛', source: 'mini_program', marketing_opt_in: false } },
    attempts: [{ id: 1, time: '14:30:51', code: 200, duration: 128, response: OK }],
    replay: { code: 200, duration: 131, response: OK }
  },
  {
    id: 'evt_7Qf4',
    type: 'order.refunded',
    time: '14:27:16',
    payload: { id: 'evt_7Qf4', type: 'order.refunded', data: { order_id: 'SO-20877', refund_id: 'RF-3302', amount: 9900, reason: '尺码不合适', partial: true } },
    attempts: [{ id: 1, time: '14:27:17', code: 401, duration: 64, response: '{"error":"invalid signature"}' }],
    replay: { code: 401, duration: 61, response: '{"error":"invalid signature"}' }
  },
  {
    id: 'evt_7Qd1',
    type: 'order.paid',
    time: '14:21:40',
    payload: { id: 'evt_7Qd1', type: 'order.paid', data: { order_id: 'SO-20930', amount: 15600, currency: 'CNY', customer: { name: '许砚', email: 'xu@example.com' }, items: [{ sku: 'CUP-004', quantity: 1 }, { sku: 'TEA-007', quantity: 3 }], coupon: 'SUMMER', first_order: false } },
    attempts: [{ id: 1, time: '14:21:40', code: 200, duration: 152, response: OK }],
    replay: { code: 200, duration: 149, response: OK }
  },
  {
    id: 'evt_7Qb8',
    type: 'invoice.overdue',
    time: '14:15:03',
    payload: { id: 'evt_7Qb8', type: 'invoice.overdue', data: { invoice_id: 'IN-1184', amount_due: 480000, days_overdue: 7, reminders: [1, 3, 7] } },
    attempts: [{ id: 1, time: '14:15:13', code: 0, duration: 10000, response: '' }],
    replay: { code: 202, duration: 3420, response: '{"queued":true}' }
  },
  {
    id: 'evt_7Q93',
    type: 'order.paid',
    time: '14:09:27',
    payload: { id: 'evt_7Q93', type: 'order.paid', data: { order_id: 'SO-20929', amount: 4200, currency: 'CNY', customer: { name: '沈予安', email: 'shen@example.com' }, items: [{ sku: 'BAG-001', quantity: 1 }], coupon: null, first_order: false } },
    attempts: [
      { id: 1, time: '14:09:28', code: 503, duration: 210, response: '{"error":"deploying"}' },
      { id: 2, time: '14:10:28', code: 200, duration: 163, response: OK }
    ],
    replay: { code: 200, duration: 158, response: OK }
  }
]

export const latest = (e: WebhookEvent) => e.attempts[e.attempts.length - 1]
export const succeeded = (code: number) => code >= 200 && code < 300

export function statusText(code: number) {
  if (code === 0) return '超时'
  if (succeeded(code)) return '成功'
  if (code === 401) return '签名无效'
  return code >= 500 ? '对方服务器出错' : '请求被拒绝'
}

/** 告诉用户下一步该做什么，而不只是重复状态码。 */
export function adviceFor(code: number) {
  if (code === 0) return '对方服务器 10 秒内没有响应。请先返回 2xx，再异步处理业务逻辑。'
  if (code === 401) return '签名校验没有通过，重放也会失败。请核对接收端使用的签名密钥。'
  if (code >= 500) return '接收端内部出错。修复后可以重放这条事件。'
  return succeeded(code) ? '' : '接收端拒绝了请求，请检查它支持的事件类型。'
}

export type DebuggerState = {
  events: WebhookEvent[]
  selected: string
  type: EventType | 'all'
  status: StatusFilter
  query: string
  view: PayloadView
  replaying: string[]
  notice: string
}
export type DebuggerAction =
  | { type: 'select'; id: string }
  | { type: 'type'; value: EventType | 'all' }
  | { type: 'status'; value: StatusFilter }
  | { type: 'query'; value: string }
  | { type: 'view'; value: PayloadView }
  | { type: 'clear' }
  | { type: 'replay'; id: string }
  | { type: 'replayed'; id: string }
  | { type: 'notice'; value: string }

export const initialDebuggerState: DebuggerState = { events: EVENTS, selected: 'evt_7Qk2', type: 'all', status: 'all', query: '', view: 'body', replaying: [], notice: '' }

export function filterEvents(s: Pick<DebuggerState, 'events' | 'type' | 'status' | 'query'>) {
  const q = s.query.trim().toLowerCase()
  return s.events.filter(e =>
    (s.type === 'all' || e.type === s.type) &&
    (s.status === 'all' || succeeded(latest(e).code) === (s.status === 'success')) &&
    (!q || JSON.stringify(e.payload).toLowerCase().includes(q))
  )
}

export function debuggerReducer(s: DebuggerState, a: DebuggerAction): DebuggerState {
  switch (a.type) {
    case 'select':
      return { ...s, selected: a.id, notice: '' }
    case 'type':
      return { ...s, type: a.value }
    case 'status':
      return { ...s, status: a.value }
    case 'query':
      return { ...s, query: a.value }
    case 'view':
      return { ...s, view: a.value }
    case 'clear':
      return { ...s, type: 'all', status: 'all', query: '' }
    case 'replay':
      // 同一条事件重放未返回前不重复发送
      return s.replaying.includes(a.id) || !s.events.some(e => e.id === a.id) ? s : { ...s, replaying: [...s.replaying, a.id], notice: `正在重放 ${a.id}` }
    case 'replayed': {
      if (!s.replaying.includes(a.id)) return s
      const event = s.events.find(e => e.id === a.id)!
      const attempt: Attempt = { ...event.replay, id: event.attempts.length + 1, time: '刚刚', manual: true }
      return {
        ...s,
        replaying: s.replaying.filter(x => x !== a.id),
        events: s.events.map(e => (e.id === a.id ? { ...e, attempts: [...e.attempts, attempt] } : e)),
        notice: succeeded(attempt.code) ? `${a.id} 重放成功，返回 ${attempt.code}` : `${a.id} 重放失败，返回 ${attempt.code || '超时'}`
      }
    }
    case 'notice':
      return { ...s, notice: a.value }
  }
}

export type JsonToken = { text: string; kind: 'key' | 'string' | 'literal' | 'plain' }

/** 把格式化后的 JSON 切成带类型的片段，拼接起来与原文完全一致。 */
export function tokenize(json: string): JsonToken[] {
  const tokens: JsonToken[] = []
  let end = 0
  for (const m of json.matchAll(/("(?:\\.|[^"\\])*")(\s*:)?|-?\d+(?:\.\d+)?(?:e[+-]?\d+)?|true|false|null/gi)) {
    if (m.index > end) tokens.push({ text: json.slice(end, m.index), kind: 'plain' })
    const kind = m[1] ? (m[2] ? 'key' : 'string') : 'literal'
    tokens.push({ text: m[1] ?? m[0], kind })
    if (m[2]) tokens.push({ text: m[2], kind: 'plain' })
    end = m.index + m[0].length
  }
  if (end < json.length) tokens.push({ text: json.slice(end), kind: 'plain' })
  return tokens
}

export function contentOf(e: WebhookEvent, view: PayloadView) {
  if (view === 'body') return JSON.stringify(e.payload, null, 2)
  if (view === 'response') return latest(e).response ? JSON.stringify(JSON.parse(latest(e).response), null, 2) : ''
  return JSON.stringify({ 'content-type': 'application/json', 'webhook-id': e.id, 'webhook-attempt': String(latest(e).id), 'webhook-signature': 'v1,示例签名' }, null, 2)
}

const TOKEN_TONE: Record<JsonToken['kind'], string> = { key: 'font-strong text-foreground', string: 'text-success', literal: 'text-info', plain: 'text-muted-foreground' }
const STATUS_FILTERS: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'failed', label: '失败' },
  { id: 'success', label: '成功' }
]
const VIEWS: { id: PayloadView; label: string }[] = [
  { id: 'body', label: '事件内容' },
  { id: 'headers', label: '请求头' },
  { id: 'response', label: '最近响应' }
]

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FOCUS_WITHIN = 'has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const FIELD = `h-control-md rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground max-md:min-h-touch ${FOCUS}`

function StatusBadge({ code }: { code: number }) {
  const tone = succeeded(code) ? 'bg-success text-success-foreground' : code === 0 ? 'bg-warning text-warning-foreground' : 'bg-destructive text-destructive-foreground'
  return <span data-code={code} className={`inline-flex min-w-12 items-center justify-center rounded-sm px-1.5 font-numeric text-sm font-strong tabular-nums ${tone}`}>{code || '超时'}</span>
}

export function WebhookEventsDebugger({ defaultState = initialDebuggerState }: { defaultState?: DebuggerState }) {
  const id = useId()
  const [s, dispatch] = useReducer(debuggerReducer, defaultState)
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const list = filterEvents(s)
  const event = s.events.find(e => e.id === s.selected)!
  const last = latest(event)
  const busy = s.replaying.includes(event.id)
  const content = contentOf(event, s.view)
  const failed = s.events.filter(e => !succeeded(latest(e).code)).length

  // 模拟网络往返：每条重放各自计时，互不取消；离开页面时全部清理
  useEffect(() => {
    for (const eventId of s.replaying) {
      if (timers.current.has(eventId)) continue
      timers.current.set(eventId, setTimeout(() => {
        timers.current.delete(eventId)
        dispatch({ type: 'replayed', id: eventId })
      }, 900))
    }
  }, [s.replaying])
  useEffect(() => {
    const pending = timers.current
    return () => {
      pending.forEach(clearTimeout)
      pending.clear()
    }
  }, [])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(content)
      dispatch({ type: 'notice', value: '已复制到剪贴板' })
    } catch {
      dispatch({ type: 'notice', value: '浏览器不允许访问剪贴板，请选中文本后手动复制' })
    }
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <header className="border-b border-border px-5 py-6 @3xl:px-8">
        <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>Webhook 事件</h2>
        <p className="mt-1 text-sm break-all text-muted-foreground">发送到 <code className="font-mono text-foreground">{ENDPOINT}</code></p>
        <p className="mt-1 text-sm">最近 {s.events.length} 条事件，<span className={failed > 0 ? 'font-strong text-destructive' : ''}>{failed > 0 ? `${failed} 条未送达` : '全部送达'}</span></p>
      </header>

      <div className="grid grid-cols-1 @4xl:grid-cols-12">
        <div className="border-border @max-4xl:border-b @4xl:col-span-5 @4xl:border-r">
          <div className="flex flex-col gap-3 px-5 py-4 @3xl:pl-8">
            <div className="relative">
              <label htmlFor={`${id}-query`} className="sr-only">搜索事件内容</label>
              <Search aria-hidden className="pointer-events-none absolute inset-y-0 left-3 my-auto size-4 text-muted-foreground" />
              <input id={`${id}-query`} type="search" value={s.query} onChange={e => dispatch({ type: 'query', value: e.target.value })} placeholder="搜索订单号、客户或事件编号" className={`${FIELD} w-full pl-9`} />
            </div>
            <div className="flex flex-wrap gap-3">
              <div className="min-w-0 flex-1">
                <label htmlFor={`${id}-type`} className="sr-only">事件类型</label>
                <select id={`${id}-type`} value={s.type} onChange={e => dispatch({ type: 'type', value: e.target.value as EventType | 'all' })} className={`${FIELD} w-full cursor-pointer`}>
                  <option value="all">全部事件类型</option>
                  {(Object.keys(TYPES) as EventType[]).map(t => <option key={t} value={t}>{TYPES[t]}</option>)}
                </select>
              </div>
              <fieldset className="flex overflow-hidden rounded-md border border-input">
                <legend className="sr-only">送达结果</legend>
                {STATUS_FILTERS.map(f => (
                  <label key={f.id} className={`inline-flex h-control-md cursor-pointer items-center px-3 text-sm has-checked:bg-secondary has-checked:font-strong has-checked:text-secondary-foreground max-md:min-h-touch ${FOCUS_WITHIN}`}>
                    <input type="radio" name={`${id}-status`} checked={s.status === f.id} onChange={() => dispatch({ type: 'status', value: f.id })} className="sr-only" />
                    {f.label}
                  </label>
                ))}
              </fieldset>
            </div>
          </div>

          {list.length === 0 ? (
            <div data-empty="true" className="border-t border-border px-5 py-8 text-sm @3xl:pl-8">
              <p>没有符合条件的事件。</p>
              <button type="button" onClick={() => dispatch({ type: 'clear' })} className={`mt-2 cursor-pointer rounded-sm font-strong text-primary underline underline-offset-4 max-md:min-h-touch ${FOCUS}`}>清除筛选</button>
            </div>
          ) : (
            <ul aria-label="事件列表" className="divide-y divide-border border-t border-border">
              {list.map(e => (
                <li key={e.id} data-event={e.id}>
                  <button
                    type="button"
                    aria-current={e.id === event.id ? 'true' : undefined}
                    onClick={() => dispatch({ type: 'select', id: e.id })}
                    className={`flex w-full cursor-pointer items-center gap-4 border-l-4 border-transparent py-3 pr-5 pl-4 text-left transition-colors hover:bg-accent hover:text-accent-foreground aria-current:border-primary aria-current:bg-secondary aria-current:text-secondary-foreground motion-reduce:transition-none @3xl:pl-7 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring`}
                  >
                    <StatusBadge code={latest(e).code} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-strong">{TYPES[e.type]}</span>
                      <span className="block truncate font-mono text-sm text-muted-foreground">{e.id}</span>
                    </span>
                    <span className="font-numeric text-sm text-muted-foreground tabular-nums">{e.time}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <article aria-labelledby={`${id}-detail`} data-detail={event.id} className="min-w-0 px-5 py-6 @3xl:px-8 @4xl:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h3 id={`${id}-detail`} className="text-xl" style={HEADING}>{TYPES[event.type]}</h3>
              <p className="mt-0.5 font-mono text-sm text-muted-foreground">{event.type}</p>
            </div>
            <button
              type="button"
              aria-disabled={busy}
              onClick={() => dispatch({ type: 'replay', id: event.id })}
              className={`inline-flex h-control-md cursor-pointer items-center gap-2 rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors not-aria-disabled:hover:bg-primary/88 aria-disabled:cursor-progress aria-disabled:bg-muted aria-disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
            >
              {busy ? <LoaderCircle aria-hidden className="size-4" /> : <RotateCw aria-hidden className="size-4" />}
              {busy ? '正在重放' : '重放事件'}
            </button>
          </div>
          <p role="status" className="mt-2 min-h-5 text-sm">{s.notice}</p>

          <div className="mt-2 flex items-start gap-3">
            <StatusBadge code={last.code} />
            <div className="text-sm">
              <p><span className="font-strong">{statusText(last.code)}</span>，耗时 <span className="font-numeric tabular-nums">{last.duration.toLocaleString('en-US')}</span> 毫秒</p>
              {adviceFor(last.code) && <p className="mt-0.5 max-w-prose text-muted-foreground">{adviceFor(last.code)}</p>}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
            <fieldset className="flex gap-1">
              <legend className="sr-only">查看内容</legend>
              {VIEWS.map(v => (
                <label key={v.id} className={`inline-flex h-control-md cursor-pointer items-center border-b-2 border-transparent px-2 text-sm text-muted-foreground has-checked:border-primary has-checked:font-strong has-checked:text-foreground max-md:min-h-touch ${FOCUS_WITHIN}`}>
                  <input type="radio" name={`${id}-view`} checked={s.view === v.id} onChange={() => dispatch({ type: 'view', value: v.id })} className="sr-only" />
                  {v.label}
                </label>
              ))}
            </fieldset>
            {content && (
              <button type="button" onClick={copy} className={`inline-flex h-control-md cursor-pointer items-center gap-1.5 rounded-md px-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
                <Copy aria-hidden className="size-4" />复制
              </button>
            )}
          </div>
          {content ? (
            <pre tabIndex={0} aria-label={VIEWS.find(v => v.id === s.view)!.label} data-view={s.view} className={`mt-2 max-h-96 overflow-auto rounded-md bg-surface-sunken p-4 font-mono text-sm ${FOCUS}`}>
              <code>{tokenize(content).map((t, i) => <span key={i} className={TOKEN_TONE[t.kind]}>{t.text}</span>)}</code>
            </pre>
          ) : (
            <p data-view={s.view} className="mt-2 rounded-md bg-surface-sunken p-4 text-sm">对方服务器没有返回内容。</p>
          )}

          <h4 className="mt-7 text-base font-strong">发送记录</h4>
          <ol className="mt-2 divide-y divide-border border-y border-border text-sm">
            {event.attempts.toReversed().map(x => (
              <li key={x.id} data-attempt={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
                <StatusBadge code={x.code} />
                <span>第 {x.id} 次{x.manual && '，手动重放'}</span>
                <span className="ml-auto font-numeric text-muted-foreground tabular-nums">{x.duration.toLocaleString('en-US')} 毫秒</span>
                <span className="font-numeric text-muted-foreground tabular-nums">{x.time}</span>
              </li>
            ))}
          </ol>
        </article>
      </div>
    </section>
  )
}
