import {
  useId, useLayoutEffect, useRef, useState,
  type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent,
  type ReactNode, type RefObject
} from 'react'
import { springStep, useInView, useRaf } from '../kit'
import type { DemoMap, DemoProps } from '../types'
import './cat1-style.css'

// 视觉风格 · Visual Style —— 11 个可交互微型 Demo（舞台约 100% × 208px）

/* ───────────────────────── 本文件内的小工具 ───────────────────────── */

type Pt = { x: number; y: number }
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const MONO: CSSProperties = { fontFamily: 'var(--typo-mono)' }
const HEAD: CSSProperties = { fontFamily: 'var(--typo-heading)' }

/** SVG id：useId 可能含冒号或书名号，url(#id) 中需去掉 */
function useSvgId(prefix: string) {
  return `c1-${prefix}-${useId().replace(/[^\w-]/g, '')}`
}

/** 舞台底部的极小玩法提示 */
function Tip({ children, solid = false }: { children: ReactNode; solid?: boolean }) {
  return (
    <p className={`pointer-events-none absolute bottom-1.5 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] leading-tight text-muted-foreground ${solid ? 'bg-background/80' : ''}`}>
      {children}
    </p>
  )
}

/** 紧凑滑块（原生 range：外壳快捷键会忽略 INPUT 内的按键） */
function Slider({ label, value, min, max, step, onChange, format }: {
  label: string; value: number; min: number; max: number; step: number
  onChange: (v: number) => void; format: (v: number) => string
}) {
  return (
    <label className="flex min-w-0 flex-1 items-center gap-1.5 text-[11px] text-muted-foreground">
      <span className="shrink-0">{label}</span>
      <input
        type="range" min={min} max={max} step={step} value={value} aria-label={label}
        onChange={e => onChange(Number(e.target.value))}
        className="h-4 min-w-0 flex-1 cursor-pointer"
        style={{ accentColor: 'var(--primary)', touchAction: 'none' }}
      />
      <span className="w-9 shrink-0 text-right tabular-nums text-foreground" style={MONO}>{format(value)}</span>
    </label>
  )
}

/** 小号切换按钮 */
function Toggle({ on, onClick, children, label }: { on: boolean; onClick: () => void; children: ReactNode; label?: string }) {
  return (
    <button
      type="button" aria-pressed={on} aria-label={label} onClick={onClick}
      className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[11px] leading-tight transition-colors ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background/80 text-muted-foreground hover:text-foreground'}`}
    >{children}</button>
  )
}

/**
 * 指针拖动（pointer capture，触控可用）。返回相对 area 的 0~1 坐标。
 * jump=true 时按下即跳到指针处；否则保留抓取偏移。
 */
function useDrag(areaRef: RefObject<HTMLElement | null>, get: () => Pt, set: (p: Pt) => void, jump = false) {
  const grab = useRef<Pt | null>(null)
  const [dragging, setDragging] = useState(false)
  const rel = (e: ReactPointerEvent<HTMLElement>): Pt => {
    const r = areaRef.current?.getBoundingClientRect()
    if (!r || !r.width || !r.height) return get()
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }
  }
  const stop = () => { grab.current = null; setDragging(false) }
  const end = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    stop()
  }
  const bind = {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      if (e.button !== 0) return
      e.currentTarget.setPointerCapture(e.pointerId)
      const p = rel(e), c = get()
      grab.current = jump ? { x: 0, y: 0 } : { x: p.x - c.x, y: p.y - c.y }
      if (jump) set(p)
      setDragging(true)
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      const g = grab.current
      if (!g) return
      const p = rel(e)
      set({ x: p.x - g.x, y: p.y - g.y })
    },
    onPointerUp: end,
    onPointerCancel: end,
    onLostPointerCapture: stop
  }
  return { dragging, bind }
}

/** 方向键微调二维位置；已消费按键调用 preventDefault，避免触发外壳快捷键 */
function nudge(e: ReactKeyboardEvent, p: Pt, set: (p: Pt) => void, step = 0.04) {
  const dir: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
  const v = dir[e.key]
  if (!v) return
  e.preventDefault()
  set({ x: p.x + v[0] * step, y: p.y + v[1] * step })
}

/* ───────────────────────── 1. 便当网格 Bento Grid ───────────────────────── */

type BentoTile = { id: string; label: string; value: string; color: string; spark: number[] }
const BENTO: BentoTile[] = [
  { id: 'rev', label: '营收', value: '¥128k', color: 'var(--chart-1)', spark: [4, 6, 5, 8, 7, 10, 9, 13] },
  { id: 'users', label: '活跃用户', value: '8,420', color: 'var(--chart-3)', spark: [6, 5, 7, 7, 9, 8, 11, 12] },
  { id: 'nps', label: 'NPS', value: '72', color: 'var(--chart-2)', spark: [9, 8, 9, 10, 9, 11, 12, 12] },
  { id: 'up', label: '可用率', value: '99.9%', color: 'var(--chart-4)', spark: [10, 10, 9, 10, 10, 10, 9, 10] },
  { id: 'ship', label: '本周发布', value: '14 次', color: 'var(--chart-5)', spark: [2, 4, 3, 6, 5, 7, 6, 9] }
]
/** 槽位尺寸：主卡 2×2、宽卡 2×1、两个小格、底部通栏 4×1 */
const BENTO_SLOTS = ['col-span-2 row-span-2', 'col-span-2', '', '', 'col-span-4']

