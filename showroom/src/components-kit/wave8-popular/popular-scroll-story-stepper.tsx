import { memo, useEffect, useRef, useState } from 'react'
import './popular-scroll-story-stepper.css'

export type Stop = { time: string; place: string; title: string; text: string }
export const STOPS: Stop[] = [
  { time: '21:40', place: '澄江', title: '关门，发车', text: '站台的灯一盏盏往后退。把鞋放到铺位下面，热水在车厢尽头。' },
  { time: '23:15', place: '白渡桥', title: '过江', text: '桥长一千六百米，车轮声会突然变空。这时关掉阅读灯，能看见江上的航标。' },
  { time: '02:30', place: '雪岭', title: '停十二分钟，换机车', text: '前面全是上坡，要换一台力气更大的机车。车身轻轻一震，不用担心。' },
  { time: '05:50', place: '北原', title: '天亮了', text: '太阳从右手边出来。订了叫醒的话，这会儿该有人敲门了。' },
  { time: '07:20', place: '鹤川', title: '到站', text: '出站左转是早市，豆浆摊六点就开了。返程票在同一个窗口改签。' }
]

/** 滚动位置换算成“第几站”，两站之间取小数；offsets 是各站内容的起点，由小到大。 */
export function storyProgress(top: number, offsets: number[]) {
  const last = offsets.length - 1
  for (let i = 0; i < last; i++) {
    if (top < offsets[i + 1]) return Math.max(0, i + (top - offsets[i]) / (offsets[i + 1] - offsets[i]))
  }
  return last
}

const VIEW = 400
/** 相邻两站在窗景里的距离。 */
export const SPAN = 320
const part = (from: number, to: number, value: number) => Math.max(0, Math.min(1, (value - from) / (to - from)))

/** 列车停在画面中间，近景、远山以不同速度后退；月亮落下以后太阳才升起。 */
export function sceneAt(progress: number) {
  return {
    near: -progress * SPAN,
    far: -progress * SPAN * 0.35,
    night: 1 - part(1.8, 3.2, progress),
    moon: 54 + part(0, 2.8, progress) * 90,
    sun: 146 - part(2.5, 4, progress) * 90
  }
}

const at = (stop: number, x: number) => VIEW / 2 + stop * SPAN + x
const HOUSES = [[-190, 40, 46], [-146, 30, 68], [-112, 44, 38], [-64, 26, 84], [-34, 48, 54], [18, 34, 74], [56, 46, 42], [106, 28, 58]]
const TREES = [-120, -96, -58, -20, 34, 52, 90, 128]
const FAR = `M-20 130V84${Array.from({ length: 34 }, (_, i) => `L${10 + i * 30} ${[70, 92, 58, 80, 48, 76, 62, 90][i % 8]}`).join('')}V130Z`

const FarHills = memo(function FarHills() {
  return <path d={FAR} fill="currentColor" opacity="0.18" />
})

/** 沿线近景：城市、铁桥、雪山、林地、车站，依次对应五站。 */
const Landscape = memo(function Landscape() {
  return (
    <g fill="currentColor" stroke="none">
      <path d={`M-200 122H${at(1, -120)}V150H-200ZM${at(1, 120)} 122H${at(5, 0)}V150H${at(1, 120)}Z`} opacity="0.35" />
      <g opacity="0.5">
        {HOUSES.map(([x, width, height]) => <rect key={x} x={at(0, x)} y={122 - height} width={width} height={height} />)}
      </g>
      <g className="fill-card">
        {HOUSES.flatMap(([x, , height], i) => [10, 24].map((dy, k) => <rect key={`${x}-${dy}`} x={at(0, x) + 7 + (i + k) % 2 * 11} y={122 - height + dy} width="5" height="6" />))}
      </g>
      <g fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.6">
        {[-120, -40, 40].map(x => <path key={x} d={`M${at(1, x)} 122V84H${at(1, x + 80)}V122M${at(1, x)} 122L${at(1, x + 40)} 84L${at(1, x + 80)} 122M${at(1, x + 40)} 84V122`} />)}
      </g>
      <path d={`M${at(1, -100)} 140h36M${at(1, -30)} 145h50M${at(1, 40)} 139h44`} stroke="currentColor" strokeWidth="2" className="text-info" />
      <path d={`M${at(2, -170)} 122L${at(2, -86)} 34L${at(2, -40)} 82L${at(2, 24)} 14L${at(2, 88)} 78L${at(2, 118)} 52L${at(2, 172)} 122Z`} opacity="0.45" />
      <path d={`M${at(2, -86)} 34l-19 20l12 -4l8 7l9 -8l12 6ZM${at(2, 24)} 14l-24 26l14 -5l10 9l11 -10l17 7Z`} className="fill-card" />
      <g opacity="0.6">
        {TREES.map((x, i) => <path key={x} d={`M${at(3, x)} 122v-8h-11l11 -${26 + i % 3 * 9}l11 ${26 + i % 3 * 9}h-11`} />)}
      </g>
      <path d={`M${at(4, -130)} 78H${at(4, 150)}L${at(4, 138)} 68H${at(4, -118)}ZM${at(4, -100)} 78h5v44h-5ZM${at(4, 112)} 78h5v44h-5Z`} opacity="0.7" />
      <circle cx={at(4, 131)} cy="93" r="9" className="fill-card" stroke="currentColor" strokeWidth="2" />
      <path d={`M${at(4, 131)} 93l-3 5M${at(4, 131)} 93l-6 -3`} stroke="currentColor" strokeWidth="1.5" />
    </g>
  )
})

