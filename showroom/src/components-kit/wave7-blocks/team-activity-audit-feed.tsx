import { useId, useReducer, useRef } from 'react'
import { ChevronDown, Copy, Download, FileDown, KeyRound, LogIn, Settings2, ShieldAlert, SquarePen, type LucideIcon } from 'lucide-react'

export type ActionKind = 'login' | 'access' | 'export' | 'config' | 'record'
export type AuditEvent = {
  id: string
  /** 距“今天”的天数 */
  daysAgo: number
  time: string
  who: string
  kind: ActionKind
  text: string
  target: string
  ip: string
  device: string
  /** 改动前后的值；只有修改类操作才有 */
  change?: { field: string; before: string; after: string }
  /** 需要合规人员复核的原因 */
  risk?: string
}

export const KINDS: Record<ActionKind, { label: string; Icon: LucideIcon }> = {
  login: { label: '登录', Icon: LogIn },
  access: { label: '权限', Icon: KeyRound },
  export: { label: '数据导出', Icon: FileDown },
  config: { label: '系统设置', Icon: Settings2 },
  record: { label: '业务记录', Icon: SquarePen }
}
export const KIND_IDS = Object.keys(KINDS) as ActionKind[]
export const DAYS = ['今天，7月21日', '昨天，7月20日', '7月19日']
export const YOU = '许知微'

export const EVENTS: AuditEvent[] = [
  { id: 'A-20931', daysAgo: 0, time: '14:22', who: '梁以宁', kind: 'export', text: '导出了 1,284 条业主联系方式', target: '清河苑业主名册', ip: '203.0.113.24', device: 'Windows，Edge', risk: '单次导出超过 500 条个人信息' },
  { id: 'A-20927', daysAgo: 0, time: '11:05', who: '周闻笛', kind: 'record', text: '修改了 8 栋 1202 的物业费', target: '账单 2026-07-081202', ip: '203.0.113.18', device: 'macOS，Safari', change: { field: '应缴金额', before: '¥486.00', after: '¥386.00' } },
  { id: 'A-20919', daysAgo: 0, time: '09:31', who: '许知微', kind: 'access', text: '把沈既明设为财务审核员', target: '沈既明', ip: '203.0.113.7', device: 'macOS，Chrome', change: { field: '角色', before: '前台', after: '财务审核员' } },
  { id: 'A-20914', daysAgo: 0, time: '08:58', who: '沈既明', kind: 'login', text: '登录了后台', target: '管理后台', ip: '203.0.113.42', device: 'Windows，Chrome' },
  { id: 'A-20902', daysAgo: 1, time: '23:47', who: '梁以宁', kind: 'login', text: '在新设备上登录', target: '管理后台', ip: '198.51.100.66', device: 'Android，Chrome', risk: '深夜从未使用过的设备登录' },
  { id: 'A-20896', daysAgo: 1, time: '17:20', who: '许知微', kind: 'config', text: '调整了滞纳金的起算时间', target: '收费规则', ip: '203.0.113.7', device: 'macOS，Chrome', change: { field: '逾期多少天后起算', before: '15 天', after: '30 天' } },
  { id: 'A-20889', daysAgo: 1, time: '15:02', who: '周闻笛', kind: 'export', text: '导出了 6 月收费汇总', target: '6 月收费汇总表', ip: '203.0.113.18', device: 'macOS，Safari' },
  { id: 'A-20880', daysAgo: 1, time: '10:16', who: '沈既明', kind: 'record', text: '登记了 3 栋电梯维修单', target: '维修单 WX-0712', ip: '203.0.113.42', device: 'Windows，Chrome' },
  { id: 'A-20861', daysAgo: 2, time: '16:44', who: '许知微', kind: 'access', text: '停用了何见山的账号', target: '何见山', ip: '203.0.113.7', device: 'macOS，Chrome', change: { field: '账号状态', before: '使用中', after: '已停用' } },
  { id: 'A-20855', daysAgo: 2, time: '14:09', who: '梁以宁', kind: 'config', text: '关闭了导出前的二次确认', target: '安全设置', ip: '203.0.113.24', device: 'Windows，Edge', change: { field: '导出前需要二次确认', before: '开启', after: '关闭' }, risk: '降低了数据导出的安全要求' }
]

