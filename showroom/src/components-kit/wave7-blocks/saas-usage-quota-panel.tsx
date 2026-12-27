import { useId, useReducer, useRef } from 'react'
import { CircleAlert, CircleCheck, TriangleAlert } from 'lucide-react'

export type ResourceId = 'api' | 'storage' | 'seats'
export type PlanId = 'starter' | 'team' | 'business'
export type CycleId = 'current' | 'previous'
export type Pay = 'monthly' | 'yearly'

export type Resource = {
  id: ResourceId
  label: string
  unit: string
  /** 超出部分按整份计费；没有这一项表示用满后不能再增加 */
  overage?: { block: number; price: number }
}
export type Plan = { id: PlanId; name: string; price: Record<Pay, number>; quota: Record<ResourceId, number> }
export type Cycle = {
  id: CycleId
  label: string
  month: number
  days: number
  elapsed: number
  /** start 为周期开始时的存量：API 每期清零，存储与席位延续上期 */
  usage: Record<ResourceId, { start: number; used: number }>
}

export const RESOURCES: Resource[] = [
  { id: 'api', label: 'API 调用', unit: '次', overage: { block: 10000, price: 20 } },
  { id: 'storage', label: '文件存储', unit: 'GB', overage: { block: 10, price: 5 } },
  { id: 'seats', label: '成员席位', unit: '个' }
]
export const PLANS: Plan[] = [
  { id: 'starter', name: '入门版', price: { monthly: 199, yearly: 166 }, quota: { api: 500000, storage: 100, seats: 10 } },
  { id: 'team', name: '团队版', price: { monthly: 599, yearly: 499 }, quota: { api: 2000000, storage: 500, seats: 30 } },
  { id: 'business', name: '商业版', price: { monthly: 1499, yearly: 1249 }, quota: { api: 10000000, storage: 2000, seats: 100 } }
]
export const CYCLES: Cycle[] = [
  { id: 'current', label: '7月，进行中', month: 7, days: 31, elapsed: 21, usage: { api: { start: 0, used: 1720000 }, storage: { start: 418, used: 462 }, seats: { start: 27, used: 27 } } },
  { id: 'previous', label: '6月，已出账', month: 6, days: 30, elapsed: 30, usage: { api: { start: 0, used: 1640000 }, storage: { start: 377, used: 418 }, seats: { start: 24, used: 27 } } }
]
export const THRESHOLDS = [70, 80, 90]

export const planOf = (id: PlanId) => PLANS.find(p => p.id === id)!
export const cycleOf = (id: CycleId) => CYCLES.find(c => c.id === id)!
const growth = (c: Cycle, r: ResourceId) => (c.usage[r].used - c.usage[r].start) / c.elapsed

/** 按本期到目前为止的平均增速推算期末用量；席位不推算，新增成员由人决定 */
export function projected(c: Cycle, r: ResourceId) {
  if (r === 'seats') return c.usage.seats.used
  return Math.round(c.usage[r].start + growth(c, r) * c.days)
}

export type Level = 'ok' | 'near' | 'will-exceed' | 'over'
export function levelOf(c: Cycle, r: ResourceId, quota: number, threshold: number): Level {
  const { used } = c.usage[r]
  if (used > quota) return 'over'
  if (projected(c, r) > quota) return 'will-exceed'
  return used * 100 >= quota * threshold ? 'near' : 'ok'
}

/** 预计用完的日期；本期内用不完返回 null */
export function runOutDay(c: Cycle, r: ResourceId, quota: number) {
  const speed = growth(c, r)
  if (r === 'seats' || speed <= 0 || c.usage[r].used > quota || projected(c, r) <= quota) return null
  return Math.ceil((quota - c.usage[r].start) / speed)
}

export type Bill = { base: number; overage: number; total: number; blocked: Resource[] }
export function billFor(plan: Plan, c: Cycle, pay: Pay): Bill {
  let overage = 0
  const blocked: Resource[] = []
  for (const r of RESOURCES) {
    const extra = projected(c, r.id) - plan.quota[r.id]
    if (extra <= 0) continue
    if (r.overage) overage += Math.ceil(extra / r.overage.block) * r.overage.price
    else blocked.push(r)
  }
  return { base: plan.price[pay], overage, total: plan.price[pay] + overage, blocked }
}
/** 装得下当前成员的方案里，连同超额费用总价最低的一个 */
export const cheapestPlan = (c: Cycle, pay: Pay) =>
  PLANS.filter(p => billFor(p, c, pay).blocked.length === 0).toSorted((a, b) => billFor(a, c, pay).total - billFor(b, c, pay).total)[0]

