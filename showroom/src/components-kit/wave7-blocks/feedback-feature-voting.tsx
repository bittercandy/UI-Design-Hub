import { useEffect, useId, useReducer, useRef, type FormEvent } from 'react'
import { ChevronUp } from 'lucide-react'

export type Stage = 'open' | 'planned' | 'building' | 'shipped'
export type Sort = 'hot' | 'new'
export type Idea = {
  id: string
  title: string
  detail: string
  stage: Stage
  /** 不含自己的一票，排序只看这个数，点赞时列表不会跳动 */
  votes: number
  /** 提交于多少天前 */
  age: number
  by: string
  reply?: string
}

export const STAGES: Record<Stage, { label: string; tone: string }> = {
  open: { label: '收集中', tone: 'border-border text-foreground' },
  planned: { label: '已排期', tone: 'border-info text-info' },
  building: { label: '开发中', tone: 'border-warning text-warning' },
  shipped: { label: '已上线', tone: 'border-success text-success' }
}
export const STAGE_IDS = Object.keys(STAGES) as Stage[]

export const IDEAS: Idea[] = [
  { id: 'shared-book', title: '和家人共用一本账', detail: '我和爱人各记各的，月底要手动合到一起。希望能邀请对方加入同一本账。', stage: 'building', votes: 486, age: 64, by: '小满', reply: '正在内测，预计 8 月随 5.2 版本上线。' },
  { id: 'photo-receipt', title: '拍小票自动记账', detail: '超市小票上十几样东西，一条条输入太慢了。', stage: 'planned', votes: 372, age: 41, by: '阿远', reply: '已排进第四季度，会先支持超市和餐饮小票。' },
  { id: 'budget-warning', title: '预算快用完时提醒我', detail: '等看到超支已经晚了，用到八成的时候提醒一次就好。', stage: 'open', votes: 218, age: 6, by: '林一' },
  { id: 'travel-currency', title: '出国时自动换算汇率', detail: '旅行时想直接按当地货币记，再看折合多少人民币。', stage: 'open', votes: 154, age: 19, by: 'Mia' },
  { id: 'widget', title: '桌面小组件直接记一笔', detail: '打开应用再点加号要好几步，买杯咖啡都懒得记。', stage: 'shipped', votes: 531, age: 120, by: '老顾', reply: '5.0 版本已上线，长按桌面即可添加。' },
  { id: 'loan', title: '记录借出去的钱', detail: '借给朋友的钱不算支出，但总得记着谁还没还。', stage: 'open', votes: 97, age: 2, by: '十七' },
  { id: 'export-excel', title: '把一年的账导出成表格', detail: '年底想自己做个统计，现在只能一屏屏截图。', stage: 'planned', votes: 143, age: 33, by: '周周', reply: '会和年度账单一起提供。' }
]

export const HOT_WINDOW = 30
/** 热度：票数随提交时间衰减，新需求才有机会被看到；每过 30 天减半 */
export const heatOf = (i: Pick<Idea, 'votes' | 'age'>) => i.votes / 2 ** (i.age / HOT_WINDOW)
export const sortIdeas = (list: Idea[], sort: Sort) => list.toSorted((a, b) => (sort === 'hot' ? heatOf(b) - heatOf(a) : a.age - b.age))

const pairs = (text: string) => {
  const t = text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  return new Set(Array.from({ length: Math.max(0, t.length - 1) }, (_, i) => t.slice(i, i + 2)))
}
// 在记账应用里几乎每条都会出现，不能说明两条需求相似
const COMMON = ['记账', '应用']
/** 找出用词重合的已有需求，提醒先投票而不是重复提交；标题里的重合算两分，描述里的算一分 */
export function similarIdeas(list: Idea[], title: string) {
  const mine = [...pairs(title)].filter(p => !COMMON.includes(p))
  return list
    .map(idea => {
      const [head, body] = [pairs(idea.title), pairs(idea.detail)]
      return { idea, hit: mine.reduce((n, p) => n + (head.has(p) ? 2 : body.has(p) ? 1 : 0), 0) }
    })
    .filter(x => x.hit >= 2)
    .sort((a, b) => b.hit - a.hit)
    .slice(0, 2)
    .map(x => x.idea)
}

export type IdeaErrors = { title?: string; detail?: string }
export type VotingState = {
  ideas: Idea[]
  voted: string[]
  sort: Sort
  stage: Stage | 'all'
  title: string
  detail: string
  errors: IdeaErrors
  /** 需要把焦点带过去的条目；每次都是新对象，重复查看同一条也会生效 */
  focus: { id: string } | null
  notice: string
}
export type VotingAction =
  | { type: 'vote'; id: string }
  | { type: 'sort'; value: Sort }
  | { type: 'stage'; value: Stage | 'all' }
  | { type: 'title'; value: string }
  | { type: 'detail'; value: string }
  | { type: 'submit' }
  | { type: 'reveal'; id: string }

export const initialVotingState: VotingState = { ideas: IDEAS, voted: ['shared-book'], sort: 'hot', stage: 'all', title: '', detail: '', errors: {}, focus: null, notice: '' }

