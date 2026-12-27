import { useId, useReducer } from 'react'
import { CreditCard, Download, ReceiptText, Search } from 'lucide-react'

export type InvoiceStatus = 'paid' | 'pending' | 'refunded'

export type QuotaItem = {
  id: string
  label: string
  used: number
  limit: number
  unit: string
}

export type PaymentMethod = {
  id: string
  label: string
  detail: string
  expires: string
}

export type InvoiceItem = {
  id: string
  period: string
  issuedAt: string
  amountYuan: number
  status: InvoiceStatus
}

export const QUOTAS: QuotaItem[] = [
  { id: 'seats', label: '协作席位', used: 18, limit: 25, unit: '席' },
  { id: 'api', label: '月度 API 调用', used: 91200, limit: 100000, unit: '次' },
  { id: 'storage', label: '静态资源与快照存储', used: 34, limit: 100, unit: 'GB' }
]

export const PAYMENT_METHODS: PaymentMethod[] = [
  { id: 'pm-card', label: '企业商务信用卡', detail: '尾号 4821 · 招商银行', expires: '2028/09' },
  { id: 'pm-bank', label: '对公银行代扣', detail: '尾号 9034 · 杭州高新支行', expires: '长期有效' }
]

export const INVOICES: InvoiceItem[] = [
  { id: 'INV-2026-1201', period: '2026 年 12 月', issuedAt: '2026-12-01', amountYuan: 5748, status: 'paid' },
  { id: 'INV-2026-1101', period: '2026 年 11 月', issuedAt: '2026-11-01', amountYuan: 5748, status: 'paid' },
  { id: 'INV-2026-1018', period: '2026 年 10 月增购席位', issuedAt: '2026-10-18', amountYuan: 960, status: 'pending' },
  { id: 'INV-2026-0901', period: '2026 年 9 月', issuedAt: '2026-09-01', amountYuan: 4790, status: 'paid' },
  { id: 'INV-2026-0815', period: '2026 年 8 月测试资源包', issuedAt: '2026-08-15', amountYuan: 420, status: 'refunded' }
]

const STATUS_META: Record<InvoiceStatus, { label: string; tone: string }> = {
  paid: { label: '已支付', tone: 'bg-success text-success-foreground' },
  pending: { label: '待结算', tone: 'bg-warning text-warning-foreground' },
  refunded: { label: '已退款', tone: 'bg-muted text-muted-foreground' }
}

export type BillingState = {
  autoRenew: boolean
  defaultPaymentId: string
  statusFilter: 'all' | InvoiceStatus
  query: string
  downloadedIds: string[]
  notice: string
}

export type BillingAction =
  | { type: 'toggle-renew' }
  | { type: 'set-payment'; id: string }
  | { type: 'filter'; value: 'all' | InvoiceStatus }
  | { type: 'query'; value: string }
  | { type: 'download'; id: string }
  | { type: 'reset-filters' }

export const initialBillingState: BillingState = {
  autoRenew: true,
  defaultPaymentId: 'pm-card',
  statusFilter: 'all',
  query: '',
  downloadedIds: [],
  notice: ''
}

export function usagePercent(q: QuotaItem) {
  return Math.min(100, Math.round((q.used / q.limit) * 100))
}

export function filterInvoices(invoices: InvoiceItem[], status: 'all' | InvoiceStatus, query: string) {
  const q = query.trim().toLowerCase()
  return invoices.filter(item => {
    if (status !== 'all' && item.status !== status) return false
    if (!q) return true
    return item.id.toLowerCase().includes(q) || item.period.toLowerCase().includes(q)
  })
}