export type FeedState = {
  events: AuditEvent[]
  who: string
  kinds: ActionKind[]
  riskOnly: boolean
  open: string[]
  exporting: boolean
  notice: string
}
export type FeedAction =
  | { type: 'who'; value: string }
  | { type: 'kind'; value: ActionKind }
  | { type: 'risk-only' }
  | { type: 'clear' }
  | { type: 'toggle'; id: string }
  | { type: 'export' }
  | { type: 'logged'; way: '复制' | '下载' }
  | { type: 'notice'; value: string }

export const initialFeedState: FeedState = { events: EVENTS, who: '', kinds: [], riskOnly: false, open: ['A-20931'], exporting: false, notice: '' }

type Filters = Pick<FeedState, 'who' | 'kinds' | 'riskOnly'>
/** 不选动作类型等于全选，避免出现“什么都没勾所以什么都看不到” */
export const filterEvents = (events: AuditEvent[], f: Filters) =>
  events.filter(e => (!f.who || e.who === f.who) && (f.kinds.length === 0 || f.kinds.includes(e.kind)) && (!f.riskOnly || Boolean(e.risk)))
export const membersOf = (events: AuditEvent[]) => [...new Set(events.map(e => e.who))]
export const isFiltered = (f: Filters) => f.who !== '' || f.kinds.length > 0 || f.riskOnly

export function groupByDay(events: AuditEvent[]) {
  const groups = new Map<number, AuditEvent[]>()
  for (const e of events) groups.set(e.daysAgo, [...(groups.get(e.daysAgo) ?? []), e])
  return [...groups].sort(([a], [b]) => a - b)
}

export function summaryOf(events: AuditEvent[], f: Filters) {
  const scope = [f.who || '全部成员', f.kinds.length > 0 ? f.kinds.map(k => KINDS[k].label).join('、') : '全部动作', ...(f.riskOnly ? ['仅待复核'] : [])].join('，')
  const lines = ['清河物业操作审计摘要', '时间：2026年7月19日至21日', `范围：${scope}`, `合计：${events.length} 条，涉及 ${membersOf(events).length} 人`]
  for (const k of KIND_IDS) {
    const n = events.filter(e => e.kind === k).length
    if (n > 0) lines.push(`${KINDS[k].label}：${n} 条`)
  }
  const risky = events.filter(e => e.risk)
  if (risky.length > 0) lines.push('', `待复核 ${risky.length} 条：`, ...risky.map(e => `${e.id} ${DAYS[e.daysAgo]} ${e.time} ${e.who}${e.text}（${e.risk}）`))
  return lines.join('\n')
}

/** 以 = + - @ 开头的内容会被表格软件当成公式执行，前面补一个单引号 */
export function csvCell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}
export const toCsv = (events: AuditEvent[]) =>
  [['编号', '日期', '时间', '成员', '动作', '内容', '对象', 'IP', '设备', '待复核原因'], ...events.map(e => [e.id, DAYS[e.daysAgo], e.time, e.who, KINDS[e.kind].label, e.text, e.target, e.ip, e.device, e.risk ?? ''])]
    .map(row => row.map(csvCell).join(',')).join('\r\n')

