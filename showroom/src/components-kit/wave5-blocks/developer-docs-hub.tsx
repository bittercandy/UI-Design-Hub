import { useId, useReducer, useState, type FormEvent } from 'react'
import { Check, ChevronLeft, ChevronRight, CircleAlert, Copy, Play, Search } from 'lucide-react'

export type SampleLang = 'curl' | 'node' | 'python'
export type HttpMethod = 'GET' | 'POST'
export type FieldRule = 'phone' | 'text' | 'message-id' | 'url'

export type DocField = {
  name: string
  type: string
  required: boolean
  rule: FieldRule
  description: string
  initial: string
}

export type DocResponse = { status: number; label: string; body: Record<string, unknown> }

export type DocChapter = {
  id: string
  group: string
  title: string
  lead: string
  method: HttpMethod
  path: string
  sections: { heading: string; body: string }[]
  fields: DocField[]
  success: DocResponse
}

const ORIGIN = 'https://api.yixin.example'
const TOKENS = {
  active: { label: '测试令牌（有效）', value: 'sk_test_yixin' },
  expired: { label: '测试令牌（已过期）', value: 'sk_test_expired' }
} as const
export type TokenKind = keyof typeof TOKENS

export const DOC_CHAPTERS: DocChapter[] = [
  {
    id: 'quickstart',
    group: '入门',
    title: '五分钟发出第一条短信',
    lead: '先用测试令牌确认网络与鉴权正常，再去发送消息。测试环境不会真正下发短信，也不计费。',
    method: 'GET',
    path: '/v1/ping',
    sections: [
      { heading: '准备令牌', body: '在控制台的“开发设置”里创建测试令牌。它只能访问测试环境，泄露后可以随时吊销，不影响线上业务。' },
      { heading: '确认连通', body: '调用 /v1/ping。返回 200 说明令牌有效，响应里的 region 是离你最近的接入点，后续请求会自动走这里。' }
    ],
    fields: [],
    success: { status: 200, label: '连接正常', body: { ok: true, region: 'cn-east', mode: 'test' } }
  },
  {
    id: 'tokens',
    group: '入门',
    title: '签发临时令牌',
    lead: '不要把长期令牌放进客户端。由你的服务端签发短时令牌，再交给 App 或网页使用。',
    method: 'POST',
    path: '/v1/tokens',
    sections: [
      { heading: '有效期', body: '临时令牌固定 15 分钟过期。过期后接口返回 401，客户端应回到你的服务端重新领取，而不是自行重试。' },
      { heading: '权限收窄', body: 'scope 决定令牌能做什么。只负责查询投递状态的页面，申请 messages.read 就够了。' }
    ],
    fields: [
      { name: 'scope', type: 'string', required: true, rule: 'text', description: '令牌权限，例如 messages.read', initial: 'messages.read' }
    ],
    success: { status: 201, label: '令牌已签发', body: { token: 'tmp_8Kq2', expires_in: 900 } }
  },
  {
    id: 'send',
    group: '消息',
    title: '发送消息',
    lead: '一次请求发送一条短信。接口在消息进入队列后立即返回，投递结果通过查询接口或回执获取。',
    method: 'POST',
    path: '/v1/messages',
    sections: [
      { heading: '号码格式', body: '手机号使用 E.164 格式：加号、国家码、号码，中间不留空格。国内号码写作 +8613800138000。' },
      { heading: '避免重复发送', body: '网络超时后重试时，带上同一个 idempotency_key。24 小时内相同的键只会发送一次，并返回第一次的结果。' }
    ],
    fields: [
      { name: 'to', type: 'string', required: true, rule: 'phone', description: '收件手机号，E.164 格式', initial: '+8613800138000' },
      { name: 'template', type: 'string', required: true, rule: 'text', description: '已审核通过的模板编号', initial: 'tpl_login_code' },
      { name: 'idempotency_key', type: 'string', required: false, rule: 'text', description: '重试时保持不变，防止重复发送', initial: '' }
    ],
    success: { status: 202, label: '已进入队列', body: { id: 'msg_7Hd30Q', status: 'queued', segments: 1 } }
  },
  {
    id: 'status',
    group: '消息',
    title: '查询投递状态',
    lead: '用发送接口返回的消息编号查询进度。适合排查单条消息；批量统计请使用回执。',
    method: 'GET',
    path: '/v1/messages/{id}',
    sections: [
      { heading: '状态流转', body: '消息依次经过 queued、sent、delivered。运营商拒收时停在 failed，并在 reason 里给出原因。' },
      { heading: '查询频率', body: '同一条消息每秒最多查询一次。大多数短信在 5 秒内送达，不需要更密集的轮询。' }
    ],
    fields: [
      { name: 'id', type: 'string', required: true, rule: 'message-id', description: '消息编号，以 msg_ 开头', initial: 'msg_7Hd30Q' }
    ],
    success: { status: 200, label: '已送达', body: { id: 'msg_7Hd30Q', status: 'delivered', delivered_in_ms: 2140 } }
  },
  {
    id: 'receipts',
    group: '消息',
    title: '接收投递回执',
    lead: '登记一个 HTTPS 地址，消息状态变化时我们会主动通知你，不必轮询。',
    method: 'POST',
    path: '/v1/receipts',
    sections: [
      { heading: '响应要求', body: '你的服务需要在 3 秒内返回 2xx。超时或报错会按 1、5、30 分钟的间隔重试三次。' },
      { heading: '校验来源', body: '每个回执都带签名请求头。用控制台里的签名密钥验证后再处理，避免伪造通知。' }
    ],
    fields: [
      { name: 'url', type: 'string', required: true, rule: 'url', description: '接收回执的 HTTPS 地址', initial: 'https://shop.example/receipts' }
    ],
    success: { status: 201, label: '回执地址已登记', body: { id: 'rcp_21', verified: false } }
  }
]

