import { useEffect, useId, useReducer, type FormEvent } from 'react'
import { Copy, LoaderCircle, Play } from 'lucide-react'

export type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'
export type Param = {
  name: string
  in: 'path' | 'query' | 'body'
  type: 'string' | 'integer' | 'enum'
  required?: boolean
  desc: string
  options?: string[]
  min?: number
  max?: number
  /** 需要匹配的格式与出错时的说明 */
  format?: { pattern: RegExp; hint: string }
  initial: string
}
export type Status = 200 | 201 | 204 | 400 | 401 | 404 | 409
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json }
export type Endpoint = { id: string; method: Method; path: string; title: string; desc: string; params: Param[]; statuses: Status[] }
export type Values = Record<string, string>
export type Reply = { status: Status; body: Json | undefined }

export const BASE_URL = 'https://api.example.com'
const TIME = { pattern: /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/, hint: '格式应为 2026-07-22T14:00' }
const DATE = { pattern: /^\d{4}-\d{2}-\d{2}$/, hint: '格式应为 2026-07-22' }

export const ROOMS = ['r-201', 'r-302', 'r-505']
type Booking = { id: string; room: string; title: string; start: string; minutes: number; status: string }
export const BOOKINGS: Booking[] = [
  { id: 'bk_1042', room: 'r-302', title: '季度预算评审', start: '2026-07-22T10:00', minutes: 60, status: 'confirmed' },
  { id: 'bk_1043', room: 'r-201', title: '新员工入职培训', start: '2026-07-22T14:00', minutes: 90, status: 'confirmed' },
  { id: 'bk_1047', room: 'r-302', title: '供应商面谈', start: '2026-07-23T15:30', minutes: 30, status: 'tentative' }
]

export const ENDPOINTS: Endpoint[] = [
  {
    id: 'list', method: 'GET', path: '/v1/bookings', title: '查询预订', desc: '按会议室或日期查询预订，结果按开始时间排序。', statuses: [200, 400, 401],
    params: [
      { name: 'room', in: 'query', type: 'enum', desc: '会议室编号，不填则返回全部', options: ROOMS, initial: '' },
      { name: 'date', in: 'query', type: 'string', desc: '只看某一天', format: DATE, initial: '2026-07-22' },
      { name: 'limit', in: 'query', type: 'integer', desc: '最多返回几条，1 到 100', min: 1, max: 100, initial: '20' }
    ]
  },
  {
    id: 'create', method: 'POST', path: '/v1/bookings', title: '创建预订', desc: '预订一间会议室。时间与已有预订重叠时返回 409，不会覆盖。', statuses: [201, 400, 401, 409],
    params: [
      { name: 'room', in: 'body', type: 'enum', required: true, desc: '会议室编号', options: ROOMS, initial: 'r-302' },
      { name: 'title', in: 'body', type: 'string', required: true, desc: '会议名称，显示在门口的屏幕上', initial: '产品周会' },
      { name: 'start', in: 'body', type: 'string', required: true, desc: '开始时间，使用会议室所在地时区', format: TIME, initial: '2026-07-22T16:00' },
      { name: 'minutes', in: 'body', type: 'integer', required: true, desc: '时长，15 到 480 分钟', min: 15, max: 480, initial: '45' }
    ]
  },
  {
    id: 'update', method: 'PATCH', path: '/v1/bookings/{id}', title: '修改预订', desc: '只更新传入的字段，其余保持不变。', statuses: [200, 400, 401, 404],
    params: [
      { name: 'id', in: 'path', type: 'string', required: true, desc: '预订编号', initial: 'bk_1047' },
      { name: 'title', in: 'body', type: 'string', desc: '新的会议名称', initial: '' },
      { name: 'status', in: 'body', type: 'enum', desc: '预订状态', options: ['confirmed', 'tentative'], initial: 'confirmed' }
    ]
  },
  {
    id: 'cancel', method: 'DELETE', path: '/v1/bookings/{id}', title: '取消预订', desc: '取消后会议室立即释放，无法恢复。成功时没有响应内容。', statuses: [204, 401, 404],
    params: [{ name: 'id', in: 'path', type: 'string', required: true, desc: '预订编号', initial: 'bk_1043' }]
  }
]

