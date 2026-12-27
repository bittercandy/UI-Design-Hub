import { useEffect, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import './popular-flip-words-hero.css'

const HOLD_MS = 2600

/** previous 为正在翻走的词；首次渲染没有上一个词，因此不播放动画。 */
export type FlipState = { index: number; previous: number | null }

/** 翻到指定的词；目标就是当前词时保持原状，不重播动画。 */
export const flipTo = (state: FlipState, index: number): FlipState => index === state.index ? state : { index, previous: state.index }

/** 所有词叠在同一格占位，宽度取最长者，翻转时标题不会改变尺寸。整块对读屏隐藏，由外部提供稳定文本。 */
export function FlipWords({ words, state: { index, previous } }: { words: string[]; state: FlipState }) {
  return (
    <span aria-hidden className="inline-grid text-primary">
      {words.map(word => <span key={word} className="invisible col-start-1 row-start-1">{word}</span>)}
      {previous !== null && <span key={`out-${index}`} className="pfw-face pfw-out col-start-1 row-start-1">{words[previous]}</span>}
      <span key={`in-${index}`} className={`pfw-face col-start-1 row-start-1 ${previous === null ? '' : 'pfw-in'}`}>{words[index]}</span>
    </span>
  )
}

export const LEAD = '把今天的海，'
export const WORDS = ['寄给家人', '讲给孩子', '留给冬天', '写进日记']
const FOCUS = 'cursor-pointer outline-offset-2 outline-ring focus-visible:outline-2'

export function PopularFlipWordsHeroDemo({ initialIndex = 0, initialPlaying = true }: { initialIndex?: number; initialPlaying?: boolean }) {
  const [state, setState] = useState<FlipState>({ index: initialIndex, previous: null })
  const [playing, setPlaying] = useState(initialPlaying)
  const [held, setHeld] = useState(false)
  const [announced, setAnnounced] = useState('')
  const { index } = state

  useEffect(() => {
    if (!playing || held || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setTimeout(() => setState(current => flipTo(current, (current.index + 1) % WORDS.length)), HOLD_MS)
    return () => clearTimeout(timer)
  }, [playing, held, index])

  // 手动点选后停止自动切换，避免刚选中的词又被翻走；只有手动切换才播报
  function pick(target: number) {
    setPlaying(false)
    setState(flipTo(state, target))
    setAnnounced(LEAD + WORDS[target])
  }

  const Icon = playing ? Pause : Play
  return (
    <div className="@container text-foreground">
      <h4 onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} className="font-heading text-3xl @sm:text-4xl">
        {/* 读屏始终读到同一句完整的话，不随自动切换变化 */}
        <span className="sr-only">{LEAD}{WORDS.join('、')}</span>
        <span aria-hidden className="block">{LEAD}</span>
        <FlipWords words={WORDS} state={state} />
      </h4>
      <p className="mt-3 text-muted-foreground">拍一张照片，写三句话，我们印成明信片替你寄出。</p>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="选择寄语" className="flex flex-wrap gap-x-4">
          {WORDS.map((word, i) => (
            <button key={word} type="button" aria-pressed={i === index} onClick={() => pick(i)} className={`min-h-touch border-b-2 text-sm ${i === index ? 'border-primary font-strong' : 'border-transparent text-muted-foreground hover:text-foreground'} ${FOCUS}`}>
              {word}
            </button>
          ))}
        </div>
        <button type="button" aria-label={playing ? '暂停自动切换' : '继续自动切换'} onClick={() => setPlaying(!playing)} className={`pfw-toggle ms-auto inline-flex size-touch items-center justify-center rounded-md border border-input bg-card text-card-foreground hover:bg-accent hover:text-accent-foreground ${FOCUS}`}>
          <Icon aria-hidden className="size-icon" />
        </button>
      </div>
      <p role="status" className="sr-only">{announced}</p>
    </div>
  )
}
