import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { springStep, useRaf } from '../kit'
import type { DemoMap, DemoProps } from '../types'
import './cat3-motion.css'

// 动画 · Motion：13 个可交互微型 Demo

/* ───────────────────────── 通用小工具（仅本文件） ───────────────────────── */

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
const easeIn = (t: number) => t * t * t
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)'
const chart = (i: number) => `var(--chart-${(((i % 8) + 8) % 8) + 1})`
const tint = (i: number, pct = 22) => `color-mix(in oklch, ${chart(i)} ${pct}%, var(--card))`

/** 舞台顶部一行玩法提示（右侧留出卡片的交互微标与重播按钮位置） */
function Tip({ children }: { children: ReactNode }) {
  return <p className="-mb-0.5 truncate pr-24 text-[11px] leading-4 text-muted-foreground">{children}</p>
}

/** 舞台内小按钮 */
function Btn({ children, onClick, active = false, label }: { children: ReactNode; onClick: () => void; active?: boolean; label?: string }) {
  return (
    <button type="button" aria-label={label} aria-pressed={active} onClick={onClick}
      className={`h-6 shrink-0 rounded-md border px-2 text-[11px] font-medium transition-colors ${active
        ? 'border-transparent bg-primary text-primary-foreground'
        : 'border-border bg-card text-foreground hover:bg-accent'}`}>
      {children}
    </button>
  )
}

/** 舞台内小滑块（INPUT 元素，外壳快捷键会自动忽略） */
function Slider({ label, value, min, max, step = 1, onChange, show }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; show?: string
}) {
  return (
    <label className="flex min-w-0 flex-1 items-center gap-1.5 text-[11px] text-muted-foreground">
      <span className="shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label}
        onChange={e => onChange(Number(e.target.value))} className="h-1 min-w-0 flex-1 accent-primary" />
      <span className="w-9 shrink-0 text-right tabular-nums text-foreground" style={{ fontFamily: 'var(--typo-mono)' }}>{show ?? value}</span>
    </label>
  )
}

/** cubic-bezier 曲线小图（允许 y 越界以展示过冲） */
function BezierGlyph({ p, color, size = 28 }: { p: readonly [number, number, number, number]; color: string; size?: number }) {
  const s = 24
  const d = `M0,${s} C${p[0] * s},${(1 - p[1]) * s} ${p[2] * s},${(1 - p[3]) * s} ${s},0`
  return (
    <svg viewBox="-2 -8 28 40" width={size} height={size} className="shrink-0 overflow-visible" aria-hidden>
      <rect x="0" y="0" width={s} height={s} fill="none" stroke="var(--border)" strokeWidth="1" />
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

const rootCls = 'absolute inset-0 flex flex-col gap-2 p-3'
const rootStyle: CSSProperties = { fontFamily: 'var(--typo-body)' }

/* ───────────────────────── 1. 交错动画 Stagger ───────────────────────── */

function StaggerDemo({ reduced }: DemoProps) {
  const [step, setStep] = useState(60)
  const [diag, setDiag] = useState(false)
  const [shown, setShown] = useState(false)
  const [run, setRun] = useState(0)

  // 挂载/重播：先渲染隐藏态，两帧后切到显示态以触发过渡
  useEffect(() => {
    let id2 = 0
    const id1 = requestAnimationFrame(() => { id2 = requestAnimationFrame(() => setShown(true)) })
    return () => { cancelAnimationFrame(id1); cancelAnimationFrame(id2) }
  }, [run])

  const replay = () => { setShown(false); setRun(r => r + 1) }

  return (
    <div className={rootCls} style={rootStyle}>
      <Tip>滑块调间隔，点重播看入场</Tip>
      <div className="grid min-h-0 flex-1 grid-cols-4 grid-rows-2 gap-1.5">
        {Array.from({ length: 8 }, (_, i) => {
          const col = i % 4, row = Math.floor(i / 4)
          const order = diag ? col + row : i
          return (
            <div key={i} className="flex flex-col justify-end gap-1 rounded-md border border-border p-1.5"
              style={{
                background: tint(i),
                opacity: shown ? 1 : 0,
                transform: shown || reduced ? 'none' : 'translateY(14px) scale(0.92)',
                // 延迟写进 transition 简写，避免与 transitionDelay 长写混用导致重渲染时被重置
                transition: shown
                  ? `opacity ${reduced ? 160 : 380}ms ${EASE_OUT} ${order * step}ms, transform 420ms ${EASE_OUT} ${order * step}ms`
                  : 'none'
              }}>
              <span className="h-1.5 w-3/4 rounded-sm" style={{ background: chart(i) }} />
              <span className="h-1 w-1/2 rounded-sm bg-muted" />
            </div>
          )
        })}
      </div>
      <div className="flex items-center gap-2">
        <Slider label="间隔" value={step} min={0} max={150} step={10} onChange={setStep} show={`${step}ms`} />
        <Btn active={diag} onClick={() => { setDiag(d => !d); replay() }} label="切换对角线顺序">对角</Btn>
        <Btn onClick={replay}>重播</Btn>
      </div>
    </div>
  )
}

/* ───────────────────────── 2. 弹簧动画 Spring ───────────────────────── */

function SpringDemo({ reduced }: DemoProps) {
  const [k, setK] = useState(380)
  const [c, setC] = useState(14)
  const [running, setRunning] = useState(false)
  const trackRef = useRef<HTMLDivElement>(null)
  const ballRef = useRef<HTMLDivElement>(null)
  const lineRef = useRef<SVGPolylineElement>(null)
  const st = useRef({ x: 0, v: 0, drag: false, offset: 0, lastX: 0, lastT: 0, samples: [] as number[] })

  const maxX = () => (trackRef.current ? trackRef.current.clientWidth / 2 - 22 : 100)
  const drawTrace = () => {
    lineRef.current?.setAttribute('points', st.current.samples.map((y, i) => `${i},${20 - clamp(y, -1.2, 1.2) * 15}`).join(' '))
  }
  const paint = (sample = true) => {
    const s = st.current
    if (ballRef.current) {
      ballRef.current.style.transform = `translateX(${s.x}px)`
      ballRef.current.setAttribute('aria-valuenow', (s.x / Math.max(1, maxX())).toFixed(2))
    }
    if (sample) {
      s.samples.push(s.x / Math.max(1, maxX()))
      if (s.samples.length > 90) s.samples.shift()
      drawTrace()
    }
  }

  // 只在回弹过程中运行 rAF；4ms 子步长保证高刚度时积分稳定
  useRaf(dt => {
    const s = st.current
    let left = dt
    while (left > 0) {
      const h = Math.min(4, left)
      const [nx, nv] = springStep(s.x, s.v, 0, h, k, c)
      s.x = nx; s.v = nv; left -= h
    }
    if (Math.abs(s.x) < 0.3 && Math.abs(s.v) < 3) { s.x = 0; s.v = 0; paint(); setRunning(false); return }
    paint()
  }, running)

  // 减少动效：小球直接归位，只离线积分出一条静态轨迹曲线
  const release = () => {
    const s = st.current
    if (!reduced) { setRunning(true); return }
    let x = s.x, v = s.v
    const m = Math.max(1, maxX())
    s.samples = []
    for (let i = 0; i < 90; i++) {
      for (let j = 0; j < 4; j++) { const r = springStep(x, v, 0, 4, k, c); x = r[0]; v = r[1] }
      s.samples.push(x / m)
    }
    drawTrace()
    s.x = 0; s.v = 0; paint(false)
  }

  const pluck = () => { const s = st.current; s.x = maxX(); s.v = 0; s.samples = []; paint(); release() }
  const zeta = c / (2 * Math.sqrt(k))

  return (
    <div className={rootCls} style={rootStyle}>
      <Tip>拖动小球松手；调 k / c</Tip>
      <div className="flex min-h-0 flex-1 gap-2">
        <div ref={trackRef} className="relative min-w-0 flex-1 rounded-md bg-surface-sunken">
          <span className="absolute inset-y-2 left-1/2 w-px bg-border" aria-hidden />
          <div ref={ballRef} role="slider" aria-label="拖动小球" aria-valuemin={-1} aria-valuemax={1} aria-valuenow={0} tabIndex={0}
            className="absolute top-1/2 h-11 w-11 -translate-y-1/2 cursor-grab rounded-full bg-primary shadow-md active:cursor-grabbing"
            style={{ left: 'calc(50% - 22px)', touchAction: 'none' }}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pluck() } }}
            onPointerDown={e => {
              e.currentTarget.setPointerCapture(e.pointerId)
              const s = st.current
              s.drag = true; s.v = 0; s.offset = e.clientX - s.x; s.lastX = s.x; s.lastT = performance.now()
              s.samples = [] // 每次拖动重新记录一条轨迹
              setRunning(false)
            }}
            onPointerMove={e => {
              const s = st.current
              if (!s.drag) return
              const m = maxX(), now = performance.now()
              const nx = clamp(e.clientX - s.offset, -m, m)
              const dt = Math.max(8, now - s.lastT)
              s.v = clamp(((nx - s.lastX) / dt) * 1000, -3000, 3000)
              s.lastX = nx; s.lastT = now; s.x = nx
              paint()
            }}
            onPointerUp={() => { const s = st.current; if (!s.drag) return; s.drag = false; release() }}
            onPointerCancel={() => { const s = st.current; if (!s.drag) return; s.drag = false; release() }} />
        </div>
        <div className="flex w-24 shrink-0 flex-col gap-1 rounded-md border border-border p-1.5">
          <span className="text-[10px] text-muted-foreground">位移轨迹</span>
          <svg viewBox="0 0 90 40" preserveAspectRatio="none" className="min-h-0 w-full flex-1" aria-hidden>
            <line x1="0" y1="20" x2="90" y2="20" stroke="var(--border)" strokeWidth="1" />
            <polyline ref={lineRef} fill="none" stroke="var(--primary)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" points="" />
          </svg>
          <span className="text-[10px] tabular-nums text-foreground" style={{ fontFamily: 'var(--typo-mono)' }}>ζ={zeta.toFixed(2)}</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Slider label="k" value={k} min={60} max={800} step={10} onChange={setK} />
        <Slider label="c" value={c} min={2} max={60} onChange={setC} />
        <Btn onClick={pluck} label="把小球拉到右侧再松开">弹</Btn>
      </div>
    </div>
  )
}

