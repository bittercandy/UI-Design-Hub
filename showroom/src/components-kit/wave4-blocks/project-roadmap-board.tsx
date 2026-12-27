import { useEffect, useId, useReducer, useRef, type FormEvent } from 'react'
import { ChevronUp, CircleAlert, Flag, Map as MapIcon, Plus } from 'lucide-react'

export type RoadmapView = 'quarter' | 'status'
export type RoadmapQuarter = '2026 Q4' | '2027 Q1' | '2027 Q2'
export type RoadmapStatus = 'shipped' | 'in-progress' | 'planned'

export type RoadmapItem = {
  id: string
  title: string
  summary: string
  quarter: RoadmapQuarter
  status: RoadmapStatus
  milestone: string
  owner: string
  votes: number
  progress: number
}

export const MILESTONES = ['全部里程碑', '设计体系 4.0', 'AI 工作流引擎', '企业级安全与合规'] as const

export const INITIAL_ROADMAP_ITEMS: RoadmapItem[] = [
  {
    id: 'rm-1',
    title: '多品牌令牌同步与防漂移门禁',
    summary: '支持单仓维护多套语义色板并在 PR 阶段自动拦截裸色与对比度回归。',
    quarter: '2026 Q4',
    status: 'shipped',
    milestone: '设计体系 4.0',
    owner: '沈清禾',
    votes: 148,
    progress: 100
  },
  {
    id: 'rm-2',
    title: '可视化 AI 节点编排与回放调试',
    summary: '串联触发器、知识库检索与结构化输出节点，保留逐步耗时与 Token 审计。',
    quarter: '2026 Q4',
    status: 'in-progress',
    milestone: 'AI 工作流引擎',
    owner: '顾明远',
    votes: 192,
    progress: 78
  },
  {
    id: 'rm-3',
    title: '跨工作区细粒度角色继承',
    summary: '为大型组织提供部门级策略模板与操作审计自动归档。',
    quarter: '2027 Q1',
    status: 'in-progress',
    milestone: '企业级安全与合规',
    owner: '林知夏',
    votes: 96,
    progress: 55
  },
  {
    id: 'rm-4',
    title: '整页业务区块容器查询自适应',
    summary: '所有页面区块以宿主容器宽度响应式重排，彻底告别弹窗或分栏裁切。',
    quarter: '2027 Q1',
    status: 'planned',
    milestone: '设计体系 4.0',
    owner: '周砚白',
    votes: 124,
    progress: 25
  },
  {
    id: 'rm-5',
    title: '硬件密钥与会话风控联动',
    summary: '异地登录触发二次确认，并支持管理员一键吊销高风险设备会话。',
    quarter: '2027 Q2',
    status: 'planned',
    milestone: '企业级安全与合规',
    owner: '许嘉宁',
    votes: 83,
    progress: 15
  },
  {
    id: 'rm-6',
    title: '离线沙箱评估基准数据集',
    summary: '内置 50 组多轮业务评测集，发布提示词改动前自动输出回归分值。',
    quarter: '2027 Q2',
    status: 'planned',
    milestone: 'AI 工作流引擎',
    owner: '顾明远',
    votes: 112,
    progress: 10
  }
]

const STATUS_META: Record<RoadmapStatus, { label: string; tone: string }> = {
  shipped: { label: '已交付', tone: 'bg-success text-success-foreground' },
  'in-progress': { label: '进行中', tone: 'bg-info text-info-foreground' },
  planned: { label: '规划中', tone: 'bg-secondary text-secondary-foreground' }
}

const QUARTER_COLUMNS: { key: RoadmapQuarter; title: string }[] = [
  { key: '2026 Q4', title: '2026 Q4 · 冲刺交付' },
  { key: '2027 Q1', title: '2027 Q1 · 能力扩展' },
  { key: '2027 Q2', title: '2027 Q2 · 远期规划' }
]

const STATUS_COLUMNS: { key: RoadmapStatus; title: string }[] = [
  { key: 'shipped', title: '已交付' },
  { key: 'in-progress', title: '进行中' },
  { key: 'planned', title: '规划中' }
]

