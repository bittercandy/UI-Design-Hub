import { useEffect, useId, useReducer, useRef, type FormEvent } from 'react'
import { CircleAlert, CircleCheck, Plus, Trash2 } from 'lucide-react'

export type DocKind = 'invoice' | 'quote'
export type Line = { id: number; name: string; quantity: string; price: string; taxRate: number }
export type Field = 'client' | 'number' | 'date'

export const TAX_RATES = [0, 1, 3, 6, 9, 13]
export const SELLER = { name: '半格设计工作室', contact: 'hello@example.com' }

export type InvoiceState = {
  kind: DocKind
  client: string
  number: string
  date: string
  /** 发票为付款期限，报价单为有效期 */
  termDays: number
  /** 整单折扣百分比，0–100 */
  discount: string
  lines: Line[]
  nextId: number
  errors: Record<string, string>
  issued: boolean
  focus: { target: string } | null
}
export type InvoiceAction =
  | { type: 'kind'; value: DocKind }
  | { type: 'field'; name: Field; value: string }
  | { type: 'term'; value: number }
  | { type: 'discount'; value: string }
  | { type: 'line'; id: number; patch: Partial<Omit<Line, 'id'>> }
  | { type: 'add-line' }
  | { type: 'remove-line'; id: number }
  | { type: 'issue' }
  | { type: 'edit' }

export const initialInvoiceState: InvoiceState = {
  kind: 'invoice',
  client: '青禾茶业有限公司',
  number: '2026-0719',
  date: '2026-07-20',
  termDays: 15,
  discount: '5',
  lines: [
    { id: 1, name: '包装视觉设计', quantity: '1', price: '18000', taxRate: 6 },
    { id: 2, name: '产品摄影，每组 8 张', quantity: '3', price: '2600', taxRate: 6 },
    { id: 3, name: '样盒打样', quantity: '20', price: '45.5', taxRate: 13 }
  ],
  nextId: 4,
  errors: {},
  issued: false,
  focus: null
}

/** 只接受普通小数写法；空值、负数、超过两位小数或超过 9,999,999.99 的数返回 null。 */
export function parseDecimal(input: string): number | null {
  const text = input.trim()
  return /^\d{1,7}(\.\d{1,2})?$/.test(text) ? Number(text) : null
}

/** 金额一律以“分”为单位的整数计算，避免浮点误差。 */
export function lineAmount(l: Line) {
  const quantity = parseDecimal(l.quantity)
  const price = parseDecimal(l.price)
  if (quantity === null || price === null) return 0
  // 数量与单价都放大 100 倍后相乘，再四舍五入到分；用 BigInt 避免大数相乘丢失精度
  return Number((BigInt(Math.round(quantity * 100)) * BigInt(Math.round(price * 100)) + 50n) / 100n)
}

export type Totals = { subtotal: number; discount: number; taxes: { rate: number; base: number; tax: number }[]; tax: number; total: number }

/** 折扣先按税率分摊，再逐档计税，各档之和与总额严格相等。 */
export function calculate(s: Pick<InvoiceState, 'lines' | 'discount'>): Totals {
  const percent = Math.min(100, parseDecimal(s.discount || '0') ?? 0)
  const subtotal = s.lines.reduce((sum, l) => sum + lineAmount(l), 0)
  const rates = [...new Set(s.lines.map(l => l.taxRate))].toSorted((a, b) => a - b)
  const taxes = rates.map(rate => {
    const gross = s.lines.filter(l => l.taxRate === rate).reduce((sum, l) => sum + lineAmount(l), 0)
    const base = gross - Math.round((gross * percent) / 100)
    return { rate, base, tax: Math.round((base * rate) / 100) }
  }).filter(t => t.base > 0)
  const net = taxes.reduce((sum, t) => sum + t.base, 0)
  const tax = taxes.reduce((sum, t) => sum + t.tax, 0)
  return { subtotal, discount: subtotal - net, taxes, tax, total: net + tax }
}

