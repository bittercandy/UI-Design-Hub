import { useId, useReducer, useRef } from 'react'
import { Check, Minus, Plus } from 'lucide-react'

export type PlanId = 'basic' | 'pro' | 'enterprise'
export type Pay = 'monthly' | 'yearly'
export type Plan = { id: PlanId; name: string; /** 每席每月，单位分 */ price: number; maxSeats: number }

export const PLANS: Plan[] = [
  { id: 'basic', name: '基础版', price: 2900, maxSeats: 10 },
  { id: 'pro', name: '专业版', price: 5900, maxSeats: 50 },
  { id: 'enterprise', name: '企业版', price: 9900, maxSeats: 500 }
]
/** 每行依次对应三个方案；true 表示包含，false 表示不包含 */
export const FEATURES: { name: string; values: (string | boolean)[] }[] = [
  { name: '每席每月转写', values: ['10 小时', '40 小时', '不限'] },
  { name: '录音保存', values: ['90 天', '2 年', '永久'] },
  { name: '席位上限', values: PLANS.map(p => `${p.maxSeats} 个`) },
  { name: '区分说话人', values: [true, true, true] },
  { name: '自动整理待办', values: [false, true, true] },
  { name: '行业词库', values: [false, '3 个', '不限'] },
  { name: '单点登录', values: [false, false, true] }
]
/** 付 10 个月用 12 个月 */
export const YEARLY_FREE_MONTHS = 2
export const CURRENT = { plan: 'basic' as PlanId, pay: 'monthly' as Pay, seats: 8, members: 6, daysLeft: 12, cycleDays: 30, today: '2026-07-21' }

export const planOf = (id: PlanId) => PLANS.find(p => p.id === id)!

export function addMonths(date: string, months: number) {
  const [y, m, d] = date.split('-').map(Number)
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate()
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10)
}

export type Quote = { months: number; list: number; discount: number; credit: number; due: number; carry: number; renewal: number; renewsOn: string }
/** 新周期从今天算起；旧方案没用完的天数按比例抵扣，抵不完的留作余额 */
export function quoteFor(plan: Plan, pay: Pay, seats: number): Quote {
  const months = pay === 'yearly' ? 12 : 1
  const list = plan.price * seats * months
  const discount = pay === 'yearly' ? plan.price * seats * YEARLY_FREE_MONTHS : 0
  const credit = Math.round((planOf(CURRENT.plan).price * CURRENT.seats * CURRENT.daysLeft) / CURRENT.cycleDays)
  const renewal = list - discount
  return { months, list, discount, credit, due: Math.max(0, renewal - credit), carry: Math.max(0, credit - renewal), renewal, renewsOn: addMonths(CURRENT.today, months) }
}

/** 席位要装得下现有成员，也不能超过方案上限；合法时返回空字符串 */
export function seatProblem(text: string, plan: Plan) {
  if (!/^\d+$/.test(text.trim())) return '请填写整数席位'
  const n = Number(text)
  if (n < CURRENT.members) return `团队里已有 ${CURRENT.members} 人，席位不能更少`
  if (n > plan.maxSeats) return `${plan.name}最多 ${plan.maxSeats} 个席位`
  return ''
}

export type FlowState = { step: 'choose' | 'review' | 'done'; plan: PlanId; pay: Pay; seats: string }
export type FlowAction =
  | { type: 'plan'; value: PlanId }
  | { type: 'pay'; value: Pay }
  | { type: 'seats'; value: string }
  | { type: 'step-seats'; by: number }
  | { type: 'review' }
  | { type: 'back' }
  | { type: 'confirm' }

export const initialFlowState: FlowState = { step: 'choose', plan: 'pro', pay: 'yearly', seats: String(CURRENT.seats) }

export const isUnchanged = (s: FlowState) => s.plan === CURRENT.plan && s.pay === CURRENT.pay && Number(s.seats) === CURRENT.seats
export const canReview = (s: FlowState) => !seatProblem(s.seats, planOf(s.plan)) && !isUnchanged(s)

export function flowReducer(s: FlowState, a: FlowAction): FlowState {
  switch (a.type) {
    case 'review': return s.step === 'choose' && canReview(s) ? { ...s, step: 'review' } : s
    case 'back': return s.step === 'review' ? { ...s, step: 'choose' } : s
    case 'confirm': return s.step === 'review' ? { ...s, step: 'done' } : s
  }
  // 进入确认后金额不再变化，要改先返回
  if (s.step !== 'choose') return s
  switch (a.type) {
    case 'plan': return { ...s, plan: a.value }
    case 'pay': return { ...s, pay: a.value }
    case 'seats': return { ...s, seats: a.value }
    case 'step-seats': {
      const from = /^\d+$/.test(s.seats.trim()) ? Number(s.seats) : CURRENT.seats
      return { ...s, seats: String(Math.min(planOf(s.plan).maxSeats, Math.max(CURRENT.members, from + a.by))) }
    }
  }
}

