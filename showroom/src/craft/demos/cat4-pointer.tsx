import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent as RKeyboardEvent, type PointerEvent as RPointerEvent, type ReactNode, type RefObject } from 'react'
import type { DemoMap, DemoProps } from '../types'
import { readVar, springStep } from '../kit'
import './cat4-pointer.css'

// 鼠标交互 · Pointer Interaction：10 个真实可交互微型 Demo

/* ───────────────────────── 本文件内部小工具 ───────────────────────── */

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** 舞台底部的一行玩法提示 */
function Tip({ children }: { children: ReactNode }) {
  return (
    <p className="pointer-events-none absolute inset-x-0 bottom-1.5 z-30 select-none truncate px-2 text-center text-[11px] leading-none text-muted-foreground">
      {children}
    </p>
  )
}

/** 左上角分段开关（用于参数对比；右上角留给卡片外壳的提示与重播） */
function Seg<T extends string | number>({ label, value, options, onChange }: {
  label: string
  value: T
  options: readonly { v: T; t: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label} onPointerDown={e => e.stopPropagation()}
      className="absolute left-2 top-2 z-30 flex items-center gap-0.5 rounded-md border border-border bg-card p-0.5 text-[11px] leading-none shadow-sm">
      <span className="px-1 text-muted-foreground">{label}</span>
      {options.map(o => (
        <button key={String(o.v)} type="button" aria-pressed={value === o.v} onClick={() => onChange(o.v)}
          className={`cursor-pointer rounded-sm px-1.5 py-1 ${value === o.v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}>
          {o.t}
        </button>
      ))}
    </div>
  )
}

/** Canvas 按 devicePixelRatio 自适应尺寸；返回逻辑尺寸引用 */
function useCanvasDpr(ref: RefObject<HTMLCanvasElement | null>) {
  const size = useRef({ w: 0, h: 0, dpr: 1 })
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const ro = new ResizeObserver(() => {
      const r = c.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      c.width = Math.max(1, Math.round(r.width * dpr))
      c.height = Math.max(1, Math.round(r.height * dpr))
      size.current = { w: r.width, h: r.height, dpr }
    })
    ro.observe(c)
    return () => ro.disconnect()
  }, [ref])
  return size
}

/** 让 rAF 回调里总能读到最新的 props/state */
function useLatest<T>(v: T) {
  const r = useRef(v)
  useEffect(() => { r.current = v }, [v])
  return r
}

/* ───────────────────────── 1. 磁性按钮 ───────────────────────── */

function MagneticButton({ reduced }: DemoProps) {
  const btn = useRef<HTMLButtonElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  const s = useRef({ x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 })
  const raf = useRef(0)
  const [radius, setRadius] = useState(90)
  const [inside, setInside] = useState(false)
  const [hits, setHits] = useState(0)

  useEffect(() => () => { cancelAnimationFrame(raf.current); raf.current = 0 }, [])

  const paint = () => {
    const v = s.current
    if (btn.current) btn.current.style.transform = `translate(${v.x.toFixed(2)}px, ${v.y.toFixed(2)}px)`
    if (label.current) label.current.style.transform = `translate(${(v.x * 0.35).toFixed(2)}px, ${(v.y * 0.35).toFixed(2)}px)`
  }

  // 弹簧驱动：仅在未收敛时运行 rAF
  const kick = () => {
    const v = s.current
    if (reduced) { v.x = v.tx; v.y = v.ty; v.vx = v.vy = 0; paint(); return }
    if (raf.current) return
    let last = performance.now()
    const loop = (t: number) => {
      const dt = Math.min(32, t - last); last = t
      const [nx, nvx] = springStep(v.x, v.vx, v.tx, dt, 260, 18)
      const [ny, nvy] = springStep(v.y, v.vy, v.ty, dt, 260, 18)
      v.x = nx; v.vx = nvx; v.y = ny; v.vy = nvy
      if (Math.abs(v.x - v.tx) < 0.05 && Math.abs(v.y - v.ty) < 0.05 && Math.abs(v.vx) < 0.5 && Math.abs(v.vy) < 0.5) {
        v.x = v.tx; v.y = v.ty; v.vx = v.vy = 0; paint(); raf.current = 0; return
      }
      paint()
      raf.current = requestAnimationFrame(loop)
    }
    raf.current = requestAnimationFrame(loop)
  }

  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const dx = e.clientX - (r.left + r.width / 2)
    const dy = e.clientY - (r.top + r.height / 2 - 6)
    const isIn = Math.hypot(dx, dy) < radius
    const k = reduced ? 0.18 : 0.42
    s.current.tx = isIn ? dx * k : 0
    s.current.ty = isIn ? dy * k : 0
    setInside(isIn)
    kick()
  }
  const onLeave = () => { s.current.tx = 0; s.current.ty = 0; setInside(false); kick() }

  return (
    <div className="absolute inset-0 select-none" onPointerMove={onMove} onPointerLeave={onLeave}>
      <Seg label="半径" value={radius} onChange={setRadius}
        options={[{ v: 60, t: '60' }, { v: 75, t: '75' }, { v: 90, t: '90' }] as const} />
      <div className="absolute left-1/2 top-[calc(50%-6px)] -translate-x-1/2 -translate-y-1/2">
        <div aria-hidden className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed transition-colors duration-200 ${inside ? 'border-primary' : 'border-border'}`}
          style={{ width: radius * 2, height: radius * 2, background: inside ? 'color-mix(in oklch, var(--primary) 6%, transparent)' : 'transparent' }} />
        <button ref={btn} type="button" onClick={() => setHits(h => h + 1)}
          className="relative cursor-pointer rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-md">
          <span ref={label} className="inline-block">{hits ? `已点 ${hits} 次` : '开始使用 →'}</span>
        </button>
      </div>
      <Tip>把指针靠近按钮感受吸附 · 左上角切换吸附半径</Tip>
    </div>
  )
}

/* ───────────────────────── 2. 3D 倾斜 ───────────────────────── */

function Tilt3D({ reduced }: DemoProps) {
  const card = useRef<HTMLDivElement>(null)
  const [glare, setGlare] = useState(true)
  const max = reduced ? 4 : 14

  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const el = card.current
    if (!el) return
    const r = e.currentTarget.getBoundingClientRect()
    // 倾斜量按舞台坐标计算（避免卡片自身旋转后命中区域抖动）
    const px = clamp((e.clientX - r.left) / r.width, 0, 1)
    const py = clamp((e.clientY - r.top) / r.height, 0, 1)
    // 高光位置按卡片未变换盒计算
    const gx = clamp((e.clientX - r.left - el.offsetLeft) / el.offsetWidth, -0.2, 1.2)
    const gy = clamp((e.clientY - r.top - el.offsetTop) / el.offsetHeight, -0.2, 1.2)
    el.style.setProperty('--c4-rx', `${((0.5 - py) * 2 * max).toFixed(2)}deg`)
    el.style.setProperty('--c4-ry', `${((px - 0.5) * 2 * max).toFixed(2)}deg`)
    el.style.setProperty('--c4-gx', `${(gx * 100).toFixed(1)}%`)
    el.style.setProperty('--c4-gy', `${(gy * 100).toFixed(1)}%`)
    el.dataset.active = '1'
  }
  const onLeave = () => {
    const el = card.current
    if (!el) return
    el.style.setProperty('--c4-rx', '0deg')
    el.style.setProperty('--c4-ry', '0deg')
    el.dataset.active = '0'
  }

  return (
    <div className={`absolute inset-0 flex touch-none select-none items-center justify-center pb-3 [perspective:700px] ${reduced ? 'c4-reduced' : ''}`}
      onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={onLeave} onPointerCancel={onLeave}>
      <Seg label="高光" value={glare ? 'on' : 'off'} onChange={v => setGlare(v === 'on')}
        options={[{ v: 'on', t: '开' }, { v: 'off', t: '关' }] as const} />
      <div ref={card} data-active="0" className="c4-tilt-card relative h-[118px] w-[192px] rounded-lg shadow-lg"
        style={{ background: 'linear-gradient(135deg, var(--primary), color-mix(in oklch, var(--primary) 55%, var(--chart-3)))' }}>
        <div className="c4-tilt-layer absolute left-4 top-4 h-6 w-8 rounded-sm"
          style={{ background: 'linear-gradient(135deg, color-mix(in oklch, var(--warning) 85%, white), var(--warning))' }} />
        <div className="c4-tilt-layer-deep absolute right-4 top-3.5 text-primary-foreground" style={{ fontFamily: 'var(--typo-heading)' }}>
          <span className="text-base font-semibold">Craft</span>
        </div>
        <div className="c4-tilt-layer absolute bottom-3.5 left-4 text-[11px] tracking-[0.2em] text-primary-foreground" style={{ fontFamily: 'var(--typo-mono)' }}>
          3D · TILT · LAB
        </div>
        <div className="c4-tilt-glare pointer-events-none absolute inset-0 rounded-lg" data-on={glare ? '1' : '0'} />
      </div>
      <Tip>在舞台内移动指针让卡片倾斜 · 左上角对比高光</Tip>
    </div>
  )
}

/* ───────────────────────── 3. 悬停显现 ───────────────────────── */

const REVEAL_ITEMS = [
  { name: 'Aurora', tag: '品牌', c: 'var(--chart-1)' },
  { name: 'Monolith', tag: '建筑', c: 'var(--chart-2)' },
  { name: 'Tidal', tag: '动效', c: 'var(--chart-3)' },
  { name: 'Lumen', tag: '界面', c: 'var(--chart-5)' },
] as const

function HoverReveal({ reduced }: DemoProps) {
  const root = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<number | null>(null)

  // 把预览浮层放到指针右侧，并限制在舞台内
  const place = (x: number, y: number) => {
    const r = root.current, p = panel.current
    if (!r || !p) return
    const nx = clamp(x + 14, 6, r.clientWidth - p.offsetWidth - 6)
    const ny = clamp(y - p.offsetHeight / 2, 6, r.clientHeight - p.offsetHeight - 6)
    p.style.transform = `translate(${nx}px, ${ny}px)`
  }
  const placeFromEvent = (e: RPointerEvent) => {
    const r = root.current?.getBoundingClientRect()
    if (r) place(e.clientX - r.left, e.clientY - r.top)
  }

  const cur = active === null ? null : REVEAL_ITEMS[active]

  return (
    <div ref={root} className={`absolute inset-0 select-none ${reduced ? 'c4-reduced' : ''}`}>
      <ul className="px-4 pt-7" onPointerMove={placeFromEvent} onPointerLeave={() => setActive(null)}>
        {REVEAL_ITEMS.map((it, i) => (
          <li key={it.name}>
            <button type="button"
              onPointerEnter={e => { placeFromEvent(e); setActive(i) }}
              onFocus={e => { const b = e.currentTarget; place(b.offsetLeft + b.offsetWidth * 0.5, b.offsetTop + b.offsetHeight / 2); setActive(i) }}
              onBlur={() => setActive(null)}
              className="flex w-full cursor-pointer items-baseline gap-3 border-b border-border py-1.5 text-left">
              <span className="text-[11px] text-muted-foreground" style={{ fontFamily: 'var(--typo-mono)' }}>0{i + 1}</span>
              <span className={`text-base transition-[translate,color] duration-200 ${active === i ? 'translate-x-1.5 text-primary' : 'text-foreground'}`}
                style={{ fontFamily: 'var(--typo-heading)' }}>{it.name}</span>
              <span className="ml-auto text-[11px] text-muted-foreground">{it.tag}</span>
            </button>
          </li>
        ))}
      </ul>
      <div ref={panel} aria-hidden data-open={cur ? '1' : '0'}
        className="c4-reveal-panel pointer-events-none absolute left-0 top-0 z-20 h-[84px] w-[124px] overflow-hidden rounded-md shadow-lg"
        style={{ opacity: cur ? 1 : 0 }}>
        {cur && (
          <div key={active} className="c4-reveal-inner relative h-full w-full"
            style={{ background: `radial-gradient(circle at 28% 30%, color-mix(in oklch, ${cur.c} 70%, white), ${cur.c} 48%, color-mix(in oklch, ${cur.c} 65%, black))` }}>
            <svg viewBox="0 0 124 84" className="absolute inset-0 h-full w-full" aria-hidden>
              <circle cx="92" cy="26" r="16" style={{ fill: 'color-mix(in oklch, white 30%, transparent)' }} />
              <path d="M0 70 L34 42 L58 60 L84 36 L124 66 L124 84 L0 84 Z" style={{ fill: 'color-mix(in oklch, black 22%, transparent)' }} />
            </svg>
            <span className="absolute bottom-1.5 left-1.5 rounded-sm bg-card px-1.5 py-0.5 text-[11px] text-foreground">{cur.name} · {cur.tag}</span>
          </div>
        )}
      </div>
      <Tip>悬停列表项显现预览 · Tab 聚焦亦可</Tip>
    </div>
  )
}

/* ───────────────────────── 4. 悬停浮起 ───────────────────────── */

const LIFT_CARDS = [
  { t: '用量', v: '12.4k', c: 'var(--chart-1)', d: 'M0 18 L10 14 L20 16 L30 8 L40 10 L50 3' },
  { t: '收入', v: '86k', c: 'var(--chart-2)', d: 'M0 16 L10 17 L20 10 L30 12 L40 6 L50 8' },
  { t: '成员', v: '24', c: 'var(--chart-4)', d: 'M0 12 L10 10 L20 13 L30 9 L40 11 L50 5' },
] as const
type LiftMode = 'both' | 'move' | 'shadow'

function HoverLift({ reduced }: DemoProps) {
  const [mode, setMode] = useState<LiftMode>('both')
  // 减少动效：保留浮起终态，但去掉过渡改为瞬时切换
  const move = mode !== 'shadow'
  const shadow = mode !== 'move'
  const cls = [
    'flex h-[104px] min-w-0 flex-1 cursor-pointer flex-col rounded-lg border border-border bg-card p-2.5 text-left shadow-sm',
    reduced ? 'transition-none' : 'transition duration-200 ease-out',
    move ? 'hover:-translate-y-1.5 focus-visible:-translate-y-1.5 active:translate-y-0' : '',
    shadow ? 'hover:shadow-lg focus-visible:shadow-lg active:shadow-sm' : '',
  ].join(' ')
  return (
    <div className="absolute inset-0 select-none">
      <Seg label="对比" value={mode} onChange={setMode}
        options={[{ v: 'both', t: '全部' }, { v: 'move', t: '仅位移' }, { v: 'shadow', t: '仅阴影' }] as const} />
      <div className="absolute inset-x-0 bottom-6 top-10 flex items-center gap-2.5 px-3">
        {LIFT_CARDS.map(c => (
          <button key={c.t} type="button" className={cls} aria-label={`${c.t} ${c.v}`}>
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className="size-1.5 rounded-full" style={{ background: c.c }} />{c.t}
            </span>
            <span className="mt-1 truncate text-lg leading-tight text-card-foreground" style={{ fontFamily: 'var(--typo-heading)' }}>{c.v}</span>
            <svg viewBox="0 0 50 20" className="mt-auto h-5 w-full" preserveAspectRatio="none" aria-hidden>
              <path d={c.d} fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" style={{ stroke: c.c }} />
            </svg>
          </button>
        ))}
      </div>
      <Tip>悬停或按下卡片 · 左上角对比位移与阴影</Tip>
    </div>
  )
}

/* ───────────────────────── 5. 光标轨迹（canvas） ───────────────────────── */

function CursorTrail({ reduced }: DemoProps) {
  const cvs = useRef<HTMLCanvasElement>(null)
  const size = useCanvasDpr(cvs)
  const pts = useRef<{ x: number; y: number; t: number }[]>([])
  const colors = useRef({ line: 'currentColor', head: 'currentColor' })
  const raf = useRef(0)
  const [len, setLen] = useState<'short' | 'long'>('long')
  const life = useLatest(len === 'long' ? 650 : 260)

  useEffect(() => () => { cancelAnimationFrame(raf.current); raf.current = 0 }, [])

  const readColors = () => {
    colors.current = { line: readVar(cvs.current, '--primary'), head: readVar(cvs.current, '--chart-2') }
  }

  // 绘制一帧；返回是否仍有存活点
  const draw = (now: number) => {
    const c = cvs.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return false
    const { w, h, dpr } = size.current
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const L = life.current
    const arr = pts.current.filter(p => now - p.t < L)
    pts.current = arr
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = colors.current.line
    for (let i = 1; i < arr.length; i++) {
      const k = 1 - (now - arr[i].t) / L
      ctx.globalAlpha = k
      ctx.lineWidth = 1 + 7 * k
      ctx.beginPath()
      ctx.moveTo(arr[i - 1].x, arr[i - 1].y)
      ctx.lineTo(arr[i].x, arr[i].y)
      ctx.stroke()
    }
    const head = arr[arr.length - 1]
    if (head) {
      ctx.globalAlpha = 1 - (now - head.t) / L
      ctx.fillStyle = colors.current.head
      ctx.beginPath()
      ctx.arc(head.x, head.y, 4.5, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    return arr.length > 0
  }

  const kick = () => {
    if (raf.current) return
    const loop = (t: number) => {
      if (draw(Math.max(t, performance.now()))) raf.current = requestAnimationFrame(loop)
      else raf.current = 0
    }
    raf.current = requestAnimationFrame(loop)
  }

  // 减少动效：只画一个静止的指针点，不留拖尾
  const drawDot = (x: number, y: number) => {
    const c = cvs.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    const { w, h, dpr } = size.current
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = colors.current.line
    ctx.beginPath()
    ctx.arc(x, y, 5, 0, Math.PI * 2)
    ctx.fill()
  }

  const onMove = (e: RPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    if (reduced) { drawDot(e.clientX - r.left, e.clientY - r.top); return }
    const list = e.nativeEvent.getCoalescedEvents?.() ?? []
    const evs = list.length ? list : [e.nativeEvent]
    const now = performance.now()
    for (const ev of evs) pts.current.push({ x: ev.clientX - r.left, y: ev.clientY - r.top, t: now })
    if (pts.current.length > 160) pts.current.splice(0, pts.current.length - 160)
    kick()
  }
  const onLeave = () => {
    if (!reduced) return
    const c = cvs.current
    c?.getContext('2d')?.clearRect(0, 0, c.width, c.height)
  }

  return (
    <div className="absolute inset-0 select-none bg-surface-sunken">
      <Seg label="长度" value={len} onChange={setLen} options={[{ v: 'short', t: '短' }, { v: 'long', t: '长' }] as const} />
      <canvas ref={cvs} role="img" aria-label="光标轨迹画布" className="absolute inset-0 h-full w-full touch-none"
        onPointerEnter={readColors} onPointerDown={readColors} onPointerMove={onMove} onPointerLeave={onLeave} />
      <Tip>在舞台内移动指针（或按住拖动）画出轨迹</Tip>
    </div>
  )
}

/* ───────────────────────── 6. 自定义光标 ───────────────────────── */

type CursorMode = 'default' | 'button' | 'text'

function CustomCursor({ reduced }: DemoProps) {
  const dot = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const target = useRef({ x: 0, y: 0 })
  const pos = useRef({ x: 0, y: 0 })
  const raf = useRef(0)
  const [custom, setCustom] = useState(true)
  const [mode, setMode] = useState<CursorMode>('default')
  const [shown, setShown] = useState(false)
  const [down, setDown] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => () => { cancelAnimationFrame(raf.current); raf.current = 0 }, [])

  const paintRing = () => {
    if (ring.current) ring.current.style.transform = `translate(${pos.current.x}px, ${pos.current.y}px) translate(-50%, -50%)`
  }
  // 环形光标以插值滞后跟随；收敛即停止 rAF
  const kick = () => {
    if (reduced) { pos.current = { ...target.current }; paintRing(); return }
    if (raf.current) return
    let last = performance.now()
    const loop = (t: number) => {
      const dt = Math.min(48, t - last); last = t
      const k = 1 - Math.pow(1 - 0.2, dt / 16.67)
      const p = pos.current, g = target.current
      p.x += (g.x - p.x) * k
      p.y += (g.y - p.y) * k
      paintRing()
      if (Math.abs(g.x - p.x) < 0.2 && Math.abs(g.y - p.y) < 0.2) { raf.current = 0; return }
      raf.current = requestAnimationFrame(loop)
    }
    raf.current = requestAnimationFrame(loop)
  }

  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (!custom) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - r.left, y = e.clientY - r.top
    target.current = { x, y }
    if (dot.current) dot.current.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`
    if (!shown) { pos.current = { x, y }; paintRing(); setShown(true) }
    const hit = (e.target as Element).closest('[data-c4-cursor], button')
    setMode(!hit ? 'default' : hit.getAttribute('data-c4-cursor') === 'text' ? 'text' : 'button')
    kick()
  }
  const onLeave = () => { setShown(false); setDown(false); setMode('default') }

  return (
    <div className={`absolute inset-0 select-none ${custom ? 'c4-nocursor' : ''} ${reduced ? 'c4-reduced' : ''}`}
      onPointerMove={onMove} onPointerLeave={onLeave}
      onPointerDown={e => { onMove(e); setDown(true) }} onPointerUp={() => setDown(false)}>
      <Seg label="光标" value={custom ? 'custom' : 'system'} onChange={v => { setCustom(v === 'custom'); setShown(false) }}
        options={[{ v: 'custom', t: '自定义' }, { v: 'system', t: '系统' }] as const} />
      <div className="flex h-full flex-col items-center justify-center gap-3 px-6 pb-5 pt-8">
        <p data-c4-cursor="text" className="max-w-[240px] text-center text-sm leading-snug text-foreground">
          悬停这段文字，光标会收成一根竖线。
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={() => setSaved(v => !v)}
            className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground shadow-sm">
            {saved ? '已收藏 ★' : '收藏'}
          </button>
          <button type="button" className="rounded-md border border-border bg-card px-3 py-1.5 text-sm text-card-foreground">
            查看详情
          </button>
        </div>
      </div>
      {custom && (
        <>
          <div ref={ring} aria-hidden data-mode={mode} data-down={down ? '1' : '0'}
            className="c4-cursor-ring pointer-events-none absolute left-0 top-0 z-40" style={{ opacity: shown ? 1 : 0 }} />
          <div ref={dot} aria-hidden data-mode={mode}
            className="c4-cursor-dot pointer-events-none absolute left-0 top-0 z-40 size-1.5 rounded-full bg-primary" style={{ opacity: shown ? 1 : 0 }} />
        </>
      )}
      <Tip>悬停文字与按钮观察光标变形 · 左上角对比系统光标</Tip>
    </div>
  )
}

/* ───────────────────────── 7. 图像放大镜 ───────────────────────── */

/** CSS/SVG 生成的“图像”：远看是风景，近看有微小细节 */
function LoupeScene() {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const stars = Array.from({ length: 34 }, (_, i) => ({ x: (i * 97) % 340, y: 8 + ((i * 53) % 70), r: 0.4 + (i % 3) * 0.3 }))
  return (
    <svg viewBox="0 0 340 208" preserveAspectRatio="xMidYMid slice" className="block h-full w-full" aria-hidden>
      <defs>
        <linearGradient id={`${uid}sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'color-mix(in oklch, var(--chart-1) 55%, var(--background))' }} />
          <stop offset="1" style={{ stopColor: 'color-mix(in oklch, var(--chart-4) 35%, var(--background))' }} />
        </linearGradient>
        <radialGradient id={`${uid}sun`}>
          <stop offset="0" style={{ stopColor: 'color-mix(in oklch, var(--warning) 70%, white)' }} />
          <stop offset="1" style={{ stopColor: 'var(--warning)' }} />
        </radialGradient>
      </defs>
      <rect width="340" height="208" fill={`url(#${uid}sky)`} />
      {stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} style={{ fill: 'var(--background)' }} />)}
      <circle cx="252" cy="64" r="24" fill={`url(#${uid}sun)`} />
      <text x="252" y="65.5" textAnchor="middle" fontSize="3.2" style={{ fill: 'var(--foreground)', fontFamily: 'var(--typo-mono)' }}>☼ 0.5px detail</text>
      <path d="M0 150 L50 96 L82 124 L128 70 L176 132 L214 104 L262 140 L300 98 L340 132 L340 208 L0 208 Z"
        style={{ fill: 'color-mix(in oklch, var(--chart-3) 70%, var(--foreground) 12%)' }} />
      <path d="M128 70 L118 82 L126 80 L132 86 L138 80 Z" style={{ fill: 'var(--background)' }} />
      <path d="M0 172 L70 140 L140 168 L210 146 L280 170 L340 152 L340 208 L0 208 Z"
        style={{ fill: 'color-mix(in oklch, var(--chart-8) 75%, var(--foreground) 20%)' }} />
      {[0, 1, 2, 3, 4, 5].map(i => (
        <line key={i} x1="0" x2="340" y1={180 + i * 5} y2={180 + i * 5} strokeWidth="0.3" style={{ stroke: 'color-mix(in oklch, var(--background) 45%, transparent)' }} />
      ))}
      {[60, 72, 84].map((x, i) => (
        <path key={x} d={`M${x} ${40 + i * 4} q2 -2 4 0 q2 -2 4 0`} fill="none" strokeWidth="0.5" style={{ stroke: 'var(--foreground)' }} />
      ))}
      <g style={{ fill: 'var(--foreground)', fontFamily: 'var(--typo-mono)' }}>
        <text x="170" y="190" textAnchor="middle" fontSize="3.4">CRAFT LAB · 放大才能读到的微缩文字</text>
        <text x="40" y="200" fontSize="2.4">N 31°14′ E 121°28′</text>
        <text x="300" y="200" textAnchor="end" fontSize="2.4">ISO 100 · f/8</text>
      </g>
    </svg>
  )
}

