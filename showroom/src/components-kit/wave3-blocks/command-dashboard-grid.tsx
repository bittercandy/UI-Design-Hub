import { useId, useReducer, type FormEvent } from 'react'
import { Activity, ArrowDownRight, ArrowUpRight, CircleAlert, FileDown, Plus, RefreshCw, Rocket } from 'lucide-react'

export type TimeRange = 'today' | '7d' | '30d'
export type ActivityKind = 'deploy' | 'alert' | 'collab'

export type KpiCard = {
  id: string
  label: string
  value: string
  trend: string
  positive: boolean
}

export type ActivityItem = {
  id: string
  kind: ActivityKind
  actor: string
  summary: string
  time: string
}

export type TodoItem = {
  id: string
  title: string
  priority: 'high' | 'normal'
  done: boolean
}

export const KPI_BY_RANGE: Record<TimeRange, KpiCard[]> = {
  today: [
    { id: 'deploys', label: '今日发布次数', value: '14', trend: '较昨日上升 16%', positive: true },
    { id: 'pass-rate', label: '门禁一次通过率', value: '98.4%', trend: '较昨日上升 1.2%', positive: true },
    { id: 'mttr', label: '平均恢复耗时', value: '11 分钟', trend: '较昨日缩短 4 分钟', positive: true },
    { id: 'open-issues', label: '待处理阻塞项', value: '2', trend: '较昨日增加 1 项', positive: false }
  ],
  '7d': [
    { id: 'deploys', label: '近 7 天发布', value: '89', trend: '环比上升 9%', positive: true },
    { id: 'pass-rate', label: '门禁一次通过率', value: '97.8%', trend: '环比上升 0.6%', positive: true },
    { id: 'mttr', label: '平均恢复耗时', value: '14 分钟', trend: '环比缩短 2 分钟', positive: true },
    { id: 'open-issues', label: '待处理阻塞项', value: '5', trend: '环比减少 3 项', positive: true }
  ],
  '30d': [
    { id: 'deploys', label: '近 30 天发布', value: '362', trend: '环比上升 21%', positive: true },
    { id: 'pass-rate', label: '门禁一次通过率', value: '97.1%', trend: '环比上升 2.4%', positive: true },
    { id: 'mttr', label: '平均恢复耗时', value: '16 分钟', trend: '环比缩短 5 分钟', positive: true },
    { id: 'open-issues', label: '待处理阻塞项', value: '9', trend: '环比减少 6 项', positive: true }
  ]
}

export const INITIAL_ACTIVITIES: ActivityItem[] = [
  { id: 'act-1', kind: 'deploy', actor: '顾明远', summary: '合并 showroom-wave3 分支并完成预发环境构建', time: '4 分钟前' },
  { id: 'act-2', kind: 'alert', actor: '监控守护', summary: '华东边缘节点 P99 延迟短时升至 320ms，已自动恢复', time: '22 分钟前' },
  { id: 'act-3', kind: 'collab', actor: '林知夏', summary: '批准了「账单与发票中心」的新增对比度校验记录', time: '1 小时前' },
  { id: 'act-4', kind: 'deploy', actor: '沈清禾', summary: '导出 20 套主题预设令牌锁文件至主分支', time: '3 小时前' }
]

export const INITIAL_TODOS: TodoItem[] = [
  { id: 't-1', title: '确认 Wave 3 区块的无障碍键盘焦点顺序', priority: 'high', done: false },
  { id: 't-2', title: '核对 12 月账单配额告警阈值', priority: 'normal', done: false },
  { id: 't-3', title: '清理已合并的临时 worktree 依赖缓存', priority: 'normal', done: true }
]

const KIND_META: Record<ActivityKind, { label: string; tone: string }> = {
  deploy: { label: '发布', tone: 'bg-secondary text-secondary-foreground' },
  alert: { label: '告警', tone: 'bg-warning text-warning-foreground' },
  collab: { label: '协作', tone: 'bg-info text-info-foreground' }
}

export type DashboardState = {
  range: TimeRange
  activityFilter: 'all' | ActivityKind
  activities: ActivityItem[]
  todos: TodoItem[]
  draftTodo: string
  todoError: string
  notice: string
}

export type DashboardAction =
  | { type: 'range'; value: TimeRange }
  | { type: 'activity-filter'; value: 'all' | ActivityKind }
  | { type: 'quick-action'; kind: ActivityKind; summary: string }
  | { type: 'toggle-todo'; id: string }
  | { type: 'draft-todo'; value: string }
  | { type: 'add-todo' }
  | { type: 'clear-done' }

export const initialDashboardState: DashboardState = {
  range: '7d',
  activityFilter: 'all',
  activities: INITIAL_ACTIVITIES,
  todos: INITIAL_TODOS,
  draftTodo: '',
  todoError: '',
  notice: ''
}

export function filterActivities(items: ActivityItem[], filter: 'all' | ActivityKind) {
  return filter === 'all' ? items : items.filter(i => i.kind === filter)
}