export const yuan = (fen: number) => `¥${(fen / 100).toLocaleString('en-US', { minimumFractionDigits: fen % 100 ? 2 : 0, maximumFractionDigits: 2 })}`
const zhDate = (date: string) => { const [y, m, d] = date.split('-').map(Number); return `${y}年${m}月${d}日` }

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const PRIMARY = `inline-flex h-control-lg cursor-pointer items-center justify-center rounded-md bg-primary px-5 font-strong text-primary-foreground transition-colors hover:bg-primary/88 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`
const SECONDARY = `inline-flex h-control-lg cursor-pointer items-center justify-center rounded-md border border-input bg-background px-5 font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`
const STEP = `inline-flex size-10 shrink-0 cursor-pointer items-center justify-center border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground max-md:min-h-touch max-md:min-w-touch ${FOCUS}`
const STEPS = [['choose', '选方案'], ['review', '核对费用'], ['done', '完成']] as const

function CostLines({ plan, pay, seats }: { plan: Plan; pay: Pay; seats: number }) {
  const q = quoteFor(plan, pay, seats)
  const lines: [string, string, string][] = [[plan.name, `${yuan(plan.price)} × ${seats} 席 × ${q.months} 个月`, yuan(q.list)]]
  if (q.discount) lines.push(['年付优惠', `免 ${YEARLY_FREE_MONTHS} 个月`, `-${yuan(q.discount)}`])
  lines.push([`${planOf(CURRENT.plan).name}抵扣`, `本期还剩 ${CURRENT.daysLeft} 天没用`, `-${yuan(q.credit)}`])
  return (
    <dl className="text-sm">
      {lines.map(([name, note, amount]) => (
        <div key={name} className="flex items-baseline justify-between gap-4 border-b border-border py-3">
          <dt className="min-w-0"><span className="block font-strong">{name}</span><span className="text-muted-foreground">{note}</span></dt>
          <dd className="shrink-0 font-numeric tabular-nums">{amount}</dd>
        </div>
      ))}
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 pt-4">
        <dt className="text-base font-strong">今天支付</dt>
        <dd data-due={q.due} className="font-numeric text-2xl tabular-nums">{yuan(q.due)}</dd>
      </div>
      {q.carry > 0 && <div className="flex justify-between gap-4 pt-1"><dt className="text-muted-foreground">留作余额，下次自动抵扣</dt><dd className="font-numeric tabular-nums">{yuan(q.carry)}</dd></div>}
    </dl>
  )
}

