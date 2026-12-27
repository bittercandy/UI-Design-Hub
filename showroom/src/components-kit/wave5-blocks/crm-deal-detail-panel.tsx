import { useId, useReducer, type FormEvent } from 'react'
import { CalendarClock, Check, CircleAlert, FileText, Flag, Mail, Phone, Star, Users, type LucideIcon } from 'lucide-react'

export type DealStageId = 'qualify' | 'discover' | 'proposal' | 'negotiate' | 'won'
export type ActivityKind = 'call' | 'meeting' | 'email' | 'note'

export type DealStage = { id: DealStageId; label: string; probability: number }
export type Contact = { id: string; name: string; title: string; role: string; phone: string; email: string }
export type Activity = { id: string; kind: ActivityKind | 'stage'; contactId?: string; body: string; when: string }

export const DEAL = { company: '禾木冷链', name: '全国仓温控监测系统', amount: 1280000, owner: '乔安之', closeDate: '2027 年 1 月 22 日' }

export const STAGES: DealStage[] = [
  { id: 'qualify', label: '线索确认', probability: 10 },
  { id: 'discover', label: '需求调研', probability: 30 },
  { id: 'proposal', label: '方案报价', probability: 50 },
  { id: 'negotiate', label: '商务谈判', probability: 75 },
  { id: 'won', label: '赢单', probability: 100 }
]

export const CONTACTS: Contact[] = [
  { id: 'c-1', name: '蒋予安', title: '供应链副总裁', role: '决策人', phone: '138 0000 2107', email: 'jiang@hemu.example' },
  { id: 'c-2', name: '罗子衿', title: '仓储技术经理', role: '技术评估', phone: '139 0000 5532', email: 'luo@hemu.example' },
  { id: 'c-3', name: '范书白', title: '采购主管', role: '合同与付款', phone: '136 0000 8841', email: 'fan@hemu.example' }
]

export const INITIAL_ACTIVITIES: Activity[] = [
  { id: 'a-4', kind: 'meeting', contactId: 'c-2', body: '走访嘉兴仓。现有探头离线率约 7%，对方最在意断网时能否补传数据，已承诺提供 72 小时本地缓存的测试报告。', when: '12 月 23 日' },
  { id: 'a-3', kind: 'email', contactId: 'c-3', body: '发出首版报价：硬件 82 万，平台与实施 46 万。采购希望硬件分两批付款。', when: '12 月 19 日' },
  { id: 'a-2', kind: 'stage', body: '阶段推进到“方案报价”', when: '12 月 18 日' },
  { id: 'a-1', kind: 'call', contactId: 'c-1', body: '确认预算已列入明年一季度，决策人希望春节前签约，以赶上三月的疫苗运输旺季。', when: '12 月 11 日' }
]

export type DealState = {
  stageId: DealStageId
  primaryId: string
  activities: Activity[]
  filter: 'all' | ActivityKind
  kind: ActivityKind
  contactId: string
  body: string
  error: string
  nextStep: string
  nextDraft: string
  created: number
  notice: string
}

export type DealAction =
  | { type: 'stage'; id: DealStageId }
  | { type: 'primary'; id: string }
  | { type: 'filter'; value: 'all' | ActivityKind }
  | { type: 'kind'; value: ActivityKind }
  | { type: 'contact'; id: string }
  | { type: 'body'; value: string }
  | { type: 'next-draft'; value: string }
  | { type: 'add' }

export const initialDealState: DealState = {
  stageId: 'proposal',
  primaryId: 'c-1',
  activities: INITIAL_ACTIVITIES,
  filter: 'all',
  kind: 'call',
  contactId: 'c-1',
  body: '',
  error: '',
  nextStep: '把断网补传测试报告发给罗子衿',
  nextDraft: '',
  created: 0,
  notice: ''
}

export const stageIndex = (id: DealStageId) => STAGES.findIndex(x => x.id === id)
export const forecast = (id: DealStageId) => Math.round((DEAL.amount * STAGES[stageIndex(id)].probability) / 100)
export const formatWan = (yuan: number) => `${(yuan / 10000).toLocaleString('zh-CN', { maximumFractionDigits: 1 })} 万元`
export const filterActivities = (list: Activity[], filter: DealState['filter']) => (filter === 'all' ? list : list.filter(x => x.kind === filter))

