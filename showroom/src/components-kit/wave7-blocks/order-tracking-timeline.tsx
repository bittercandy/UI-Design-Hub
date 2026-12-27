import { useEffect, useId, useReducer, useRef, type FormEvent } from 'react'
import { Check, Copy, PackageCheck, Phone, TriangleAlert } from 'lucide-react'

export const STAGES = ['已下单', '已出库', '运输中', '派送中', '已签收'] as const
export type TrackEvent = { time: string; place: string; text: string }
export type Parcel = {
  id: string
  name: string
  items: string
  /** STAGES 的下标 */
  stage: number
  /** 有值表示包裹卡在当前阶段 */
  delay?: string
  arrival: string
  carrier: { name: string; service: string; phone: string }
  waybill: string
  weight: string
  courier?: { name: string; phone: string }
  /** 从新到旧 */
  events: TrackEvent[]
}

export const PARCELS: Parcel[] = [
  {
    id: 'desk', name: '桌面板', items: '白橡木桌面板 1 块', stage: 2, delay: '在苏州转运中心停留超过 48 小时', arrival: '原定 7月20日，现预计 7月23日',
    carrier: { name: '北辰大件', service: '大件送货上门', phone: '400-000-0136' }, waybill: 'BC7204418806', weight: '28.4 公斤',
    events: [
      { time: '7月19日 08:12', place: '苏州转运中心', text: '包裹到达，等待装车' },
      { time: '7月18日 21:40', place: '湖州分拨点', text: '已发往苏州转运中心' },
      { time: '7月18日 15:05', place: '安吉工厂', text: '北辰大件已揽收' },
      { time: '7月18日 10:30', place: '安吉工厂', text: '木架包装完成，已出库' },
      { time: '7月16日 20:18', place: '落木家具', text: '付款成功，开始备货' }
    ]
  },
  {
    id: 'legs', name: '桌腿与五金', items: '钢制桌腿 2 组、安装工具包 1 份', stage: 3, arrival: '今天 18:00 前',
    carrier: { name: '顺捷速运', service: '标准快递', phone: '400-000-0172' }, waybill: 'SJ3390152274', weight: '11.2 公斤', courier: { name: '丁师傅', phone: '138-0000-0172' },
    events: [
      { time: '7月21日 09:26', place: '杭州滨江营业点', text: '丁师傅正在派送，请保持电话畅通' },
      { time: '7月21日 06:50', place: '杭州滨江营业点', text: '包裹到达营业点' },
      { time: '7月20日 23:14', place: '杭州转运中心', text: '已发往滨江营业点' },
      { time: '7月19日 17:32', place: '宁波五金仓', text: '顺捷速运已揽收' },
      { time: '7月19日 14:10', place: '宁波五金仓', text: '已出库' },
      { time: '7月16日 20:18', place: '落木家具', text: '付款成功，开始备货' }
    ]
  },
  {
    id: 'lamp', name: '台灯', items: '黄铜夹式台灯 1 盏', stage: 4, arrival: '7月18日 12:47 已送达',
    carrier: { name: '顺捷速运', service: '标准快递', phone: '400-000-0172' }, waybill: 'SJ3390147719', weight: '1.6 公斤',
    events: [
      { time: '7月18日 12:47', place: '杭州滨江', text: '已签收，签收人：前台' },
      { time: '7月18日 08:35', place: '杭州滨江营业点', text: '正在派送' },
      { time: '7月17日 19:20', place: '杭州仓', text: '顺捷速运已揽收' },
      { time: '7月17日 11:02', place: '杭州仓', text: '已出库' },
      { time: '7月16日 20:18', place: '落木家具', text: '付款成功，开始备货' }
    ]
  }
]

export const RECENT_EVENTS = 3
export const MIN_DETAIL = 10

/** 能申诉什么取决于包裹走到哪一步：没签收的不会“破损”，已签收的不会“停滞” */
export function reasonsFor(p: Pick<Parcel, 'stage' | 'delay'>): string[] {
  if (p.stage === 4) return ['没有收到包裹', '商品破损', '少了配件']
  const reasons = ['收货地址填错了', '不想要了，申请拦截']
  return p.delay ? ['物流长时间没有更新', ...reasons] : reasons
}

export type AppealForm = { reason: string; detail: string; phone: string }
export type AppealErrors = Partial<Record<keyof AppealForm, string>>
export type Appeal = AppealForm & { ticket: string }
export type TrackingState = {
  parcel: string
  expanded: boolean
  form: AppealForm | null
  errors: AppealErrors
  appeals: Record<string, Appeal>
  filed: number
  notice: string
}
export type TrackingAction =
  | { type: 'parcel'; id: string }
  | { type: 'expand' }
  | { type: 'open-appeal' }
  | { type: 'close-appeal' }
  | { type: 'field'; name: keyof AppealForm; value: string }
  | { type: 'submit' }
  | { type: 'withdraw' }
  | { type: 'notice'; value: string }

