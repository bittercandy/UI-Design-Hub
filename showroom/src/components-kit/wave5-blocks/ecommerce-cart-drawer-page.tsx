import { useEffect, useId, useReducer, useRef, type FormEvent } from 'react'
import { Bean, CircleAlert, CupSoda, Filter, Milk, Minus, Plus, ShoppingBag, TicketPercent, Trash2, Truck, X, type LucideIcon } from 'lucide-react'

/** 金额一律以“分”为单位的整数计算，只在展示时换算成元。 */
export type CartLine = {
  id: string
  name: string
  option: string
  icon: LucideIcon
  price: number
  quantity: number
  stock: number
  selected: boolean
}

export type Coupon = {
  code: string
  title: string
  minimum: number
  rule: { kind: 'percent'; off: number; cap: number } | { kind: 'amount'; off: number } | { kind: 'shipping' }
}

export const FREE_SHIPPING_AT = 29900
export const SHIPPING_FEE = 1200

export const COUPONS: Coupon[] = [
  { code: 'MANHUO10', title: '九折，最多减 50 元', minimum: 0, rule: { kind: 'percent', off: 10, cap: 5000 } },
  { code: 'HAODOU40', title: '满 400 减 40 元', minimum: 40000, rule: { kind: 'amount', off: 4000 } },
  { code: 'BAOYOU', title: '免运费', minimum: 9900, rule: { kind: 'shipping' } }
]

export const INITIAL_LINES: CartLine[] = [
  { id: 'kettle', name: '细口手冲壶', option: '600 毫升，哑光', icon: CupSoda, price: 16800, quantity: 1, stock: 6, selected: true },
  { id: 'beans', name: '云南保山日晒豆', option: '250 克，中浅烘', icon: Bean, price: 6800, quantity: 1, stock: 12, selected: true },
  { id: 'filter', name: '锥形滤纸', option: '100 张，1 至 2 人份', icon: Filter, price: 2900, quantity: 1, stock: 3, selected: true },
  { id: 'pitcher', name: '拉花奶缸', option: '350 毫升，尖嘴', icon: Milk, price: 8900, quantity: 1, stock: 4, selected: false }
]

export type CartState = {
  lines: CartLine[]
  couponDraft: string
  couponCode: string
  couponError: string
  removed: { line: CartLine; index: number } | null
  placed: boolean
  notice: string
}

export type CartAction =
  | { type: 'quantity'; id: string; value: number }
  | { type: 'toggle'; id: string }
  | { type: 'toggle-all' }
  | { type: 'remove'; id: string }
  | { type: 'undo-remove' }
  | { type: 'draft-coupon'; value: string }
  | { type: 'apply-coupon'; code?: string }
  | { type: 'clear-coupon' }
  | { type: 'checkout' }
  | { type: 'edit-order' }

export const initialCartState: CartState = {
  lines: INITIAL_LINES,
  couponDraft: '',
  couponCode: '',
  couponError: '',
  removed: null,
  placed: false,
  notice: ''
}