export function feedReducer(s: FeedState, a: FeedAction): FeedState {
  switch (a.type) {
    case 'who': return { ...s, who: a.value, notice: '' }
    case 'kind': return { ...s, notice: '', kinds: s.kinds.includes(a.value) ? s.kinds.filter(k => k !== a.value) : [...s.kinds, a.value] }
    case 'risk-only': return { ...s, riskOnly: !s.riskOnly, notice: '' }
    case 'clear': return { ...s, who: '', kinds: [], riskOnly: false, notice: '' }
    case 'toggle': return { ...s, open: s.open.includes(a.id) ? s.open.filter(x => x !== a.id) : [...s.open, a.id] }
    case 'export': return { ...s, exporting: !s.exporting, notice: '' }
    case 'logged': {
      // 导出审计记录本身也要留痕
      const count = filterEvents(s.events, s).length
      const id = `A-${20932 + s.events.length - EVENTS.length}`
      const entry: AuditEvent = { id, daysAgo: 0, time: '刚刚', who: YOU, kind: 'export', text: `${a.way}了 ${count} 条审计记录的摘要`, target: '操作审计', ip: '203.0.113.7', device: 'macOS，Chrome' }
      return { ...s, events: [entry, ...s.events], notice: `已${a.way}，这次导出也记入了审计` }
    }
    case 'notice': return { ...s, notice: a.value }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const BUTTON = `inline-flex h-control-md cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`
const TOGGLE = `inline-flex h-control-sm cursor-pointer items-center gap-1.5 rounded-full border border-input bg-background px-3 text-sm text-foreground transition-colors hover:bg-accent hover:text-accent-foreground aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`

export function TeamActivityAuditFeed({ defaultState = initialFeedState }: { defaultState?: FeedState }) {
  const id = useId()
  const [s, dispatch] = useReducer(feedReducer, defaultState)
  const whoRef = useRef<HTMLSelectElement>(null)
  const list = filterEvents(s.events, s)
  // 数量随“成员”变化，但不随动作类型自身变化，否则选中一个后其余全部归零
  const pool = filterEvents(s.events, { ...s, kinds: [] })
  const risky = s.events.filter(e => e.risk).length
  const summary = summaryOf(list, s)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summary)
      dispatch({ type: 'logged', way: '复制' })
    } catch {
      dispatch({ type: 'notice', value: '浏览器不允许访问剪贴板，请选中摘要后手动复制' })
    }
  }
  const download = () => {
    // 开头的 BOM 让表格软件按 UTF-8 打开，中文不会乱码
    const url = URL.createObjectURL(new Blob(['\uFEFF', toCsv(list)], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = '操作审计-2026-07-21.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    dispatch({ type: 'logged', way: '下载' })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <header className="flex flex-wrap items-end justify-between gap-5 px-5 pt-8 pb-5 @3xl:px-8">
        <div>
          <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>操作审计</h2>
          <p className="mt-1 text-sm text-muted-foreground">清河物业后台近 3 天的操作，记录保留 180 天，任何人都不能修改或删除。</p>
        </div>
        <button type="button" aria-expanded={s.exporting} aria-controls={s.exporting ? `${id}-export` : undefined} onClick={() => dispatch({ type: 'export' })} className={BUTTON}>
          <FileDown aria-hidden className="size-4" />导出摘要
        </button>
      </header>

      <div role="group" aria-label="筛选" className="flex flex-wrap items-center gap-x-6 gap-y-3 border-y border-border px-5 py-4 @3xl:px-8">
        <div className="flex items-center gap-2">
          <label htmlFor={`${id}-who`} className="text-sm">成员</label>
          <select ref={whoRef} id={`${id}-who`} value={s.who} onChange={e => dispatch({ type: 'who', value: e.target.value })} className={`h-control-md cursor-pointer rounded-md border border-input bg-background px-3 text-sm max-md:min-h-touch ${FOCUS}`}>
            <option value="">全部成员</option>
            {membersOf(EVENTS).map(m => <option key={m}>{m}</option>)}
          </select>
        </div>
        <div role="group" aria-label="动作类型" className="flex flex-wrap gap-2">
          {KIND_IDS.map(k => (
            <button key={k} type="button" data-kind={k} aria-pressed={s.kinds.includes(k)} onClick={() => dispatch({ type: 'kind', value: k })} className={TOGGLE}>
              {KINDS[k].label}<span className="font-numeric tabular-nums">{pool.filter(e => e.kind === k).length}</span>
            </button>
          ))}
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm max-md:min-h-touch">
          <input type="checkbox" checked={s.riskOnly} onChange={() => dispatch({ type: 'risk-only' })} className={`size-4 cursor-pointer accent-primary ${FOCUS}`} />
          只看待复核（{risky}）
        </label>
      </div>

      {s.exporting && (
        <div id={`${id}-export`} data-export={list.length} className="border-b border-border bg-surface-sunken px-5 py-5 @3xl:px-8">
          <h3 className="text-lg" style={HEADING}>导出当前筛选的 {list.length} 条</h3>
          <pre tabIndex={0} aria-label="摘要内容" className={`mt-3 max-h-64 overflow-auto rounded-md border border-border bg-background p-4 font-sans text-sm whitespace-pre-wrap ${FOCUS}`}>{summary}</pre>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" onClick={copy} className={BUTTON}><Copy aria-hidden className="size-4" />复制摘要</button>
            <button type="button" onClick={download} className={BUTTON}><Download aria-hidden className="size-4" />下载 CSV 明细</button>
          </div>
        </div>
      )}
      <p role="status" className="min-h-5 px-5 pt-3 text-sm @3xl:px-8">{s.notice || (isFiltered(s) ? `找到 ${list.length} 条记录` : '')}</p>

      {list.length === 0 ? (
        <div data-empty="true" className="px-5 pt-4 pb-12 text-sm @3xl:px-8">
          <p>没有符合条件的记录。</p>
          <button type="button" onClick={() => { whoRef.current?.focus(); dispatch({ type: 'clear' }) }} className={`mt-2 cursor-pointer rounded-sm font-strong text-primary underline underline-offset-4 max-md:min-h-touch ${FOCUS}`}>清除筛选</button>
        </div>
      ) : (
        <div className="px-5 pb-8 @3xl:px-8">
          {groupByDay(list).map(([day, events]) => (
            <div key={day} data-day={day} className="grid grid-cols-1 gap-x-8 pt-5 @4xl:grid-cols-12">
              <h3 className="pb-2 text-base font-strong @4xl:col-span-2 @4xl:pt-3.5">{DAYS[day]}</h3>
              <ol className="divide-y divide-border border-t border-border @4xl:col-span-10">
                {events.map(e => {
                  const { Icon, label } = KINDS[e.kind]
                  const open = s.open.includes(e.id)
                  return (
                    <li key={e.id} data-event={e.id} data-risk={Boolean(e.risk)}>
                      <button type="button" aria-expanded={open} aria-controls={open ? `${id}-${e.id}` : undefined} onClick={() => dispatch({ type: 'toggle', id: e.id })} className={`flex w-full cursor-pointer items-start gap-3 py-3 text-left transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
                        <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 flex-1">
                          <span className="block"><span className="font-strong">{e.who}</span>{e.text}</span>
                          {e.risk && <span className="mt-0.5 flex items-start gap-1.5 text-sm text-destructive"><ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0" />待复核：{e.risk}</span>}
                        </span>
                        <span className="hidden text-sm text-muted-foreground @2xl:inline">{label}</span>
                        <span className="font-numeric text-sm text-muted-foreground tabular-nums">{e.time}</span>
                        <ChevronDown aria-hidden className={`mt-0.5 size-4 shrink-0 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
                      </button>
                      {open && (
                        <div id={`${id}-${e.id}`} className="pb-5 pl-8 text-sm">
                          {e.change && (
                            <dl className="mb-4 grid grid-cols-1 gap-px overflow-hidden rounded-md border border-border bg-border @xl:grid-cols-2">
                              <div className="bg-card px-4 py-2.5 text-card-foreground"><dt className="text-muted-foreground">{e.change.field}，改动前</dt><dd className="line-through">{e.change.before}</dd></div>
                              <div className="bg-card px-4 py-2.5 text-card-foreground"><dt className="text-muted-foreground">{e.change.field}，改动后</dt><dd className="font-strong">{e.change.after}</dd></div>
                            </dl>
                          )}
                          <dl className="grid grid-cols-1 gap-x-8 gap-y-2 @xl:grid-cols-2">
                            {[['操作对象', e.target], ['记录编号', e.id], ['IP 地址', e.ip], ['设备', e.device]].map(([term, value]) => (
                              <div key={term} className="flex gap-3"><dt className="w-20 shrink-0 text-muted-foreground">{term}</dt><dd className="min-w-0 break-words">{value}</dd></div>
                            ))}
                          </dl>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ol>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