export function dealReducer(s: DealState, a: DealAction): DealState {
  switch (a.type) {
    case 'stage': {
      const from = stageIndex(s.stageId)
      const to = stageIndex(a.id)
      if (to < 0 || from === to) return s
      const created = s.created + 1
      const body = `阶段${to > from ? '推进到' : '退回到'}“${STAGES[to].label}”`
      return { ...s, stageId: a.id, created, activities: [{ id: `new-${created}`, kind: 'stage', body, when: '刚刚' }, ...s.activities], notice: `${body}，赢单概率 ${STAGES[to].probability}%` }
    }
    case 'primary': {
      const contact = CONTACTS.find(c => c.id === a.id)
      return contact ? { ...s, primaryId: contact.id, notice: `${contact.name}已设为主要联系人` } : s
    }
    case 'filter':
      return { ...s, filter: a.value }
    case 'kind':
      return { ...s, kind: a.value }
    case 'contact':
      return { ...s, contactId: a.id }
    case 'body':
      return { ...s, body: a.value, error: '' }
    case 'next-draft':
      return { ...s, nextDraft: a.value }
    case 'add': {
      const body = s.body.trim()
      if (body.length < 4) return { ...s, error: '请写下沟通结果，至少 4 个字' }
      const created = s.created + 1
      const contactId = s.kind === 'note' ? undefined : s.contactId
      return {
        ...s,
        created,
        activities: [{ id: `new-${created}`, kind: s.kind, contactId, body, when: '刚刚' }, ...s.activities],
        // 新记录若被当前筛选隐藏，则回到“全部”，避免用户以为没有保存
        filter: s.filter === 'all' || s.filter === s.kind ? s.filter : 'all',
        nextStep: s.nextDraft.trim() || s.nextStep,
        body: '',
        nextDraft: '',
        error: '',
        notice: '跟进记录已保存'
      }
    }
  }
}

const KINDS: Record<ActivityKind | 'stage', { label: string; icon: LucideIcon }> = {
  call: { label: '电话', icon: Phone },
  meeting: { label: '会面', icon: Users },
  email: { label: '邮件', icon: Mail },
  note: { label: '备注', icon: FileText },
  stage: { label: '阶段变更', icon: Flag }
}
const LOGGABLE: ActivityKind[] = ['call', 'meeting', 'email', 'note']

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FOCUS_WITHIN = 'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const FIELD = `h-control-md w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground max-md:min-h-touch ${FOCUS}`

