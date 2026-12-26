import { useEffect, useId, useReducer, useRef, type FormEvent } from 'react'
import { CircleAlert, Minus, Plus, Tag } from 'lucide-react'

export const MAX_QTY = 20
// 金额一律用整数“分”计算，只在显示时换算成元
const SHIPPING = 1200
const FREE_SHIPPING_FROM = 20000

const PRODUCTS = [
  { id: 'spring', name: '《城南》春季刊', note: '平装，128 页', price: 4800, cover: '春', tone: 'bg-primary text-primary-foreground' },
  { id: 'summer', name: '《城南》夏季刊', note: '平装，136 页', price: 4800, cover: '夏', tone: 'bg-brand text-brand-foreground' },
  { id: 'tote', name: '城南帆布袋', note: '本白，可机洗', price: 5900, cover: '袋', tone: 'bg-secondary text-secondary-foreground' }
]
export const COUPONS: Record<string, { label: string; min: number; off: (subtotal: number) => number }> = {
  SOUTH10: { label: '全场九折', min: 0, off: subtotal => Math.round(subtotal / 10) },
  SAVE30: { label: '满 200 元减 30 元', min: 20000, off: () => 3000 }
}

export type Line = { id: string; qty: number }
export type CartState = {
  lines: Line[]
  input: string
  coupon: string | null
  error: string
  failures: number
  removed: { line: Line; index: number } | null
  placed: boolean
}
export type CartAction =
  | { type: 'qty'; id: string; delta: 1 | -1 }
  | { type: 'remove'; id: string }
  | { type: 'input'; value: string }
  | { type: 'undo' | 'apply' | 'drop-coupon' | 'place' }

export const initialCart: CartState = {
  lines: [{ id: 'spring', qty: 1 }, { id: 'summer', qty: 2 }, { id: 'tote', qty: 1 }],
  input: '', coupon: null, error: '', failures: 0, removed: null, placed: false
}

const productOf = (id: string) => PRODUCTS.find(p => p.id === id)!
export const yuan = (cents: number) => `¥${(cents / 100).toFixed(2)}`

/** 按当前数量重算；未达门槛的优惠码保留但不抵扣，missing 是还差的金额 */
export function quote(lines: Line[], coupon: string | null) {
  const subtotal = lines.reduce((sum, l) => sum + productOf(l.id).price * l.qty, 0)
  const rule = coupon ? COUPONS[coupon] : null
  const missing = rule ? Math.max(0, rule.min - subtotal) : 0
  const discount = rule && missing === 0 ? Math.min(subtotal, rule.off(subtotal)) : 0
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING
  return { subtotal, discount, missing, shipping, total: subtotal - discount + shipping }
}