export const STATUS_TEXT: Record<Status, string> = { 200: '成功', 201: '已创建', 204: '成功，无内容', 400: '参数有误', 401: '密钥无效', 404: '找不到预订', 409: '时间冲突' }
export const endpointOf = (id: string) => ENDPOINTS.find(e => e.id === id)!
const minutesOf = (iso: string) => Date.parse(`${iso}:00Z`) / 60000

export function checkParam(p: Param, raw: string): string {
  const value = raw.trim()
  if (!value) return p.required ? '必填' : ''
  if (p.type === 'integer') {
    const n = Number(value)
    if (!Number.isInteger(n)) return '应为整数'
    if (n < p.min! || n > p.max!) return `应在 ${p.min} 到 ${p.max} 之间`
  }
  // 位数对但不存在的日期（如 2 月 30 日）同样不接受
  if (p.format && !(p.format.pattern.test(value) && new Date(`${value.slice(0, 10)}T00:00Z`).toJSON()?.startsWith(value.slice(0, 10)))) return p.format.hint
  return ''
}
export const paramErrors = (e: Endpoint, values: Values) =>
  Object.fromEntries(e.params.map(p => [p.name, checkParam(p, values[p.name] ?? '')]).filter(([, message]) => message)) as Values

const problem = (code: string, message: string, extra: { [key: string]: Json } = {}): Json => ({ error: { code, message, ...extra } })

/** 模拟服务端：检查顺序与真实接口一致，先验密钥，再验参数，最后查数据 */
export function simulate(e: Endpoint, values: Values, authorized: boolean): Reply {
  if (!authorized) return { status: 401, body: problem('invalid_api_key', '缺少有效的 API 密钥') }
  const get = (name: string) => (values[name] ?? '').trim()
  const found = BOOKINGS.find(b => b.id === get('id'))
  // 路径参数为空或不存在，对服务端来说都是找不到
  if (e.path.includes('{id}') && !found) return { status: 404, body: problem('booking_not_found', `没有编号为 ${get('id') || '（空）'} 的预订`) }
  const errors = paramErrors(e, values)
  if (Object.keys(errors).length > 0) return { status: 400, body: problem('invalid_request', '部分参数不符合要求', { fields: errors }) }
  switch (e.id) {
    case 'list': {
      const all = BOOKINGS.filter(b => (!get('room') || b.room === get('room')) && b.start.startsWith(get('date'))).toSorted((a, b) => a.start.localeCompare(b.start))
      const data = all.slice(0, Number(get('limit') || 20))
      return { status: 200, body: { data, total: all.length, has_more: all.length > data.length } }
    }
    case 'create': {
      const start = minutesOf(get('start'))
      const minutes = Number(get('minutes'))
      const clash = BOOKINGS.find(b => b.room === get('room') && start < minutesOf(b.start) + b.minutes && minutesOf(b.start) < start + minutes)
      if (clash) return { status: 409, body: problem('time_conflict', `${clash.room} 在这段时间已有预订`, { conflict_with: clash.id }) }
      return { status: 201, body: { id: 'bk_1048', room: get('room'), title: get('title'), start: get('start'), minutes, status: 'confirmed' } }
    }
    case 'update':
      if (!get('title') && !get('status')) return { status: 400, body: problem('nothing_to_update', '至少要传入一个需要修改的字段') }
      return { status: 200, body: { ...found!, ...(get('title') && { title: get('title') }), ...(get('status') && { status: get('status') }) } }
    default: return { status: 204, body: undefined }
  }
}

export const initialValues = (e: Endpoint): Values => Object.fromEntries(e.params.map(p => [p.name, p.initial]))
/** 每个状态码的示例都由同一个模拟服务端算出，文档不会与实际行为脱节 */
export function exampleReply(e: Endpoint, status: Status): Reply {
  const base = initialValues(e)
  switch (status) {
    case 401: return simulate(e, base, false)
    case 400: return simulate(e, { ...base, ...(e.id === 'update' ? { title: '', status: '' } : e.id === 'list' ? { limit: '0' } : { minutes: '5' }) }, true)
    case 404: return simulate(e, { ...base, id: 'bk_9999' }, true)
    case 409: return simulate(e, { ...base, room: 'r-302', start: '2026-07-22T10:30' }, true)
    default: return simulate(e, base, true)
  }
}

