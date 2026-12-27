import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react'
import './popular-scroll-velocity-strip.css'

export type Pace = { id: string; label: string; speed: number }
/** speed 为静止时的巡航速度，单位是像素每秒。 */
export const PACES: Pace[] = [
  { id: 'slow', label: '慢', speed: 40 },
  { id: 'steady', label: '中', speed: 90 },
  { id: 'fast', label: '快', speed: 200 }
]
export const ROWS = [
  ['最后一班岗', '退潮以后', '一碗面的二十四小时', '山路邮差'],
  ['北礁', '老盐场', '灯塔路 17 号', '旧渡口', '南湾集市']
]

const MAX_BOOST = 900

/** 页面滚得越快字带越快；向上滚会把字带往回推，松手后回到巡航速度。 */
export function stripSpeed(cruise: number, direction: 1 | -1, scroll: number) {
  return direction * (cruise + Math.max(-MAX_BOOST, Math.min(MAX_BOOST, scroll * 0.6)))
}

/** 位移始终折回 0 到一份内容的宽度之间，正反向都能首尾相接。 */
export const wrapOffset = (offset: number, width: number) => width > 0 ? ((offset % width) + width) % width : 0

/** 字随额外速度倾斜，最多 10 度。 */
export const leanAngle = (speed: number, cruise: number) => Math.max(-10, Math.min(10, (Math.abs(speed) - cruise) / 60)) * Math.sign(speed)

/** 每行放两份内容，第二份只为衔接，对读屏隐藏；两行方向相反。 */
export function VelocityStrip({ label, rows, cruise, direction, paused }: {
  label: string
  rows: string[][]
  cruise: number
  direction: 1 | -1
  paused: boolean
}) {
  const strip = useRef<HTMLDivElement>(null)
  const offsets = useRef(rows.map(() => 0))

  useEffect(() => {
    if (paused) return
    const node = strip.current!
    const tracks = [...node.querySelectorAll<HTMLElement>('.psv-track')]
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let last = 0
    let top = 0
    let scroll = 0

    function step(now: number) {
      frame = requestAnimationFrame(step)
      const seconds = Math.min(0.05, (now - last) / 1000)
      const nextTop = node.getBoundingClientRect().top
      // 用自身在屏幕上的位移推算滚动速度，不必知道是哪个容器在滚动
      if (last && seconds > 0) scroll += ((top - nextTop) / seconds - scroll) * 0.12
      last = now
      top = nextTop
      if (still.matches) return
      tracks.forEach((track, row) => {
        const way = (row % 2 ? -direction : direction) as 1 | -1
        const speed = stripSpeed(cruise, way, scroll)
        const width = (track.firstElementChild as HTMLElement).offsetWidth
        offsets.current[row] = wrapOffset(offsets.current[row] + speed * seconds, width)
        track.style.transform = `translateX(${(0 - offsets.current[row]).toFixed(1)}px) skewX(${leanAngle(speed, cruise).toFixed(1)}deg)`
      })
    }

    // 离开视口就停，回来再继续
    const watcher = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      last = 0
      scroll = 0
      if (entry.isIntersecting) frame = requestAnimationFrame(step)
    })
    watcher.observe(node)
    return () => {
      watcher.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [paused, cruise, direction])

  return (
    <div ref={strip} role="group" aria-label={label} className="psv-strip">
      {rows.map((items, row) => (
        <div key={row} className={`psv-row ${row % 2 ? 'bg-primary py-2 text-xl text-primary-foreground' : 'py-3 font-heading text-4xl text-foreground'}`}>
          <div className="psv-track">
            {[false, true].map(copy => (
              <ul key={String(copy)} aria-hidden={copy} className="psv-list">
                {items.map(item => <li key={item}>{item}</li>)}
              </ul>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

const FOCUS = 'cursor-pointer outline-offset-2 outline-ring focus-visible:outline-2'
const BUTTON = `inline-flex min-h-touch items-center gap-2 rounded-md border px-3 text-sm ${FOCUS}`
const PLAIN = 'border-input bg-card text-card-foreground hover:bg-accent hover:text-accent-foreground'

export function PopularScrollVelocityStripDemo({ initialPace = 'steady', initialDirection = 1, initialPaused = false }: {
  initialPace?: string
  initialDirection?: 1 | -1
  initialPaused?: boolean
}) {
  const [pace, setPace] = useState(initialPace)
  const [direction, setDirection] = useState(initialDirection)
  const [paused, setPaused] = useState(initialPaused)
  const cruise = PACES.find(({ id }) => id === pace)!.speed
  const Way = direction === 1 ? ArrowLeft : ArrowRight
  const Toggle = paused ? Play : Pause
  return (
    <div className="grid grid-cols-1 gap-4 text-foreground">
      <VelocityStrip label="冬季号的稿件与地点" rows={ROWS} cruise={cruise} direction={direction} paused={paused} />
      <div className="psv-controls flex-wrap items-center gap-2">
        <button type="button" onClick={() => setPaused(!paused)} className={`${BUTTON} ${PLAIN}`}>
          <Toggle aria-hidden className="size-icon" />{paused ? '继续' : '暂停'}
        </button>
        <button type="button" onClick={() => setDirection(direction === 1 ? -1 : 1)} className={`${BUTTON} ${PLAIN}`}>
          <Way aria-hidden className="size-icon" />
          <span><span className="sr-only">首行</span>{direction === 1 ? '向左' : '向右'}<span className="sr-only">，点按换向</span></span>
        </button>
        <div role="group" aria-label="速度" className="flex gap-1">
          {PACES.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={id === pace} onClick={() => setPace(id)} className={`${BUTTON} min-w-touch justify-center ${id === pace ? 'border-primary bg-primary text-primary-foreground' : PLAIN}`}>{label}</button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">上下滚动页面，字带会跟着加速。</p>
      </div>
      <p className="psv-still text-sm text-muted-foreground">已按系统的减少动态效果设置停住，全部内容都列在上面。</p>
    </div>
  )
}
