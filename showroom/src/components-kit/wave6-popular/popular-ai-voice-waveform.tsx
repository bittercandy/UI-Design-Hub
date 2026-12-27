import { useEffect, useId, useReducer, useRef } from 'react'
import { AudioLines, Mic, Pause, Play, RotateCcw, Sparkles, type LucideIcon } from 'lucide-react'
import './popular-ai-voice-waveform.css'

export type VoicePhase = 'listen' | 'think' | 'speak'
/** step 为当前阶段已走过的拍数，录音与播报时等于已出现的字幕片段数。 */
export type VoiceState = { phase: VoicePhase; step: number; playing: boolean }
export type VoiceAction = { type: 'tick' } | { type: 'toggle' } | { type: 'go'; phase: VoicePhase }

export const QUESTION = ['明天的', '补给船', '几点', '靠岸？', '来得及', '把冬季号', '带上岛吗？']
export const ANSWER = ['来得及。', '补给船', '上午九点二十', '靠北礁码头，', '印厂八点交货，', '开车过去', '四十分钟。', '八点十分前', '出发就行。']

export const PHASES: { id: VoicePhase; label: string; Icon: LucideIcon; steps: number; tone: string }[] = [
  { id: 'listen', label: '录音', Icon: Mic, steps: QUESTION.length, tone: 'bg-primary' },
  { id: 'think', label: '思考', Icon: Sparkles, steps: 6, tone: 'bg-muted-foreground' },
  { id: 'speak', label: '播报', Icon: AudioLines, steps: ANSWER.length, tone: 'bg-info' }
]
const stepsOf = (phase: VoicePhase) => PHASES.find(({ id }) => id === phase)!.steps
export const isFinished = ({ phase, step }: VoiceState) => phase === 'speak' && step === ANSWER.length

/** 录音 → 思考 → 播报依次推进，播报完自动停下；直接点某个阶段则从该阶段开头播放。 */
export function voiceReducer(state: VoiceState, action: VoiceAction): VoiceState {
  switch (action.type) {
    case 'tick': {
      if (!state.playing) return state
      if (state.step < stepsOf(state.phase)) {
        const step = state.step + 1
        return { ...state, step, playing: !isFinished({ ...state, step }) }
      }
      return { ...state, phase: state.phase === 'listen' ? 'think' : 'speak', step: 0 }
    }
    case 'toggle': return isFinished(state) ? { phase: 'listen', step: 0, playing: true } : { ...state, playing: !state.playing }
    case 'go': return { phase: action.phase, step: 0, playing: true }
  }
}

const BARS = 40

/** 每根条在第 t 拍的高度（0–1）：录音起伏不齐，思考是一道缓慢走过的低波，播报则中间高、两侧低。 */
export function barLevel(phase: VoicePhase, bar: number, t: number) {
  if (phase === 'think') return 0.12 + 0.2 * Math.max(0, Math.cos(bar / BARS * Math.PI * 2 - t * 0.35))
  const wobble = Math.abs(Math.sin(bar * 1.7 + t * 0.9) * Math.sin(bar * 0.6 - t * 0.5))
  if (phase === 'listen') return 0.1 + 0.8 * wobble
  return 0.12 + 0.85 * Math.sin((bar + 0.5) / BARS * Math.PI) * (0.35 + 0.65 * wobble)
}

export function VoiceWave({ phase, playing }: { phase: VoicePhase; playing: boolean }) {
  const wave = useRef<HTMLSpanElement>(null)
  const { tone } = PHASES.find(({ id }) => id === phase)!

  useEffect(() => {
    const bars = [...wave.current!.children] as HTMLElement[]
    const draw = (t: number) => bars.forEach((bar, i) => { bar.style.transform = `scaleY(${barLevel(phase, i, t).toFixed(3)})` })
    let t = 0
    draw(t)
    if (!playing) return
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    const timer = setInterval(() => draw(still.matches ? 0 : ++t), 110)
    return () => clearInterval(timer)
  }, [phase, playing])

  return (
    <span ref={wave} aria-hidden className="flex h-16 min-w-0 flex-1 items-center justify-between">
      {Array.from({ length: BARS }, (_, i) => (
        <span key={i} className={`pvw-bar rounded-full ${tone}`} style={{ transform: `scaleY(${barLevel(phase, i, 0).toFixed(3)})` }} />
      ))}
    </span>
  )
}