export type QuotaState = { cycle: CycleId; pay: Pay; threshold: number; plan: PlanId; trial: PlanId; previousPlan: PlanId | null; notice: string }
export type QuotaAction =
  | { type: 'cycle'; value: CycleId }
  | { type: 'pay'; value: Pay }
  | { type: 'threshold'; value: number }
  | { type: 'trial'; value: PlanId }
  | { type: 'switch' }
  | { type: 'undo' }

export const initialQuotaState: QuotaState = { cycle: 'current', pay: 'monthly', threshold: 80, plan: 'team', trial: 'team', previousPlan: null, notice: '' }

export function quotaReducer(s: QuotaState, a: QuotaAction): QuotaState {
  switch (a.type) {
    case 'cycle': return { ...s, cycle: a.value }
    case 'pay': return { ...s, pay: a.value }
    case 'threshold': return THRESHOLDS.includes(a.value) ? { ...s, threshold: a.value } : s
    case 'trial': return { ...s, trial: a.value }
    case 'switch':
      // 能不能换只看眼下的用量，与正在查看哪一期账单无关
      if (s.trial === s.plan || billFor(planOf(s.trial), cycleOf('current'), s.pay).blocked.length > 0) return s
      return { ...s, plan: s.trial, previousPlan: s.plan, notice: `已换到${planOf(s.trial).name}` }
    case 'undo': return s.previousPlan ? { ...s, plan: s.previousPlan, trial: s.previousPlan, previousPlan: null, notice: `已换回${planOf(s.previousPlan).name}` } : s
  }
}

const num = (n: number) => n.toLocaleString('en-US')
const yuan = (n: number) => `¥${num(n)}`

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FOCUS_WITHIN = 'has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const LEVELS: Record<Level, { label: string; bar: string; text: string; Icon: typeof CircleAlert }> = {
  ok: { label: '充足', bar: 'bg-primary', text: 'text-success', Icon: CircleCheck },
  near: { label: '接近上限', bar: 'bg-warning', text: 'text-warning', Icon: TriangleAlert },
  'will-exceed': { label: '预计超额', bar: 'bg-warning', text: 'text-warning', Icon: TriangleAlert },
  over: { label: '已超额', bar: 'bg-destructive', text: 'text-destructive', Icon: CircleAlert }
}

function QuotaBar({ resource, cycle, quota, threshold, id }: { resource: Resource; cycle: Cycle; quota: number; threshold: number; id: string }) {
  const { used } = cycle.usage[resource.id]
  const end = projected(cycle, resource.id)
  const level = levelOf(cycle, resource.id, quota, threshold)
  const { label, bar, text, Icon } = LEVELS[level]
  const day = runOutDay(cycle, resource.id, quota)
  // 超额时以期末用量为满刻度，配额线仍落在条内，能看出超了多少
  const scale = Math.max(quota, end, used)
  const width = (v: number) => `${(v / scale) * 100}%`
  const share = Math.round((used / quota) * 100)
  return (
    <li data-resource={resource.id} data-level={level} className="py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 id={`${id}-${resource.id}`} className="text-base font-strong">{resource.label}</h3>
        <span className={`inline-flex items-center gap-1.5 text-sm font-strong ${text}`}><Icon aria-hidden className="size-4" />{label}</span>
      </div>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
        <span className="font-numeric text-xl tabular-nums">{num(used)}</span>
        <span className="text-sm text-muted-foreground">/ {num(quota)} {resource.unit}，已用 {share}%</span>
      </p>
      <div role="meter" aria-labelledby={`${id}-${resource.id}`} aria-valuemin={0} aria-valuemax={scale} aria-valuenow={used} aria-valuetext={`已用 ${share}%，${label}`} className="relative mt-3 h-4 rounded-sm bg-muted">
        {end > used && <span className={`absolute inset-y-0 left-0 rounded-sm opacity-35 ${bar}`} style={{ width: width(end) }} />}
        <span className={`absolute inset-y-0 left-0 rounded-sm transition-all motion-reduce:transition-none ${bar}`} style={{ width: width(used) }} />
        <span className="absolute -inset-y-1 w-0.5 bg-foreground/70 ring-1 ring-background" style={{ left: width((quota * threshold) / 100) }} />
        {end > quota && <span className="absolute -inset-y-1.5 w-1 bg-foreground ring-1 ring-background" style={{ left: width(quota) }} />}
      </div>
      <p className="mt-2.5 text-sm text-muted-foreground">
        {resource.id === 'seats'
          ? used > quota ? `超出 ${used - quota} 个，需要先移除成员` : used === quota ? '席位已满，不能再邀请成员' : `还能邀请 ${quota - used} 人，用满后不能再邀请`
          : cycle.id === 'previous' ? (end > quota ? `超出 ${num(end - quota)} ${resource.unit}` : `剩余 ${num(quota - end)} ${resource.unit}`)
            : day ? `按现在的速度，${cycle.month}月${day}日用完，期末达到 ${num(end)} ${resource.unit}`
              : `按现在的速度，期末约 ${num(end)} ${resource.unit}`}
      </p>
    </li>
  )
}

