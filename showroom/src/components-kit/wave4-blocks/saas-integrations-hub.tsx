import { useId, useReducer, type FormEvent } from 'react'
import { Blocks, Check, CircleAlert, Plug, Search, Settings2, Unplug } from 'lucide-react'

export type IntegrationCategory = 'messaging' | 'devtools' | 'analytics' | 'support'
export type SyncFrequency = 'realtime' | '15m' | 'hourly'

export type IntegrationItem = {
  id: string
  name: string
  vendor: string
  category: IntegrationCategory
  summary: string
  connected: boolean
  lastSync: string
  webhookUrl: string
  frequency: SyncFrequency
  events: string[]
}

export const CATEGORY_OPTIONS: { id: 'all' | IntegrationCategory; label: string }[] = [
  { id: 'all', label: '全部应用' },
  { id: 'messaging', label: '消息协作' },
  { id: 'devtools', label: '代码研发' },
  { id: 'analytics', label: '数据监控' },
  { id: 'support', label: '客户支持' }
]

export const AVAILABLE_EVENTS: { id: string; label: string }[] = [
  { id: 'release.published', label: '版本发布' },
  { id: 'alert.triggered', label: '异常告警' },
  { id: 'ticket.escalated', label: '工单升级' },
  { id: 'billing.settled', label: '账单结算' }
]

const CATEGORY_LABELS: Record<IntegrationCategory, string> = {
  messaging: '消息协作',
  devtools: '代码研发',
  analytics: '数据监控',
  support: '客户支持'
}

export const INITIAL_INTEGRATIONS: IntegrationItem[] = [
  {
    id: 'int-feishu',
    name: '飞书协作机器人',
    vendor: 'Lark Workspace',
    category: 'messaging',
    summary: '将构建门禁结果、值班告警与工单升级实时推送到研发群卡片。',
    connected: true,
    lastSync: '2 分钟前',
    webhookUrl: 'https://open.feishu.cn/open-apis/bot/v2/hook/hub-ops',
    frequency: 'realtime',
    events: ['release.published', 'alert.triggered']
  },
  {
    id: 'int-github',
    name: 'GitHub Actions',
    vendor: 'GitHub',
    category: 'devtools',
    summary: '同步拉取请求检查状态，自动回写令牌锁文件校验报告。',
    connected: true,
    lastSync: '6 分钟前',
    webhookUrl: 'https://api.github.com/repos/rockwork/hub/dispatches',
    frequency: 'realtime',
    events: ['release.published']
  },
  {
    id: 'int-linear',
    name: 'Linear 缺陷追踪',
    vendor: 'Linear',
    category: 'devtools',
    summary: '将高优先级阻塞单与线上回归缺陷双向关联至冲刺看板。',
    connected: false,
    lastSync: '未连接',
    webhookUrl: 'https://api.linear.app/graphql/hooks/team-ui',
    frequency: '15m',
    events: ['alert.triggered', 'ticket.escalated']
  },
  {
    id: 'int-posthog',
    name: 'PostHog 埋点分析',
    vendor: 'PostHog',
    category: 'analytics',
    summary: '回流核心功能转化漏斗与灰度实验留存曲线，驱动版本决策。',
    connected: true,
    lastSync: '14 分钟前',
    webhookUrl: 'https://app.posthog.com/api/projects/42/capture',
    frequency: '15m',
    events: ['release.published', 'billing.settled']
  },
  {
    id: 'int-zendesk',
    name: 'Zendesk 客服工单',
    vendor: 'Zendesk',
    category: 'support',
    summary: '同步企业客户 SLA 工单状态，自动附带工作区配置快照。',
    connected: false,
    lastSync: '未连接',
    webhookUrl: 'https://rockwork.zendesk.com/api/v2/webhooks/sync',
    frequency: 'hourly',
    events: ['ticket.escalated']
  },
  {
    id: 'int-pagerduty',
    name: 'PagerDuty 值班排程',
    vendor: 'PagerDuty',
    category: 'analytics',
    summary: '当核心链路可用性跌破阈值时自动触发值班工程师电话升级。',
    connected: false,
    lastSync: '未连接',
    webhookUrl: 'https://events.pagerduty.com/v2/enqueue',
    frequency: 'realtime',
    events: ['alert.triggered']
  }
]