function Sparkline({ data, className = '' }: { data: number[]; className?: string }) {
  const max = Math.max(...data), min = Math.min(...data)
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * 100},${30 - ((v - min) / (max - min || 1)) * 26 - 2}`).join(' ')
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className={className} aria-hidden>
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  )
}

function BentoGrid({ reduced }: DemoProps) {
  const [order, setOrder] = useState(() => BENTO.map(t => t.id))
  const els = useRef(new Map<string, HTMLElement>())
  const before = useRef<Map<string, DOMRect> | null>(null)

  // FLIP：重排后把每块从旧位置/尺寸补间到新位置
  useLayoutEffect(() => {
    const prev = before.current
    before.current = null
    if (!prev || reduced) return
    els.current.forEach((el, id) => {
      const a = prev.get(id)
      const b = el.getBoundingClientRect()
      if (!a || !b.width || !b.height) return
      const dx = a.left - b.left, dy = a.top - b.top, sx = a.width / b.width, sy = a.height / b.height
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return
      el.animate(
        [{ transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` }, { transformOrigin: '0 0', transform: 'none' }],
        { duration: 420, easing: 'cubic-bezier(0.2, 0, 0, 1)' }
      )
    })
  }, [order, reduced])

  const promote = (id: string) => {
    const i = order.indexOf(id)
    if (i <= 0) return
    const snap = new Map<string, DOMRect>()
    els.current.forEach((el, k) => snap.set(k, el.getBoundingClientRect()))
    before.current = snap
    setOrder(o => { const n = [...o]; [n[0], n[i]] = [n[i], n[0]]; return n })
  }

  return (
    <div className="absolute inset-0 bg-surface-sunken">
      <div className="absolute inset-x-2 top-2 bottom-6 grid grid-cols-4 grid-rows-3 gap-1.5">
        {order.map((id, slot) => {
          const t = BENTO.find(b => b.id === id)!
          const hero = slot === 0
          return (
            <button
              key={id} type="button" onClick={() => promote(id)}
              aria-label={hero ? `${t.label}（主卡）` : `把 ${t.label} 放大为主卡`}
              ref={el => { if (el) els.current.set(id, el); else els.current.delete(id) }}
              className={`${BENTO_SLOTS[slot]} relative flex min-h-0 min-w-0 flex-col justify-between overflow-hidden rounded-lg border p-1.5 text-left transition-shadow ${hero ? 'border-transparent bg-primary text-primary-foreground shadow-md' : 'border-border bg-card text-foreground hover:shadow-md'}`}
            >
              <span className="flex items-center gap-1 truncate text-[10px] leading-none opacity-80">
                <i className="inline-block size-1.5 shrink-0 rounded-full" style={{ background: hero ? 'currentColor' : t.color }} />
                {t.label}
              </span>
              {(hero || slot === 4 || slot === 1) && (
                <Sparkline data={t.spark} className={`min-h-0 w-full flex-1 ${hero ? 'my-1' : 'my-0.5'}`} />
              )}
              <span className={`truncate font-semibold leading-none ${hero ? 'text-xl' : 'text-xs'}`} style={HEAD}>{t.value}</span>
            </button>
          )
        })}
      </div>
      <Tip>点击任一格子，把它升为 2×2 主卡</Tip>
    </div>
  )
}

/* ───────────────────────── 2. 玻璃拟态 Glassmorphism ───────────────────────── */