export function SaasUsageQuotaPanel({ defaultState = initialQuotaState }: { defaultState?: QuotaState }) {
  const id = useId()
  const [s, dispatch] = useReducer(quotaReducer, defaultState)
  const resultRef = useRef<HTMLHeadingElement>(null)
  const cycle = cycleOf(s.cycle)
  const plan = planOf(s.plan)
  const trial = planOf(s.trial)
  const bill = billFor(plan, cycle, s.pay)
  const trialBill = billFor(trial, cycle, s.pay)
  const best = cheapestPlan(cycle, s.pay)
  const saving = bill.total - trialBill.total
  const past = s.cycle === 'previous'
  const allowed = billFor(trial, cycleOf('current'), s.pay).blocked.length === 0
  const segment = `relative inline-flex h-control-md cursor-pointer items-center px-4 text-sm has-checked:bg-primary has-checked:font-strong has-checked:text-primary-foreground max-md:min-h-touch ${FOCUS_WITHIN}`

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <header className="flex flex-wrap items-end justify-between gap-5 px-5 pt-8 pb-5 @3xl:px-8">
        <div>
          <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>用量与配额</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            当前为{plan.name}。{past ? `${cycle.month}月账期已结束` : `本期还剩 ${cycle.days - cycle.elapsed} 天，${cycle.month}月${cycle.days}日出账`}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor={`${id}-threshold`} className="block text-sm">预警线</label>
            <select id={`${id}-threshold`} value={s.threshold} onChange={e => dispatch({ type: 'threshold', value: Number(e.target.value) })} className={`mt-1 h-control-md cursor-pointer rounded-md border border-input bg-background px-3 text-sm max-md:min-h-touch ${FOCUS}`}>
              {THRESHOLDS.map(t => <option key={t} value={t}>用到 {t}%</option>)}
            </select>
          </div>
          <fieldset className="flex overflow-hidden rounded-md border border-input">
            <legend className="sr-only">账单周期</legend>
            {CYCLES.map(c => (
              <label key={c.id} className={segment}>
                <input type="radio" name={`${id}-cycle`} checked={s.cycle === c.id} onChange={() => dispatch({ type: 'cycle', value: c.id })} className="sr-only" />
                {c.label}
              </label>
            ))}
          </fieldset>
        </div>
      </header>

      <div className="grid grid-cols-1 border-t border-border @4xl:grid-cols-12">
        <div className="px-5 pb-4 @3xl:px-8 @4xl:col-span-7">
          <ul aria-label={`${plan.name}的用量`} className="divide-y divide-border">
            {RESOURCES.map(r => <QuotaBar key={r.id} id={id} resource={r} cycle={cycle} quota={plan.quota[r.id]} threshold={s.threshold} />)}
          </ul>
          <ul aria-label="图例" className="flex flex-wrap gap-x-5 gap-y-1 border-t border-border pt-4 text-sm text-muted-foreground">
            <li className="inline-flex items-center gap-2"><span aria-hidden className="h-4 w-0.5 bg-foreground/70" />预警线</li>
            <li className="inline-flex items-center gap-2"><span aria-hidden className="h-5 w-1 bg-foreground" />配额上限</li>
            {!past && <li className="inline-flex items-center gap-2"><span aria-hidden className="h-3 w-5 rounded-sm bg-primary opacity-35" />期末预计</li>}
          </ul>
        </div>

        <div className="border-border bg-card px-5 py-6 text-card-foreground @max-4xl:border-t @3xl:px-8 @4xl:col-span-5 @4xl:border-l">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg" style={HEADING}>换个方案会怎样</h3>
            <fieldset className="flex overflow-hidden rounded-md border border-input bg-background">
              <legend className="sr-only">付费方式</legend>
              {([['monthly', '月付'], ['yearly', '年付']] as const).map(([value, label]) => (
                <label key={value} className={segment}>
                  <input type="radio" name={`${id}-pay`} checked={s.pay === value} onChange={() => dispatch({ type: 'pay', value })} className="sr-only" />
                  {label}
                </label>
              ))}
            </fieldset>
          </div>

          <fieldset className="mt-4 divide-y divide-border border-y border-border">
            <legend className="sr-only">试算方案</legend>
            {PLANS.map(p => {
              const b = billFor(p, cycle, s.pay)
              return (
                <label key={p.id} data-plan={p.id} className={`relative flex cursor-pointer items-start gap-3 px-2 py-3 has-checked:bg-secondary has-checked:text-secondary-foreground ${FOCUS_WITHIN}`}>
                  <input type="radio" name={`${id}-plan`} checked={s.trial === p.id} onChange={() => dispatch({ type: 'trial', value: p.id })} className="mt-1 size-4 shrink-0 cursor-pointer accent-primary outline-none" />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline gap-x-2"><span className="font-strong">{p.name}</span>{p.id === s.plan && <span className="text-sm">当前方案</span>}{p.id === best.id && <span className="text-sm text-success">这期最省</span>}</span>
                    <span className="block text-sm text-muted-foreground">{b.blocked.length ? `只有 ${p.quota.seats} 个席位，装不下现有成员` : b.overage ? `含超额费 ${yuan(b.overage)}` : '没有超额费'}</span>
                  </span>
                  <span className="font-numeric font-strong tabular-nums">{b.blocked.length ? '不可用' : yuan(b.total)}</span>
                </label>
              )
            })}
          </fieldset>

          <div aria-live="polite" data-trial={trial.id} className="mt-5">
            <h4 ref={resultRef} tabIndex={-1} className="text-base font-strong outline-none">
              {trialBill.blocked.length > 0
                ? `${trial.name}放不下 ${cycle.usage.seats.used} 名成员`
                : trial.id === plan.id ? `${past ? '这期账单' : '预计本期账单'} ${yuan(bill.total)}`
                  : saving > 0 ? `换到${trial.name}，这期少付 ${yuan(saving)}` : saving < 0 ? `换到${trial.name}，这期多付 ${yuan(-saving)}` : `换到${trial.name}，费用不变`}
            </h4>
            {trialBill.blocked.length === 0 && (
              <dl className="mt-2 flex flex-col gap-1 text-sm">
                <div className="flex justify-between gap-4"><dt className="text-muted-foreground">方案月费{s.pay === 'yearly' && '（年付折算）'}</dt><dd className="font-numeric tabular-nums">{yuan(trialBill.base)}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-muted-foreground">{past ? '超额费' : '预计超额费'}</dt><dd className="font-numeric tabular-nums">{yuan(trialBill.overage)}</dd></div>
              </dl>
            )}
          </div>
          {trial.id !== plan.id && allowed && (
            <button type="button" onClick={() => { dispatch({ type: 'switch' }); resultRef.current?.focus() }} className={`mt-4 inline-flex h-control-md cursor-pointer items-center rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
              换到{trial.name}
            </button>
          )}
          <div className="mt-3 flex min-h-5 flex-wrap items-center gap-3 text-sm">
            <p role="status" className="text-success">{s.notice}</p>
            {s.previousPlan && <button type="button" onClick={() => { dispatch({ type: 'undo' }); resultRef.current?.focus() }} className={`cursor-pointer rounded-sm font-strong text-primary underline underline-offset-4 max-md:min-h-touch ${FOCUS}`}>撤销</button>}
          </div>
          <p className="mt-4 text-sm text-muted-foreground">超额按整份计费：API 每 {num(10000)} 次 ¥20，存储每 10 GB ¥5。</p>
        </div>
      </div>
    </section>
  )
}