export const initialTrackingState: TrackingState = { parcel: 'desk', expanded: false, form: null, errors: {}, appeals: {}, filed: 0, notice: '' }
export const parcelOf = (s: Pick<TrackingState, 'parcel'>) => PARCELS.find(p => p.id === s.parcel)!

export function validateAppeal(f: AppealForm): AppealErrors {
  const errors: AppealErrors = {}
  const length = f.detail.trim().length
  if (!f.reason) errors.reason = '请选择遇到的问题'
  if (length < MIN_DETAIL) errors.detail = length === 0 ? '请描述一下情况，方便客服直接处理' : `再多写 ${MIN_DETAIL - length} 个字，方便客服直接处理`
  if (!/^1[3-9]\d{9}$/.test(f.phone.replace(/[\s-]/g, ''))) errors.phone = '请填写 11 位手机号，客服会打这个电话'
  return errors
}

export function trackingReducer(s: TrackingState, a: TrackingAction): TrackingState {
  switch (a.type) {
    case 'parcel': return { ...s, parcel: a.id, expanded: false, form: null, errors: {}, notice: '' }
    case 'expand': return { ...s, expanded: !s.expanded }
    case 'open-appeal': return s.appeals[s.parcel] ? s : { ...s, form: { reason: '', detail: '', phone: '' }, errors: {}, notice: '' }
    case 'close-appeal': return { ...s, form: null, errors: {} }
    case 'field': return s.form ? { ...s, form: { ...s.form, [a.name]: a.value }, errors: { ...s.errors, [a.name]: undefined } } : s
    case 'submit': {
      if (!s.form) return s
      const errors = validateAppeal(s.form)
      if (Object.keys(errors).length > 0) return { ...s, errors }
      const filed = s.filed + 1
      const ticket = `SS0721${String(filed).padStart(3, '0')}`
      return { ...s, filed, form: null, errors: {}, appeals: { ...s.appeals, [s.parcel]: { ...s.form, detail: s.form.detail.trim(), ticket } }, notice: '' }
    }
    case 'withdraw': {
      const { [s.parcel]: gone, ...appeals } = s.appeals
      return gone ? { ...s, appeals, notice: `申诉 ${gone.ticket} 已撤回` } : s
    }
    case 'notice': return { ...s, notice: a.value }
  }
}

