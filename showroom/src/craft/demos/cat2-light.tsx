import {
  useEffect, useId, useRef, useState,
  type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode
} from 'react'
import type { DemoMap, DemoProps } from '../types'
import { useInView } from '../kit'
import './cat2-light.css'

// 光影与纹理 · Light & Texture：13 个真实可交互微型 Demo
// 颜色全部来自主题 Token；阴影优先用 --shade-ink / --shade-soft（随深浅模式自动调整）

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** 带 CSS 自定义属性的 style 类型辅助 */
const vars = (o: Record<string, string | number>) => o as CSSProperties
const HEAD: CSSProperties = { fontFamily: 'var(--typo-heading)' }
const MONO: CSSProperties = { fontFamily: 'var(--typo-mono)' }

/** 舞台内的一行操作提示 */
function Tip({ children, top = false }: { children: ReactNode; top?: boolean }) {
  return (
    <p className={`pointer-events-none absolute inset-x-0 ${top ? 'top-1.5' : 'bottom-1.5'} z-30 truncate px-2 text-center text-[11px] leading-none text-muted-foreground`}>
      {children}
    </p>
  )
}

/** 小号切换按钮（舞台内控件） */
function Chip({ active, onClick, children, label }: { active: boolean; onClick: () => void; children: ReactNode; label?: string }) {
  return (
    <button
      type="button" aria-pressed={active} aria-label={label} onClick={onClick}
      className={`rounded-md border px-2 py-0.5 text-[11px] leading-4 ${active ? 'border-transparent bg-primary text-primary-foreground' : 'border-border bg-card text-foreground'}`}
    >{children}</button>
  )
}

/* ───────────────────────── 1. Glow 发光效果 ───────────────────────── */
function GlowDemo({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const inView = useInView(rootRef)
  const [on, setOn] = useState(true)
  const [near, setNear] = useState(0)

  // 指针越靠近光球，辉光越强
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2))
    setNear(clamp(1 - d / (Math.min(r.width, r.height) * 0.7), 0, 1))
  }
  const i = on ? 0.25 + 0.75 * near : 0
  const blur = Math.round(36 + 70 * i)
  const shadow = on
    ? [
        `0 0 0 1px color-mix(in oklch, var(--primary) ${Math.round(50 + 40 * i)}%, transparent)`,
        `0 0 ${Math.round(10 + 20 * i)}px ${Math.round(2 + 4 * i)}px color-mix(in oklch, var(--primary) ${Math.round(35 + 45 * i)}%, transparent)`,
        `0 0 ${blur}px ${Math.round(8 + 18 * i)}px color-mix(in oklch, var(--brand) ${Math.round(18 + 32 * i)}%, transparent)`,
        'inset 0 1px 0 color-mix(in oklch, white 45%, transparent)'
      ].join(', ')
    : '0 1px 2px var(--shade-ink), inset 0 1px 0 color-mix(in oklch, white 25%, transparent)'

  return (
    <div ref={rootRef} className="absolute inset-0 flex items-center justify-center" onPointerMove={onMove} onPointerLeave={() => setNear(0)}>
      <span className="absolute left-3 top-2 text-[11px] text-muted-foreground" style={MONO}>blur {on ? blur : 0}px</span>
      {/* 呼吸光晕：外层控制强度，内层只动 opacity/transform */}
      <div aria-hidden className="pointer-events-none absolute h-44 w-44" style={{ opacity: on ? 0.35 + 0.65 * near : 0, transition: reduced ? 'none' : 'opacity .2s' }}>
        <div
          className={`h-full w-full rounded-full ${!reduced && on ? 'c2-breathe' : ''} ${inView ? '' : 'c2-paused'}`}
          style={{ background: 'radial-gradient(circle, color-mix(in oklch, var(--primary) 34%, transparent), transparent 65%)' }}
        />
      </div>
      <button
        type="button" aria-pressed={on} aria-label={on ? '关闭辉光' : '开启辉光'} onClick={() => setOn(v => !v)}
        className="relative grid h-16 w-16 place-items-center rounded-full text-xs font-semibold"
        style={{
          ...HEAD,
          background: on ? 'var(--primary)' : 'var(--muted)',
          color: on ? 'var(--primary-foreground)' : 'var(--muted-foreground)',
          boxShadow: shadow,
          transition: reduced ? 'none' : 'box-shadow .18s ease-out, background-color .2s'
        }}
      >{on ? 'ON' : 'OFF'}</button>
      <Tip>指针靠近光球增强辉光 · 点击开关</Tip>
    </div>
  )
}