export function fieldError(field: DocField, raw: string): string {
  const value = raw.trim()
  if (!value) return field.required ? `请填写 ${field.name}` : ''
  if (field.rule === 'phone' && !/^\+\d{8,15}$/.test(value)) return '号码需以加号和国家码开头，例如 +8613800138000'
  if (field.rule === 'message-id' && !/^msg_\w+$/.test(value)) return '消息编号需以 msg_ 开头'
  if (field.rule === 'url' && !/^https:\/\/[^\s/]+/.test(value)) return '地址需以 https:// 开头'
  return ''
}

export type DocsState = {
  chapterId: string
  query: string
  lang: SampleLang
  token: TokenKind
  values: Record<string, Record<string, string>>
  status: number
  requested: boolean
  notice: string
}

export type DocsAction =
  | { type: 'open'; id: string }
  | { type: 'query'; value: string }
  | { type: 'lang'; value: SampleLang }
  | { type: 'token'; value: TokenKind }
  | { type: 'field'; name: string; value: string }
  | { type: 'view-response'; status: number }
  | { type: 'send' }

export const initialDocsState: DocsState = {
  chapterId: 'send',
  query: '',
  lang: 'curl',
  token: 'active',
  values: Object.fromEntries(DOC_CHAPTERS.map(c => [c.id, Object.fromEntries(c.fields.map(f => [f.name, f.initial]))])),
  status: 202,
  requested: false,
  notice: ''
}

export const findChapter = (id: string) => DOC_CHAPTERS.find(c => c.id === id) ?? DOC_CHAPTERS[0]

export function filterChapters(query: string) {
  const q = query.trim().toLowerCase()
  return DOC_CHAPTERS.filter(c => !q || `${c.title} ${c.path} ${c.lead}`.toLowerCase().includes(q))
}

/** 当前章节可查看的全部响应；422 会反映试运行表单里的真实校验结果。 */
export function chapterResponses(chapter: DocChapter, values: Record<string, string>): DocResponse[] {
  const invalid = chapter.fields.map(f => ({ field: f.name, message: fieldError(f, values[f.name] ?? '') })).filter(e => e.message)
  const responses: DocResponse[] = [
    chapter.success,
    { status: 401, label: '令牌无效', body: { error: 'token_expired', message: '令牌已过期，请重新签发' } }
  ]
  if (chapter.fields.length > 0) {
    const sample = chapter.fields[0]
    responses.push({
      status: 422,
      label: '参数有误',
      body: { error: 'invalid_params', fields: invalid.length > 0 ? invalid : [{ field: sample.name, message: `请填写 ${sample.name}` }] }
    })
  }
  responses.push({ status: 429, label: '请求过快', body: { error: 'rate_limited', retry_after: 1 } })
  return responses
}

