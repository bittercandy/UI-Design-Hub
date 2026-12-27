import { useEffect, useId, useReducer, useRef, type FormEvent } from 'react'
import { ArrowRight, CalendarClock, MessageSquarePlus } from 'lucide-react'

export type StageId = 'applied' | 'screen' | 'interview' | 'offer'
export type InterviewStatus = 'unscheduled' | 'scheduled' | 'done'
export type RoleId = 'frontend' | 'designer' | 'ops'
export type Scores = { skill: number; experience: number; communication: number }
export type Note = { id: number; text: string; by: string; time: string }

export type Candidate = {
  id: string
  name: string
  role: RoleId
  headline: string
  stage: StageId
  /** 已停留在当前阶段的天数 */
  days: number
  scores: Scores
  interview: InterviewStatus
  notes: Note[]
  rejected: boolean
}

export const STAGES: { id: StageId; label: string; empty: string }[] = [
  { id: 'applied', label: '新申请', empty: '没有待查看的申请。' },
  { id: 'screen', label: '初筛', empty: '从“新申请”推进候选人后会出现在这里。' },
  { id: 'interview', label: '面试', empty: '初筛通过的候选人会出现在这里。' },
  { id: 'offer', label: '录用', empty: '完成面试的候选人会出现在这里。' }
]
export const ROLES: Record<RoleId, string> = { frontend: '前端工程师', designer: '产品设计师', ops: '用户运营' }
export const INTERVIEW: Record<InterviewStatus, string> = { unscheduled: '待安排', scheduled: '已安排', done: '已完成' }
const DIMENSIONS: { id: keyof Scores; label: string }[] = [
  { id: 'skill', label: '技能' },
  { id: 'experience', label: '经验' },
  { id: 'communication', label: '沟通' }
]

// 虚构的候选人，不对应任何真实人物
export const CANDIDATES: Candidate[] = [
  { id: 'c-1', name: '江若川', role: 'frontend', headline: '六年经验，做过在线表格', stage: 'applied', days: 1, scores: { skill: 4.4, experience: 4.6, communication: 3.8 }, interview: 'unscheduled', notes: [], rejected: false },
  { id: 'c-2', name: '蒲晚晴', role: 'ops', headline: '四年社区运营，带过三人小组', stage: 'applied', days: 3, scores: { skill: 3.6, experience: 3.4, communication: 4.7 }, interview: 'unscheduled', notes: [], rejected: false },
  { id: 'c-3', name: '邵一舟', role: 'designer', headline: '作品集以工具类产品为主', stage: 'screen', days: 2, scores: { skill: 4.5, experience: 3.9, communication: 4.2 }, interview: 'unscheduled', notes: [{ id: 1, text: '作品集里的权限设计案例很完整，面试时细问取舍过程。', by: '许砚', time: '昨天' }], rejected: false },
  { id: 'c-4', name: '孟疏影', role: 'frontend', headline: '两年经验，开源项目维护者', stage: 'screen', days: 6, scores: { skill: 4.1, experience: 2.8, communication: 3.6 }, interview: 'unscheduled', notes: [], rejected: false },
  { id: 'c-5', name: '贺云舒', role: 'designer', headline: '八年经验，做过医疗产品', stage: 'interview', days: 4, scores: { skill: 4.7, experience: 4.8, communication: 4.5 }, interview: 'done', notes: [{ id: 1, text: '两轮面试官都给了通过。期望月底前到岗。', by: '梁以宁', time: '今天 09:40' }], rejected: false },
  { id: 'c-6', name: '陆知行', role: 'frontend', headline: '五年经验，熟悉图形渲染', stage: 'interview', days: 2, scores: { skill: 4.6, experience: 4.0, communication: 3.5 }, interview: 'scheduled', notes: [], rejected: false },
  { id: 'c-7', name: '温书意', role: 'ops', headline: '三年内容运营，擅长活动策划', stage: 'offer', days: 1, scores: { skill: 4.2, experience: 3.9, communication: 4.8 }, interview: 'done', notes: [], rejected: false }
]