/* ───────────────────────── 2. Inner Shadow 内阴影 ───────────────────────── */
function InnerShadowDemo({ reduced }: DemoProps) {
  const [pressed, setPressed] = useState({ B: true, I: false, U: false })
  const [depth, setDepth] = useState(2)
  const [text, setText] = useState('内凹输入框')

  const inset = (d: number) =>
    `inset 0 ${d}px ${d * 2.5}px var(--shade-ink), inset 0 ${d / 2}px ${d}px var(--shade-ink), inset 0 -1px 0 color-mix(in oklch, white 22%, transparent)`
  const raised = '0 1px 2px var(--shade-ink), 0 2px 6px var(--shade-soft), inset 0 1px 0 color-mix(in oklch, white 40%, transparent)'
  const keys = [
    { k: 'B' as const, style: { fontWeight: 800 } },
    { k: 'I' as const, style: { fontStyle: 'italic' } },
    { k: 'U' as const, style: { textDecoration: 'underline' } }
  ]
  const tr = reduced ? 'none' : 'box-shadow .15s ease-out, transform .15s ease-out'

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4">
      <div className="flex items-center gap-2">
        <div className="flex gap-1.5 rounded-lg bg-surface-sunken p-1.5" style={{ boxShadow: inset(1) }}>
          {keys.map(({ k, style }) => (
            <button
              key={k} type="button" aria-pressed={pressed[k]} aria-label={`切换 ${k}`}
              onClick={() => setPressed(p => ({ ...p, [k]: !p[k] }))}
              className={`grid h-9 w-9 place-items-center rounded-md text-sm ${pressed[k] ? 'bg-muted text-primary' : 'bg-card text-foreground'}`}
              style={{ ...style, boxShadow: pressed[k] ? inset(depth) : raised, transform: pressed[k] ? 'translateY(1px)' : 'none', transition: tr }}
            >{k}</button>
          ))}
        </div>
        <button
          type="button" onClick={() => setDepth(d => (d % 3) + 1)} aria-label="切换内阴影深度"
          className="rounded-md border border-border bg-card px-2 py-1 text-[11px] text-foreground"
        >深度 {depth}</button>
      </div>
      <input
        value={text} onChange={e => setText(e.target.value)} aria-label="内阴影输入框"
        className="h-9 w-full max-w-60 rounded-md bg-surface-sunken px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{
          boxShadow: inset(depth),
          fontWeight: pressed.B ? 700 : 400, fontStyle: pressed.I ? 'italic' : 'normal', textDecoration: pressed.U ? 'underline' : 'none'
        }}
      />
      <span className="text-[11px] text-muted-foreground" style={MONO}>inset 0 {depth}px {depth * 2.5}px</span>
      <Tip>点击按键：凸起 ↔ 内凹 · 可在框内输入</Tip>
    </div>
  )
}

/* ───────────────────────── 3. Layered Shadow 多层阴影 ───────────────────────── */
function LayeredShadowDemo({ reduced }: DemoProps) {
  const [e, setE] = useState(0.35)
  const drag = useRef<{ y: number; e: number } | null>(null)
  const [dragging, setDragging] = useState(false)

  const m = 0.4 + e * 1.6
  const single = `0 ${(8 * m).toFixed(1)}px ${(16 * m).toFixed(1)}px var(--shade-ink)`
  // 5 层几何递增：近处锐利、远处柔和
  const layered = [1, 2, 4, 8, 16]
    .map((s, i) => `0 ${(s * m * 0.6).toFixed(1)}px ${(s * m * 1.2).toFixed(1)}px ${i < 2 ? 'var(--shade-ink)' : 'var(--shade-soft)'}`)
    .join(', ') + ', 0 0 0 1px var(--shade-soft)'

  const down = (ev: PointerEvent<HTMLDivElement>) => {
    ev.currentTarget.setPointerCapture(ev.pointerId)
    drag.current = { y: ev.clientY, e }
    setDragging(true)
  }
  const move = (ev: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return
    setE(clamp(drag.current.e + (drag.current.y - ev.clientY) / 80, 0, 1))
  }
  const up = () => { drag.current = null; setDragging(false) }
  const key = (ev: KeyboardEvent<HTMLDivElement>) => {
    if (ev.key === 'ArrowUp') { ev.preventDefault(); setE(v => clamp(v + 0.1, 0, 1)) }
    else if (ev.key === 'ArrowDown') { ev.preventDefault(); setE(v => clamp(v - 0.1, 0, 1)) }
  }
  const card = (label: string, sub: string, shadow: string) => (
    <div
      role="slider" tabIndex={0} aria-label={`${label}阴影高度`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(e * 100)}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
      className="flex h-24 w-[42%] max-w-36 cursor-grab select-none flex-col justify-end rounded-lg bg-card p-2.5 text-card-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
      style={{
        touchAction: 'none', boxShadow: shadow, transform: `translateY(${(-e * 14).toFixed(1)}px)`,
        transition: dragging || reduced ? 'none' : 'transform .2s, box-shadow .2s', cursor: dragging ? 'grabbing' : 'grab'
      }}
    >
      <span className="text-sm font-semibold" style={HEAD}>{label}</span>
      <span className="text-[11px] text-muted-foreground" style={MONO}>{sub}</span>
    </div>
  )

  return (
    <div className="absolute inset-0 flex items-center justify-center gap-5 bg-surface-sunken px-4">
      <span className="absolute left-3 top-2 text-[11px] text-muted-foreground" style={MONO}>elevation {Math.round(e * 100)}%</span>
      {card('单层', '1 × shadow', single)}
      {card('多层', '5 × shadow', layered)}
      <Tip>上下拖动卡片调高度 · 对比单层与多层的真实感</Tip>
    </div>
  )
}

