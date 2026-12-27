import { useEffect, useId, useReducer, useState } from 'react'
import { Check, ChevronDown, RotateCcw, Square } from 'lucide-react'
import './popular-text-shimmer.css'

/** 高亮字叠在正文上逐字亮起；读屏只读到底层的完整文字。 */
export function TextShimmer({ text, active }: { text: string; active: boolean }) {
  return (
    <span className="relative inline-block whitespace-nowrap">
      <span className={active ? 'text-muted-foreground' : ''}>{text}</span>
      {active && (
        <span aria-hidden key={text} className="absolute inset-0 text-primary">
          {[...text].map((char, i) => <span key={i} className="pts-char" style={{ animationDelay: `${i * 70}ms` }}>{char}</span>)}
        </span>
      )}
    </span>
  )
}

export type ThinkingStep = { title: string; detail: string; seconds: number }
export type ThinkingState = { phase: 'thinking' | 'stopped' | 'done'; step: number }
export type ThinkingAction = 'next' | 'stop' | 'restart'

/** step 是已完成的步数；停止后不再推进，只能重新开始。 */
export function thinkingReducer(total: number) {
  return (state: ThinkingState, action: ThinkingAction): ThinkingState => {
    if (action === 'restart') return { phase: 'thinking', step: 0 }
    if (state.phase !== 'thinking') return state
    if (action === 'stop') return { ...state, phase: 'stopped' }
    const step = Math.min(total, state.step + 1)
    return { phase: step === total ? 'done' : 'thinking', step }
  }
}

export const thoughtSeconds = (steps: ThinkingStep[], done: number) => steps.slice(0, done).reduce((sum, { seconds }) => sum + seconds, 0)

/** 胶囊显示当前步骤，展开后列出全部推理过程；未到的步骤先占位，推进时高度不变。 */
export function ThinkingCapsule({ steps, state: { phase, step }, initialOpen = true }: {
  steps: ThinkingStep[]
  state: ThinkingState
  initialOpen?: boolean
}) {
  const uid = useId()
  const [open, setOpen] = useState(initialOpen)
  const thinking = phase === 'thinking'
  const text = thinking ? `正在${steps[step].title}` : phase === 'done' ? `思考了 ${thoughtSeconds(steps, step)} 秒` : '已停止思考'

  return (
    <div className="grid grid-cols-1 justify-items-start gap-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${uid}-steps`}
        onClick={() => setOpen(!open)}
        className="inline-flex min-h-touch max-w-full cursor-pointer items-center gap-2 rounded-full border border-border bg-card px-4 text-sm text-card-foreground outline-offset-2 outline-ring focus-visible:outline-2"
      >
        <TextShimmer text={text} active={thinking} />
        <ChevronDown aria-hidden data-open={open} className="pts-chevron size-icon shrink-0 text-muted-foreground" />
      </button>
      <ol id={`${uid}-steps`} hidden={!open} className="pts-steps w-full ps-4">
        {steps.map(({ title, detail }, i) => {
          const status = i < step ? 'done' : i === step && thinking ? 'current' : 'pending'
          return (
            <li key={title} data-status={status} className="relative flex gap-3 pb-4 text-sm last:pb-0">
              {i < steps.length - 1 && <span aria-hidden className="absolute top-5 bottom-0 left-2.5 border-l border-border" />}
              <span aria-hidden className={`relative inline-flex size-5 shrink-0 items-center justify-center rounded-full border ${status === 'done' ? 'border-primary bg-primary text-primary-foreground' : status === 'current' ? 'border-primary bg-card' : 'border-border bg-card'}`}>
                {status === 'done' && <Check className="size-3" />}
                {status === 'current' && <span className="size-2 rounded-full bg-primary" />}
              </span>
              <p className="min-w-0">
                <span className={`block ${status === 'pending' ? 'text-muted-foreground' : 'font-strong'}`}>{title}</span>
                <span className={`block text-muted-foreground ${status === 'done' ? '' : 'invisible'}`}>{detail}</span>
              </p>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export const STEPS: ThinkingStep[] = [
  { title: '通读采访录音', detail: '全长 42 分钟，店主三次提到同一支钢笔。', seconds: 3 },
  { title: '核对开店年份', detail: '登记档案写的是 1985 年 4 月，与录音一致。', seconds: 2 },
  { title: '比较三种开头', detail: '从那支笔写起，比从关门的消息写起更有悬念。', seconds: 3 }
]

export function PopularTextShimmerDemo({ initialState = { phase: 'thinking', step: 0 }, initialOpen }: {
  initialState?: ThinkingState
  initialOpen?: boolean
}) {
  const [state, dispatch] = useReducer(thinkingReducer(STEPS.length), initialState)
  const { phase, step } = state
  const thinking = phase === 'thinking'

  useEffect(() => {
    if (!thinking) return
    const timer = setTimeout(() => dispatch('next'), STEPS[step].seconds * 1000)
    return () => clearTimeout(timer)
  }, [thinking, step])

  const Icon = thinking ? Square : RotateCcw
  return (
    <div className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-card p-5 text-card-foreground">
      <ThinkingCapsule steps={STEPS} state={state} initialOpen={initialOpen} />
      <p className={phase === 'done' ? '' : 'text-muted-foreground'}>
        {phase === 'done' ? '建议从那支寄往哈尔滨的钢笔写起，关门的消息留到第三段。' : phase === 'stopped' ? '思考已停止，还没有给出建议。' : '想清楚后，会在这里给出建议。'}
      </p>
      <button type="button" onClick={() => dispatch(thinking ? 'stop' : 'restart')} className="inline-flex min-h-touch cursor-pointer items-center gap-2 justify-self-start rounded-md border border-input bg-card px-4 text-sm outline-offset-2 outline-ring hover:bg-accent hover:text-accent-foreground focus-visible:outline-2">
        <Icon aria-hidden className="size-icon" />{thinking ? '停止' : '重新思考'}
      </button>
      <p role="status" className="sr-only">{thinking ? `正在${STEPS[step].title}` : phase === 'done' ? '思考完成，已给出建议' : '已停止思考'}</p>
    </div>
  )
}