export function buildSample(chapter: DocChapter, lang: SampleLang, values: Record<string, string>, token: TokenKind): string {
  const filled = chapter.fields.map(f => [f.name, (values[f.name] ?? '').trim()] as const).filter(([, v]) => v)
  const inPath = (name: string) => chapter.path.includes(`{${name}}`)
  const path = filled.reduce((p, [name, v]) => p.replace(`{${name}}`, encodeURIComponent(v)), chapter.path)
  const body = filled.filter(([name]) => !inPath(name))
  const json = JSON.stringify(Object.fromEntries(body), null, 2)
  const url = ORIGIN + path
  const auth = `Bearer ${TOKENS[token].value}`
  const post = chapter.method === 'POST'
  if (lang === 'curl') {
    const lines = [`curl -X ${chapter.method} '${url}'`, `  -H 'Authorization: ${auth}'`]
    if (post) lines.push("  -H 'Content-Type: application/json'", `  -d '${json.replaceAll("'", "'\\''")}'`)
    return lines.join(' \\\n')
  }
  if (lang === 'node') {
    const lines = [`const res = await fetch(${JSON.stringify(url)}, {`, `  method: '${chapter.method}',`]
    lines.push(post ? `  headers: {\n    Authorization: '${auth}',\n    'Content-Type': 'application/json'\n  },` : `  headers: { Authorization: '${auth}' }`)
    if (post) lines.push(`  body: JSON.stringify(${json.replaceAll('\n', '\n  ')})`)
    return [...lines, '})', 'console.log(res.status, await res.json())'].join('\n')
  }
  const call = [`res = requests.${chapter.method.toLowerCase()}(`, `    ${JSON.stringify(url)},`, `    headers={"Authorization": "${auth}"},`]
  if (post) call.push(`    json=${json.replaceAll('\n', '\n    ')},`)
  return ['import requests', '', ...call, ')', 'print(res.status_code, res.json())'].join('\n')
}

export function docsReducer(s: DocsState, a: DocsAction): DocsState {
  switch (a.type) {
    case 'open': {
      const chapter = DOC_CHAPTERS.find(c => c.id === a.id)
      if (!chapter) return s
      return { ...s, chapterId: chapter.id, status: chapter.success.status, requested: false, notice: '' }
    }
    case 'query':
      return { ...s, query: a.value }
    case 'lang':
      return { ...s, lang: a.value }
    case 'token':
      return { ...s, token: a.value, requested: false, notice: '' }
    case 'field':
      return {
        ...s,
        values: { ...s.values, [s.chapterId]: { ...s.values[s.chapterId], [a.name]: a.value } },
        requested: false,
        notice: ''
      }
    case 'view-response':
      return { ...s, status: a.status, requested: false, notice: '' }
    case 'send': {
      const chapter = findChapter(s.chapterId)
      const values = s.values[chapter.id]
      const invalid = chapter.fields.some(f => fieldError(f, values[f.name] ?? ''))
      const status = s.token === 'expired' ? 401 : invalid ? 422 : chapter.success.status
      const label = chapterResponses(chapter, values).find(r => r.status === status)?.label ?? ''
      return { ...s, status, requested: true, notice: `请求返回 ${status}，${label}` }
    }
  }
}

const LANGS: { id: SampleLang; label: string }[] = [
  { id: 'curl', label: 'cURL' },
  { id: 'node', label: 'Node.js' },
  { id: 'python', label: 'Python' }
]

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FOCUS_INSET = 'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'
const FOCUS_WITHIN = 'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const INPUT = `h-control-md w-full rounded-md border border-input bg-background px-3 text-sm text-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`