/* ───────────────────────── 4. Ambient Shadow 环境阴影 ───────────────────────── */
type LightMode = 'key' | 'ambient' | 'both'
function AmbientShadowDemo({ reduced }: DemoProps) {
  const [mode, setMode] = useState<LightMode>('both')
  const [lift, setLift] = useState(false)
  const h = lift ? 1.6 : 1
  const keyShadow = `${Math.round(14 * h)}px ${Math.round(18 * h)}px ${Math.round(4 * h)}px var(--shade-ink)`
  const ambient = [
    '0 0 0 1px var(--shade-soft)',
    `0 ${Math.round(2 * h)}px ${Math.round(6 * h)}px var(--shade-soft)`,
    `0 ${Math.round(8 * h)}px ${Math.round(28 * h)}px var(--shade-ink)`,
    `0 0 ${Math.round(40 * h)}px var(--shade-soft)`
  ].join(', ')
  const shadow = mode === 'key' ? keyShadow : mode === 'ambient' ? ambient : `${ambient}, ${keyShadow.replace('var(--shade-ink)', 'var(--shade-soft)')}`
  const tr = reduced ? 'none' : 'box-shadow .3s ease-out, transform .3s ease-out, opacity .3s'
  const modes: { id: LightMode; label: string }[] = [{ id: 'key', label: '仅主光' }, { id: 'ambient', label: '仅环境' }, { id: 'both', label: '组合' }]

  return (
    <div className="absolute inset-0 bg-surface-sunken">
      <div className="absolute left-2 top-2 z-10 flex gap-1">
        {modes.map(m => <Chip key={m.id} active={mode === m.id} onClick={() => setMode(m.id)}>{m.label}</Chip>)}
      </div>
      {/* 主光源示意：左上方 */}
      <div aria-hidden className="absolute left-3 top-10 h-4 w-4 rounded-full bg-warning"
        style={{ opacity: mode === 'ambient' ? 0.25 : 1, boxShadow: '0 0 12px color-mix(in oklch, var(--warning) 60%, transparent)', transition: tr }} />
      <div className="absolute inset-0 flex items-center justify-center pt-3">
        {/* 接触阴影：环境光遮蔽在物体正下方最浓 */}
        <div aria-hidden className="absolute h-5 w-36 rounded-full"
          style={{ top: '70%', background: 'radial-gradient(closest-side, var(--shade-ink), transparent)', opacity: mode === 'key' ? 0 : lift ? 0.5 : 1, transition: tr }} />
        <button
          type="button" onClick={() => setLift(v => !v)} aria-pressed={lift} aria-label="抬高或放下卡片"
          className="relative flex h-20 w-32 flex-col items-start justify-between rounded-lg bg-card p-2.5 text-left text-card-foreground"
          style={{ boxShadow: shadow, transform: `translateY(${lift ? -10 : 0}px)`, transition: tr }}
        >
          <span className="h-2 w-10 rounded-full bg-primary" />
          <span className="text-xs font-semibold" style={HEAD}>{lift ? '已抬高' : '贴近地面'}</span>
        </button>
      </div>
      <Tip>点按光照模式对比 · 点卡片抬高</Tip>
    </div>
  )
}

/* ───────────────────────── 5. Backdrop Blur 背景模糊 ───────────────────────── */
function BackdropBlurDemo({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [off, setOff] = useState({ x: 0, y: 0 })
  const [blur, setBlur] = useState(12)
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null)

  const limit = (x: number, y: number) => {
    const r = rootRef.current?.getBoundingClientRect()
    const mx = r ? Math.max(0, r.width / 2 - 84) : 80, my = r ? Math.max(0, r.height / 2 - 52) : 50
    return { x: clamp(x, -mx, mx), y: clamp(y, -my, my) }
  }
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { sx: e.clientX, sy: e.clientY, ox: off.x, oy: off.y }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d) setOff(limit(d.ox + e.clientX - d.sx, d.oy + e.clientY - d.sy))
  }
  const up = () => { drag.current = null }
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, [number, number]> = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }
    if (step[e.key]) { e.preventDefault(); setOff(o => limit(o.x + step[e.key][0], o.y + step[e.key][1])) }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); setBlur(b => clamp(b + 4, 0, 32)) }
    else if (e.key === '-') { e.preventDefault(); setBlur(b => clamp(b - 4, 0, 32)) }
  }
  const words = ['Backdrop', '背景模糊', 'blur()', 'Frosted', '磨砂', 'saturate']

  return (
    <div ref={rootRef} className="absolute inset-0 overflow-hidden bg-background">
      {/* 被“磨”的底层内容：色斑 + 文字 */}
      <div aria-hidden className="absolute inset-0"
        style={{
          backgroundImage: [
            'radial-gradient(70px circle at 22% 35%, var(--chart-1), transparent 70%)',
            'radial-gradient(80px circle at 74% 30%, var(--chart-3), transparent 70%)',
            'radial-gradient(70px circle at 55% 78%, var(--chart-5), transparent 70%)'
          ].join(', ')
        }} />
      <div aria-hidden className="absolute inset-0 flex flex-wrap content-center gap-x-3 gap-y-1 p-4 text-sm font-semibold text-foreground" style={HEAD}>
        {words.concat(words).map((w, i) => <span key={i}>{w}</span>)}
      </div>
      <div
        role="group" tabIndex={0} aria-label="磨砂面板，方向键移动，加减号调模糊"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
        className="absolute left-1/2 top-1/2 flex h-24 w-40 cursor-grab select-none flex-col justify-between rounded-lg border p-2.5 text-card-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{
          touchAction: 'none',
          transform: `translate(calc(-50% + ${off.x}px), calc(-50% + ${off.y}px))`,
          background: 'color-mix(in oklch, var(--card) 35%, transparent)',
          borderColor: 'color-mix(in oklch, white 30%, transparent)',
          WebkitBackdropFilter: `blur(${blur}px) saturate(1.4)`,
          backdropFilter: `blur(${blur}px) saturate(1.4)`,
          boxShadow: '0 8px 24px var(--shade-ink), inset 0 1px 0 color-mix(in oklch, white 35%, transparent)'
        }}
      >
        <span className="text-[11px]" style={MONO}>blur({blur}px) saturate(1.4)</span>
        <div className="flex items-center gap-1.5">
          <button type="button" aria-label="减少模糊" onClick={() => setBlur(b => clamp(b - 4, 0, 32))}
            className="h-6 w-6 rounded-md bg-card text-sm text-foreground">−</button>
          <div className="h-1 flex-1 rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${(blur / 32) * 100}%`, transition: reduced ? 'none' : 'width .15s' }} />
          </div>
          <button type="button" aria-label="增加模糊" onClick={() => setBlur(b => clamp(b + 4, 0, 32))}
            className="h-6 w-6 rounded-md bg-card text-sm text-foreground">+</button>
        </div>
      </div>
      <Tip>拖动磨砂面板 · ± 调模糊半径</Tip>
    </div>
  )
}

