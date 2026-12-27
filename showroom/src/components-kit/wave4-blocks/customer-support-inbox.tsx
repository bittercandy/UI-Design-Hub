import { useId, useReducer, type FormEvent } from 'react'
import { CheckCircle2, CircleAlert, Clock, Inbox, Search, Send, Sparkles } from 'lucide-react'

export type TicketStatus = 'open' | 'pending' | 'resolved'
export type TicketPriority = 'urgent' | 'high' | 'normal'

export type TicketMessage = {
  id: string
  author: string
  role: 'customer' | 'agent' | 'system'
  internal?: boolean
  body: string
  time: string
}

export type SupportTicket = {
  id: string
  subject: string
  customer: string
  company: string
  status: TicketStatus
  priority: TicketPriority
  slaLabel: string
  messages: TicketMessage[]
}

export const QUICK_REPLIES: { id: string; label: string; text: string }[] = [
  {
    id: 'qr-ack',
    label: '确认排查中',
    text: '您好，已定位到相关日志并复现现场，我们正在核查令牌导出管线，预计 20 分钟内同步进展。'
  },
  {
    id: 'qr-fix',
    label: '已提供修复步骤',
    text: '已在当前工作区重新同步主题映射文件，请拉取最新锁定快照并再次执行校验命令确认恢复。'
  },
  {
    id: 'qr-close',
    label: '确认解决并回访',
    text: '感谢反馈，若线上验证无异常我们将关闭此工单；后续有新问题可随时直接回复重开。'
  }
]

export const INITIAL_TICKETS: SupportTicket[] = [
  {
    id: 'TK-4092',
    subject: '企业 SSO 回调后成员角色未自动继承',
    customer: '陈思源',
    company: '星图智造',
    status: 'open',
    priority: 'urgent',
    slaLabel: '剩余 18 分钟',
    messages: [
      {
        id: 'msg-1',
        author: '陈思源',
        role: 'customer',
        body: '我们在启用 SAML 同步后，新入职的前端同事首次登录默认落到了只读角色，无法在测试环境导出锁文件。',
        time: '14:12'
      },
      {
        id: 'msg-2',
        author: '值班支持 · 林知夏',
        role: 'agent',
        body: '收到，请确认身份提供商返回的 group 属性名是否为 workspace_role，我正在核查同步日志。',
        time: '14:16'
      }
    ]
  },
  {
    id: 'TK-4089',
    subject: '账单导出 PDF 中纳税人识别号缺失',
    customer: '苏明慧',
    company: '远景云财税',
    status: 'pending',
    priority: 'high',
    slaLabel: '剩余 1 小时',
    messages: [
      {
        id: 'msg-3',
        author: '苏明慧',
        role: 'customer',
        body: '昨天修改了企业开票抬头，但今天重新下载 12 月账单凭证仍显示旧的识别号。',
        time: '11:30'
      },
      {
        id: 'msg-4',
        author: '系统记录',
        role: 'system',
        body: '已将工单状态流转为「处理中」，等待财务模板缓存刷新。',
        time: '11:45'
      }
    ]
  },
  {
    id: 'TK-4084',
    subject: '咨询多区域私有化部署的镜像拉取白名单',
    customer: '陆文博',
    company: '恒川数据',
    status: 'resolved',
    priority: 'normal',
    slaLabel: '已达标',
    messages: [
      {
        id: 'msg-5',
        author: '陆文博',
        role: 'customer',
        body: '请问私有化部署需要放行哪几个只读镜像域名？',
        time: '昨天 16:08'
      },
      {
        id: 'msg-6',
        author: '值班支持 · 顾明远',
        role: 'agent',
        body: '已发送完整的离线镜像校验清单与出口白名单列表，验收通过后随时告知。',
        time: '昨天 16:22'
      }
    ]
  }
]

const STATUS_META: Record<TicketStatus, { label: string; tone: string }> = {
  open: { label: '待处理', tone: 'bg-warning text-warning-foreground' },
  pending: { label: '处理中', tone: 'bg-info text-info-foreground' },
  resolved: { label: '已解决', tone: 'bg-success text-success-foreground' }
}

const PRIORITY_META: Record<TicketPriority, { label: string; tone: string }> = {
  urgent: { label: '紧急', tone: 'bg-destructive text-destructive-foreground' },
  high: { label: '高优先', tone: 'bg-secondary text-secondary-foreground' },
  normal: { label: '常规', tone: 'bg-muted text-muted-foreground' }
}

