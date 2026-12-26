import { useId, useState } from 'react'
import { Pause, Play, RotateCcw, Sparkles } from 'lucide-react'
import './popular-animated-beam.css'

export type BeamFlow = 'gather' | 'distribute'

/** 节点按列等分，第 i 个节点的圆心百分比固定，因此连线无需测量 DOM。 */
export const nodeCenter = (i: number, count: number) => (i + 0.5) / count * 100

/** 两端水平进出的三次曲线，坐标单位是容器宽高的百分比。 */
export function beamPath(x1: number, y1: number, x2: number, y2: number) {
  const middle = (x1 + x2) / 2
  return [`M${x1} ${y1}`, `C${middle} ${y1}`, `${middle} ${y2}`, `${x2} ${y2}`].join(' ')
}

const LEFT = 100 / 6
const RIGHT = 500 / 6
const TAIL = [0.15, 0.3, 0.45, 0.6, 0.8, 1]

export function AnimatedBeam({ sources, hub, outputs, flow, paused = false, onDone }: {
  sources: string[]
  hub: string
  outputs: string[]
  flow: BeamFlow
  paused?: boolean
  onDone?: () => void
}) {
  const mask = `${useId()}-beam`
  const wires = [
    ...sources.map((_, i) => beamPath(LEFT, nodeCenter(i, sources.length), 50, 50)),
    ...outputs.map((_, i) => beamPath(50, 50, RIGHT, nodeCenter(i, outputs.length)))
  ]
  const column = (label: string, names: string[]) => (
    <ul aria-label={label} className="grid auto-rows-fr">
      {names.map(name => (
        <li key={name} className="flex min-w-0 items-center justify-center">
          <span className="truncate rounded-md border border-border bg-card px-3 py-2 text-sm text-card-foreground">{name}</span>
        </li>
      ))}
    </ul>
  )
  return (
    <div className="relative h-52">
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" className="absolute inset-0 size-full">
        <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100" className="pab-mask">
          {/* 反向时整体镜像，拖尾始终落在行进方向的后面 */}
          <g transform={flow === 'gather' ? undefined : 'translate(100 0) scale(-1 1)'}>
            <g className="pab-window" data-paused={paused} onAnimationEnd={onDone}>
              {TAIL.map((opacity, i) => (
                <rect key={opacity} x={(i - TAIL.length) * 5} width="5" height="100" fill="currentColor" opacity={opacity} />
              ))}
            </g>
          </g>
        </mask>
        {wires.map(d => <path key={d} d={d} vectorEffect="non-scaling-stroke" strokeWidth="1.5" className="stroke-border" />)}
        <g mask={`url(#${mask})`} className="pab-beams">
          {wires.map(d => <path key={d} d={d} vectorEffect="non-scaling-stroke" strokeWidth="2.5" className="stroke-primary" />)}
        </g>
      </svg>
      <div className="relative grid h-full grid-cols-3">
        {column('左侧节点', sources)}
        <div className="flex min-w-0 items-center justify-center">
          <span className="grid justify-items-center gap-1 rounded-lg bg-primary px-3 py-3 text-sm text-primary-foreground">
            <Sparkles aria-hidden className="size-icon" />{hub}
          </span>
        </div>
        {column('右侧节点', outputs)}
      </div>
    </div>
  )
}

const FLOWS: { id: BeamFlow; label: string; status: string }[] = [
  { id: 'gather', label: '汇总素材', status: '三类素材汇入摘要助手，再送往编辑部和周报' },
  { id: 'distribute', label: '回传批注', status: '编辑部和周报的批注经摘要助手，回到三类素材' }
]
const TOGGLES = {
  playing: { label: '暂停', icon: Pause },
  paused: { label: '继续', icon: Play },
  done: { label: '重新播放', icon: RotateCcw }
}

export function PopularAnimatedBeamDemo({ initialFlow = 'gather', initialPhase = 'playing' }: {
  initialFlow?: BeamFlow
  initialPhase?: keyof typeof TOGGLES
}) {
  const [flow, setFlow] = useState(initialFlow)
  const [phase, setPhase] = useState(initialPhase)
  const [run, setRun] = useState(0)
  const { label, icon: Icon } = TOGGLES[phase]

  // 换 key 重建光束，动画从头开始
  function restart(next: BeamFlow) {
    setFlow(next)
    setPhase('playing')
    setRun(run + 1)
  }

  return (
    <div className="grid grid-cols-1 gap-4 text-foreground">
      <AnimatedBeam
        key={run}
        sources={['稿件库', '采访录音', '读者来信']}
        hub="摘要助手"
        outputs={['编辑部', '周报']}
        flow={flow}
        paused={phase === 'paused'}
        onDone={() => setPhase('done')}
      />
      <p role="status" className="text-sm text-muted-foreground">{FLOWS.find(({ id }) => id === flow)!.status}</p>
      <div className="flex flex-wrap gap-2">
        <div role="group" aria-label="流向" className="flex flex-wrap gap-2">
          {FLOWS.map(({ id, label: name }) => (
            <button
              key={id}
              type="button"
              aria-pressed={flow === id}
              onClick={() => restart(id)}
              className="min-h-control-md cursor-pointer rounded-md border border-border px-3 text-sm outline-offset-2 outline-ring focus-visible:outline-2 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {name}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => phase === 'done' ? restart(flow) : setPhase(phase === 'playing' ? 'paused' : 'playing')}
          className="pab-toggle inline-flex min-h-control-md cursor-pointer items-center gap-2 rounded-md border border-input bg-card px-3 text-sm text-card-foreground outline-offset-2 outline-ring hover:bg-accent hover:text-accent-foreground focus-visible:outline-2"
        >
          <Icon aria-hidden className="size-icon" />{label}
        </button>
      </div>
    </div>
  )
}