/* ───────────────────────── 6. Spotlight 聚光灯 ───────────────────────── */
function SpotlightDemo() {
  const gridRef = useRef<HTMLDivElement>(null)
  // 直接写 CSS 变量，避免每次 pointermove 触发 React 重渲染
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const el = gridRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    el.style.setProperty('--c2-x', `${e.clientX - r.left}px`)
    el.style.setProperty('--c2-y', `${e.clientY - r.top}px`)
    el.style.setProperty('--c2-o', '1')
  }
  const leave = () => gridRef.current?.style.setProperty('--c2-o', '0')
  const cells = ['部署', '分析', '日志', '告警', '计费', '成员']

  return (
    <div className="absolute inset-0" onPointerMove={move} onPointerLeave={leave} onPointerDown={move}>
      <div ref={gridRef} className="absolute inset-x-3 bottom-6 top-3 grid grid-cols-3 gap-px overflow-hidden rounded-lg bg-border p-px"
        style={vars({ '--c2-x': '50%', '--c2-y': '50%', '--c2-o': 0 })}>
        {/* 边框聚光：在格子缝隙（gap）里透出 */}
        <div aria-hidden className="pointer-events-none absolute inset-0"
          style={{
            background: 'radial-gradient(140px circle at var(--c2-x) var(--c2-y), var(--primary), transparent 70%)',
            opacity: 'var(--c2-o)', transition: 'opacity .25s'
          }} />
        {cells.map((c, i) => (
          <div key={c} className="relative z-10 flex flex-col justify-between rounded-[calc(var(--radius)*0.6)] bg-card p-2 text-card-foreground">
            <span className="h-3 w-3 rounded-sm" style={{ background: `var(--chart-${i + 1})` }} />
            <span className="text-xs font-medium" style={HEAD}>{c}</span>
          </div>
        ))}
        {/* 表面柔光：叠在卡片上方 */}
        <div aria-hidden className="pointer-events-none absolute inset-0 z-20"
          style={{
            background: 'radial-gradient(110px circle at var(--c2-x) var(--c2-y), color-mix(in oklch, var(--primary) 14%, transparent), transparent 70%)',
            opacity: 'var(--c2-o)', transition: 'opacity .25s'
          }} />
      </div>
      <Tip>在网格上移动指针，光斑照亮边框与表面</Tip>
    </div>
  )
}

/* ───────────────────────── 7. Gradient Border 渐变边框 ───────────────────────── */
const BORDER_PALETTES = [
  { name: '品牌', stops: 'var(--brand), var(--primary), var(--chart-3), var(--brand)' },
  { name: '多彩', stops: 'var(--chart-1), var(--chart-2), var(--chart-4), var(--chart-5), var(--chart-1)' },
  { name: '克制', stops: 'var(--border), var(--primary), var(--border), var(--border)' }
]
function GradientBorderDemo() {
  const rootRef = useRef<HTMLDivElement>(null)
  const [pal, setPal] = useState(0)
  const [width, setWidth] = useState(2)
  // 指针相对卡片中心的方位角 → 渐变起始角
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const el = rootRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const a = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI + 90
    el.style.setProperty('--c2-ga', `${a.toFixed(1)}deg`)
  }
  const stops = BORDER_PALETTES[pal].stops
  const conic = `conic-gradient(from var(--c2-ga), ${stops})`

  return (
    <div ref={rootRef} className="absolute inset-0 flex items-center justify-center" style={vars({ '--c2-ga': '0deg' })} onPointerMove={move} onPointerDown={move}>
      <div className="relative w-[min(78%,230px)]">
        {/* 同色模糊光晕，增强边框存在感 */}
        <div aria-hidden className="absolute -inset-1 rounded-lg opacity-40" style={{ background: conic, filter: 'blur(14px)' }} />
        <div className="relative flex flex-col gap-1.5 rounded-lg p-3 text-card-foreground"
          style={{ border: `${width}px solid transparent`, background: `linear-gradient(var(--card), var(--card)) padding-box, ${conic} border-box` }}>
          <span className="text-[11px] text-muted-foreground">Pro 计划</span>
          <span className="text-lg font-semibold" style={HEAD}>¥99 <span className="text-xs font-normal text-muted-foreground">/ 月</span></span>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => setPal(p => (p + 1) % BORDER_PALETTES.length)} aria-label="切换边框配色"
              className="rounded-md bg-primary px-2 py-0.5 text-[11px] text-primary-foreground">配色：{BORDER_PALETTES[pal].name}</button>
            <button type="button" onClick={() => setWidth(w => (w % 3) + 1)} aria-label="切换边框宽度"
              className="rounded-md border border-border bg-card px-2 py-0.5 text-[11px] text-foreground">{width}px</button>
          </div>
        </div>
      </div>
      <Tip>移动指针转动渐变方向 · 点按钮换配色/宽度</Tip>
    </div>
  )
}