export function CrmDealDetailPanel({ defaultState = initialDealState }: { defaultState?: DealState }) {
  const id = useId()
  const [s, dispatch] = useReducer(dealReducer, defaultState)
  const current = stageIndex(s.stageId)
  const stage = STAGES[current]
  const activities = filterActivities(s.activities, s.filter)
  const contacts = CONTACTS.toSorted((a, b) => Number(b.id === s.primaryId) - Number(a.id === s.primaryId))
  const add = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'add' })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <header className="px-5 pt-8 @3xl:px-8">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">{DEAL.company}</p>
            <h2 id={`${id}-title`} className="mt-0.5 text-3xl text-balance" style={HEADING}>{DEAL.name}</h2>
          </div>
          <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
            <div><dt className="text-muted-foreground">合同金额</dt><dd className="font-numeric text-xl tabular-nums">{formatWan(DEAL.amount)}</dd></div>
            <div><dt className="text-muted-foreground">按概率折算</dt><dd data-forecast={forecast(s.stageId)} className="font-numeric text-xl tabular-nums">{formatWan(forecast(s.stageId))}</dd></div>
            <div><dt className="text-muted-foreground">预计签约</dt><dd className="text-xl">{DEAL.closeDate}</dd></div>
          </dl>
        </div>

        <ol aria-label="商机阶段" data-deal-stage={s.stageId} className="mt-7 grid grid-cols-1 gap-1 @2xl:grid-cols-5">
          {STAGES.map((x, i) => {
            const passed = i < current
            const active = i === current
            return (
              <li key={x.id}>
                <button
                  type="button"
                  aria-current={active ? 'step' : undefined}
                  onClick={() => dispatch({ type: 'stage', id: x.id })}
                  className={`flex min-h-control-lg w-full cursor-pointer items-center justify-between gap-2 border-b-4 px-3 py-2 text-left text-sm transition-colors motion-reduce:transition-none max-md:min-h-touch ${FOCUS} ${
                    active ? 'border-primary bg-primary font-strong text-primary-foreground' : passed ? 'border-primary bg-secondary text-secondary-foreground hover:bg-accent hover:text-accent-foreground' : 'border-border bg-surface-sunken text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                  }`}
                >
                  <span className="flex items-center gap-1.5">{passed && <Check aria-hidden className="size-4" />}{x.label}{passed && <span className="sr-only">，已完成</span>}</span>
                  <span className="font-numeric tabular-nums">{x.probability}%</span>
                </button>
              </li>
            )
          })}
        </ol>
        <p role="status" className="mt-2 min-h-5 text-sm text-muted-foreground">{s.notice || `当前处于“${stage.label}”，由${DEAL.owner}负责`}</p>
      </header>

      <div className="grid grid-cols-1 gap-x-10 gap-y-9 px-5 pt-6 pb-10 @3xl:px-8 @4xl:grid-cols-12">
        <div className="min-w-0 @4xl:col-span-7">
          <form noValidate onSubmit={add} aria-labelledby={`${id}-add`} className="rounded-lg border-(length:--surface-border-width) border-border bg-card p-5 text-card-foreground shadow-sm">
            <h3 id={`${id}-add`} className="text-lg" style={HEADING}>记录跟进</h3>
            <fieldset className="mt-3 flex flex-wrap gap-1.5">
              <legend className="sr-only">跟进方式</legend>
              {LOGGABLE.map(k => {
                const Icon = KINDS[k].icon
                return (
                  <label
                    key={k}
                    className={`inline-flex h-control-md cursor-pointer items-center gap-1.5 rounded-md border px-3 text-sm transition-colors motion-reduce:transition-none max-md:min-h-touch ${FOCUS_WITHIN} ${
                      s.kind === k ? 'border-primary bg-secondary font-strong text-secondary-foreground' : 'border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground'
                    }`}
                  >
                    <input type="radio" name={`${id}-kind`} value={k} checked={s.kind === k} onChange={() => dispatch({ type: 'kind', value: k })} className="sr-only" />
                    <Icon aria-hidden className="size-4" />
                    {KINDS[k].label}
                  </label>
                )
              })}
            </fieldset>
            <label htmlFor={`${id}-body`} className="mt-4 mb-1 block text-sm font-strong">沟通结果</label>
            <textarea
              id={`${id}-body`}
              rows={3}
              value={s.body}
              onChange={e => dispatch({ type: 'body', value: e.target.value })}
              placeholder="对方说了什么，还有什么顾虑？"
              aria-invalid={!!s.error}
              aria-describedby={s.error ? `${id}-error` : undefined}
              className={`w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive ${FOCUS}`}
            />
            {s.error && <p id={`${id}-error`} role="alert" className="mt-1 flex items-center gap-1.5 text-sm text-destructive"><CircleAlert aria-hidden className="size-4 shrink-0" />{s.error}</p>}
            <div className="mt-3 grid grid-cols-1 gap-3 @xl:grid-cols-2">
              {s.kind !== 'note' && (
                <div>
                  <label htmlFor={`${id}-contact`} className="mb-1 block text-sm font-strong">联系人</label>
                  <select id={`${id}-contact`} value={s.contactId} onChange={e => dispatch({ type: 'contact', id: e.target.value })} className={`${FIELD} cursor-pointer`}>
                    {CONTACTS.map(c => <option key={c.id} value={c.id}>{c.name}，{c.title}</option>)}
                  </select>
                </div>
              )}
              <div className={s.kind === 'note' ? '@xl:col-span-2' : ''}>
                <label htmlFor={`${id}-next`} className="mb-1 block text-sm font-strong">下一步 <span className="text-muted-foreground">选填</span></label>
                <input id={`${id}-next`} type="text" value={s.nextDraft} onChange={e => dispatch({ type: 'next-draft', value: e.target.value })} className={FIELD} />
              </div>
            </div>
            <button type="submit" className={`mt-4 h-control-md cursor-pointer rounded-md bg-primary px-5 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>保存记录</button>
          </form>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg" style={HEADING}>跟进时间线</h3>
            <label className="inline-flex items-center gap-2 text-sm">
              <span className="shrink-0 text-muted-foreground">显示</span>
              <select value={s.filter} onChange={e => dispatch({ type: 'filter', value: e.target.value as DealState['filter'] })} className={`${FIELD} cursor-pointer`}>
                <option value="all">全部记录</option>
                {LOGGABLE.map(k => <option key={k} value={k}>只看{KINDS[k].label}</option>)}
              </select>
            </label>
          </div>
          {activities.length === 0 ? (
            <p className="mt-4 border-t border-border py-8 text-sm text-muted-foreground">还没有{s.filter === 'all' ? '' : KINDS[s.filter].label}记录，可以在上方添加。</p>
          ) : (
            <ol aria-label="跟进记录" className="mt-4">
              {activities.map((x, i) => {
                const Icon = KINDS[x.kind].icon
                const contact = CONTACTS.find(c => c.id === x.contactId)
                return (
                  <li key={x.id} data-activity={x.kind} className="relative flex gap-4 pb-6 last:pb-0">
                    {i < activities.length - 1 && <span aria-hidden className="absolute top-9 bottom-0 left-4 w-px bg-border" />}
                    <span aria-hidden className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full ${x.kind === 'stage' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}><Icon className="size-4" /></span>
                    <div className="min-w-0 flex-1 pt-1">
                      <p className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
                        <span className="font-strong">{x.kind === 'stage' ? x.body : `${KINDS[x.kind].label}${contact ? `，${contact.name}` : ''}`}</span>
                        <span className="text-muted-foreground">{x.when}</span>
                      </p>
                      {x.kind !== 'stage' && <p className="mt-1 max-w-prose text-sm break-words">{x.body}</p>}
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </div>

        <aside aria-label="下一步与联系人" className="min-w-0 @4xl:col-span-5">
          <div className="border-l-4 border-primary py-1 pl-4">
            <h3 className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarClock aria-hidden className="size-4" />下一步</h3>
            <p data-next-step className="mt-1 text-lg break-words" style={HEADING}>{s.nextStep}</p>
          </div>

          <h3 className="mt-8 text-lg" style={HEADING}>联系人</h3>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {contacts.map(c => {
              const primary = c.id === s.primaryId
              return (
                <li key={c.id} data-contact={c.id} className="py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-x-2 text-base font-strong">
                        {c.name}
                        {primary && <span className="inline-flex items-center gap-1 text-sm text-primary"><Star aria-hidden className="size-3.5 fill-primary" />主要联系人</span>}
                      </p>
                      <p className="text-sm text-muted-foreground">{c.title}，负责{c.role === '决策人' ? '最终决策' : c.role}</p>
                    </div>
                    {!primary && (
                      <button type="button" onClick={() => dispatch({ type: 'primary', id: c.id })} className={`h-control-sm shrink-0 cursor-pointer rounded-md border border-input bg-background px-2.5 text-sm text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
                        设为主要<span className="sr-only">联系人：{c.name}</span>
                      </button>
                    )}
                  </div>
                  <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                    <a href={`tel:${c.phone.replaceAll(' ', '')}`} className={`inline-flex items-center gap-1.5 rounded-sm font-numeric tabular-nums underline-offset-4 hover:underline max-md:min-h-touch ${FOCUS}`}><Phone aria-hidden className="size-4" />{c.phone}</a>
                    <a href={`mailto:${c.email}`} className={`inline-flex items-center gap-1.5 rounded-sm underline-offset-4 hover:underline max-md:min-h-touch ${FOCUS}`}><Mail aria-hidden className="size-4" />{c.email}</a>
                  </p>
                </li>
              )
            })}
          </ul>
        </aside>
      </div>
    </section>
  )
}
