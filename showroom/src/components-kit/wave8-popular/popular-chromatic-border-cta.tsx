import { useEffect, useReducer, useRef, useState } from 'react'
import { Check, LoaderCircle, LockKeyhole } from 'lucide-react'
import './popular-chromatic-border-cta.css'

export type CtaPhase = 'idle' | 'busy' | 'done'
export type CtaAction = 'press' | 'settle' | 'release'
/** 办理途中重复点按无效；只有完成后才能放弃。 */
export function ctaReducer(phase: CtaPhase, action: CtaAction): CtaPhase {
  if (action === 'press') return phase === 'idle' ? 'busy' : phase
  if (action === 'settle') return phase === 'busy' ? 'done' : phase
  return phase === 'done' ? 'idle' : phase
}

/** 色轮目标转速，单位是度每秒；静置时不转。 */
export const spinTarget = (phase: CtaPhase, lit: boolean) => phase === 'busy' ? 460 : phase === 'idle' && lit ? 130 : 0
/** 转速平滑逼近目标，约一秒停稳，与帧率无关。 */
export function easeSpin(speed: number, target: number, seconds: number) {
  const next = target + (speed - target) * Math.exp(-seconds / 0.22)
  return Math.abs(next - target) < 1 ? target : next
}

export const FACETS = ['fill-chart-1', 'fill-chart-2', 'fill-chart-3', 'fill-chart-4', 'fill-chart-5', 'fill-chart-6']
/** 第 i 块扇面；每块多铺 1 度，接缝处不漏底。 */
export function facetPath(i: number, count: number) {
  const point = (degrees: number) => {
    const a = degrees * Math.PI / 180
    return `${(Math.cos(a) * 100).toFixed(2)} ${(Math.sin(a) * 100).toFixed(2)}`
  }
  return `M0 0L${point(i * 360 / count)}A100 100 0 0 1 ${point((i + 1) * 360 / count + 1)}Z`
}

function Wheel() {
  return (
    <svg aria-hidden viewBox="-100 -100 200 200" className="pce-wheel">
      {FACETS.map((tone, i) => <path key={tone} d={facetPath(i, FACETS.length)} className={tone} />)}
    </svg>
  )
}

const LABELS = {
  idle: { text: '锁定这张下铺', Icon: LockKeyhole },
  busy: { text: '正在锁定', Icon: LoaderCircle },
  done: { text: '已为你留好', Icon: Check }
}

export function ChromaticCta({ phase, onPress }: { phase: CtaPhase; onPress: () => void }) {
  const button = useRef<HTMLButtonElement>(null)
  const spin = useRef({ angle: 0, speed: 0 })
  const [lit, setLit] = useState(false)
  const target = spinTarget(phase, lit)
  const { text, Icon } = LABELS[phase]

  // 停稳后不再占用动画帧
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const wheels = button.current!.querySelectorAll<SVGElement>('.pce-wheel')
    let last = 0
    let frame = requestAnimationFrame(function step(now) {
      const seconds = last ? Math.min(0.05, (now - last) / 1000) : 0
      last = now
      const { angle, speed } = spin.current
      const next = easeSpin(speed, target, seconds)
      spin.current = { speed: next, angle: (angle + next * seconds) % 360 }
      for (const wheel of wheels) wheel.style.transform = `rotate(${spin.current.angle.toFixed(1)}deg)`
      if (next !== 0 || target !== 0) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [target])

  return (
    <button
      ref={button}
      type="button"
      data-phase={phase}
      data-lit={lit || phase === 'busy'}
      aria-disabled={phase !== 'idle'}
      onClick={onPress}
      onPointerEnter={event => { if (event.pointerType === 'mouse') setLit(true) }}
      onPointerLeave={() => setLit(false)}
      onFocus={event => { if (event.target.matches(':focus-visible')) setLit(true) }}
      onBlur={() => setLit(false)}
      className="pce-button cursor-pointer rounded-lg outline-offset-4 outline-ring focus-visible:outline-2 aria-disabled:cursor-default"
    >
      <span aria-hidden className="pce-halo"><Wheel /><span className="pce-settled" /></span>
      <span className="pce-edge">
        <Wheel />
        <span aria-hidden className="pce-settled" />
        <span className="pce-face px-6">
          <span key={phase} className="pce-label inline-flex items-center gap-3 font-strong text-lg"><Icon aria-hidden className="size-5" />{text}</span>
        </span>
      </span>
    </button>
  )
}

export const HOLD_MINUTES = 15

export function PopularChromaticBorderCtaDemo({ initialPhase = 'idle' }: { initialPhase?: CtaPhase }) {
  const [phase, dispatch] = useReducer(ctaReducer, initialPhase)

  useEffect(() => {
    if (phase !== 'busy') return
    const timer = setTimeout(() => dispatch('settle'), 1800)
    return () => clearTimeout(timer)
  }, [phase])

  return (
    <section aria-label="鹤川夜车订铺" className="mx-auto grid max-w-md grid-cols-1 gap-6 px-3 py-6 text-foreground">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h4 className="font-heading text-2xl">7 车 12 号下铺</h4>
          <p className="mt-1 text-sm">12 月 28 日 21:40 从澄江开，次日 07:20 到鹤川</p>
        </div>
        <p className="shrink-0 font-numeric text-xl tabular-nums">318 元</p>
      </div>
      <ChromaticCta phase={phase} onPress={() => dispatch('press')} />
      <div className="flex min-h-touch flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
        <p role="status">{{ idle: '这节车厢只剩两张下铺', busy: '正在向车站确认，请稍等', done: `请在 ${HOLD_MINUTES} 分钟内付款，过时自动放回` }[phase]}</p>
        {/* 始终占位：完成前不可用，出现时按钮不会把上方内容顶走 */}
        <button type="button" aria-disabled={phase !== 'done'} onClick={() => dispatch('release')} className="min-h-touch cursor-pointer rounded-md px-2 underline underline-offset-4 outline-ring focus-visible:outline-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-40">放弃这张铺位</button>
      </div>
    </section>
  )
}
