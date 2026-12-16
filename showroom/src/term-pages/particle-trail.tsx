import { useEffect, useRef, useState } from 'react'
import { Sparkles, Sun } from 'lucide-react'
import { readVar, useReducedMotion } from '../craft/kit'

type Spark = { x: number; y: number; vx: number; vy: number; life: number; age: number; size: number; ink: string }

export default function ParticleTrail() {
  const [power, setPower] = useState(80)
  const [gravity, setGravity] = useState(520)
  const [count, setCount] = useState(0)
  const reduced = useReducedMotion()
  const canvas = useRef<HTMLCanvasElement>(null)
  const frame = useRef(0)
  const sparks = useRef<Spark[]>([])

  useEffect(() => {
    const el = canvas.current!
    return () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
      sparks.current = []
      el.getContext('2d')?.clearRect(0, 0, el.width, el.height)
    }
  }, [gravity, reduced])

  function emit(x: number, y: number, speed: number, burst: boolean) {
    const el = canvas.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx || (reduced && !burst)) return
    if (burst) setCount(n => n + 1)
    if (reduced) sparks.current = []
    const colors = ['--primary', '--chart-2', '--chart-3'].map(k => readVar(el, k))
    const n = burst ? power : Math.min(5, 1 + Math.floor(speed / 5))
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const v = (40 + Math.random() * (burst ? 250 : 90)) * power / 80
      const vx = Math.cos(a) * v
      const vy = Math.sin(a) * v
      sparks.current.push({ x: reduced ? x + vx / 3 : x, y: reduced ? y + vy / 3 : y,
        vx, vy, age: 0, life: 0.6 + Math.random() * 0.5, size: 2 + Math.random() * 4, ink: colors[i % 3] })
    }
    sparks.current = sparks.current.slice(-280)
    if (frame.current) return
    let last = performance.now()
    const draw = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      const ratio = Math.min(window.devicePixelRatio, 2)
      const w = Math.round(el.clientWidth * ratio)
      const h = Math.round(el.clientHeight * ratio)
      if (w !== el.width || h !== el.height) { el.width = w; el.height = h }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, el.clientWidth, el.clientHeight)
      const drag = 0.985 ** (dt * 60)
      sparks.current = sparks.current.filter(s => {
        s.age += dt
        if (s.age >= s.life) return false
        s.vx *= drag
        s.vy = s.vy * drag + gravity * dt
        s.x += s.vx * dt
        s.y += s.vy * dt
        ctx.globalAlpha = 1 - s.age / s.life
        ctx.fillStyle = s.ink
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.size * ctx.globalAlpha, 0, Math.PI * 2)
        ctx.fill()
        return true
      })
      frame.current = !reduced && sparks.current.length ? requestAnimationFrame(draw) : 0
    }
    draw(last)
  }
  function center() {
    const el = canvas.current!
    emit(el.clientWidth / 2, el.clientHeight / 2, 0, true)
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-screen-2xl flex-col gap-6 bg-background px-4 pb-8 text-foreground sm:px-8 lg:gap-9 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading font-strong tracking-tight">
          <Sparkles className="size-6 text-primary" aria-hidden />星尘 / DUST
        </div>
        <span className="font-mono text-sm text-muted-foreground">INTERACTION / 09</span>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl font-strong tracking-tight sm:text-4xl">在轨道上点亮一颗星</h1>
          <p className="mt-2 leading-relaxed text-muted-foreground">划过星图留下粒子，移动越快越密集。按下释放星簇，空格从中心触发。</p>
        </div>
        <label className="grid w-full gap-2 text-sm sm:w-60">
          <span className="flex justify-between gap-4">爆发粒子数<span className="font-mono text-primary">{power} 颗</span></span>
          <input type="range" className="w-full cursor-pointer accent-primary" min={20} max={120} step={10}
            value={power} onChange={e => setPower(e.currentTarget.valueAsNumber)} />
        </label>
      </div>
      <button className="relative min-h-96 flex-1 touch-none overflow-hidden rounded-xl bg-muted" aria-label="释放星簇"
        onPointerMove={e => {
          const r = e.currentTarget.getBoundingClientRect()
          emit(e.clientX - r.left, e.clientY - r.top, Math.hypot(e.movementX, e.movementY), false)
        }}
        onPointerDown={e => {
          const r = e.currentTarget.getBoundingClientRect()
          emit(e.clientX - r.left, e.clientY - r.top, 0, true)
        }} onClick={e => { if (!e.detail) center() }}>
        <svg className="absolute inset-0 size-full text-primary/20" viewBox="0 0 600 320" aria-hidden>
          {Array.from({ length: 9 }, (_, i) => <ellipse key={i} cx="300" cy="160" rx={95 + i * 28} ry={18 + i * 14}
            transform="rotate(-18 300 160)" fill="none" stroke="currentColor" />)}
        </svg>
        <Sun className="mx-auto size-16 text-primary" strokeWidth={1} />
        <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
      </button>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5 text-sm">
        <label className="grid w-full gap-2 text-sm sm:w-60">
          <span className="flex justify-between gap-4">重力<span className="font-mono text-primary">{gravity} px/s²</span></span>
          <input type="range" className="w-full cursor-pointer accent-primary" min={0} max={900} step={20}
            value={gravity} onChange={e => setGravity(e.currentTarget.valueAsNumber)} />
        </label>
        <span role="status">已点亮 {count} 次</span>
        <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" onClick={center}>中心爆发</button>
      </footer>
    </main>
  )
}
