import { useReducer } from 'react'
import { PartyPopper, PenLine } from 'lucide-react'
import './popular-confetti-milestone-badge.css'

export const GOAL = 30

export type Milestone = { days: number; burst: number }

/** 未达标时记一天；到达目标的那一次与之后的每次点击都触发一轮庆祝，天数不再增加。 */
export function milestoneReducer({ days, burst }: Milestone): Milestone {
  const next = Math.min(GOAL, days + 1)
  return { days: next, burst: next === GOAL ? burst + 1 : burst }
}

const TONES = ['bg-primary', 'bg-success', 'bg-warning', 'bg-info']
const SHAPES = ['size-2 rounded-full', 'h-3 w-1.5', 'size-2']

export type Particle = { angle: number; reach: number; tone: string; shape: string }
/** 粒子按固定规则散布，服务端与客户端渲染一致；reach 是飞行距离占舞台高度的百分比，上限 50 不会飞出舞台。 */
export const PARTICLES: Particle[] = Array.from({ length: 24 }, (_, i) => ({
  angle: i * 15 + (i % 3) * 4,
  reach: 40 + (i * 7) % 10,
  tone: TONES[i % TONES.length],
  shape: SHAPES[i % SHAPES.length]
}))

/** 每颗粒子的轨道是一根以圆心为底端的竖条：外层负责方向与长度，内层沿轨道飞出。 */
export function ConfettiBurst() {
  return (
    <span aria-hidden className="absolute inset-0">
      {PARTICLES.map(({ angle, reach, tone, shape }) => (
        <span key={angle} className="pcm-lane" style={{ height: `${reach}%`, rotate: `${angle}deg` }}>
          <span className="pcm-fly"><span className={`block ${shape} ${tone}`} /></span>
        </span>
      ))}
    </span>
  )
}

/** 一天一格刻度，满 30 格闭合成一圈。 */
export function DayDial({ days }: { days: number }) {
  return (
    <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 size-full">
      {Array.from({ length: GOAL }, (_, i) => (
        <line key={i} x1="50" y1="4" x2="50" y2="12" strokeWidth="4" stroke="currentColor" transform={`rotate(${i * 360 / GOAL} 50 50)`} className={i < days ? 'text-primary' : 'text-border'} />
      ))}
    </svg>
  )
}

export function PopularConfettiMilestoneBadgeDemo({ initialState = { days: GOAL - 1, burst: 0 } }: { initialState?: Milestone }) {
  const [{ days, burst }, record] = useReducer(milestoneReducer, initialState)
  const reached = days === GOAL
  const Icon = reached ? PartyPopper : PenLine
  return (
    <div className="grid grid-cols-1 justify-items-center rounded-lg border border-border bg-card p-5 text-center text-card-foreground">
      <div className="relative grid size-64 place-items-center">
        {burst > 0 && <ConfettiBurst key={burst} />}
        <div key={`badge-${burst}`} data-reached={burst > 0} className="pcm-badge relative grid size-40 place-items-center">
          <DayDial days={days} />
          <div className={`grid size-28 place-content-center rounded-full ${reached ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>
            <span className="font-numeric text-4xl tabular-nums">{days}</span>
            <span className="text-sm">天</span>
          </div>
        </div>
      </div>
      <h4 className="font-heading text-xl">{reached ? '整整一个月，没断过' : `还差 ${GOAL - days} 天满一个月`}</h4>
      <p role="status" className="mt-1 text-sm text-muted-foreground">
        {reached ? '已获得“满月观潮人”徽章' : `已连续记录潮位 ${days} 天`}
        {burst > 0 && <span className="pcm-still">，庆祝画面以静帧显示</span>}
      </p>
      <button type="button" onClick={record} className="mt-4 inline-flex min-h-touch cursor-pointer items-center gap-2 rounded-md bg-primary px-4 font-strong text-primary-foreground outline-offset-2 outline-ring focus-visible:outline-2">
        <Icon aria-hidden className="size-icon" />{reached ? '再庆祝一次' : '记下今天的潮位'}
      </button>
    </div>
  )
}