function Glassmorphism() {
  const area = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<Pt>({ x: 0.5, y: 0.4 })
  const [blur, setBlur] = useState(14)
  const [glass, setGlass] = useState(true)
  const place = (p: Pt) => setPos({ x: clamp(p.x, 0.24, 0.76), y: clamp(p.y, 0.22, 0.54) })
  const { dragging, bind } = useDrag(area, () => pos, place)

  const surface: CSSProperties = glass
    ? {
        background: `linear-gradient(135deg, color-mix(in oklch, white 22%, transparent), transparent 60%), color-mix(in oklch, var(--card) 32%, transparent)`,
        backdropFilter: `blur(${blur}px) saturate(1.5)`,
        WebkitBackdropFilter: `blur(${blur}px) saturate(1.5)`,
        border: '1px solid color-mix(in oklch, white 38%, transparent)',
        boxShadow: 'inset 0 1px 0 color-mix(in oklch, white 50%, transparent), 0 10px 28px color-mix(in oklch, black 22%, transparent)'
      }
    : { background: 'color-mix(in oklch, var(--card) 32%, transparent)', border: '1px solid var(--border)' }

  return (
    <div ref={area} className="absolute inset-0 overflow-hidden bg-background">
      {/* 可被“磨砂”的锐利背景 */}
      <div className="absolute left-[8%] top-[8%] h-[84px] w-[84px] rounded-full" style={{ background: 'var(--chart-1)' }} />
      <div className="absolute right-[10%] top-[14%] h-[64px] w-[64px] rotate-12 rounded-lg" style={{ background: 'var(--chart-2)' }} />
      <div className="absolute top-[42%] left-[42%] h-[60px] w-[60px] rounded-full" style={{ border: '12px solid var(--chart-4)' }} />
      <div className="absolute left-0 right-0 top-[20%] text-center text-5xl font-black tracking-tight" style={{ ...HEAD, color: 'color-mix(in oklch, var(--foreground) 22%, transparent)' }}>GLASS</div>

      <div
        {...bind}
        tabIndex={0} role="group" aria-roledescription="可拖动卡片" aria-label="玻璃卡片：拖动或用方向键移动"
        onKeyDown={e => nudge(e, pos, place)}
        className={`absolute flex h-[84px] w-[46%] max-w-[190px] -translate-x-1/2 -translate-y-1/2 select-none flex-col justify-between rounded-lg p-2.5 text-foreground ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{ left: `${pos.x * 100}%`, top: `${pos.y * 100}%`, touchAction: 'none', ...surface }}
      >
        <span className="text-xs font-semibold" style={HEAD}>{glass ? 'Frosted' : 'Plain'}</span>
        <span className="text-[10px] text-muted-foreground" style={MONO}>{glass ? `blur(${blur}px) saturate(1.5)` : 'no backdrop-filter'}</span>
      </div>

      <div className="absolute inset-x-2 bottom-6 z-10 flex items-center gap-2 rounded-md bg-background/70 px-2 py-1">
        <Slider label="blur" value={blur} min={0} max={28} step={1} onChange={setBlur} format={v => `${v}px`} />
        <Toggle on={glass} onClick={() => setGlass(g => !g)} label="切换玻璃效果">玻璃</Toggle>
      </div>
      <Tip solid>拖动卡片划过色块 · 滑块调 blur</Tip>
    </div>
  )
}

/* ───────────────────────── 3. 新拟物化 Neumorphism ───────────────────────── */

const NEU_ICONS: { label: string; d: string }[] = [
  { label: '播放', d: 'M8 5.5v13l11-6.5z' },
  { label: '收藏', d: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z' },
  { label: '提醒', d: 'M6 16h12l-1.5-2V10a4.5 4.5 0 0 0-9 0v4zM10 19a2 2 0 0 0 4 0' }
]

function Neumorphism({ reduced }: DemoProps) {
  const [depth, setDepth] = useState(6)
  const [on, setOn] = useState([true, false, false])
  const [sw, setSw] = useState(false)
  const d = depth
  const raised = `${d}px ${d}px ${d * 2}px var(--c1-neu-lo), -${d}px -${d}px ${d * 2}px var(--c1-neu-hi)`
  const pressed = `inset ${d * 0.6}px ${d * 0.6}px ${d * 1.2}px var(--c1-neu-lo), inset -${d * 0.6}px -${d * 0.6}px ${d * 1.2}px var(--c1-neu-hi)`
  const ease = reduced ? 'none' : 'box-shadow 220ms cubic-bezier(0.2, 0, 0, 1), color 220ms'

  return (
    <div className="c1-neu absolute inset-0 flex flex-col items-center justify-center gap-4 pb-10">
      <div className="flex gap-4">
        {NEU_ICONS.map((ic, i) => (
          <button
            key={ic.label} type="button" aria-label={ic.label} aria-pressed={on[i]}
            onClick={() => setOn(o => o.map((v, j) => (j === i ? !v : v)))}
            className="grid h-12 w-12 place-items-center rounded-full"
            style={{ background: 'var(--c1-neu-base)', boxShadow: on[i] ? pressed : raised, color: on[i] ? 'var(--primary)' : 'var(--muted-foreground)', transition: ease }}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
              <path d={ic.d} fill={i === 0 ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" />
            </svg>
          </button>
        ))}
      </div>
      <button
        type="button" role="switch" aria-checked={sw} aria-label="新拟物开关" onClick={() => setSw(s => !s)}
        className="relative h-8 w-[76px] rounded-full"
        style={{ background: 'var(--c1-neu-base)', boxShadow: pressed, transition: ease }}
      >
        <span
          className="absolute left-1 top-1 h-6 w-6 rounded-full"
          style={{
            background: sw ? 'var(--primary)' : 'var(--c1-neu-base)', boxShadow: raised,
            transform: `translateX(${sw ? 44 : 0}px)`,
            transition: reduced ? 'none' : 'transform 260ms cubic-bezier(0.34, 1.4, 0.64, 1), background-color 200ms'
          }}
        />
      </button>
      <div className="absolute inset-x-4 bottom-6 flex">
        <Slider label="深度" value={depth} min={2} max={12} step={1} onChange={setDepth} format={v => `${v}px`} />
      </div>
      <Tip>点击按钮在凸起 / 内凹间切换 · 滑块调阴影距离</Tip>
    </div>
  )
}

/* ───────────────────────── 4. 黏土拟态 Claymorphism ───────────────────────── */

function ClayBlob({ reduced, color, radius, size, label }: { reduced: boolean; color: string; radius: string; size: number; label: string }) {
  const el = useRef<HTMLButtonElement>(null)
  const st = useRef({ s: 0, v: 0 })
  const holding = useRef(false) // rAF 读取 ref，避免与 setState 之间的旧闭包竞态
  const [held, setHeld] = useState(false)
  const [running, setRunning] = useState(false)

  const paint = () => {
    const s = st.current.s
    if (el.current) el.current.style.transform = `translateY(${s * 6}px) scale(${1 + 0.14 * s}, ${1 - 0.2 * s})`
  }
  // 按住：缓慢压扁；松开：低阻尼弹簧回弹（果冻感）。仅在交互期间运行 rAF
  useRaf(dt => {
    const o = st.current
    if (holding.current) { o.s = Math.min(1, o.s + dt / 650); o.v = 0 }
    else {
      const [x, v] = springStep(o.s, o.v, 0, dt, 520, 9)
      o.s = x; o.v = v
      if (Math.abs(x) < 0.002 && Math.abs(v) < 0.02) { o.s = 0; o.v = 0; setRunning(false) }
    }
    paint()
  }, running)

  const down = () => {
    holding.current = true
    setHeld(true)
    if (reduced) { st.current.s = 1; paint() } else setRunning(true)
  }
  const up = () => {
    if (!holding.current) return
    holding.current = false
    setHeld(false)
    if (reduced) { st.current = { s: 0, v: 0 }; paint() }
  }

  return (
    <button
      ref={el} type="button" aria-label={`${label}：按住压扁，松开回弹`}
      onPointerDown={e => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); down() }}
      onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}
      onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) down() } }}
      onKeyUp={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); up() } }}
      className="grid shrink-0 select-none place-items-center text-[11px] font-semibold text-foreground"
      style={{
        width: size, height: size, borderRadius: radius, touchAction: 'none', transformOrigin: '50% 100%',
        background: `color-mix(in oklch, ${color} 55%, var(--background))`,
        boxShadow: `0 14px 22px -8px var(--c1-clay-drop), inset -6px -8px 14px color-mix(in oklch, black ${held ? 26 : 16}%, transparent), inset 6px 8px 14px color-mix(in oklch, white ${held ? 30 : 48}%, transparent)`,
        ...HEAD
      }}
    >{label}</button>
  )
}

function Claymorphism({ reduced }: DemoProps) {
  return (
    <div className="c1-clay absolute inset-0 flex items-center justify-center gap-4 pb-6">
      <ClayBlob reduced={reduced} color="var(--chart-1)" radius="999px" size={62} label="Play" />
      <ClayBlob reduced={reduced} color="var(--chart-4)" radius="28px" size={78} label="Clay" />
      <ClayBlob reduced={reduced} color="var(--chart-3)" radius="40% 60% 55% 45% / 50% 45% 55% 50%" size={58} label="Pop" />
      <Tip>按住任一黏土块压扁，松开看它回弹</Tip>
    </div>
  )
}

/* ───────────────────────── 5. 新粗野主义 Neo-Brutalism ───────────────────────── */

const HARD = (d: number) => `${d}px ${d}px 0 var(--foreground)`

function NeoBrutalism() {
  const [count, setCount] = useState(0)
  const [tags, setTags] = useState([true, false, false])
  const [press, setPress] = useState(false)
  const TAGS = ['NEW', 'HOT', 'SALE']

  return (
    <div className="absolute inset-0 flex items-center justify-center pb-6" style={{ background: 'color-mix(in oklch, var(--chart-6) 20%, var(--background))' }}>
      <div
        className="relative w-[78%] max-w-[300px] rounded-md border-2 border-foreground text-foreground"
        style={{ background: 'color-mix(in oklch, var(--chart-2) 38%, var(--background))', boxShadow: HARD(5) }}
      >
        <div className="flex items-center justify-between border-b-2 border-foreground bg-foreground px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-background" style={MONO}>
          <span>Neo/Brutal</span><span>★ v2</span>
        </div>
        <div className="flex items-center gap-2 p-2.5">
          <button
            type="button" onClick={() => setCount(c => c + 1)}
            onPointerDown={() => setPress(true)} onPointerUp={() => setPress(false)} onPointerLeave={() => setPress(false)} onPointerCancel={() => setPress(false)}
            className="rounded-md border-2 border-foreground px-3 py-1.5 text-sm font-black uppercase"
            style={{
              ...HEAD, background: 'var(--chart-4)', color: 'var(--background)',
              boxShadow: press ? 'none' : HARD(4), transform: press ? 'translate(4px, 4px)' : 'none'
            }}
          >Push me</button>
          <div className="flex flex-wrap gap-1.5">
            {TAGS.map((t, i) => (
              <button
                key={t} type="button" aria-pressed={tags[i]} onClick={() => setTags(s => s.map((v, j) => (j === i ? !v : v)))}
                className="rounded-md border-2 border-foreground px-1.5 text-[10px] font-bold"
                style={{
                  ...MONO,
                  background: tags[i] ? 'var(--chart-3)' : 'var(--background)', color: tags[i] ? 'var(--background)' : 'var(--foreground)',
                  boxShadow: tags[i] ? 'none' : HARD(2), transform: tags[i] ? 'translate(2px, 2px)' : 'none'
                }}
              >{t}</button>
            ))}
          </div>
        </div>
        <span
          key={count} aria-live="polite"
          className={`absolute -right-3 -top-4 grid h-10 w-10 place-items-center rounded-full border-2 border-foreground text-sm font-black ${count ? 'c1-pop' : ''}`}
          style={{ ...MONO, background: 'var(--chart-5)', color: 'var(--background)', transform: 'rotate(-6deg)', boxShadow: HARD(2) }}
        >{count}</span>
      </div>
      <Tip solid>点 Push me 看硬阴影被“按回去” · 标签可切换</Tip>
    </div>
  )
}

/* ───────────────────────── 6. 网格渐变 Mesh Gradient ───────────────────────── */

const MESH_COLORS = ['var(--chart-1)', 'var(--chart-4)', 'var(--chart-2)', 'var(--chart-3)']

function MeshHandle({ area, p, color, index, onMove }: { area: RefObject<HTMLDivElement | null>; p: Pt; color: string; index: number; onMove: (p: Pt) => void }) {
  const { dragging, bind } = useDrag(area, () => p, onMove)
  return (
    <span
      {...bind}
      tabIndex={0} role="group" aria-roledescription="可拖动控制点" aria-label={`色点 ${index + 1}：拖动或用方向键移动`}
      onKeyDown={e => nudge(e, p, onMove)}
      className={`absolute z-10 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background shadow-md ${dragging ? 'scale-110 cursor-grabbing' : 'cursor-grab'}`}
      style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, background: color, touchAction: 'none' }}
    />
  )
}

function MeshGradient() {
  const area = useRef<HTMLDivElement>(null)
  const [pts, setPts] = useState<Pt[]>([{ x: 0.16, y: 0.22 }, { x: 0.84, y: 0.2 }, { x: 0.78, y: 0.68 }, { x: 0.22, y: 0.64 }])
  const [spread, setSpread] = useState(62)
  const [show, setShow] = useState(true)
  const move = (i: number) => (p: Pt) => setPts(ps => ps.map((q, j) => (j === i ? { x: clamp(p.x, 0.04, 0.96), y: clamp(p.y, 0.06, 0.7) } : q)))
  const bg = pts.map((p, i) => `radial-gradient(circle at ${(p.x * 100).toFixed(1)}% ${(p.y * 100).toFixed(1)}%, ${MESH_COLORS[i]} 0%, transparent ${spread}%)`).join(', ')

  return (
    <div ref={area} className="absolute inset-0 overflow-hidden" style={{ backgroundColor: 'color-mix(in oklch, var(--chart-7) 45%, var(--background))', backgroundImage: bg }}>
      {show && pts.map((p, i) => <MeshHandle key={i} area={area} p={p} color={MESH_COLORS[i]} index={i} onMove={move(i)} />)}
      <div className="absolute left-2 right-2 bottom-6 z-20 flex items-center gap-2 rounded-md bg-background/70 px-2 py-1">
        <Slider label="融合" value={spread} min={30} max={95} step={1} onChange={setSpread} format={v => `${v}%`} />
        <Toggle on={show} onClick={() => setShow(s => !s)} label="显示控制点">控制点</Toggle>
      </div>
      <Tip solid>拖动 4 个色点重塑渐变 · 滑块调融合半径</Tip>
    </div>
  )
}

/* ───────────────────────── 7. 极光渐变 Aurora Gradient ───────────────────────── */

const AURORA = [
  { color: 'var(--chart-3)', cls: 'c1-aurora-a', depth: 22, top: '-18%' },
  { color: 'var(--chart-1)', cls: 'c1-aurora-b', depth: 40, top: '4%' },
  { color: 'var(--chart-4)', cls: 'c1-aurora-c', depth: 64, top: '26%' }
]

function AuroraGradient({ reduced }: DemoProps) {
  const root = useRef<HTMLDivElement>(null)
  const inView = useInView(root, { threshold: 0.05 })
  const [paused, setPaused] = useState(false)
  const run = inView && !paused && !reduced

  // 指针视差：只写 CSS 变量，不触发 React 重渲染
  const setVar = (x: number, y: number) => {
    root.current?.style.setProperty('--c1-px', x.toFixed(3))
    root.current?.style.setProperty('--c1-py', y.toFixed(3))
  }

  return (
    <div
      ref={root}
      className="absolute inset-0 overflow-hidden"
      style={{ background: 'color-mix(in oklch, var(--background) 82%, var(--chart-7))' }}
      onPointerMove={e => {
        const r = e.currentTarget.getBoundingClientRect()
        setVar((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5)
      }}
      onPointerLeave={() => setVar(0, 0)}
    >
      {AURORA.map(b => (
        <div
          key={b.cls} className="absolute inset-0"
          style={{
            transform: `translate3d(calc(var(--c1-px, 0) * ${b.depth}px), calc(var(--c1-py, 0) * ${b.depth / 2}px), 0)`,
            transition: reduced ? 'none' : 'transform 700ms cubic-bezier(0.2, 0, 0, 1)'
          }}
        >
          <div
            className={`c1-aurora-band ${b.cls}`}
            style={{
              top: b.top,
              background: `radial-gradient(ellipse 50% 38% at 50% 50%, color-mix(in oklch, ${b.color} 72%, transparent), transparent 72%)`,
              animationPlayState: run ? 'running' : 'paused',
              animationName: reduced ? 'none' : undefined
            }}
          />
        </div>
      ))}
      {/* 极光“光幕”竖向细纹 */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: 'repeating-linear-gradient(90deg, color-mix(in oklch, white 7%, transparent) 0 2px, transparent 2px 9px)',
          maskImage: 'linear-gradient(to bottom, var(--foreground), transparent 70%)',
          WebkitMaskImage: 'linear-gradient(to bottom, var(--foreground), transparent 70%)'
        }}
      />
      <div className="absolute inset-x-0 top-[34%] flex flex-col items-center gap-1.5 px-4">
        <span className="text-base font-semibold text-foreground" style={HEAD}>Ask anything</span>
        <span className="w-full max-w-[220px] rounded-full border border-border bg-background/60 px-3 py-1 text-[11px] text-muted-foreground backdrop-blur-sm">描述你想要的…</span>
      </div>
      <div className="absolute left-2 top-2 z-10">
        <Toggle on={!paused && !reduced} onClick={() => setPaused(p => !p)} label={paused ? '播放极光' : '暂停极光'}>{reduced ? '静止' : paused ? '▶ 播放' : 'Ⅱ 暂停'}</Toggle>
      </div>
      <Tip solid>在舞台内移动指针，色带随视差漂移</Tip>
    </div>
  )
}

/* ───────────────────────── 8. 胶片颗粒 Film Grain ───────────────────────── */

function FilmGrain({ reduced }: DemoProps) {
  const fid = useSvgId('grain')
  const root = useRef<HTMLDivElement>(null)
  const inView = useInView(root, { threshold: 0.05 })
  const [amt, setAmt] = useState(0.45)
  const [freq, setFreq] = useState(0.85)
  const [live, setLive] = useState(true)
  const run = inView && live && !reduced

  return (
    <div
      ref={root} className="absolute inset-0 overflow-hidden"
      style={{ background: 'linear-gradient(160deg, var(--chart-1), var(--chart-4) 55%, var(--chart-2))' }}
    >
      {/* 文字取 --background：浅色主题 chart 明度≈0.54 配浅字，深色主题 chart 明度≈0.74 配深字，两种模式都清晰 */}
      <div className="absolute inset-x-0 top-[22%] text-center" style={HEAD}>
        <div className="text-3xl font-black tracking-tight" style={{ color: 'var(--background)' }}>Analog</div>
        <div className="text-[11px]" style={{ ...MONO, color: 'color-mix(in oklch, var(--background) 82%, transparent)' }}>ISO 1600 · 35mm</div>
      </div>
      {/* feTurbulence 噪声层：比舞台大一倍，仅平移 transform 实现逐帧颗粒 */}
      <svg
        aria-hidden
        className={`pointer-events-none absolute ${reduced ? '' : 'c1-grain'}`}
        style={{ left: '-50%', top: '-50%', width: '200%', height: '200%', opacity: amt, mixBlendMode: 'overlay', animationPlayState: run ? 'running' : 'paused' }}
      >
        <filter id={fid} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency={freq} numOctaves={2} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${fid})`} />
      </svg>
      <div className="absolute inset-x-2 bottom-6 z-10 flex flex-col gap-0.5 rounded-md bg-background/75 px-2 py-1">
        <div className="flex items-center gap-2">
          <Slider label="强度" value={amt} min={0} max={1} step={0.01} onChange={setAmt} format={v => `${Math.round(v * 100)}%`} />
          <Toggle on={live && !reduced} onClick={() => setLive(l => !l)} label="动态颗粒">{reduced ? '静帧' : '动态'}</Toggle>
        </div>
        <Slider label="粒度" value={freq} min={0.3} max={1.6} step={0.05} onChange={setFreq} format={v => v.toFixed(2)} />
      </div>
      <Tip solid>拖动滑块调颗粒强度与粒度</Tip>
    </div>
  )
}

