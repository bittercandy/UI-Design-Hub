import { useId, useReducer } from 'react'
import { Check, Minus, Sparkles } from 'lucide-react'

export type BillingCycle = 'monthly' | 'yearly'
export type PlanId = 'starter' | 'growth' | 'enterprise'

export type PlanInfo = {
  id: PlanId
  name: string
  tagline: string
  recommended: boolean
  monthlyYuan: number
  yearlyYuanPerMonth: number
  cta: string
}

export const PLANS: PlanInfo[] = [
  {
    id: 'starter',
    name: '标准版',
    tagline: '适合 10 人以内的产品与设计初创团队。',
    recommended: false,
    monthlyYuan: 199,
    yearlyYuanPerMonth: 159,
    cta: '选用标准版'
  },
  {
    id: 'growth',
    name: '成长版',
    tagline: '面向多产品线协同与自动化视觉门禁的研发团队。',
    recommended: true,
    monthlyYuan: 599,
    yearlyYuanPerMonth: 479,
    cta: '选用成长版'
  },
  {
    id: 'enterprise',
    name: '企业版',
    tagline: '满足私有部署、SSO 单点登录与专属 SLA 保障。',
    recommended: false,
    monthlyYuan: 1699,
    yearlyYuanPerMonth: 1359,
    cta: '联系顾问开通'
  }
]

export type MatrixCell = boolean | string
export type FeatureGroup = {
  group: string
  rows: { id: string; label: string; values: Record<PlanId, MatrixCell> }[]
}

export const FEATURE_GROUPS: FeatureGroup[] = [
  {
    group: '核心协作',
    rows: [
      { id: 'projects', label: '设计系统空间数', values: { starter: '3 个', growth: '不限', enterprise: '不限' } },
      { id: 'presets', label: '20 套官方主题预设同步', values: { starter: true, growth: true, enterprise: true } },
      { id: 'branches', label: '多分支并行预览环境', values: { starter: false, growth: true, enterprise: true } }
    ]
  },
  {
    group: '安全与合规',
    rows: [
      { id: 'rbac', label: '细粒度角色权限控制', values: { starter: false, growth: true, enterprise: true } },
      { id: 'audit', label: '操作审计日志留存', values: { starter: '30 天', growth: '180 天', enterprise: '3 年' } },
      { id: 'sso', label: 'SAML / OIDC 企业单点登录', values: { starter: false, growth: false, enterprise: true } }
    ]
  },
  {
    group: '部署与支持',
    rows: [
      { id: 'ci', label: 'CLI 自动化视觉门禁', values: { starter: true, growth: true, enterprise: true } },
      { id: 'private', label: '私有化镜像与专属节点', values: { starter: false, growth: false, enterprise: true } },
      { id: 'sla', label: '响应时间保障', values: { starter: '工作日工单', growth: '4 小时优先', enterprise: '15 分钟专属群' } }
    ]
  }
]

export type PricingState = {
  cycle: BillingCycle
  selectedPlan: PlanId
  differencesOnly: boolean
}

export type PricingAction =
  | { type: 'cycle'; value: BillingCycle }
  | { type: 'select'; value: PlanId }
  | { type: 'toggle-diff' }

export const initialPricingState: PricingState = {
  cycle: 'yearly',
  selectedPlan: 'growth',
  differencesOnly: false
}

export function pricingReducer(s: PricingState, a: PricingAction): PricingState {
  switch (a.type) {
    case 'cycle':
      return s.cycle === a.value ? s : { ...s, cycle: a.value }
    case 'select':
      return s.selectedPlan === a.value ? s : { ...s, selectedPlan: a.value }
    case 'toggle-diff':
      return { ...s, differencesOnly: !s.differencesOnly }
  }
}

export function unitPrice(plan: PlanInfo, cycle: BillingCycle) {
  return cycle === 'yearly' ? plan.yearlyYuanPerMonth : plan.monthlyYuan
}

export function annualSavings(plan: PlanInfo) {
  return (plan.monthlyYuan - plan.yearlyYuanPerMonth) * 12
}