function ImageLoupe({ reduced }: DemoProps) {
  const root = useRef<HTMLDivElement>(null)
  const lens = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const pos = useRef({ x: 0, y: 0 })
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [zoom, setZoom] = useState(3)
  const [on, setOn] = useState(false)
  const R = 48
  // 镜框 border-2 占 2px，内部绝对定位以 padding 盒为参照，中心为 R - 2
  const IR = R - 2

  useEffect(() => {
    const el = root.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize(s => (s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight })))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // 视窗跟随指针，内部同一图形放大并反向平移，使指针点位于视窗中心
  const paint = () => {
    const { x, y } = pos.current
    if (lens.current) lens.current.style.transform = `translate(${x - R}px, ${y - R}px)`
    if (inner.current) inner.current.style.transform = `translate(${IR - x * zoom}px, ${IR - y * zoom}px) scale(${zoom})`
  }
  useEffect(paint)

  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    pos.current = { x: clamp(e.clientX - r.left, 0, r.width), y: clamp(e.clientY - r.top, 0, r.height) }
    paint()
    setOn(true)
  }
  const onKey = (e: RKeyboardEvent<HTMLDivElement>) => {
    const step = 12
    const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    const v = d[e.key]
    if (!v) return
    e.preventDefault()
    pos.current = { x: clamp(pos.current.x + v[0], 0, size.w), y: clamp(pos.current.y + v[1], 0, size.h) }
    paint()
    setOn(true)
  }

  return (
    <div ref={root} tabIndex={0} aria-label="图像放大镜：聚焦后用方向键移动镜头"
      className={`absolute inset-0 cursor-crosshair touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${reduced ? 'c4-reduced' : ''}`}
      onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setOn(false)} onKeyDown={onKey}
      onFocus={e => { if (e.target === e.currentTarget && !on) { pos.current = { x: size.w / 2, y: size.h / 2 }; paint(); setOn(true) } }}
      onBlur={e => { if (e.target === e.currentTarget) setOn(false) }}>
      <LoupeScene />
      <Seg label="倍率" value={zoom} onChange={setZoom} options={[{ v: 2, t: '2×' }, { v: 3, t: '3×' }, { v: 4, t: '4×' }] as const} />
      <div ref={lens} aria-hidden
        className="pointer-events-none absolute left-0 top-0 z-20 size-24 overflow-hidden rounded-full border-2 border-background shadow-lg ring-1 ring-border"
        style={{ opacity: on ? 1 : 0, transition: reduced ? 'none' : 'opacity .15s' }}>
        <div ref={inner} className="absolute left-0 top-0 origin-top-left" style={{ width: size.w, height: size.h }}>
          {size.w > 0 && <LoupeScene />}
        </div>
      </div>
      <Tip>悬停移动放大镜看微缩文字 · 聚焦后方向键微调</Tip>
    </div>
  )
}

