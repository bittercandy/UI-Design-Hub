import { useId, useReducer, useRef, type FormEvent } from 'react'
import { CircleAlert, CircleCheck, Lock, ReceiptText, ScanLine, Wifi } from 'lucide-react'

export type TopicId = 'locked' | 'finger' | 'network' | 'warranty'
export type Priority = 'urgent' | 'normal' | 'low'
export type Doc = { id: string; topic: TopicId; title: string; minutes: number; steps: string[] }

export const TOPICS: Record<TopicId, { label: string; hint: string; Icon: typeof Lock }> = {
  locked: { label: '门打不开或锁不上', hint: '人在门外、锁舌卡住', Icon: Lock },
  finger: { label: '指纹或密码不灵', hint: '识别慢、提示错误', Icon: ScanLine },
  network: { label: '连不上手机或网络', hint: '离线、收不到通知', Icon: Wifi },
  warranty: { label: '保修与发票', hint: '退换、上门安装', Icon: ReceiptText }
}
export const TOPIC_IDS = Object.keys(TOPICS) as TopicId[]

export const DOCS: Doc[] = [
  { id: 'power', topic: 'locked', title: '门锁没电时从外面开门', minutes: 2, steps: ['找一个充电宝和 USB-C 线。', '插到门锁底部的应急供电口，等待指示灯亮起。', '保持供电，用指纹或密码开门。', '进门后更换四节 5 号碱性电池。'] },
  { id: 'bolt', topic: 'locked', title: '锁舌弹不出来或收不回去', minutes: 3, steps: ['打开门，按一下室内面板的反锁键，看锁舌是否正常伸缩。', '开着门正常、关上门卡住，说明门框锁孔没有对齐。', '松开锁扣板的两颗螺丝，上下微调后再拧紧。'] },
  { id: 'clean', topic: 'finger', title: '指纹时灵时不灵', minutes: 1, steps: ['用干的软布擦净指纹区，不要用酒精。', '擦干手指后再试，冬天手太干时先哈一口气。', '仍不灵敏时，在应用里删掉这枚指纹，按不同角度重新录入。'] },
  { id: 'freeze', topic: 'finger', title: '提示“已冻结”', minutes: 1, steps: ['连续输错 5 次会冻结 3 分钟，屏幕上有倒计时。', '等倒计时结束再试，或用机械钥匙开门。', '如果不是你本人输错，请在应用的开门记录里核对时间。'] },
  { id: 'offline', topic: 'network', title: '应用里显示门锁离线', minutes: 4, steps: ['确认路由器开着 2.4 GHz 网络，门锁不支持 5 GHz。', '在室内面板长按设置键 5 秒，听到提示音后松开。', '在应用里选择“重新配网”，手机靠近门锁操作。'] },
  { id: 'notify', topic: 'network', title: '收不到开门通知', minutes: 1, steps: ['在手机系统设置里允许“合页智能”发送通知。', '在应用的家庭设置里打开“开门提醒”。'] },
  { id: 'invoice', topic: 'warranty', title: '补开发票', minutes: 1, steps: ['在应用的订单页找到对应订单。', '点“申请发票”，填写抬头与税号。', '电子发票会在 1 个工作日内发到邮箱。'] }
]

export const PRIORITIES: Record<Priority, { label: string; reply: string; hint: string }> = {
  urgent: { label: '紧急', reply: '15 分钟内打电话给你', hint: '人在门外，或门锁不上' },
  normal: { label: '普通', reply: '4 小时内邮件回复', hint: '影响使用，还能凑合' },
  low: { label: '不急', reply: '2 个工作日内邮件回复', hint: '咨询或建议' }
}
export const PRIORITY_IDS = Object.keys(PRIORITIES) as Priority[]

/** 与分类相关的文档排在前面，描述里提到的关键词会把对应文档提上来 */
export function suggestDocs(topic: TopicId, detail: string) {
  const score = (d: Doc) => {
    const words = [...new Intl.Segmenter('zh', { granularity: 'word' }).segment(d.title)].filter(w => w.isWordLike && w.segment.length > 1).map(w => w.segment)
    return words.filter(w => detail.includes(w)).length
  }
  return DOCS.filter(d => d.topic === topic).toSorted((a, b) => score(b) - score(a))
}