/** 一句话说清整个订单：卡住的优先，其次是今天能到的 */
export function summarize(parcels: Parcel[]) {
  const done = parcels.filter(p => p.stage === 4).length
  const delayed = parcels.filter(p => p.delay).length
  if (done === parcels.length) return `${done} 个包裹全部签收`
  return `${parcels.length} 个包裹，${done} 个已签收${delayed ? `，${delayed} 个延误` : ''}`
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FOCUS_WITHIN = 'has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const FIELD = `mt-1.5 block w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`
const PRIMARY = `inline-flex h-control-md cursor-pointer items-center rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`
const OUTLINE = `inline-flex h-control-md cursor-pointer items-center rounded-md border border-input bg-background px-4 text-sm font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`
const LINK = `inline-flex cursor-pointer items-center gap-1 rounded-sm font-strong text-primary underline underline-offset-4 max-md:min-h-touch ${FOCUS}`

function StageTrack({ parcel }: { parcel: Parcel }) {
  return (
    <ol aria-label="包裹进度" className="flex flex-col @2xl:flex-row">
      {STAGES.map((label, i) => {
        const done = i < parcel.stage || parcel.stage === 4
        const current = i === parcel.stage
        const stuck = current && parcel.delay
        return (
          <li key={label} aria-current={current ? 'step' : undefined} data-stage={done ? 'done' : current ? 'current' : 'todo'} className="flex flex-1 gap-3 last:flex-none @2xl:flex-col @2xl:gap-2">
            <span aria-hidden className="flex flex-col items-center @2xl:flex-row">
              <span className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 ${stuck ? 'border-warning bg-warning text-warning-foreground' : done ? 'border-primary bg-primary text-primary-foreground' : current ? 'border-primary bg-background' : 'border-border bg-background'}`}>
                {stuck ? <TriangleAlert className="size-4" /> : done ? <Check className="size-4" /> : current && <span className="size-2.5 rounded-full bg-primary" />}
              </span>
              {i < STAGES.length - 1 && <span className={`min-h-5 w-0.5 flex-1 @2xl:h-0.5 @2xl:min-h-0 @2xl:w-auto ${i < parcel.stage ? 'bg-primary' : 'bg-border'}`} />}
            </span>
            <span className={`pt-0.5 text-sm @2xl:pt-0 ${current ? 'font-strong' : done ? '' : 'text-muted-foreground'}`}>
              {label}<span className="sr-only">{stuck ? '，延误' : done ? '，已完成' : current ? '，进行中' : '，未开始'}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

export function OrderTrackingTimeline({ defaultState = initialTrackingState }: { defaultState?: TrackingState }) {
  const id = useId()
  const [s, dispatch] = useReducer(trackingReducer, defaultState)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const parcel = parcelOf(s)
  const appeal = s.appeals[parcel.id]
  const events = s.expanded ? parcel.events : parcel.events.slice(0, RECENT_EVENTS)
  const view = s.form ? 'form' : appeal ? 'filed' : 'idle'
  const lastView = useRef({ parcel: parcel.id, view })

  // 打开、提交、撤回会整块替换申诉区，把焦点留在这一区的标题上；切换包裹时不抢焦点
  useEffect(() => {
    const before = lastView.current
    lastView.current = { parcel: parcel.id, view }
    if (before.parcel === parcel.id && before.view !== view) headingRef.current?.focus()
  }, [parcel.id, view])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(parcel.waybill)
      dispatch({ type: 'notice', value: '运单号已复制' })
    } catch {
      dispatch({ type: 'notice', value: '浏览器不允许访问剪贴板，请选中运单号手动复制' })
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'submit' })
    // 有错时直接定位到第一处
    const first = s.form && Object.keys(validateAppeal(s.form))[0]
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
  }
  const invalid = (name: keyof AppealForm) => ({ name, 'aria-invalid': Boolean(s.errors[name]), 'aria-describedby': s.errors[name] ? `${id}-${name}-error` : undefined })
  const error = (name: keyof AppealForm) => s.errors[name] && <p id={`${id}-${name}-error`} className="mt-1.5 text-sm text-destructive">{s.errors[name]}</p>

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <header className="px-5 pt-8 pb-5 @3xl:px-8">
        <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>书桌套装的物流</h2>
        <p className="mt-1 text-sm text-muted-foreground">订单 <span className="font-numeric text-foreground">LM20260716-0482</span>，{summarize(PARCELS)}</p>
        <fieldset className="mt-5 grid grid-cols-1 gap-3 @2xl:grid-cols-3">
          <legend className="sr-only">选择包裹</legend>
          {PARCELS.map(p => (
            <label key={p.id} data-parcel={p.id} className={`relative cursor-pointer rounded-md border border-input px-4 py-3 has-checked:border-primary has-checked:bg-secondary has-checked:text-secondary-foreground ${FOCUS_WITHIN}`}>
              <input type="radio" name={`${id}-parcel`} checked={p.id === parcel.id} onChange={() => dispatch({ type: 'parcel', id: p.id })} className="sr-only" />
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-strong">{p.name}</span>
                <span className="text-sm">{p.delay ? '延误' : STAGES[p.stage]}</span>
              </span>
              <span className="block text-sm text-muted-foreground">{p.items}</span>
            </label>
          ))}
        </fieldset>
      </header>

      <div data-current={parcel.id} className="border-y border-border bg-card px-5 py-6 text-card-foreground @3xl:px-8">
        <h3 className="text-xl" style={HEADING}>{parcel.arrival}</h3>
        {parcel.delay && <p className="mt-1 flex items-start gap-2 text-sm text-warning"><TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />{parcel.delay}</p>}
        <div className="mt-6"><StageTrack parcel={parcel} /></div>
      </div>

      <div className="grid grid-cols-1 gap-x-10 gap-y-8 px-5 py-7 @3xl:px-8 @4xl:grid-cols-12">
        <div className="@4xl:col-span-7">
          <h3 className="text-lg" style={HEADING}>物流动态</h3>
          <ol id={`${id}-events`} className="mt-4">
            {events.map((e, i) => (
              <li key={e.time + e.text} data-event={i} className="relative grid grid-cols-1 gap-x-6 border-l-2 border-border pb-5 pl-5 last:pb-0 @xl:grid-cols-4">
                <span aria-hidden className={`absolute top-1.5 -left-1.5 size-2.5 rounded-full ${i === 0 ? 'bg-primary' : 'bg-border'}`} />
                <span className="font-numeric text-sm text-muted-foreground tabular-nums">{e.time}</span>
                <span className="@xl:col-span-3">
                  <span className={`block ${i === 0 ? 'font-strong' : ''}`}>{e.text}</span>
                  <span className="block text-sm text-muted-foreground">{e.place}</span>
                </span>
              </li>
            ))}
          </ol>
          <button type="button" aria-expanded={s.expanded} aria-controls={`${id}-events`} onClick={() => dispatch({ type: 'expand' })} className={`mt-4 text-sm ${LINK}`}>
            {s.expanded ? '收起较早的动态' : `查看较早的 ${parcel.events.length - RECENT_EVENTS} 条动态`}
          </button>
        </div>

        <div className="@4xl:col-span-5">
          <h3 className="text-lg" style={HEADING}>承运信息</h3>
          <dl className="mt-3 divide-y divide-border border-y border-border text-sm">
            <div className="flex justify-between gap-4 py-2.5"><dt className="text-muted-foreground">承运商</dt><dd className="text-right">{parcel.carrier.name}，{parcel.carrier.service}</dd></div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-muted-foreground">运单号</dt>
              <dd className="flex flex-wrap items-center justify-end gap-x-3"><span className="font-numeric">{parcel.waybill}</span><button type="button" onClick={copy} className={LINK}><Copy aria-hidden className="size-4" />复制</button></dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5"><dt className="text-muted-foreground">重量</dt><dd className="font-numeric">{parcel.weight}</dd></div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-muted-foreground">{parcel.courier ? parcel.courier.name : '承运商客服'}</dt>
              <dd><a href={`tel:${(parcel.courier ?? parcel.carrier).phone}`} className={`${LINK} font-numeric`}><Phone aria-hidden className="size-4" />{(parcel.courier ?? parcel.carrier).phone}</a></dd>
            </div>
          </dl>
          <p role="status" className="mt-2 min-h-5 text-sm">{s.notice}</p>

          <div data-appeal={view} className="mt-5 rounded-lg border border-border bg-card p-5 text-card-foreground">
            <h3 ref={headingRef} tabIndex={-1} className="flex items-center gap-2 text-lg outline-none" style={HEADING}>
              {view === 'filed' && <PackageCheck aria-hidden className="size-5 text-success" />}
              {view === 'filed' ? '申诉已提交' : view === 'form' ? `“${parcel.name}”出了什么问题` : '包裹有问题？'}
            </h3>
            {view === 'idle' && (
              <>
                <p className="mt-1 text-sm">{parcel.delay ? '这个包裹已经延误，可以让客服直接联系承运商催办。' : parcel.stage === 4 ? '没收到、破损或少件，签收后 7 天内都可以申诉。' : '地址填错或想退回，可以在签收前处理。'}</p>
                <button type="button" onClick={() => dispatch({ type: 'open-appeal' })} className={`mt-4 ${parcel.delay ? PRIMARY : OUTLINE}`}>提交申诉</button>
              </>
            )}
            {appeal && (
              <>
                <p className="mt-1 text-sm">编号 <span className="font-numeric font-strong">{appeal.ticket}</span>，客服会在 24 小时内致电 <span className="font-numeric">{appeal.phone}</span>。</p>
                <p className="mt-3 border-l-2 border-border pl-3 text-sm break-words"><span className="font-strong">{appeal.reason}</span><br />{appeal.detail}</p>
                <button type="button" onClick={() => dispatch({ type: 'withdraw' })} className={`mt-4 ${OUTLINE}`}>撤回申诉</button>
              </>
            )}
            {s.form && (
              <form ref={formRef} noValidate onSubmit={submit} onKeyDown={e => e.key === 'Escape' && dispatch({ type: 'close-appeal' })} className="mt-4 flex flex-col gap-4">
                <div>
                  <label htmlFor={`${id}-reason`} className="text-sm font-strong">问题类型</label>
                  <select id={`${id}-reason`} value={s.form.reason} onChange={e => dispatch({ type: 'field', name: 'reason', value: e.target.value })} {...invalid('reason')} className={`${FIELD} h-control-md cursor-pointer`}>
                    <option value="">请选择</option>
                    {reasonsFor(parcel).map(r => <option key={r}>{r}</option>)}
                  </select>
                  {error('reason')}
                </div>
                <div>
                  <label htmlFor={`${id}-detail`} className="text-sm font-strong">具体情况</label>
                  <textarea id={`${id}-detail`} rows={3} value={s.form.detail} onChange={e => dispatch({ type: 'field', name: 'detail', value: e.target.value })} {...invalid('detail')} className={`${FIELD} resize-y py-2`} />
                  {error('detail')}
                </div>
                <div>
                  <label htmlFor={`${id}-phone`} className="text-sm font-strong">联系电话</label>
                  <input id={`${id}-phone`} type="tel" autoComplete="tel" value={s.form.phone} onChange={e => dispatch({ type: 'field', name: 'phone', value: e.target.value })} {...invalid('phone')} className={`${FIELD} h-control-md font-numeric`} />
                  {error('phone')}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="submit" className={PRIMARY}>提交申诉</button>
                  <button type="button" onClick={() => dispatch({ type: 'close-appeal' })} className={OUTLINE}>取消</button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