/* ───────────────────────── 8. 涟漪 ───────────────────────── */

type Rip = { id: number; x: number; y: number; r: number }
type RippleVariant = 'primary' | 'outline' | 'row'

const RIPPLE_STYLE: Record<RippleVariant, { cls: string; ink: string }> = {
  primary: { cls: 'rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground shadow-sm', ink: 'color-mix(in oklch, var(--primary-foreground) 40%, transparent)' },
  outline: { cls: 'rounded-md border border-border bg-card px-4 py-2 text-sm text-card-foreground', ink: 'color-mix(in oklch, var(--primary) 28%, transparent)' },
  row: { cls: 'w-full max-w-[260px] rounded-lg border border-border bg-card px-3 py-2.5 text-left text-sm text-card-foreground', ink: 'color-mix(in oklch, var(--foreground) 14%, transparent)' },
}

/** 涟漪 Demo 专用的可点击目标：按下点为圆心、半径覆盖最远角 */
function RippleTarget({ variant, center, reduced, onPress, children }: {
  variant: RippleVariant; center: boolean; reduced: boolean; onPress: () => void; children: ReactNode
}) {
  const [rips, setRips] = useState<Rip[]>([])
  const seq = useRef(0)
  const spawn = (el: HTMLElement, cx: number | null, cy: number | null) => {
    const r = el.getBoundingClientRect()
    const x = center || cx === null ? r.width / 2 : cx - r.left
    const y = center || cy === null ? r.height / 2 : cy - r.top
    const rad = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y))
    const id = ++seq.current
    setRips(a => [...a.slice(-5), { id, x, y, r: rad }])
  }
  const st = RIPPLE_STYLE[variant]
  return (
    <button type="button" className={`relative cursor-pointer overflow-hidden ${st.cls}`}
      onPointerDown={e => spawn(e.currentTarget, e.clientX, e.clientY)}
      onClick={e => { if (e.detail === 0) spawn(e.currentTarget, null, null); onPress() }}>
      {children}
      {rips.map(p => (
        <span key={p.id} aria-hidden className={reduced ? 'c4-ripple c4-ripple-static' : 'c4-ripple'}
          style={{ left: p.x - p.r, top: p.y - p.r, width: p.r * 2, height: p.r * 2, background: st.ink } satisfies CSSProperties}
          onAnimationEnd={() => setRips(a => a.filter(q => q.id !== p.id))} />
      ))}
    </button>
  )
}