export type Fields = { priority: Priority; detail: string; email: string; phone: string }
export type FieldName = keyof Fields
export const MIN_DETAIL = 10

export function validateTicket(topic: TopicId, f: Fields): Partial<Record<FieldName, string>> {
  const errors: Partial<Record<FieldName, string>> = {}
  const detail = f.detail.trim().length
  if (f.priority === 'urgent' && topic !== 'locked') errors.priority = '紧急只用于门打不开或锁不上。这类问题请选“普通”，4 小时内会回复'
  if (detail < MIN_DETAIL) errors.detail = detail === 0 ? '请写下发生了什么' : `再多写 ${MIN_DETAIL - detail} 个字，方便判断原因`
  if (!/^[^\s@]+@[^\s@]+\.[^\s@.]+$/.test(f.email.trim())) errors.email = '请填写有效的邮箱，回复会发到这里'
  const phone = f.phone.replace(/[\s-]/g, '')
  if (f.priority === 'urgent' && !phone) errors.phone = '紧急工单会打电话给你，请留下手机号'
  else if (phone && !/^1[3-9]\d{9}$/.test(phone)) errors.phone = '手机号应为 11 位数字'
  return errors
}

export type Receipt = { no: string; topic: TopicId; fields: Fields; tried: string[] }
export type TicketState = { topic: TopicId; tried: string[]; solvedBy: string | null; fields: Fields; errors: Partial<Record<FieldName, string>>; receipt: Receipt | null; serial: number }
export type TicketAction =
  | { type: 'topic'; value: TopicId }
  | { type: 'tried'; id: string }
  | { type: 'solved'; id: string }
  | { type: 'field'; name: FieldName; value: string }
  | { type: 'submit' }
  | { type: 'restart' }

const EMPTY: Fields = { priority: 'normal', detail: '', email: '', phone: '' }
export const initialTicketState: TicketState = { topic: 'locked', tried: [], solvedBy: null, fields: EMPTY, errors: {}, receipt: null, serial: 1 }

