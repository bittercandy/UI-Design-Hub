import { useEffect, useRef, useState } from 'react'
import { ArrowRight, MousePointer2 } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'

const samples = [['潮声', '一封从海边寄来的信。'], ['回响', '在山谷里试一次合唱。'], ['余光', '黄昏落在末班车的窗上。']]
const zones = ['浏览', '文字', '按钮']

export default function CustomCursor() {
  const [speed, setSpeed] = useState(20)
  const [sample, setSample] = useState(0)
  const [zone, setZone] = useState(0)
  const [visible, setVisible] = useState(false)
  const [down, setDown] = useState(false)
  const area = useRef<HTMLElement>(null)
  const ring = useRef<HTMLSpanElement>(null)
  const dot = useRef<HTMLSpanElement>(null)
  const target = useRef({ x: 0, y: 0 })
  const pos = useRef({ x: 0, y: 0 })
  const frame = useRef(0)
  const reduced = useReducedMotion()
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  function move(x: number, y: number, kind: number) {
    setZone(kind)
    setVisible(true)
    target.current = { x, y }
    if (!visible || reduced) pos.current = { x, y }
    if (dot.current) dot.current.style.transform = `translate(${x}px, ${y}px)`
    if (frame.current) return
    function step() {
      const p = pos.current
      const t = target.current
      p.x += (t.x - p.x) * speed / 100
      p.y += (t.y - p.y) * speed / 100
      if (ring.current) ring.current.style.transform = `translate(${p.x}px, ${p.y}px)`
      frame.current = Math.hypot(t.x - p.x, t.y - p.y) > 0.2 ? requestAnimationFrame(step) : 0
    }
    step()
  }

  function preview(kind: number) {
    const el = area.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const node = el.querySelector(`[data-zone="${kind}"]`)?.getBoundingClientRect()
    if (node) move(node.left - r.left + node.width / 2, node.top - r.top + node.height / 2, kind)
    else move(r.width * 0.24, r.height * 0.24, kind)
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-screen-2xl flex-col gap-6 bg-background px-4 pb-8 text-foreground sm:px-8 lg:gap-9 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading font-strong tracking-tight">
          <MousePointer2 className="size-6 text-primary" aria-hidden />字场 / TYPE STAGE
        </div>
        <span className="font-mono text-sm text-muted-foreground">INTERACTION / 06</span>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl font-strong tracking-tight sm:text-4xl">读到哪里，指到哪里</h1>
          <p className="mt-2 leading-relaxed text-muted-foreground">在空白、文字与翻页按钮间移动。也可使用下方三个按键预览光标。</p>
        </div>
        <label className="grid w-full gap-2 text-sm sm:w-60">
          <span className="flex justify-between gap-4">跟随速度<span className="font-mono text-primary">{speed}%</span></span>
          <input type="range" className="w-full cursor-pointer accent-primary" min={8} max={60} step={2}
            value={speed} onChange={e => setSpeed(e.currentTarget.valueAsNumber)} />
        </label>
      </div>
      <section ref={area} className="relative flex min-h-96 flex-1 cursor-none flex-col items-center justify-center gap-6 overflow-hidden rounded-xl bg-muted p-6"
        onPointerMove={e => {
          const r = e.currentTarget.getBoundingClientRect()
          const kind = Number((e.target as Element).closest('[data-zone]')?.getAttribute('data-zone') ?? 0)
          move(e.clientX - r.left, e.clientY - r.top, kind)
        }}
        onPointerLeave={() => { setVisible(false); setDown(false) }}
        onPointerDown={() => setDown(true)} onPointerUp={() => setDown(false)} onPointerCancel={() => setDown(false)}>
        <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">试字 / 0{sample + 1}</span>
        <div data-zone="1" className="text-center">
          <h2 className="font-heading text-6xl font-strong tracking-widest sm:text-8xl">{samples[sample][0]}</h2>
          <p className="mt-6 text-xl">{samples[sample][1]}</p>
        </div>
        <button data-zone="2" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50 cursor-none" onFocus={() => preview(2)}
          onClick={() => { setSample((sample + 1) % samples.length); preview(2) }}>下一张<ArrowRight size={18} /></button>
        <span aria-hidden ref={ring} hidden={!visible} className="pointer-events-none absolute top-0 left-0">
          <span className={`block -translate-1/2 rounded-full border border-primary transition-all motion-reduce:transition-none ${zone === 1 ? 'h-6 w-1 bg-primary' : zone === 2 ? 'size-14 bg-primary/25 ring-2 ring-background' : 'size-9'} ${down ? 'scale-75' : ''}`} />
        </span>
        <span aria-hidden ref={dot} hidden={!visible} className="pointer-events-none absolute top-0 left-0">
          <span className="block size-2 -translate-1/2 rounded-full bg-primary ring-1 ring-background" />
        </span>
      </section>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5 text-sm"><span>光标仅在试字区生效</span>
        <div className="flex flex-wrap gap-2">{zones.map((name, i) => <button key={name} aria-pressed={visible && i === zone}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50 aria-pressed:border-primary" onClick={() => preview(i)}>{name}</button>)}</div>
      </footer>
    </main>
  )
}