function Ripple({ reduced }: DemoProps) {
  const [origin, setOrigin] = useState<'point' | 'center'>('point')
  const [count, setCount] = useState(0)
  const press = () => setCount(c => c + 1)
  const center = origin === 'center'
  return (
    <div className="absolute inset-0 flex select-none flex-col items-center justify-center gap-3 px-4 pb-6 pt-9">
      <Seg label="起点" value={origin} onChange={setOrigin} options={[{ v: 'point', t: '按下处' }, { v: 'center', t: '中心' }] as const} />
      <div className="flex gap-2">
        <RippleTarget variant="primary" center={center} reduced={reduced} onPress={press}>确认</RippleTarget>
        <RippleTarget variant="outline" center={center} reduced={reduced} onPress={press}>取消</RippleTarget>
      </div>
      <RippleTarget variant="row" center={center} reduced={reduced} onPress={press}>
        <span className="block">列表项 · 整行可点击</span>
        <span className="block text-[11px] text-muted-foreground">已点击 {count} 次</span>
      </RippleTarget>
      <Tip>点击按钮看涟漪扩散 · 左上角切换起点</Tip>
    </div>
  )
}

/* ───────────────────────── 9. 粒子拖尾（canvas） ───────────────────────── */

type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; c: number }
const PARTICLE_VARS = ['--chart-1', '--chart-2', '--chart-3', '--chart-4', '--chart-5'] as const

