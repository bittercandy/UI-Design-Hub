import { useEffect, useId, useReducer } from 'react'
import { BookMarked, MessageSquareText, Pause, Play, ReceiptText, RotateCcw, Search, SkipBack, SkipForward, Sparkles, TriangleAlert } from 'lucide-react'

export type ToolId = 'search_stock' | 'get_order' | 'hold_book'
export type CaseId = 'find' | 'order'
export type Step = { kind: 'think' | 'tool' | 'blocked' | 'answer'; title: string; body: string; tool?: ToolId; args?: string; ms: number; tokens: number }

export const TOOLS: Record<ToolId, { label: string; hint: string; Icon: typeof Search }> = {
  search_stock: { label: '查库存', hint: '按书名和版本查找在架旧书', Icon: Search },
  get_order: { label: '查订单', hint: '读取订单状态与物流', Icon: ReceiptText },
  hold_book: { label: '预留图书', hint: '为顾客保留 24 小时，会改动库存', Icon: BookMarked }
}
export const TOOL_IDS = Object.keys(TOOLS) as ToolId[]
export const CASES: Record<CaseId, string> = {
  find: '有没有 1982 年版的《城南旧事》？有的话帮我留一本。',
  order: '我上周买的书怎么还没到？订单号 SY-3307。'
}
export const CASE_IDS = Object.keys(CASES) as CaseId[]
/** 系统提示里出现这句话时，会改动库存的工具要等顾客同意 */
export const CONSENT = '先征得顾客同意'
export const DEFAULT_PROMPT = `你是拾页旧书店的客服。只根据工具返回的结果回答，查不到就直说。\n预留图书前${CONSENT}。\n回答不超过三句话。`

export type Config = { prompt: string; tools: ToolId[]; temperature: number; case: CaseId }

export const toneOf = (t: number) => (t <= 0.3 ? 'steady' : t <= 0.7 ? 'balanced' : 'loose')
export const TONES = { steady: '每次回答几乎一样', balanced: '措辞略有变化', loose: '更随意，也更容易跑题' }

/** 粗略估算：汉字约 1 个，其余字符约 4 个合 1 个 */
export function estimateTokens(text: string) {
  const han = text.match(/\p{Script=Han}/gu)?.length ?? 0
  return han + Math.ceil((text.length - han) / 4)
}

/** 演示用的确定性运行：同样的配置总是得到同样的轨迹，不会请求真实模型 */
export function buildRun(c: Config): Step[] {
  const tone = toneOf(c.temperature)
  const has = (t: ToolId) => c.tools.includes(t)
  const step = (kind: Step['kind'], title: string, body: string, ms: number, extra: Partial<Step> = {}): Step => ({ kind, title, body, ms, tokens: estimateTokens(body + (extra.args ?? '')), ...extra })
  const call = (tool: ToolId, args: string, body: string, ms: number) => step('tool', TOOLS[tool].label, body, ms, { tool, args })
  const blocked = (tool: ToolId) => step('blocked', `需要“${TOOLS[tool].label}”，但它已关闭`, '跳过这一步，用现有信息回答。', 120, { tool })
  const answer = (body: string) => step('answer', '回答顾客', { steady: body, balanced: `你好，${body}`, loose: `你好呀，${body}顺便说一句，雨天来店里翻旧书最舒服。` }[tone], 940)

  if (c.case === 'order') {
    const start = step('think', '理解问题', '顾客在问订单 SY-3307 的进度，需要先查订单。', 620)
    return has('get_order')
      ? [start, call('get_order', '{ "order_id": "SY-3307" }', '{ "status": "运输中", "last_scan": "嘉兴转运中心", "eta": "2026-07-23" }', 380), answer('SY-3307 正在路上，昨晚到了嘉兴转运中心，预计 7 月 23 日送到。')]
      : [start, blocked('get_order'), answer('我现在查不到订单进度，请把订单号发给店员，他们会尽快回复你。')]
  }
  const start = step('think', '理解问题', '顾客想要 1982 年版的《城南旧事》，并希望预留。先查库存。', 700)
  if (!has('search_stock')) return [start, blocked('search_stock'), answer('我现在查不到库存，没法确认有没有这一版。')]
  const found = [start, call('search_stock', '{ "title": "城南旧事", "year": 1982 }', '{ "count": 1, "id": "B-0419", "condition": "八品，扉页有签名", "price": 68 }', 450)]
  if (c.prompt.includes(CONSENT)) return [...found, step('think', '决定下一步', '系统提示要求预留前先征得顾客同意，先报品相和价格。', 510), answer('有一本 1982 年版，八品，扉页有前主人的签名，68 元。要为你保留 24 小时吗？')]
  if (!has('hold_book')) return [...found, blocked('hold_book'), answer('有一本 1982 年版，八品，68 元。我这里不能预留，建议尽快下单。')]
  return [...found, call('hold_book', '{ "id": "B-0419", "hours": 24 }', '{ "held": true, "until": "2026-07-22 14:05" }', 330), answer('有一本 1982 年版，八品，68 元，已经为你保留到明天 14:05。')]
}