export type RoadmapState = {
  items: RoadmapItem[]
  view: RoadmapView
  milestone: string
  votedIds: string[]
  composerOpen: boolean
  draftTitle: string
  draftMilestone: string
  draftQuarter: RoadmapQuarter
  error: string
  failures: number
  notice: string
}

export type RoadmapAction =
  | { type: 'view'; value: RoadmapView }
  | { type: 'milestone'; value: string }
  | { type: 'toggle-vote'; id: string }
  | { type: 'toggle-composer' }
  | { type: 'draft-title'; value: string }
  | { type: 'draft-milestone'; value: string }
  | { type: 'draft-quarter'; value: RoadmapQuarter }
  | { type: 'submit-proposal' }

export const initialRoadmapState: RoadmapState = {
  items: INITIAL_ROADMAP_ITEMS,
  view: 'quarter',
  milestone: '全部里程碑',
  votedIds: ['rm-2'],
  composerOpen: false,
  draftTitle: '',
  draftMilestone: 'AI 工作流引擎',
  draftQuarter: '2027 Q1',
  error: '',
  failures: 0,
  notice: ''
}

export function filterRoadmapItems(items: RoadmapItem[], milestone: string) {
  return milestone === '全部里程碑' ? items : items.filter(item => item.milestone === milestone)
}

export function groupRoadmapItems(items: RoadmapItem[], view: RoadmapView) {
  if (view === 'quarter') {
    return QUARTER_COLUMNS.map(col => ({
      key: col.key,
      title: col.title,
      items: items.filter(item => item.quarter === col.key).sort((a, b) => b.votes - a.votes)
    }))
  }
  return STATUS_COLUMNS.map(col => ({
    key: col.key,
    title: col.title,
    items: items.filter(item => item.status === col.key).sort((a, b) => b.votes - a.votes)
  }))
}