/* ───────────────────────── 3. 缓动 Easing ───────────────────────── */

const CURVES = [
  { name: 'linear', p: [0, 0, 1, 1] },
  { name: 'ease-in', p: [0.5, 0, 0.75, 0] },
  { name: 'in-out', p: [0.65, 0, 0.35, 1] },
  { name: 'out-expo', p: [0.16, 1, 0.3, 1] }
] as const

function EasingDemo({ reduced }: DemoProps) {
  const [at, setAt] = useState(false)
  const [dur, setDur] = useState(900)
  return (
    <div className={rootCls} style={rootStyle}>
      <Tip>点运行，对比 4 条曲线</Tip>
      <div className="flex min-h-0 flex-1 flex-col justify-between">
        {CURVES.map((cv, i) => (
          <div key={cv.name} className="flex items-center gap-2">
            <BezierGlyph p={cv.p} color={chart(i)} size={24} />
            <span className="shrink-0 whitespace-nowrap text-[10px] text-muted-foreground" style={{ width: '8.5ch', fontFamily: 'var(--typo-mono)' }}>{cv.name}</span>
            <div className="relative h-5 min-w-0 flex-1 rounded-md bg-muted">
              {/* 包裹层宽度 = 轨道宽 - 圆点宽，平移自身 100% 恰好到终点；只动 transform */}
              <div className="absolute inset-y-0 left-0 right-5"
                style={{
                  transform: at ? 'translateX(100%)' : 'none',
                  transition: reduced ? 'none' : `transform ${dur}ms cubic-bezier(${cv.p.join(', ')})`
                }}>
                <span className="block h-5 w-5 rounded-full shadow-sm" style={{ background: chart(i) }} />
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <Slider label="时长" value={dur} min={200} max={1600} step={100} onChange={setDur} show={`${dur}`} />
        <Btn active={at} onClick={() => setAt(a => !a)}>运行</Btn>
      </div>
    </div>
  )
}

/* ───────────────────────── 4. 淡入 Fade In ───────────────────────── */

function FadeInDemo({ reduced }: DemoProps) {
  const [shown, setShown] = useState(false)
  const [dur, setDur] = useState(260)
  useEffect(() => { const t = setTimeout(() => setShown(true), 400); return () => clearTimeout(t) }, [])
  const ms = reduced ? Math.min(dur, 150) : dur

  const toast = (fade: boolean) => (
    <div className="flex items-center gap-2 rounded-md border border-border bg-card p-2 shadow-md"
      style={{
        opacity: shown ? 1 : 0,
        transition: fade ? `opacity ${shown ? ms : Math.round(ms * 0.6)}ms ${shown ? EASE_OUT : 'ease-in'}` : 'none'
      }}>
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-success text-[11px] font-bold text-success-foreground">✓</span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="h-1.5 w-4/5 rounded-sm bg-foreground/70" />
        <span className="h-1.5 w-1/2 rounded-sm bg-muted-foreground/40" />
      </span>
    </div>
  )

  return (
    <div className={rootCls} style={rootStyle}>
      <Tip>对比硬切与淡入，调时长</Tip>
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-2">
        {[false, true].map(fade => (
          <div key={String(fade)} className="flex min-w-0 flex-col gap-1.5 rounded-md bg-surface-sunken p-2">
            <span className="text-[10px] text-muted-foreground">{fade ? `淡入 ${ms}ms` : '硬切 0ms'}</span>
            <div className="flex flex-1 items-center">
              <div className="w-full">{toast(fade)}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <Slider label="时长" value={dur} min={80} max={800} step={20} onChange={setDur} show={`${dur}`} />
        <Btn active={shown} onClick={() => setShown(s => !s)}>{shown ? '隐藏' : '显示'}</Btn>
      </div>
    </div>
  )
}

/* ───────────────────────── 5. 滑入 Slide In ───────────────────────── */

type Dir = 'left' | 'top' | 'right' | 'bottom'
const DIRS: { d: Dir; zh: string; key: string; pos: string; off: (full: boolean) => string }[] = [
  { d: 'left', zh: '左', key: 'ArrowLeft', pos: 'inset-y-0 left-0 w-1/2', off: f => (f ? 'translateX(-100%)' : 'translateX(-16px)') },
  { d: 'top', zh: '上', key: 'ArrowUp', pos: 'inset-x-0 top-0 h-1/2', off: f => (f ? 'translateY(-100%)' : 'translateY(-16px)') },
  { d: 'right', zh: '右', key: 'ArrowRight', pos: 'inset-y-0 right-0 w-1/2', off: f => (f ? 'translateX(100%)' : 'translateX(16px)') },
  { d: 'bottom', zh: '下', key: 'ArrowDown', pos: 'inset-x-0 bottom-0 h-1/2', off: f => (f ? 'translateY(100%)' : 'translateY(16px)') }
]

function SlideInDemo({ reduced }: DemoProps) {
  const [open, setOpen] = useState<Dir | null>(null)
  const [full, setFull] = useState(true)
  useEffect(() => { const t = setTimeout(() => setOpen('left'), 350); return () => clearTimeout(t) }, [])
  const toggle = (d: Dir) => setOpen(o => (o === d ? null : d))

  return (
    <div className={rootCls} style={rootStyle}>
      <Tip>点方向或按方向键滑入</Tip>
      <div tabIndex={0} aria-label="滑入画布，按方向键切换面板"
        className="relative min-h-0 flex-1 overflow-hidden rounded-md bg-surface-sunken outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onKeyDown={e => {
          const hit = DIRS.find(x => x.key === e.key)
          if (hit) { e.preventDefault(); toggle(hit.d) }
          else if (e.key === 'Escape' && open) { e.preventDefault(); setOpen(null) }
        }}>
        {/* 背景“页面”示意 */}
        <div className="flex flex-col gap-1.5 p-3" aria-hidden>
          <span className="h-2 w-1/3 rounded-sm bg-muted-foreground/30" />
          <span className="h-1.5 w-3/4 rounded-sm bg-muted" />
          <span className="h-1.5 w-2/3 rounded-sm bg-muted" />
        </div>
        {DIRS.map(x => {
          const on = open === x.d
          const enter = `transform 380ms ${EASE_OUT}, opacity ${full ? '0ms' : '240ms ease-out'}`
          const exit = `transform 200ms ease-in, opacity ${full ? '0ms linear 200ms' : '160ms ease-in'}`
          return (
            <div key={x.d} aria-hidden={!on}
              className={`absolute ${x.pos} flex flex-col gap-1.5 border border-border bg-card p-2.5 shadow-lg`}
              style={{
                transform: on || reduced ? 'none' : x.off(full),
                opacity: on ? 1 : 0,
                pointerEvents: on ? 'auto' : 'none',
                transition: reduced ? 'opacity 120ms linear' : on ? enter : exit
              }}>
              <span className="text-[11px] font-medium text-foreground" style={{ fontFamily: 'var(--typo-heading)' }}>从{x.zh}侧滑入</span>
              <span className="h-1.5 w-4/5 rounded-sm bg-muted" />
              <span className="h-1.5 w-3/5 rounded-sm bg-muted" />
            </div>
          )
        })}
      </div>
      <div className="flex items-center gap-1.5">
        {DIRS.map(x => <Btn key={x.d} active={open === x.d} onClick={() => toggle(x.d)} label={`从${x.zh}侧滑入`}>{x.zh}</Btn>)}
        <span className="flex-1" />
        <Btn active={!full} onClick={() => setFull(f => !f)} label="切换短距离加淡入">短距</Btn>
      </div>
    </div>
  )
}

/* ───────────────────────── 6. 缩放动画 Scale ───────────────────────── */

function ScaleDemo({ reduced }: DemoProps) {
  const [open, setOpen] = useState(false)
  const [fromTrigger, setFromTrigger] = useState(true)
  const [s0, setS0] = useState(0.9)
  const menuRef = useRef<HTMLDivElement>(null)

  return (
    <div className={rootCls} style={rootStyle}>
      <Tip>点菜单；对比原点与起始值</Tip>
      <div className="relative min-h-0 flex-1 rounded-md bg-surface-sunken"
        onPointerDown={e => { if (open && !menuRef.current?.contains(e.target as Node) && !(e.target as HTMLElement).closest('button')) setOpen(false) }}>
        {/* 右上：悬停放大的缩略图 */}
        <div className="absolute right-2 top-2 flex gap-1.5">
          {[0, 1, 2].map(i => (
            <span key={i} className="h-8 w-8 rounded-md border border-border shadow-sm transition-transform duration-200 hover:scale-110"
              style={{ background: `linear-gradient(135deg, ${chart(i)}, ${chart(i + 3)})`, transitionTimingFunction: EASE_OUT }} />
          ))}
        </div>
        <div ref={menuRef} role="menu" aria-hidden={!open}
          className="absolute bottom-11 left-2 flex w-36 flex-col gap-0.5 rounded-md border border-border bg-card p-1 shadow-lg"
          onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); setOpen(false) } }}
          style={{
            transformOrigin: fromTrigger ? '18px calc(100% + 18px)' : 'center',
            transform: open || reduced ? 'scale(1)' : `scale(${s0})`,
            opacity: open ? 1 : 0,
            pointerEvents: open ? 'auto' : 'none',
            transition: reduced ? 'opacity 100ms linear'
              : open ? `transform 240ms ${EASE_OUT}, opacity 160ms ease-out` : 'transform 140ms ease-in, opacity 120ms ease-in'
          }}>
          {['重命名', '复制链接', '移到…'].map(t => (
            <button key={t} type="button" role="menuitem" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}
              className="rounded-sm px-2 py-1 text-left text-[11px] text-foreground hover:bg-accent">{t}</button>
          ))}
        </div>
        <button type="button" aria-expanded={open} aria-label="打开菜单" onClick={() => setOpen(o => !o)}
          className="absolute bottom-2 left-2 h-7 rounded-md bg-primary px-3 text-[11px] font-medium text-primary-foreground shadow-sm transition-transform duration-100 active:scale-[0.96]">
          ⋯ 菜单
        </button>
      </div>
      <div className="flex items-center gap-2">
        <Slider label="起始" value={s0} min={0} max={0.98} step={0.02} onChange={setS0} show={s0.toFixed(2)} />
        <Btn active={fromTrigger} onClick={() => setFromTrigger(f => !f)} label="切换缩放原点">{fromTrigger ? '原点:触发' : '原点:中心'}</Btn>
      </div>
    </div>
  )
}