/* ───────────────────────── 8. Specular Highlight 高光 ───────────────────────── */
function SpecularHighlightDemo({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [light, setLight] = useState({ x: 0.18, y: 0.2 })
  const dragging = useRef(false)

  const place = (e: PointerEvent<HTMLDivElement>) => {
    const r = rootRef.current?.getBoundingClientRect()
    if (!r) return
    setLight({ x: clamp((e.clientX - r.left) / r.width, 0.04, 0.96), y: clamp((e.clientY - r.top) / r.height, 0.06, 0.9) })
  }
  const down = (e: PointerEvent<HTMLDivElement>) => { e.currentTarget.setPointerCapture(e.pointerId); dragging.current = true; place(e) }
  const move = (e: PointerEvent<HTMLDivElement>) => { if (dragging.current) place(e) }
  const up = () => { dragging.current = false }
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, [number, number]> = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] }
    const s = step[e.key]
    if (!s) return
    e.preventDefault()
    setLight(l => ({ x: clamp(l.x + s[0], 0.04, 0.96), y: clamp(l.y + s[1], 0.06, 0.9) }))
  }

  // 高光落在朝向光源的一侧；阴影投向反方向
  const hx = clamp(50 + (light.x - 0.5) * 80, 14, 86)
  const hy = clamp(50 + (light.y - 0.5) * 80, 14, 86)
  const sx = (0.5 - light.x) * 24, sy = (0.5 - light.y) * 18 + 6
  const sphere = [
    `radial-gradient(circle at ${hx}% ${hy}%, color-mix(in oklch, white 90%, transparent), color-mix(in oklch, white 0%, transparent) 22%)`,
    // 球面明暗：白/黑透明叠层压在主色底上（高光与阴影才用 white/black）
    `radial-gradient(circle at ${hx}% ${hy}%, color-mix(in oklch, white 30%, transparent), transparent 48%, color-mix(in oklch, black 35%, transparent))`,
    'var(--primary)'
  ].join(', ')
  const streakX = clamp(light.x * 100, 10, 90)
  const tr = reduced ? 'none' : 'box-shadow .08s linear'

  return (
    <div
      ref={rootRef} role="group" tabIndex={0} aria-label="拖动光源，方向键移动"
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
      className="absolute inset-0 cursor-crosshair select-none bg-surface-sunken outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" style={{ touchAction: 'none' }}
    >
      <div className="absolute inset-0 flex items-center justify-center gap-6 pb-2">
        <div aria-hidden className="h-20 w-20 rounded-full"
          style={{ background: sphere, boxShadow: `${sx.toFixed(1)}px ${sy.toFixed(1)}px 18px var(--shade-ink)`, transition: tr }} />
        <div aria-hidden className="relative overflow-hidden rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground"
          style={{ ...HEAD, boxShadow: `${(sx / 2).toFixed(1)}px ${(sy / 2).toFixed(1)}px 10px var(--shade-ink), inset 0 ${light.y < 0.5 ? 1 : -1}px 0 color-mix(in oklch, white 50%, transparent)` }}>
          {/* 镜面条纹：随光源横向滑动 */}
          <span className="pointer-events-none absolute inset-0"
            style={{ background: `radial-gradient(60% 90% at ${streakX}% ${light.y < 0.5 ? 0 : 100}%, color-mix(in oklch, white 55%, transparent), transparent 70%)` }} />
          <span className="relative">Get</span>
        </div>
      </div>
      {/* 光源 */}
      <div aria-hidden className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-warning"
        style={{ left: `${light.x * 100}%`, top: `${light.y * 100}%`, boxShadow: '0 0 0 4px color-mix(in oklch, var(--warning) 30%, transparent), 0 0 24px 6px color-mix(in oklch, var(--warning) 50%, transparent)' }} />
      <Tip>拖动（或点击）移动光源，观察高光与投影</Tip>
    </div>
  )
}

/* ───────────────────────── 9. Chromatic Aberration 色差 ───────────────────────── */
function ChromaticAberrationDemo({ reduced }: DemoProps) {
  const [v, setV] = useState({ x: 0, y: 0 })
  const [amp, setAmp] = useState(1)
  const [active, setActive] = useState(false)
  // 偏移量 ∝ 指针离中心的距离（像镜头边缘色散更重）
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setV({ x: ((e.clientX - r.left) / r.width - 0.5) * 2, y: ((e.clientY - r.top) / r.height - 0.5) * 2 })
    setActive(true)
  }
  const leave = () => { setV({ x: 0, y: 0 }); setActive(false) }
  const dx = v.x * 6 * amp, dy = v.y * 4 * amp
  const red = 'color-mix(in oklch, var(--destructive) 85%, transparent)'
  const blue = 'color-mix(in oklch, var(--info) 85%, transparent)'
  const tr = reduced ? 'none' : active ? 'text-shadow .06s linear, filter .06s linear' : 'text-shadow .35s ease-out, filter .35s ease-out'

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2" onPointerMove={move} onPointerLeave={leave} onPointerDown={move}>
      <div className="absolute left-2 top-2 z-10">
        <Chip active={amp === 2} onClick={() => setAmp(a => (a === 1 ? 2 : 1))} label="切换色差强度">强度 ×{amp}</Chip>
      </div>
      <div className="flex items-center gap-3">
        <svg aria-hidden width="44" height="44" viewBox="0 0 44 44" className="text-foreground"
          style={{ filter: `drop-shadow(${dx.toFixed(1)}px ${dy.toFixed(1)}px 0 ${red}) drop-shadow(${(-dx).toFixed(1)}px ${(-dy).toFixed(1)}px 0 ${blue})`, transition: tr }}>
          <circle cx="22" cy="22" r="15" fill="none" stroke="currentColor" strokeWidth="5" />
        </svg>
        <span className="text-4xl font-black tracking-tight text-foreground"
          style={{ ...HEAD, textShadow: `${dx.toFixed(1)}px ${dy.toFixed(1)}px 0 ${red}, ${(-dx).toFixed(1)}px ${(-dy).toFixed(1)}px 0 ${blue}`, transition: tr }}>
          CHROMA
        </span>
      </div>
      <span className="text-[11px] text-muted-foreground" style={MONO}>offset {Math.hypot(dx, dy).toFixed(1)}px</span>
      <Tip>指针离中心越远，RGB 通道分离越明显</Tip>
    </div>
  )
}

