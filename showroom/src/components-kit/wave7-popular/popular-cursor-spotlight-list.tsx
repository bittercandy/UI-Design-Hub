import { memo, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { DoorOpen, Droplets, Signal, Sunrise, Tent, type LucideIcon } from 'lucide-react'
import './popular-cursor-spotlight-list.css'

/** x、y 是标记在地图上的位置，取值 0–1。 */
export type Feature = { id: string; label: string; brief: string; detail: string; Icon: LucideIcon; x: number; y: number }

export const FEATURES: Feature[] = [
  { id: 'water', label: '水源', brief: '哪里能灌水，哪里会断流', detail: '沿途四处水源，最远相隔 3.2 公里。枯水期会断流的两处单独标出，出发前提醒你多带一升。', Icon: Droplets, x: 0.24, y: 0.68 },
  { id: 'camp', label: '营地', brief: '平整、背风、允许过夜', detail: '风车草甸可以搭十二顶帐篷，西侧有矮墙挡风。旺季要提前一天登记。', Icon: Tent, x: 0.44, y: 0.36 },
  { id: 'exit', label: '撤离口', brief: '走不动时最近的下山路', detail: '任何位置都能算出最近的撤离口和步行时间，最长一段是 1 小时 50 分。', Icon: DoorOpen, x: 0.8, y: 0.76 },
  { id: 'signal', label: '手机信号', brief: '能打出电话的位置', detail: '山脊以北大多没有信号。垭口往东走两百米能收到三格，适合报平安。', Icon: Signal, x: 0.66, y: 0.5 },
  { id: 'sunrise', label: '日出点', brief: '几点出发能赶上', detail: '明早 6 点 52 分日出。从风车草甸走到这里要 25 分钟，6 点 15 分出发正好。', Icon: Sunrise, x: 0.72, y: 0.2 }
]

const MAP = { width: 400, height: 300 }
/** 光圈直径占地图宽度的比例。 */
const LENS = 0.46

/**
 * 光圈与圈内地图朝相反方向平移同样的距离，圈内画面因此始终与底图对齐。
 * 两个位移都换算成各自元素自身尺寸的百分比，地图缩放时无需重新测量。
 */
export function lensShift(x: number, y: number) {
  const left = x - LENS / 2
  const top = y * MAP.height / MAP.width - LENS / 2
  const percent = (value: number) => `${(value * 100).toFixed(2)}%`
  return {
    lens: `translate(${percent(left / LENS)}, ${percent(top / LENS)})`,
    inner: `translate(${percent(-left)}, ${percent(-top * MAP.width / MAP.height)})`
  }
}

/** 上下方向键循环，Home 与 End 到首尾；无关按键返回 null。 */
export function roamFeature(key: string, from: number, count: number) {
  if (key === 'ArrowDown') return (from + 1) % count
  if (key === 'ArrowUp') return (from - 1 + count) % count
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return null
}

/** 围绕主峰逐圈外扩的等高线；圈心随高度缓慢偏移，一侧陡一侧缓，且互不相交。 */
export function contourPath(level: number) {
  const radius = 12 + level * 17
  const points = Array.from({ length: 72 }, (_, i) => {
    const a = i / 72 * Math.PI * 2
    const r = radius * (1 + 0.14 * Math.sin(3 * a + 0.6) + 0.07 * Math.cos(5 * a - 1))
    return `${(262 - level * 7 + Math.cos(a) * r * 1.35).toFixed(1)} ${(96 + level * 5 + Math.sin(a) * r).toFixed(1)}`
  })
  return `M${points.join('L')}Z`
}
const CONTOURS = Array.from({ length: 13 }, (_, i) => contourPath(i))
const RIVER = 'M0 236C48 222 66 188 104 200S158 262 214 250S300 268 332 300'
const TRAIL = 'M52 300C60 252 84 226 96 204S148 132 176 108S240 142 264 150S286 84 288 60M264 150C292 168 306 202 320 228'

/** 光圈内外画同一张地图，只是颜色不同；标记只在圈内看得清。 */
const RidgeMap = memo(function RidgeMap({ lit }: { lit: boolean }) {
  return (
    <svg aria-hidden viewBox={`0 0 ${MAP.width} ${MAP.height}`} fill="none" stroke="currentColor" className="block w-full">
      <g className={lit ? 'text-card-foreground' : 'text-muted-foreground'} opacity={lit ? 0.55 : 0.35}>
        {CONTOURS.map((path, i) => <path key={i} d={path} strokeWidth={i % 4 ? 1 : 2} />)}
      </g>
      <path d={RIVER} strokeWidth="5" className={lit ? 'text-info' : 'text-muted-foreground'} opacity={lit ? 1 : 0.35} />
      <path d={TRAIL} strokeWidth="3" strokeDasharray="7 5" className={lit ? 'text-primary' : 'text-muted-foreground'} opacity={lit ? 1 : 0.6} />
      {FEATURES.map(({ id, Icon, x, y }) => (
        <g key={id} transform={`translate(${x * MAP.width} ${y * MAP.height})`}>
          <circle r={lit ? 17 : 4} stroke="none" className={lit ? 'fill-primary' : 'fill-muted-foreground'} />
          {lit && <Icon x="-10" y="-10" width="20" height="20" className="text-primary-foreground" />}
        </g>
      ))}
    </svg>
  )
})

export function SpotlightMap({ x, y }: { x: number; y: number }) {
  const map = useRef<HTMLDivElement>(null)
  // 鼠标进入地图后光圈改为跟随指针，离开时回到当前条目
  const [probe, setProbe] = useState<{ x: number; y: number } | null>(null)
  const shift = lensShift(probe?.x ?? x, probe?.y ?? y)

  function follow(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return
    const box = map.current!.getBoundingClientRect()
    setProbe({ x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height })
  }

  return (
    <div ref={map} onPointerMove={follow} onPointerLeave={() => setProbe(null)} className="relative overflow-hidden rounded-md bg-muted">
      <RidgeMap lit={false} />
      <div data-probe={probe !== null} className="pcl-lens rounded-full bg-card" style={{ transform: shift.lens }}>
        <div className="pcl-inner" style={{ transform: shift.inner }}><RidgeMap lit /></div>
        <span aria-hidden className="absolute inset-0 rounded-full border-2 border-primary" />
      </div>
    </div>
  )
}

export function PopularCursorSpotlightListDemo({ initialActive = 1 }: { initialActive?: number }) {
  const uid = useId()
  const [active, setActive] = useState(initialActive)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const feature = FEATURES[active]

  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const target = roamFeature(event.key, active, FEATURES.length)
    if (target === null) return
    event.preventDefault()
    buttons.current[target]!.focus()
  }

  return (
    <section aria-label="离线地图标了什么" className="flex flex-wrap items-stretch gap-5 rounded-lg border border-border bg-card p-4 text-card-foreground">
      <div className="pcl-column relative" onKeyDown={onKeyDown}>
        {/* 底板与每一行等高，按行号平移即可 */}
        <span aria-hidden className="pcl-plate rounded-md bg-primary" style={{ height: `${100 / FEATURES.length}%`, transform: `translateY(${active * 100}%)` }} />
        <ul className="relative grid h-full auto-rows-fr">
          {FEATURES.map(({ id, label, brief, Icon }, i) => (
            <li key={id} className="grid">
              <button
                ref={node => { buttons.current[i] = node }}
                type="button"
                aria-current={i === active}
                aria-controls={`${uid}-detail`}
                onPointerEnter={event => { if (event.pointerType === 'mouse') setActive(i) }}
                onFocus={() => setActive(i)}
                onClick={() => setActive(i)}
                className={`flex min-h-touch cursor-pointer items-center gap-3 rounded-md px-4 py-2 text-start -outline-offset-4 focus-visible:outline-2 ${i === active ? 'text-primary-foreground outline-primary-foreground' : 'outline-ring'}`}
              >
                <Icon aria-hidden className="size-5 shrink-0" />
                <span><span className="block font-strong">{label}</span><span className="block text-sm">{brief}</span></span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="pcl-column grid content-start gap-4">
        <SpotlightMap x={feature.x} y={feature.y} />
        <div id={`${uid}-detail`} role="status" className="pcl-detail"><p key={feature.id} className="pcl-text">{feature.detail}</p></div>
      </div>
    </section>
  )
}
