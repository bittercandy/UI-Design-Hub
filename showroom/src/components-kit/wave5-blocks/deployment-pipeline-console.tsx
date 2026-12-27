import { useEffect, useId, useReducer, useRef, type FormEvent } from 'react'
import { Check, Circle, CircleAlert, CircleDot, GitCommitHorizontal, RotateCcw, Search, Undo2 } from 'lucide-react'

export type StageId = 'build' | 'test' | 'canary' | 'release'
export type StageStatus = 'passed' | 'running' | 'pending' | 'rolled-back'
export type LogLevel = 'info' | 'warn' | 'error'

export type PipelineStage = { id: StageId; title: string; status: StageStatus; detail: string }
export type LogLine = { id: number; time: string; stage: StageId; level: LogLevel; text: string }

export const RELEASE = {
  service: '订单服务',
  version: 'v4.18.0',
  stable: 'v4.17.2',
  commit: '9f3c1ab',
  title: '拆分库存预占与扣减',
  author: '梁以宁'
}

export const INITIAL_STAGES: PipelineStage[] = [
  { id: 'build', title: '构建', status: 'passed', detail: '用时 2 分 14 秒' },
  { id: 'test', title: '测试', status: 'passed', detail: '1,284 项全部通过' },
  { id: 'canary', title: '灰度', status: 'running', detail: '10% 流量' },
  { id: 'release', title: '上线', status: 'pending', detail: '等待灰度完成' }
]

export const INITIAL_LOGS: LogLine[] = [
  { id: 1, time: '14:02:07', stage: 'build', level: 'info', text: '拉取提交 9f3c1ab，恢复依赖缓存' },
  { id: 2, time: '14:03:41', stage: 'build', level: 'warn', text: '镜像体积 412 MB，比上个版本增加 38 MB' },
  { id: 3, time: '14:04:21', stage: 'build', level: 'info', text: '镜像已推送，签名校验通过' },
  { id: 4, time: '14:04:30', stage: 'test', level: 'info', text: '启动 8 个并行分片' },
  { id: 5, time: '14:07:12', stage: 'test', level: 'error', text: '库存并发用例超时，自动重试第 1 次' },
  { id: 6, time: '14:07:58', stage: 'test', level: 'info', text: '重试通过，1,284 项全部通过' },
  { id: 7, time: '14:10:00', stage: 'canary', level: 'info', text: '2 个新实例就绪，切入 10% 流量' },
  { id: 8, time: '14:16:32', stage: 'canary', level: 'warn', text: 'P95 延迟 184 毫秒，高于稳定版的 171 毫秒，仍在阈值 220 毫秒内' },
  { id: 9, time: '14:20:00', stage: 'canary', level: 'info', text: '观察 10 分钟，错误率 0.02%，可以继续放量' }
]

export const TRAFFIC_STEPS = [10, 50, 100]

export type PipelineState = {
  stages: PipelineStage[]
  traffic: number
  logs: LogLine[]
  stageFilter: 'all' | StageId
  levelFilter: 'all' | LogLevel
  query: string
  rollbackOpen: boolean
  confirmText: string
  confirmError: string
  notice: string
}

export type PipelineAction =
  | { type: 'stage-filter'; value: 'all' | StageId }
  | { type: 'level-filter'; value: 'all' | LogLevel }
  | { type: 'query'; value: string }
  | { type: 'clear-filters' }
  | { type: 'advance' }
  | { type: 'open-rollback' }
  | { type: 'cancel-rollback' }
  | { type: 'confirm-text'; value: string }
  | { type: 'rollback' }
  | { type: 'redeploy' }

export const initialPipelineState: PipelineState = {
  stages: INITIAL_STAGES,
  traffic: 10,
  logs: INITIAL_LOGS,
  stageFilter: 'all',
  levelFilter: 'all',
  query: '',
  rollbackOpen: false,
  confirmText: '',
  confirmError: '',
  notice: ''
}

export const stageOf = (s: Pick<PipelineState, 'stages'>, id: StageId) => s.stages.find(x => x.id === id)!

export function filterLogs(s: Pick<PipelineState, 'logs' | 'stageFilter' | 'levelFilter' | 'query'>) {
  const q = s.query.trim().toLowerCase()
  return s.logs.filter(l =>
    (s.stageFilter === 'all' || l.stage === s.stageFilter) &&
    (s.levelFilter === 'all' || l.level === s.levelFilter) &&
    (!q || l.text.toLowerCase().includes(q))
  )
}