export type PlaygroundState = { config: Config; run: { config: Config; steps: Step[] }; /** 已经展示的步数 */ shown: number; playing: boolean }
export type PlaygroundAction =
  | { type: 'prompt'; value: string }
  | { type: 'tool'; id: ToolId }
  | { type: 'temperature'; value: number }
  | { type: 'case'; value: CaseId }
  | { type: 'reset' }
  | { type: 'run' }
  | { type: 'play' }
  | { type: 'tick' }
  | { type: 'seek'; value: number }

const DEFAULTS: Config = { prompt: DEFAULT_PROMPT, tools: [...TOOL_IDS], temperature: 0.3, case: 'find' }
const FIRST = buildRun(DEFAULTS)
export const initialPlaygroundState: PlaygroundState = { config: DEFAULTS, run: { config: DEFAULTS, steps: FIRST }, shown: FIRST.length, playing: false }

export const isStale = (s: PlaygroundState) => JSON.stringify(s.config) !== JSON.stringify(s.run.config)
const edit = (s: PlaygroundState, patch: Partial<Config>): PlaygroundState => ({ ...s, config: { ...s.config, ...patch } })

export function playgroundReducer(s: PlaygroundState, a: PlaygroundAction): PlaygroundState {
  const total = s.run.steps.length
  switch (a.type) {
    case 'prompt': return edit(s, { prompt: a.value })
    // 按固定顺序保存，关掉再打开不会被当成改动
    case 'tool': return edit(s, { tools: TOOL_IDS.filter(t => (t === a.id) !== s.config.tools.includes(t)) })
    case 'temperature': return Number.isFinite(a.value) ? edit(s, { temperature: Math.min(1, Math.max(0, Math.round(a.value * 10) / 10)) }) : s
    case 'case': return edit(s, { case: a.value })
    case 'reset': return { ...s, config: DEFAULTS }
    case 'run': return s.config.prompt.trim() ? { ...s, run: { config: s.config, steps: buildRun(s.config) }, shown: 1, playing: true } : s
    case 'play': return s.playing ? { ...s, playing: false } : { ...s, playing: true, shown: s.shown >= total ? 1 : s.shown }
    case 'tick': {
      if (!s.playing) return s
      const shown = Math.min(total, s.shown + 1)
      return { ...s, shown, playing: shown < total }
    }
    case 'seek': return { ...s, playing: false, shown: Math.min(total, Math.max(1, a.value)) }
  }
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(2)} 秒`

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const ICON = `inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-input bg-background text-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch max-md:min-w-touch ${FOCUS}`
const KIND_ICON = { think: Sparkles, tool: Search, blocked: TriangleAlert, answer: MessageSquareText }

export function AiAgentPlaygroundSplit({ defaultState = initialPlaygroundState }: { defaultState?: PlaygroundState }) {
  const id = useId()
  const [s, dispatch] = useReducer(playgroundReducer, defaultState)
  const { config, run, shown, playing } = s
  const steps = run.steps.slice(0, shown)
  const current = steps[steps.length - 1]
  const spent = steps.reduce((n, x) => n + x.ms, 0)
  const tokens = steps.reduce((n, x) => n + x.tokens, 0)
  const next = run.steps[shown]
  const empty = !config.prompt.trim()

  useEffect(() => {
    if (!playing || !next) return
    // 按每步的真实耗时回放，并留出最短的阅读时间
    const timer = setTimeout(() => dispatch({ type: 'tick' }), Math.max(600, next.ms))
    return () => clearTimeout(timer)
  }, [playing, next])

  return (
    <section aria-label="智能体调试工作台" className="@container bg-background text-foreground">
      <header className="flex flex-wrap items-end justify-between gap-5 px-5 pt-8 pb-6 @3xl:px-8">
        <div className="min-w-0">
          <h2 className="text-2xl" style={HEADING}>调试旧书店客服</h2>
          <p className="mt-1 text-sm text-muted-foreground">示例轨迹在本地生成，不会请求模型，也不会真的预留图书</p>
        </div>
        <button type="button" onClick={() => dispatch({ type: 'reset' })} className={`inline-flex h-control-md cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}><RotateCcw aria-hidden className="size-4" />恢复默认配置</button>
      </header>

      <div className="grid grid-cols-1 border-t border-border @4xl:grid-cols-12">
        <form onSubmit={e => { e.preventDefault(); dispatch({ type: 'run' }) }} className="flex min-w-0 flex-col gap-6 px-5 py-6 @3xl:px-8 @4xl:col-span-5">
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor={`${id}-prompt`} className="font-strong">系统提示</label>
              <span className="text-sm text-muted-foreground">约 {estimateTokens(config.prompt)} tokens</span>
            </div>
            <textarea id={`${id}-prompt`} rows={6} value={config.prompt} onChange={e => dispatch({ type: 'prompt', value: e.target.value })} aria-invalid={empty} aria-describedby={`${id}-prompt-note`} className={`mt-2 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground aria-invalid:border-destructive ${FOCUS}`} />
            <p id={`${id}-prompt-note`} className={`mt-1 text-sm ${empty ? 'text-destructive' : 'text-muted-foreground'}`}>{empty ? '写下系统提示后才能运行' : config.prompt.includes(CONSENT) ? '预留图书前会先问顾客' : `没有“${CONSENT}”，会直接预留图书`}</p>
          </div>

          <fieldset className="min-w-0">
            <legend className="font-strong">可用工具</legend>
            <div className="mt-2 divide-y divide-border border-y border-border">
              {TOOL_IDS.map(t => {
                const { Icon, label, hint } = TOOLS[t]
                return (
                  <label key={t} data-tool={t} className="flex cursor-pointer items-center gap-3 py-2.5 text-sm max-md:min-h-touch">
                    <Icon aria-hidden className="size-4 shrink-0" />
                    <span className="min-w-0 flex-1"><span className="font-strong">{label}</span><span className="block text-muted-foreground">{hint}</span></span>
                    <input type="checkbox" role="switch" checked={config.tools.includes(t)} onChange={() => dispatch({ type: 'tool', id: t })} className={`size-5 shrink-0 cursor-pointer accent-primary ${FOCUS}`} />
                  </label>
                )
              })}
            </div>
          </fieldset>

          <div>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor={`${id}-temperature`} className="font-strong">温度</label>
              <output htmlFor={`${id}-temperature`} className="font-numeric tabular-nums">{config.temperature.toFixed(1)}</output>
            </div>
            <input id={`${id}-temperature`} type="range" min={0} max={1} step={0.1} value={config.temperature} aria-valuetext={`${config.temperature.toFixed(1)}，${TONES[toneOf(config.temperature)]}`} onChange={e => dispatch({ type: 'temperature', value: Number(e.target.value) })} className={`mt-2 w-full cursor-pointer accent-primary max-md:min-h-touch ${FOCUS}`} />
            <p className="text-sm text-muted-foreground">{TONES[toneOf(config.temperature)]}</p>
          </div>

          <fieldset className="min-w-0">
            <legend className="font-strong">顾客的问题</legend>
            <div className="mt-2 flex flex-col gap-2">
              {CASE_IDS.map(k => (
                <label key={k} className="flex cursor-pointer items-start gap-3 rounded-md border border-input px-3 py-2.5 text-sm has-checked:border-primary has-checked:bg-secondary has-checked:text-secondary-foreground max-md:min-h-touch">
                  <input type="radio" name={`${id}-case`} checked={config.case === k} onChange={() => dispatch({ type: 'case', value: k })} className={`mt-1 size-4 shrink-0 cursor-pointer accent-primary ${FOCUS}`} />{CASES[k]}
                </label>
              ))}
            </div>
          </fieldset>
          <button type="submit" disabled={empty} className={`inline-flex h-control-lg cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-5 font-strong text-primary-foreground transition-colors hover:bg-primary/88 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}><Play aria-hidden className="size-4" />运行</button>
        </form>

        <div className="flex min-w-0 flex-col border-border bg-card text-card-foreground @max-4xl:border-t @4xl:col-span-7 @4xl:border-l">
          <div className="border-b border-border px-5 py-5 @3xl:px-8">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h3 className="text-lg" style={HEADING}>运行轨迹</h3>
              <p className="font-numeric text-sm text-muted-foreground tabular-nums">{seconds(spent)}，{tokens} tokens</p>
            </div>
            <div role="group" aria-label="回放" className="mt-3 flex items-center gap-2">
              <button type="button" onClick={() => dispatch({ type: 'play' })} className={ICON}>{playing ? <Pause aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}<span className="sr-only">{playing ? '暂停' : shown >= run.steps.length ? '从头回放' : '继续回放'}</span></button>
              <button type="button" disabled={shown <= 1} onClick={() => dispatch({ type: 'seek', value: shown - 1 })} className={ICON}><SkipBack aria-hidden className="size-4" /><span className="sr-only">上一步</span></button>
              <button type="button" disabled={shown >= run.steps.length} onClick={() => dispatch({ type: 'seek', value: shown + 1 })} className={ICON}><SkipForward aria-hidden className="size-4" /><span className="sr-only">下一步</span></button>
              <label htmlFor={`${id}-seek`} className="sr-only">回放进度</label>
              <input id={`${id}-seek`} type="range" min={1} max={run.steps.length} step={1} value={shown} aria-valuetext={`第 ${shown} 步，${current.title}`} onChange={e => dispatch({ type: 'seek', value: Number(e.target.value) })} className={`min-w-0 flex-1 cursor-pointer accent-primary max-md:min-h-touch ${FOCUS}`} />
              <span className="shrink-0 font-numeric text-sm tabular-nums">{shown} / {run.steps.length}</span>
            </div>
            <p role="status" className="sr-only">{`第 ${shown} 步，共 ${run.steps.length} 步：${current.title}`}</p>
            {isStale(s) && <p data-stale="true" className="mt-3 flex items-start gap-1.5 text-sm text-warning"><TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />配置已改动，下面仍是上一次运行的结果</p>}
          </div>

          <div className="px-5 py-6 @3xl:px-8">
            <p className="ml-auto w-fit max-w-md rounded-lg bg-secondary px-4 py-2.5 text-secondary-foreground"><span className="sr-only">顾客：</span>{CASES[run.config.case]}</p>
            <ol aria-label="步骤" className="mt-5">
              {steps.map((x, i) => {
                const Icon = x.tool && x.kind === 'tool' ? TOOLS[x.tool].Icon : KIND_ICON[x.kind]
                const active = i === shown - 1
                return (
                  <li key={i} data-step={x.kind} aria-current={active ? 'step' : undefined} className="relative flex gap-4 pb-6 last:pb-0">
                    {!active && <span aria-hidden className="absolute top-9 bottom-0 left-4 w-px bg-border" />}
                    <span aria-hidden className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full border ${x.kind === 'blocked' ? 'border-warning text-warning' : active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-foreground'}`}><Icon className="size-4" /></span>
                    <div className="min-w-0 flex-1 pt-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4"><h4 className="font-strong">{x.title}</h4><span className="font-numeric text-sm text-muted-foreground tabular-nums">{seconds(x.ms)}</span></div>
                      {x.kind === 'tool' ? (
                        <dl className="mt-2 divide-y divide-border rounded-md border border-border bg-background text-sm text-foreground">
                          {[['参数', x.args], ['返回', x.body]].map(([k, v]) => <div key={k} className="flex gap-3 px-3 py-2"><dt className="shrink-0">{k}</dt><dd className="min-w-0"><code className="font-mono break-words">{v}</code></dd></div>)}
                        </dl>
                      ) : <p className={x.kind === 'answer' ? 'mt-1 text-lg' : 'mt-1 text-sm text-muted-foreground'}>{x.body}</p>}
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  )
}