function ParticleTrail({ reduced }: DemoProps) {
  const cvs = useRef<HTMLCanvasElement>(null)
  const size = useCanvasDpr(cvs)
  const parts = useRef<Particle[]>([])
  const palette = useRef<string[]>([])
  const last = useRef<{ x: number; y: number; t: number } | null>(null)
  const raf = useRef(0)
  const [mode, setMode] = useState<'spark' | 'bubble'>('spark')
  const modeRef = useLatest(mode)

  useEffect(() => () => { cancelAnimationFrame(raf.current); raf.current = 0 }, [])

  const readColors = () => { palette.current = PARTICLE_VARS.map(n => readVar(cvs.current, n)) }

  const emit = (x: number, y: number, n: number, baseVx: number, baseVy: number, burst: boolean) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const sp = reduced ? 0 : (burst ? 90 + Math.random() * 180 : 20 + Math.random() * 70)
      const max = reduced ? 380 : 600 + Math.random() * 500
      parts.current.push({
        x, y,
        vx: reduced ? 0 : Math.cos(a) * sp + baseVx * 0.18,
        vy: reduced ? 0 : Math.sin(a) * sp + baseVy * 0.18,
        life: max, max,
        r: 1.5 + Math.random() * 2.5,
        c: Math.floor(Math.random() * PARTICLE_VARS.length),
      })
    }
    if (parts.current.length > 280) parts.current.splice(0, parts.current.length - 280)
    kick()
  }

  // 积分 + 绘制一帧；返回是否仍有存活粒子
  const step = (dt: number) => {
    const c = cvs.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return false
    const { w, h, dpr } = size.current
    const s = dt / 1000
    const bubble = modeRef.current === 'bubble'
    const g = bubble ? -70 : 520
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const alive: Particle[] = []
    for (const p of parts.current) {
      p.life -= dt
      if (p.life <= 0) continue
      if (!reduced) {
        p.vy += g * s
        p.vx *= bubble ? 0.96 : 0.985
        p.vy *= bubble ? 0.96 : 0.985
        p.x += p.vx * s
        p.y += p.vy * s
      }
      const k = p.life / p.max
      const col = palette.current[p.c] ?? 'currentColor'
      ctx.globalAlpha = k
      ctx.beginPath()
      if (bubble) {
        ctx.strokeStyle = col
        ctx.lineWidth = 1.2
        ctx.arc(p.x, p.y, p.r * (2.2 - k), 0, Math.PI * 2)
        ctx.stroke()
      } else {
        ctx.fillStyle = col
        ctx.arc(p.x, p.y, Math.max(0.3, p.r * k), 0, Math.PI * 2)
        ctx.fill()
      }
      alive.push(p)
    }
    ctx.globalAlpha = 1
    parts.current = alive
    return alive.length > 0
  }

  const kick = () => {
    if (raf.current) return
    let prev = performance.now()
    const loop = (t: number) => {
      const dt = clamp(t - prev, 0, 48); prev = t
      if (step(dt)) raf.current = requestAnimationFrame(loop)
      else raf.current = 0
    }
    raf.current = requestAnimationFrame(loop)
  }

  const local = (e: RPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const onMove = (e: RPointerEvent<HTMLCanvasElement>) => {
    const { x, y } = local(e)
    const now = performance.now()
    const prev = last.current
    last.current = { x, y, t: now }
    if (!prev) return
    const dt = Math.max(8, now - prev.t)
    const vx = ((x - prev.x) / dt) * 1000, vy = ((y - prev.y) / dt) * 1000
    const speed = Math.hypot(vx, vy)
    if (speed < 5) return
    emit(x, y, reduced ? 1 : clamp(Math.round(speed / 260), 1, 5), vx, vy, false)
  }
  const onDown = (e: RPointerEvent<HTMLCanvasElement>) => {
    readColors()
    const { x, y } = local(e)
    last.current = { x, y, t: performance.now() }
    emit(x, y, reduced ? 6 : 28, 0, 0, true)
  }

  return (
    <div className="absolute inset-0 select-none bg-surface-sunken">
      <Seg label="形态" value={mode} onChange={setMode} options={[{ v: 'spark', t: '火花' }, { v: 'bubble', t: '气泡' }] as const} />
      <canvas ref={cvs} role="img" aria-label="粒子拖尾画布" className="absolute inset-0 h-full w-full touch-none"
        onPointerEnter={readColors} onPointerMove={onMove} onPointerDown={onDown} onPointerLeave={() => { last.current = null }} />
      <Tip>移动指针发射粒子 · 点击爆发 · 左上角切换形态</Tip>
    </div>
  )
}

