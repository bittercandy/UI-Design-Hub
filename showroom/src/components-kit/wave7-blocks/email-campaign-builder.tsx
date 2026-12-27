import { useEffect, useId, useReducer, useRef, type FormEvent } from 'react'
import { CircleAlert, LoaderCircle, Send, TriangleAlert } from 'lucide-react'

export type VarName = '姓名' | '常去门店' | '上次买的书' | '积分'
export type Recipient = { name: string; email: string; values: Partial<Record<VarName, string>> }
export type Draft = { subject: string; preheader: string; body: string; cta: string }
export type DraftField = keyof Draft
export type AudienceId = 'regular' | 'fresh' | 'lapsed'
export type Audience = {
  id: AudienceId
  label: string
  rule: string
  size: number
  /** 资料里缺少该变量的人数 */
  missing: Partial<Record<VarName, number>>
  samples: Recipient[]
  draft: Draft
}

export const VARIABLES: { name: VarName; fallback: string }[] = [
  { name: '姓名', fallback: '书友' },
  { name: '常去门店', fallback: '离你最近的门店' },
  { name: '上次买的书', fallback: '上次那本书' },
  { name: '积分', fallback: '若干' }
]

export const AUDIENCES: Audience[] = [
  {
    id: 'regular', label: '常来的会员', rule: '近 90 天买过 2 次以上', size: 3860, missing: { 上次买的书: 214 },
    samples: [
      { name: '许知微', email: 'zhiwei@example.com', values: { 姓名: '许知微', 常去门店: '渡口书店江边店', 上次买的书: '《海边的房间》', 积分: '1,280' } },
      { name: '陆闻舟', email: 'wenzhou@example.com', values: { 姓名: '陆闻舟', 常去门店: '渡口书店西街店', 积分: '640' } }
    ],
    draft: {
      subject: '{{姓名|书友}}，周六来江边听作者聊新书',
      preheader: '会员免费入场，座位只留到周五晚上',
      body: '{{姓名|书友}}，你好：\n\n上次你带走了{{上次买的书}}，这周六作者会来{{常去门店}}，聊聊书里没写完的那个冬天。\n\n会员免费入场。你现在有 {{积分}} 积分，现场可以抵扣签名本。',
      cta: '留一个座位'
    }
  },
  {
    id: 'fresh', label: '新加入的会员', rule: '30 天内注册', size: 942, missing: { 上次买的书: 587, 常去门店: 76 },
    samples: [
      { name: '白砚', email: 'baiyan@example.com', values: { 姓名: '白砚', 常去门店: '渡口书店西街店', 积分: '100' } },
      { name: '方予安', email: 'yuan@example.com', values: { 姓名: '方予安', 上次买的书: '《山中信札》', 积分: '180' } }
    ],
    draft: {
      subject: '欢迎，{{姓名|书友}}。第一本书打八折',
      preheader: '优惠 30 天内有效，三家门店都能用',
      body: '{{姓名|书友}}，欢迎加入渡口书店。\n\n你的账户里已经有 {{积分}} 积分。到{{常去门店|离你最近的门店}}挑第一本书，结账时报手机号就能打八折。',
      cta: '看看店员推荐'
    }
  },
  {
    id: 'lapsed', label: '很久没来的会员', rule: '超过 180 天没有消费', size: 1715, missing: { 上次买的书: 63 },
    samples: [
      { name: '沈既明', email: 'jiming@example.com', values: { 姓名: '沈既明', 常去门店: '渡口书店江边店', 上次买的书: '《渡河记》', 积分: '2,050' } },
      { name: '罗青禾', email: 'qinghe@example.com', values: { 姓名: '罗青禾', 常去门店: '渡口书店北站店', 积分: '320' } }
    ],
    draft: {
      subject: '{{姓名|书友}}，你有 {{积分}} 积分月底到期',
      preheader: '可以换书，也可以换一杯咖啡',
      body: '{{姓名|书友}}，好久不见。\n\n读完{{上次买的书|上次那本书}}了吗？你的 {{积分}} 积分会在月底到期，到{{常去门店}}可以直接换书。',
      cta: '看看能换什么'
    }
  }
]

