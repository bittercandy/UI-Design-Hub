import { useEffect, useReducer, useState } from 'react'
import { Check, Copy, Pause, Play, RotateCcw } from 'lucide-react'
import './popular-typewriter-stream.css'

export type StreamState = { phase: 'streaming' | 'paused' | 'done'; written: number }
export type StreamAction = 'tick' | 'toggle' | 'finish'

/** 暂停时不再写字；写完后再次触发 toggle 会从头生成。 */
export function streamReducer(total: number) {
  return (state: StreamState, action: StreamAction): StreamState => {
    switch (action) {
      case 'tick': {
        if (state.phase !== 'streaming') return state
        const written = Math.min(total, state.written + 1)
        return { phase: written === total ? 'done' : 'streaming', written }
      }
      case 'toggle':
        if (state.phase === 'done') return { phase: 'streaming', written: 0 }
        return { ...state, phase: state.phase === 'paused' ? 'streaming' : 'paused' }
      case 'finish': return { phase: 'done', written: total }
    }
  }
}

export const SPEEDS = [
  { id: 'slow', label: '慢速', ms: 120 },
  { id: 'normal', label: '正常', ms: 60 },
  { id: 'fast', label: '快速', ms: 20 }
] as const
export type SpeedId = (typeof SPEEDS)[number]['id']

/** 未写出的文字先隐形占位，逐字输出时卡片高度不变。 */
export function TypewriterText({ text, state: { phase, written } }: { text: string; state: StreamState }) {
  const chars = [...text]
  return (
    <p aria-busy={phase === 'streaming'} className="whitespace-pre-line">
      {chars.slice(0, written).join('')}
      {phase !== 'done' && <span aria-hidden data-phase={phase} className="pty-caret" />}
      {written < chars.length && <span aria-hidden className="invisible">{chars.slice(written).join('')}</span>}
    </p>
  )
}

export const ANSWER = `铺子开在菜市场后门，四十一年没有换过招牌。店主每天修三支笔，多了不接，因为“眼睛只够用到下午四点”。

下个月，他要把最后一支修好的笔寄回哈尔滨，然后关门。`
const TOTAL = [...ANSWER].length
const STATUS = { streaming: '正在写导语', paused: '已暂停，可以继续', done: '导语已写完' }
const TOGGLE = {
  streaming: { label: '暂停', Icon: Pause },
  paused: { label: '继续', Icon: Play },
  done: { label: '重新生成', Icon: RotateCcw }
}
const BUTTON = 'inline-flex min-h-touch cursor-pointer items-center gap-2 rounded-md border border-input bg-card px-4 text-sm outline-offset-2 outline-ring hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-50'

export function PopularTypewriterStreamDemo({ initialState = { phase: 'streaming', written: 0 }, initialSpeed = 'normal' }: {
  initialState?: StreamState
  initialSpeed?: SpeedId
}) {
  const [state, dispatch] = useReducer(streamReducer(TOTAL), initialState)
  const [speed, setSpeed] = useState<SpeedId>(initialSpeed)
  const [copied, setCopied] = useState<'done' | 'failed' | null>(null)
  const { phase, written } = state
  const { ms } = SPEEDS.find(({ id }) => id === speed)!

  useEffect(() => {
    if (phase !== 'streaming') return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return dispatch('finish')
    const timer = setTimeout(() => dispatch('tick'), ms)
    return () => clearTimeout(timer)
  }, [phase, written, ms])

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(null), 2400)
    return () => clearTimeout(timer)
  }, [copied])

  // 只复制已经写出的部分，与屏幕上看到的一致
  async function copy() {
    if (!written) return
    try {
      await navigator.clipboard.writeText([...ANSWER].slice(0, written).join(''))
      setCopied('done')
    } catch {
      setCopied('failed')
    }
  }

  const { label, Icon } = TOGGLE[phase]
  const CopyIcon = copied === 'done' ? Check : Copy
  return (
    <div data-phase={phase} className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-card p-5 text-card-foreground">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm text-muted-foreground">
          {copied === 'done' ? '已复制到剪贴板' : copied === 'failed' ? '浏览器不允许复制，请选中文字手动复制' : STATUS[phase]}
        </p>
        <div role="group" aria-label="输出速度" className="flex rounded-md border border-border">
          {SPEEDS.map(({ id, label: name }) => (
            <button
              key={id}
              type="button"
              aria-pressed={speed === id}
              onClick={() => setSpeed(id)}
              className="min-h-control-md cursor-pointer rounded-md px-3 text-sm outline-offset-2 outline-ring focus-visible:outline-2 aria-pressed:bg-secondary aria-pressed:text-secondary-foreground"
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <TypewriterText text={ANSWER} state={state} />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => dispatch('toggle')} className={BUTTON}><Icon aria-hidden className="size-icon" />{label}</button>
        <button type="button" aria-disabled={!written} onClick={copy} className={BUTTON}><CopyIcon aria-hidden className="size-icon" />复制</button>
      </div>
    </div>
  )
}