/* ───────────────────────── 9. 半调 Halftone ───────────────────────── */

const HALFTONE_LAYERS = 7

function Halftone() {
  const area = useRef<HTMLDivElement>(null)
  const [cell, setCell] = useState(10)
  const [c, setC] = useState<Pt>({ x: 0.36, y: 0.42 })
  const [raw, setRaw] = useState(false)
  const place = (p: Pt) => setC({ x: clamp(p.x, 0, 1), y: clamp(p.y, 0, 1) })
  const { dragging, bind } = useDrag(area, () => c, place, true)
  const at = `${(c.x * 100).toFixed(1)}% ${(c.y * 100).toFixed(1)}%`

  // 多层同网格点阵：越靠近中心的层网点越大、遮罩半径越小，叠加出“网点大小随明暗变化”
  const layers = Array.from({ length: HALFTONE_LAYERS }, (_, i) => {
    const r = cell * 0.5 * (1 - i / HALFTONE_LAYERS)
    const R = 22 + i * 30
    // 遮罩只读取 alpha，颜色本身无意义
    const mask = `radial-gradient(circle at ${at}, var(--foreground) ${R}px, transparent ${R + 12}px)`
    return (
      <div
        key={i} className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `radial-gradient(circle at 50% 50%, var(--primary) ${r.toFixed(2)}px, transparent ${(r + 0.75).toFixed(2)}px)`,
          backgroundSize: `${cell}px ${cell}px`,
          maskImage: mask, WebkitMaskImage: mask
        }}
      />
    )
  })

  return (
    <div className="absolute inset-0 overflow-hidden bg-card">
      <div
        ref={area} {...bind}
        tabIndex={0} role="group" aria-roledescription="可拖动光点" aria-label="半调中心：拖动或用方向键移动"
        onKeyDown={e => nudge(e, c, place)}
        className={`absolute inset-0 ${dragging ? 'cursor-grabbing' : 'cursor-crosshair'}`}
        style={{ touchAction: 'none' }}
      >
        {raw
          ? <div className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(circle at ${at}, var(--primary) 22px, transparent ${22 + HALFTONE_LAYERS * 30}px)` }} />
          : layers}
        <span
          className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background ring-2 ring-ring"
          style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%` }}
        />
      </div>
      <div className="absolute inset-x-2 bottom-6 z-10 flex items-center gap-2 rounded-md bg-background/75 px-2 py-1">
        <Slider label="网点" value={cell} min={6} max={18} step={1} onChange={setCell} format={v => `${v}px`} />
        <Toggle on={raw} onClick={() => setRaw(v => !v)} label="显示连续色调原图">原图</Toggle>
      </div>
      <Tip solid>拖动舞台移动明暗中心 · 滑块调网点大小</Tip>
    </div>
  )
}