/* ───────────────────────── 10. Liquid Glass 液态玻璃 ───────────────────────── */
/** 液态玻璃下方的场景（同一份内容渲染两次：底图 + 透镜内被折射的副本） */
function LiquidScene() {
  return (
    <div className="absolute inset-0 bg-background">
      <div className="absolute inset-0"
        style={{
          backgroundImage: [
            'radial-gradient(60px circle at 24% 38%, var(--chart-1), transparent 72%)',
            'radial-gradient(70px circle at 72% 62%, var(--chart-3), transparent 72%)',
            'radial-gradient(50px circle at 52% 20%, var(--chart-5), transparent 72%)',
            'repeating-linear-gradient(115deg, color-mix(in oklch, var(--foreground) 9%, transparent) 0 5px, transparent 5px 16px)'
          ].join(', ')
        }} />
      <div className="absolute inset-x-4 top-8 flex flex-col gap-1 text-foreground" style={HEAD}>
        <span className="text-2xl font-black tracking-tight">Liquid Glass</span>
        <span className="text-sm font-semibold">液态玻璃 · 折射 Refraction</span>
        <span className="flex gap-1.5 pt-1">
          {[1, 2, 4, 6, 7].map(n => <span key={n} className="h-3 w-8 rounded-full" style={{ background: `var(--chart-${n})` }} />)}
        </span>
      </div>
    </div>
  )
}
function LiquidGlassDemo({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const fid = 'c2lg' + useId().replace(/:/g, '')
  const [size, setSize] = useState({ w: 340, h: 208 })
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const [refract, setRefract] = useState(true)
  const [wobble, setWobble] = useState(0)
  const drag = useRef<{ ox: number; oy: number; lx: number; ly: number } | null>(null)
  const settle = useRef(0)
  const LW = 128, LH = 84

  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const ro = new ResizeObserver(([en]) => setSize({ w: en.contentRect.width, h: en.contentRect.height }))
    ro.observe(el)
    return () => { ro.disconnect(); window.clearTimeout(settle.current) }
  }, [])

  const p = pos ?? { x: (size.w - LW) / 2 + 30, y: (size.h - LH) / 2 + 6 }
  const fit = (x: number, y: number) => ({ x: clamp(x, 0, Math.max(0, size.w - LW)), y: clamp(y, 0, Math.max(0, size.h - LH)) })

  const down = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { ox: e.clientX - p.x, oy: e.clientY - p.y, lx: e.clientX, ly: e.clientY }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    setPos(fit(e.clientX - d.ox, e.clientY - d.oy))
    if (!reduced) {
      // 拖动速度越快，液体“晃动”越强；停下后 140ms 回落
      setWobble(clamp(Math.hypot(e.clientX - d.lx, e.clientY - d.ly) * 1.6, 0, 28))
      window.clearTimeout(settle.current)
      settle.current = window.setTimeout(() => setWobble(0), 140)
    }
    d.lx = e.clientX; d.ly = e.clientY
  }
  const up = () => { drag.current = null }
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, [number, number]> = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }
    const s = step[e.key]
    if (!s) return
    e.preventDefault()
    setPos(fit(p.x + s[0], p.y + s[1]))
  }
  const scale = 18 + wobble

  return (
    <div ref={rootRef} className="absolute inset-0 overflow-hidden">
      <svg aria-hidden className="absolute h-0 w-0">
        <filter id={fid} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves={2} seed={7} result="noise" />
          <feGaussianBlur in="noise" stdDeviation={2} result="soft" />
          <feDisplacementMap in="SourceGraphic" in2="soft" scale={scale} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <LiquidScene />
      <div className="absolute left-2 top-2 z-20 flex gap-1">
        <Chip active={refract} onClick={() => setRefract(true)}>SVG 折射</Chip>
        <Chip active={!refract} onClick={() => setRefract(false)}>普通模糊</Chip>
      </div>
      {/* 透镜：裁切一份场景副本，施加位移滤镜 + 放大，再叠高光层 */}
      <div
        role="group" tabIndex={0} aria-label="液态玻璃透镜，拖动或方向键移动"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
        className="absolute z-10 cursor-grab select-none overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{
          left: p.x, top: p.y, width: LW, height: LH, borderRadius: LH / 2, touchAction: 'none',
          boxShadow: '0 10px 28px var(--shade-ink), 0 2px 6px var(--shade-ink)'
        }}
      >
        <div aria-hidden className="absolute"
          style={{
            left: -p.x, top: -p.y, width: size.w, height: size.h,
            filter: refract ? `url(#${fid})` : 'blur(6px)',
            transform: 'scale(1.12)', transformOrigin: `${p.x + LW / 2}px ${p.y + LH / 2}px`
          }}>
          <LiquidScene />
        </div>
        <div aria-hidden className="absolute inset-0" style={{ background: 'color-mix(in oklch, var(--card) 14%, transparent)' }} />
        {/* 高光分层：上缘亮边、下缘反光、内描边 */}
        <div aria-hidden className="absolute inset-0"
          style={{
            borderRadius: 'inherit',
            boxShadow: [
              'inset 0 1.5px 1px color-mix(in oklch, white 75%, transparent)',
              'inset 0 -1.5px 1px color-mix(in oklch, white 30%, transparent)',
              'inset 0 0 0 1px color-mix(in oklch, white 22%, transparent)',
              'inset 0 -12px 20px color-mix(in oklch, black 10%, transparent)'
            ].join(', ')
          }} />
        <div aria-hidden className="absolute inset-x-5 top-1 h-1/3 rounded-full"
          style={{ background: 'linear-gradient(to bottom, color-mix(in oklch, white 45%, transparent), transparent)' }} />
      </div>
      <Tip>拖动玻璃透镜（快速拖会晃动）· 左上切换折射/模糊</Tip>
    </div>
  )
}