export const TITLE_MAX = 30
export function validateIdea(title: string, detail: string, list: Idea[]): IdeaErrors {
  const errors: IdeaErrors = {}
  const t = title.trim()
  if (t.length < 4) errors.title = t ? '标题太短，至少 4 个字' : '请用一句话写出你想要什么'
  else if (t.length > TITLE_MAX) errors.title = `标题最多 ${TITLE_MAX} 个字，现在多了 ${t.length - TITLE_MAX} 个`
  else if (list.some(i => i.title === t)) errors.title = '已经有同名的需求，直接给它投票就好'
  if (detail.trim().length < 8) errors.detail = '请说说在什么情况下需要它，至少 8 个字'
  return errors
}
export const votesOf = (s: Pick<VotingState, 'voted'>, i: Idea) => i.votes + (s.voted.includes(i.id) ? 1 : 0)
export const visibleIdeas = (s: VotingState) => sortIdeas(s.ideas.filter(i => s.stage === 'all' || i.stage === s.stage), s.sort)

export function votingReducer(s: VotingState, a: VotingAction): VotingState {
  switch (a.type) {
    case 'vote': {
      const idea = s.ideas.find(i => i.id === a.id)
      if (!idea || idea.stage === 'shipped') return s
      const had = s.voted.includes(a.id)
      return { ...s, voted: had ? s.voted.filter(x => x !== a.id) : [...s.voted, a.id], notice: had ? `已取消对“${idea.title}”的赞同` : `已赞同“${idea.title}”` }
    }
    case 'sort': return { ...s, sort: a.value, notice: '' }
    case 'stage': return { ...s, stage: a.value, notice: '' }
    case 'title': return { ...s, title: a.value, errors: { ...s.errors, title: undefined } }
    case 'detail': return { ...s, detail: a.value, errors: { ...s.errors, detail: undefined } }
    case 'submit': {
      const errors = validateIdea(s.title, s.detail, s.ideas)
      if (Object.keys(errors).length > 0) return { ...s, errors, notice: '' }
      const id = `mine-${s.ideas.length + 1}`
      const idea: Idea = { id, title: s.title.trim(), detail: s.detail.trim(), stage: 'open', votes: 0, age: 0, by: '你' }
      // 切到最新并取消筛选，保证刚提交的这条一定看得见；提交者默认赞同自己的需求
      return { ...s, ideas: [idea, ...s.ideas], voted: [...s.voted, id], sort: 'new', stage: 'all', title: '', detail: '', errors: {}, focus: { id }, notice: '需求已提交，你的一票也算上了' }
    }
    case 'reveal': return { ...s, stage: 'all', focus: { id: a.id }, notice: '' }
  }
}

const ageText = (days: number) => (days === 0 ? '刚刚' : days < 30 ? `${days} 天前` : `${Math.floor(days / 30)} 个月前`)

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FOCUS_WITHIN = 'has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const FIELD = `mt-1.5 block w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`

