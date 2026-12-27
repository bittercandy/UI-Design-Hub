import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import './popular-beam-grid-background.css'

export const CELL = 40
export const WIDTH = 640
export const HEIGHT = 360
const TAIL = 130
/** 光束离场后空一段再回来，避免整张网格一直很忙。 */
const REST = 90

/** at 是光束所在网格线的坐标，speed 单位为每秒像素，start 决定静帧里光束停在哪里。 */
export type Beam = { axis: 'x' | 'y'; at: number; way: 1 | -1; speed: number; start: number; tone: string }

export const BEAMS: Beam[] = [
  { axis: 'x', at: CELL, way: 1, speed: 150, start: 340, tone: 'text-primary' },
  { axis: 'x', at: CELL * 3, way: -1, speed: 120, start: 230, tone: 'text-chart-2' },
  { axis: 'y', at: CELL * 5, way: 1, speed: 90, start: 140, tone: 'text-chart-3' },
  { axis: 'y', at: CELL * 8, way: -1, speed: 110, start: 250, tone: 'text-primary' },
  { axis: 'y', at: CELL * 11, way: 1, speed: 100, start: 60, tone: 'text-chart-2' }
]
const [ROWS, COLUMNS] = (['x', 'y'] as const).map(axis => BEAMS.filter(beam => beam.axis === axis))
/** 横竖光束的每个交点都是一座气象站。 */
export const NODES = ROWS.flatMap(row => COLUMNS.map(column => ({ x: column.at, y: row.at, beams: [row, column] })))

const span = (beam: Beam) => beam.axis === 'x' ? WIDTH : HEIGHT
/** 光束头部已走过的距离；尾巴完全离场并停顿之后从头再来。 */
export const beamTravel = (beam: Beam, t: number) => (beam.start + beam.speed * t) % (span(beam) + TAIL + REST)

export function beamTransform(beam: Beam, t: number) {
  const travel = beamTravel(beam, t)
  const head = (beam.way === 1 ? travel : span(beam) - travel).toFixed(1)
  return beam.axis === 'x'
    ? `translate(${head} ${beam.at}) scale(${beam.way} 1)`
    : `translate(${beam.at} ${head}) rotate(90) scale(${beam.way} 1)`
}

/** 光束头部经过交点的瞬间为 1，随后衰减；没有光束经过时为 0。 */
export function nodePulse(node: (typeof NODES)[number], t: number) {
  return Math.max(...node.beams.map(beam => {
    const place = beam.axis === 'x' ? node.x : node.y
    const since = (beamTravel(beam, t) - (beam.way === 1 ? place : span(beam) - place)) / beam.speed
    return since < 0 ? 0 : Math.exp(-since / 0.6)
  }))
}
const ringTransform = (node: (typeof NODES)[number], level: number) => `translate(${node.x} ${node.y}) scale(${(2.4 - level * 1.4).toFixed(3)})`

/** 纯装饰背景，对读屏隐藏。时间为 0 的一帧就是静帧，减少动态效果时一直停在这里。 */
export function BeamGrid({ paused }: { paused: boolean }) {
  const grid = useRef<SVGSVGElement>(null)
  const clock = useRef(0)

  useEffect(() => {
    if (paused) return
    const node = grid.current!
    const beams = [...node.querySelectorAll('[data-part="beam"]')]
    const rings = [...node.querySelectorAll('[data-part="ring"]')]
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let last = 0

    function draw(t: number) {
      beams.forEach((beam, i) => beam.setAttribute('transform', beamTransform(BEAMS[i], t)))
      rings.forEach((ring, i) => {
        const level = nodePulse(NODES[i], t)
        ring.setAttribute('transform', ringTransform(NODES[i], level))
        ring.setAttribute('opacity', level.toFixed(3))
      })
    }
    function step(now: number) {
      clock.current += last ? Math.min(0.05, (now - last) / 1000) : 0
      last = now
      draw(clock.current)
      frame = requestAnimationFrame(step)
    }

    let visible = false
    function sync() {
      cancelAnimationFrame(frame)
      last = 0
      if (still.matches) draw(clock.current = 0)
      else if (visible) frame = requestAnimationFrame(step)
    }
    // 离开视口就停，回来再继续
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    watcher.observe(node)
    still.addEventListener('change', sync)
    return () => {
      watcher.disconnect()
      still.removeEventListener('change', sync)
      cancelAnimationFrame(frame)
    }
  }, [paused])

  return (
    <svg ref={grid} aria-hidden viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMin slice" fill="none" stroke="currentColor" className="absolute inset-0 size-full">
      <path
        d={Array.from({ length: HEIGHT / CELL }, (_, i) => `M0 ${i * CELL}H${WIDTH}`).join('') + Array.from({ length: WIDTH / CELL }, (_, i) => `M${i * CELL} 0V${HEIGHT}`).join('')}
        className="text-border"
      />
      {BEAMS.map((beam, i) => (
        // 三段同头不同长的线叠出由亮到暗的尾巴
        <g key={i} data-part="beam" transform={beamTransform(beam, 0)} strokeWidth="2.5" strokeLinecap="round" className={beam.tone}>
          <path d={`M0 0H-${TAIL}`} opacity="0.2" />
          <path d={`M0 0H-${TAIL * 0.6}`} opacity="0.4" />
          <path d={`M0 0H-${TAIL * 0.25}`} />
        </g>
      ))}
      {NODES.map(node => {
        const level = nodePulse(node, 0)
        return (
          <g key={`${node.x}-${node.y}`} className="text-primary">
            <circle data-part="ring" r="9" transform={ringTransform(node, level)} opacity={level.toFixed(3)} fill="currentColor" fillOpacity="0.25" strokeWidth="1.5" />
            <circle cx={node.x} cy={node.y} r="4" strokeWidth="2" className="fill-card" />
          </g>
        )
      })}
    </svg>
  )
}

export function PopularBeamGridBackgroundDemo({ initialPaused = false }: { initialPaused?: boolean }) {
  const [paused, setPaused] = useState(initialPaused)
  const Icon = paused ? Play : Pause
  return (
    <section aria-label="山脊气象站" className="pbg-card relative isolate flex items-end overflow-hidden rounded-lg border border-border bg-card p-4 text-card-foreground">
      <BeamGrid paused={paused} />
      {/* 文字面板不透明，光束从它背后穿过 */}
      <div className="relative max-w-sm rounded-md border border-border bg-card p-5 shadow-md">
        <h4 className="text-balance font-heading text-2xl">六座气象站守着整条山脊</h4>
        <p className="mt-2 text-sm">风速和气温每十分钟回传一次。变天之前，你会先收到提醒。</p>
        <button type="button" onClick={() => setPaused(!paused)} className="pbg-toggle mt-4 min-h-touch cursor-pointer items-center gap-2 rounded-md border border-input bg-card px-4 text-sm text-card-foreground outline-offset-2 outline-ring hover:bg-accent hover:text-accent-foreground focus-visible:outline-2">
          <Icon aria-hidden key={String(paused)} className="pbg-icon size-icon" />{paused ? '继续光束' : '暂停光束'}
        </button>
        <p className="pbg-still mt-4 text-sm text-muted-foreground">已按系统的减少动态效果设置，光束保持静止。</p>
      </div>
    </section>
  )
}
