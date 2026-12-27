import { useEffect, useId, useReducer, useRef, type FormEvent } from 'react'
import { CircleCheck, CircleX, Clock, FileText, LoaderCircle, RefreshCw } from 'lucide-react'

export type IndexStatus = 'indexed' | 'indexing' | 'queued' | 'failed'
export type KnowledgeDoc = { id: string; title: string; size: string; updated: string; status: IndexStatus; error?: string }
export type Chunk = { id: string; docId: string; section: string; text: string }
export type Hit = { chunk: Chunk; score: number }
export type Segment = { text: string; hit: boolean }

export const DOCS: KnowledgeDoc[] = [
  { id: 'leave', title: '员工休假制度', size: '248 KB', updated: '7月12日', status: 'indexed' },
  { id: 'expense', title: '差旅与报销指南', size: '1.2 MB', updated: '7月18日', status: 'indexed' },
  { id: 'onboarding', title: '新人入职手册', size: '3.6 MB', updated: '6月30日', status: 'indexed' },
  { id: 'security', title: '信息安全规范', size: '864 KB', updated: '今天', status: 'queued' },
  { id: 'leave-2026', title: '2026 年休假补充通知', size: '96 KB', updated: '今天', status: 'failed', error: '扫描件里没有可识别的文字，已改用文字识别，可以重试' }
]

export const CHUNKS: Chunk[] = [
  { id: 'leave-1', docId: 'leave', section: '年假额度', text: '工作满一年不满十年的员工，每年享有 5 天年假。满十年不满二十年的，每年 10 天。' },
  { id: 'leave-2', docId: 'leave', section: '年假结转', text: '当年没有休完的年假可以结转到次年 3 月 31 日，逾期自动作废。结转天数最多 5 天。' },
  { id: 'leave-3', docId: 'leave', section: '病假', text: '病假超过两天需要提供医院证明。病假期间工资按基本工资的八成发放。' },
  { id: 'expense-1', docId: 'expense', section: '住宿标准', text: '出差住宿标准为一线城市每晚 600 元，其他城市每晚 400 元，超出部分由个人承担。' },
  { id: 'expense-2', docId: 'expense', section: '提交时限', text: '报销单应在出差结束后 30 天内提交，并附上电子发票。审批通过后五个工作日到账。' },
  { id: 'expense-3', docId: 'expense', section: '交通', text: '市内交通凭行程单报销。高铁四小时以内的行程不报销机票。' },
  { id: 'onboarding-1', docId: 'onboarding', section: '第一周', text: '入职第一天领取电脑和门禁卡。账号由部门助理提前开通，遇到问题联系服务台。' },
  { id: 'onboarding-2', docId: 'onboarding', section: '试用期', text: '试用期为三个月，期间同样享有病假。转正前两周由直属主管安排评估面谈。' },
  { id: 'security-1', docId: 'security', section: '设备', text: '离开座位要锁定电脑屏幕。电脑丢失后一小时内联系服务台，远程清除数据。' },
  { id: 'security-2', docId: 'security', section: '账号', text: '账号密码至少 12 位，并开启两步验证。不得与同事共用账号。' },
  { id: 'leave-2026-1', docId: 'leave-2026', section: '结转延期', text: '2026 年没有休完的年假，结转期限延长到次年 6 月 30 日，结转天数最多 8 天。' }
]

export const chunksOf = (docId: string) => CHUNKS.filter(c => c.docId === docId)
export const EXAMPLES = ['没休完的年假可以结转吗', '出差住宿标准是多少', '电脑丢失怎么办']

// 单独出现时没有检索意义的虚词，剔除后再切词
const STOP = /怎么办|怎么|多少|什么|可以|没有|[的了吗呢是在和与或请我你要有没]/g

/** 中文按相邻两字切分，英文与数字按整词切分。演示用的轻量召回，不依赖模型。 */
export function termsOf(query: string): string[] {
  const terms = new Set<string>()
  for (const part of query.toLowerCase().replace(STOP, ' ').match(/[a-z0-9]+|[\u4e00-\u9fff]+/g) ?? []) {
    if (/^[a-z0-9]/.test(part)) terms.add(part)
    else for (let i = 0; i < part.length - 1; i++) terms.add(part.slice(i, i + 2))
  }
  return [...terms]
}

export function scoreChunk(chunk: Chunk, terms: string[]) {
  if (terms.length === 0) return 0
  const text = `${chunk.section} ${chunk.text}`.toLowerCase()
  return Math.round((terms.filter(t => text.includes(t)).length / terms.length) * 100)
}

