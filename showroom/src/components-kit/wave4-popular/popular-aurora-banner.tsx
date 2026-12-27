import { useId, useReducer, useState, type ReactNode } from 'react'
import { BookmarkCheck, BookmarkPlus, ChevronDown, Pause, Play } from 'lucide-react'
import './popular-aurora-banner.css'

export type Flow = { phase: 'flowing' | 'paused' | 'still'; run: number }

/** 流动有限次后自然停下（still），再次播放时 run 加一，让动画从头开始。 */
export function flowReducer(state: Flow, action: 'toggle' | 'end'): Flow {
  if (action === 'end') return { ...state, phase: 'still' }
  if (state.phase === 'flowing') return { ...state, phase: 'paused' }
  return { phase: 'flowing', run: state.phase === 'still' ? state.run + 1 : state.run }
}

/** 首条光带延迟为零，因此最后一个结束；其余用负延迟错开相位，避免整齐划一。 */
export const RAYS = [
  { left: -12, width: 40, height: 92, delay: 0, tone: 'bg-success' },
  { left: 6, width: 30, height: 112, delay: -5200, tone: 'bg-info' },
  { left: 20, width: 36, height: 84, delay: -2600, tone: 'bg-success' },
  { left: 38, width: 30, height: 108, delay: -6800, tone: 'bg-primary' },
  { left: 54, width: 38, height: 88, delay: -1400, tone: 'bg-info' },
  { left: 74, width: 40, height: 104, delay: -4100, tone: 'bg-success' }
]

/** 光带只占横幅上沿，文字落在下方实底上，任何预设下都不会被颜色干扰。 */
export function AuroraBanner({ flow, onEnd, control, children }: {
  flow: Flow
  onEnd: () => void
  control: ReactNode
  children: ReactNode
}) {
  return (
    <section className="relative isolate overflow-hidden rounded-lg border border-border bg-card text-card-foreground">
      <div key={flow.run} aria-hidden data-phase={flow.phase} className="pau-sky absolute inset-x-0 top-0">
        {RAYS.map(({ left, width, height, delay, tone }, i) => (
          <span
            key={left}
            onAnimationEnd={i === 0 ? onEnd : undefined}
            className={`pau-ray ${tone}`}
            style={{ left: `${left}%`, width: `${width}%`, height: `${height}%`, animationDelay: `${delay}ms` }}
          />
        ))}
      </div>
      <div className="absolute top-3 right-3">{control}</div>
      <div className="relative px-5 pt-52 pb-5">{children}</div>
    </section>
  )
}

const FOCUS = 'cursor-pointer outline-offset-2 outline-ring focus-visible:outline-2'
const BUTTON = `inline-flex min-h-touch items-center justify-center gap-2 rounded-md text-sm ${FOCUS}`

export function PopularAuroraBannerDemo({ initialFlow = { phase: 'flowing', run: 0 }, initialSaved = false, initialOpen = false }: {
  initialFlow?: Flow
  initialSaved?: boolean
  initialOpen?: boolean
}) {
  const uid = useId()
  const [flow, dispatch] = useReducer(flowReducer, initialFlow)
  const [saved, setSaved] = useState(initialSaved)
  const [open, setOpen] = useState(initialOpen)
  const flowing = flow.phase === 'flowing'
  const FlowIcon = flowing ? Pause : Play
  const SaveIcon = saved ? BookmarkCheck : BookmarkPlus

  return (
    <AuroraBanner
      flow={flow}
      onEnd={() => dispatch('end')}
      control={
        <button type="button" aria-label={flowing ? '暂停极光' : '播放极光'} onClick={() => dispatch('toggle')} className={`pau-toggle size-touch border border-input bg-card text-card-foreground hover:bg-accent hover:text-accent-foreground ${BUTTON}`}>
          <FlowIcon aria-hidden className="size-icon" />
        </button>
      }
    >
      <h4 className="font-heading text-3xl text-balance">没有太阳的六十天</h4>
      <p className="mt-2 text-muted-foreground">六位作者在特罗姆瑟住了一整个极夜，寄回这本冬季特刊。</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" aria-pressed={saved} onClick={() => setSaved(!saved)} className={`bg-primary px-4 font-strong text-primary-foreground ${BUTTON}`}>
          <SaveIcon aria-hidden className="size-icon" />{saved ? '已在书架' : '加入书架'}
        </button>
        <button type="button" aria-expanded={open} aria-controls={`${uid}-sample`} onClick={() => setOpen(!open)} className={`border border-input bg-card px-4 hover:bg-accent hover:text-accent-foreground ${BUTTON}`}>
          试读开头<ChevronDown aria-hidden className={`size-icon ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>
      <p id={`${uid}-sample`} hidden={!open} className="mt-4 border-t border-border pt-4 text-sm">
        十一月二十七日中午，太阳在山脊后面亮了十分钟，没有升起来。邻居说，下一次见到它，要等到一月中旬。
      </p>
    </AuroraBanner>
  )
}