export const formatMoney = (cents: number) => `¥${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const DIGITS = '零壹贰叁肆伍陆柒捌玖'
/** 人民币大写金额，参数为分。 */
export function toChineseAmount(cents: number): string {
  if (cents === 0) return '零元整'
  const yuan = Math.floor(cents / 100)
  const jiao = Math.floor(cents / 10) % 10
  const fen = cents % 10
  const units = ['', '拾', '佰', '仟']
  const groups = ['', '万', '亿', '万亿']
  let text = ''
  let gap = false
  const padded = String(yuan)
  for (let i = 0; i < padded.length; i++) {
    const place = padded.length - 1 - i
    const digit = Number(padded[i])
    if (digit === 0) gap = true
    else {
      if (gap && text) text += '零'
      gap = false
      text += DIGITS[digit] + units[place % 4]
    }
    // 每四位收尾时补“万 / 亿”，整段为零则不补
    if (place % 4 === 0 && place > 0 && Number(padded.slice(Math.max(0, i - 3), i + 1)) > 0) text += groups[place / 4]
  }
  if (yuan > 0) text += '元'
  if (jiao === 0 && fen === 0) return `${text}整`
  if (jiao > 0) text += `${DIGITS[jiao]}角`
  else if (yuan > 0) text += '零'
  return fen > 0 ? `${text}${DIGITS[fen]}分` : `${text}整`
}

export function dueDate(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return ''
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}
export function formatDate(date: string) {
  const [y, m, d] = date.split('-').map(Number)
  return y && m && d ? `${y}年${m}月${d}日` : '未填写'
}

export function validateInvoice(s: InvoiceState): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!s.client.trim()) errors.client = '填写客户名称'
  if (!s.number.trim()) errors.number = '填写单据编号'
  if (!dueDate(s.date, 0)) errors.date = '选择开具日期'
  const discount = s.discount.trim() === '' ? 0 : parseDecimal(s.discount)
  if (discount === null || discount > 100) errors.discount = '折扣应在 0 到 100 之间'
  for (const l of s.lines) {
    if (!l.name.trim()) errors[`name-${l.id}`] = '填写项目名称'
    if (!parseDecimal(l.quantity)) errors[`quantity-${l.id}`] = '填写 0.01 到 9,999,999.99 的数量'
    if (parseDecimal(l.price) === null) errors[`price-${l.id}`] = '填写 0 到 9,999,999.99 的单价'
  }
  return errors
}

const without = (errors: Record<string, string>, ...keys: string[]) => Object.fromEntries(Object.entries(errors).filter(([k]) => !keys.includes(k)))

export function invoiceReducer(s: InvoiceState, a: InvoiceAction): InvoiceState {
  // 开具后内容锁定，只能先回到编辑状态
  if (s.issued && a.type !== 'edit') return s
  switch (a.type) {
    case 'kind':
      return { ...s, kind: a.value }
    case 'field':
      return { ...s, [a.name]: a.value, errors: without(s.errors, a.name) }
    case 'term':
      return { ...s, termDays: a.value }
    case 'discount':
      return { ...s, discount: a.value, errors: without(s.errors, 'discount') }
    case 'line':
      return { ...s, lines: s.lines.map(l => (l.id === a.id ? { ...l, ...a.patch } : l)), errors: without(s.errors, ...Object.keys(a.patch).map(k => `${k}-${a.id}`)) }
    case 'add-line':
      return {
        ...s,
        // 沿用上一行的税率，连续录入时少选一次
        lines: [...s.lines, { id: s.nextId, name: '', quantity: '1', price: '', taxRate: s.lines[s.lines.length - 1].taxRate }],
        nextId: s.nextId + 1,
        focus: { target: `name-${s.nextId}` }
      }
    case 'remove-line': {
      const index = s.lines.findIndex(l => l.id === a.id)
      if (index < 0 || s.lines.length === 1) return s
      const lines = s.lines.filter(l => l.id !== a.id)
      return { ...s, lines, errors: without(s.errors, `name-${a.id}`, `quantity-${a.id}`, `price-${a.id}`), focus: { target: `name-${lines[Math.min(index, lines.length - 1)].id}` } }
    }
    case 'issue': {
      const errors = validateInvoice(s)
      const first = Object.keys(errors)[0]
      return first ? { ...s, errors, focus: { target: first } } : { ...s, errors: {}, issued: true, focus: { target: 'issued' } }
    }
    case 'edit':
      return { ...s, issued: false, focus: { target: 'client' } }
  }
}

const KINDS: Record<DocKind, { label: string; term: string; action: string; to: string }> = {
  invoice: { label: '发票', term: '付款期限', action: '开具发票', to: '购买方' },
  quote: { label: '报价单', term: '有效期', action: '生成报价单', to: '客户' }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FOCUS_WITHIN = 'has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const FIELD = `h-control-md w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm text-foreground aria-invalid:border-destructive disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground max-md:min-h-touch ${FOCUS}`
const LABEL = 'mb-1 block text-sm'

export function InvoiceEditorPreview({ defaultState = initialInvoiceState }: { defaultState?: InvoiceState }) {
  const id = useId()
  const [s, dispatch] = useReducer(invoiceReducer, defaultState)
  const rootRef = useRef<HTMLElement>(null)
  const kind = KINDS[s.kind]
  const totals = calculate(s)
  const due = dueDate(s.date, s.termDays)
  const errorCount = Object.keys(s.errors).length

  useEffect(() => {
    if (s.focus) rootRef.current?.querySelector<HTMLElement>(`[data-field="${s.focus.target}"]`)?.focus()
  }, [s.focus])

  const invalid = (key: string) => ({
    'data-field': key,
    'aria-invalid': !!s.errors[key],
    'aria-describedby': s.errors[key] ? `${id}-${key}-error` : undefined
  })
  const errorText = (key: string) => s.errors[key] && <p id={`${id}-${key}-error`} className="mt-1 text-sm text-destructive">{s.errors[key]}</p>
  const submit = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'issue' })
  }

  return (
    <section ref={rootRef} aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="grid grid-cols-1 @5xl:grid-cols-12">
        <form noValidate onSubmit={submit} className="min-w-0 px-5 py-8 @3xl:px-8 @5xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>编辑{kind.label}</h2>
            <fieldset disabled={s.issued} className="flex overflow-hidden rounded-md border border-input">
              <legend className="sr-only">单据类型</legend>
              {(Object.keys(KINDS) as DocKind[]).map(k => (
                <label key={k} className={`inline-flex h-control-md cursor-pointer items-center px-4 text-sm has-checked:bg-primary has-checked:font-strong has-checked:text-primary-foreground max-md:min-h-touch ${FOCUS_WITHIN}`}>
                  <input type="radio" name={`${id}-kind`} checked={s.kind === k} onChange={() => dispatch({ type: 'kind', value: k })} className="sr-only" />
                  {KINDS[k].label}
                </label>
              ))}
            </fieldset>
          </div>

          <fieldset disabled={s.issued} className="mt-6 min-w-0">
            <legend className="sr-only">基本信息</legend>
            <div className="grid grid-cols-1 gap-4 @xl:grid-cols-2">
              <div className="@xl:col-span-2">
                <label htmlFor={`${id}-client`} className={LABEL}>{kind.to}</label>
                <input id={`${id}-client`} type="text" value={s.client} onChange={e => dispatch({ type: 'field', name: 'client', value: e.target.value })} {...invalid('client')} className={FIELD} />
                {errorText('client')}
              </div>
              <div>
                <label htmlFor={`${id}-number`} className={LABEL}>编号</label>
                <input id={`${id}-number`} type="text" value={s.number} onChange={e => dispatch({ type: 'field', name: 'number', value: e.target.value })} {...invalid('number')} className={FIELD} />
                {errorText('number')}
              </div>
              <div>
                <label htmlFor={`${id}-date`} className={LABEL}>开具日期</label>
                <input id={`${id}-date`} type="date" value={s.date} onChange={e => dispatch({ type: 'field', name: 'date', value: e.target.value })} {...invalid('date')} className={FIELD} />
                {errorText('date')}
              </div>
              <div>
                <label htmlFor={`${id}-term`} className={LABEL}>{kind.term}</label>
                <select id={`${id}-term`} value={s.termDays} onChange={e => dispatch({ type: 'term', value: Number(e.target.value) })} className={`${FIELD} cursor-pointer`}>
                  {[7, 15, 30, 60].map(d => <option key={d} value={d}>{d} 天</option>)}
                </select>
              </div>
              <div>
                <label htmlFor={`${id}-discount`} className={LABEL}>整单折扣（%）</label>
                <input id={`${id}-discount`} type="text" inputMode="decimal" value={s.discount} onChange={e => dispatch({ type: 'discount', value: e.target.value })} {...invalid('discount')} className={`${FIELD} font-numeric tabular-nums`} />
                {errorText('discount')}
              </div>
            </div>
          </fieldset>

          <fieldset disabled={s.issued} className="mt-8 min-w-0">
            <legend className="text-lg" style={HEADING}>明细</legend>
            <ol className="mt-2 divide-y divide-border border-y border-border">
              {s.lines.map((l, i) => (
                <li key={l.id} data-line={l.id} className="grid grid-cols-6 gap-3 py-4 @2xl:grid-cols-12">
                  <div className="col-span-6 @2xl:col-span-5">
                    <label htmlFor={`${id}-name-${l.id}`} className={LABEL}><span className="sr-only">第 {i + 1} 行</span>项目</label>
                    <input id={`${id}-name-${l.id}`} type="text" value={l.name} onChange={e => dispatch({ type: 'line', id: l.id, patch: { name: e.target.value } })} {...invalid(`name-${l.id}`)} className={FIELD} />
                    {errorText(`name-${l.id}`)}
                  </div>
                  <div className="col-span-2">
                    <label htmlFor={`${id}-quantity-${l.id}`} className={LABEL}>数量</label>
                    <input id={`${id}-quantity-${l.id}`} type="text" inputMode="decimal" value={l.quantity} onChange={e => dispatch({ type: 'line', id: l.id, patch: { quantity: e.target.value } })} {...invalid(`quantity-${l.id}`)} className={`${FIELD} text-right font-numeric tabular-nums`} />
                    {errorText(`quantity-${l.id}`)}
                  </div>
                  <div className="col-span-2 @2xl:col-span-3">
                    <label htmlFor={`${id}-price-${l.id}`} className={LABEL}>单价（元）</label>
                    <input id={`${id}-price-${l.id}`} type="text" inputMode="decimal" value={l.price} onChange={e => dispatch({ type: 'line', id: l.id, patch: { price: e.target.value } })} {...invalid(`price-${l.id}`)} className={`${FIELD} text-right font-numeric tabular-nums`} />
                    {errorText(`price-${l.id}`)}
                  </div>
                  <div className="col-span-2">
                    <label htmlFor={`${id}-tax-${l.id}`} className={LABEL}>税率</label>
                    <select id={`${id}-tax-${l.id}`} value={l.taxRate} onChange={e => dispatch({ type: 'line', id: l.id, patch: { taxRate: Number(e.target.value) } })} className={`${FIELD} cursor-pointer`}>
                      {TAX_RATES.map(r => <option key={r} value={r}>{r}%</option>)}
                    </select>
                  </div>
                  <div className="col-span-6 flex items-center justify-between gap-3 text-sm @2xl:col-span-12">
                    <p className="text-muted-foreground">小计 <span className="font-numeric text-foreground tabular-nums">{formatMoney(lineAmount(l))}</span></p>
                    <button
                      type="button"
                      aria-disabled={s.lines.length === 1}
                      aria-describedby={s.lines.length === 1 ? `${id}-last-line` : undefined}
                      onClick={() => dispatch({ type: 'remove-line', id: l.id })}
                      className={`inline-flex h-control-sm cursor-pointer items-center gap-1.5 rounded-md px-2 text-sm transition-colors not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-accent-foreground aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground disabled:cursor-not-allowed disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                    >
                      <Trash2 aria-hidden className="size-4" />删除<span className="sr-only">第 {i + 1} 行{l.name}</span>
                    </button>
                  </div>
                </li>
              ))}
            </ol>
            {s.lines.length === 1 && <p id={`${id}-last-line`} className="mt-2 text-sm text-muted-foreground">至少保留一行明细。</p>}
            <button type="button" onClick={() => dispatch({ type: 'add-line' })} className={`mt-3 inline-flex h-control-md cursor-pointer items-center gap-2 rounded-md border border-dashed border-input px-4 text-sm font-strong transition-colors hover:bg-accent hover:text-accent-foreground disabled:cursor-not-allowed disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
              <Plus aria-hidden className="size-4" />添加一行
            </button>
          </fieldset>

          {errorCount > 0 && <p role="alert" className="mt-6 flex items-center gap-2 text-sm text-destructive"><CircleAlert aria-hidden className="size-4 shrink-0" />还有 {errorCount} 处需要修改，改好后再{kind.action}</p>}
          <div className="mt-6 flex flex-wrap items-center gap-4">
            {s.issued ? (
              <>
                <p data-field="issued" role="status" tabIndex={-1} className="flex items-center gap-2 text-sm font-strong text-success outline-none"><CircleCheck aria-hidden className="size-5" />{kind.label} {s.number} 已生成</p>
                <button type="button" onClick={() => dispatch({ type: 'edit' })} className={`h-control-md cursor-pointer rounded-md border border-input bg-background px-4 text-sm font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>继续编辑</button>
              </>
            ) : (
              <button type="submit" className={`h-control-lg cursor-pointer rounded-md bg-primary px-6 text-base font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>{kind.action}</button>
            )}
          </div>
        </form>

        <div className="min-w-0 bg-surface-sunken px-5 py-8 @3xl:px-8 @5xl:col-span-5">
          <article aria-label={`${kind.label}预览`} data-preview={s.kind} data-issued={s.issued} className="@container border border-border bg-card p-5 text-card-foreground shadow-md @3xl:p-8">
            <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-foreground pb-5">
              <div>
                <h3 className="text-3xl" style={HEADING}>{kind.label}</h3>
                <p className="mt-1 font-numeric text-sm break-all tabular-nums">{s.number || '未编号'}</p>
              </div>
              <p className="text-right text-sm">
                <span className="block font-strong">{SELLER.name}</span>
                <span className="text-muted-foreground">{SELLER.contact}</span>
              </p>
            </header>

            <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
              <div className="col-span-2">
                <dt className="text-muted-foreground">{kind.to}</dt>
                <dd className="text-base font-strong break-words">{s.client || '未填写'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">开具日期</dt>
                <dd>{formatDate(s.date)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{s.kind === 'invoice' ? '付款截止' : '有效至'}</dt>
                <dd data-due={due}>{formatDate(due)}</dd>
              </div>
            </dl>

            <table className="mt-6 w-full text-sm">
              <caption className="sr-only">{kind.label}明细</caption>
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th scope="col" className="py-2 text-left font-body">项目</th>
                  <th scope="col" className="py-2 pl-3 text-right font-body whitespace-nowrap">数量</th>
                  <th scope="col" className="py-2 pl-3 text-right font-body whitespace-nowrap">金额</th>
                </tr>
              </thead>
              <tbody>
                {s.lines.map(l => (
                  <tr key={l.id} data-preview-line={l.id} className="border-b border-border align-top">
                    <td className="py-2.5 break-words">
                      {l.name || '未命名项目'}
                      <span className="block text-muted-foreground">单价 {formatMoney(Math.round((parseDecimal(l.price) ?? 0) * 100))}，税率 {l.taxRate}%</span>
                    </td>
                    <td className="py-2.5 pl-3 text-right font-numeric tabular-nums">{parseDecimal(l.quantity) ?? 0}</td>
                    <td className="py-2.5 pl-3 text-right font-numeric tabular-nums">{formatMoney(lineAmount(l))}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <dl className="mt-4 flex flex-col gap-1.5 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">明细合计</dt><dd className="font-numeric tabular-nums">{formatMoney(totals.subtotal)}</dd></div>
              {totals.discount > 0 && <div className="flex justify-between gap-4"><dt className="text-muted-foreground">折扣 {s.discount}%</dt><dd className="font-numeric tabular-nums">−{formatMoney(totals.discount)}</dd></div>}
              {totals.taxes.filter(t => t.rate > 0).map(t => (
                <div key={t.rate} data-tax={t.rate} className="flex justify-between gap-4"><dt className="text-muted-foreground">税额，{t.rate}% × {formatMoney(t.base)}</dt><dd className="font-numeric tabular-nums">{formatMoney(t.tax)}</dd></div>
              ))}
            </dl>
            <div className="mt-4 border-t-2 border-foreground pt-4">
              <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="text-base font-strong">{s.kind === 'invoice' ? '应付总额' : '报价总额'}</span>
                <output data-total={totals.total} className="max-w-full font-numeric text-2xl font-strong break-all tabular-nums @sm:text-3xl">{formatMoney(totals.total)}</output>
              </p>
              <p className="mt-1 text-right text-sm">人民币（大写）{toChineseAmount(totals.total)}</p>
            </div>
          </article>
          <p className="mt-3 text-sm text-muted-foreground">示例单据，不能作为报销或抵税凭证。</p>
        </div>
      </div>
    </section>
  )
}