export type Segment = { raw: string; name?: string; fallback?: string }
/** 把 {{变量}} 与 {{变量|默认文案}} 从正文里拆出来，其余原样保留 */
export function parseTemplate(text: string): Segment[] {
  const out: Segment[] = []
  let end = 0
  for (const m of text.matchAll(/\{\{\s*([^{}|]+?)\s*(?:\|([^{}]*))?\}\}/g)) {
    if (m.index > end) out.push({ raw: text.slice(end, m.index) })
    out.push({ raw: m[0], name: m[1], fallback: m[2]?.trim() || undefined })
    end = m.index + m[0].length
  }
  if (end < text.length) out.push({ raw: text.slice(end) })
  return out
}

export type Filled = { text: string; status: 'text' | 'value' | 'fallback' | 'missing' | 'unknown' }
const isVariable = (name: string): name is VarName => VARIABLES.some(v => v.name === name)
export function fillSegment(seg: Segment, who: Recipient): Filled {
  if (!seg.name) return { text: seg.raw, status: 'text' }
  if (!isVariable(seg.name)) return { text: seg.raw, status: 'unknown' }
  const value = who.values[seg.name]
  if (value) return { text: value, status: 'value' }
  return seg.fallback ? { text: seg.fallback, status: 'fallback' } : { text: '', status: 'missing' }
}
export const fillText = (text: string, who: Recipient) => parseTemplate(text).map(seg => fillSegment(seg, who).text).join('')

export type Issue = { level: 'error' | 'warning'; name: string; text: string }
export function findIssues(draft: Draft, audience: Audience): Issue[] {
  const segs = [draft.subject, draft.preheader, draft.body, draft.cta].flatMap(parseTemplate).filter(x => x.name)
  const issues = new Map<string, Issue>()
  for (const { name, fallback } of segs as Required<Segment>[]) {
    if (!isVariable(name)) issues.set(name, { level: 'error', name, text: `没有叫“${name}”的变量，请从变量列表里选择` })
    else if (!fallback && audience.missing[name]) issues.set(name, { level: 'warning', name, text: `${audience.missing[name]} 人没有“${name}”，这一处会是空白` })
  }
  return [...issues.values()]
}

/** 按收件箱的显示宽度截断：汉字与全角标点算 2，其余算 1 */
export function clipSubject(text: string, width: number) {
  let used = 0
  let out = ''
  for (const ch of text) {
    used += ch.charCodeAt(0) > 255 ? 2 : 1
    if (used > width) return `${out}…`
    out += ch
  }
  return out
}

export type Device = 'phone' | 'desktop'
export const SUBJECT_WIDTH: Record<Device, number> = { phone: 30, desktop: 60 }
export type BuilderState = {
  audience: AudienceId
  sample: number
  device: Device
  drafts: Record<AudienceId, Draft>
  testTo: string
  testError: string
  sending: string | null
  notice: string
}
export type BuilderAction =
  | { type: 'audience'; value: AudienceId }
  | { type: 'sample'; value: number }
  | { type: 'device'; value: Device }
  | { type: 'edit'; field: DraftField; value: string }
  | { type: 'insert'; field: DraftField; name: VarName; start: number; end: number }
  | { type: 'fallback'; name: string }
  | { type: 'test-to'; value: string }
  | { type: 'send' }
  | { type: 'sent' }

export const initialBuilderState: BuilderState = {
  audience: 'regular',
  sample: 0,
  device: 'phone',
  drafts: Object.fromEntries(AUDIENCES.map(a => [a.id, a.draft])) as Record<AudienceId, Draft>,
  testTo: '',
  testError: '',
  sending: null,
  notice: ''
}

export const audienceOf = (s: Pick<BuilderState, 'audience'>) => AUDIENCES.find(a => a.id === s.audience)!
export const isEmail = (v: string) => /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(v)
const patch = (s: BuilderState, change: Partial<Draft>): BuilderState => ({ ...s, notice: '', testError: '', drafts: { ...s.drafts, [s.audience]: { ...s.drafts[s.audience], ...change } } })