/* ───────────────────────── 10. 双色调 Duotone ───────────────────────── */

const DUO_PAIRS = [
  { name: '品牌', lo: 'color-mix(in oklch, var(--primary) 62%, black)', hi: 'color-mix(in oklch, var(--chart-2) 42%, white)' },
  { name: '霓虹', lo: 'color-mix(in oklch, var(--chart-4) 60%, black)', hi: 'color-mix(in oklch, var(--chart-6) 40%, white)' },
  { name: '冷调', lo: 'color-mix(in oklch, var(--chart-7) 58%, black)', hi: 'color-mix(in oklch, var(--chart-3) 38%, white)' }
]

/** 程序化“风景照”：天空、太阳、三层山与湖面，明度层次丰富 */
function DuoScene() {
  const sky = useSvgId('sky'), lake = useSvgId('lake')
  return (
    <svg viewBox="0 0 400 210" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'color-mix(in oklch, var(--chart-8) 45%, white)' }} />
          <stop offset="1" style={{ stopColor: 'color-mix(in oklch, var(--chart-2) 30%, white)' }} />
        </linearGradient>
        <linearGradient id={lake} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'color-mix(in oklch, var(--chart-8) 60%, white)' }} />
          <stop offset="1" style={{ stopColor: 'color-mix(in oklch, var(--chart-8) 55%, black)' }} />
        </linearGradient>
      </defs>
      <rect width="400" height="150" fill={`url(#${sky})`} />
      <circle cx="292" cy="62" r="26" style={{ fill: 'color-mix(in oklch, var(--chart-2) 18%, white)' }} />
      <path d="M0 120 L60 70 L110 104 L170 52 L235 110 L290 80 L340 106 L400 72 L400 150 L0 150Z" style={{ fill: 'color-mix(in oklch, var(--chart-7) 45%, white)' }} />
      <path d="M0 140 L50 104 L95 128 L150 92 L210 136 L270 100 L330 132 L400 108 L400 150 L0 150Z" style={{ fill: 'color-mix(in oklch, var(--chart-3) 80%, black)' }} />
      <rect y="148" width="400" height="62" fill={`url(#${lake})`} />
      <path d="M0 150 L40 126 L70 150 L110 132 L150 150Z" style={{ fill: 'color-mix(in oklch, var(--chart-3) 35%, black)' }} />
      <path d="M250 150 L290 120 L330 150 L370 128 L400 150Z" style={{ fill: 'color-mix(in oklch, var(--chart-3) 35%, black)' }} />
      <rect x="250" y="160" width="84" height="3" rx="1.5" style={{ fill: 'color-mix(in oklch, var(--chart-2) 18%, white)' }} opacity={0.7} />
      <rect x="266" y="170" width="52" height="2" rx="1" style={{ fill: 'color-mix(in oklch, var(--chart-2) 18%, white)' }} opacity={0.5} />
    </svg>
  )
}