/** 下一步放量动作；已全量或已回滚时没有下一步。 */
export function nextStep(s: Pick<PipelineState, 'stages' | 'traffic'>): { label: string; traffic: number } | null {
  if (stageOf(s, 'canary').status !== 'running') return null
  const traffic = TRAFFIC_STEPS.find(t => t > s.traffic)
  return traffic ? { label: traffic === 100 ? '全量上线' : `放量到 ${traffic}%`, traffic } : null
}

/** 回滚的前提：新版本正在承接流量。 */
export const canRollback = (s: Pick<PipelineState, 'traffic'>) => s.traffic > 0

const setStages = (stages: PipelineStage[], patch: Partial<Record<StageId, Partial<PipelineStage>>>) => stages.map(x => ({ ...x, ...patch[x.id] }))
const append = (logs: LogLine[], ...lines: Omit<LogLine, 'id' | 'time'>[]): LogLine[] => [
  ...logs,
  ...lines.map((l, i) => ({ ...l, id: logs.length + i + 1, time: '刚刚' }))
]

export function pipelineReducer(s: PipelineState, a: PipelineAction): PipelineState {
  switch (a.type) {
    case 'stage-filter':
      return { ...s, stageFilter: a.value }
    case 'level-filter':
      return { ...s, levelFilter: a.value }
    case 'query':
      return { ...s, query: a.value }
    case 'clear-filters':
      return { ...s, stageFilter: 'all', levelFilter: 'all', query: '' }
    case 'advance': {
      const step = nextStep(s)
      if (!step) return s
      if (step.traffic < 100) {
        return {
          ...s,
          traffic: step.traffic,
          stages: setStages(s.stages, { canary: { detail: `${step.traffic}% 流量` } }),
          logs: append(s.logs, { stage: 'canary', level: 'info', text: `流量切换到 ${step.traffic}%，错误率 0.02%` }),
          notice: `灰度流量已调整到 ${step.traffic}%`
        }
      }
      return {
        ...s,
        traffic: 100,
        stages: setStages(s.stages, { canary: { status: 'passed', detail: '观察期正常' }, release: { status: 'passed', detail: '100% 流量' } }),
        logs: append(
          s.logs,
          { stage: 'canary', level: 'info', text: '灰度完成，无新增告警' },
          { stage: 'release', level: 'info', text: `${RELEASE.version} 承接全部流量，${RELEASE.stable} 保留 24 小时` }
        ),
        notice: `${RELEASE.version} 已全量上线`
      }
    }
    case 'open-rollback':
      return canRollback(s) ? { ...s, rollbackOpen: true, confirmText: '', confirmError: '', notice: '' } : s
    case 'cancel-rollback':
      return { ...s, rollbackOpen: false, confirmText: '', confirmError: '' }
    case 'confirm-text':
      return { ...s, confirmText: a.value, confirmError: '' }
    case 'rollback': {
      if (!s.rollbackOpen || !canRollback(s)) return s
      if (s.confirmText.trim() !== RELEASE.stable) return { ...s, confirmError: `请输入 ${RELEASE.stable} 以确认` }
      const wasLive = stageOf(s, 'release').status === 'passed'
      return {
        ...s,
        traffic: 0,
        rollbackOpen: false,
        confirmText: '',
        confirmError: '',
        stages: setStages(s.stages, {
          canary: { status: 'rolled-back', detail: '流量已撤回' },
          release: wasLive ? { status: 'rolled-back', detail: `已恢复 ${RELEASE.stable}` } : { status: 'pending', detail: '等待重新灰度' }
        }),
        logs: append(s.logs, { stage: wasLive ? 'release' : 'canary', level: 'warn', text: `手动回滚：全部流量切回 ${RELEASE.stable}` }),
        notice: `已回滚到 ${RELEASE.stable}`
      }
    }
    case 'redeploy':
      if (stageOf(s, 'canary').status !== 'rolled-back') return s
      return {
        ...s,
        traffic: TRAFFIC_STEPS[0],
        stages: setStages(s.stages, { canary: { status: 'running', detail: `${TRAFFIC_STEPS[0]}% 流量` }, release: { status: 'pending', detail: '等待灰度完成' } }),
        logs: append(s.logs, { stage: 'canary', level: 'info', text: `重新开始灰度，切入 ${TRAFFIC_STEPS[0]}% 流量` }),
        notice: '已重新开始灰度'
      }
  }
}