/* ───────────────────────── 11. Progressive Blur 渐进式模糊 ───────────────────────── */
type PBMode = 'progressive' | 'single' | 'off'
const PB_LAYERS = 6
function ProgressiveBlurDemo() {
  const listRef = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<PBMode>('progressive')
  const next: Record<PBMode, PBMode> = { progressive: 'single', single: 'off', off: 'progressive' }
  const label: Record<PBMode, string> = { progressive: '渐进 ×6 层', single: '单层 blur', off: '无模糊' }
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const d = e.key === 'ArrowDown' ? 32 : e.key === 'ArrowUp' ? -32 : 0
    if (!d) return
    e.preventDefault()
    listRef.current?.scrollBy({ top: d })
  }
  const step = 100 / PB_LAYERS
  // 多层兄弟遮罩：第 i 层模糊 0.5·2^i px，mask 只露出对应的一段，越往下越模糊
  const layers = Array.from({ length: PB_LAYERS }, (_, i) => {
    const a = i * step, b = (i + 1) * step, c = (i + 2) * step, d = (i + 3) * step
    const mask = i + 3 > PB_LAYERS
      ? `linear-gradient(to bottom, transparent ${a}%, black ${b}%)`
      : `linear-gradient(to bottom, transparent ${a}%, black ${b}%, black ${c}%, transparent ${d}%)`
    return { blur: 0.5 * 2 ** i, mask }
  })
  const names = ['Ada', 'Lin', 'Kai', 'Mia', 'Zoe', 'Ren', 'Yan', 'Leo', 'Ivy', 'Max', 'Sol', 'Uma', 'Joe', 'Fei']

  return (
    <div className="absolute inset-0 flex flex-col">
      <div className="z-20 flex h-8 shrink-0 items-center gap-2 border-b border-border bg-card px-3">
        <span className="text-xs font-semibold text-card-foreground" style={HEAD}>收件箱</span>
        <button type="button" onClick={() => setMode(m => next[m])} aria-label="切换模糊方式"
          className="rounded-md bg-primary px-2 py-0.5 text-[11px] text-primary-foreground">{label[mode]}</button>
      </div>
      <div className="relative min-h-0 flex-1">
        <div ref={listRef} tabIndex={0} aria-label="可滚动消息列表" onKeyDown={key}
          className="absolute inset-0 overflow-y-auto overscroll-contain px-3 pb-16 pt-2 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
          {names.map((n, i) => (
            <div key={n} className="flex items-center gap-2 border-b border-border py-1.5">
              <span className="h-6 w-6 shrink-0 rounded-full" style={{ background: `var(--chart-${(i % 8) + 1})` }} />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-foreground">{n} · 消息 #{i + 1}</div>
                <div className="truncate text-[11px] text-muted-foreground">滚动时底部内容逐渐虚化，而非一刀切</div>
              </div>
            </div>
          ))}
        </div>
        {mode !== 'off' && (
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-20">
            {mode === 'progressive'
              ? layers.map((l, i) => (
                  <div key={i} className="absolute inset-0"
                    style={{ WebkitBackdropFilter: `blur(${l.blur}px)`, backdropFilter: `blur(${l.blur}px)`, WebkitMaskImage: l.mask, maskImage: l.mask }} />
                ))
              : <div className="absolute inset-x-0 bottom-0 h-1/2" style={{ WebkitBackdropFilter: 'blur(8px)', backdropFilter: 'blur(8px)' }} />}
            <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, transparent 40%, color-mix(in oklch, var(--background) 55%, transparent))' }} />
          </div>
        )}
        <Tip>在列表内滚动 · 顶部按钮切换渐进/单层/无</Tip>
      </div>
    </div>
  )
}

/* ───────────────────────── 12. Dot & Grid Pattern 点阵/网格底纹 ───────────────────────── */
function DotGridPatternDemo() {
  const rootRef = useRef<HTMLDivElement>(null)
  const [kind, setKind] = useState<'dot' | 'grid'>('dot')
  const [gap, setGap] = useState(16)
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const el = rootRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    el.style.setProperty('--c2-x', `${e.clientX - r.left}px`)
    el.style.setProperty('--c2-y', `${e.clientY - r.top}px`)
    el.style.setProperty('--c2-o', '1')
  }
  const leave = () => rootRef.current?.style.setProperty('--c2-o', '0')
  const pattern = (c: string) => kind === 'dot'
    ? { backgroundImage: `radial-gradient(${c} 1.2px, transparent 1.7px)`, backgroundSize: `${gap}px ${gap}px` }
    : { backgroundImage: `linear-gradient(to right, ${c} 1px, transparent 1px), linear-gradient(to bottom, ${c} 1px, transparent 1px)`, backgroundSize: `${gap}px ${gap}px` }
  const edge = 'radial-gradient(ellipse 75% 70% at 50% 50%, black 40%, transparent 100%)'
  const spot = 'radial-gradient(90px circle at var(--c2-x) var(--c2-y), black, transparent 100%)'

  return (
    <div ref={rootRef} className="absolute inset-0 bg-background" style={vars({ '--c2-x': '50%', '--c2-y': '50%', '--c2-o': 0 })}
      onPointerMove={move} onPointerLeave={leave} onPointerDown={move}>
      {/* 底纹基础层：四周淡出 */}
      <div aria-hidden className="absolute inset-0"
        style={{ ...pattern('color-mix(in oklch, var(--foreground) 22%, transparent)'), WebkitMaskImage: edge, maskImage: edge }} />
      {/* 聚光层：同一底纹用主色绘制，只在指针附近露出 */}
      <div aria-hidden className="absolute inset-0"
        style={{ ...pattern('var(--primary)'), WebkitMaskImage: spot, maskImage: spot, opacity: 'var(--c2-o)', transition: 'opacity .25s' }} />
      <div className="absolute left-2 top-2 z-10 flex gap-1">
        <Chip active={kind === 'dot'} onClick={() => setKind('dot')}>点阵</Chip>
        <Chip active={kind === 'grid'} onClick={() => setKind('grid')}>网格</Chip>
        <Chip active={false} onClick={() => setGap(g => (g === 16 ? 24 : 16))} label="切换底纹间距">{gap}px</Chip>
      </div>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span className="rounded-md border border-border bg-card px-3 py-1.5 text-sm font-semibold text-card-foreground shadow-sm" style={HEAD}>Hero 背景底纹</span>
      </div>
      <Tip>移动指针点亮底纹 · 左上切换点阵/网格与间距</Tip>
    </div>
  )
}

