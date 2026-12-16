import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, AudioLines, Check, Orbit } from 'lucide-react'
import { springStep, useReducedMotion } from '../craft/kit'

export default function MagneticButton() {
  const [pull, setPull] = useState(42)
  const [saved, setSaved] = useState(false)
  const target = useRef({ x: 0, y: 0 })
  const frame = useRef(0)
  const body = useRef<HTMLSpanElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  const motion = useRef({ x: 0, y: 0, vx: 0, vy: 0 })
  const reduced = useReducedMotion()

  useEffect(() => () => {
    cancelAnimationFrame(frame.current)
    frame.current = 0
  }, [reduced])

  // 高频指针采样只改目标坐标，单个弹簧循环在归位后停下。
  function setOffset(offset: { x: number; y: number }) {
    const s = motion.current
    const tx = reduced ? 0 : offset.x * pull / 100
    const ty = reduced ? 0 : offset.y * pull / 100
    target.current = { x: tx, y: ty }
    if (frame.current || (s.x === tx && s.y === ty)) return
    let last = performance.now()
    function tick(now: number) {
      const { x: tx, y: ty } = target.current
      const dt = Math.min(32, Math.max(0, now - last))
      last = now
      const [x, vx] = springStep(s.x, s.vx, tx, dt, 260, 18)
      const [y, vy] = springStep(s.y, s.vy, ty, dt, 260, 18)
      const settled = reduced || Math.hypot(tx - x, ty - y, vx, vy) < 0.1
      Object.assign(s, settled ? { x: tx, y: ty, vx: 0, vy: 0 } : { x, y, vx, vy })
      if (body.current) body.current.style.transform = `translate(${s.x}px, ${s.y}px)`
      if (label.current) label.current.style.transform = `translate(${s.x * 0.35}px, ${s.y * 0.35}px)`
      frame.current = settled ? 0 : requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }

  const reset = () => setOffset({ x: 0, y: 0 })
  return (
    <main className="mx-auto flex min-h-full w-full max-w-screen-2xl flex-col gap-6 bg-background px-4 pb-8 text-foreground sm:px-8 lg:gap-9 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading font-strong tracking-tight">
          <Orbit className="size-6 text-primary" aria-hidden />ORBIT / 轨道现场
        </div>
        <span className="font-mono text-sm text-muted-foreground">INTERACTION / 01</span>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl font-strong tracking-tight sm:text-4xl">留一席给夜晚</h1>
          <p className="mt-2 leading-relaxed text-muted-foreground">靠近圆心吸附入场按钮。也可以聚焦后用方向键牵引，按 Enter 预约。</p>
        </div>
        <label className="grid w-full gap-2 text-sm sm:w-60">
          <span className="flex justify-between gap-4">吸附强度<span className="font-mono text-primary">{pull}%</span></span>
          <input type="range" className="w-full cursor-pointer accent-primary" min={10} max={60} step={1}
            value={pull} onChange={e => setPull(e.currentTarget.valueAsNumber)} />
        </label>
      </div>
      <div className="grid flex-1 items-stretch gap-5 lg:grid-cols-3">
        <section className="flex flex-col justify-between gap-8 py-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Listening session / Vol. 08</p>
            <h2 className="my-5 font-heading text-5xl font-strong leading-tight">行星<br />回声场</h2>
            <p className="max-w-sm leading-relaxed text-muted-foreground">一场四声道的现场采样。坐在圆形剧场中央，听雨声从屋顶移动到脚边。</p>
          </div>
          <p className="flex items-center gap-3"><AudioLines className="text-primary" />周五 20:00 · 旧水塔 B 厅</p>
        </section>
        <div className="relative grid min-h-96 place-items-center overflow-hidden rounded-xl bg-muted lg:col-span-2"
          onPointerMove={e => {
            const r = e.currentTarget.getBoundingClientRect()
            const x = e.clientX - r.left - r.width / 2
            const y = e.clientY - r.top - r.height / 2
            setOffset(Math.hypot(x, y) <= 110 ? { x, y } : { x: 0, y: 0 })
          }} onPointerLeave={reset}>
          <svg className="pointer-events-none absolute h-full w-full text-primary" viewBox="0 0 480 360" aria-hidden>
            {Array.from({ length: 17 }, (_, i) => <circle key={i} cx={240 + i * 3} cy="180" r={78 + 10 * i}
              fill="none" stroke="currentColor" opacity={0.48 - i * 0.025} />)}
          </svg>
          <button aria-pressed={saved} className="relative grid size-48 place-items-center rounded-full" onBlur={reset}
            onKeyDown={e => {
              const dir = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(e.key)
              if (dir < 0) return
              e.preventDefault()
              setOffset({ x: [0, 72, 0, -72][dir], y: [-72, 0, 72, 0][dir] })
            }}
            onClick={() => { setSaved(!saved); setOffset({ x: saved ? -40 : 40, y: -28 }) }}>
            <span ref={body} className="grid size-36 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg">
              <span ref={label} className="flex flex-col items-center gap-2 font-strong">
                {saved ? <Check /> : <ArrowUpRight />}{saved ? '取消预约' : '预约入场'}
              </span>
            </span>
          </button>
        </div>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5 text-sm"><span role="status">{saved ? '已留座 · B 厅 08 号' : '自由入座 · 剩余 8 席'}</span>
        <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={reset}>回到圆心</button>
      </footer>
    </main>
  )
}