export const average = (x: Scores) => Math.round(((x.skill + x.experience + x.communication) / 3) * 10) / 10
export const nextStage = (stage: StageId): StageId | null => STAGES[STAGES.findIndex(x => x.id === stage) + 1]?.id ?? null
const labelOf = (stage: StageId) => STAGES.find(x => x.id === stage)!.label

/** 返回不能推进的原因；空字符串表示可以推进。 */
export function blockedReason(c: Candidate) {
  if (c.stage === 'interview' && c.interview !== 'done') return '面试完成后才能进入录用'
  return ''
}

type Snapshot = Pick<Candidate, 'id' | 'stage' | 'days' | 'interview' | 'rejected'>
export type PipelineState = {
  candidates: Candidate[]
  stage: StageId | 'all'
  role: RoleId | 'all'
  noteFor: string | null
  draft: string
  error: string
  notice: string
  undo: Snapshot | null
}
export type PipelineAction =
  | { type: 'stage'; value: StageId | 'all' }
  | { type: 'role'; value: RoleId | 'all' }
  | { type: 'advance'; id: string }
  | { type: 'reject'; id: string }
  | { type: 'restore'; id: string }
  | { type: 'undo' }
  | { type: 'interview'; id: string; value: InterviewStatus }
  | { type: 'open-note'; id: string }
  | { type: 'close-note' }
  | { type: 'draft'; value: string }
  | { type: 'save-note' }

export const initialPipelineState: PipelineState = { candidates: CANDIDATES, stage: 'all', role: 'all', noteFor: null, draft: '', error: '', notice: '', undo: null }

const patch = (s: PipelineState, id: string, change: Partial<Candidate>) => s.candidates.map(c => (c.id === id ? { ...c, ...change } : c))
const snapshot = (c: Candidate): Snapshot => ({ id: c.id, stage: c.stage, days: c.days, interview: c.interview, rejected: c.rejected })
const closed = { noteFor: null, draft: '', error: '' }

/** 同一阶段内评分高的排在前面。 */
export const inStage = (s: Pick<PipelineState, 'candidates' | 'role'>, stage: StageId) =>
  s.candidates
    .filter(c => !c.rejected && c.stage === stage && (s.role === 'all' || c.role === s.role))
    .toSorted((a, b) => average(b.scores) - average(a.scores))