export function filterFeatureGroups(differencesOnly: boolean): FeatureGroup[] {
  if (!differencesOnly) return FEATURE_GROUPS
  return FEATURE_GROUPS.map(g => ({
    ...g,
    rows: g.rows.filter(r => {
      const vals = Object.values(r.values)
      return !vals.every(v => v === vals[0])
    })
  })).filter(g => g.rows.length > 0)
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function PricingComparisonMatrix({ defaultState = initialPricingState }: { defaultState?: PricingState }) {
  const id = useId()
  const [s, dispatch] = useReducer(pricingReducer, defaultState)
  const groups = filterFeatureGroups(s.differencesOnly)
  const currentPlan = PLANS.find(p => p.id === s.selectedPlan)!

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8 @3xl:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id={`${id}-title`} className="text-2xl @3xl:text-3xl" style={HEADING}>方案与功能对比</h2>
            <p className="mt-1.5 text-muted-foreground">按团队规模透明计费，所有方案均含核心组件与主题同步能力。</p>
          </div>

          <fieldset>
            <legend className="sr-only">计费周期</legend>
            <div className="inline-flex rounded-lg border-(length:--surface-border-width) border-border bg-surface-sunken p-1">
              {([
                ['monthly', '按月付费'],
                ['yearly', '按年付费（省 20%）']
              ] as const).map(([value, label]) => {
                const checked = s.cycle === value
                return (
                  <label
                    key={value}
                    className={`flex h-control-md cursor-pointer items-center rounded-md px-3.5 text-sm font-strong transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring motion-reduce:transition-none max-md:min-h-touch ${
                      checked
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`${id}-cycle`}
                      value={value}
                      checked={checked}
                      onChange={() => dispatch({ type: 'cycle', value })}
                      className="sr-only"
                    />
                    {label}
                  </label>
                )
              })}
            </div>
          </fieldset>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 @3xl:grid-cols-3">
          {PLANS.map(plan => {
            const price = unitPrice(plan, s.cycle)
            const selected = s.selectedPlan === plan.id
            return (
              <article
                key={plan.id}
                data-plan={plan.id}
                className={`flex flex-col justify-between rounded-xl border-(length:--surface-border-width) p-5 ${
                  plan.recommended
                    ? 'border-primary bg-card text-card-foreground'
                    : 'border-border bg-card text-card-foreground'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xl" style={HEADING}>{plan.name}</h3>
                    {plan.recommended && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-brand px-2.5 py-0.5 text-xs font-strong text-brand-foreground">
                        <Sparkles aria-hidden className="size-3.5 shrink-0" />
                        推荐方案
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">{plan.tagline}</p>

                  <div className="mt-5 flex items-baseline gap-1">
                    <span className="font-numeric text-3xl font-strong tabular-nums" data-price={plan.id}>¥{price}</span>
                    <span className="text-sm text-muted-foreground">/ 月</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {s.cycle === 'yearly'
                      ? `按年结算 ¥${price * 12}，每年节省 ¥${annualSavings(plan)}`
                      : `按月灵活扣费，改按年付可省 ¥${annualSavings(plan)}`}
                  </p>
                </div>

                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => dispatch({ type: 'select', value: plan.id })}
                  className={`mt-6 inline-flex h-control-lg w-full cursor-pointer items-center justify-center rounded-md px-4 text-sm font-strong transition-colors motion-reduce:transition-none max-md:min-h-touch ${FOCUS} ${
                    selected
                      ? 'bg-primary text-primary-foreground hover:bg-primary/88'
                      : 'border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground'
                  }`}
                >
                  {selected ? `当前已选：${plan.name}` : plan.cta}
                </button>
              </article>
            )
          })}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="text-sm text-muted-foreground">
            当前已选「{currentPlan.name}」，{s.cycle === 'yearly' ? '按年计费' : '按月计费'}，每月 ¥{unitPrice(currentPlan, s.cycle)}。
          </p>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-strong">
            <input
              type="checkbox"
              checked={s.differencesOnly}
              onChange={() => dispatch({ type: 'toggle-diff' })}
              className={`size-4 cursor-pointer accent-primary ${FOCUS}`}
            />
            仅看各方案差异项
          </label>
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border-(length:--surface-border-width) border-border bg-card">
          <table className="w-full min-w-xl border-collapse text-left text-sm">
            <caption className="sr-only">三档方案分组功能对照表</caption>
            <thead>
              <tr className="border-b border-border bg-surface-sunken">
                <th scope="col" className="px-4 py-3 font-strong text-foreground">功能项</th>
                {PLANS.map(plan => (
                  <th
                    key={plan.id}
                    scope="col"
                    className={`px-4 py-3 text-center font-strong ${
                      plan.recommended ? 'text-primary' : 'text-foreground'
                    }`}
                  >
                    {plan.name}{plan.recommended ? '（推荐）' : ''}
                  </th>
                ))}
              </tr>
            </thead>
            {groups.map(group => (
              <tbody key={group.group} className="divide-y divide-border">
                <tr className="bg-muted/40">
                  <th colSpan={4} scope="colgroup" className="px-4 py-2 text-xs font-strong text-muted-foreground">
                    {group.group}
                  </th>
                </tr>
                {group.rows.map(row => (
                  <tr key={row.id} data-feature-row={row.id}>
                    <th scope="row" className="px-4 py-3 font-normal text-foreground">{row.label}</th>
                    {PLANS.map(plan => {
                      const val = row.values[plan.id]
                      return (
                        <td key={plan.id} className="px-4 py-3 text-center">
                          {typeof val === 'boolean' ? (
                            val ? (
                              <span className="inline-flex items-center justify-center gap-1 font-strong text-success">
                                <Check aria-hidden className="size-4 shrink-0" />
                                <span className="sr-only">包含</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center justify-center text-muted-foreground">
                                <Minus aria-hidden className="size-4 shrink-0" />
                                <span className="sr-only">不包含</span>
                              </span>
                            )
                          ) : (
                            <span className="font-numeric font-strong tabular-nums text-foreground">{val}</span>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </div>
    </section>
  )
}