const STATUS: Record<StageStatus, { label: string; tone: string; line: string; icon: typeof Check }> = {
  passed: { label: '已完成', tone: 'border-success bg-success text-success-foreground', line: 'bg-success', icon: Check },
  running: { label: '进行中', tone: 'border-info bg-info text-info-foreground', line: 'bg-border', icon: CircleDot },
  pending: { label: '未开始', tone: 'border-border bg-background text-muted-foreground', line: 'bg-border', icon: Circle },
  'rolled-back': { label: '已回滚', tone: 'border-warning bg-warning text-warning-foreground', line: 'bg-border', icon: Undo2 }
}
const LEVELS: Record<LogLevel, { label: string; tone: string }> = {
  info: { label: '信息', tone: 'text-muted-foreground' },
  warn: { label: '警告', tone: 'text-warning' },
  error: { label: '错误', tone: 'text-destructive' }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const PRIMARY = `inline-flex h-control-md cursor-pointer items-center gap-2 rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`
const OUTLINE = `inline-flex h-control-md cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-strong text-foreground transition-colors not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-accent-foreground aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`
const FIELD = `h-control-md rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`

export function DeploymentPipelineConsole({ defaultState = initialPipelineState }: { defaultState?: PipelineState }) {
  const id = useId()
  const [s, dispatch] = useReducer(pipelineReducer, defaultState)
  const confirmRef = useRef<HTMLInputElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(s.rollbackOpen)
  const step = nextStep(s)
  const logs = filterLogs(s)
  const rolledBack = stageOf(s, 'canary').status === 'rolled-back'
  const filtered = s.stageFilter !== 'all' || s.levelFilter !== 'all' || s.query.trim() !== ''

  // 打开确认区时聚焦输入框，关闭后把焦点还给触发按钮
  useEffect(() => {
    if (s.rollbackOpen === wasOpen.current) return
    wasOpen.current = s.rollbackOpen
    if (s.rollbackOpen) confirmRef.current?.focus()
    else triggerRef.current?.focus()
  }, [s.rollbackOpen])

  const confirm = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'rollback' })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-7 @3xl:px-8">
        <header className="flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0">
            <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>{RELEASE.service} {RELEASE.version}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
              <GitCommitHorizontal aria-hidden className="size-4" />
              <code className="font-mono">{RELEASE.commit}</code>
              {RELEASE.title}，{RELEASE.author}提交
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button ref={triggerRef} type="button" aria-expanded={s.rollbackOpen} aria-disabled={!canRollback(s)} onClick={() => dispatch({ type: s.rollbackOpen ? 'cancel-rollback' : 'open-rollback' })} className={OUTLINE}>
              <Undo2 aria-hidden className="size-4" />
              回滚
            </button>
            {rolledBack ? (
              <button type="button" onClick={() => dispatch({ type: 'redeploy' })} className={PRIMARY}><RotateCcw aria-hidden className="size-4" />重新灰度</button>
            ) : step && (
              <button type="button" onClick={() => dispatch({ type: 'advance' })} className={PRIMARY}>{step.label}</button>
            )}
          </div>
        </header>
        <p role="status" className="mt-2 min-h-5 text-sm">{s.notice}</p>

        {s.rollbackOpen && (
          <form
            noValidate
            onSubmit={confirm}
            onKeyDown={e => e.key === 'Escape' && dispatch({ type: 'cancel-rollback' })}
            aria-labelledby={`${id}-rollback`}
            data-rollback="open"
            className="mt-3 rounded-lg border-2 border-destructive bg-card p-5 text-card-foreground"
          >
            <h3 id={`${id}-rollback`} className="text-lg" style={HEADING}>回滚到 {RELEASE.stable}？</h3>
            <p className="mt-1 max-w-prose text-sm">
              {RELEASE.version} 正在承接 {s.traffic}% 的流量，回滚后会立即全部切回 {RELEASE.stable}。处理中的请求会先完成，数据库结构不会改动。
            </p>
            <label htmlFor={`${id}-confirm`} className="mt-4 mb-1 block text-sm font-strong">输入 {RELEASE.stable} 确认</label>
            <div className="flex flex-wrap gap-2">
              <input
                ref={confirmRef}
                id={`${id}-confirm`}
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={s.confirmText}
                onChange={e => dispatch({ type: 'confirm-text', value: e.target.value })}
                aria-invalid={!!s.confirmError}
                aria-describedby={s.confirmError ? `${id}-confirm-error` : undefined}
                className={`${FIELD} w-44`}
              />
              <button type="submit" className={`h-control-md cursor-pointer rounded-md bg-destructive px-4 text-sm font-strong text-destructive-foreground transition-colors hover:bg-destructive/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>确认回滚</button>
              <button type="button" onClick={() => dispatch({ type: 'cancel-rollback' })} className={OUTLINE}>取消</button>
            </div>
            {s.confirmError && <p id={`${id}-confirm-error`} role="alert" className="mt-2 flex items-center gap-1.5 text-sm text-destructive"><CircleAlert aria-hidden className="size-4 shrink-0" />{s.confirmError}</p>}
          </form>
        )}

        <ol aria-label="发布阶段" className="mt-6 grid grid-cols-1 gap-y-5 @2xl:grid-cols-4">
          {s.stages.map((x, i) => {
            const st = STATUS[x.status]
            const Icon = st.icon
            return (
              <li key={x.id} data-stage={x.id} data-status={x.status} className="relative flex gap-3 @2xl:flex-col">
                {i < s.stages.length - 1 && <span aria-hidden className={`absolute @max-2xl:top-9 @max-2xl:-bottom-5 @max-2xl:left-4 @max-2xl:w-0.5 @2xl:top-4 @2xl:right-0 @2xl:left-9 @2xl:h-0.5 ${st.line}`} />}
                <span aria-hidden className={`relative inline-flex size-9 shrink-0 items-center justify-center rounded-full border-2 ${st.tone}`}>
                  <Icon className="size-4" />
                </span>
                <div className="@2xl:pr-4">
                  <h3 className="text-lg" style={HEADING}>{x.title}</h3>
                  <p className="text-sm">{st.label}</p>
                  <p className="text-sm text-muted-foreground">{x.detail}</p>
                </div>
              </li>
            )
          })}
        </ol>

        <div className="mt-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <span><span className="font-strong">{RELEASE.version}</span> 承接 <span className="font-numeric tabular-nums">{s.traffic}%</span></span>
            <span className="text-muted-foreground">{RELEASE.stable} 承接 <span className="font-numeric tabular-nums">{100 - s.traffic}%</span></span>
          </div>
          <div role="meter" aria-label={`${RELEASE.version} 流量占比`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={s.traffic} className="mt-2 h-3 overflow-hidden rounded-sm bg-muted">
            <div className="h-full bg-primary transition-all motion-reduce:transition-none" style={{ width: `${s.traffic}%` }} />
          </div>
        </div>
      </div>

      <div className="border-t border-border bg-card px-5 py-6 text-card-foreground @3xl:px-8">
        <div className="flex flex-wrap items-end gap-3">
          <h3 className="mr-auto text-lg" style={HEADING}>运行日志</h3>
          <div>
            <label htmlFor={`${id}-stage`} className="mb-1 block text-sm">阶段</label>
            <select id={`${id}-stage`} value={s.stageFilter} onChange={e => dispatch({ type: 'stage-filter', value: e.target.value as 'all' | StageId })} className={`${FIELD} cursor-pointer`}>
              <option value="all">全部阶段</option>
              {s.stages.map(x => <option key={x.id} value={x.id}>{x.title}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor={`${id}-level`} className="mb-1 block text-sm">级别</label>
            <select id={`${id}-level`} value={s.levelFilter} onChange={e => dispatch({ type: 'level-filter', value: e.target.value as 'all' | LogLevel })} className={`${FIELD} cursor-pointer`}>
              <option value="all">全部级别</option>
              {(Object.keys(LEVELS) as LogLevel[]).map(l => <option key={l} value={l}>{LEVELS[l].label}</option>)}
            </select>
          </div>
          <div className="relative w-full @xl:w-56">
            <label htmlFor={`${id}-query`} className="mb-1 block text-sm">关键词</label>
            <Search aria-hidden className="pointer-events-none absolute bottom-3 left-3 size-4 text-muted-foreground" />
            <input id={`${id}-query`} type="search" value={s.query} onChange={e => dispatch({ type: 'query', value: e.target.value })} placeholder="例如：延迟" className={`${FIELD} w-full pl-9`} />
          </div>
        </div>

        <p className="mt-4 text-sm text-muted-foreground">显示 {logs.length} 条，共 {s.logs.length} 条</p>
        {logs.length === 0 ? (
          <div className="mt-3 border-t border-border py-8">
            <p className="text-sm">没有符合条件的日志。</p>
            {filtered && <button type="button" onClick={() => dispatch({ type: 'clear-filters' })} className={`mt-3 ${OUTLINE}`}>清除筛选</button>}
          </div>
        ) : (
          <ol aria-label="日志列表" className="mt-3 divide-y divide-border border-y border-border text-sm">
            {logs.map(l => (
              <li key={l.id} data-log={l.level} className="grid grid-cols-6 gap-x-4 gap-y-0.5 py-2 @2xl:grid-cols-12">
                <span className="col-span-2 font-numeric text-muted-foreground tabular-nums @4xl:col-span-1">{l.time}</span>
                <span className="col-span-2 @4xl:col-span-1">{stageOf(s, l.stage).title}</span>
                <span className={`col-span-2 @4xl:col-span-1 ${l.level === 'info' ? '' : 'font-strong'} ${LEVELS[l.level].tone}`}>{LEVELS[l.level].label}</span>
                <span className="col-span-6 min-w-0 break-words @4xl:col-span-9">{l.text}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}