/* ───────────────────────── 7. 变形 Morphing ───────────────────────── */

type Pt = [number, number]
const MORPH_N = 96

/** 把闭合多边形按等弧长重采样为 N 个点（首点即第一个顶点） */
function resample(vs: Pt[]): Pt[] {
  const segs = vs.map((p, i) => { const q = vs[(i + 1) % vs.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) })
  const total = segs.reduce((a, b) => a + b, 0)
  const out: Pt[] = []
  let seg = 0, acc = 0
  for (let k = 0; k < MORPH_N; k++) {
    const s = (k / MORPH_N) * total
    while (acc + segs[seg] < s) { acc += segs[seg]; seg++ }
    const p = vs[seg], q = vs[(seg + 1) % vs.length], u = (s - acc) / (segs[seg] || 1)
    out.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u])
  }
  return out
}
const polar = (r: (a: number) => number): Pt[] => Array.from({ length: MORPH_N }, (_, k) => {
  const a = -Math.PI / 2 + (k / MORPH_N) * Math.PI * 2
  return [Math.cos(a) * r(a), Math.sin(a) * r(a)]
})
// 所有形状都从正上方起点、顺时针排列，保证逐点插值不扭转
const SHAPES: { name: string; pts: Pt[] }[] = [
  { name: '圆', pts: polar(() => 0.9) },
  { name: '方', pts: resample([[0, -0.78], [0.78, -0.78], [0.78, 0.78], [-0.78, 0.78], [-0.78, -0.78]]) },
  { name: '星', pts: resample(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.42 : 1; return [Math.cos(a) * r, Math.sin(a) * r] as Pt })) },
  { name: '水滴', pts: polar(a => 0.78 + 0.14 * Math.sin(3 * a + 0.6) + 0.07 * Math.cos(5 * a)) }
]
const toD = (pts: Pt[]) => 'M' + pts.map(p => `${(60 + p[0] * 50).toFixed(2)},${(60 + p[1] * 50).toFixed(2)}`).join('L') + 'Z'
const MORPH_INIT_D = toD(SHAPES[0].pts)