/* ───────────────────────── 13. Border Beam 边框流光 ───────────────────────── */
const BEAM_SPEEDS = [{ x: 1, dur: '6s' }, { x: 2, dur: '3s' }, { x: 4, dur: '1.5s' }]
/** 光束：头部亮、尾部渐隐；offset-rotate: auto 让 +x 方向始终朝向前进方向 */
const BEAM_BG = 'linear-gradient(to left, var(--primary), color-mix(in oklch, var(--brand) 70%, transparent) 35%, transparent)'
function BorderBeamDemo({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const inView = useInView(rootRef)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [step, setStep] = useState(1)
  const running = !reduced && playing && inView
  const B = 2

  const beam = (extra: string, at: number) => (
    <span aria-hidden
      className={`pointer-events-none absolute left-0 top-0 h-3 w-20 opacity-90 group-hover:opacity-100 c2-beam ${extra} ${running ? '' : 'c2-paused'}`}
      style={{
        ...vars({ '--c2-dur': BEAM_SPEEDS[speed].dur }),
        background: BEAM_BG, borderRadius: 9999,
        // 减少动效：去掉动画，用离散的 offset-distance 静止定位
        ...(reduced ? { animation: 'none', offsetDistance: `${(at % 100).toFixed(1)}%` } : null)
      }} />
  )

  return (
    <div ref={rootRef} className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4">
      <div className="group relative h-24 w-[min(100%,260px)] overflow-hidden" style={{ borderRadius: 'var(--radius)', background: 'var(--border)' }}>
        {/* 不支持 offset-path rect() 时的静态渐变描边 */}
        <span aria-hidden className="c2-beam-fallback absolute inset-0"
          style={{ background: 'linear-gradient(120deg, var(--border), var(--primary), var(--brand), var(--border))' }} />
        {/* 两道光束沿圆角矩形边框路径运行，被内层卡片遮住后只在 2px 缝隙露出 */}
        {beam('', step * 12.5)}
        {beam('c2-beam-b', step * 12.5 + 50)}
        <div className="absolute flex flex-col justify-center gap-1.5 bg-card px-3 text-card-foreground"
          style={{ inset: B, borderRadius: `calc(var(--radius) - ${B}px)` }}>
          <span className="text-sm font-semibold" style={HEAD}>AI 正在生成…</span>
          <span className="h-1.5 w-3/4 rounded-full bg-muted" />
          <span className="h-1.5 w-1/2 rounded-full bg-muted" />
        </div>
      </div>
      <div className="flex gap-1.5">
        {reduced ? (
          <button type="button" onClick={() => setStep(v => (v + 1) % 8)} aria-label="光束沿边框步进八分之一圈"
            className="rounded-md bg-primary px-2 py-0.5 text-[11px] text-primary-foreground">步进 1/8 圈</button>
        ) : (
          <button type="button" onClick={() => setPlaying(v => !v)} aria-pressed={playing} aria-label={playing ? '暂停流光' : '播放流光'}
            className="rounded-md bg-primary px-2 py-0.5 text-[11px] text-primary-foreground">{playing ? '暂停' : '播放'}</button>
        )}
        {!reduced && BEAM_SPEEDS.map((s, i) => (
          <Chip key={s.x} active={speed === i} onClick={() => setSpeed(i)} label={`速度 ${s.x} 倍`}>{s.x}×</Chip>
        ))}
      </div>
      <Tip>{reduced ? '减少动效：点击沿边框步进光束' : '点击暂停/切换速度 · 悬停增亮'}</Tip>
    </div>
  )
}

export const DEMOS_CAT2: DemoMap = {
  'glow': GlowDemo,
  'inner-shadow': InnerShadowDemo,
  'layered-shadow': LayeredShadowDemo,
  'ambient-shadow': AmbientShadowDemo,
  'backdrop-blur': BackdropBlurDemo,
  'spotlight': SpotlightDemo,
  'gradient-border': GradientBorderDemo,
  'specular-highlight': SpecularHighlightDemo,
  'chromatic-aberration': ChromaticAberrationDemo,
  'liquid-glass': LiquidGlassDemo,
  'progressive-blur': ProgressiveBlurDemo,
  'dot-grid-pattern': DotGridPatternDemo,
  'border-beam': BorderBeamDemo
}