/* ───────────────────────── 10. 跟随光标的渐变 ───────────────────────── */

const SPOT_TILES = [
  { t: '实时协作', d: '多人同时编辑' },
  { t: '版本历史', d: '任意时刻回滚' },
  { t: '细粒度权限', d: '按角色授权' },
  { t: '自动化', d: '规则驱动流程' },
] as const

function CursorGradient({ reduced }: DemoProps) {
  const root = useRef<HTMLDivElement>(null)
  const tiles = useRef<(HTMLDivElement | null)[]>([])
  const [mode, setMode] = useState<'both' | 'border'>('both')

  // 把指针坐标（相对各卡片）写入 CSS 变量，所有卡片共享同一光源
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    for (const el of tiles.current) {
      if (!el) continue
      const r = el.getBoundingClientRect()
      el.style.setProperty('--c4-spot-x', `${(e.clientX - r.left).toFixed(1)}px`)
      el.style.setProperty('--c4-spot-y', `${(e.clientY - r.top).toFixed(1)}px`)
    }
    root.current?.style.setProperty('--c4-spot-o', '1')
  }
  const onLeave = () => root.current?.style.setProperty('--c4-spot-o', '0')

  return (
    <div ref={root} className={`absolute inset-0 touch-none select-none ${reduced ? 'c4-reduced' : ''}`}
      onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={onLeave} onPointerCancel={onLeave}>
      <Seg label="光照" value={mode} onChange={setMode} options={[{ v: 'both', t: '填充+描边' }, { v: 'border', t: '描边' }] as const} />
      <div className="absolute inset-x-3 bottom-6 top-10 grid grid-cols-2 gap-2">
        {SPOT_TILES.map((t, i) => (
          <div key={t.t} ref={el => { tiles.current[i] = el }} data-mode={mode}
            className="c4-spot relative min-w-0 overflow-hidden rounded-lg border border-border bg-card px-2.5 py-2">
            <div className="relative">
              <div className="truncate text-sm text-card-foreground" style={{ fontFamily: 'var(--typo-heading)' }}>{t.t}</div>
              <div className="truncate text-[11px] text-muted-foreground">{t.d}</div>
            </div>
          </div>
        ))}
      </div>
      <Tip>在卡片之间移动指针，光源跨卡片跟随</Tip>
    </div>
  )
}

/* ───────────────────────── 注册表 ───────────────────────── */

export const DEMOS_CAT4: DemoMap = {
  'magnetic-button': MagneticButton,
  'tilt-3d': Tilt3D,
  'hover-reveal': HoverReveal,
  'hover-lift': HoverLift,
  'cursor-trail': CursorTrail,
  'custom-cursor': CustomCursor,
  'image-loupe': ImageLoupe,
  'ripple': Ripple,
  'particle-trail': ParticleTrail,
  'cursor-gradient': CursorGradient,
}