function MorphingDemo({ reduced }: DemoProps) {
  const [shape, setShape] = useState(0)
  const [running, setRunning] = useState(false)
  const pathRef = useRef<SVGPathElement>(null)
  const cur = useRef<Pt[]>(SHAPES[0].pts)
  const anim = useRef<{ from: Pt[]; to: Pt[]; t: number } | null>(null)

  const draw = () => pathRef.current?.setAttribute('d', toD(cur.current))
  useRaf(dt => {
    const a = anim.current
    if (!a) { setRunning(false); return }
    a.t = Math.min(1, a.t + dt / 650)
    const e = easeInOut(a.t)
    cur.current = a.from.map((p, i) => [p[0] + (a.to[i][0] - p[0]) * e, p[1] + (a.to[i][1] - p[1]) * e])
    draw()
    if (a.t >= 1) { anim.current = null; setRunning(false) }
  }, running)

  const go = (i: number) => {
    setShape(i)
    if (reduced) { cur.current = SHAPES[i].pts; anim.current = null; draw(); return }
    anim.current = { from: cur.current, to: SHAPES[i].pts, t: 0 }
    setRunning(true)
  }

  return (
    <div className={rootCls} style={rootStyle}>
      <Tip>点形状，看逐点插值变形</Tip>
      <div className="grid min-h-0 flex-1 place-items-center rounded-md bg-surface-sunken">
        <svg viewBox="0 0 120 120" className="h-full max-h-full w-auto" role="img" aria-label={`当前形状：${SHAPES[shape].name}`}>
          <path ref={pathRef} d={MORPH_INIT_D} strokeWidth="1.5" strokeLinejoin="round"
            style={{
              fill: `color-mix(in oklch, ${chart(shape)} 70%, transparent)`,
              stroke: chart(shape),
              transition: reduced ? 'none' : 'fill 650ms ease, stroke 650ms ease'
            }} />
        </svg>
      </div>
      <div className="flex items-center gap-1.5">
        {SHAPES.map((s, i) => <Btn key={s.name} active={shape === i} onClick={() => go(i)} label={`变形为${s.name}`}>{s.name}</Btn>)}
      </div>
    </div>
  )
}

/* ───────────────────────── 8. 共享元素转场 Shared Element ───────────────────────── */

