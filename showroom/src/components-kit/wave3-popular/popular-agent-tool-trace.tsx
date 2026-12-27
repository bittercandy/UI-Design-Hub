import { useEffect, useId, useReducer, useState, type MouseEvent } from 'react'
import { Check, ChevronDown, LoaderCircle, RefreshCw, RotateCcw, X } from 'lucide-react'
import './popular-agent-tool-trace.css'

export type ToolOutcome = { ok: boolean; ms: number; message: string; output: unknown }
/** outcomes 按尝试次数排列，超出后沿用最后一项。 */
export type ToolCall = { id: string; tool: string; title: string; input: unknown; outcomes: ToolOutcome[] }
export type CallState = { status: 'queued' | 'running' | 'success' | 'error'; attempt: number }
export type TraceAction = { type: 'settle' } | { type: 'retry'; index: number } | { type: 'restart' }

export const outcomeOf = (call: ToolCall, attempt: number) => call.outcomes[Math.min(attempt, call.outcomes.length) - 1]

export const startTrace = (calls: ToolCall[]): CallState[] => calls.map((_, i) => i ? { status: 'queued', attempt: 0 } : { status: 'running', attempt: 1 })

/** 依次执行：成功后启动下一步，失败则停在原地，等待重试。 */
export function traceReducer(calls: ToolCall[]) {
  return (state: CallState[], action: TraceAction): CallState[] => {
    if (action.type === 'restart') return startTrace(calls)
    if (action.type === 'retry') {
      if (state[action.index]?.status !== 'error') return state
      return state.map((item, i) => i === action.index ? { status: 'running', attempt: item.attempt + 1 } : item)
    }
    const current = state.findIndex(({ status }) => status === 'running')
    if (current < 0) return state
    const { ok } = outcomeOf(calls[current], state[current].attempt)
    return state.map((item, i) => {
      if (i === current) return { ...item, status: ok ? 'success' : 'error' }
      return ok && i === current + 1 ? { status: 'running', attempt: 1 } : item
    })
  }
}

export function statusText({ status, attempt }: CallState) {
  if (status === 'queued') return '排队中'
  if (status === 'running') return attempt > 1 ? `第 ${attempt - 1} 次重试` : '运行中'
  if (status === 'error') return '失败'
  return attempt > 1 ? '重试后成功' : '成功'
}

const FOCUS = 'cursor-pointer outline-offset-2 outline-ring focus-visible:outline-2'
const BADGE: Record<CallState['status'], string> = {
  queued: 'border-border bg-card',
  running: 'border-primary bg-card text-primary',
  success: 'border-success bg-success text-success-foreground',
  error: 'border-destructive bg-destructive text-destructive-foreground'
}

function Payload({ label, value }: { label: string; value: unknown }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <pre className="mt-1 rounded-md bg-muted p-3 font-mono text-xs break-words whitespace-pre-wrap text-foreground">{JSON.stringify(value, null, 2)}</pre>
    </div>
  )
}