export type SupportInboxState = {
  tickets: SupportTicket[]
  statusFilter: 'all' | TicketStatus
  query: string
  activeTicketId: string
  draftReply: string
  internalNote: boolean
  replyError: string
  notice: string
}

export type SupportInboxAction =
  | { type: 'filter'; value: 'all' | TicketStatus }
  | { type: 'query'; value: string }
  | { type: 'select'; id: string }
  | { type: 'set-status'; status: TicketStatus }
  | { type: 'insert-quick-reply'; text: string }
  | { type: 'draft-reply'; value: string }
  | { type: 'toggle-internal' }
  | { type: 'send-reply' }

export const initialSupportInboxState: SupportInboxState = {
  tickets: INITIAL_TICKETS,
  statusFilter: 'all',
  query: '',
  activeTicketId: INITIAL_TICKETS[0].id,
  draftReply: '',
  internalNote: false,
  replyError: '',
  notice: ''
}

export function filterTickets(tickets: SupportTicket[], status: 'all' | TicketStatus, query: string) {
  const q = query.trim().toLowerCase()
  return tickets.filter(t => {
    if (status !== 'all' && t.status !== status) return false
    if (!q) return true
    return (
      t.id.toLowerCase().includes(q) ||
      t.subject.toLowerCase().includes(q) ||
      t.customer.toLowerCase().includes(q) ||
      t.company.toLowerCase().includes(q)
    )
  })
}

export function ticketCounts(tickets: SupportTicket[]) {
  return {
    all: tickets.length,
    open: tickets.filter(t => t.status === 'open').length,
    pending: tickets.filter(t => t.status === 'pending').length,
    resolved: tickets.filter(t => t.status === 'resolved').length
  }
}