export function billingReducer(s: BillingState, a: BillingAction): BillingState {
  switch (a.type) {
    case 'toggle-renew': {
      const autoRenew = !s.autoRenew
      return {
        ...s,
        autoRenew,
        notice: autoRenew ? '已开启到期自动续费，将于 2027-01-01 自动扣款' : '已关闭自动续费，当前周期结束后将转为只读模式'
      }
    }
    case 'set-payment': {
      const target = PAYMENT_METHODS.find(p => p.id === a.id)
      if (!target || s.defaultPaymentId === a.id) return s
      return {
        ...s,
        defaultPaymentId: a.id,
        notice: `默认扣款方式已切换为「${target.label}」`
      }
    }
    case 'filter':
      return { ...s, statusFilter: a.value }
    case 'query':
      return { ...s, query: a.value }
    case 'reset-filters':
      return { ...s, statusFilter: 'all', query: '', notice: '已清空发票筛选条件' }
    case 'download': {
      const inv = INVOICES.find(i => i.id === a.id)
      if (!inv) return s
      const downloadedIds = s.downloadedIds.includes(a.id) ? s.downloadedIds : [...s.downloadedIds, a.id]
      return {
        ...s,
        downloadedIds,
        notice: `已准备 ${inv.id} 的 PDF 电子发票凭证（¥${inv.amountYuan.toLocaleString('zh-CN')}）`
      }
    }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function BillingInvoices({ defaultState = initialBillingState }: { defaultState?: BillingState }) {
  const id = useId()
  const [s, dispatch] = useReducer(billingReducer, defaultState)
  const visible = filterInvoices(INVOICES, s.statusFilter, s.query)

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8 @3xl:py-10">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h2 id={`${id}-title`} className="flex items-center gap-2 text-2xl" style={HEADING}>
              <ReceiptText aria-hidden className="size-icon shrink-0 text-primary" />
              订阅账单与发票中心
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">查看当期套餐配额、管理默认付款方式并下载增值税电子发票。</p>
          </div>
          <p className="font-numeric text-sm text-muted-foreground tabular-nums">下次账单日：2027-01-01</p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 @4xl:grid-cols-12">
          <div className="rounded-xl border-(length:--surface-border-width) border-border bg-card p-5 text-card-foreground @4xl:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg" style={HEADING}>成长版 · 按年计费</h3>
                  <span className="rounded-sm bg-secondary px-2 py-0.5 text-xs font-strong text-secondary-foreground">生效中</span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  下期续费金额 <span className="font-numeric font-strong text-foreground tabular-nums">¥5,748.00</span> / 年
                </p>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-strong">
                <input
                  type="checkbox"
                  role="switch"
                  checked={s.autoRenew}
                  onChange={() => dispatch({ type: 'toggle-renew' })}
                  className={`size-4 cursor-pointer accent-primary ${FOCUS}`}
                />
                自动续费（{s.autoRenew ? '已开启' : '已关闭'}）
              </label>
            </div>

            <ul className="mt-4 flex flex-col gap-4" aria-label="当期资源用量">
              {QUOTAS.map(q => {
                const pct = usagePercent(q)
                const high = pct >= 85
                return (
                  <li key={q.id}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                      <span className="font-strong text-foreground">{q.label}</span>
                      <span className="font-numeric tabular-nums text-muted-foreground">
                        {q.used.toLocaleString('zh-CN')} / {q.limit.toLocaleString('zh-CN')} {q.unit}（{pct}%）
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={q.label}
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        className={`h-full rounded-full ${high ? 'bg-warning' : 'bg-primary'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    {high && (
                      <p className="mt-1 text-xs text-muted-foreground">已超过 85% 警戒线，超出后将按阶梯计费。</p>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="flex flex-col justify-between rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-5 @4xl:col-span-5">
            <div>
              <h3 className="flex items-center gap-2 text-lg" style={HEADING}>
                <CreditCard aria-hidden className="size-icon shrink-0 text-primary" />
                默认支付方式
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">开票抬头：磐石数智科技有限公司</p>

              <fieldset className="mt-4">
                <legend className="sr-only">选择默认支付方式</legend>
                <div className="flex flex-col gap-2.5">
                  {PAYMENT_METHODS.map(pm => {
                    const checked = s.defaultPaymentId === pm.id
                    return (
                      <label
                        key={pm.id}
                        className={`flex cursor-pointer items-start justify-between gap-3 rounded-lg border-(length:--surface-border-width) p-3.5 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring motion-reduce:transition-none ${
                          checked
                            ? 'border-primary bg-card text-card-foreground'
                            : 'border-border bg-background text-foreground hover:bg-accent hover:text-accent-foreground'
                        }`}
                      >
                        <span className="flex items-start gap-2.5">
                          <input
                            type="radio"
                            name={`${id}-pm`}
                            value={pm.id}
                            checked={checked}
                            onChange={() => dispatch({ type: 'set-payment', id: pm.id })}
                            className="mt-1 size-4 cursor-pointer accent-primary"
                          />
                          <span>
                            <span className="block font-strong">{pm.label}</span>
                            <span className="block text-xs text-muted-foreground">{pm.detail}</span>
                          </span>
                        </span>
                        <span className="shrink-0 font-numeric text-xs text-muted-foreground tabular-nums">{pm.expires}</span>
                      </label>
                    )
                  })}
                </div>
              </fieldset>
            </div>

            <p role="status" className="mt-4 min-h-5 border-t border-border pt-3 text-sm text-muted-foreground">
              {s.notice || '所有历史发票支持随时下载带电子签章的 PDF 凭证。'}
            </p>
          </div>
        </div>

        <div className="mt-8">
          <div className="flex flex-col gap-3 @3xl:flex-row @3xl:items-center @3xl:justify-between">
            <h3 className="text-lg" style={HEADING}>历史发票记录</h3>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <label htmlFor={`${id}-inv-search`} className="sr-only">搜索发票号或账期</label>
                <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id={`${id}-inv-search`}
                  type="search"
                  value={s.query}
                  onChange={e => dispatch({ type: 'query', value: e.target.value })}
                  placeholder="搜索发票号或账期"
                  className={`h-control-md w-56 rounded-md border border-input bg-background pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground max-md:min-h-touch ${FOCUS}`}
                />
              </div>

              <fieldset>
                <legend className="sr-only">按发票状态筛选</legend>
                <div className="flex flex-wrap gap-1">
                  {([
                    ['all', '全部'],
                    ['paid', '已支付'],
                    ['pending', '待结算'],
                    ['refunded', '已退款']
                  ] as const).map(([val, label]) => (
                    <label
                      key={val}
                      className={`inline-flex h-control-sm cursor-pointer items-center rounded-md border px-3 text-xs font-strong transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring motion-reduce:transition-none max-md:min-h-touch ${
                        s.statusFilter === val
                          ? 'border-primary bg-secondary text-secondary-foreground'
                          : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`${id}-inv-status`}
                        value={val}
                        checked={s.statusFilter === val}
                        onChange={() => dispatch({ type: 'filter', value: val })}
                        className="sr-only"
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          </div>

          {visible.length === 0 ? (
            <div className="mt-4 rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-8 text-center">
              <p className="text-sm text-muted-foreground">当前筛选条件下没有匹配的发票记录。</p>
              <button
                type="button"
                onClick={() => dispatch({ type: 'reset-filters' })}
                className={`mt-3 inline-flex h-control-md cursor-pointer items-center rounded-md border border-input bg-background px-4 text-sm font-strong text-foreground hover:bg-accent hover:text-accent-foreground max-md:min-h-touch ${FOCUS}`}
              >
                查看全部发票
              </button>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-xl border-(length:--surface-border-width) border-border bg-card">
              <table className="w-full min-w-xl border-collapse text-left text-sm">
                <caption className="sr-only">订阅历史发票明细表</caption>
                <thead>
                  <tr className="border-b border-border bg-surface-sunken">
                    <th scope="col" className="px-4 py-3 font-strong">发票号</th>
                    <th scope="col" className="px-4 py-3 font-strong">账期说明</th>
                    <th scope="col" className="px-4 py-3 font-strong">开具日期</th>
                    <th scope="col" className="px-4 py-3 text-right font-strong">金额</th>
                    <th scope="col" className="px-4 py-3 font-strong">状态</th>
                    <th scope="col" className="px-4 py-3 text-right font-strong">凭证</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visible.map(inv => {
                    const meta = STATUS_META[inv.status]
                    const downloaded = s.downloadedIds.includes(inv.id)
                    return (
                      <tr key={inv.id} data-invoice-id={inv.id}>
                        <th scope="row" className="px-4 py-3 font-mono text-xs font-strong text-foreground">{inv.id}</th>
                        <td className="px-4 py-3 text-foreground">{inv.period}</td>
                        <td className="px-4 py-3 font-numeric text-muted-foreground tabular-nums">{inv.issuedAt}</td>
                        <td className="px-4 py-3 text-right font-numeric font-strong tabular-nums">
                          ¥{inv.amountYuan.toLocaleString('zh-CN')}.00
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-sm px-2 py-0.5 text-xs font-strong ${meta.tone}`}>
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => dispatch({ type: 'download', id: inv.id })}
                            className={`inline-flex h-control-sm cursor-pointer items-center gap-1.5 rounded-md border border-input px-3 text-xs font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                          >
                            <Download aria-hidden className="size-3.5 shrink-0" />
                            {downloaded ? '重新下载' : '下载 PDF'}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
