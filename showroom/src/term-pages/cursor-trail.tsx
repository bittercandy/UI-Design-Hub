import { useEffect, useRef, useState } from 'react'
import { PenTool, Play, Eraser } from 'lucide-react'
import { readVar, useReducedMotion } from '../craft/kit'

type Point = { x: number; y: number; t: number; start: boolean }

export default function CursorTrail() {
  const [life, setLife] = useState(480)
  const [width, setWidth] = useState(6)
  const reduced = useReducedMotion()
  const canvas = useRef<HTMLCanvasElement>(null)
  const points = useRef<Point[]>([])
  const frame = useRef(0)
  const newStroke = useRef(true)

  function clear() {
    cancelAnimationFrame(frame.current)
    frame.current = 0
    points.current = []
    newStroke.current = true
    const el = canvas.current
    if (el) el.getContext('2d')?.clearRect(0, 0, el.width, el.height)
  }
  useEffect(() => clear, [life, width, reduced])

  function draw() {
    if (frame.current || !canvas.current) return
    const el = canvas.current
    const ctx = el.getContext('2d')
    if (!ctx) return
    const ink = readVar(el, '--primary')
    function paint(now: number) {
      frame.current = 0
      if (!ctx) return
      const ratio = Math.min(window.devicePixelRatio, 2)
      const w = el.clientWidth
      const h = el.clientHeight
      if (el.width !== Math.round(w * ratio) || el.height !== Math.round(h * ratio)) {
        el.width = Math.round(w * ratio)
        el.height = Math.round(h * ratio)
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.lineCap = 'round'
      ctx.strokeStyle = ink
      points.current = points.current.filter(p => now - p.t < life)
      points.current.forEach((p, i, list) => {
        if (p.t > now || !i || p.start) return
        const k = reduced ? 1 : 1 - (now - p.t) / life
        ctx.globalAlpha = k
        ctx.lineWidth = 1 + (width - 1) * k
        ctx.beginPath()
        ctx.moveTo(list[i - 1].x, list[i - 1].y)
        ctx.lineTo(p.x, p.y)
        ctx.stroke()
      })
      if (!reduced && points.current.length) frame.current = requestAnimationFrame(paint)
    }
    if (reduced) paint(performance.now())
    else frame.current = requestAnimationFrame(paint)
  }

  function flourish(x = 0.5, y = 0.5) {
    const el = canvas.current
    if (!el) return
    clear()
    const now = performance.now()
    const radius = Math.min(el.clientWidth, el.clientHeight) * 0.3
    for (let i = 0; i <= 120; i++) {
      const a = i * Math.PI / 60
      points.current.push({ x: x * el.clientWidth + radius * Math.sin(a),
        y: y * el.clientHeight + radius * Math.sin(a * 2) / 2, t: now + (reduced ? 0 : i * 4), start: !i })
    }
    draw()
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-screen-2xl flex-col gap-6 bg-background px-4 pb-8 text-foreground sm:px-8 lg:gap-9 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading font-strong tracking-tight">
          <PenTool className="size-6 text-primary" aria-hidden />迹 / INK STUDIO
        </div>
        <span className="font-mono text-sm text-muted-foreground">INTERACTION / 05</span>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl font-strong tracking-tight sm:text-4xl">写一笔会消失的字</h1>
          <p className="mt-2 leading-relaxed text-muted-foreground">在画布上移动指针，或点击任意一点画出双环。聚焦画布后按空格也能试笔。</p>
        </div>
        <label className="grid w-full gap-2 text-sm sm:w-60">
          <span className="flex justify-between gap-4">留墨时长<span className="font-mono text-primary">{life} ms</span></span>
          <input type="range" className="w-full cursor-pointer accent-primary" min={260} max={650} step={10}
            value={life} onChange={e => setLife(e.currentTarget.valueAsNumber)} />
        </label>
      </div>
      <button className="relative min-h-96 flex-1 touch-none overflow-hidden rounded-xl border border-border bg-muted" aria-label="试画双环"
        onPointerLeave={() => { newStroke.current = true }}
        onPointerMove={e => {
          if (reduced) return
          const r = e.currentTarget.getBoundingClientRect()
          const batch = e.nativeEvent.getCoalescedEvents?.()
          for (const p of batch?.length ? batch : [e.nativeEvent]) {
            points.current.push({ x: p.clientX - r.left, y: p.clientY - r.top, t: performance.now(), start: newStroke.current })
            newStroke.current = false
          }
          points.current = points.current.slice(-720)
          draw()
        }}
        onClick={e => {
          const r = e.currentTarget.getBoundingClientRect()
          if (!e.detail) flourish()
          else flourish((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
        }}>
        <span className="absolute inset-0 grid place-items-center font-heading text-6xl tracking-widest text-foreground/10">TRACE</span>
        <canvas ref={canvas} className="absolute inset-0 size-full" aria-hidden />
      </button>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5 text-sm">
        <label className="grid w-full gap-2 text-sm sm:w-60">
          <span className="flex justify-between gap-4">笔锋宽度<span className="font-mono text-primary">{width} px</span></span>
          <input type="range" className="w-full cursor-pointer accent-primary" min={2} max={8} step={1}
            value={width} onChange={e => setWidth(e.currentTarget.valueAsNumber)} />
        </label>
        <div className="flex gap-3"><button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={clear}><Eraser size={16} />清空</button>
          <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" onClick={() => flourish()}><Play size={16} />试笔</button></div>
      </footer>
    </main>
  )
}