export const formatYuan = (cents: number) =>
  `¥${(cents / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const findCoupon = (code: string) => COUPONS.find(c => c.code === code.trim().toUpperCase())

export type CartTotals = {
  count: number
  subtotal: number
  discount: number
  shipping: number
  total: number
  toFreeShipping: number
  freeShippingPercent: number
  couponShortfall: number
}

/** 恒等式：total = subtotal - discount + shipping。包邮门槛按优惠后的商品金额判断。 */
export function cartTotals(lines: CartLine[], couponCode: string): CartTotals {
  const chosen = lines.filter(l => l.selected)
  const subtotal = chosen.reduce((sum, l) => sum + l.price * l.quantity, 0)
  const count = chosen.reduce((sum, l) => sum + l.quantity, 0)
  const coupon = findCoupon(couponCode)
  const couponShortfall = coupon ? Math.max(0, coupon.minimum - subtotal) : 0
  const rule = coupon && couponShortfall === 0 ? coupon.rule : undefined
  const discount =
    rule?.kind === 'percent' ? Math.min(Math.round((subtotal * rule.off) / 100), rule.cap)
    : rule?.kind === 'amount' ? Math.min(rule.off, subtotal)
    : 0
  const goods = subtotal - discount
  const waived = count === 0 || rule?.kind === 'shipping' || goods >= FREE_SHIPPING_AT
  const shipping = waived ? 0 : SHIPPING_FEE
  return {
    count,
    subtotal,
    discount,
    shipping,
    total: goods + shipping,
    toFreeShipping: count > 0 && waived ? 0 : FREE_SHIPPING_AT - goods,
    freeShippingPercent: count > 0 && waived ? 100 : Math.floor((goods / FREE_SHIPPING_AT) * 100),
    couponShortfall
  }
}

export function cartReducer(s: CartState, a: CartAction): CartState {
  switch (a.type) {
    case 'quantity': {
      const line = s.lines.find(l => l.id === a.id)
      if (!line || !Number.isFinite(a.value)) return s
      const quantity = Math.min(line.stock, Math.max(1, Math.trunc(a.value)))
      const notice = a.value > line.stock ? `${line.name}库存只有 ${line.stock} 件` : `${line.name}数量改为 ${quantity}`
      return { ...s, lines: s.lines.map(l => (l.id === a.id ? { ...l, quantity } : l)), notice }
    }
    case 'toggle':
      return { ...s, lines: s.lines.map(l => (l.id === a.id ? { ...l, selected: !l.selected } : l)), notice: '' }
    case 'toggle-all': {
      const selected = !s.lines.every(l => l.selected)
      return { ...s, lines: s.lines.map(l => ({ ...l, selected })), notice: selected ? '已选中全部商品' : '已取消全部选择' }
    }
    case 'remove': {
      const index = s.lines.findIndex(l => l.id === a.id)
      if (index < 0) return s
      const line = s.lines[index]
      return { ...s, lines: s.lines.filter(l => l.id !== a.id), removed: { line, index }, notice: `已移除${line.name}` }
    }
    case 'undo-remove': {
      if (!s.removed) return s
      const { line, index } = s.removed
      return { ...s, lines: [...s.lines.slice(0, index), line, ...s.lines.slice(index)], removed: null, notice: `已恢复${line.name}` }
    }
    case 'draft-coupon':
      return { ...s, couponDraft: a.value, couponError: '' }
    case 'apply-coupon': {
      const draft = (a.code ?? s.couponDraft).trim()
      if (!draft) return { ...s, couponError: '请输入优惠码' }
      const coupon = findCoupon(draft)
      if (!coupon) return { ...s, couponDraft: draft, couponError: '没有找到这个优惠码，请检查拼写' }
      const { couponShortfall } = cartTotals(s.lines, coupon.code)
      if (couponShortfall > 0) return { ...s, couponDraft: draft, couponError: `还差 ${formatYuan(couponShortfall)} 才能使用 ${coupon.code}` }
      return { ...s, couponCode: coupon.code, couponDraft: '', couponError: '', notice: `已使用优惠码 ${coupon.code}` }
    }
    case 'clear-coupon':
      return { ...s, couponCode: '', couponError: '', notice: '已移除优惠码' }
    case 'checkout':
      return cartTotals(s.lines, s.couponCode).count === 0 ? { ...s, notice: '请先选择要结算的商品' } : { ...s, placed: true, removed: null, notice: '' }
    case 'edit-order':
      return { ...s, placed: false, notice: '' }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FOCUS_INSET = 'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const STEP = `inline-flex size-control-md cursor-pointer items-center justify-center text-foreground transition-colors not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-accent-foreground aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch max-md:min-w-touch ${FOCUS_INSET}`

export function EcommerceCartDrawerPage({ defaultState = initialCartState }: { defaultState?: CartState }) {
  const id = useId()
  const [s, dispatch] = useReducer(cartReducer, defaultState)
  const undoRef = useRef<HTMLButtonElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const drawerRef = useRef<HTMLHeadingElement>(null)
  const interacted = useRef(false)
  const totals = cartTotals(s.lines, s.couponCode)
  const coupon = findCoupon(s.couponCode)
  const chosen = s.lines.filter(l => l.selected)
  const allSelected = s.lines.length > 0 && chosen.length === s.lines.length
  const removedId = s.removed?.line.id

  // 被操作的按钮会随列表项一起消失，把焦点接到“撤销”或对应标题上，避免键盘用户丢失位置
  useEffect(() => {
    if (interacted.current) (removedId ? undoRef : titleRef).current?.focus()
  }, [removedId])
  useEffect(() => {
    if (interacted.current) drawerRef.current?.focus()
  }, [s.placed])

  const act = (action: CartAction) => {
    interacted.current = true
    dispatch(action)
  }
  const applyCoupon = (e: FormEvent) => {
    e.preventDefault()
    act({ type: 'apply-coupon' })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="grid grid-cols-1 @4xl:grid-cols-12">
        <div className="px-5 py-8 @3xl:px-8 @4xl:col-span-7 @5xl:col-span-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id={`${id}-title`} ref={titleRef} tabIndex={-1} className="text-3xl outline-none" style={HEADING}>购物车</h2>
            {s.lines.length > 0 && !s.placed && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm max-md:min-h-touch">
                <input type="checkbox" checked={allSelected} onChange={() => act({ type: 'toggle-all' })} className={`size-4 cursor-pointer accent-primary ${FOCUS}`} />
                全选
              </label>
            )}
          </div>
          <p role="status" className="mt-1 min-h-5 text-sm text-muted-foreground">{s.notice}</p>

          {s.removed && (
            <p className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md bg-secondary px-4 py-2 text-sm text-secondary-foreground">
              {s.removed.line.name}已从购物车移除
              <button ref={undoRef} type="button" onClick={() => act({ type: 'undo-remove' })} className={`cursor-pointer rounded-sm font-strong underline underline-offset-4 max-md:min-h-touch ${FOCUS}`}>
                撤销
              </button>
            </p>
          )}

          {s.lines.length === 0 ? (
            <div className="mt-6 flex flex-col items-start gap-2 border-t border-border py-12">
              <ShoppingBag aria-hidden className="size-8 text-muted-foreground" />
              <p className="text-lg" style={HEADING}>购物车是空的</p>
              <p className="text-sm text-muted-foreground">挑一包豆子开始，满 299 元包邮。</p>
            </div>
          ) : (
            <ul aria-label="购物车商品" className="mt-4 divide-y divide-border border-y border-border">
              {s.lines.map(l => (
                <li key={l.id} data-line={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-5">
                  <label className="inline-flex shrink-0 cursor-pointer items-center gap-4">
                    <input
                      type="checkbox"
                      checked={l.selected}
                      disabled={s.placed}
                      onChange={() => act({ type: 'toggle', id: l.id })}
                      className={`size-4 cursor-pointer accent-primary disabled:cursor-not-allowed ${FOCUS}`}
                    />
                    <span className="sr-only">结算{l.name}</span>
                    <span className="inline-flex size-20 items-center justify-center rounded-lg bg-surface-sunken text-foreground">
                      <l.icon aria-hidden strokeWidth={1.25} className="size-9" />
                    </span>
                  </label>
                  <div className="min-w-32 flex-1">
                    <h3 className="text-base font-strong">{l.name}</h3>
                    <p className="text-sm text-muted-foreground">{l.option}</p>
                    <p className="mt-1 font-numeric text-sm tabular-nums">{formatYuan(l.price)}</p>
                  </div>
                  <div className="flex items-center gap-2 @max-lg:w-full @md:gap-3">
                    {s.placed ? (
                      <p className="font-numeric text-sm tabular-nums">{l.quantity} 件</p>
                    ) : (
                      <div role="group" aria-label={`${l.name}数量`} className="flex items-center overflow-hidden rounded-md border border-input">
                        <button type="button" aria-disabled={l.quantity <= 1} onClick={() => l.quantity > 1 && act({ type: 'quantity', id: l.id, value: l.quantity - 1 })} className={STEP}>
                          <Minus aria-hidden className="size-4" />
                          <span className="sr-only">减少一件{l.name}</span>
                        </button>
                        <span data-quantity={l.quantity} className="min-w-8 text-center font-numeric text-sm tabular-nums">{l.quantity}</span>
                        <button type="button" aria-disabled={l.quantity >= l.stock} onClick={() => l.quantity < l.stock && act({ type: 'quantity', id: l.id, value: l.quantity + 1 })} className={STEP}>
                          <Plus aria-hidden className="size-4" />
                          <span className="sr-only">增加一件{l.name}</span>
                        </button>
                      </div>
                    )}
                    <p className="ml-auto min-w-20 text-right font-numeric text-base font-strong tabular-nums">{formatYuan(l.price * l.quantity)}</p>
                    {!s.placed && (
                      <button type="button" onClick={() => act({ type: 'remove', id: l.id })} className={`inline-flex size-control-md cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch max-md:min-w-touch ${FOCUS}`}>
                        <Trash2 aria-hidden className="size-4" />
                        <span className="sr-only">移除{l.name}</span>
                      </button>
                    )}
                  </div>
                  {l.quantity >= l.stock && !s.placed && <p className="w-full text-sm text-warning">已达库存上限，仅剩 {l.stock} 件</p>}
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside
          aria-labelledby={`${id}-summary`}
          data-drawer={s.placed ? 'placed' : 'summary'}
          className="border-t border-border bg-card px-5 py-8 text-card-foreground shadow-lg @3xl:px-8 @4xl:col-span-5 @4xl:border-t-0 @4xl:border-l @5xl:col-span-4"
        >
          <h3 id={`${id}-summary`} ref={drawerRef} tabIndex={-1} className="text-xl outline-none" style={HEADING}>
            {s.placed ? '订单已提交' : '结算'}
          </h3>
          {s.placed ? (
            <p className="mt-2 text-sm text-muted-foreground">商品已为你保留 30 分钟，请在此期间完成支付。</p>
          ) : (
            <div className="mt-4">
              <p className="flex items-start gap-2 text-sm">
                <Truck aria-hidden className="mt-0.5 size-4 shrink-0" />
                {totals.count === 0 ? '选择商品后计算运费' : totals.toFreeShipping > 0 ? `再买 ${formatYuan(totals.toFreeShipping)} 即可包邮` : '本单免运费'}
              </p>
              <div
                role="progressbar"
                aria-label="包邮进度"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={totals.freeShippingPercent}
                className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
              >
                <div className={`h-full rounded-full transition-all motion-reduce:transition-none ${totals.toFreeShipping > 0 ? 'bg-primary' : 'bg-success'}`} style={{ width: `${totals.freeShippingPercent}%` }} />
              </div>
            </div>
          )}

          {!s.placed && (
            <div className="mt-6">
              {coupon ? (
                <div data-coupon={coupon.code} className="rounded-md border border-dashed border-primary p-3 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <p>
                      <span className="flex items-center gap-1.5 font-strong"><TicketPercent aria-hidden className="size-4 text-primary" />{coupon.code}</span>
                      <span className="text-muted-foreground">{coupon.title}</span>
                    </p>
                    <button type="button" onClick={() => act({ type: 'clear-coupon' })} className={`inline-flex size-control-sm cursor-pointer items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch max-md:min-w-touch ${FOCUS}`}>
                      <X aria-hidden className="size-4" />
                      <span className="sr-only">移除优惠码 {coupon.code}</span>
                    </button>
                  </div>
                  {totals.couponShortfall > 0 && <p className="mt-2 text-warning">还差 {formatYuan(totals.couponShortfall)}，优惠暂未生效</p>}
                </div>
              ) : (
                <form noValidate onSubmit={applyCoupon}>
                  <label htmlFor={`${id}-coupon`} className="mb-1 block text-sm font-strong">优惠码</label>
                  <div className="flex gap-2">
                    <input
                      id={`${id}-coupon`}
                      type="text"
                      autoComplete="off"
                      value={s.couponDraft}
                      onChange={e => dispatch({ type: 'draft-coupon', value: e.target.value })}
                      aria-invalid={!!s.couponError}
                      aria-describedby={s.couponError ? `${id}-coupon-error` : undefined}
                      className={`h-control-md min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm text-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`}
                    />
                    <button type="submit" className={`h-control-md shrink-0 cursor-pointer rounded-md border border-input bg-background px-4 text-sm font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
                      使用
                    </button>
                  </div>
                  {s.couponError && (
                    <p id={`${id}-coupon-error`} role="alert" className="mt-1.5 flex items-start gap-1.5 text-sm text-destructive">
                      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                      {s.couponError}
                    </p>
                  )}
                  <ul aria-label="可领取的优惠码" className="mt-3 flex flex-col gap-1">
                    {COUPONS.map(c => (
                      <li key={c.code}>
                        <button type="button" onClick={() => act({ type: 'apply-coupon', code: c.code })} className={`flex w-full cursor-pointer flex-wrap items-baseline justify-between gap-2 rounded-sm px-2 py-1 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch max-md:items-center ${FOCUS}`}>
                          <span className="font-strong">{c.code}</span>
                          <span className="text-muted-foreground">{c.title}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </form>
              )}
            </div>
          )}

          <dl className="mt-6 flex flex-col gap-2 border-t border-border pt-5 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">商品金额，共 {totals.count} 件</dt>
              <dd className="font-numeric tabular-nums">{formatYuan(totals.subtotal)}</dd>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">优惠</dt>
                <dd className="font-numeric text-success tabular-nums">−{formatYuan(totals.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">运费</dt>
              <dd className="font-numeric tabular-nums">{totals.shipping > 0 ? formatYuan(totals.shipping) : totals.count === 0 ? '待计算' : '免运费'}</dd>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-border pt-4">
              <dt className="text-base font-strong">应付</dt>
              <dd data-total={totals.total} className="font-numeric text-3xl font-strong tabular-nums">{formatYuan(totals.total)}</dd>
            </div>
          </dl>

          {s.placed ? (
            <button type="button" onClick={() => act({ type: 'edit-order' })} className={`mt-6 h-control-lg w-full cursor-pointer rounded-md border border-input bg-background px-4 text-base font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
              返回修改
            </button>
          ) : (
            <button type="button" aria-disabled={totals.count === 0} onClick={() => act({ type: 'checkout' })} className={`mt-6 h-control-lg w-full cursor-pointer rounded-md bg-primary px-4 text-base font-strong text-primary-foreground transition-colors not-aria-disabled:hover:bg-primary/88 aria-disabled:cursor-not-allowed aria-disabled:bg-muted aria-disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
              提交订单
            </button>
          )}
        </aside>
      </div>
    </section>
  )
}