export type IntegrationsState = {
  items: IntegrationItem[]
  category: 'all' | IntegrationCategory
  query: string
  onlyConnected: boolean
  selectedId: string
  draftWebhook: string
  draftFrequency: SyncFrequency
  draftEvents: string[]
  configError: string
  notice: string
}

export type IntegrationsAction =
  | { type: 'category'; value: 'all' | IntegrationCategory }
  | { type: 'query'; value: string }
  | { type: 'toggle-only-connected' }
  | { type: 'toggle-connection'; id: string }
  | { type: 'select'; id: string }
  | { type: 'draft-webhook'; value: string }
  | { type: 'draft-frequency'; value: SyncFrequency }
  | { type: 'toggle-event'; eventId: string }
  | { type: 'save-config' }
  | { type: 'reset-filters' }

const firstItem = INITIAL_INTEGRATIONS[0]

export const initialIntegrationsState: IntegrationsState = {
  items: INITIAL_INTEGRATIONS,
  category: 'all',
  query: '',
  onlyConnected: false,
  selectedId: firstItem.id,
  draftWebhook: firstItem.webhookUrl,
  draftFrequency: firstItem.frequency,
  draftEvents: [...firstItem.events],
  configError: '',
  notice: ''
}

export function filterIntegrations(
  items: IntegrationItem[],
  category: 'all' | IntegrationCategory,
  query: string,
  onlyConnected: boolean
) {
  const q = query.trim().toLowerCase()
  return items.filter(item => {
    if (category !== 'all' && item.category !== category) return false
    if (onlyConnected && !item.connected) return false
    if (!q) return true
    return (
      item.name.toLowerCase().includes(q) ||
      item.vendor.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q)
    )
  })
}

export function countConnected(items: IntegrationItem[]) {
  return items.filter(item => item.connected).length
}