function Duotone() {
  const area = useRef<HTMLDivElement>(null)
  const [split, setSplit] = useState(0.42)
  const [pair, setPair] = useState(0)
  const place = (p: Pt) => setSplit(clamp(p.x, 0, 1))
  const { bind } = useDrag(area, () => ({ x: split, y: 0.5 }), place, true)
  const P = DUO_PAIRS[pair]

  return (
    <div className="absolute inset-0 overflow-hidden bg-card">
      <div
        ref={area} {...bind}
        tabIndex={0} role="slider" aria-label="原图与双色调对比分割线" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(split * 100)}
        onKeyDown={e => nudge(e, { x: split, y: 0.5 }, place, 0.05)}
        className="absolute inset-0 cursor-ew-resize"
        style={{ touchAction: 'none' }}
      >
        <DuoScene />
        {/* 双色调：浅色底 × 去色图（multiply）→ 再与深色层取亮（lighten） */}
        <div className="pointer-events-none absolute inset-0" style={{ clipPath: `inset(0 0 0 ${split * 100}%)`, isolation: 'isolate', background: P.hi }}>
          <div className="absolute inset-0" style={{ filter: 'grayscale(1) contrast(1.15)', mixBlendMode: 'multiply' }}><DuoScene /></div>
          <div className="absolute inset-0" style={{ background: P.lo, mixBlendMode: 'lighten' }} />
        </div>
        <div className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-background shadow-md" style={{ left: `${split * 100}%` }}>
          <span className="absolute left-1/2 top-1/2 grid h-6 w-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-border bg-background text-[10px] text-foreground shadow-md">⇆</span>
        </div>
        <span className="pointer-events-none absolute bottom-7 left-2 rounded-md bg-background/75 px-1.5 text-[10px] text-foreground">原图</span>
        <span className="pointer-events-none absolute bottom-7 right-2 rounded-md bg-background/75 px-1.5 text-[10px] text-foreground">双色调</span>
      </div>
      <div className="absolute left-2 top-2 z-10 flex gap-1 rounded-md bg-background/75 p-1">
        {DUO_PAIRS.map((d, i) => (
          <button
            key={d.name} type="button" aria-pressed={pair === i} aria-label={`双色组合：${d.name}`} onClick={() => setPair(i)}
            className={`h-5 w-7 rounded-md border ${pair === i ? 'border-foreground ring-2 ring-ring' : 'border-border'}`}
            style={{ background: `linear-gradient(90deg, ${d.lo} 0 50%, ${d.hi} 50% 100%)` }}
          />
        ))}
      </div>
      <Tip solid>左右拖动对比原图 · 点色块切换双色组合</Tip>
    </div>
  )
}

