import { useEffect, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import './popular-kinetic-counter-odometer.css'

/** 里程一律以 0.1 公里为单位的整数记录，末位滚筒就是小数位。 */
export type Scene = { id: string; label: string; note: string; tenths: number }
export const SCENES: Scene[] = [
  { id: 'trip', label: '本趟', note: '昨晚从澄江开出', tenths: 6124 },
  { id: 'year', label: '今年', note: '跑了 187 个夜班', tenths: 1145188 },
  { id: 'life', label: '出厂至今', note: '1998 年 6 月上线', tenths: 3189994 }
]
/** 六位整数加一位小数。 */
export const WHEELS = 7
const FACE = 1.4
export const RADIUS = FACE / 2 / Math.tan(Math.PI / 10)

/**
 * 第 place 位滚筒的位置（0 为末位），取值 0–10，小数表示正在翻动。
 * 与机械里程表一致：只有低位全部走到 9、末位正从 9 翻向 0 时，高位才被带着一起走。
 */
export function wheelAt(tenths: number, place: number) {
  if (place === 0) return tenths % 10
  const unit = 10 ** place
  const carry = Math.max(0, tenths % unit - (unit - 1))
  return Math.floor(tenths / unit) % 10 + carry
}
export const wheelsAt = (tenths: number) => Array.from({ length: WHEELS }, (_, place) => wheelAt(tenths, place))

const ease = (t: number) => 1 - (1 - t) ** 3
/** 换场景时各位滚筒各转各的：都朝前转到目标数字，高位多等一拍，从右往左依次停稳。 */
export function spinWheels(from: number[], to: number[], t: number) {
  return from.map((start, place) => {
    const distance = ((to[place] - start) % 10 + 10) % 10 + (place < 3 ? 10 : 0)
    const delay = place * 0.07
    return (start + distance * ease(Math.max(0, Math.min(1, (t - delay) / (1 - 0.07 * (WHEELS - 1)))))) % 10
  })
}

export const readKm = (tenths: number) => (tenths / 10).toLocaleString('zh-CN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export type Target = { tenths: number; mode: 'roll' | 'spin' }
/** roll 按真实里程连续前进并进位，spin 用于跨度很大的场景切换。中途换目标时从眼前的位置接着转。 */
export function useOdometer({ tenths, mode }: Target) {
  const [wheels, setWheels] = useState(() => wheelsAt(tenths))
  const shown = useRef({ wheels, tenths, spinning: false })

  useEffect(() => {
    const from = shown.current
    if (from.tenths === tenths && !from.spinning) return
    // 滚筒还在各转各的时候没有对应的里程，只能继续用 spin 转到新目标
    const rolling = mode === 'roll' && !from.spinning
    const show = (next: number[], at: number, spinning = false) => {
      shown.current = { wheels: next, tenths: at, spinning }
      setWheels(next)
    }
    const duration = rolling ? 1100 : 1500
    let begin = 0
    let frame = requestAnimationFrame(function step(now) {
      begin ||= now
      const t = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1, (now - begin) / duration)
      if (t === 1) return show(wheelsAt(tenths), tenths)
      if (rolling) {
        const at = from.tenths + (tenths - from.tenths) * ease(t)
        show(wheelsAt(at), at)
      } else show(spinWheels(from.wheels, wheelsAt(tenths), t), tenths, true)
      frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [tenths, mode])

  return wheels
}

export function Drum({ position, decimal }: { position: number; decimal: boolean }) {
  const tone = decimal ? 'bg-primary text-primary-foreground' : 'bg-foreground text-background'
  return (
    <span className={`pod-window ${tone}`}>
      <span className="pod-drum" style={{ transform: `translateZ(${(-RADIUS).toFixed(3)}em) rotateX(${(position * 36).toFixed(1)}deg)` }}>
        {Array.from({ length: 10 }, (_, digit) => (
          <span key={digit} className={`pod-face ${tone}`} style={{ transform: `rotateX(${digit * -36}deg) translateZ(${RADIUS.toFixed(3)}em)` }}>{digit}</span>
        ))}
      </span>
      <span className="pod-lip" />
      <span className="pod-lip" />
    </span>
  )
}

const FOCUS = 'cursor-pointer outline-offset-2 outline-ring focus-visible:outline-2'

export function PopularKineticCounterOdometerDemo({ initialScene = 2 }: { initialScene?: number }) {
  const [scene, setScene] = useState(initialScene)
  // 行驶里程同时计入三个场景
  const [driven, setDriven] = useState(0)
  const [mode, setMode] = useState<Target['mode']>('roll')
  const { label, note, tenths } = SCENES[scene]
  const total = tenths + driven
  const wheels = useOdometer({ tenths: total, mode })

  return (
    <section aria-label="N27 次机车里程" className="grid grid-cols-1 gap-6 rounded-lg border border-border bg-card p-5 text-card-foreground">
      <div role="group" aria-label="里程范围" className="grid grid-cols-3 gap-1 rounded-md bg-muted p-1 text-foreground">
        {SCENES.map(({ id, label: name }, i) => (
          <button key={id} type="button" aria-pressed={i === scene} onClick={() => { setMode('spin'); setScene(i) }} className={`min-h-touch rounded-sm text-sm ${FOCUS} ${i === scene ? 'bg-card font-strong text-card-foreground shadow-sm' : ''}`}>{name}</button>
        ))}
      </div>
      <div className="grid grid-cols-1 justify-items-center gap-3 text-center">
        {/* 滚筒只给眼睛看，读屏从状态文字拿到停稳后的数值 */}
        <div aria-hidden className="flex max-w-full items-center gap-1 rounded-md border border-border bg-border p-1 font-numeric text-2xl tabular-nums sm:text-3xl">
          {wheels.map((position, place) => <Drum key={place} position={position} decimal={place === 0} />).reverse()}
        </div>
        <p role="status" className="text-sm"><span className="font-strong">{label} {readKm(total)} 公里</span>，{note}</p>
      </div>
      <div role="group" aria-label="继续行驶" className="flex flex-wrap justify-center gap-2">
        {[1, 10, 100].map(tenthsMore => (
          <button key={tenthsMore} type="button" aria-label={`再开 ${tenthsMore / 10} 公里`} onClick={() => { setMode('roll'); setDriven(driven + tenthsMore) }} className={`pod-key inline-flex min-h-touch items-center gap-1 rounded-md bg-primary px-4 font-numeric tabular-nums text-primary-foreground ${FOCUS}`}>
            <Plus aria-hidden className="size-icon" />{tenthsMore / 10} 公里
          </button>
        ))}
      </div>
    </section>
  )
}