export function FeedbackFeatureVoting({ defaultState = initialVotingState }: { defaultState?: VotingState }) {
  const id = useId()
  const [s, dispatch] = useReducer(votingReducer, defaultState)
  const listRef = useRef<HTMLUListElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const list = visibleIdeas(s)
  const similar = similarIdeas(s.ideas, s.title)

  const focused = useRef(s.focus)

  // 提交新需求或查看相似需求后，把焦点带到那一条的标题上
  useEffect(() => {
    if (!s.focus || s.focus === focused.current) return
    focused.current = s.focus
    listRef.current?.querySelector<HTMLElement>(`[data-idea="${s.focus.id}"] h3`)?.focus()
  }, [s.focus])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'submit' })
    const first = Object.keys(validateIdea(s.title, s.detail, s.ideas))[0]
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <header className="px-5 pt-8 pb-6 @3xl:px-8">
        <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>你希望记账应用先做什么</h2>
        <p className="mt-1 max-w-prose text-sm text-muted-foreground">赞同你也想要的，或者提一个新的。热门排序会同时考虑票数和提交时间。</p>
      </header>

      <div className="grid grid-cols-1 border-t border-border @4xl:grid-cols-12">
        <div className="px-5 py-6 @3xl:px-8 @4xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <fieldset className="flex overflow-hidden rounded-md border border-input">
              <legend className="sr-only">排序</legend>
              {([['hot', '热门'], ['new', '最新']] as const).map(([value, label]) => (
                <label key={value} className={`relative inline-flex h-control-md cursor-pointer items-center px-4 text-sm has-checked:bg-primary has-checked:font-strong has-checked:text-primary-foreground max-md:min-h-touch ${FOCUS_WITHIN}`}>
                  <input type="radio" name={`${id}-sort`} checked={s.sort === value} onChange={() => dispatch({ type: 'sort', value })} className="sr-only" />
                  {label}
                </label>
              ))}
            </fieldset>
            <div className="flex items-center gap-2">
              <label htmlFor={`${id}-stage`} className="text-sm">进度</label>
              <select id={`${id}-stage`} value={s.stage} onChange={e => dispatch({ type: 'stage', value: e.target.value as Stage | 'all' })} className={`h-control-md cursor-pointer rounded-md border border-input bg-background px-3 text-sm max-md:min-h-touch ${FOCUS}`}>
                <option value="all">全部（{s.ideas.length}）</option>
                {STAGE_IDS.map(x => <option key={x} value={x}>{STAGES[x].label}（{s.ideas.filter(i => i.stage === x).length}）</option>)}
              </select>
            </div>
          </div>
          <p role="status" className="mt-3 min-h-5 text-sm text-success">{s.notice}</p>

          <ul ref={listRef} aria-label={s.sort === 'hot' ? '热门需求' : '最新需求'} className="mt-1 divide-y divide-border border-t border-border">
            {list.map(i => {
              const voted = s.voted.includes(i.id)
              const closed = i.stage === 'shipped'
              return (
                <li key={i.id} data-idea={i.id} data-voted={voted} className="flex items-start gap-4 py-5 @xl:gap-6">
                  <button
                    type="button"
                    aria-pressed={closed ? undefined : voted}
                    disabled={closed}
                    onClick={() => dispatch({ type: 'vote', id: i.id })}
                    className={`flex w-16 shrink-0 cursor-pointer flex-col items-center rounded-md border-2 border-input bg-background py-2 text-foreground transition-colors enabled:hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground disabled:cursor-default disabled:border-transparent disabled:text-muted-foreground motion-reduce:transition-none ${FOCUS}`}
                  >
                    <ChevronUp aria-hidden className={`size-5 ${closed ? 'invisible' : ''}`} />
                    <span className="font-numeric text-lg font-strong tabular-nums">{votesOf(s, i)}</span>
                    <span className="sr-only">票，{closed ? '已上线，投票结束' : `赞同“${i.title}”`}</span>
                  </button>
                  <article className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <h3 tabIndex={-1} className="rounded-sm text-lg focus:outline-2 focus:outline-offset-2 focus:outline-ring" style={HEADING}>{i.title}</h3>
                      <span data-stage={i.stage} className={`rounded-full border px-2.5 text-sm ${STAGES[i.stage].tone}`}>{STAGES[i.stage].label}</span>
                    </div>
                    <p className="mt-1 max-w-prose break-words">{i.detail}</p>
                    <p className="mt-1.5 text-sm text-muted-foreground">{i.by}，{ageText(i.age)}</p>
                    {i.reply && <p className="mt-3 max-w-prose border-l-2 border-primary pl-3 text-sm"><span className="font-strong">产品团队：</span>{i.reply}</p>}
                  </article>
                </li>
              )
            })}
          </ul>
        </div>

        <form ref={formRef} noValidate onSubmit={submit} aria-labelledby={`${id}-new`} className="border-border bg-card px-5 py-6 text-card-foreground @max-4xl:border-t @3xl:px-8 @4xl:col-span-4 @4xl:border-l">
          <h3 id={`${id}-new`} className="text-lg" style={HEADING}>提一个新需求</h3>
          <div className="mt-4">
            <label htmlFor={`${id}-idea`} className="text-sm font-strong">你想要什么</label>
            <input id={`${id}-idea`} name="title" type="text" value={s.title} onChange={e => dispatch({ type: 'title', value: e.target.value })} placeholder="例如：按标签统计支出" autoComplete="off" aria-invalid={Boolean(s.errors.title)} aria-describedby={s.errors.title ? `${id}-idea-error` : undefined} className={`${FIELD} h-control-md`} />
            {s.errors.title && <p id={`${id}-idea-error`} className="mt-1.5 text-sm text-destructive">{s.errors.title}</p>}
          </div>
          <div aria-live="polite">
            {similar.length > 0 && (
              <div data-similar={similar.length} className="mt-3 rounded-md bg-surface-sunken p-3 text-sm">
                <p>有人提过类似的，投票会更快被看到：</p>
                <ul className="mt-1.5 flex flex-col gap-1.5">
                  {similar.map(i => (
                    <li key={i.id}>
                      <button type="button" onClick={() => dispatch({ type: 'reveal', id: i.id })} className={`cursor-pointer rounded-sm text-left font-strong text-primary underline underline-offset-4 max-md:min-h-touch ${FOCUS}`}>
                        {i.title}（{votesOf(s, i)} 票）
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="mt-4">
            <label htmlFor={`${id}-detail`} className="text-sm font-strong">什么时候会用到</label>
            <textarea id={`${id}-detail`} name="detail" rows={4} value={s.detail} onChange={e => dispatch({ type: 'detail', value: e.target.value })} aria-invalid={Boolean(s.errors.detail)} aria-describedby={s.errors.detail ? `${id}-detail-error` : undefined} className={`${FIELD} resize-y py-2`} />
            {s.errors.detail && <p id={`${id}-detail-error`} className="mt-1.5 text-sm text-destructive">{s.errors.detail}</p>}
          </div>
          <button type="submit" className={`mt-5 inline-flex h-control-md cursor-pointer items-center rounded-md bg-primary px-5 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>提交需求</button>
        </form>
      </div>
    </section>
  )
}