export function SubscriptionUpgradeFlow({ defaultState = initialFlowState }: { defaultState?: FlowState }) {
  const id = useId()
  const [s, dispatch] = useReducer(flowReducer, defaultState)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const plan = planOf(s.plan)
  const problem = seatProblem(s.seats, plan)
  const seats = Number(s.seats)
  const quote = quoteFor(plan, s.pay, problem ? CURRENT.seats : seats)
  const at = STEPS.findIndex(([k]) => k === s.step)
  const go = (type: 'review' | 'back' | 'confirm') => { dispatch({ type }); headingRef.current?.focus() }

  return (
    <section aria-label="升级订阅" className="@container bg-background text-foreground">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 px-5 pt-8 pb-6 @3xl:px-8">
        <div>
          <h2 ref={headingRef} tabIndex={-1} className="text-2xl outline-none" style={HEADING}>
            {{ choose: '给“听记”换个更大的方案', review: '核对后再付款', done: `已升级到${plan.name}` }[s.step]}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">现在是{planOf(CURRENT.plan).name}，{CURRENT.seats} 个席位，已有 {CURRENT.members} 人在用</p>
        </div>
        <ol aria-label="进度" className="flex gap-5 text-sm">
          {STEPS.map(([k, label], i) => (
            <li key={k} aria-current={i === at ? 'step' : undefined} className={`border-b-2 pb-1 ${i === at ? 'border-primary font-strong text-foreground' : 'border-border text-muted-foreground'}`}>
              {i < at && <Check aria-hidden className="mr-1 inline size-4" />}{label}{i < at && <span className="sr-only">，已完成</span>}
            </li>
          ))}
        </ol>
      </header>

      {s.step === 'choose' && (
        <div className="grid grid-cols-1 border-t border-border @4xl:grid-cols-12">
          <div className="min-w-0 px-5 py-6 @3xl:px-8 @4xl:col-span-8">
            <fieldset className="min-w-0 inline-flex max-w-full overflow-hidden rounded-md border border-input">
              <legend className="sr-only">付费周期</legend>
              {([['monthly', '按月付'], ['yearly', `按年付，免 ${YEARLY_FREE_MONTHS} 个月`]] as const).map(([value, label]) => (
                <label key={value} className="relative inline-flex h-control-md cursor-pointer items-center px-4 text-sm has-checked:bg-primary has-checked:font-strong has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring max-md:min-h-touch">
                  <input type="radio" name={`${id}-pay`} checked={s.pay === value} onChange={() => dispatch({ type: 'pay', value })} className="sr-only" />
                  {label}
                </label>
              ))}
            </fieldset>

            <table className="mt-5 w-full table-fixed border-collapse text-sm">
              <caption className="sr-only">方案对比，表头可选择方案</caption>
              <thead>
                <tr>
                  <td className="w-1/4" />
                  {PLANS.map(p => (
                    <th key={p.id} scope="col" className={`p-0 text-left align-top font-body ${p.id === s.plan ? 'bg-secondary text-secondary-foreground' : ''}`}>
                      <label data-plan={p.id} className={`block cursor-pointer border-t-4 px-1.5 py-3 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring @2xl:px-4 ${p.id === s.plan ? 'border-primary' : 'border-border'}`}>
                        <input type="radio" name={`${id}-plan`} checked={s.plan === p.id} onChange={() => dispatch({ type: 'plan', value: p.id })} className="size-4 cursor-pointer accent-primary outline-none" />
                        <span className="mt-1 block text-base font-strong">{p.name}</span>
                        <span className="mt-1 block font-numeric text-sm tabular-nums @2xl:text-lg">{yuan(s.pay === 'yearly' ? Math.round((p.price * (12 - YEARLY_FREE_MONTHS)) / 12) : p.price)}</span>
                        <span className="block">每席每月</span>
                        {p.id === CURRENT.plan && <span className="mt-1 block font-strong">正在使用</span>}
                      </label>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {FEATURES.map(f => (
                  <tr key={f.name} className="border-t border-border">
                    <th scope="row" className="py-2.5 pr-2 text-left align-top font-body">{f.name}</th>
                    {f.values.map((v, i) => (
                      <td key={PLANS[i].id} className={`px-1.5 py-2.5 align-top @2xl:px-4 ${PLANS[i].id === s.plan ? 'bg-secondary text-secondary-foreground' : ''}`}>
                        {v === true ? <><Check aria-hidden className="size-4" /><span className="sr-only">包含</span></> : v === false ? <><Minus aria-hidden className="size-4 opacity-50" /><span className="sr-only">不包含</span></> : v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-border bg-card px-5 py-6 text-card-foreground @max-4xl:border-t @3xl:px-8 @4xl:col-span-4 @4xl:border-l @4xl:px-6">
            <label htmlFor={`${id}-seats`} className="block font-strong">席位数</label>
            <div className="mt-2 flex">
              <button type="button" disabled={seats <= CURRENT.members} onClick={() => dispatch({ type: 'step-seats', by: -1 })} className={`${STEP} rounded-l-md`}><Minus aria-hidden className="size-4" /><span className="sr-only">减少一个席位</span></button>
              <input id={`${id}-seats`} inputMode="numeric" autoComplete="off" value={s.seats} onChange={e => dispatch({ type: 'seats', value: e.target.value })} aria-invalid={Boolean(problem)} aria-describedby={`${id}-seats-note`} className={`h-10 w-20 min-w-0 border-y border-input bg-background text-center font-numeric text-foreground tabular-nums aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`} />
              <button type="button" disabled={seats >= plan.maxSeats} onClick={() => dispatch({ type: 'step-seats', by: 1 })} className={`${STEP} rounded-r-md`}><Plus aria-hidden className="size-4" /><span className="sr-only">增加一个席位</span></button>
            </div>
            <p id={`${id}-seats-note`} role="status" className={`mt-2 text-sm ${problem ? 'text-destructive' : 'text-muted-foreground'}`}>{problem || `还能再邀请 ${seats - CURRENT.members} 人`}</p>

            {!problem && (
              <div className="mt-6">
                <h3 className="text-lg" style={HEADING}>费用明细</h3>
                <CostLines plan={plan} pay={s.pay} seats={seats} />
                <p className="mt-2 text-sm text-muted-foreground">{zhDate(quote.renewsOn)}起每{s.pay === 'yearly' ? '年' : '月'}续费 {yuan(quote.renewal)}</p>
              </div>
            )}
            <button type="button" disabled={!canReview(s)} onClick={() => go('review')} className={`mt-5 w-full ${PRIMARY}`}>{!problem && isUnchanged(s) ? '与当前方案相同' : '核对费用'}</button>
          </div>
        </div>
      )}

      {s.step !== 'choose' && (
        <div className="border-t border-border px-5 py-8 @3xl:px-8">
          <div className="max-w-xl">
            {s.step === 'done' && <p role="status" className="mb-4 text-success">新方案已生效，{seats} 个席位都可以使用。</p>}
            <CostLines plan={plan} pay={s.pay} seats={seats} />
            <dl className="mt-5 flex flex-col gap-2 border-t border-border pt-5 text-sm">
              {[['付款方式', '企业支付宝，已绑定'], ['生效时间', '付款后立即生效'], ['下次续费', `${zhDate(quote.renewsOn)}，${yuan(quote.renewal)}`]].map(([k, v]) => (
                <div key={k} className="flex gap-4"><dt className="w-20 shrink-0 text-muted-foreground">{k}</dt><dd className="min-w-0">{v}</dd></div>
              ))}
            </dl>
            {s.step === 'review' && (
              <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" onClick={() => go('confirm')} className={PRIMARY}>{quote.due > 0 ? `支付 ${yuan(quote.due)}` : '确认升级'}</button>
                <button type="button" onClick={() => go('back')} className={SECONDARY}>返回修改</button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