/* ───────────────────────── 11. 超椭圆 Squircle ───────────────────────── */

/** 超椭圆参数方程：x = a·sgn(cos t)|cos t|^(2/n)，y = b·sgn(sin t)|sin t|^(2/n) */
function superellipse(n: number, cx: number, cy: number, a: number, b: number, steps = 160) {
  let d = ''
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2
    const c = Math.cos(t), s = Math.sin(t)
    const x = cx + a * Math.sign(c) * Math.pow(Math.abs(c), 2 / n)
    const y = cy + b * Math.sign(s) * Math.pow(Math.abs(s), 2 / n)
    d += `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`
  }
  return `${d}Z`
}

const SQ_RADIUS = 24 // 对比用 border-radius（占边长 %）

function Squircle() {
  const [n, setN] = useState(5)
  const [overlay, setOverlay] = useState(false)
  const path = superellipse(n, 50, 50, 46, 46)

  return (
    <div className="absolute inset-0 bg-background">
      <div className="absolute inset-x-0 top-2 bottom-[52px] flex items-center justify-center gap-6">
        {overlay ? (
          <figure className="flex flex-col items-center gap-1">
            <svg viewBox="0 0 100 100" className="h-[112px] w-[112px]" role="img" aria-label="超椭圆与圆角矩形叠加对比">
              <rect x="4" y="4" width="92" height="92" rx={SQ_RADIUS * 0.92} fill="none" style={{ stroke: 'var(--chart-5)' }} strokeWidth={1.6} strokeDasharray="3 2.5" />
              <path d={path} style={{ fill: 'color-mix(in oklch, var(--primary) 16%, transparent)', stroke: 'var(--primary)' }} strokeWidth={1.6} />
            </svg>
            <figcaption className="flex gap-3 text-[10px] text-muted-foreground">
              <span><i className="mr-1 inline-block h-0.5 w-3 align-middle" style={{ background: 'var(--primary)' }} />squircle</span>
              <span><i className="mr-1 inline-block h-0.5 w-3 align-middle" style={{ background: 'var(--chart-5)' }} />radius</span>
            </figcaption>
          </figure>
        ) : (
          <>
            <figure className="flex flex-col items-center gap-1.5">
              <svg viewBox="0 0 100 100" className="h-[88px] w-[88px]" role="img" aria-label={`超椭圆 n=${n}`}>
                <path d={path} style={{ fill: 'var(--primary)' }} />
                <path d={path} fill="none" style={{ stroke: 'color-mix(in oklch, white 35%, transparent)' }} strokeWidth={1} transform="translate(0 0.8)" />
              </svg>
              <figcaption className="text-[10px] text-muted-foreground" style={MONO}>squircle n={n.toFixed(1)}</figcaption>
            </figure>
            <figure className="flex flex-col items-center gap-1.5">
              <div className="h-[81px] w-[81px] bg-primary" style={{ borderRadius: `${SQ_RADIUS}%`, margin: '3.5px' }} />
              <figcaption className="text-[10px] text-muted-foreground" style={MONO}>border-radius {SQ_RADIUS}%</figcaption>
            </figure>
          </>
        )}
      </div>
      <div className="absolute inset-x-3 bottom-6 flex items-center gap-2">
        <Slider label="指数 n" value={n} min={2} max={12} step={0.1} onChange={setN} format={v => v.toFixed(1)} />
        <Toggle on={overlay} onClick={() => setOverlay(o => !o)} label="叠加对比轮廓">叠加</Toggle>
      </div>
      <Tip>拖动 n：2=圆，4–5≈iOS 图标，越大越方</Tip>
    </div>
  )
}

/* ───────────────────────── 注册表 ───────────────────────── */

export const DEMOS_CAT1: DemoMap = {
  'bento-grid': BentoGrid,
  'glassmorphism': Glassmorphism,
  'neumorphism': Neumorphism,
  'claymorphism': Claymorphism,
  'neo-brutalism': NeoBrutalism,
  'mesh-gradient': MeshGradient,
  'aurora-gradient': AuroraGradient,
  'film-grain': FilmGrain,
  'halftone': Halftone,
  'duotone': Duotone,
  'squircle': Squircle
}