export function DeveloperDocsHub({ defaultState = initialDocsState }: { defaultState?: DocsState }) {
  const id = useId()
  const [s, dispatch] = useReducer(docsReducer, defaultState)
  const [copyState, setCopyState] = useState<{ code: string; ok: boolean } | null>(null)
  const chapter = findChapter(s.chapterId)
  const values = s.values[chapter.id]
  const index = DOC_CHAPTERS.indexOf(chapter)
  const prev = DOC_CHAPTERS[index - 1]
  const next = DOC_CHAPTERS[index + 1]
  const found = filterChapters(s.query)
  const groups = [...new Set(found.map(c => c.group))]
  const code = buildSample(chapter, s.lang, values, s.token)
  const responses = chapterResponses(chapter, values)
  const response = responses.find(r => r.status === s.status) ?? responses[0]
  const showErrors = s.requested && s.status === 422
  const copied = copyState?.code === code ? copyState : null

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopyState({ code, ok: true })
    } catch {
      setCopyState({ code, ok: false })
    }
  }
  const send = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'send' })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-5 py-4 @3xl:px-8">
        <h2 id={`${id}-title`} className="text-xl" style={HEADING}>驿信开发者文档</h2>
        <div className="relative w-full @xl:w-64">
          <label htmlFor={`${id}-search`} className="sr-only">搜索章节或接口路径</label>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            id={`${id}-search`}
            type="search"
            value={s.query}
            onChange={e => dispatch({ type: 'query', value: e.target.value })}
            placeholder="搜索章节或路径"
            className={`${INPUT} pl-9 placeholder:text-muted-foreground`}
          />
        </div>
      </header>

      <div className="grid grid-cols-1 @3xl:grid-cols-12">
        <nav aria-label="文档章节" className="border-b border-border px-3 py-5 @3xl:col-span-4 @3xl:border-r @3xl:px-5 @6xl:col-span-2 @6xl:border-b-0">
          {found.length === 0 && (
            <p className="px-2 text-sm text-muted-foreground">没有匹配的章节。试试接口路径，例如 messages。</p>
          )}
          {groups.map(group => (
            <div key={group} className="mb-5 last:mb-0">
              <h3 className="px-2 text-sm font-strong text-foreground">{group}</h3>
              <ul className="mt-1.5 flex flex-col gap-0.5">
                {found.filter(c => c.group === group).map(c => (
                  <li key={c.id}>
                    <button
                      type="button"
                      aria-current={c.id === chapter.id ? 'page' : undefined}
                      onClick={() => dispatch({ type: 'open', id: c.id })}
                      className={`w-full cursor-pointer rounded-md px-2 py-1.5 text-left text-sm transition-colors motion-reduce:transition-none max-md:min-h-touch ${FOCUS} ${
                        c.id === chapter.id ? 'bg-secondary font-strong text-secondary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                      }`}
                    >
                      {c.title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <article data-chapter={chapter.id} aria-labelledby={`${id}-chapter`} className="min-w-0 px-5 py-7 @3xl:col-span-8 @3xl:px-8 @6xl:col-span-6">
          <h3 id={`${id}-chapter`} className="text-3xl text-balance" style={HEADING}>{chapter.title}</h3>
          <p className="mt-3 max-w-prose text-base text-muted-foreground">{chapter.lead}</p>
          <p className="mt-5 flex flex-wrap items-center gap-2 text-sm">
            <span className={`rounded-sm px-2 py-0.5 font-strong ${chapter.method === 'GET' ? 'bg-info text-info-foreground' : 'bg-success text-success-foreground'}`}>
              {chapter.method}
            </span>
            <code className="font-mono break-all">{chapter.path}</code>
          </p>

          {chapter.sections.map(sec => (
            <div key={sec.heading} className="mt-7">
              <h4 className="text-lg" style={HEADING}>{sec.heading}</h4>
              <p className="mt-1.5 max-w-prose text-sm">{sec.body}</p>
            </div>
          ))}

          {chapter.fields.length > 0 && (
            <div className="mt-7">
              <h4 className="text-lg" style={HEADING}>请求参数</h4>
              <dl className="mt-2 divide-y divide-border border-y border-border">
                {chapter.fields.map(f => (
                  <div key={f.name} className="grid grid-cols-1 gap-x-4 gap-y-1 py-2.5 text-sm @xl:grid-cols-5">
                    <dt className="@xl:col-span-2">
                      <code className="font-mono font-strong">{f.name}</code>
                      <span className="ml-2 text-xs text-muted-foreground">{f.type}，{f.required ? '必填' : '选填'}</span>
                    </dt>
                    <dd className="text-muted-foreground @xl:col-span-3">{f.description}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          <div className="mt-7 overflow-hidden rounded-lg border-(length:--surface-border-width) border-border">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
              <fieldset className="flex flex-wrap gap-1">
                <legend className="sr-only">示例代码语言</legend>
                {LANGS.map(l => (
                  <label
                    key={l.id}
                    className={`inline-flex h-control-sm cursor-pointer items-center rounded-sm px-2.5 text-sm transition-colors motion-reduce:transition-none max-md:min-h-touch ${FOCUS_WITHIN} ${
                      s.lang === l.id ? 'bg-secondary font-strong text-secondary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                    }`}
                  >
                    <input type="radio" name={`${id}-lang`} value={l.id} checked={s.lang === l.id} onChange={() => dispatch({ type: 'lang', value: l.id })} className="sr-only" />
                    {l.label}
                  </label>
                ))}
              </fieldset>
              <button
                type="button"
                onClick={copy}
                className={`inline-flex h-control-sm cursor-pointer items-center gap-1.5 rounded-sm px-2 text-sm text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
              >
                {copied?.ok ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
                {copied?.ok ? '已复制' : '复制代码'}
              </button>
            </div>
            <pre tabIndex={0} aria-label="示例代码" role="region" className={`overflow-x-auto bg-surface-sunken p-4 font-mono text-xs text-foreground ${FOCUS_INSET}`}>
              <code data-sample={s.lang}>{code}</code>
            </pre>
          </div>
          <p role="status" className="mt-2 min-h-5 text-xs text-muted-foreground">
            {copied && !copied.ok ? '浏览器未允许访问剪贴板，请选中代码后手动复制。' : copied ? '代码已复制到剪贴板。' : '代码会随右侧试运行的参数同步更新。'}
          </p>

          <div className="mt-8 flex flex-wrap justify-between gap-3 border-t border-border pt-5">
            {prev ? (
              <button type="button" onClick={() => dispatch({ type: 'open', id: prev.id })} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm text-sm text-primary underline-offset-4 hover:underline max-md:min-h-touch ${FOCUS}`}>
                <ChevronLeft aria-hidden className="size-4" />
                <span><span className="sr-only">上一章：</span>{prev.title}</span>
              </button>
            ) : <span />}
            {next && (
              <button type="button" onClick={() => dispatch({ type: 'open', id: next.id })} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm text-sm text-primary underline-offset-4 hover:underline max-md:min-h-touch ${FOCUS}`}>
                <span><span className="sr-only">下一章：</span>{next.title}</span>
                <ChevronRight aria-hidden className="size-4" />
              </button>
            )}
          </div>
        </article>

        <aside aria-labelledby={`${id}-try`} className="border-t border-border bg-card px-5 py-7 text-card-foreground @3xl:col-span-12 @3xl:px-8 @6xl:col-span-4 @6xl:border-t-0 @6xl:border-l @6xl:px-6">
          <h3 id={`${id}-try`} className="text-lg" style={HEADING}>试运行</h3>
          <form noValidate onSubmit={send} className="mt-4 flex flex-col gap-4">
            <div>
              <label htmlFor={`${id}-token`} className="mb-1 block text-sm font-strong">访问令牌</label>
              <select id={`${id}-token`} value={s.token} onChange={e => dispatch({ type: 'token', value: e.target.value as TokenKind })} className={`${INPUT} cursor-pointer`}>
                {Object.entries(TOKENS).map(([kind, t]) => <option key={kind} value={kind}>{t.label}</option>)}
              </select>
            </div>
            {chapter.fields.map(f => {
              const error = showErrors ? fieldError(f, values[f.name] ?? '') : ''
              return (
                <div key={f.name}>
                  <label htmlFor={`${id}-f-${f.name}`} className="mb-1 block text-sm font-strong">
                    {f.name}
                    {!f.required && <span className="ml-1.5 text-muted-foreground">选填</span>}
                  </label>
                  <input
                    id={`${id}-f-${f.name}`}
                    type="text"
                    value={values[f.name] ?? ''}
                    aria-required={f.required}
                    aria-invalid={!!error}
                    aria-describedby={error ? `${id}-e-${f.name}` : undefined}
                    onChange={e => dispatch({ type: 'field', name: f.name, value: e.target.value })}
                    className={INPUT}
                  />
                  {error && (
                    <p id={`${id}-e-${f.name}`} className="mt-1 flex items-start gap-1.5 text-sm text-destructive">
                      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                      {error}
                    </p>
                  )}
                </div>
              )
            })}
            <button type="submit" className={`inline-flex h-control-md cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
              <Play aria-hidden className="size-4" />
              发送测试请求
            </button>
          </form>

          <fieldset className="mt-6">
            <legend className="text-sm font-strong">响应</legend>
            <div className="mt-2 flex flex-wrap gap-1">
              {responses.map(r => (
                <label
                  key={r.status}
                  className={`inline-flex h-control-sm cursor-pointer items-center rounded-sm border px-2.5 font-numeric text-sm tabular-nums transition-colors motion-reduce:transition-none max-md:min-h-touch ${FOCUS_WITHIN} ${
                    r.status === response.status ? 'border-primary font-strong text-foreground' : 'border-border text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                  }`}
                >
                  <input type="radio" name={`${id}-response`} value={r.status} checked={r.status === response.status} onChange={() => dispatch({ type: 'view-response', status: r.status })} className="sr-only" />
                  <span className="sr-only">{r.label} </span>
                  {r.status}
                </label>
              ))}
            </div>
          </fieldset>
          <p role="status" className={`mt-3 text-sm ${response.status < 300 ? 'text-success' : 'text-destructive'}`}>
            {s.notice || `${response.status} ${response.label}（示例）`}
          </p>
          <pre data-response={response.status} tabIndex={0} role="region" aria-label="响应内容" className={`mt-2 overflow-x-auto rounded-md bg-surface-sunken p-4 font-mono text-xs text-foreground ${FOCUS}`}>
            <code>{JSON.stringify(response.body, null, 2)}</code>
          </pre>
        </aside>
      </div>
    </section>
  )
}