/** 未出现的片段先占位，字幕增长时高度不变；录音中的最后一段还可能改写，用次要文字色区分。 */
export function Caption({ speaker, chunks, shown, interim }: { speaker: string; chunks: string[]; shown: number; interim: boolean }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{speaker}</p>
      <p className="mt-1 text-lg">
        {chunks.map((chunk, i) => (
          <span key={i} data-shown={i < shown} className={`pvw-chunk ${interim && i === shown - 1 ? 'text-muted-foreground' : ''}`}>{chunk}</span>
        ))}
      </p>
    </div>
  )
}

const FOCUS = 'cursor-pointer outline-offset-2 outline-ring focus-visible:outline-2'

export function PopularAiVoiceWaveformDemo({ initialState = { phase: 'listen', step: 0, playing: false } }: { initialState?: VoiceState }) {
  const uid = useId()
  const [state, dispatch] = useReducer(voiceReducer, initialState)
  const { phase, step, playing } = state
  const finished = isFinished(state)

  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => dispatch({ type: 'tick' }), 420)
    return () => clearTimeout(timer)
  }, [playing, phase, step])

  const Icon = finished ? RotateCcw : playing ? Pause : Play
  const idle = phase === 'listen' && step === 0 && !playing
  const action = finished ? '重新开始' : playing ? '暂停' : '开始对话'
  // 读屏只在阶段切换与播报结束时收到整句，不逐段朗读
  const spoken = finished
    ? `播报完毕。${ANSWER.join('')}`
    : !playing ? '' : phase === 'listen' ? '正在录音' : phase === 'think' ? `你说：${QUESTION.join('')}正在思考` : '正在播报'

  return (
    <section aria-label="语音对话" className="grid grid-cols-1 gap-5 rounded-lg border border-border bg-card p-5 text-card-foreground">
      <div className="flex items-center gap-4">
        <button type="button" aria-label={action} onClick={() => dispatch({ type: 'toggle' })} className={`inline-flex size-touch shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground ${FOCUS}`}>
          <Icon aria-hidden className="size-icon" />
        </button>
        <VoiceWave phase={phase} playing={playing} />
      </div>
      <div role="group" aria-label="对话阶段" className="grid grid-cols-3 gap-1 rounded-md bg-muted p-1 text-foreground">
        {PHASES.map(({ id, label, Icon: PhaseIcon }) => (
          <button key={id} type="button" aria-pressed={id === phase} aria-controls={`${uid}-captions`} onClick={() => dispatch({ type: 'go', phase: id })} className={`inline-flex min-h-touch items-center justify-center gap-2 rounded-sm text-sm ${id === phase ? 'bg-card font-strong text-card-foreground shadow-sm' : ''} ${FOCUS}`}>
            <PhaseIcon aria-hidden className="size-icon" />{label}
          </button>
        ))}
      </div>
      <div id={`${uid}-captions`} className="grid gap-4">
        <Caption speaker={idle ? '按播放键，听一段示例对话' : '你'} chunks={QUESTION} shown={phase === 'listen' ? step : QUESTION.length} interim={phase === 'listen' && step < QUESTION.length} />
        <Caption speaker={phase === 'think' ? '助手正在查船班和印厂的交货时间' : '助手'} chunks={ANSWER} shown={phase === 'speak' ? step : 0} interim={false} />
      </div>
      <p role="status" className="sr-only">{spoken}</p>
    </section>
  )
}