export function cartReducer(s: CartState, a: CartAction): CartState {
  switch (a.type) {
    case 'qty': return {
      ...s, placed: false,
      lines: s.lines.map(l => l.id === a.id ? { ...l, qty: Math.min(MAX_QTY, Math.max(1, l.qty + a.delta)) } : l)
    }
    case 'remove': {
      const index = s.lines.findIndex(l => l.id === a.id)
      return index < 0 ? s : { ...s, placed: false, removed: { line: s.lines[index], index }, lines: s.lines.filter(l => l.id !== a.id) }
    }
    case 'undo': return s.removed ? { ...s, removed: null, placed: false, lines: s.lines.toSpliced(s.removed.index, 0, s.removed.line) } : s
    case 'input': return { ...s, input: a.value, error: '' }
    case 'apply': {
      const code = s.input.trim().toUpperCase()
      const error = !code ? '请填写优惠码' : Object.hasOwn(COUPONS, code) ? '' : `没有“${s.input.trim()}”这个优惠码，请检查拼写`
      return error ? { ...s, error, failures: s.failures + 1 } : { ...s, coupon: code, input: '', error: '', placed: false }
    }
    case 'drop-coupon': return { ...s, coupon: null, placed: false }
    case 'place': return s.lines.length > 0 ? { ...s, placed: true } : s
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const LINK = `cursor-pointer rounded-sm text-sm font-strong text-primary underline underline-offset-4 max-md:min-h-touch ${FOCUS}`
const STEP = `inline-flex size-control-md cursor-pointer items-center justify-center rounded-md not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-accent-foreground aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground max-md:min-h-touch max-md:min-w-touch ${FOCUS}`
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function CheckoutSummary({ defaultState = initialCart }: { defaultState?: CartState }) {
  const id = useId()
  const [s, dispatch] = useReducer(cartReducer, defaultState)
  const title = useRef<HTMLHeadingElement>(null)
  const undo = useRef<HTMLButtonElement>(null)
  const code = useRef<HTMLInputElement>(null)
  const lastRemoved = useRef(s.removed)
  const sum = quote(s.lines, s.coupon)
  const empty = s.lines.length === 0

  // 移除商品后把焦点送到“放回”，放回后送回标题，避免焦点随按钮消失
  useEffect(() => {
    if (lastRemoved.current === s.removed) return
    lastRemoved.current = s.removed
    ;(s.removed ? undo : title).current?.focus()
  }, [s.removed])
  useEffect(() => { if (s.failures > 0) code.current?.focus() }, [s.failures])

  const apply = (e: FormEvent) => { e.preventDefault(); dispatch({ type: 'apply' }) }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="grid grid-cols-1 @4xl:grid-cols-5">
        <div className="px-5 py-8 @4xl:col-span-3 @4xl:px-8 @4xl:py-10">
          <h2 ref={title} id={`${id}-title`} tabIndex={-1} className="text-2xl outline-none" style={HEADING}>确认订单</h2>
          {empty
            ? <p className="mt-5 border-y border-border py-8 text-muted-foreground">订单里没有商品了。把刚才移除的放回来，就能继续结算。</p>
            : (
              <ul className="mt-5 divide-y divide-border border-y border-border">
                {s.lines.map(l => {
                  const p = productOf(l.id)
                  return (
                    <li key={l.id} className="flex gap-4 py-5">
                      <span aria-hidden className={`flex h-20 w-14 shrink-0 items-end rounded-sm p-2 text-xl ${p.tone}`} style={HEADING}>{p.cover}</span>
                      <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-6 gap-y-3">
                        <div className="min-w-0">
                          <h3 className="font-strong">{p.name}</h3>
                          <p className="text-sm text-muted-foreground">{p.note}，每件 <span className="font-numeric tabular-nums">{yuan(p.price)}</span></p>
                          <button type="button" onClick={() => dispatch({ type: 'remove', id: l.id })} className={`mt-1 ${LINK}`}>移除<span className="sr-only">{p.name}</span></button>
                        </div>
                        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
                          <div role="group" aria-label={`${p.name}数量`} className="flex items-center rounded-md border border-input">
                            <button type="button" aria-disabled={l.qty <= 1} onClick={() => dispatch({ type: 'qty', id: l.id, delta: -1 })} className={STEP}><Minus aria-hidden className="size-4" /><span className="sr-only">减少一件</span></button>
                            <span className="min-w-8 text-center font-numeric tabular-nums" data-qty={l.id}>{l.qty}</span>
                            <button type="button" aria-disabled={l.qty >= MAX_QTY} onClick={() => dispatch({ type: 'qty', id: l.id, delta: 1 })} className={STEP}><Plus aria-hidden className="size-4" /><span className="sr-only">增加一件</span></button>
                          </div>
                          <span className="font-numeric font-strong @xl:min-w-20 @xl:text-right tabular-nums">{yuan(p.price * l.qty)}</span>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          {s.removed && (
            <p className="mt-3 flex flex-wrap items-center gap-x-3 text-sm">
              <span role="status">已移除{productOf(s.removed.line.id).name}。</span>
              <button ref={undo} type="button" onClick={() => dispatch({ type: 'undo' })} className={LINK}>放回订单</button>
            </p>
          )}
        </div>

        <div role="group" aria-labelledby={`${id}-sum`} className="bg-surface-sunken px-5 py-8 @4xl:col-span-2 @4xl:px-8 @4xl:py-10">
          <h3 id={`${id}-sum`} className="text-xl" style={HEADING}>金额</h3>
          <form noValidate onSubmit={apply} className="mt-5">
            <label htmlFor={`${id}-code`} className="mb-2 block text-sm font-strong">优惠码</label>
            <div className="flex gap-2">
              <input ref={code} id={`${id}-code`} name="coupon" type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false}
                value={s.input} onChange={e => dispatch({ type: 'input', value: e.target.value })}
                aria-invalid={!!s.error} aria-describedby={`${id}-code-note`}
                className={`h-control-lg w-full min-w-0 rounded-md border border-input bg-background px-3 text-base text-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`} />
              <button type="submit" className={`inline-flex h-control-lg shrink-0 cursor-pointer items-center rounded-md border border-input bg-background px-4 text-sm font-strong text-foreground hover:bg-accent hover:text-accent-foreground max-md:min-h-touch ${FOCUS}`}>使用</button>
            </div>
            <p id={`${id}-code-note`} role={s.error ? 'alert' : undefined} className="mt-1.5 flex items-start gap-1.5 text-sm break-words">
              {s.error && <CircleAlert aria-hidden className="mt-0.5 size-icon shrink-0" />}
              <span className="min-w-0">{s.error || '可以试试 SOUTH10 或 SAVE30。'}</span>
            </p>
          </form>
          {s.coupon && (
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-card px-3 py-2 text-sm text-card-foreground">
              <Tag aria-hidden className="size-icon shrink-0" />
              <span className="mr-auto min-w-0"><span className="font-strong">{s.coupon}</span> {COUPONS[s.coupon].label}</span>
              <button type="button" onClick={() => { dispatch({ type: 'drop-coupon' }); code.current?.focus() }} className={LINK}>不用了</button>
              {sum.missing > 0 && <p className="w-full text-muted-foreground">再买 {yuan(sum.missing)} 才能抵扣。</p>}
            </div>
          )}

          <dl className="mt-6 flex flex-col gap-2 border-t border-border pt-5">
            {([
              ['subtotal', '商品', yuan(sum.subtotal)],
              ...(sum.discount > 0 ? [['discount', '优惠', `-${yuan(sum.discount)}`]] : []),
              ['shipping', '运费', sum.shipping > 0 ? yuan(sum.shipping) : '免运费']
            ]).map(([key, label, value]) => (
              <div key={key} className="flex justify-between gap-4"><dt>{label}</dt><dd className="font-numeric tabular-nums" data-sum={key}>{value}</dd></div>
            ))}
            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4"><dt className="font-strong">应付</dt><dd className="font-numeric text-2xl tabular-nums" data-sum="total">{yuan(sum.total)}</dd></div>
          </dl>
          <p className="sr-only" aria-live="polite">应付 {yuan(sum.total)}</p>
          <button type="button" aria-disabled={empty} onClick={() => dispatch({ type: 'place' })}
            className={`mt-6 inline-flex h-control-lg w-full cursor-pointer items-center justify-center rounded-md bg-primary px-4 text-base font-strong text-primary-foreground transition-colors not-aria-disabled:hover:bg-primary/88 aria-disabled:cursor-not-allowed aria-disabled:bg-muted aria-disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
            提交订单
          </button>
          <p role="status" className="mt-3 min-h-6 text-sm">{s.placed ? '订单已提交。这是演示，不会真的扣款。' : sum.subtotal > 0 && sum.shipping > 0 ? `满 ${FREE_SHIPPING_FROM / 100} 元免运费。` : ''}</p>
        </div>
      </div>
    </section>
  )
}