export function AgentToolTrace({ label, calls, state, onRetry, initialOpen = [] }: {
  label: string
  calls: ToolCall[]
  state: CallState[]
  onRetry: (index: number) => void
  initialOpen?: string[]
}) {
  const uid = useId()
  const [open, setOpen] = useState(initialOpen)

  // 重试按钮随状态消失，先把焦点交给同一步的展开按钮
  function retry(event: MouseEvent<HTMLButtonElement>, index: number) {
    event.currentTarget.closest('li')?.querySelector('button')?.focus()
    onRetry(index)
  }

  return (
    <ol aria-label={label}>
      {calls.map((call, i) => {
        const { status, attempt } = state[i]
        const settled = status === 'success' || status === 'error'
        const outcome = settled ? outcomeOf(call, attempt) : null
        const expanded = open.includes(call.id)
        return (
          <li key={call.id} data-status={status} className="relative flex gap-3 pb-4 last:pb-0">
            {i < calls.length - 1 && <span aria-hidden className={`absolute top-8 bottom-0 left-3.5 border-l ${status === 'success' ? 'border-success' : 'border-border'}`} />}
            <span aria-hidden key={`${status}-${attempt}`} className={`pat-badge mt-2 inline-flex size-7 shrink-0 items-center justify-center rounded-full border ${BADGE[status]}`}>
              {status === 'running' && <LoaderCircle className="pat-spin size-4" />}
              {status === 'success' && <Check className="size-4" />}
              {status === 'error' && <X className="size-4" />}
            </span>
            <div className="min-w-0 flex-1">
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={`${uid}-${call.id}`}
                onClick={() => setOpen(expanded ? open.filter(id => id !== call.id) : [...open, call.id])}
                className={`flex min-h-touch w-full items-center gap-3 rounded-md text-start text-sm ${FOCUS}`}
              >
                <span className="min-w-0 flex-1"><span className="block truncate font-strong">{call.title}</span><code className="block truncate font-mono text-xs text-muted-foreground">{call.tool}</code></span>
                <span className="shrink-0 text-end text-xs text-muted-foreground"><span className="block">{statusText(state[i])}</span>{outcome && <span className="block font-numeric tabular-nums">{(outcome.ms / 1000).toFixed(1)} 秒</span>}</span>
                <ChevronDown aria-hidden data-open={expanded} className="pat-chevron size-icon shrink-0 text-muted-foreground" />
              </button>
              {status === 'error' && (
                <div className="mt-1 flex flex-wrap items-center gap-3">
                  <p className="text-sm">{outcome!.message}</p>
                  <button type="button" aria-label={`重试：${call.title}`} onClick={event => retry(event, i)} className={`inline-flex min-h-touch items-center gap-2 rounded-md border border-input bg-card px-4 text-sm hover:bg-accent hover:text-accent-foreground ${FOCUS}`}>
                    <RefreshCw aria-hidden className="size-icon" />重试
                  </button>
                </div>
              )}
              <div id={`${uid}-${call.id}`} hidden={!expanded} className="pat-detail mt-2">
                <div className="grid grid-cols-1 gap-3">
                  <Payload label="入参" value={call.input} />
                  {outcome ? <Payload label="出参" value={outcome.output} /> : <p className="text-xs text-muted-foreground">{status === 'running' ? '出参还没有返回' : '轮到这一步时才会执行'}</p>}
                </div>
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export const CALLS: ToolCall[] = [
  {
    id: 'search', tool: 'search_archive', title: '检索往期稿件', input: { query: '修笔铺', limit: 5 },
    outcomes: [{ ok: true, ms: 1400, message: '找到 2 篇', output: { total: 2, titles: ['巷口的钟表匠', '老街最后一盏灯'] } }]
  },
  {
    id: 'registry', tool: 'fetch_registry', title: '查询工商登记', input: { name: '海生钢笔修理部', fields: ['opened_at'] },
    outcomes: [
      { ok: false, ms: 2200, message: '登记系统超时，没有返回数据。', output: { error: 'timeout', after_ms: 2200 } },
      { ok: true, ms: 1200, message: '已取得登记日期', output: { opened_at: '1985-04-02' } }
    ]
  },
  {
    id: 'draft', tool: 'write_draft', title: '写入导语', input: { article: 'pen-shop', section: 'intro' },
    outcomes: [{ ok: true, ms: 1600, message: '已保存', output: { saved: true, characters: 96 } }]
  }
]

function summary(state: CallState[]) {
  const at = (status: CallState['status']) => state.findIndex(item => item.status === status)
  if (at('error') >= 0) return `第 ${at('error') + 1} 步失败，重试后会接着往下执行`
  if (at('running') >= 0) return `正在执行第 ${at('running') + 1} 步，共 ${state.length} 步`
  return `${state.length} 步全部完成`
}

export function PopularAgentToolTraceDemo({ initialState = startTrace(CALLS), initialOpen = ['search'] }: {
  initialState?: CallState[]
  initialOpen?: string[]
}) {
  const [state, dispatch] = useReducer(traceReducer(CALLS), initialState)
  const running = state.findIndex(({ status }) => status === 'running')
  const attempt = state[running]?.attempt

  useEffect(() => {
    if (!attempt) return
    const timer = setTimeout(() => dispatch({ type: 'settle' }), outcomeOf(CALLS[running], attempt).ms)
    return () => clearTimeout(timer)
  }, [running, attempt])

  return (
    <div className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-card p-5 text-card-foreground">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm">{summary(state)}</p>
        <button type="button" onClick={() => dispatch({ type: 'restart' })} className={`inline-flex min-h-touch items-center gap-2 rounded-md border border-input bg-card px-4 text-sm hover:bg-accent hover:text-accent-foreground ${FOCUS}`}>
          <RotateCcw aria-hidden className="size-icon" />重新运行
        </button>
      </div>
      <AgentToolTrace label="工具调用过程" calls={CALLS} state={state} onRetry={index => dispatch({ type: 'retry', index })} initialOpen={initialOpen} />
    </div>
  )
}