export function roadmapReducer(s: RoadmapState, a: RoadmapAction): RoadmapState {
  switch (a.type) {
    case 'view':
      return s.view === a.value ? s : { ...s, view: a.value, notice: `已切换为按${a.value === 'quarter' ? '季度' : '状态'}分组视图` }
    case 'milestone':
      return { ...s, milestone: a.value, notice: `已筛选里程碑：${a.value}` }
    case 'toggle-vote': {
      const target = s.items.find(item => item.id === a.id)
      if (!target) return s
      const alreadyVoted = s.votedIds.includes(a.id)
      const delta = alreadyVoted ? -1 : 1
      return {
        ...s,
        votedIds: alreadyVoted ? s.votedIds.filter(x => x !== a.id) : [...s.votedIds, a.id],
        items: s.items.map(item => (item.id === a.id ? { ...item, votes: item.votes + delta } : item)),
        notice: alreadyVoted
          ? `已取消对「${target.title}」的投票（当前 ${target.votes - 1} 票）`
          : `已为「${target.title}」点赞投票（当前 ${target.votes + 1} 票）`
      }
    }
    case 'toggle-composer':
      return { ...s, composerOpen: !s.composerOpen, error: '' }
    case 'draft-title':
      return { ...s, draftTitle: a.value, error: '' }
    case 'draft-milestone':
      return { ...s, draftMilestone: a.value }
    case 'draft-quarter':
      return { ...s, draftQuarter: a.value }
    case 'submit-proposal': {
      const title = s.draftTitle.trim()
      if (title.length < 4) {
        return { ...s, error: '请输入至少 4 个字的功能提案标题', failures: s.failures + 1 }
      }
      const id = `rm-${s.items.length + 1}`
      const next: RoadmapItem = {
        id,
        title,
        summary: '由团队成员提交的新功能建议，待需求评审会排期确认。',
        quarter: s.draftQuarter,
        status: 'planned',
        milestone: s.draftMilestone,
        owner: '待认领',
        votes: 1,
        progress: 0
      }
      return {
        ...s,
        items: [next, ...s.items],
        votedIds: [...s.votedIds, id],
        composerOpen: false,
        draftTitle: '',
        error: '',
        notice: `已提交新提案「${title}」至 ${s.draftQuarter}`
      }
    }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function ProjectRoadmapBoard({ defaultState = initialRoadmapState }: { defaultState?: RoadmapState }) {
  const id = useId()
  const [s, dispatch] = useReducer(roadmapReducer, defaultState)
  const titleInput = useRef<HTMLInputElement>(null)
  const filtered = filterRoadmapItems(s.items, s.milestone)
  const columns = groupRoadmapItems(filtered, s.view)
  const totalVotes = filtered.reduce((acc, item) => acc + item.votes, 0)

  useEffect(() => {
    if (s.failures > 0) titleInput.current?.focus()
  }, [s.failures])

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'submit-proposal' })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8 @3xl:py-10">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <h2 id={`${id}-title`} className="flex items-center gap-2 text-2xl" style={HEADING}>
              <MapIcon aria-hidden className="size-icon shrink-0 text-primary" />
              产品路线图规划看板
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              公开透明的季度排期与社区投票，按真实使用反馈动态校准迭代优先级。
            </p>
          </div>
          <button
            type="button"
            aria-expanded={s.composerOpen}
            aria-controls={`${id}-proposal-form`}
            onClick={() => dispatch({ type: 'toggle-composer' })}
            className={`inline-flex h-control-md cursor-pointer items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
          >
            <Plus aria-hidden className="size-4 shrink-0" />
            {s.composerOpen ? '收起提案表单' : '提交功能提案'}
          </button>
        </div>

        <form
          id={`${id}-proposal-form`}
          noValidate
          hidden={!s.composerOpen}
          onSubmit={onSubmit}
          className="mt-5 rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-4 @2xl:p-5"
        >
          <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-12">
            <div className="@3xl:col-span-5">
              <label htmlFor={`${id}-proposal-title`} className="mb-1.5 block text-sm font-strong">提案标题</label>
              <input
                ref={titleInput}
                id={`${id}-proposal-title`}
                type="text"
                value={s.draftTitle}
                onChange={e => dispatch({ type: 'draft-title', value: e.target.value })}
                aria-invalid={!!s.error}
                aria-describedby={`${id}-proposal-note`}
                placeholder="例如：支持导出多套深色模式对比报告"
                className={`h-control-md w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`}
              />
            </div>
            <div className="@3xl:col-span-3">
              <label htmlFor={`${id}-proposal-ms`} className="mb-1.5 block text-sm font-strong">所属里程碑</label>
              <select
                id={`${id}-proposal-ms`}
                value={s.draftMilestone}
                onChange={e => dispatch({ type: 'draft-milestone', value: e.target.value })}
                className={`h-control-md w-full cursor-pointer rounded-md border border-input bg-background px-3 text-sm text-foreground max-md:min-h-touch ${FOCUS}`}
              >
                {MILESTONES.filter(m => m !== '全部里程碑').map(ms => (
                  <option key={ms} value={ms}>{ms}</option>
                ))}
              </select>
            </div>
            <div className="@3xl:col-span-2">
              <label htmlFor={`${id}-proposal-q`} className="mb-1.5 block text-sm font-strong">期望季度</label>
              <select
                id={`${id}-proposal-q`}
                value={s.draftQuarter}
                onChange={e => dispatch({ type: 'draft-quarter', value: e.target.value as RoadmapQuarter })}
                className={`h-control-md w-full cursor-pointer rounded-md border border-input bg-background px-3 text-sm text-foreground max-md:min-h-touch ${FOCUS}`}
              >
                {QUARTER_COLUMNS.map(col => (
                  <option key={col.key} value={col.key}>{col.key}</option>
                ))}
              </select>
            </div>
            <div className="flex items-end @3xl:col-span-2">
              <button
                type="submit"
                className={`inline-flex h-control-md w-full cursor-pointer items-center justify-center rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
              >
                发布提案
              </button>
            </div>
          </div>
          <p
            id={`${id}-proposal-note`}
            role={s.error ? 'alert' : undefined}
            className={`mt-2.5 flex items-center gap-1.5 text-xs ${s.error ? 'text-destructive' : 'text-muted-foreground'}`}
          >
            {s.error && <CircleAlert aria-hidden className="size-3.5 shrink-0" />}
            {s.error || '提案发布后将自动获得 1 票初始支持，团队其他成员可继续投票。'}
          </p>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <fieldset>
              <legend className="sr-only">路线图分组模式</legend>
              <div className="inline-flex rounded-md border border-border bg-surface-sunken p-0.5">
                {([
                  ['quarter', '按季度'],
                  ['status', '按状态']
                ] as const).map(([val, label]) => (
                  <label
                    key={val}
                    className={`inline-flex h-control-sm cursor-pointer items-center rounded-sm px-3 text-xs font-strong transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring motion-reduce:transition-none max-md:min-h-touch ${
                      s.view === val
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`${id}-view`}
                      value={val}
                      checked={s.view === val}
                      onChange={() => dispatch({ type: 'view', value: val })}
                      className="sr-only"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="inline-flex items-center gap-2">
              <Flag aria-hidden className="size-4 text-muted-foreground" />
              <label htmlFor={`${id}-milestone`} className="text-xs font-strong text-muted-foreground">里程碑</label>
              <select
                id={`${id}-milestone`}
                value={s.milestone}
                onChange={e => dispatch({ type: 'milestone', value: e.target.value })}
                className={`h-control-sm cursor-pointer rounded-md border border-input bg-background px-2.5 text-xs text-foreground max-md:min-h-touch ${FOCUS}`}
              >
                {MILESTONES.map(ms => (
                  <option key={ms} value={ms}>{ms}</option>
                ))}
              </select>
            </div>
          </div>

          <p className="font-numeric text-xs text-muted-foreground tabular-nums">
            共 {filtered.length} 项特性 · 累计 {totalVotes} 票
          </p>
        </div>

        <p role="status" className="mt-3 min-h-5 text-sm text-muted-foreground">
          {s.notice || '按票数从高到低排列，点击左侧投票按钮即可表达需求优先级。'}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-5 @4xl:grid-cols-3" data-roadmap-view={s.view}>
          {columns.map(col => (
            <div
              key={col.key}
              data-roadmap-column={col.key}
              className="flex flex-col rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-4"
            >
              <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                <h3 className="text-base" style={HEADING}>{col.title}</h3>
                <span className="rounded-sm bg-card px-2 py-0.5 font-numeric text-xs font-strong text-muted-foreground tabular-nums">
                  {col.items.length}
                </span>
              </div>

              {col.items.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">该分组下暂无匹配里程碑的特性。</p>
              ) : (
                <ul className="mt-3 flex flex-col gap-3">
                  {col.items.map(item => {
                    const voted = s.votedIds.includes(item.id)
                    const meta = STATUS_META[item.status]
                    return (
                      <li
                        key={item.id}
                        data-roadmap-item={item.id}
                        className="flex gap-3 rounded-lg border-(length:--surface-border-width) border-border bg-card p-3.5 text-card-foreground"
                      >
                        <button
                          type="button"
                          aria-pressed={voted}
                          onClick={() => dispatch({ type: 'toggle-vote', id: item.id })}
                          className={`flex w-14 shrink-0 cursor-pointer flex-col items-center justify-center rounded-md border py-2 text-xs font-strong transition-colors motion-reduce:transition-none max-md:min-h-touch ${
                            voted
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border bg-surface-sunken text-foreground hover:bg-accent hover:text-accent-foreground'
                          } ${FOCUS}`}
                        >
                          <ChevronUp aria-hidden className="size-4" />
                          <span className="font-numeric tabular-nums" data-vote-count={item.id}>{item.votes}</span>
                          <span className="sr-only">为「{item.title}」投票</span>
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`rounded-sm px-2 py-0.5 text-xs font-strong ${meta.tone}`}>{meta.label}</span>
                            <span className="rounded-sm border border-border px-2 py-0.5 text-xs text-muted-foreground">
                              {item.milestone}
                            </span>
                          </div>
                          <h4 className="mt-2 text-sm font-strong text-foreground">{item.title}</h4>
                          <p className="mt-1 text-xs text-muted-foreground">{item.summary}</p>
                          <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                            <span>负责人：{item.owner}</span>
                            <span className="font-numeric tabular-nums">{item.quarter} · {item.progress}%</span>
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