const ALBUMS = [
  { t: '晨雾', a: 0, b: 2 },
  { t: '潮汐', a: 3, b: 7 },
  { t: '余烬', a: 4, b: 1 }
]
const cover = (i: number) => `linear-gradient(135deg, ${chart(ALBUMS[i].a)}, ${chart(ALBUMS[i].b)})`

function SharedElementDemo({ reduced }: DemoProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const vtOk = typeof document !== 'undefined' && typeof document.startViewTransition === 'function'
  const [engine, setEngine] = useState<'vt' | 'flip'>(vtOk ? 'vt' : 'flip')
  const [sel, setSel] = useState<number | null>(null)
  const [active, setActive] = useState(0)
  const thumbs = useRef<(HTMLDivElement | null)[]>([])
  const detailRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const pending = useRef<{ first: DOMRect; open: boolean; idx: number } | null>(null)
  const returnFocus = useRef<number | null>(null)
  const vtName = `c3se${uid}`
  const useVT = vtOk && engine === 'vt' && !reduced

  const go = (next: number | null, idx: number) => {
    if (next === null) returnFocus.current = idx
    if (reduced) { setActive(idx); setSel(next); return }
    if (useVT) {
      // 先让旧视图的缩略图带上 view-transition-name，再在转场回调里同步提交新视图
      flushSync(() => setActive(idx))
      try {
        const vt = document.startViewTransition(() => { flushSync(() => setSel(next)) })
        // 快速连点时新转场会跳过旧转场（AbortError 属预期）：吞掉这些拒绝，避免控制台未捕获报错
        const ignore = () => {}
        vt.ready.catch(ignore); vt.finished.catch(ignore); vt.updateCallbackDone.catch(ignore)
      } catch { setSel(next) }
      return
    }
    // FLIP 回退：记录 First
    const fromEl = next === null ? detailRef.current : thumbs.current[idx]
    if (fromEl) pending.current = { first: fromEl.getBoundingClientRect(), open: next !== null, idx }
    setActive(idx); setSel(next)
  }

  useLayoutEffect(() => {
    if (sel !== null) closeRef.current?.focus({ preventScroll: true })
    else if (returnFocus.current !== null) {
      // 关闭后把焦点还给对应缩略图按钮，避免焦点丢到 body
      thumbs.current[returnFocus.current]?.closest('button')?.focus({ preventScroll: true })
      returnFocus.current = null
    }
    const p = pending.current
    if (!p) return
    pending.current = null
    const el = p.open ? detailRef.current : thumbs.current[p.idx]
    if (!el) return
    const last = el.getBoundingClientRect()
    if (!last.width || !last.height) return
    const dx = p.first.left - last.left, dy = p.first.top - last.top
    const sx = p.first.width / last.width, sy = p.first.height / last.height
    // 飞行期间抬高层级，避免被相邻缩略图遮挡
    el.style.zIndex = '30'
    const anim = el.animate(
      [{ transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` }, { transform: 'none' }],
      { duration: 440, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })
    const reset = () => { el.style.zIndex = '' }
    anim.onfinish = reset
    anim.oncancel = reset
  }, [sel])

  return (
    <div className={rootCls} style={rootStyle}>
      <Tip>点卡片展开，Esc 返回</Tip>
      <div className="relative min-h-0 flex-1">
        <div className="grid h-full grid-cols-3 gap-2">
          {ALBUMS.map((al, i) => (
            <button key={al.t} type="button" aria-label={`展开 ${al.t}`} onClick={() => go(i, i)}
              className="flex min-w-0 flex-col gap-1.5 rounded-md border border-border bg-card p-1.5 text-left hover:bg-accent">
              <div ref={el => { thumbs.current[i] = el }} className="relative z-10 min-h-0 w-full flex-1 rounded-md"
                style={{
                  background: cover(i), transformOrigin: '0 0',
                  opacity: sel === i ? 0 : 1,
                  viewTransitionName: useVT && sel === null && active === i ? vtName : undefined
                }} />
              <span className="truncate text-[11px] font-medium text-foreground" style={{ fontFamily: 'var(--typo-heading)' }}>{al.t}</span>
            </button>
          ))}
        </div>
        {sel !== null && (
          <div className="absolute inset-0 z-20 flex gap-2.5 rounded-md border border-border bg-card p-2 shadow-lg"
            onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); go(null, sel) } }}>
            <div ref={detailRef} className="h-full w-2/5 shrink-0 rounded-md"
              style={{ background: cover(sel), transformOrigin: '0 0', viewTransitionName: useVT ? vtName : undefined }} />
            <div className={`flex min-w-0 flex-1 flex-col gap-1.5 ${reduced ? '' : 'c3-rise'}`}>
              <span className="text-sm font-semibold text-foreground" style={{ fontFamily: 'var(--typo-heading)' }}>{ALBUMS[sel].t}</span>
              <span className="h-1.5 w-full rounded-sm bg-muted" />
              <span className="h-1.5 w-4/5 rounded-sm bg-muted" />
              <span className="h-1.5 w-3/5 rounded-sm bg-muted" />
              <span className="flex-1" />
              <button ref={closeRef} type="button" onClick={() => go(null, sel)}
                className="h-6 self-start rounded-md border border-border px-2 text-[11px] text-foreground hover:bg-accent">关闭</button>
            </div>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        <span className="flex-1 truncate text-[11px] text-muted-foreground">引擎：{useVT ? 'View Transitions' : reduced ? '瞬时切换' : 'FLIP'}</span>
        {vtOk && <Btn active={engine === 'flip'} onClick={() => setEngine(e => (e === 'vt' ? 'flip' : 'vt'))} label="切换转场引擎">用 FLIP</Btn>}
      </div>
    </div>
  )
}

/* ───────────────────────── 9. FLIP 动画 ───────────────────────── */

function FlipDemo({ reduced }: DemoProps) {
  const [order, setOrder] = useState(() => Array.from({ length: 8 }, (_, i) => i))
  const [flip, setFlip] = useState(true)
  const els = useRef(new Map<number, HTMLElement>())
  const first = useRef<Map<number, DOMRect> | null>(null)

  const change = (next: number[]) => {
    if (flip && !reduced) {
      // First：记录当前视觉位置（含进行中的动画）
      const m = new Map<number, DOMRect>()
      els.current.forEach((el, k) => m.set(k, el.getBoundingClientRect()))
      first.current = m
    }
    setOrder(next)
  }

  useLayoutEffect(() => {
    const f = first.current
    if (!f) return
    first.current = null
    els.current.forEach((el, k) => {
      el.getAnimations().forEach(a => a.cancel())
      const a = f.get(k)
      if (!a) return
      const b = el.getBoundingClientRect() // Last
      const dx = a.left - b.left, dy = a.top - b.top
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return
      // Invert + Play
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
        { duration: 460, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)' })
    })
  }, [order])

  const shuffle = () => {
    let next = order
    while (next.join() === order.join()) {
      next = [...order]
      for (let i = next.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [next[i], next[j]] = [next[j], next[i]] }
    }
    change(next)
  }

  return (
    <div className={rootCls} style={rootStyle}>
      <Tip>打乱/排序，或点块置顶</Tip>
      <div className="grid min-h-0 flex-1 grid-cols-4 grid-rows-2 gap-1.5">
        {order.map(n => (
          <button key={n} type="button" aria-label={`把 ${n + 1} 移到首位`}
            ref={el => { if (el) els.current.set(n, el); else els.current.delete(n) }}
            onClick={() => change([n, ...order.filter(x => x !== n)])}
            className="grid place-items-center rounded-md border border-border text-sm font-semibold text-foreground hover:ring-2 hover:ring-ring"
            style={{ background: tint(n, 28), fontFamily: 'var(--typo-mono)' }}>
            {n + 1}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1.5">
        <Btn onClick={shuffle}>打乱</Btn>
        <Btn onClick={() => change([...order].sort((a, b) => a - b))}>排序</Btn>
        <span className="flex-1" />
        <Btn active={flip} onClick={() => setFlip(f => !f)} label="开关 FLIP 过渡">FLIP {flip ? '开' : '关'}</Btn>
      </div>
    </div>
  )
}

/* ───────────────────────── 10. 过冲 Overshoot ───────────────────────── */

function OvershootDemo({ reduced }: DemoProps) {
  const [on, setOn] = useState(false)
  const [y1, setY1] = useState(1.6)
  useEffect(() => { const t = setTimeout(() => setOn(true), 350); return () => clearTimeout(t) }, [])
  const rows = [
    { label: '无过冲', p: [0.16, 1, 0.3, 1] as const, i: 0 },
    { label: '过冲', p: [0.34, y1, 0.64, 1] as const, i: 2 }
  ]
  return (
    <div className={rootCls} style={rootStyle}>
      <Tip>点开关；滑块调过冲 y1</Tip>
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-3 rounded-md bg-surface-sunken px-3">
        {rows.map(r => {
          const ease = `cubic-bezier(${r.p.join(', ')})`
          const tr = reduced ? 'none' : `transform 520ms ${ease}`
          return (
            <div key={r.label} className="flex items-center gap-3">
              <span className="w-10 shrink-0 text-[11px] text-muted-foreground">{r.label}</span>
              <button type="button" role="switch" aria-checked={on} aria-label={`${r.label}开关`} onClick={() => setOn(o => !o)}
                className="relative h-8 w-[72px] shrink-0 rounded-full border border-border transition-colors duration-300"
                style={{ background: on ? chart(r.i) : 'var(--muted)' }}>
                <span className="absolute left-1 top-1 h-6 w-6 rounded-full bg-card shadow-md"
                  style={{ transform: on ? 'translateX(38px)' : 'none', transition: tr }} />
              </button>
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-[11px] font-bold text-primary-foreground bg-primary"
                style={{ transform: on ? 'scale(1)' : 'scale(0.4)', opacity: on ? 1 : 0.3, transition: reduced ? 'none' : `${tr}, opacity 200ms` }}>
                {r.i === 0 ? 'A' : 'B'}
              </span>
              <span className="flex-1" />
              <BezierGlyph p={r.p} color={chart(r.i)} size={30} />
            </div>
          )
        })}
      </div>
      <div className="flex items-center gap-2">
        <Slider label="过冲 y1" value={y1} min={1} max={2.4} step={0.05} onChange={setY1} show={y1.toFixed(2)} />
        <Btn active={on} onClick={() => setOn(o => !o)}>切换</Btn>
      </div>
    </div>
  )
}

/* ───────────────────────── 11. 顿帧 Hitstop ───────────────────────── */

const HS_WIND = 90, HS_HIT = 170, HS_END = 500

function HitstopDemo({ reduced }: DemoProps) {
  const [on, setOn] = useState(true)
  const [ms, setMs] = useState(90)
  const [running, setRunning] = useState(false)
  const [hits, setHits] = useState(0)
  const [flash, setFlash] = useState(false)
  const atk = useRef<HTMLDivElement>(null)
  const tgt = useRef<HTMLDivElement>(null)
  const dmg = useRef<HTMLSpanElement>(null)
  const sim = useRef({ t: 0, freeze: 0, hit: false, dist: 0 })
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])

  const paint = (ax: number, tx: number, ty: number, hot: boolean, dmgP: number) => {
    if (atk.current) atk.current.style.transform = `translateX(${ax}px)`
    if (tgt.current) {
      tgt.current.style.transform = `translate(${tx}px, ${ty}px)`
      tgt.current.style.background = hot ? 'var(--foreground)' : chart(4)
    }
    if (dmg.current) {
      dmg.current.style.opacity = dmgP < 0 ? '0' : String(1 - dmgP)
      dmg.current.style.transform = `translateY(${-18 * Math.max(0, dmgP)}px)`
    }
  }

  useRaf(dt => {
    const s = sim.current
    if (s.freeze > 0) {
      // 冻结期：游戏时钟不前进，攻击者定在接触点，目标高频小幅抖动
      s.freeze -= dt
      paint(s.dist, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, true, 0)
      return
    }
    s.t += dt
    if (s.t < HS_WIND) { paint(-12 * easeOut(s.t / HS_WIND), 0, 0, false, -1); return }
    if (s.t < HS_HIT) { paint(-12 + (s.dist + 12) * easeIn((s.t - HS_WIND) / (HS_HIT - HS_WIND)), 0, 0, false, -1); return }
    if (!s.hit) {
      s.hit = true
      if (on) { s.freeze = ms; s.t = HS_HIT; paint(s.dist, 0, 0, true, 0); return }
    }
    const p = Math.min(1, (s.t - HS_HIT) / (HS_END - HS_HIT))
    paint(s.dist * (1 - easeOut(p)), 26 * Math.sin(p * Math.PI) * (1 - p * 0.4), 0, s.t - HS_HIT < 50, p)
    if (p >= 1) { paint(0, 0, 0, false, -1); setRunning(false) }
  }, running)

  const attack = () => {
    setHits(h => h + 1)
    if (reduced) {
      // 减少动效：不冲刺不抖动，只用目标高亮的持续时间体现顿帧长短
      clearTimeout(timer.current)
      setFlash(true)
      timer.current = window.setTimeout(() => setFlash(false), (on ? ms : 0) + 200)
      return
    }
    const a = atk.current, b = tgt.current
    if (!a || !b) return
    a.style.transform = ''; b.style.transform = ''
    sim.current = { t: 0, freeze: 0, hit: false, dist: b.getBoundingClientRect().left - a.getBoundingClientRect().right }
    setRunning(true)
  }

  return (
    <div className={rootCls} style={rootStyle}>
      <Tip>点攻击，开关顿帧对比</Tip>
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-md bg-surface-sunken">
        <span className="absolute inset-x-3 bottom-3 h-px bg-border" aria-hidden />
        <span className="absolute left-2 top-1.5 text-[10px] tabular-nums text-muted-foreground" style={{ fontFamily: 'var(--typo-mono)' }}>
          命中 ×{hits} · {on ? `顿帧 ${ms}ms` : '无顿帧'}
        </span>
        <div ref={atk} className="absolute bottom-3 left-[14%] h-12 w-10 rounded-md bg-primary shadow-md" aria-hidden>
          <span className="absolute right-1.5 top-2 h-1.5 w-1.5 rounded-full bg-primary-foreground" />
        </div>
        <div ref={tgt} className="absolute bottom-3 right-[14%] h-14 w-12 rounded-md shadow-md" aria-hidden
          style={{ background: flash ? 'var(--foreground)' : chart(4) }}>
          <span className="absolute left-2 top-2.5 h-1.5 w-1.5 rounded-full bg-card" />
          <span ref={dmg} className="absolute -top-5 left-1/2 -translate-x-1/2 text-xs font-bold text-destructive"
            style={{ opacity: reduced && flash ? 1 : 0, fontFamily: 'var(--typo-mono)' }}>-12</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Btn active={on} onClick={() => setOn(o => !o)} label="开关顿帧">顿帧{on ? '开' : '关'}</Btn>
        <Slider label="时长" value={ms} min={40} max={160} step={10} onChange={setMs} />
        <button type="button" onClick={attack}
          className="h-6 shrink-0 rounded-md bg-destructive px-2.5 text-[11px] font-semibold text-destructive-foreground shadow-sm active:scale-[0.96]">
          攻击
        </button>
      </div>
    </div>
  )
}

/* ───────────────────────── 12. 冲击帧 Impact Frame ───────────────────────── */

function ImpactFrameDemo({ reduced }: DemoProps) {
  const [on, setOn] = useState(true)
  const [frames, setFrames] = useState(2)
  const [running, setRunning] = useState(false)
  const [still, setStill] = useState(false)
  const arena = useRef<HTMLDivElement>(null)
  const scene = useRef<HTMLDivElement>(null)
  const overlay = useRef<HTMLDivElement>(null)
  const atk = useRef<HTMLDivElement>(null)
  const ghost = useRef<HTMLDivElement>(null)
  const tgt = useRef<HTMLDivElement>(null)
  const sim = useRef({ phase: 'lunge' as 'lunge' | 'impact' | 'shake', t: 0, f: 0, dist: 0 })
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])

  const setAtk = (x: number) => {
    const tf = `translateX(${x}px)`
    if (atk.current) atk.current.style.transform = tf
    if (ghost.current) ghost.current.style.transform = tf
  }
  const showOverlay = (v: '0' | '1' | null) => {
    const o = overlay.current
    if (!o) return
    if (v === null) { o.style.visibility = 'hidden'; return }
    o.dataset.v = v
    o.style.visibility = 'visible'
  }
  /** 把放射线中心对准接触点（目标左缘中部） */
  const aimRays = () => {
    const r = arena.current?.getBoundingClientRect(), b = tgt.current?.getBoundingClientRect()
    if (!r || !b || !overlay.current) return
    overlay.current.style.setProperty('--c3-x', `${b.left - r.left}px`)
    overlay.current.style.setProperty('--c3-y', `${b.top - r.top + b.height / 2}px`)
  }

  useRaf(dt => {
    const s = sim.current
    if (s.phase === 'lunge') {
      s.t += dt
      const p = Math.min(1, s.t / 110)
      setAtk(s.dist * easeIn(p))
      if (p >= 1) {
        aimRays()
        if (on) { s.phase = 'impact'; s.f = 0; showOverlay('0') } else { s.phase = 'shake'; s.t = 0 }
      }
      return
    }
    if (s.phase === 'impact') {
      // 每个 rAF 即一帧：恰好显示 frames 帧，深浅两版交替
      s.f++
      if (s.f >= frames) { showOverlay(null); s.phase = 'shake'; s.t = 0 } else showOverlay(s.f % 2 ? '1' : '0')
      return
    }
    s.t += dt
    const p = Math.min(1, s.t / 260)
    const amp = 7 * Math.exp(-s.t / 70)
    if (scene.current) scene.current.style.transform = p >= 1 ? '' : `translate(${(Math.random() - 0.5) * 2 * amp}px, ${(Math.random() - 0.5) * 2 * amp}px)`
    setAtk(s.dist * (1 - easeOut(p)))
    if (tgt.current) tgt.current.style.transform = p >= 1 ? '' : `translateX(${22 * Math.sin(p * Math.PI)}px) rotate(${8 * Math.sin(p * Math.PI)}deg)`
    if (p >= 1) setRunning(false)
  }, running)

  const punch = () => {
    if (reduced) {
      // 减少动效：不闪烁不震屏，给出一张低对比的“命中定格”
      aimRays()
      clearTimeout(timer.current)
      setStill(true)
      timer.current = window.setTimeout(() => setStill(false), 700)
      return
    }
    const a = atk.current, b = tgt.current
    if (!a || !b) return
    setAtk(0); b.style.transform = ''
    if (scene.current) scene.current.style.transform = ''
    showOverlay(null)
    sim.current = { phase: 'lunge', t: 0, f: 0, dist: b.getBoundingClientRect().left - a.getBoundingClientRect().right }
    setRunning(true)
  }

  return (
    <div className={rootCls} style={rootStyle}>
      <Tip>点出拳，开关冲击帧对比</Tip>
      <div ref={arena} className="relative min-h-0 flex-1 overflow-hidden rounded-md bg-surface-sunken">
        <div ref={scene} className="absolute -inset-2">
          <div className="absolute inset-0" aria-hidden
            style={{ background: `radial-gradient(70% 90% at 50% 110%, color-mix(in oklch, ${chart(0)} 22%, transparent), transparent 70%)` }} />
          <span className="absolute inset-x-4 bottom-5 h-px bg-border" aria-hidden />
          <div ref={atk} className="absolute bottom-5 left-[18%] h-12 w-9 rounded-md bg-primary shadow-md" aria-hidden />
          <div ref={tgt} className="absolute bottom-5 right-[18%] h-14 w-11 rounded-md shadow-md" aria-hidden style={{ background: chart(4), transformOrigin: '50% 100%' }} />
        </div>
        {/* 冲击帧：反色底 + 放射线 + 剪影（与场景同坐标系） */}
        <div ref={overlay} className="c3-impact absolute inset-0" aria-hidden data-v={still ? 's' : '0'}
          style={{ visibility: still ? 'visible' : 'hidden', pointerEvents: 'none' }}>
          <div className="c3-impact-rays" />
          <div className="absolute -inset-2">
            <div ref={ghost} className="c3-impact-ink absolute bottom-5 left-[18%] h-12 w-9 rounded-md" />
            <div className="c3-impact-ink absolute bottom-5 right-[18%] h-14 w-11 rounded-md" />
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Btn active={on} onClick={() => setOn(o => !o)} label="开关冲击帧">冲击帧{on ? '开' : '关'}</Btn>
        <Slider label="帧数" value={frames} min={1} max={3} onChange={setFrames} />
        <button type="button" onClick={punch}
          className="h-6 shrink-0 rounded-md bg-destructive px-2.5 text-[11px] font-semibold text-destructive-foreground shadow-sm active:scale-[0.96]">
          出拳
        </button>
      </div>
    </div>
  )
}

/* ───────────────────────── 13. clip-path 遮罩微交互 ───────────────────────── */

function ClipPathRevealDemo({ reduced }: DemoProps) {
  const [mode, setMode] = useState<'circle' | 'inset'>('circle')
  const [hover, setHover] = useState(false)
  const [locked, setLocked] = useState(false)
  const revealRef = useRef<HTMLDivElement>(null)

  const track = (e: RPointerEvent<HTMLDivElement>) => {
    const el = revealRef.current
    if (!el) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - r.left, y = e.clientY - r.top
    el.style.setProperty('--c3-x', `${x}px`)
    el.style.setProperty('--c3-y', `${y}px`)
    if (mode === 'inset' && !locked) el.style.setProperty('--c3-w', `${Math.max(0, r.width - x)}px`)
  }
  // inset 模式：悬停时由指针直接写 --c3-w，非悬停/锁定时在这里归位（不交给 React style，避免互相覆盖）
  useLayoutEffect(() => {
    const el = revealRef.current
    if (!el || mode !== 'inset') return
    if (locked) el.style.setProperty('--c3-w', '0%')
    else if (!hover) el.style.setProperty('--c3-w', '100%')
  }, [mode, hover, locked])
  const style = (mode === 'circle' ? { '--c3-r': locked ? '150%' : hover ? '56px' : '0px' } : {}) as CSSProperties

  return (
    <div className={rootCls} style={rootStyle}>
      <Tip>悬停揭示，点击锁定</Tip>
      <div tabIndex={0} role="button" aria-pressed={locked} aria-label="揭示画布：悬停移动揭示，点击锁定全揭示"
        className="relative min-h-0 flex-1 cursor-crosshair overflow-hidden rounded-md border border-border outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{ touchAction: 'pan-y' }}
        onPointerEnter={e => { track(e); setHover(true) }}
        onPointerMove={track}
        onPointerDown={track}
        onPointerLeave={() => setHover(false)}
        onClick={() => setLocked(l => !l)}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setLocked(l => !l) } }}>
        {/* 底层：线稿 Before */}
        <div className="absolute inset-0 flex flex-col justify-center gap-1.5 bg-muted px-4"
          style={{ backgroundImage: 'repeating-linear-gradient(0deg, var(--border) 0 1px, transparent 1px 14px), repeating-linear-gradient(90deg, var(--border) 0 1px, transparent 1px 14px)' }}>
          <span className="text-xl font-bold tracking-wide text-muted-foreground" style={{ fontFamily: 'var(--typo-heading)' }}>BEFORE</span>
          <span className="text-[11px] text-muted-foreground">线框稿 · 待上色</span>
        </div>
        {/* 顶层：被 clip-path 裁剪的成品 After */}
        <div ref={revealRef} className={`absolute inset-0 flex flex-col justify-center gap-1.5 px-4 ${mode === 'circle' ? 'c3-spot' : 'c3-wipe'}`}
          style={{
            ...style,
            background: `linear-gradient(120deg, var(--primary), ${chart(2)})`,
            transition: reduced ? 'none' : undefined
          }}>
          <span className="text-xl font-bold tracking-wide text-primary-foreground" style={{ fontFamily: 'var(--typo-heading)' }}>AFTER</span>
          <span className="text-[11px] text-primary-foreground/80">成品 · 已上色</span>
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <Btn active={mode === 'circle'} onClick={() => { setMode('circle'); setLocked(false) }}>circle()</Btn>
        <Btn active={mode === 'inset'} onClick={() => { setMode('inset'); setLocked(false) }}>inset()</Btn>
        <span className="flex-1" />
        <span className="text-[11px] text-muted-foreground">{locked ? '已锁定' : '未锁定'}</span>
      </div>
    </div>
  )
}

/* ───────────────────────── 注册表 ───────────────────────── */

export const DEMOS_CAT3: DemoMap = {
  'stagger': StaggerDemo,
  'spring': SpringDemo,
  'easing': EasingDemo,
  'fade-in': FadeInDemo,
  'slide-in': SlideInDemo,
  'scale': ScaleDemo,
  'morphing': MorphingDemo,
  'shared-element': SharedElementDemo,
  'flip': FlipDemo,
  'overshoot': OvershootDemo,
  'hitstop': HitstopDemo,
  'impact-frame': ImpactFrameDemo,
  'clip-path-reveal': ClipPathRevealDemo
}