export function builderReducer(s: BuilderState, a: BuilderAction): BuilderState {
  const draft = s.drafts[s.audience]
  switch (a.type) {
    case 'audience': return { ...s, audience: a.value, sample: 0, notice: '', testError: '' }
    case 'sample': return { ...s, sample: a.value, notice: '' }
    case 'device': return { ...s, device: a.value }
    case 'edit': return patch(s, { [a.field]: a.value })
    case 'insert': return patch(s, { [a.field]: `${draft[a.field].slice(0, a.start)}{{${a.name}}}${draft[a.field].slice(a.end)}` })
    case 'fallback': {
      const fallback = VARIABLES.find(v => v.name === a.name)?.fallback
      if (!fallback) return s
      const fix = (text: string) => parseTemplate(text).map(x => (x.name === a.name && !x.fallback ? `{{${a.name}|${fallback}}}` : x.raw)).join('')
      return patch(s, { subject: fix(draft.subject), preheader: fix(draft.preheader), body: fix(draft.body), cta: fix(draft.cta) })
    }
    case 'test-to': return { ...s, testTo: a.value, testError: '', notice: '' }
    case 'send': {
      if (s.sending) return s
      const to = s.testTo.trim()
      if (!isEmail(to)) return { ...s, notice: '', testError: to ? '邮箱格式不对，应类似 name@example.com' : '请填写收测试邮件的邮箱' }
      if (!draft.subject.trim()) return { ...s, notice: '', testError: '主题还是空的，请先填写主题' }
      const broken = findIssues(draft, audienceOf(s)).find(i => i.level === 'error')
      if (broken) return { ...s, notice: '', testError: broken.text }
      return { ...s, sending: to, testError: '', notice: '' }
    }
    case 'sent': return s.sending ? { ...s, sending: null, notice: `测试邮件已发送到 ${s.sending}` } : s
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FOCUS_WITHIN = 'has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const FIELD = `mt-1.5 block w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`
const OUTLINE = `inline-flex h-control-md cursor-pointer items-center rounded-md border border-input bg-background px-3 text-sm text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`
const FILL_TONES: Record<Filled['status'], string> = {
  text: '',
  value: 'border-b border-primary',
  fallback: 'border-b border-dashed border-warning',
  missing: 'bg-warning px-1 text-warning-foreground',
  unknown: 'bg-destructive px-1 text-destructive-foreground'
}

function Merged({ text, who }: { text: string; who: Recipient }) {
  return parseTemplate(text).map((seg, i) => {
    const { text: value, status } = fillSegment(seg, who)
    return status === 'text' ? value : <span key={i} data-fill={status} className={FILL_TONES[status]}>{status === 'missing' ? `缺少${seg.name}` : value}</span>
  })
}

export function EmailCampaignBuilder({ defaultState = initialBuilderState }: { defaultState?: BuilderState }) {
  const id = useId()
  const [s, dispatch] = useReducer(builderReducer, defaultState)
  const fields = useRef<Partial<Record<DraftField, HTMLInputElement | HTMLTextAreaElement | null>>>({})
  const lastField = useRef<DraftField>('body')
  const caret = useRef<number | null>(null)
  const testRef = useRef<HTMLInputElement>(null)
  const audience = audienceOf(s)
  const draft = s.drafts[s.audience]
  const who = audience.samples[s.sample]
  const issues = findIssues(draft, audience)
  const subject = fillText(draft.subject, who)

  // 插入变量后把光标放到变量后面，可以接着输入
  useEffect(() => {
    const el = fields.current[lastField.current]
    if (caret.current === null || !el) return
    el.focus()
    el.setSelectionRange(caret.current, caret.current)
    caret.current = null
  }, [draft])
  useEffect(() => {
    if (!s.sending) return
    const timer = setTimeout(() => dispatch({ type: 'sent' }), 900)
    return () => clearTimeout(timer)
  }, [s.sending])

  const insert = (name: VarName) => {
    const field = lastField.current
    const el = fields.current[field]
    const start = el?.selectionStart ?? draft[field].length
    caret.current = start + name.length + 4
    dispatch({ type: 'insert', field, name, start, end: el?.selectionEnd ?? start })
  }
  const send = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'send' })
    if (!isEmail(s.testTo.trim())) testRef.current?.focus()
  }
  const bind = (field: DraftField) => ({
    id: `${id}-${field}`,
    ref: (el: HTMLInputElement | HTMLTextAreaElement | null) => { fields.current[field] = el },
    value: draft[field],
    onFocus: () => { lastField.current = field },
    onChange: (e: { target: { value: string } }) => dispatch({ type: 'edit', field, value: e.target.value })
  })

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <header className="px-5 pt-8 pb-5 @3xl:px-8">
        <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>编写会员邮件</h2>
        <fieldset className="mt-5 grid grid-cols-1 gap-3 @2xl:grid-cols-3">
          <legend className="mb-2 text-sm font-strong">发给谁</legend>
          {AUDIENCES.map(a => (
            <label key={a.id} data-audience={a.id} className={`relative flex cursor-pointer flex-col rounded-md border border-input px-4 py-3 has-checked:border-primary has-checked:bg-secondary has-checked:text-secondary-foreground ${FOCUS_WITHIN}`}>
              <input type="radio" name={`${id}-audience`} checked={s.audience === a.id} onChange={() => dispatch({ type: 'audience', value: a.id })} className="sr-only" />
              <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-strong">{a.label}</span>
                <span className="font-numeric text-sm tabular-nums">{a.size.toLocaleString('en-US')} 人</span>
              </span>
              <span className="text-sm text-muted-foreground">{a.rule}</span>
            </label>
          ))}
        </fieldset>
      </header>

      <div className="grid grid-cols-1 border-t border-border @4xl:grid-cols-2">
        <div className="flex flex-col gap-5 px-5 py-6 @3xl:px-8">
          <div>
            <label htmlFor={`${id}-subject`} className="text-sm font-strong">主题</label>
            <input type="text" {...bind('subject')} className={`${FIELD} h-control-md`} />
          </div>
          <div>
            <label htmlFor={`${id}-preheader`} className="text-sm font-strong">摘要</label>
            <input type="text" {...bind('preheader')} aria-describedby={`${id}-preheader-hint`} className={`${FIELD} h-control-md`} />
            <p id={`${id}-preheader-hint`} className="mt-1 text-sm text-muted-foreground">在收件箱里显示在主题后面</p>
          </div>
          <div>
            <label htmlFor={`${id}-body`} className="text-sm font-strong">正文</label>
            <textarea rows={9} {...bind('body')} className={`${FIELD} resize-y py-2`} />
            <div role="group" aria-label="插入变量" className="mt-2 flex flex-wrap items-center gap-2">
              <span aria-hidden className="text-sm text-muted-foreground">插入变量</span>
              {VARIABLES.map(v => <button key={v.name} type="button" onClick={() => insert(v.name)} className={OUTLINE}>{v.name}</button>)}
            </div>
          </div>
          <div>
            <label htmlFor={`${id}-cta`} className="text-sm font-strong">按钮文字</label>
            <input type="text" {...bind('cta')} className={`${FIELD} h-control-md`} />
          </div>
          {issues.length > 0 && (
            <ul aria-label="需要检查的变量" className="flex flex-col gap-2 text-sm">
              {issues.map(i => (
                <li key={i.name} data-issue={i.level} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className={`inline-flex items-start gap-2 ${i.level === 'error' ? 'text-destructive' : 'text-warning'}`}>
                    {i.level === 'error' ? <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" /> : <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />}
                    {i.text}
                  </span>
                  {i.level === 'warning' && (
                    <button type="button" onClick={() => { fields.current.body?.focus(); dispatch({ type: 'fallback', name: i.name }) }} className={`cursor-pointer rounded-sm font-strong text-primary underline underline-offset-4 max-md:min-h-touch ${FOCUS}`}>
                      补上“{VARIABLES.find(v => v.name === i.name)!.fallback}”
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="min-w-0 bg-surface-sunken px-5 py-6 @3xl:px-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <label htmlFor={`${id}-sample`} className="text-sm font-strong">以谁的资料预览</label>
              <select id={`${id}-sample`} value={s.sample} onChange={e => dispatch({ type: 'sample', value: Number(e.target.value) })} className={`${FIELD} h-control-md cursor-pointer`}>
                {audience.samples.map((r, i) => <option key={r.email} value={i}>{r.name}</option>)}
              </select>
            </div>
            <fieldset className="flex overflow-hidden rounded-md border border-input bg-background">
              <legend className="sr-only">预览宽度</legend>
              {([['phone', '手机'], ['desktop', '电脑']] as const).map(([value, label]) => (
                <label key={value} className={`relative inline-flex h-control-md cursor-pointer items-center px-4 text-sm has-checked:bg-primary has-checked:font-strong has-checked:text-primary-foreground max-md:min-h-touch ${FOCUS_WITHIN}`}>
                  <input type="radio" name={`${id}-device`} checked={s.device === value} onChange={() => dispatch({ type: 'device', value })} className="sr-only" />
                  {label}
                </label>
              ))}
            </fieldset>
          </div>

          <div data-device={s.device} className={`mt-5 ${s.device === 'phone' ? 'max-w-sm' : ''}`}>
            <h3 className="text-sm font-strong">收件箱里</h3>
            <div className="mt-2 border-l-4 border-primary bg-card px-4 py-3 text-card-foreground">
              <p className="flex justify-between gap-3 text-sm"><span className="font-strong">渡口书店</span><span className="font-numeric text-muted-foreground">10:24</span></p>
              <p data-subject="true" className="font-strong">{clipSubject(subject, SUBJECT_WIDTH[s.device]) || '（没有主题）'}</p>
              <p className="truncate text-sm text-muted-foreground">{fillText(draft.preheader, who)}</p>
            </div>

            <h3 className="mt-6 text-sm font-strong">打开之后</h3>
            <article aria-label="邮件预览" className="mt-2 rounded-lg border border-border bg-card px-6 py-7 text-card-foreground">
              <p className="text-lg" style={HEADING}><Merged text={draft.subject} who={who} /></p>
              <p className="mt-1 text-sm break-all text-muted-foreground">发给 {who.email}</p>
              <div className="mt-5 leading-relaxed break-words whitespace-pre-wrap"><Merged text={draft.body} who={who} /></div>
              {draft.cta.trim() && <p className="mt-6"><span className="inline-block rounded-md bg-primary px-5 py-2 font-strong text-primary-foreground"><Merged text={draft.cta} who={who} /></span></p>}
              <p className="mt-8 border-t border-border pt-3 text-sm text-muted-foreground">你收到这封信，是因为你是渡口书店会员。不想再收到可以退订。</p>
            </article>
          </div>

          <form noValidate onSubmit={send} className="mt-6">
            <label htmlFor={`${id}-test`} className="text-sm font-strong">先发一封给自己看看</label>
            <div className="flex flex-wrap items-end gap-2">
              <input ref={testRef} id={`${id}-test`} type="email" autoComplete="email" placeholder="name@example.com" value={s.testTo} onChange={e => dispatch({ type: 'test-to', value: e.target.value })} aria-invalid={s.testError !== ''} aria-describedby={s.testError ? `${id}-test-error` : undefined} className={`${FIELD} h-control-md min-w-0 flex-1 basis-56`} />
              <button type="submit" aria-disabled={s.sending !== null} className={`inline-flex h-control-md cursor-pointer items-center gap-2 rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors not-aria-disabled:hover:bg-primary/88 aria-disabled:cursor-progress aria-disabled:bg-muted aria-disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
                {s.sending ? <LoaderCircle aria-hidden className="size-4" /> : <Send aria-hidden className="size-4" />}
                {s.sending ? '正在发送' : '发送测试邮件'}
              </button>
            </div>
            {s.testError && <p id={`${id}-test-error`} role="alert" className="mt-2 text-sm text-destructive">{s.testError}</p>}
            <p role="status" className="mt-2 min-h-5 text-sm text-success">{s.notice}</p>
          </form>
        </div>
      </div>
    </section>
  )
}
