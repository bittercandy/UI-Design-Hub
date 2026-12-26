import { useId, useState } from 'react'
import { Check } from 'lucide-react'

export type BillingPeriod = 'month' | 'year'
type Tier = { id: string; name: string; audience: string; monthly: number; action: string; featured?: boolean; features: string[] }

// 价格单位：元。按年付收 10 个月的费用。
const MONTHS_BILLED_PER_YEAR = 10
const TIERS: Tier[] = [
  { id: 'solo', name: '个人版', audience: '自己写，自己存', monthly: 0, action: '选择个人版',
    features: ['50 篇文稿', '历史版本保留 30 天', '导出 Word 和 Markdown'] },
  { id: 'team', name: '团队版', audience: '10 人以内的编辑部', monthly: 30, action: '选择团队版', featured: true,
    features: ['文稿数量不限', '历史版本保留 365 天', '批注、审阅和退回', '导出全部格式'] },
  { id: 'org', name: '机构版', audience: '多个编辑部共用', monthly: 90, action: '选择机构版',
    features: ['包含团队版全部功能', '按部门设置查看权限', '单点登录', '操作记录可导出'] }
]

/** 返回指定周期的应付金额与折合月价 */
export function priceFor(monthly: number, period: BillingPeriod) {
  const total = period === 'year' ? monthly * MONTHS_BILLED_PER_YEAR : monthly
  return { total, perMonth: period === 'year' ? total / 12 : monthly, unit: period === 'year' ? '年' : '月' }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function PricingTiers({ defaultPeriod = 'month', defaultSelected = null }: { defaultPeriod?: BillingPeriod; defaultSelected?: string | null }) {
  const id = useId()
  const [period, setPeriod] = useState<BillingPeriod>(defaultPeriod)
  const [selected, setSelected] = useState(defaultSelected)
  const chosen = TIERS.find(t => t.id === selected)
  const chosenPrice = chosen && priceFor(chosen.monthly, period)

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-10 @3xl:px-8 @3xl:py-14">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <h2 id={`${id}-title`} className="text-2xl text-balance @3xl:text-3xl" style={HEADING}>按编辑部的大小选套餐</h2>
          <fieldset className="flex min-w-0 flex-wrap items-center gap-3">
            <legend className="sr-only">计费周期</legend>
            <div className="inline-flex rounded-lg border border-input p-1">
              {([['month', '按月付'], ['year', '按年付']] as const).map(([value, label]) => (
                <label key={value} className="relative inline-flex h-control-sm cursor-pointer items-center rounded-md px-4 text-sm font-strong text-muted-foreground transition-colors not-has-checked:hover:text-foreground has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring motion-reduce:transition-none max-md:min-h-touch">
                  <input type="radio" name={`${id}-period`} value={value} checked={period === value} onChange={() => setPeriod(value)}
                    className="absolute inset-0 cursor-pointer opacity-0" />
                  {label}
                </label>
              ))}
            </div>
            <span className="text-sm text-muted-foreground">按年付省 2 个月</span>
          </fieldset>
        </div>

        <ul className="mt-8 grid items-stretch gap-4 @3xl:grid-cols-3 @3xl:gap-0">
          {TIERS.map(t => {
            const price = priceFor(t.monthly, period)
            const quiet = t.featured ? 'text-primary-foreground' : 'text-muted-foreground'
            return (
              <li key={t.id} style={{ boxShadow: t.featured ? 'var(--surface-shadow-md)' : 'none' }}
                className={`flex flex-col rounded-lg p-6 ${t.featured
                  ? 'bg-primary text-primary-foreground @3xl:-my-3 @3xl:py-9'
                  : 'border border-border bg-card text-card-foreground @3xl:first:rounded-r-none @3xl:first:border-r-0 @3xl:last:rounded-l-none @3xl:last:border-l-0'}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-xl" style={HEADING}>{t.name}</h3>
                  {t.featured && <span className="rounded-sm bg-primary-foreground px-2 py-0.5 text-sm font-strong text-primary">推荐</span>}
                </div>
                <p className={`text-sm ${quiet}`}>{t.audience}</p>
                <p className="mt-5 font-numeric text-4xl tabular-nums" data-price={t.id}>
                  {price.total === 0 ? '免费' : <>¥{price.total}<span className="font-sans text-base"> / {price.unit}</span></>}
                </p>
                <p className={`min-h-6 text-sm ${quiet}`}>
                  {t.monthly > 0 && (period === 'year' ? `折合每月 ¥${price.perMonth}` : `按年付 ¥${priceFor(t.monthly, 'year').total}`)}
                </p>
                <ul className="mt-5 mb-7 flex flex-col gap-2 text-sm">
                  {t.features.map(f => <li key={f} className="flex items-start gap-2"><Check aria-hidden className="mt-0.5 size-icon shrink-0" />{f}</li>)}
                </ul>
                <button type="button" aria-pressed={selected === t.id} onClick={() => setSelected(t.id)}
                  className={`mt-auto inline-flex h-control-lg cursor-pointer items-center justify-center gap-2 rounded-md px-4 text-base font-strong max-md:min-h-touch ${FOCUS} ${t.featured
                    ? 'bg-primary-foreground text-primary hover:underline focus-visible:outline-primary-foreground'
                    : 'border border-input hover:bg-accent hover:text-accent-foreground focus-visible:outline-ring'}`}>
                  {selected === t.id ? <><Check aria-hidden className="size-icon" />已选{t.name}</> : t.action}
                </button>
              </li>
            )
          })}
        </ul>

        <p className="mt-8 min-h-6 text-center" role="status">
          {chosen && chosenPrice && (chosenPrice.total === 0
            ? `已选${chosen.name}，不收费。`
            : `已选${chosen.name}，每${chosenPrice.unit}付 ¥${chosenPrice.total}。`)}
        </p>
      </div>
    </section>
  )
}