export function pipelineReducer(s: PipelineState, a: PipelineAction): PipelineState {
  const find = (id: string) => s.candidates.find(c => c.id === id)
  switch (a.type) {
    case 'stage':
      return { ...s, ...closed, stage: a.value }
    case 'role':
      return { ...s, ...closed, role: a.value }
    case 'advance': {
      const c = find(a.id)
      const to = c && nextStage(c.stage)
      if (!c || !to || c.rejected || blockedReason(c)) return s
      return { ...s, ...closed, candidates: patch(s, c.id, { stage: to, days: 0 }), notice: `${c.name}已进入${labelOf(to)}`, undo: snapshot(c) }
    }
    case 'reject': {
      const c = find(a.id)
      if (!c || c.rejected) return s
      return { ...s, ...closed, candidates: patch(s, c.id, { rejected: true }), notice: `${c.name}已标记为不合适，暂未发送通知`, undo: snapshot(c) }
    }
    case 'restore': {
      const c = find(a.id)
      if (!c?.rejected) return s
      return { ...s, candidates: patch(s, c.id, { rejected: false }), notice: `${c.name}已回到${labelOf(c.stage)}`, undo: null }
    }
    case 'undo': {
      const c = s.undo && find(s.undo.id)
      // 只还原阶段信息，期间新增的备注保留
      return s.undo && c ? { ...s, candidates: patch(s, c.id, s.undo), notice: `已撤销，${c.name}回到${labelOf(s.undo.stage)}`, undo: null } : s
    }
    case 'interview': {
      const c = find(a.id)
      if (c?.stage !== 'interview') return s
      return { ...s, candidates: patch(s, c.id, { interview: a.value }), notice: `${c.name}的面试${INTERVIEW[a.value]}`, undo: null }
    }
    case 'open-note':
      return { ...s, noteFor: a.id, draft: '', error: '' }
    case 'close-note':
      return { ...s, ...closed }
    case 'draft':
      return { ...s, draft: a.value, error: '' }
    case 'save-note': {
      const c = s.noteFor && find(s.noteFor)
      if (!c) return s
      const text = s.draft.trim()
      if (!text) return { ...s, error: '写点内容再保存' }
      return { ...s, ...closed, candidates: patch(s, c.id, { notes: [{ id: c.notes.length + 1, text, by: '你', time: '刚刚' }, ...c.notes] }), notice: `已给${c.name}添加备注`, undo: null }
    }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FOCUS_WITHIN = 'has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const FIELD = `rounded-md border border-input bg-background px-3 text-sm text-foreground max-md:min-h-touch ${FOCUS}`
const QUIET = `inline-flex h-control-sm cursor-pointer items-center gap-1.5 rounded-md px-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`

export function RecruitmentAtsPipeline({ defaultState = initialPipelineState }: { defaultState?: PipelineState }) {
  const id = useId()
  const [s, dispatch] = useReducer(pipelineReducer, defaultState)
  const rootRef = useRef<HTMLElement>(null)
  const undoRef = useRef<HTMLButtonElement>(null)
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const lastNote = useRef(s.noteFor)
  const lastUndo = useRef(s.undo)
  const shown = s.stage === 'all' ? STAGES : STAGES.filter(x => x.id === s.stage)
  const rejected = s.candidates.filter(c => c.rejected && (s.role === 'all' || c.role === s.role))

  // 卡片换列后原按钮不复存在：推进或淘汰后聚焦“撤销”，撤销后回到卡片
  useEffect(() => {
    const previous = lastUndo.current
    lastUndo.current = s.undo
    if (s.undo) undoRef.current?.focus()
    else if (previous && document.activeElement === document.body) rootRef.current?.querySelector<HTMLElement>(`[data-candidate="${previous.id}"] h4`)?.focus()
  }, [s.undo])
  useEffect(() => {
    const previous = lastNote.current
    lastNote.current = s.noteFor
    if (s.noteFor) noteRef.current?.focus()
    else if (previous && document.activeElement === document.body) rootRef.current?.querySelector<HTMLElement>(`[data-candidate="${previous}"] [data-note-trigger]`)?.focus()
  }, [s.noteFor])

  const saveNote = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'save-note' })
  }
  const restore = (c: Candidate) => {
    dispatch({ type: 'restore', id: c.id })
    rootRef.current?.querySelector<HTMLElement>('h2')?.focus()
  }

  return (
    <section ref={rootRef} aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <header className="flex flex-wrap items-end justify-between gap-5 px-5 pt-8 @3xl:px-8">
        <div>
          <h2 id={`${id}-title`} tabIndex={-1} className="text-2xl outline-none" style={HEADING}>候选人</h2>
          <p className="mt-1 text-sm text-muted-foreground">{s.candidates.filter(c => !c.rejected).length} 人在流程中，同一阶段按评分从高到低排列</p>
        </div>
        <div>
          <label htmlFor={`${id}-role`} className="mb-1 block text-sm">职位</label>
          <select id={`${id}-role`} value={s.role} onChange={e => dispatch({ type: 'role', value: e.target.value as RoleId | 'all' })} className={`${FIELD} h-control-md cursor-pointer`}>
            <option value="all">全部职位</option>
            {(Object.keys(ROLES) as RoleId[]).map(r => <option key={r} value={r}>{ROLES[r]}</option>)}
          </select>
        </div>
      </header>

      <fieldset className="mt-5 flex flex-wrap gap-x-1 border-b border-border px-5 @3xl:px-8">
        <legend className="sr-only">阶段</legend>
        {([{ id: 'all', label: '全部' }, ...STAGES] as const).map(x => (
          <label key={x.id} className={`-mb-px inline-flex h-control-lg cursor-pointer items-center gap-2 border-b-2 border-transparent px-3 text-sm text-muted-foreground has-checked:border-primary has-checked:font-strong has-checked:text-foreground max-md:min-h-touch ${FOCUS_WITHIN}`}>
            <input type="radio" name={`${id}-stage`} checked={s.stage === x.id} onChange={() => dispatch({ type: 'stage', value: x.id })} className="sr-only" />
            {x.label}
            <span className="font-numeric tabular-nums">{x.id === 'all' ? STAGES.reduce((n, y) => n + inStage(s, y.id).length, 0) : inStage(s, x.id).length}</span>
          </label>
        ))}
      </fieldset>

      <div className="flex min-h-12 flex-wrap items-center gap-x-4 px-5 pt-3 text-sm @3xl:px-8">
        <p role="status">{s.notice}</p>
        {s.undo && <button ref={undoRef} type="button" onClick={() => dispatch({ type: 'undo' })} className={`cursor-pointer rounded-sm font-strong text-primary underline underline-offset-4 max-md:min-h-touch max-md:min-w-touch ${FOCUS}`}>撤销</button>}
      </div>

      <div className={`grid grid-cols-1 items-start gap-5 px-5 pt-2 pb-8 @3xl:px-8 ${s.stage === 'all' ? '@2xl:grid-cols-2 @5xl:grid-cols-4' : ''}`}>
        {shown.map(stage => {
          const list = inStage(s, stage.id)
          return (
            <section key={stage.id} aria-labelledby={`${id}-${stage.id}`} data-stage={stage.id} className="min-w-0 rounded-lg bg-surface-sunken p-3">
              <h3 id={`${id}-${stage.id}`} className="flex items-baseline justify-between px-1 text-base" style={HEADING}>
                {stage.label}
                <span className="font-numeric text-sm text-muted-foreground tabular-nums">{list.length} 人</span>
              </h3>
              {list.length === 0 ? (
                <p className="px-1 py-6 text-sm text-muted-foreground">{s.role === 'all' ? stage.empty : `这个阶段没有${ROLES[s.role]}候选人。`}</p>
              ) : (
                <ul className={`mt-3 grid grid-cols-1 gap-3 ${s.stage === 'all' ? '' : '@2xl:grid-cols-2 @5xl:grid-cols-3'}`}>
                  {list.map(c => {
                    const to = nextStage(c.stage)
                    const blocked = blockedReason(c)
                    const score = average(c.scores)
                    return (
                      <li key={c.id} data-candidate={c.id} className="rounded-md border border-border bg-card p-4 text-card-foreground">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h4 tabIndex={-1} className="text-lg outline-none" style={HEADING}>{c.name}</h4>
                            <p className="text-sm">{ROLES[c.role]}</p>
                          </div>
                          <p className="text-right">
                            <span className="sr-only">综合评分</span>
                            <span data-score={score} className="font-numeric text-2xl font-strong tabular-nums">{score.toFixed(1)}</span>
                          </p>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">{c.headline}</p>

                        <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
                          {DIMENSIONS.map(d => (
                            <div key={d.id}>
                              <dt className="text-muted-foreground">{d.label}</dt>
                              <dd className="font-numeric tabular-nums">
                                {c.scores[d.id].toFixed(1)}
                                <span aria-hidden className="mt-1 block h-1 overflow-hidden rounded-full bg-muted">
                                  <span className={`block h-full ${c.scores[d.id] >= 4 ? 'bg-success' : c.scores[d.id] >= 3 ? 'bg-primary' : 'bg-warning'}`} style={{ width: `${(c.scores[d.id] / 5) * 100}%` }} />
                                </span>
                              </dd>
                            </div>
                          ))}
                        </dl>

                        <p className={`mt-3 flex items-center gap-1.5 text-sm ${c.days >= 5 ? 'font-strong text-warning' : 'text-muted-foreground'}`}>
                          <CalendarClock aria-hidden className="size-4" />{c.days === 0 ? '今天进入' : `停留 ${c.days} 天`}
                        </p>

                        {c.stage === 'interview' && (
                          <div className="mt-3">
                            <label htmlFor={`${id}-${c.id}-interview`} className="mb-1 block text-sm">面试状态<span className="sr-only">，{c.name}</span></label>
                            <select id={`${id}-${c.id}-interview`} value={c.interview} onChange={e => dispatch({ type: 'interview', id: c.id, value: e.target.value as InterviewStatus })} className={`${FIELD} h-control-md w-full cursor-pointer`}>
                              {(Object.keys(INTERVIEW) as InterviewStatus[]).map(k => <option key={k} value={k}>{INTERVIEW[k]}</option>)}
                            </select>
                          </div>
                        )}

                        {c.notes.length > 0 && (
                          <ul aria-label={`${c.name}的备注`} className="mt-3 flex flex-col gap-2 border-t border-border pt-3 text-sm">
                            {c.notes.map(n => (
                              <li key={n.id}>
                                <p className="break-words">{n.text}</p>
                                <p className="text-muted-foreground">{n.by}，{n.time}</p>
                              </li>
                            ))}
                          </ul>
                        )}

                        {s.noteFor === c.id ? (
                          <form noValidate onSubmit={saveNote} onKeyDown={e => e.key === 'Escape' && dispatch({ type: 'close-note' })} className="mt-3 border-t border-border pt-3">
                            <label htmlFor={`${id}-note`} className="mb-1 block text-sm">给{c.name}的备注</label>
                            <textarea
                              ref={noteRef}
                              id={`${id}-note`}
                              rows={3}
                              value={s.draft}
                              onChange={e => dispatch({ type: 'draft', value: e.target.value })}
                              aria-invalid={!!s.error}
                              aria-describedby={s.error ? `${id}-note-error` : undefined}
                              className={`${FIELD} block w-full py-2 aria-invalid:border-destructive`}
                            />
                            {s.error && <p id={`${id}-note-error`} role="alert" className="mt-1 text-sm text-destructive">{s.error}</p>}
                            <div className="mt-2 flex gap-2">
                              <button type="submit" className={`h-control-sm cursor-pointer rounded-md bg-primary px-3 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>保存备注</button>
                              <button type="button" onClick={() => dispatch({ type: 'close-note' })} className={QUIET}>取消</button>
                            </div>
                          </form>
                        ) : (
                          <div className="mt-4">
                            {to && (
                              <button
                                type="button"
                                aria-disabled={!!blocked}
                                aria-describedby={blocked ? `${id}-${c.id}-blocked` : undefined}
                                onClick={() => dispatch({ type: 'advance', id: c.id })}
                                className={`flex h-control-md w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-input bg-background px-3 text-sm font-strong text-foreground transition-colors not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-accent-foreground aria-disabled:cursor-not-allowed aria-disabled:bg-muted aria-disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                              >
                                <span className="sr-only">{c.name}</span>进入{labelOf(to)}<ArrowRight aria-hidden className="size-4" />
                              </button>
                            )}
                            {blocked && <p id={`${id}-${c.id}-blocked`} className="mt-1.5 text-sm text-muted-foreground">{blocked}</p>}
                            <div className="mt-2 -ml-2 flex flex-wrap justify-between gap-1">
                              <button type="button" data-note-trigger="" onClick={() => dispatch({ type: 'open-note', id: c.id })} className={QUIET}><MessageSquarePlus aria-hidden className="size-4" />备注<span className="sr-only">{c.name}</span></button>
                              <button type="button" onClick={() => dispatch({ type: 'reject', id: c.id })} className={`${QUIET} text-destructive`}>不合适<span className="sr-only">：{c.name}</span></button>
                            </div>
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          )
        })}
      </div>

      {rejected.length > 0 && (
        <div data-rejected={rejected.length} className="border-t border-border px-5 py-6 @3xl:px-8">
          <h3 className="text-base" style={HEADING}>不合适，{rejected.length} 人</h3>
          <ul className="mt-2 flex flex-col text-sm">
            {rejected.map(c => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-1">
                <span className="font-strong">{c.name}</span>
                <span className="text-muted-foreground">{ROLES[c.role]}，止步于{labelOf(c.stage)}</span>
                <button type="button" onClick={() => restore(c)} className={QUIET}>恢复<span className="sr-only">{c.name}</span></button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