export function ticketReducer(s: TicketState, a: TicketAction): TicketState {
  switch (a.type) {
    case 'topic': {
      // 换分类可能让“紧急”变得合理，旧的提示随之作废
      const { priority: _, ...errors } = s.errors
      return { ...s, topic: a.value, errors }
    }
    case 'tried': return { ...s, tried: s.tried.includes(a.id) ? s.tried.filter(x => x !== a.id) : [...s.tried, a.id] }
    case 'solved': return { ...s, solvedBy: a.id }
    case 'field': {
      const errors = { ...s.errors }
      delete errors[a.name]
      // 改了紧急程度后，手机号是否必填也变了
      if (a.name === 'priority') delete errors.phone
      return { ...s, fields: { ...s.fields, [a.name]: a.value }, errors }
    }
    case 'submit': {
      const errors = validateTicket(s.topic, s.fields)
      if (Object.keys(errors).length > 0) return { ...s, errors }
      const tried = DOCS.filter(d => d.topic === s.topic && s.tried.includes(d.id)).map(d => d.title)
      return { ...s, errors: {}, serial: s.serial + 1, receipt: { no: `HY0721${String(s.serial).padStart(3, '0')}`, topic: s.topic, fields: s.fields, tried } }
    }
    // 联系方式保留，接着提交下一个问题时不用重填
    case 'restart': return { ...initialTicketState, serial: s.serial, fields: { ...EMPTY, email: s.fields.email, phone: s.fields.phone } }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const FIELD = `mt-1 w-full rounded-md border border-input bg-background px-3 text-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`
const PRIMARY = `inline-flex h-control-lg cursor-pointer items-center rounded-md bg-primary px-5 font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`
const BUTTON = `inline-flex h-control-md cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`

function FieldError({ id, text }: { id: string; text?: string }) {
  return text ? <p id={id} className="mt-1.5 flex items-start gap-1.5 text-sm text-destructive"><CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />{text}</p> : null
}

export function HelpCenterTicketForm({ defaultState = initialTicketState }: { defaultState?: TicketState }) {
  const id = useId()
  const [s, dispatch] = useReducer(ticketReducer, defaultState)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const docs = suggestDocs(s.topic, s.fields.detail)
  const solved = DOCS.find(d => d.id === s.solvedBy)
  const errorCount = Object.keys(s.errors).length

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const [first] = Object.keys(validateTicket(s.topic, s.fields))
    dispatch({ type: 'submit' })
    if (first) formRef.current?.querySelector<HTMLElement>(first === 'priority' ? '[data-field="priority"]:checked' : `[data-field="${first}"]`)?.focus()
    else headingRef.current?.focus()
  }
  const finish = (action: TicketAction) => { dispatch(action); headingRef.current?.focus() }
  const describe = (name: FieldName) => ({ 'data-field': name, 'aria-invalid': Boolean(s.errors[name]), 'aria-describedby': s.errors[name] ? `${id}-${name}-error` : undefined })

  return (
    <section aria-label="帮助中心" className="@container bg-background text-foreground">
      <header className="px-5 pt-8 pb-6 @3xl:px-8">
        <h2 ref={headingRef} tabIndex={-1} className="text-2xl outline-none" style={HEADING}>
          {s.receipt ? `工单 ${s.receipt.no} 已提交` : solved ? '很高兴问题解决了' : '门锁出了什么问题？'}
        </h2>
        <p className="mt-1 text-muted-foreground">
          {s.receipt ? PRIORITIES[s.receipt.fields.priority].reply : solved ? `“${solved.title}”帮上了忙，没有提交工单。` : '先看看能不能自己解决，不行再提交工单。'}
        </p>
      </header>

      {s.receipt || solved ? (
        <div className="border-t border-border px-5 py-7 @3xl:px-8">
          {s.receipt && (
            <dl data-receipt={s.receipt.no} className="mb-7 max-w-2xl divide-y divide-border border-y border-border text-sm">
              {[
                ['问题', TOPICS[s.receipt.topic].label],
                ['描述', s.receipt.fields.detail.trim()],
                ['紧急程度', PRIORITIES[s.receipt.fields.priority].label],
                ['已试过', s.receipt.tried.join('、') || '没有标记'],
                ['联系方式', [s.receipt.fields.email.trim(), s.receipt.fields.phone.trim()].filter(Boolean).join('，')]
              ].map(([k, v]) => <div key={k} className="flex gap-4 py-3"><dt className="w-20 shrink-0 text-muted-foreground">{k}</dt><dd className="min-w-0 break-words whitespace-pre-line">{v}</dd></div>)}
            </dl>
          )}
          <button type="button" onClick={() => finish({ type: 'restart' })} className={BUTTON}>{s.receipt ? '提交另一个问题' : '还有别的问题'}</button>
        </div>
      ) : (
        <>
          <fieldset className="min-w-0 grid grid-cols-1 gap-px border-y border-border bg-border @xl:grid-cols-2 @4xl:grid-cols-4">
            <legend className="sr-only">问题分类</legend>
            {TOPIC_IDS.map(k => {
              const { Icon, label, hint } = TOPICS[k]
              return (
                <label key={k} data-topic={k} className="relative flex cursor-pointer items-start gap-3 bg-background px-5 py-4 has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:-outline-offset-4 has-focus-visible:outline-ring @3xl:px-8 @4xl:px-6">
                  <input type="radio" name={`${id}-topic`} checked={s.topic === k} onChange={() => dispatch({ type: 'topic', value: k })} className="sr-only" />
                  <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
                  <span><span className="block font-strong">{label}</span><span className="block text-sm">{hint}</span></span>
                </label>
              )
            })}
          </fieldset>

          <div className="grid grid-cols-1 @4xl:grid-cols-2">
            <div className="min-w-0 px-5 py-7 @3xl:px-8">
              <h3 className="text-lg" style={HEADING}>先试试这些办法</h3>
              <ul className="mt-3 divide-y divide-border border-y border-border">
                {docs.map(d => {
                  const tried = s.tried.includes(d.id)
                  return (
                    <li key={d.id} data-doc={d.id}>
                      <details>
                        <summary className={`cursor-pointer py-3 font-strong max-md:min-h-touch ${FOCUS}`}>{d.title}<span className="ml-2 text-sm font-body text-muted-foreground">{tried ? '试过了' : `约 ${d.minutes} 分钟`}</span></summary>
                        <ol className="ml-5 list-decimal space-y-1.5 text-sm">{d.steps.map(x => <li key={x}>{x}</li>)}</ol>
                        <div className="flex flex-wrap gap-2 py-4">
                          <button type="button" onClick={() => finish({ type: 'solved', id: d.id })} className={BUTTON}><CircleCheck aria-hidden className="size-4" />解决了</button>
                          <button type="button" aria-pressed={tried} onClick={() => dispatch({ type: 'tried', id: d.id })} className={BUTTON}>试过，没用</button>
                        </div>
                      </details>
                    </li>
                  )
                })}
              </ul>
            </div>

            <form ref={formRef} noValidate onSubmit={submit} className="min-w-0 border-border bg-card px-5 py-7 text-card-foreground @max-4xl:border-t @3xl:px-8 @4xl:border-l">
              <h3 className="text-lg" style={HEADING}>提交工单</h3>
              <p role="alert" className="text-sm text-destructive">{errorCount > 0 && `有 ${errorCount} 处需要修改`}</p>
              <label htmlFor={`${id}-detail`} className="mt-3 block text-sm font-strong">发生了什么</label>
              <textarea id={`${id}-detail`} rows={4} value={s.fields.detail} onChange={e => dispatch({ type: 'field', name: 'detail', value: e.target.value })} {...describe('detail')} className={`${FIELD} py-2`} />
              <FieldError id={`${id}-detail-error`} text={s.errors.detail} />

              <fieldset className="min-w-0 mt-5">
                <legend className="text-sm font-strong">有多急</legend>
                <div className="mt-1 divide-y divide-border rounded-md border border-input bg-background text-foreground">
                  {PRIORITY_IDS.map(p => (
                    <label key={p} className="flex cursor-pointer items-start gap-3 px-3 py-2.5 max-md:min-h-touch">
                      <input type="radio" name={`${id}-priority`} checked={s.fields.priority === p} onChange={() => dispatch({ type: 'field', name: 'priority', value: p })} {...describe('priority')} className={`mt-1 size-4 shrink-0 cursor-pointer accent-primary ${FOCUS}`} />
                      <span className="min-w-0 text-sm"><span className="font-strong">{PRIORITIES[p].label}</span>，{PRIORITIES[p].hint}<span className="block text-muted-foreground">{PRIORITIES[p].reply}</span></span>
                    </label>
                  ))}
                </div>
                <FieldError id={`${id}-priority-error`} text={s.errors.priority} />
              </fieldset>

              <div className="mt-5 grid grid-cols-1 gap-5 @2xl:grid-cols-2">
                <div>
                  <label htmlFor={`${id}-email`} className="block text-sm font-strong">邮箱</label>
                  <input id={`${id}-email`} type="email" autoComplete="email" value={s.fields.email} onChange={e => dispatch({ type: 'field', name: 'email', value: e.target.value })} {...describe('email')} className={`${FIELD} h-control-lg`} />
                  <FieldError id={`${id}-email-error`} text={s.errors.email} />
                </div>
                <div>
                  <label htmlFor={`${id}-phone`} className="block text-sm font-strong">手机号{s.fields.priority !== 'urgent' && '（选填）'}</label>
                  <input id={`${id}-phone`} type="tel" autoComplete="tel" value={s.fields.phone} onChange={e => dispatch({ type: 'field', name: 'phone', value: e.target.value })} {...describe('phone')} className={`${FIELD} h-control-lg`} />
                  <FieldError id={`${id}-phone-error`} text={s.errors.phone} />
                </div>
              </div>
              <button type="submit" className={`mt-6 ${PRIMARY}`}>提交工单</button>
            </form>
          </div>
        </>
      )}
    </section>
  )
}