/** 只检索已完成索引的文档；同分时保持文档原有顺序。 */
export function retrieve(query: string, docs: KnowledgeDoc[], topK: number, threshold: number): Hit[] {
  const terms = termsOf(query)
  const ready = new Set(docs.filter(d => d.status === 'indexed').map(d => d.id))
  return CHUNKS
    .filter(c => ready.has(c.docId))
    .map(chunk => ({ chunk, score: scoreChunk(chunk, terms) }))
    .filter(h => h.score > 0 && h.score >= threshold)
    .toSorted((a, b) => b.score - a.score)
    .slice(0, topK)
}

/** 把原文切成命中与未命中的片段，相邻或重叠的命中会合并。 */
export function highlight(text: string, terms: string[]): Segment[] {
  const lower = text.toLowerCase()
  const marks = Array.from({ length: text.length }, () => false)
  for (const t of terms) for (let i = lower.indexOf(t); i >= 0; i = lower.indexOf(t, i + 1)) marks.fill(true, i, i + t.length)
  const out: Segment[] = []
  for (let i = 0; i < text.length; i++) {
    const current = out[out.length - 1]
    if (current && current.hit === marks[i]) current.text += text[i]
    else out.push({ text: text[i], hit: marks[i] })
  }
  return out
}

/** 从每个来源摘出最相关的一句，原文照录，因此每句话都能追溯到出处；明显弱于首条的来源只列出、不写进回答。 */
export function extractAnswer(hits: Hit[], terms: string[]) {
  return hits.slice(0, 2).filter(h => h.score * 2 >= hits[0].score).map((h, i) => {
    const sentences = h.chunk.text.match(/[^。]+。/g) ?? [h.chunk.text]
    const count = (x: string) => terms.filter(t => x.toLowerCase().includes(t)).length
    return { text: sentences.toSorted((a, b) => count(b) - count(a))[0], source: i + 1, chunkId: h.chunk.id }
  })
}

export type RagState = {
  docs: KnowledgeDoc[]
  query: string
  topK: number
  threshold: number
  /** 最近一次检索的条件；修改输入框不会影响已有结果 */
  search: { query: string; topK: number; threshold: number } | null
  error: string
  active: string | null
  notice: string
}
export type RagAction =
  | { type: 'query'; value: string }
  | { type: 'top-k'; value: number }
  | { type: 'threshold'; value: number }
  | { type: 'search'; query?: string }
  | { type: 'cite'; id: string }
  | { type: 'index'; id: string }
  | { type: 'indexed'; id: string }

const FIRST = { query: EXAMPLES[0], topK: 3, threshold: 30 }
export const initialRagState: RagState = { docs: DOCS, ...FIRST, search: FIRST, error: '', active: null, notice: '' }

const setStatus = (docs: KnowledgeDoc[], id: string, status: IndexStatus) => docs.map(d => (d.id === id ? { ...d, status, error: undefined } : d))

export function ragReducer(s: RagState, a: RagAction): RagState {
  switch (a.type) {
    case 'query':
      return { ...s, query: a.value, error: '' }
    case 'top-k':
      return { ...s, topK: Math.min(5, Math.max(1, a.value)) }
    case 'threshold':
      return { ...s, threshold: Math.min(100, Math.max(0, a.value)) }
    case 'search': {
      const query = (a.query ?? s.query).trim()
      if (termsOf(query).length === 0) return { ...s, query, error: '问题太短，请至少写出一个具体的词，例如“年假”' }
      return { ...s, query, error: '', active: null, search: { query, topK: s.topK, threshold: s.threshold } }
    }
    case 'cite':
      return { ...s, active: a.id }
    case 'index': {
      const doc = s.docs.find(d => d.id === a.id)
      if (!doc || doc.status === 'indexed' || doc.status === 'indexing') return s
      return { ...s, docs: setStatus(s.docs, a.id, 'indexing'), notice: `正在索引《${doc.title}》` }
    }
    case 'indexed': {
      const doc = s.docs.find(d => d.id === a.id)
      if (doc?.status !== 'indexing') return s
      return { ...s, docs: setStatus(s.docs, a.id, 'indexed'), notice: `《${doc.title}》已完成索引，检索结果已更新` }
    }
  }
}