const Train = memo(function Train() {
  return (
    <g>
      <path d="M0 123H400" stroke="currentColor" strokeWidth="2" />
      {[112, 158, 204].map(x => (
        <g key={x}>
          <rect x={x} y="100" width="43" height="19" rx="2" fill="currentColor" />
          {[6, 16, 26].map(dx => <rect key={dx} x={x + dx} y="105" width="7" height="6" className="fill-card" />)}
        </g>
      ))}
      <path d="M250 100H280Q294 102 297 119H250Z" fill="currentColor" />
      <path d="M278 104H284L288 110H278Z" className="fill-card" />
      {[122, 145, 168, 191, 214, 237, 260, 284].map(x => <circle key={x} cx={x} cy="120" r="3" fill="currentColor" />)}
    </g>
  )
})

export function JourneyWindow({ progress }: { progress: number }) {
  const { near, far, night, moon, sun } = sceneAt(progress)
  return (
    <div aria-hidden className="pst-window relative overflow-hidden bg-muted text-foreground">
      <svg viewBox={`0 0 ${VIEW} 150`} preserveAspectRatio="xMidYMax slice" className="block size-full">
        <rect width={VIEW} height="150" className="fill-overlay" opacity={night.toFixed(3)} />
        <g className="fill-card" stroke="currentColor" strokeWidth="0.8" opacity={night.toFixed(3)}>
          {[[34, 42], [88, 54], [132, 36], [178, 48], [226, 40], [258, 60], [366, 44]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.6" />)}
        </g>
        <circle cx="66" cy={moon.toFixed(1)} r="12" className="fill-card" stroke="currentColor" strokeWidth="1.5" opacity={night.toFixed(3)} />
        <circle cx="352" cy={sun.toFixed(1)} r="17" className="fill-chart-5" opacity={(1 - night).toFixed(3)} />
        <g transform={`translate(${far.toFixed(1)} 0)`}><FarHills /></g>
        <g transform={`translate(${near.toFixed(1)} 0)`}><Landscape /></g>
        <Train />
      </svg>
    </div>
  )
}

const prefersStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function PopularScrollStoryStepperDemo({ initialStop = 0 }: { initialStop?: number }) {
  const scroller = useRef<HTMLDivElement>(null)
  const [progress, setProgress] = useState(initialStop)
  const active = Math.round(progress)

  const offsets = () => [...scroller.current!.children].map(stop => (stop as HTMLElement).offsetTop)
  const goTo = (stop: number, behavior: ScrollBehavior) => scroller.current!.scrollTo({ top: offsets()[stop], behavior })

  useEffect(() => { if (initialStop) goTo(initialStop, 'instant') }, [initialStop])

  function onScroll() {
    const next = storyProgress(scroller.current!.scrollTop, offsets())
    setProgress(prefersStill() ? Math.round(next) : next)
  }

  return (
    <section aria-label="鹤川夜车，一夜五站" className="overflow-hidden rounded-lg border border-border bg-card text-card-foreground">
      <JourneyWindow progress={progress} />
      <div className="pst-body border-t border-border">
        <nav aria-label="跳到某一站" className="relative border-e border-border">
          <span aria-hidden className="pst-track bg-muted"><span className="pst-done bg-primary" style={{ transform: `scaleY(${(progress / (STOPS.length - 1)).toFixed(3)})` }} /></span>
          <ol className="relative grid h-full auto-rows-fr">
            {STOPS.map(({ time, place }, i) => (
              <li key={place} className="grid">
                <button
                  type="button"
                  aria-current={i === active ? 'step' : undefined}
                  onClick={() => goTo(i, prefersStill() ? 'instant' : 'smooth')}
                  className="flex cursor-pointer items-center gap-3 py-1 ps-3 pe-4 text-start -outline-offset-4 outline-ring focus-visible:outline-2"
                >
                  <span aria-hidden data-active={i === active} className={`pst-dot size-4 shrink-0 rounded-full border-2 ${i <= active ? 'border-primary bg-primary' : 'border-input bg-card'}`} />
                  <span className={i === active ? 'font-strong' : ''}><span className="block text-sm">{place}</span><span className="block font-numeric text-xs tabular-nums">{time}</span></span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
        {/* 可聚焦的滚动区：方向键、翻页键与空格都由浏览器原生处理 */}
        <div ref={scroller} role="region" aria-label="沿途故事" tabIndex={0} onScroll={onScroll} className="pst-scroll -outline-offset-2 outline-ring focus-visible:outline-2">
          {STOPS.map(({ time, place, title, text }) => (
            <article key={place} className="pst-stop p-5">
              <p className="font-numeric text-2xl tabular-nums">{time}</p>
              <h4 className="mt-1 font-heading text-lg">{title}</h4>
              <p className="mt-2">{text}</p>
            </article>
          ))}
        </div>
      </div>
      <p role="status" className="sr-only">第 {active + 1} 站，共 {STOPS.length} 站：{STOPS[active].place}，{STOPS[active].title}</p>
    </section>
  )
}