export function supportInboxReducer(s: SupportInboxState, a: SupportInboxAction): SupportInboxState {
  switch (a.type) {
    case 'filter':
      return { ...s, statusFilter: a.value }
    case 'query':
      return { ...s, query: a.value }
    case 'select': {
      const target = s.tickets.find(t => t.id === a.id)
      if (!target) return s
      return { ...s, activeTicketId: target.id, replyError: '', notice: `已切换至工单 ${target.id}` }
    }
    case 'set-status': {
      const target = s.tickets.find(t => t.id === s.activeTicketId)
      if (!target || target.status === a.status) return s
      const label = STATUS_META[a.status].label
      const sysMsg: TicketMessage = {
        id: `msg-${target.id}-${target.messages.length + 1}`,
        author: '系统记录',
        role: 'system',
        body: `工单状态已流转为「${label}」。`,
        time: '刚刚'
      }
      return {
        ...s,
        tickets: s.tickets.map(t =>
          t.id === target.id
            ? { ...t, status: a.status, slaLabel: a.status === 'resolved' ? '已达标' : t.slaLabel, messages: [...t.messages, sysMsg] }
            : t
        ),
        notice: `工单 ${target.id} 已标记为「${label}」`
      }
    }
    case 'insert-quick-reply':
      return { ...s, draftReply: a.text, replyError: '', notice: '已填入快捷回复模板' }
    case 'draft-reply':
      return { ...s, draftReply: a.value, replyError: '' }
    case 'toggle-internal':
      return { ...s, internalNote: !s.internalNote }
    case 'send-reply': {
      const body = s.draftReply.trim()
      if (!body) return { ...s, replyError: '请输入回复内容后再发送' }
      const target = s.tickets.find(t => t.id === s.activeTicketId)
      if (!target) return s
      const nextMsg: TicketMessage = {
        id: `msg-${target.id}-${target.messages.length + 1}`,
        author: s.internalNote ? '内部协作者备注' : '值班支持 · 当前坐席',
        role: 'agent',
        internal: s.internalNote,
        body,
        time: '刚刚'
      }
      return {
        ...s,
        tickets: s.tickets.map(t =>
          t.id === target.id
            ? {
                ...t,
                status: !s.internalNote && t.status === 'open' ? 'pending' : t.status,
                messages: [...t.messages, nextMsg]
              }
            : t
        ),
        draftReply: '',
        replyError: '',
        notice: s.internalNote ? `已在工单 ${target.id} 添加内部备注` : `已向 ${target.customer} 发送回复`
      }
    }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function CustomerSupportInbox({ defaultState = initialSupportInboxState }: { defaultState?: SupportInboxState }) {
  const id = useId()
  const [s, dispatch] = useReducer(supportInboxReducer, defaultState)
  const visible = filterTickets(s.tickets, s.statusFilter, s.query)
  const counts = ticketCounts(s.tickets)
  const active = s.tickets.find(t => t.id === s.activeTicketId) ?? s.tickets[0]

  const onSend = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'send-reply' })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8 @3xl:py-10">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <h2 id={`${id}-title`} className="flex items-center gap-2 text-2xl" style={HEADING}>
              <Inbox aria-hidden className="size-icon shrink-0 text-primary" />
              客服工单收件箱
            </h2>
            <p role="status" className="mt-1 min-h-5 text-sm text-muted-foreground">
              {s.notice || `待处理 ${counts.open} 件 · 处理中 ${counts.pending} 件 · 已解决 ${counts.resolved} 件。`}
            </p>
          </div>
          <div className="relative min-w-52">
            <label htmlFor={`${id}-ticket-search`} className="sr-only">搜索工单</label>
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id={`${id}-ticket-search`}
              type="search"
              value={s.query}
              onChange={e => dispatch({ type: 'query', value: e.target.value })}
              placeholder="搜索编号、客户或标题"
              className={`h-control-md w-full rounded-md border border-input bg-background pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground max-md:min-h-touch ${FOCUS}`}
            />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 @4xl:grid-cols-12">
          <div className="rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-4 @4xl:col-span-5">
            <fieldset>
              <legend className="sr-only">按状态筛选工单</legend>
              <div className="flex flex-wrap gap-1.5">
                {([
                  ['all', `全部 (${counts.all})`],
                  ['open', `待处理 (${counts.open})`],
                  ['pending', `处理中 (${counts.pending})`],
                  ['resolved', `已解决 (${counts.resolved})`]
                ] as const).map(([val, label]) => (
                  <label
                    key={val}
                    className={`inline-flex h-control-sm cursor-pointer items-center rounded-md px-2.5 text-xs font-strong transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring motion-reduce:transition-none max-md:min-h-touch ${
                      s.statusFilter === val
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`${id}-status-filter`}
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

            {visible.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">暂无符合当前筛选条件的工单。</p>
            ) : (
              <ul className="mt-4 flex flex-col gap-2.5" aria-label="工单列表">
                {visible.map(ticket => {
                  const selected = ticket.id === active.id
                  const st = STATUS_META[ticket.status]
                  const pr = PRIORITY_META[ticket.priority]
                  return (
                    <li key={ticket.id} data-ticket-id={ticket.id}>
                      <button
                        type="button"
                        aria-current={selected ? 'true' : undefined}
                        onClick={() => dispatch({ type: 'select', id: ticket.id })}
                        className={`w-full cursor-pointer rounded-lg border-(length:--surface-border-width) p-3.5 text-left transition-colors motion-reduce:transition-none ${
                          selected
                            ? 'border-primary bg-card text-card-foreground'
                            : 'border-border bg-background text-foreground hover:bg-accent hover:text-accent-foreground'
                        } ${FOCUS}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-strong text-muted-foreground">{ticket.id}</span>
                          <span className="flex items-center gap-1.5">
                            <span className={`rounded-sm px-1.5 py-0.5 font-strong ${pr.tone}`}>{pr.label}</span>
                            <span className={`rounded-sm px-1.5 py-0.5 font-strong ${st.tone}`}>{st.label}</span>
                          </span>
                        </div>
                        <p className="mt-2 text-sm font-strong text-foreground">{ticket.subject}</p>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                          <span>{ticket.customer} · {ticket.company}</span>
                          <span className="inline-flex items-center gap-1 font-numeric tabular-nums">
                            <Clock aria-hidden className="size-3.5" />
                            {ticket.slaLabel}
                          </span>
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div
            data-active-ticket={active.id}
            className="flex flex-col justify-between rounded-xl border-(length:--surface-border-width) border-border bg-card p-5 text-card-foreground @4xl:col-span-7"
          >
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">{active.id}</span>
                    <span className={`rounded-sm px-2 py-0.5 text-xs font-strong ${STATUS_META[active.status].tone}`}>
                      {STATUS_META[active.status].label}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-lg" style={HEADING}>{active.subject}</h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    联系人：{active.customer}（{active.company}） · SLA：{active.slaLabel}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5" role="group" aria-label="工单状态流转">
                  {([
                    ['open', '标为待处理'],
                    ['pending', '转为处理中'],
                    ['resolved', '标记已解决']
                  ] as const).map(([statusVal, label]) => (
                    <button
                      key={statusVal}
                      type="button"
                      aria-pressed={active.status === statusVal}
                      onClick={() => dispatch({ type: 'set-status', status: statusVal })}
                      className={`inline-flex h-control-sm cursor-pointer items-center gap-1 rounded-md border px-2.5 text-xs font-strong transition-colors motion-reduce:transition-none max-md:min-h-touch ${
                        active.status === statusVal
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground'
                      } ${FOCUS}`}
                    >
                      {statusVal === 'resolved' && <CheckCircle2 aria-hidden className="size-3.5" />}
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <ol className="mt-4 flex flex-col gap-3" aria-label="工单对话记录">
                {active.messages.map(msg => (
                  <li
                    key={msg.id}
                    data-message-id={msg.id}
                    className={`rounded-lg border-(length:--surface-border-width) p-3.5 text-sm ${
                      msg.role === 'system'
                        ? 'border-border bg-muted text-muted-foreground'
                        : msg.internal
                          ? 'border-warning bg-surface-sunken text-foreground'
                          : msg.role === 'customer'
                            ? 'border-border bg-surface-sunken text-foreground'
                            : 'border-primary bg-background text-foreground'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-strong text-foreground">
                        {msg.author}
                        {msg.internal && (
                          <span className="ml-2 rounded-sm bg-warning px-1.5 py-0.5 text-warning-foreground">仅内部可见</span>
                        )}
                      </span>
                      <span className="font-numeric text-muted-foreground tabular-nums">{msg.time}</span>
                    </div>
                    <p className="mt-1.5 leading-relaxed">{msg.body}</p>
                  </li>
                ))}
              </ol>
            </div>

            <form noValidate onSubmit={onSend} className="mt-5 border-t border-border pt-4">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-xs font-strong text-muted-foreground">
                  <Sparkles aria-hidden className="size-3.5" />
                  快捷回复：
                </span>
                {QUICK_REPLIES.map(qr => (
                  <button
                    key={qr.id}
                    type="button"
                    onClick={() => dispatch({ type: 'insert-quick-reply', text: qr.text })}
                    className={`inline-flex h-control-sm cursor-pointer items-center rounded-md border border-border bg-surface-sunken px-2.5 text-xs text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                  >
                    {qr.label}
                  </button>
                ))}
              </div>

              <div className="mt-3">
                <label htmlFor={`${id}-reply-body`} className="sr-only">工单回复内容</label>
                <textarea
                  id={`${id}-reply-body`}
                  rows={3}
                  value={s.draftReply}
                  onChange={e => dispatch({ type: 'draft-reply', value: e.target.value })}
                  aria-invalid={!!s.replyError}
                  aria-describedby={`${id}-reply-note`}
                  placeholder={s.internalNote ? '记录仅协作者可见的排查备注…' : '输入给客户的回复内容…'}
                  className={`w-full rounded-md border border-input bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive ${FOCUS}`}
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-strong text-foreground">
                  <input
                    type="checkbox"
                    checked={s.internalNote}
                    onChange={() => dispatch({ type: 'toggle-internal' })}
                    className={`size-4 cursor-pointer accent-primary ${FOCUS}`}
                  />
                  作为内部备注（不通知客户）
                </label>

                <button
                  type="submit"
                  className={`inline-flex h-control-md cursor-pointer items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                >
                  <Send aria-hidden className="size-4" />
                  {s.internalNote ? '添加备注' : '发送回复'}
                </button>
              </div>

              <p
                id={`${id}-reply-note`}
                role={s.replyError ? 'alert' : undefined}
                className={`mt-2 flex items-center gap-1.5 text-xs ${s.replyError ? 'text-destructive' : 'text-muted-foreground'}`}
              >
                {s.replyError && <CircleAlert aria-hidden className="size-3.5 shrink-0" />}
                {s.replyError || '向待处理工单发送客户回复后，状态会自动流转为处理中。'}
              </p>
            </form>
          </div>
        </div>
      </div>
    </section>
  )
}