const STATUS: Record<IndexStatus, { label: string; tone: string; icon: typeof Clock }> = {
  indexed: { label: '已索引', tone: 'text-success', icon: CircleCheck },
  indexing: { label: '索引中', tone: 'text-info', icon: LoaderCircle },
  queued: { label: '排队中', tone: 'text-muted-foreground', icon: Clock },
  failed: { label: '索引失败', tone: 'text-destructive', icon: CircleX }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const LINK = `cursor-pointer rounded-sm text-left text-sm font-strong text-primary underline underline-offset-4 max-md:min-h-touch ${FOCUS}`

export function AiKnowledgeBaseRag({ defaultState = initialRagState }: { defaultState?: RagState }) {
  const id = useId()
  const [s, dispatch] = useReducer(ragReducer, defaultState)
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const sourcesRef = useRef<HTMLOListElement>(null)
  const docsRef = useRef<HTMLUListElement>(null)
  const hits = s.search ? retrieve(s.search.query, s.docs, s.search.topK, s.search.threshold) : []
  const terms = s.search ? termsOf(s.search.query) : []
  const answer = extractAnswer(hits, terms)
  const indexed = s.docs.filter(d => d.status === 'indexed')
  const chunkTotal = indexed.reduce((n, d) => n + chunksOf(d.id).length, 0)
  const titleOf = (docId: string) => s.docs.find(d => d.id === docId)!.title
  const cited = (docId: string) => hits.some(h => h.chunk.docId === docId)

  // 模拟后台索引：各文档独立计时，离开页面时全部清理
  useEffect(() => {
    for (const d of s.docs) {
      if (d.status !== 'indexing' || timers.current.has(d.id)) continue
      timers.current.set(d.id, setTimeout(() => {
        timers.current.delete(d.id)
        dispatch({ type: 'indexed', id: d.id })
      }, 1200))
    }
  }, [s.docs])
  useEffect(() => {
    const pending = timers.current
    return () => {
      pending.forEach(clearTimeout)
      pending.clear()
    }
  }, [])

  const search = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'search' })
  }
  const cite = (chunkId: string) => {
    dispatch({ type: 'cite', id: chunkId })
    sourcesRef.current?.querySelector<HTMLElement>(`[data-source="${chunkId}"]`)?.focus()
  }
  const startIndex = (docId: string) => {
    // 按钮在索引期间消失，先把焦点交给所在的文档行
    docsRef.current?.querySelector<HTMLElement>(`[data-doc="${docId}"]`)?.focus()
    dispatch({ type: 'index', id: docId })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <header className="px-5 pt-8 pb-6 @3xl:px-8">
        <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>行政制度知识库</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {s.docs.length} 份文档中有 <span className="font-numeric text-foreground tabular-nums">{indexed.length}</span> 份可供检索，共 <span data-chunks={chunkTotal} className="font-numeric text-foreground tabular-nums">{chunkTotal}</span> 个分块
        </p>
      </header>

      <div className="grid grid-cols-1 border-t border-border @4xl:grid-cols-12">
        <div className="min-w-0 border-border px-5 py-6 @max-4xl:order-last @max-4xl:border-t @3xl:px-8 @4xl:col-span-5 @4xl:border-r">
          <h3 className="text-lg" style={HEADING}>文档</h3>
          <p role="status" className="mt-1 min-h-5 text-sm text-muted-foreground">{s.notice}</p>
          <ul ref={docsRef} aria-label="文档列表" className="mt-2 divide-y divide-border border-y border-border">
            {s.docs.map(d => {
              const st = STATUS[d.status]
              return (
                <li key={d.id} data-doc={d.id} data-status={d.status} data-cited={cited(d.id)} tabIndex={-1} className="flex items-start gap-3 py-3.5 outline-none">
                  <FileText aria-hidden className={`mt-0.5 size-5 shrink-0 ${cited(d.id) ? 'text-primary' : 'text-muted-foreground'}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-strong">{d.title}</p>
                    <p className="text-sm text-muted-foreground">{d.updated}更新，{d.size}</p>
                    {d.error && <p className="mt-1 text-sm text-destructive">{d.error}</p>}
                    {(d.status === 'failed' || d.status === 'queued') && (
                      <button type="button" onClick={() => startIndex(d.id)} className={`mt-1.5 inline-flex items-center gap-1.5 ${LINK}`}>
                        <RefreshCw aria-hidden className="size-4" />{d.status === 'failed' ? '重试' : '立即索引'}<span className="sr-only">{d.title}</span>
                      </button>
                    )}
                  </div>
                  <div className="shrink-0 text-right text-sm">
                    <p className={`inline-flex items-center gap-1.5 ${st.tone}`}><st.icon aria-hidden className="size-4" />{st.label}</p>
                    {d.status === 'indexed' && <p className="font-numeric tabular-nums">{chunksOf(d.id).length} 个分块</p>}
                    {cited(d.id) && <p className="text-primary">本次引用</p>}
                  </div>
                </li>
              )
            })}
          </ul>
        </div>

        <div className="min-w-0 px-5 py-6 @3xl:px-8 @4xl:col-span-7">
          <h3 className="text-lg" style={HEADING}>检索测试</h3>
          <form noValidate onSubmit={search} className="mt-3">
            <label htmlFor={`${id}-query`} className="mb-1 block text-sm">像员工一样提问</label>
            <div className="flex gap-2">
              <input
                id={`${id}-query`}
                type="text"
                autoComplete="off"
                value={s.query}
                onChange={e => dispatch({ type: 'query', value: e.target.value })}
                aria-invalid={!!s.error}
                aria-describedby={s.error ? `${id}-error` : undefined}
                className={`h-control-lg min-w-0 flex-1 rounded-md border border-input bg-background px-4 text-base text-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`}
              />
              <button type="submit" className={`h-control-lg shrink-0 cursor-pointer rounded-md bg-primary px-5 text-base font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>检索</button>
            </div>
            {s.error && <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-destructive">{s.error}</p>}
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              {EXAMPLES.map(x => <button key={x} type="button" onClick={() => dispatch({ type: 'search', query: x })} className={LINK}>{x}</button>)}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-5 text-sm">
              <div>
                <label htmlFor={`${id}-topk`} className="flex justify-between gap-2">最多返回<span className="font-numeric tabular-nums">{s.topK} 条</span></label>
                <input id={`${id}-topk`} type="range" min={1} max={5} value={s.topK} onChange={e => dispatch({ type: 'top-k', value: Number(e.target.value) })} className={`mt-1 block w-full cursor-pointer accent-primary max-md:min-h-touch ${FOCUS}`} />
              </div>
              <div>
                <label htmlFor={`${id}-threshold`} className="flex justify-between gap-2">最低匹配度<span className="font-numeric tabular-nums">{s.threshold}%</span></label>
                <input id={`${id}-threshold`} type="range" min={0} max={100} step={5} value={s.threshold} onChange={e => dispatch({ type: 'threshold', value: Number(e.target.value) })} className={`mt-1 block w-full cursor-pointer accent-primary max-md:min-h-touch ${FOCUS}`} />
              </div>
            </div>
          </form>

          {s.search && (
            <div data-hits={hits.length} className="mt-7">
              <p role="status" className="text-sm text-muted-foreground">“{s.search.query}”召回 {hits.length} 个分块</p>
              {hits.length === 0 ? (
                <div className="mt-3 rounded-md bg-surface-sunken p-5">
                  <p className="text-base font-strong">已索引的文档里没有找到答案</p>
                  <p className="mt-1 text-sm">可以降低最低匹配度，或者先完成其余文档的索引再试。</p>
                </div>
              ) : (
                <>
                  <div className="mt-3 rounded-md bg-surface-sunken p-5">
                    <h4 className="text-sm text-muted-foreground">摘录回答</h4>
                    <p className="mt-1 max-w-prose text-lg">
                      {answer.map(x => (
                        <span key={x.chunkId}>
                          {x.text}
                          <button
                            type="button"
                            aria-pressed={s.active === x.chunkId}
                            onClick={() => cite(x.chunkId)}
                            className={`mx-1 inline-flex h-6 min-w-6 cursor-pointer items-center justify-center rounded-sm border border-primary px-1 align-middle font-numeric text-sm font-strong text-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground max-md:min-h-touch max-md:min-w-touch ${FOCUS}`}
                          >
                            <span className="sr-only">查看来源</span>{x.source}
                          </button>
                        </span>
                      ))}
                    </p>
                  </div>

                  <h4 className="mt-6 text-base font-strong">引用来源</h4>
                  <ol ref={sourcesRef} aria-label="引用来源" className="mt-2 flex flex-col gap-3">
                    {hits.map((h, i) => (
                      <li
                        key={h.chunk.id}
                        data-source={h.chunk.id}
                        data-active={s.active === h.chunk.id}
                        tabIndex={-1}
                        className={`rounded-md border-2 bg-card p-4 text-card-foreground outline-none ${s.active === h.chunk.id ? 'border-primary' : 'border-border'}`}
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                          <p><span className="font-numeric font-strong tabular-nums">{i + 1}</span> <span className="font-strong">{titleOf(h.chunk.docId)}</span>，{h.chunk.section}</p>
                          <p>匹配度 <span className="font-numeric font-strong tabular-nums">{h.score}%</span></p>
                        </div>
                        <p className="mt-2 text-base">
                          {highlight(h.chunk.text, terms).map((x, n) => (x.hit
                            ? <mark key={n} className="rounded-sm bg-secondary font-strong text-secondary-foreground underline decoration-primary decoration-2 underline-offset-4">{x.text}</mark>
                            : <span key={n}>{x.text}</span>))}
                        </p>
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
