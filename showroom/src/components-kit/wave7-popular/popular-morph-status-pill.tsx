import { useEffect, useLayoutEffect, useReducer, useRef } from 'react'
import { Check, Download, TriangleAlert } from 'lucide-react'
import './popular-morph-status-pill.css'

export type PillPhase = 'idle' | 'running' | 'done' | 'failed'
export type PillState = { phase: PillPhase; progress: number }
export type PillAction = { type: 'press' } | { type: 'tick' } | { type: 'jump'; phase: PillPhase }

export const PHASES: { id: PillPhase; label: string; skin: string; text: string }[] = [
  { id: 'idle', label: '空闲', skin: 'bg-primary', text: 'text-primary-foreground' },
  { id: 'running', label: '运行', skin: 'bg-foreground', text: 'text-background' },
  { id: 'done', label: '完成', skin: 'bg-success', text: 'text-success-foreground' },
  { id: 'failed', label: '失败', skin: 'bg-destructive', text: 'text-destructive-foreground' }
]
const SIZE = 420
/** 失败时停住的进度，重试从这里继续。 */
export const BROKEN_AT = 62

/** 点胶囊：空闲开始，运行中取消，失败从断点继续，完成后可重来。 */
export function pillReducer(state: PillState, action: PillAction): PillState {
  switch (action.type) {
    case 'press':
      if (state.phase === 'idle') return { phase: 'running', progress: 0 }
      if (state.phase === 'failed') return { phase: 'running', progress: state.progress }
      return { phase: 'idle', progress: 0 }
    case 'tick': {
      if (state.phase !== 'running') return state
      const progress = Math.min(100, state.progress + 2)
      return { phase: progress === 100 ? 'done' : 'running', progress }
    }
    case 'jump': return { phase: action.phase, progress: { idle: 0, running: 0, done: 100, failed: BROKEN_AT }[action.phase] }
  }
}

export const pillText = ({ phase, progress }: PillState) => ({
  idle: '下载离线地图',
  running: `正在下载，已完成 ${progress}%`,
  done: '可离线使用',
  failed: '信号中断，点按从断点继续'
})[phase]
/** 读屏只在阶段变化时听到这一句，进度跳动不打断。 */
export const pillHint = ({ phase, progress }: PillState) => ({
  idle: `云脊全段地图，共 ${SIZE} MB`,
  running: '再点一次取消下载',
  done: '地图已存到手机，点按可重新下载',
  failed: `已存下 ${Math.round(SIZE * progress / 100)} MB，不会丢失`
})[phase]

/** 底板从旧宽度变到新宽度所需的位移与缩放：两端圆头只平移、中段只横向缩放，圆角始终不变形。 */
export function morphFrom(from: number, to: number, height: number) {
  const shift = (to - from) / 2
  return { left: `translateX(${shift}px)`, right: `translateX(${-shift}px)`, middle: `scaleX(${Math.max(0, (from - height) / (to - height))})` }
}

const RING = 2 * Math.PI * 9
function PhaseIcon({ phase, progress }: PillState) {
  if (phase === 'idle') return <Download aria-hidden className="size-5" />
  if (phase === 'done') return <Check aria-hidden className="size-5" />
  if (phase === 'failed') return <TriangleAlert aria-hidden className="size-5" />
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="size-5">
      <circle cx="12" cy="12" r="9" opacity="0.3" />
      <circle cx="12" cy="12" r="9" strokeDasharray={`${(RING * progress / 100).toFixed(1)} ${RING.toFixed(1)}`} transform="rotate(-90 12 12)" />
    </svg>
  )
}

export function MorphPill({ state, onPress }: { state: PillState; onPress: () => void }) {
  const pill = useRef<HTMLButtonElement>(null)
  const width = useRef(0)
  const runs = useRef<Animation[]>([])
  const { skin, text } = PHASES.find(({ id }) => id === state.phase)!

  useLayoutEffect(() => {
    const [left, middle, right] = pill.current!.querySelectorAll<HTMLElement>('.pmp-skin')
    const next = pill.current!.offsetWidth
    // 上一段变形没播完就切换时，从眼前的宽度接着变，不跳回起点
    const from = width.current + 2 * new DOMMatrix(getComputedStyle(right).transform).m41
    const first = width.current === 0
    width.current = next
    runs.current.forEach(run => run.cancel())
    if (first || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const start = morphFrom(from, next, pill.current!.offsetHeight)
    const parts = [[left, start.left], [middle, start.middle], [right, start.right]] as const
    runs.current = parts.map(([node, transform]) => node.animate([{ transform }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(0.3, 1.35, 0.5, 1)' }))
  }, [state.phase])

  return (
    <button ref={pill} type="button" onClick={onPress} className={`pmp-pill relative inline-flex cursor-pointer items-center rounded-full px-6 outline-offset-4 outline-ring focus-visible:outline-2 ${text}`}>
      <span aria-hidden className={`pmp-skin pmp-cap ${skin}`} />
      <span aria-hidden className={`pmp-skin pmp-middle ${skin}`} />
      <span aria-hidden className={`pmp-skin pmp-cap pmp-end ${skin}`} />
      <span key={state.phase} className="pmp-content relative flex items-center gap-3">
        <span className="pmp-icon"><PhaseIcon {...state} /></span>
        <span className="font-strong tabular-nums">{pillText(state)}</span>
      </span>
    </button>
  )
}

export function PopularMorphStatusPillDemo({ initialState = { phase: 'idle', progress: 0 } }: { initialState?: PillState }) {
  const [state, dispatch] = useReducer(pillReducer, initialState)
  const { phase, progress } = state

  useEffect(() => {
    if (phase !== 'running') return
    const timer = setTimeout(() => dispatch({ type: 'tick' }), 80)
    return () => clearTimeout(timer)
  }, [phase, progress])

  return (
    <section aria-label="离线地图" className="grid grid-cols-1 gap-8 rounded-lg border border-border bg-card p-5 pt-10 text-card-foreground">
      <div className="grid justify-items-center gap-3 text-center">
        <MorphPill state={state} onPress={() => dispatch({ type: 'press' })} />
        <p role="status" className="text-sm"><span className="sr-only">{PHASES.find(({ id }) => id === phase)!.label}。</span>{pillHint(state)}</p>
      </div>
      <div role="group" aria-label="查看各个状态" className="grid grid-cols-4 gap-1 rounded-md bg-muted p-1 text-foreground">
        {PHASES.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={id === phase} onClick={() => dispatch({ type: 'jump', phase: id })} className={`min-h-touch cursor-pointer rounded-sm text-sm outline-offset-2 outline-ring focus-visible:outline-2 ${id === phase ? 'bg-card font-strong text-card-foreground shadow-sm' : ''}`}>{label}</button>
        ))}
      </div>
    </section>
  )
}
