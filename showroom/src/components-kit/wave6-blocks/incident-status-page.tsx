import { useEffect, useId, useReducer, useRef, type PointerEvent } from 'react'
import { ChevronDown, CircleCheck, OctagonX, TriangleAlert } from 'lucide-react'

export type Impact = 'degraded' | 'outage'
export type Health = 'operational' | Impact
export type ServiceId = 'api' | 'console' | 'payment' | 'push' | 'storage'

export type IncidentUpdate = { time: string; label: string; text: string }
export type Incident = {
  id: string
  title: string
  services: ServiceId[]
  impact: Impact
  /** 距今天数，0 为今天 */
  daysAgo: number
  minutes: number
  resolved: boolean
  /** 按时间倒序，最新进展在前 */
  updates: IncidentUpdate[]
}

export const DAYS = 90
// 示例数据的“今天”，固定下来以保证服务端与客户端渲染一致
export const TODAY = '2026-07-20'

export const SERVICES: { id: ServiceId; name: string; note: string }[] = [
  { id: 'api', name: '开放接口', note: '鉴权、订单与查询接口' },
  { id: 'console', name: '管理后台', note: '网页端与移动端后台' },
  { id: 'payment', name: '支付与退款', note: '收款、退款与对账文件' },
  { id: 'push', name: '消息推送', note: '短信、邮件与应用内通知' },
  { id: 'storage', name: '文件存储', note: '图片与附件上传下载' }
]

export const INCIDENTS: Incident[] = [
  {
    id: 'push-delay',
    title: '短信通知延迟送达',
    services: ['push'],
    impact: 'degraded',
    daysAgo: 0,
    minutes: 74,
    resolved: false,
    updates: [
      { time: '10:42', label: '处理中', text: '已将六成短信切换到备用通道，新消息的平均送达时间降到 40 秒。积压的 1.2 万条正在补发。' },
      { time: '10:05', label: '已定位', text: '一家短信通道商限流，导致发送队列积压。邮件与应用内通知不受影响。' },
      { time: '09:28', label: '调查中', text: '部分用户收到验证码的时间超过 3 分钟，我们正在排查。' }
    ]
  },
  {
    id: 'payment-outage',
    title: '支付接口无法创建新订单',
    services: ['payment', 'api'],
    impact: 'outage',
    daysAgo: 8,
    minutes: 42,
    resolved: true,
    updates: [
      { time: '21:19', label: '已恢复', text: '支付成功率回到 99.9%。故障期间未扣款的订单已自动关闭，不会重复收费。' },
      { time: '20:51', label: '已定位', text: '数据库主节点磁盘写满，正在切换到备用节点。' },
      { time: '20:37', label: '调查中', text: '新订单创建失败，已支付的订单不受影响。' }
    ]
  },
  {
    id: 'console-slow',
    title: '管理后台报表加载缓慢',
    services: ['console'],
    impact: 'degraded',
    daysAgo: 23,
    minutes: 135,
    resolved: true,
    updates: [
      { time: '16:40', label: '已恢复', text: '为报表查询补上缺失的索引，加载时间恢复到 2 秒以内。' },
      { time: '14:25', label: '调查中', text: '月度报表加载超过 20 秒，其他页面正常。' }
    ]
  },
  {
    id: 'storage-outage',
    title: '华东区文件上传失败',
    services: ['storage', 'console'],
    impact: 'outage',
    daysAgo: 47,
    minutes: 96,
    resolved: true,
    updates: [
      { time: '04:12', label: '已恢复', text: '机房供电恢复，上传与下载均已正常。已有文件没有丢失。' },
      { time: '02:58', label: '已定位', text: '华东机房一路供电中断，正在把上传流量切到华北。' },
      { time: '02:36', label: '调查中', text: '华东区用户上传附件失败，下载正常。' }
    ]
  },
  {
    id: 'api-latency',
    title: '查询接口响应变慢',
    services: ['api'],
    impact: 'degraded',
    daysAgo: 71,
    minutes: 58,
    resolved: true,
    updates: [
      { time: '11:33', label: '已恢复', text: '回退当天上午的缓存配置后，P95 响应时间回到 180 毫秒。' },
      { time: '10:35', label: '调查中', text: '订单查询接口的 P95 响应时间升至 1.4 秒。' }
    ]
  }
]