export function integrationsReducer(s: IntegrationsState, a: IntegrationsAction): IntegrationsState {
  switch (a.type) {
    case 'category':
      return { ...s, category: a.value }
    case 'query':
      return { ...s, query: a.value }
    case 'toggle-only-connected':
      return { ...s, onlyConnected: !s.onlyConnected }
    case 'reset-filters':
      return { ...s, category: 'all', query: '', onlyConnected: false, notice: '已重置集成市场筛选条件' }
    case 'select': {
      const target = s.items.find(item => item.id === a.id)
      if (!target) return s
      return {
        ...s,
        selectedId: target.id,
        draftWebhook: target.webhookUrl,
        draftFrequency: target.frequency,
        draftEvents: [...target.events],
        configError: '',
        notice: `正在查看「${target.name}」的连接配置`
      }
    }
    case 'toggle-connection': {
      const target = s.items.find(item => item.id === a.id)
      if (!target) return s
      const connected = !target.connected
      return {
        ...s,
        items: s.items.map(item =>
          item.id === a.id ? { ...item, connected, lastSync: connected ? '刚刚同步' : '已断开' } : item
        ),
        notice: connected ? `已连接「${target.name}」并启动事件同步` : `已断开「${target.name}」的连接`
      }
    }
    case 'draft-webhook':
      return { ...s, draftWebhook: a.value, configError: '' }
    case 'draft-frequency':
      return { ...s, draftFrequency: a.value }
    case 'toggle-event': {
      const exists = s.draftEvents.includes(a.eventId)
      const draftEvents = exists ? s.draftEvents.filter(e => e !== a.eventId) : [...s.draftEvents, a.eventId]
      return { ...s, draftEvents, configError: '' }
    }
    case 'save-config': {
      const webhook = s.draftWebhook.trim()
      if (!webhook.startsWith('https://')) {
        return { ...s, configError: '回调地址必须以 https:// 开头' }
      }
      if (s.draftEvents.length === 0) {
        return { ...s, configError: '至少保留一项订阅事件' }
      }
      const target = s.items.find(item => item.id === s.selectedId)
      if (!target) return s
      return {
        ...s,
        items: s.items.map(item =>
          item.id === s.selectedId
            ? {
                ...item,
                connected: true,
                lastSync: '刚刚更新',
                webhookUrl: webhook,
                frequency: s.draftFrequency,
                events: [...s.draftEvents]
              }
            : item
        ),
        configError: '',
        notice: `已保存「${target.name}」的连接配置（${s.draftEvents.length} 项事件订阅）`
      }
    }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function SaasIntegrationsHub({ defaultState = initialIntegrationsState }: { defaultState?: IntegrationsState }) {
  const id = useId()
  const [s, dispatch] = useReducer(integrationsReducer, defaultState)
  const visible = filterIntegrations(s.items, s.category, s.query, s.onlyConnected)
  const selected = s.items.find(item => item.id === s.selectedId) ?? s.items[0]
  const connectedCount = countConnected(s.items)

  const handleSave = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'save-config' })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8 @3xl:py-10">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <h2 id={`${id}-title`} className="flex items-center gap-2 text-2xl" style={HEADING}>
              <Blocks aria-hidden className="size-icon shrink-0 text-primary" />
              SaaS 集成应用市场
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              将消息通知、代码仓库、监控埋点与客服系统接入统一事件总线。
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-lg border-(length:--surface-border-width) border-border bg-card px-4 py-2.5 text-card-foreground">
            <span className="text-xs text-muted-foreground">已连接应用</span>
            <span className="font-numeric text-lg font-strong tabular-nums text-foreground" data-connected-count>
              {connectedCount} / {s.items.length}
            </span>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 @3xl:flex-row @3xl:items-center @3xl:justify-between">
          <fieldset>
            <legend className="sr-only">按应用分类筛选</legend>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_OPTIONS.map(cat => (
                <label
                  key={cat.id}
                  className={`inline-flex h-control-sm cursor-pointer items-center rounded-md border px-3 text-xs font-strong transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring motion-reduce:transition-none max-md:min-h-touch ${
                    s.category === cat.id
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-card-foreground hover:bg-accent hover:text-accent-foreground'
                  }`}
                >
                  <input
                    type="radio"
                    name={`${id}-category`}
                    value={cat.id}
                    checked={s.category === cat.id}
                    onChange={() => dispatch({ type: 'category', value: cat.id })}
                    className="sr-only"
                  />
                  {cat.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-48 flex-1 @3xl:flex-none">
              <label htmlFor={`${id}-search`} className="sr-only">搜索集成应用</label>
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id={`${id}-search`}
                type="search"
                value={s.query}
                onChange={e => dispatch({ type: 'query', value: e.target.value })}
                placeholder="搜索应用名或功能"
                className={`h-control-md w-full rounded-md border border-input bg-background pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground max-md:min-h-touch ${FOCUS}`}
              />
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={s.onlyConnected}
                onChange={() => dispatch({ type: 'toggle-only-connected' })}
                className={`size-4 cursor-pointer accent-primary ${FOCUS}`}
              />
              仅看已连接
            </label>
          </div>
        </div>

        <p role="status" className="mt-3 min-h-5 text-sm text-muted-foreground">
          {s.notice || `当前展示 ${visible.length} 款集成应用。`}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-6 @4xl:grid-cols-12">
          <div className="@4xl:col-span-7 @5xl:col-span-8">
            {visible.length === 0 ? (
              <div className="rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-8 text-center">
                <p className="text-sm font-strong text-foreground">未找到匹配的集成应用</p>
                <p className="mt-1 text-xs text-muted-foreground">尝试更换关键词，或清空分类与连接状态过滤。</p>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'reset-filters' })}
                  className={`mt-4 inline-flex h-control-sm cursor-pointer items-center rounded-md border border-input bg-background px-3.5 text-xs font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                >
                  重置筛选条件
                </button>
              </div>
            ) : (
              <ul className="grid grid-cols-1 gap-4 @2xl:grid-cols-2" aria-label="集成应用列表">
                {visible.map(item => {
                  const isSelected = item.id === selected.id
                  return (
                    <li
                      key={item.id}
                      data-integration-id={item.id}
                      className={`flex flex-col justify-between rounded-xl border-(length:--surface-border-width) bg-card p-4 text-card-foreground transition-colors motion-reduce:transition-none ${
                        isSelected ? 'border-primary' : 'border-border'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-strong text-foreground">{item.name}</h3>
                              <span className="rounded-sm bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">
                                {CATEGORY_LABELS[item.category]}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">{item.vendor}</p>
                          </div>
                          <span
                            className={`shrink-0 rounded-sm px-2 py-0.5 text-xs font-strong ${
                              item.connected
                                ? 'bg-success text-success-foreground'
                                : 'bg-muted text-muted-foreground'
                            }`}
                          >
                            {item.connected ? '已连接' : '未连接'}
                          </span>
                        </div>

                        <p className="mt-3 text-sm text-muted-foreground">{item.summary}</p>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-strong text-foreground">
                          <input
                            type="checkbox"
                            role="switch"
                            checked={item.connected}
                            onChange={() => dispatch({ type: 'toggle-connection', id: item.id })}
                            className={`size-4 cursor-pointer accent-primary ${FOCUS}`}
                          />
                          {item.connected ? '同步开启' : '启用连接'}
                        </label>

                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => dispatch({ type: 'select', id: item.id })}
                          className={`inline-flex h-control-sm cursor-pointer items-center gap-1 rounded-md border px-2.5 text-xs font-strong transition-colors motion-reduce:transition-none max-md:min-h-touch ${
                            isSelected
                              ? 'border-primary bg-secondary text-secondary-foreground'
                              : 'border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground'
                          } ${FOCUS}`}
                        >
                          <Settings2 aria-hidden className="size-3.5" />
                          {isSelected ? '配置中' : '配置连接'}
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <aside
            aria-label="连接配置面板"
            data-config-panel={selected.id}
            className="rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-5 @4xl:col-span-5 @5xl:col-span-4"
          >
            <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
              <div>
                <h3 className="text-lg" style={HEADING}>{selected.name}</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  最近状态：{selected.lastSync} · {selected.connected ? '已接入工作区' : '尚未启用'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => dispatch({ type: 'toggle-connection', id: selected.id })}
                className={`inline-flex h-control-sm shrink-0 cursor-pointer items-center gap-1 rounded-md border border-input bg-background px-2.5 text-xs font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
              >
                {selected.connected ? <Unplug aria-hidden className="size-3.5" /> : <Plug aria-hidden className="size-3.5" />}
                {selected.connected ? '断开' : '连接'}
              </button>
            </div>

            <form noValidate onSubmit={handleSave} className="mt-4 flex flex-col gap-4">
              <div>
                <label htmlFor={`${id}-webhook`} className="mb-1.5 block text-sm font-strong">
                  Webhook 回调地址
                </label>
                <input
                  id={`${id}-webhook`}
                  type="url"
                  value={s.draftWebhook}
                  onChange={e => dispatch({ type: 'draft-webhook', value: e.target.value })}
                  aria-invalid={!!s.configError}
                  aria-describedby={`${id}-config-note`}
                  className={`h-control-md w-full rounded-md border border-input bg-background px-3 font-mono text-xs text-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`}
                />
              </div>

              <div>
                <label htmlFor={`${id}-frequency`} className="mb-1.5 block text-sm font-strong">
                  数据同步频率
                </label>
                <select
                  id={`${id}-frequency`}
                  value={s.draftFrequency}
                  onChange={e => dispatch({ type: 'draft-frequency', value: e.target.value as SyncFrequency })}
                  className={`h-control-md w-full cursor-pointer rounded-md border border-input bg-background px-3 text-sm text-foreground max-md:min-h-touch ${FOCUS}`}
                >
                  <option value="realtime">实时推送（事件驱动）</option>
                  <option value="15m">每 15 分钟增量拉取</option>
                  <option value="hourly">每小时批量汇总</option>
                </select>
              </div>

              <fieldset>
                <legend className="text-sm font-strong">订阅事件类型</legend>
                <div className="mt-2 flex flex-col gap-2">
                  {AVAILABLE_EVENTS.map(ev => (
                    <label key={ev.id} className="inline-flex cursor-pointer items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-2 text-xs text-card-foreground">
                      <span className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={s.draftEvents.includes(ev.id)}
                          onChange={() => dispatch({ type: 'toggle-event', eventId: ev.id })}
                          className={`size-4 cursor-pointer accent-primary ${FOCUS}`}
                        />
                        <span className="font-strong">{ev.label}</span>
                      </span>
                      <span className="font-mono text-muted-foreground">{ev.id}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <p
                id={`${id}-config-note`}
                role={s.configError ? 'alert' : undefined}
                className={`flex items-center gap-1.5 text-xs ${s.configError ? 'text-destructive' : 'text-muted-foreground'}`}
              >
                {s.configError && <CircleAlert aria-hidden className="size-3.5 shrink-0" />}
                {s.configError || '保存后立即向目标端点发送一次签名连通性校验。'}
              </p>

              <button
                type="submit"
                className={`inline-flex h-control-md w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
              >
                <Check aria-hidden className="size-4" />
                保存连接配置
              </button>
            </form>
          </aside>
        </div>
      </div>
    </section>
  )
}
