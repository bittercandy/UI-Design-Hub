import { useEffect, useReducer, useRef, useState } from 'react'
import { Check, Plus, RotateCcw } from 'lucide-react'
import './popular-spring-number-counter.css'

export const GOAL = 120
/** 秤的量程，超过后不再增加。 */
export const CAPACITY = 160
export const STEPS = [1, 5, 20]
export const MILESTONES = [
  { at: 40, label: '装满第一车' },
  { at: 80, label: '装满第二车' },
  { at: GOAL, label: '今天的目标' }
]

export type CountAction = { type: 'add'; amount: number } | { type: 'reset' }
export function countReducer(total: number, action: CountAction) {
  return action.type === 'reset' ? 0 : Math.min(CAPACITY, total + action.amount)
}

export type Spring = { value: number; velocity: number }
/** 欠阻尼弹簧走一步；按 1/240 秒细分，掉帧时也不会发散。 */
export function springStep({ value, velocity }: Spring, target: number, seconds: number): Spring {
  const slices = Math.max(1, Math.ceil(seconds * 240))
  const dt = seconds / slices
  for (let i = 0; i < slices; i++) {
    velocity += ((target - value) * 110 - velocity * 9) * dt
    value += velocity * dt
  }
  return Math.abs(target - value) < 0.05 && Math.abs(velocity) < 0.5 ? { value: target, velocity: 0 } : { value, velocity }
}

/** 数值先冲过头再落回；减少动态效果时直接到位。中途改变目标会带着当前速度继续。 */
export function useSpringNumber(target: number) {
  const spring = useRef<Spring>({ value: target, velocity: 0 })
  const [shown, setShown] = useState(target)

  useEffect(() => {
    let frame = 0
    let last = 0
    function step(now: number) {
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches
      spring.current = still ? { value: target, velocity: 0 } : springStep(spring.current, target, last ? Math.min(0.05, (now - last) / 1000) : 1 / 60)
      last = now
      setShown(spring.current.value)
      if (spring.current.value !== target || spring.current.velocity !== 0) frame = requestAnimationFrame(step)
    }
    if (spring.current.value !== target) frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target])

  return shown
}

const TOP = 24
const REST = 40
/** 弹簧被拉长时圈数不变、圈距变大。 */
export function coilPath(length: number) {
  const turns = 9
  const pitch = length / turns
  return `M60 ${TOP}` + Array.from({ length: turns }, (_, i) => {
    const y = TOP + i * pitch
    return `C84 ${(y + pitch * 0.1).toFixed(1)} 84 ${(y + pitch * 0.6).toFixed(1)} 60 ${(y + pitch * 0.6).toFixed(1)}S36 ${(y + pitch * 0.9).toFixed(1)} 60 ${(y + pitch).toFixed(1)}`
  }).join('')
}

/** 弹簧秤：刻度每 10 公斤一格，里程碑处加长；挂钩与网袋随弹簧下沉。 */
export function SpringScale({ value, reached }: { value: number; reached: boolean }) {
  const length = REST + Math.max(-20, value)
  const y = TOP + length
  return (
    <svg aria-hidden viewBox="0 0 140 300" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-80 w-36 shrink-0">
      <path d="M36 14H84M60 14V24" strokeWidth="4" />
      {Array.from({ length: CAPACITY / 10 + 1 }, (_, i) => {
        const mark = MILESTONES.some(({ at }) => at === i * 10)
        const at = TOP + REST + i * 10
        return <line key={i} x1={mark ? 100 : 110} y1={at} x2="120" y2={at} strokeWidth={mark ? 4 : 1.5} className={mark && value >= i * 10 ? 'text-success' : 'text-muted-foreground'} />
      })}
      <path d={coilPath(length)} className="text-primary" strokeWidth="3" />
      <g transform={`translate(0 ${y.toFixed(1)})`}>
        <path d="M60 0H94M88 -5L95 0L88 5" className="text-primary" />
        <path d="M60 0V8M44 12Q60 4 76 12" />
        <path d="M44 12Q36 46 60 48Q84 46 76 12Z" fill="currentColor" fillOpacity="0.25" className={reached ? 'text-success' : 'text-primary'} />
        <path d="M50 11Q50 34 66 47M70 11Q70 34 54 47M41 26H79M45 38H75" strokeWidth="1" />
      </g>
    </svg>
  )
}

const FOCUS = 'cursor-pointer outline-offset-2 outline-ring focus-visible:outline-2'

export function PopularSpringNumberCounterDemo({ initialTotal = 86 }: { initialTotal?: number }) {
  const [total, dispatch] = useReducer(countReducer, initialTotal)
  const shown = useSpringNumber(total)
  const reached = total >= GOAL
  const full = total === CAPACITY
  const message = full ? '秤已经到量程上限，先卸一车再称' : total > GOAL ? `目标达成，还多捡了 ${total - GOAL} 公斤` : reached ? '目标达成' : `离今天的目标还差 ${GOAL - total} 公斤`

  return (
    <div className="flex flex-wrap items-center justify-center gap-5 rounded-lg border border-border bg-card p-5 text-card-foreground">
      <SpringScale value={shown} reached={reached} />
      <div className="grid min-w-56 flex-1 grid-cols-1 gap-4">
        <div>
          <h4 className="font-heading text-lg">北礁净滩日</h4>
          {/* 跳动的数字只给眼睛看，读屏从状态文字拿到稳定后的数值 */}
          <p aria-hidden className="font-numeric text-4xl tabular-nums">{Math.max(0, Math.round(shown))}<span className="ms-2 font-sans text-base">公斤</span></p>
          <p role="status" className="mt-1 text-sm"><span className="sr-only">已捡 {total} 公斤，</span>{message}</p>
        </div>
        <ol className="grid gap-1 text-sm">
          {MILESTONES.map(({ at, label }) => {
            const done = total >= at
            return (
              <li key={at} className={`flex items-center gap-2 ${done ? '' : 'text-muted-foreground'}`}>
                <span key={String(done)} data-done={done} className={`psn-seal grid size-5 shrink-0 place-items-center rounded-full ${done ? 'bg-success text-success-foreground' : 'border border-input'}`}>{done && <Check aria-hidden className="size-3" />}</span>
                <span className={done && at === GOAL ? 'font-strong' : ''}>{label}</span>
                <span className="ms-auto font-numeric tabular-nums">{at} 公斤<span className="sr-only">{done ? '，已达成' : '，未达成'}</span></span>
              </li>
            )
          })}
        </ol>
        <div role="group" aria-label="记录重量" className="flex flex-wrap gap-2">
          {STEPS.map(amount => (
            <button key={amount} type="button" aria-disabled={full} aria-label={`增加 ${amount} 公斤`} onClick={() => dispatch({ type: 'add', amount })} className={`inline-flex min-h-touch items-center gap-1 rounded-md bg-primary px-4 font-numeric tabular-nums text-primary-foreground aria-disabled:cursor-not-allowed aria-disabled:opacity-40 ${FOCUS}`}>
              <Plus aria-hidden className="size-icon" />{amount}
            </button>
          ))}
          <button type="button" onClick={() => dispatch({ type: 'reset' })} className={`inline-flex min-h-touch items-center gap-2 rounded-md border border-input bg-card px-3 text-sm text-card-foreground hover:bg-accent hover:text-accent-foreground ${FOCUS}`}>
            <RotateCcw aria-hidden className="size-icon" />清零
          </button>
        </div>
      </div>
    </div>
  )
}