/** 性能下降按三成时长计入不可用，服务中断按全部时长计入。 */
export const IMPACT_WEIGHT: Record<Impact, number> = { degraded: 0.3, outage: 1 }

export function dateOf(daysAgo: number) {
  const d = new Date(`${TODAY}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - daysAgo)
  return `${d.getUTCMonth() + 1}月${d.getUTCDate()}日`
}

export function formatMinutes(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return [h > 0 && `${h} 小时`, (m > 0 || h === 0) && `${m} 分钟`].filter(Boolean).join(' ')
}

export const incidentsOn = (daysAgo: number, service: ServiceId | 'all', incidents = INCIDENTS) =>
  incidents.filter(i => i.daysAgo === daysAgo && (service === 'all' || i.services.includes(service)))

const worst = (list: { impact: Impact }[]): Health => (list.some(i => i.impact === 'outage') ? 'outage' : list.length > 0 ? 'degraded' : 'operational')

export const dayHealth = (daysAgo: number, service: ServiceId, incidents = INCIDENTS) => worst(incidentsOn(daysAgo, service, incidents))
/** 当前状态只看未恢复的故障。 */
export const currentHealth = (service: ServiceId | 'all', incidents = INCIDENTS) =>
  worst(incidents.filter(i => !i.resolved && (service === 'all' || i.services.includes(service))))

export function uptime(service: ServiceId, incidents = INCIDENTS) {
  const lost = incidents
    .filter(i => i.daysAgo < DAYS && i.services.includes(service))
    .reduce((sum, i) => sum + i.minutes * IMPACT_WEIGHT[i.impact], 0)
  // 向下取整到两位小数：出过故障就不会显示成 100%
  return Math.floor((1 - lost / (DAYS * 1440)) * 10000) / 100
}

export type StatusState = { day: number; service: ServiceId | 'all'; open: string[]; focus: { id: string } | null }
export type StatusAction =
  | { type: 'day'; value: number }
  | { type: 'service'; value: ServiceId | 'all' }
  | { type: 'toggle'; id: string }
  | { type: 'reveal'; id: string }

export const initialStatusState: StatusState = { day: 0, service: 'all', open: ['push-delay'], focus: null }

export function statusReducer(s: StatusState, a: StatusAction): StatusState {
  switch (a.type) {
    case 'day':
      return { ...s, day: Math.min(DAYS - 1, Math.max(0, Math.round(a.value))) }
    case 'service':
      return { ...s, service: a.value }
    case 'toggle':
      return { ...s, focus: null, open: s.open.includes(a.id) ? s.open.filter(x => x !== a.id) : [...s.open, a.id] }
    case 'reveal':
      // 清除服务筛选，保证目标故障一定出现在时间线里
      return { ...s, service: 'all', open: s.open.includes(a.id) ? s.open : [...s.open, a.id], focus: { id: a.id } }
  }
}

const HEALTH: Record<Health, { label: string; banner: string; tone: string; text: string; bar: string; icon: typeof CircleCheck }> = {
  operational: { label: '正常', banner: '所有服务运行正常', tone: 'bg-success text-success-foreground', text: 'text-success', bar: 'h-1/2 bg-success', icon: CircleCheck },
  degraded: { label: '性能下降', banner: '部分服务性能下降', tone: 'bg-warning text-warning-foreground', text: 'text-warning', bar: 'h-3/4 bg-warning', icon: TriangleAlert },
  outage: { label: '服务中断', banner: '部分服务中断', tone: 'bg-destructive text-destructive-foreground', text: 'text-destructive', bar: 'h-full bg-destructive', icon: OctagonX }
}
const nameOf = (id: ServiceId) => SERVICES.find(x => x.id === id)!.name
const HISTORY = Array.from({ length: DAYS }, (_, i) => DAYS - 1 - i)

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function IncidentStatusPage({ defaultState = initialStatusState, incidents = INCIDENTS }: { defaultState?: StatusState; incidents?: Incident[] }) {
  const id = useId()
  const [s, dispatch] = useReducer(statusReducer, defaultState)
  const timelineRef = useRef<HTMLOListElement>(null)
  const overall = HEALTH[currentHealth('all', incidents)]
  const ongoing = incidents.filter(i => !i.resolved)
  const onDay = incidentsOn(s.day, 'all', incidents)
  const shown = incidents.filter(i => s.service === 'all' || i.services.includes(s.service))

  // “查看经过”会跳到时间线，把焦点一并带过去
  useEffect(() => {
    if (s.focus) timelineRef.current?.querySelector<HTMLButtonElement>(`[data-incident="${s.focus.id}"] button`)?.focus()
  }, [s.focus])

  const pickDay = (e: PointerEvent<HTMLDivElement>) => {
    if (e.type === 'pointermove' && e.pointerType !== 'mouse') return
    const box = e.currentTarget.getBoundingClientRect()
    dispatch({ type: 'day', value: DAYS - 1 - Math.floor(((e.clientX - box.left) / box.width) * DAYS) })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div data-overall={currentHealth('all', incidents)} className={`px-5 py-8 @3xl:px-8 @3xl:py-10 ${overall.tone}`}>
        <h2 id={`${id}-title`} className="flex items-center gap-3 text-3xl" style={HEADING}>
          <overall.icon aria-hidden className="size-8 shrink-0" />
          {overall.banner}
        </h2>
        <p className="mt-2 max-w-prose text-base">
          {ongoing.length > 0 ? `${ongoing.map(i => i.title).join('、')}，我们正在处理。` : '最近一次检查没有发现异常。'}
          最近更新于今天 10:42。
        </p>
      </div>

      <div className="px-5 py-8 @3xl:px-8">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h3 className="text-xl" style={HEADING}>过去 {DAYS} 天</h3>
          <p className="text-sm text-muted-foreground">性能下降按三成时长计入不可用</p>
        </div>

        <ul aria-label="服务状态" className="mt-4 divide-y divide-border border-y border-border">
          {SERVICES.map(x => {
            const now = HEALTH[currentHealth(x.id, incidents)]
            const rate = uptime(x.id, incidents)
            const bad = incidents.filter(i => i.daysAgo < DAYS && i.services.includes(x.id)).length
            return (
              <li key={x.id} data-service={x.id} data-health={currentHealth(x.id, incidents)} className="grid grid-cols-2 items-center gap-x-6 gap-y-3 py-4 @3xl:grid-cols-12">
                <div className="@3xl:col-span-3">
                  <h4 className="text-base font-strong">{x.name}</h4>
                  <p className="text-sm text-muted-foreground">{x.note}</p>
                </div>
                <div
                  role="img"
                  aria-label={`${x.name}过去 ${DAYS} 天可用率 ${rate.toFixed(2)}%，发生 ${bad} 次故障`}
                  onPointerDown={pickDay}
                  onPointerMove={pickDay}
                  className="col-span-2 flex h-10 cursor-crosshair items-end @max-3xl:order-last @3xl:col-span-6"
                >
                  {HISTORY.map(d => (
                    <span key={d} data-day={dayHealth(d, x.id, incidents)} className={`flex h-full flex-1 items-end px-px ${d === s.day ? 'bg-foreground' : ''}`}>
                      <span className={`w-full ${HEALTH[dayHealth(d, x.id, incidents)].bar}`} />
                    </span>
                  ))}
                </div>
                <div className="text-right @3xl:col-span-3">
                  <p className={`inline-flex items-center gap-1.5 text-sm font-strong ${now.text}`}><now.icon aria-hidden className="size-4" />{now.label}</p>
                  <p className="font-numeric text-sm text-muted-foreground tabular-nums">可用率 {rate.toFixed(2)}%</p>
                </div>
              </li>
            )
          })}
        </ul>

        <div className="mt-4 grid grid-cols-1 items-start gap-x-6 gap-y-3 @3xl:grid-cols-12">
          <label htmlFor={`${id}-day`} className="text-sm @3xl:col-span-3">选择日期，查看当天情况</label>
          <div className="@3xl:col-span-6">
            <input
              id={`${id}-day`}
              type="range"
              min={0}
              max={DAYS - 1}
              value={DAYS - 1 - s.day}
              aria-valuetext={s.day === 0 ? '今天' : dateOf(s.day)}
              aria-describedby={`${id}-day-detail`}
              onChange={e => dispatch({ type: 'day', value: DAYS - 1 - Number(e.target.value) })}
              className={`block w-full cursor-pointer accent-primary max-md:min-h-touch ${FOCUS}`}
            />
            <div aria-hidden className="mt-1 flex justify-between text-xs text-muted-foreground">
              <span>{dateOf(DAYS - 1)}</span>
              <span>今天</span>
            </div>
          </div>
        </div>
        <div id={`${id}-day-detail`} data-day-detail={s.day} className="mt-3 min-h-16 rounded-md bg-surface-sunken px-4 py-3 text-sm">
          <p className="font-strong">{dateOf(s.day)}{s.day === 0 && '，今天'}</p>
          {onDay.length === 0 ? (
            <p className="mt-0.5 text-muted-foreground">当天没有故障记录。</p>
          ) : onDay.map(i => (
            <p key={i.id} className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{i.services.map(nameOf).join('、')}{HEALTH[i.impact].label} {formatMinutes(i.minutes)}：{i.title}</span>
              <button type="button" onClick={() => dispatch({ type: 'reveal', id: i.id })} className={`cursor-pointer rounded-sm font-strong text-primary underline underline-offset-4 max-md:min-h-touch ${FOCUS}`}>查看经过</button>
            </p>
          ))}
        </div>
      </div>

      <div className="border-t border-border bg-card px-5 py-8 text-card-foreground @3xl:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h3 className="text-xl" style={HEADING}>故障记录</h3>
          <div>
            <label htmlFor={`${id}-service`} className="mb-1 block text-sm">受影响的服务</label>
            <select
              id={`${id}-service`}
              value={s.service}
              onChange={e => dispatch({ type: 'service', value: e.target.value as ServiceId | 'all' })}
              className={`h-control-md cursor-pointer rounded-md border border-input bg-background px-3 text-sm text-foreground max-md:min-h-touch ${FOCUS}`}
            >
              <option value="all">全部服务</option>
              {SERVICES.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </div>
        </div>
        <p role="status" className="mt-2 text-sm text-muted-foreground">{shown.length > 0 ? `共 ${shown.length} 次故障` : '这项服务在过去 90 天没有故障。'}</p>

        <ol ref={timelineRef} aria-label="故障时间线" className="mt-4">
          {shown.map(i => {
            const open = s.open.includes(i.id)
            const h = HEALTH[i.impact]
            return (
              <li key={i.id} data-incident={i.id} data-open={open} className="grid grid-cols-1 gap-x-6 border-t border-border py-5 @3xl:grid-cols-12">
                <p className="text-sm text-muted-foreground @3xl:col-span-3 @3xl:pt-1">
                  {dateOf(i.daysAgo)}
                  <span className="block @max-3xl:ml-3 @max-3xl:inline">{i.resolved ? `持续 ${formatMinutes(i.minutes)}` : `已持续 ${formatMinutes(i.minutes)}`}</span>
                </p>
                <div className="min-w-0 @3xl:col-span-9">
                  <h4>
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={open ? `${id}-${i.id}` : undefined}
                      onClick={() => dispatch({ type: 'toggle', id: i.id })}
                      className={`flex w-full cursor-pointer items-start justify-between gap-3 rounded-sm text-left text-lg max-md:min-h-touch ${FOCUS}`}
                      style={HEADING}
                    >
                      {i.title}
                      <ChevronDown aria-hidden className={`mt-1 size-5 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
                    </button>
                  </h4>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <span className={`inline-flex items-center gap-1.5 font-strong ${h.text}`}><h.icon aria-hidden className="size-4" />{h.label}</span>
                    <span>{i.services.map(nameOf).join('、')}</span>
                    <span className={i.resolved ? 'text-muted-foreground' : 'font-strong'}>{i.resolved ? '已恢复' : '尚未恢复'}</span>
                  </p>
                  {open && (
                    <ol id={`${id}-${i.id}`} aria-label={`${i.title}的处理进展`} className="mt-4 border-l-2 border-border">
                      {i.updates.map((u, n) => (
                        <li key={u.time} className="relative pb-4 pl-5 last:pb-0">
                          <span aria-hidden className={`absolute top-1.5 -left-1.5 size-2.5 rounded-full ${n === 0 ? (i.resolved ? 'bg-success' : h.tone) : 'bg-muted-foreground'}`} />
                          <p className="text-sm"><span className="font-strong">{u.label}</span> <span className="font-numeric text-muted-foreground tabular-nums">{u.time}</span></p>
                          <p className="mt-0.5 max-w-prose text-sm">{u.text}</p>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