export function dashboardReducer(s: DashboardState, a: DashboardAction): DashboardState {
  switch (a.type) {
    case 'range':
      return s.range === a.value ? s : { ...s, range: a.value, notice: `指标已切换至「${a.value === 'today' ? '今日' : a.value === '7d' ? '近 7 天' : '近 30 天'}」视图` }
    case 'activity-filter':
      return { ...s, activityFilter: a.value }
    case 'quick-action': {
      const next: ActivityItem = {
        id: `act-${s.activities.length + 1}`,
        kind: a.kind,
        actor: '当前成员',
        summary: a.summary,
        time: '刚刚'
      }
      return {
        ...s,
        activities: [next, ...s.activities],
        notice: `已执行快捷操作：${a.summary}`
      }
    }
    case 'toggle-todo': {
      const target = s.todos.find(t => t.id === a.id)
      if (!target) return s
      const done = !target.done
      return {
        ...s,
        todos: s.todos.map(t => (t.id === a.id ? { ...t, done } : t)),
        notice: done ? `已完成待办「${target.title}」` : `已重新打开待办「${target.title}」`
      }
    }
    case 'draft-todo':
      return { ...s, draftTodo: a.value, todoError: '' }
    case 'add-todo': {
      const title = s.draftTodo.trim()
      if (!title) return { ...s, todoError: '请输入待办事项内容' }
      const item: TodoItem = { id: `t-${s.todos.length + 1}`, title, priority: 'normal', done: false }
      return {
        ...s,
        todos: [item, ...s.todos],
        draftTodo: '',
        todoError: '',
        notice: `已新增待办「${title}」`
      }
    }
    case 'clear-done': {
      const remaining = s.todos.filter(t => !t.done)
      if (remaining.length === s.todos.length) return s
      return {
        ...s,
        todos: remaining,
        notice: `已清理 ${s.todos.length - remaining.length} 项已完成待办`
      }
    }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function CommandDashboardGrid({ defaultState = initialDashboardState }: { defaultState?: DashboardState }) {
  const id = useId()
  const [s, dispatch] = useReducer(dashboardReducer, defaultState)
  const kpis = KPI_BY_RANGE[s.range]
  const visibleActivities = filterActivities(s.activities, s.activityFilter)
  const doneCount = s.todos.filter(t => t.done).length

  const onAddTodo = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'add-todo' })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8 @3xl:py-10">
        <div className="flex flex-col gap-4 border-b border-border pb-5 @4xl:flex-row @4xl:items-center @4xl:justify-between">
          <div>
            <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>研发运营概览台</h2>
            <p role="status" className="mt-1 min-h-5 text-sm text-muted-foreground">
              {s.notice || '实时追踪交付效率、系统告警与团队待办清单。'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <fieldset>
              <legend className="sr-only">统计时间范围</legend>
              <div className="inline-flex rounded-md border border-border bg-surface-sunken p-0.5">
                {([
                  ['today', '今日'],
                  ['7d', '近 7 天'],
                  ['30d', '近 30 天']
                ] as const).map(([val, label]) => (
                  <label
                    key={val}
                    className={`inline-flex h-control-sm cursor-pointer items-center rounded-sm px-3 text-xs font-strong transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring motion-reduce:transition-none max-md:min-h-touch ${
                      s.range === val
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`${id}-range`}
                      value={val}
                      checked={s.range === val}
                      onChange={() => dispatch({ type: 'range', value: val })}
                      className="sr-only"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>

            <button
              type="button"
              onClick={() => dispatch({ type: 'quick-action', kind: 'deploy', summary: '创建了生产环境发布单 #REL-208' })}
              className={`inline-flex h-control-md cursor-pointer items-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
            >
              <Rocket aria-hidden className="size-4 shrink-0" />
              新建发布单
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'quick-action', kind: 'collab', summary: '手动同步了全仓最新交付指标' })}
              className={`inline-flex h-control-md cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3.5 text-sm font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
            >
              <RefreshCw aria-hidden className="size-4 shrink-0" />
              同步指标
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'quick-action', kind: 'collab', summary: '导出了本周交付质量摘要周报' })}
              className={`inline-flex h-control-md cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3.5 text-sm font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
            >
              <FileDown aria-hidden className="size-4 shrink-0" />
              导出周报
            </button>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-4 @xl:grid-cols-2 @4xl:grid-cols-4">
          {kpis.map(item => (
            <div
              key={item.id}
              data-kpi={item.id}
              className="rounded-xl border-(length:--surface-border-width) border-border bg-card p-4 text-card-foreground"
            >
              <dt className="text-sm text-muted-foreground">{item.label}</dt>
              <dd className="mt-2 font-numeric text-2xl font-strong tabular-nums text-foreground">{item.value}</dd>
              <dd className={`mt-1.5 inline-flex items-center gap-1 text-xs font-strong ${
                item.positive ? 'text-success' : 'text-destructive'
              }`}>
                {item.positive ? <ArrowUpRight aria-hidden className="size-3.5" /> : <ArrowDownRight aria-hidden className="size-3.5" />}
                {item.trend}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 grid grid-cols-1 gap-6 @4xl:grid-cols-12">
          <div className="rounded-xl border-(length:--surface-border-width) border-border bg-card p-5 text-card-foreground @4xl:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 text-lg" style={HEADING}>
                <Activity aria-hidden className="size-icon shrink-0 text-primary" />
                实时活动流
              </h3>
              <fieldset>
                <legend className="sr-only">筛选活动类型</legend>
                <div className="flex flex-wrap gap-1">
                  {([
                    ['all', '全部'],
                    ['deploy', '发布'],
                    ['alert', '告警'],
                    ['collab', '协作']
                  ] as const).map(([val, label]) => (
                    <label
                      key={val}
                      className={`inline-flex h-control-sm cursor-pointer items-center rounded-md border px-2.5 text-xs font-strong transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring motion-reduce:transition-none max-md:min-h-touch ${
                        s.activityFilter === val
                          ? 'border-primary bg-secondary text-secondary-foreground'
                          : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`${id}-act-filter`}
                        value={val}
                        checked={s.activityFilter === val}
                        onChange={() => dispatch({ type: 'activity-filter', value: val })}
                        className="sr-only"
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>

            <ol className="mt-4 divide-y divide-border">
              {visibleActivities.map(act => {
                const meta = KIND_META[act.kind]
                return (
                  <li key={act.id} data-activity-id={act.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-sm px-2 py-0.5 text-xs font-strong ${meta.tone}`}>{meta.label}</span>
                        <span className="text-sm font-strong text-foreground">{act.actor}</span>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">{act.summary}</p>
                    </div>
                    <span className="shrink-0 font-numeric text-xs text-muted-foreground tabular-nums">{act.time}</span>
                  </li>
                )
              })}
            </ol>
          </div>

          <div className="rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-5 @4xl:col-span-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg" style={HEADING}>待办检查清单</h3>
              <span className="font-numeric text-xs text-muted-foreground tabular-nums" data-todo-summary>
                已完成 {doneCount} / {s.todos.length}
              </span>
            </div>

            <form noValidate onSubmit={onAddTodo} className="mt-4">
              <label htmlFor={`${id}-todo-input`} className="sr-only">新增待办事项</label>
              <div className="flex gap-2">
                <input
                  id={`${id}-todo-input`}
                  type="text"
                  value={s.draftTodo}
                  onChange={e => dispatch({ type: 'draft-todo', value: e.target.value })}
                  aria-invalid={!!s.todoError}
                  aria-describedby={`${id}-todo-note`}
                  placeholder="输入新的检查项"
                  className={`h-control-md min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`}
                />
                <button
                  type="submit"
                  className={`inline-flex h-control-md shrink-0 cursor-pointer items-center gap-1 rounded-md bg-primary px-3 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                >
                  <Plus aria-hidden className="size-4" />
                  添加
                </button>
              </div>
              <p
                id={`${id}-todo-note`}
                role={s.todoError ? 'alert' : undefined}
                className={`mt-1.5 flex items-center gap-1 text-xs ${s.todoError ? 'text-destructive' : 'text-muted-foreground'}`}
              >
                {s.todoError && <CircleAlert aria-hidden className="size-3.5 shrink-0" />}
                {s.todoError || '按回车快速加入当前冲刺清单。'}
              </p>
            </form>

            <ul className="mt-4 flex flex-col gap-2">
              {s.todos.map(todo => (
                <li
                  key={todo.id}
                  data-todo-id={todo.id}
                  className="flex items-start justify-between gap-3 rounded-lg border-(length:--surface-border-width) border-border bg-card px-3.5 py-3 text-card-foreground"
                >
                  <label htmlFor={`${id}-todo-${todo.id}`} className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 text-sm">
                    <input
                      id={`${id}-todo-${todo.id}`}
                      type="checkbox"
                      checked={todo.done}
                      onChange={() => dispatch({ type: 'toggle-todo', id: todo.id })}
                      className={`mt-0.5 size-4 shrink-0 cursor-pointer accent-primary ${FOCUS}`}
                    />
                    <span className={todo.done ? 'text-muted-foreground line-through' : 'text-foreground'}>
                      {todo.title}
                    </span>
                  </label>
                  {todo.priority === 'high' && !todo.done && (
                    <span className="shrink-0 rounded-sm bg-warning px-2 py-0.5 text-xs font-strong text-warning-foreground">
                      优先
                    </span>
                  )}
                </li>
              ))}
            </ul>

            <div className="mt-4 flex justify-end border-t border-border pt-3">
              <button
                type="button"
                aria-disabled={doneCount === 0}
                onClick={() => dispatch({ type: 'clear-done' })}
                className={`inline-flex h-control-sm cursor-pointer items-center rounded-md border border-input bg-background px-3 text-xs font-strong text-foreground not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-accent-foreground aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground max-md:min-h-touch ${FOCUS}`}
              >
                清除已完成（{doneCount}）
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