export type Lang = 'curl' | 'fetch'
export function requestCode(e: Endpoint, values: Values, authorized: boolean, lang: Lang) {
  const filled = e.params.map(p => ({ p, value: (values[p.name] ?? '').trim() })).filter(x => x.value)
  const pick = (where: Param['in']) => filled.filter(x => x.p.in === where)
  const path = pick('path').reduce((url, x) => url.replace(`{${x.p.name}}`, encodeURIComponent(x.value)), e.path)
  const query = pick('query').map(x => `${x.p.name}=${encodeURIComponent(x.value)}`).join('&')
  const url = `${BASE_URL}${path}${query && `?${query}`}`
  const body = pick('body').length > 0 ? JSON.stringify(Object.fromEntries(pick('body').map(x => [x.p.name, x.p.type === 'integer' && Number.isFinite(Number(x.value)) ? Number(x.value) : x.value])), null, 2) : ''
  if (lang === 'curl') {
    const lines = [`curl -X ${e.method} '${url}'`]
    if (authorized) lines.push(`-H "Authorization: Bearer $ROOMS_API_KEY"`)
    // 单引号在 shell 里要先收尾、转义、再重新开始
    if (body) lines.push(`-H 'Content-Type: application/json'`, `-d '${body.replaceAll("'", `'\\''`)}'`)
    return lines.join(' \\\n  ')
  }
  const headers = [authorized && '    Authorization: `Bearer ${process.env.ROOMS_API_KEY}`', body && "    'Content-Type': 'application/json'"].filter(Boolean).join(',\n')
  return [`await fetch('${url}', {`, `  method: '${e.method}'${headers || body ? ',' : ''}`, headers && `  headers: {\n${headers}\n  }${body ? ',' : ''}`, body && `  body: JSON.stringify(${body.replaceAll('\n', '\n  ')})`, '})'].filter(Boolean).join('\n')
}

export type ApiState = { endpoint: string; values: Record<string, Values>; authorized: boolean; lang: Lang; status: Status; sending: boolean; result: (Reply & { stale: boolean }) | null; notice: string }
export type ApiAction =
  | { type: 'endpoint'; id: string }
  | { type: 'value'; name: string; value: string }
  | { type: 'authorized' }
  | { type: 'lang'; value: Lang }
  | { type: 'status'; value: Status }
  | { type: 'send' }
  | { type: 'reply' }
  | { type: 'notice'; value: string }

export const initialApiState: ApiState = { endpoint: 'create', values: Object.fromEntries(ENDPOINTS.map(e => [e.id, initialValues(e)])), authorized: true, lang: 'curl', status: 201, sending: false, result: null, notice: '' }
const outdated = (s: ApiState) => s.result && { ...s.result, stale: true }

export function apiReducer(s: ApiState, a: ApiAction): ApiState {
  switch (a.type) {
    case 'endpoint': return { ...s, endpoint: a.id, status: endpointOf(a.id).statuses[0], sending: false, result: null, notice: '' }
    // 发送途中又改了参数，这次请求作废，避免结果与表单对不上
    case 'value': return { ...s, sending: false, result: outdated(s), notice: '', values: { ...s.values, [s.endpoint]: { ...s.values[s.endpoint], [a.name]: a.value } } }
    case 'authorized': return { ...s, authorized: !s.authorized, sending: false, result: outdated(s), notice: '' }
    case 'lang': return { ...s, lang: a.value, notice: '' }
    case 'status': return { ...s, status: a.value }
    case 'send': return { ...s, sending: true, notice: '' }
    case 'reply': {
      if (!s.sending) return s
      const reply = simulate(endpointOf(s.endpoint), s.values[s.endpoint], s.authorized)
      return { ...s, sending: false, status: reply.status, result: { ...reply, stale: false } }
    }
    case 'notice': return { ...s, notice: a.value }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FOCUS_WITHIN = 'has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const FIELD = `mt-1.5 block h-control-md w-full rounded-md border border-input bg-background px-3 font-mono text-sm text-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`
const TAB = `relative inline-flex h-control-md cursor-pointer items-center border-b-2 border-transparent px-2 text-sm text-muted-foreground has-checked:border-primary has-checked:font-strong has-checked:text-foreground max-md:min-h-touch ${FOCUS_WITHIN}`
const CODE = `overflow-auto rounded-md border border-border bg-background p-4 font-mono text-sm ${FOCUS}`
const METHOD_TONES: Record<Method, string> = {
  GET: 'bg-info text-info-foreground',
  POST: 'bg-success text-success-foreground',
  PATCH: 'bg-warning text-warning-foreground',
  DELETE: 'bg-destructive text-destructive-foreground'
}
const PLACES: Record<Param['in'], string> = { path: '路径参数', query: '查询参数', body: '请求体' }
const TYPES: Record<Param['type'], string> = { string: '字符串', integer: '整数', enum: '枚举' }

const MethodBadge = ({ method }: { method: Method }) => (
  <span data-method={method} className={`inline-flex w-16 shrink-0 items-center justify-center rounded-sm py-0.5 font-mono text-xs font-strong ${METHOD_TONES[method]}`}>{method}</span>
)

export function DocsApiReferenceSplit({ defaultState = initialApiState }: { defaultState?: ApiState }) {
  const id = useId()
  const [s, dispatch] = useReducer(apiReducer, defaultState)
  const endpoint = endpointOf(s.endpoint)
  const values = s.values[s.endpoint]
  const errors = paramErrors(endpoint, values)
  const code = requestCode(endpoint, values, s.authorized, s.lang)
  const actual = s.result?.status === s.status ? s.result : null
  const reply = actual ?? exampleReply(endpoint, s.status)
  const places = (['path', 'query', 'body'] as const).filter(w => endpoint.params.some(p => p.in === w))

  useEffect(() => {
    if (!s.sending) return
    const timer = setTimeout(() => dispatch({ type: 'reply' }), 600)
    return () => clearTimeout(timer)
  }, [s.sending])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      dispatch({ type: 'notice', value: '请求代码已复制' })
    } catch {
      dispatch({ type: 'notice', value: '浏览器不允许访问剪贴板，请选中代码后手动复制' })
    }
  }
  const send = (e: FormEvent) => {
    e.preventDefault()
    if (!s.sending) dispatch({ type: 'send' })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <header className="border-b border-border px-5 py-6 @3xl:px-8">
        <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>会议室预订 API</h2>
        <p className="mt-1 text-sm text-muted-foreground">所有请求发往 <code className="font-mono text-foreground">{BASE_URL}</code>，本页的试运行使用模拟数据，不会产生真实预订。</p>
        <fieldset className="mt-5 grid grid-cols-1 gap-2 @xl:grid-cols-2 @5xl:grid-cols-4">
          <legend className="sr-only">选择接口</legend>
          {ENDPOINTS.map(e => (
            <label key={e.id} data-endpoint={e.id} className={`relative flex min-w-0 cursor-pointer items-center gap-3 rounded-md border border-input px-3 py-2 has-checked:border-primary has-checked:bg-secondary has-checked:text-secondary-foreground max-md:min-h-touch ${FOCUS_WITHIN}`}>
              <input type="radio" name={`${id}-endpoint`} checked={e.id === endpoint.id} onChange={() => dispatch({ type: 'endpoint', id: e.id })} className="sr-only" />
              <MethodBadge method={e.method} />
              <span className="truncate text-sm font-strong">{e.title}</span>
            </label>
          ))}
        </fieldset>
      </header>

      <div className="grid grid-cols-1 @4xl:grid-cols-2">
        <form noValidate onSubmit={send} data-form={endpoint.id} className="min-w-0 px-5 py-7 @3xl:px-8">
          <h3 className="text-xl" style={HEADING}>{endpoint.title}</h3>
          <p className="mt-2 flex flex-wrap items-center gap-3"><MethodBadge method={endpoint.method} /><code className="font-mono text-sm break-all">{endpoint.path}</code></p>
          <p className="mt-3 max-w-prose text-sm">{endpoint.desc}</p>

          {places.map(where => (
            <fieldset key={where} className="mt-6">
              <legend className="text-base font-strong">{PLACES[where]}</legend>
              <div className="mt-2 divide-y divide-border border-y border-border">
                {endpoint.params.filter(p => p.in === where).map(p => {
                  const field = `${id}-${endpoint.id}-${p.name}`
                  const shared = { id: field, value: values[p.name], 'aria-invalid': Boolean(errors[p.name]), 'aria-describedby': `${field}-desc${errors[p.name] ? ` ${field}-error` : ''}` }
                  return (
                    <div key={p.name} className="grid grid-cols-1 gap-x-6 py-4 @xl:grid-cols-2">
                      <div>
                        <label htmlFor={field} className="font-mono text-sm font-strong">{p.name}</label>
                        <span className="ml-2 text-sm text-muted-foreground">{TYPES[p.type]}{p.required ? '，必填' : '，可选'}</span>
                        <p id={`${field}-desc`} className="mt-0.5 text-sm">{p.desc}</p>
                      </div>
                      <div>
                        {p.options ? (
                          <select {...shared} onChange={e => dispatch({ type: 'value', name: p.name, value: e.target.value })} className={`${FIELD} cursor-pointer`}>
                            <option value="">{p.required ? '请选择' : '不填'}</option>
                            {p.options.map(o => <option key={o}>{o}</option>)}
                          </select>
                        ) : (
                          <input {...shared} type="text" inputMode={p.type === 'integer' ? 'numeric' : undefined} autoComplete="off" spellCheck={false} onChange={e => dispatch({ type: 'value', name: p.name, value: e.target.value })} className={FIELD} />
                        )}
                        {errors[p.name] && <p id={`${field}-error`} className="mt-1 text-sm text-destructive">{errors[p.name]}</p>}
                      </div>
                    </div>
                  )
                })}
              </div>
            </fieldset>
          ))}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm max-md:min-h-touch">
              <input type="checkbox" checked={s.authorized} onChange={() => dispatch({ type: 'authorized' })} className={`size-4 cursor-pointer accent-primary ${FOCUS}`} />
              带上测试密钥
            </label>
            <button type="submit" aria-disabled={s.sending} className={`inline-flex h-control-md cursor-pointer items-center gap-2 rounded-md bg-primary px-5 text-sm font-strong text-primary-foreground transition-colors not-aria-disabled:hover:bg-primary/88 aria-disabled:cursor-progress aria-disabled:bg-muted aria-disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
              {s.sending ? <LoaderCircle aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}
              {s.sending ? '正在发送' : '发送请求'}
            </button>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">参数有误时也可以发送，看看接口会怎样报错。</p>
        </form>

        <div className="min-w-0 bg-surface-sunken px-5 py-7 @3xl:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg" style={HEADING}>请求</h3>
            <div className="flex items-center gap-2">
              <fieldset className="flex gap-1">
                <legend className="sr-only">代码语言</legend>
                {([['curl', 'cURL'], ['fetch', 'JavaScript']] as const).map(([value, label]) => (
                  <label key={value} className={TAB}>
                    <input type="radio" name={`${id}-lang`} checked={s.lang === value} onChange={() => dispatch({ type: 'lang', value })} className="sr-only" />
                    {label}
                  </label>
                ))}
              </fieldset>
              <button type="button" onClick={copy} className={`inline-flex h-control-md cursor-pointer items-center gap-1.5 rounded-md px-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}><Copy aria-hidden className="size-4" />复制</button>
            </div>
          </div>
          <pre tabIndex={0} aria-label="请求代码" data-lang={s.lang} className={`mt-2 ${CODE}`}><code>{code}</code></pre>
          <p role="status" className="mt-1 min-h-5 text-sm">{s.notice}</p>

          <h3 className="mt-5 text-lg" style={HEADING}>响应</h3>
          <fieldset className="mt-1 flex flex-wrap gap-1">
            <legend className="sr-only">响应状态</legend>
            {endpoint.statuses.map(code => (
              <label key={code} className={TAB}>
                <input type="radio" name={`${id}-status`} checked={s.status === code} onChange={() => dispatch({ type: 'status', value: code })} className="sr-only" />
                <span className="font-numeric tabular-nums">{code}</span><span className="ml-1.5">{STATUS_TEXT[code]}</span>
              </label>
            ))}
          </fieldset>
          <p aria-live="polite" data-source={actual ? (actual.stale ? 'stale' : 'live') : 'example'} className="mt-2 text-sm">
            {!actual ? '示例响应，发送请求后这里会显示实际结果。' : actual.stale ? '这是改动参数之前的结果，重新发送后更新。' : <span className={`font-strong ${s.status < 300 ? 'text-success' : 'text-destructive'}`}>收到响应 {s.status}，{STATUS_TEXT[s.status]}</span>}
          </p>
          {reply.body === undefined
            ? <p data-reply={reply.status} className="mt-2 rounded-md border border-border bg-background p-4 text-sm">这个状态没有响应内容。</p>
            : <pre tabIndex={0} aria-label="响应内容" data-reply={reply.status} className={`mt-2 max-h-96 ${CODE}`}><code>{JSON.stringify(reply.body, null, 2)}</code></pre>}
        </div>
      </div>
    </section>
  )
}
