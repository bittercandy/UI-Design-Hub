import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react'
import { cn } from '../lib/cn'
import { useReducedMotion } from '../craft/kit'

// 灯箱 · Lightbox —— 「Atelier Mori」插画师作品集：点缩略图以 FLIP 从原位放大到中央，支持左右切换、滑动与 Esc 关闭
const WORKS = [
  { title: '雨季的书店', year: 2026, medium: '数字水彩', tones: ['fill-chart-3', 'fill-chart-1', 'fill-warning'], shape: 0 },
  { title: '海边电话亭', year: 2026, medium: '丝网印刷', tones: ['fill-info', 'fill-chart-4', 'fill-background'], shape: 1 },
  { title: '夜行列车', year: 2025, medium: '铅笔 + 数字上色', tones: ['fill-foreground', 'fill-warning', 'fill-chart-2'], shape: 2 },
  { title: '山中温室', year: 2025, medium: '水粉', tones: ['fill-success', 'fill-chart-5', 'fill-background'], shape: 0 },
  { title: '猫与留声机', year: 2024, medium: '数字版画', tones: ['fill-chart-1', 'fill-chart-4', 'fill-foreground'], shape: 1 },
  { title: '旧城屋顶', year: 2024, medium: '数字水彩', tones: ['fill-chart-2', 'fill-chart-3', 'fill-warning'], shape: 2 }
]
const SPEEDS = { 慢放: 900, 标准: 340, 快: 200 } as const
type SpeedId = keyof typeof SPEEDS

function Art({ i }: { i: number }) {
  const w = WORKS[i], [a, b, c] = w.tones
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="size-full" aria-hidden>
      <rect width="400" height="300" className={a} />
      {w.shape === 0 && <><circle cx="290" cy="90" r="56" className={c} /><path d="M0 230 Q100 160 200 220 T400 200 V300 H0Z" className={b} /></>}
      {w.shape === 1 && <><rect x="150" y="60" width="90" height="180" rx="8" className={b} /><rect x="168" y="84" width="54" height="70" className={c} opacity="0.8" /><path d="M0 250 H400 V300 H0Z" className={b} opacity="0.6" /></>}
      {w.shape === 2 && <>{[0, 1, 2, 3, 4].map(k => <rect key={k} x={30 + k * 72} y={140 - (k % 2) * 30} width="56" height={160} className={b} opacity={0.6 + k * 0.08} />)}<circle cx="80" cy="70" r="24" className={c} /></>}
    </svg>
  )
}

export default function LightboxPortfolio() {
  const reduced = useReducedMotion()
  const [idx, setIdx] = useState<number | null>(null)
  const [speed, setSpeed] = useState<SpeedId>('标准')
  const [blur, setBlur] = useState(true)
  const [cols, setCols] = useState(3)
  const thumbs = useRef<(HTMLButtonElement | null)[]>([])
  const big = useRef<HTMLDivElement>(null)
  const fromRect = useRef<DOMRect | null>(null)
  const swipe = useRef<number | null>(null)
  const [dragX, setDragX] = useState(0)
  const ms = reduced ? 0 : SPEEDS[speed]

  const flip = (el: HTMLElement, from: DOMRect, reverse = false) => {
    const to = el.getBoundingClientRect()
    const t = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`
    return el.animate([{ transformOrigin: '0 0', transform: reverse ? 'none' : t }, { transformOrigin: '0 0', transform: reverse ? t : 'none' }], { duration: ms, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' })
  }
  const open = (i: number) => { fromRect.current = thumbs.current[i]?.getBoundingClientRect() ?? null; setIdx(i) }
  const close = useCallback(() => {
    if (idx === null) return
    const el = big.current, thumb = thumbs.current[idx]?.getBoundingClientRect()
    if (!el || !thumb || !ms) { setIdx(null); return }
    flip(el, thumb, true).finished.then(() => setIdx(null), () => setIdx(null))
  }, [idx, ms])
  const step = useCallback((d: number) => setIdx(i => (i === null ? i : (i + d + WORKS.length) % WORKS.length)), [])

  useLayoutEffect(() => {
    if (idx === null || !fromRect.current || !big.current || !ms) return
    const a = flip(big.current, fromRect.current)
    a.finished.then(() => a.cancel(), () => {}) // 结束后撤销填充，避免覆盖滑动时的内联位移
    fromRect.current = null
  }, [idx])

  useEffect(() => {
    if (idx === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      if (e.key === 'ArrowRight') step(1)
      if (e.key === 'ArrowLeft') step(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [idx, close, step])

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => { e.currentTarget.setPointerCapture(e.pointerId); swipe.current = e.clientX }
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => { if (swipe.current !== null) setDragX(e.clientX - swipe.current) }
  const onUp = () => { if (Math.abs(dragX) > 40) step(dragX < 0 ? 1 : -1); swipe.current = null; setDragX(0) }

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background px-6 py-10 text-foreground lg:px-12">
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-border pb-6">
        <div>
          <p className="text-sm tracking-widest text-muted-foreground uppercase">Illustration Portfolio</p>
          <h1 className="sr-h mt-1 text-5xl">Atelier Mori</h1>
          <p className="mt-2 text-muted-foreground">森川 · 自由插画师 · 上海 / 京都</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-strong">调参</span>
          {(Object.keys(SPEEDS) as SpeedId[]).map(s => <button key={s} type="button" aria-pressed={speed === s} onClick={() => setSpeed(s)} className={cn('rounded-full px-3 py-1', speed === s ? 'bg-foreground text-background' : 'bg-muted')}>{s} {SPEEDS[s]}ms</button>)}
          <button type="button" aria-pressed={blur} onClick={() => setBlur(!blur)} className={cn('rounded-full px-3 py-1', blur ? 'bg-foreground text-background' : 'bg-muted')}>遮罩模糊</button>
          <label className="flex items-center gap-2">列数<input type="range" min={2} max={4} value={cols} onChange={e => setCols(Number(e.target.value))} className="w-20 accent-primary" /></label>
        </div>
      </header>

      <section className={cn('mt-8 grid gap-6', ['', '', 'sm:grid-cols-2', 'sm:grid-cols-2 lg:grid-cols-3', 'sm:grid-cols-2 lg:grid-cols-4'][cols])} aria-label="作品">
        {WORKS.map((w, i) => (
          <figure key={w.title}>
            <button type="button" ref={el => { thumbs.current[i] = el }} onClick={() => open(i)} aria-label={`查看大图：${w.title}`}
              className={cn('group relative block aspect-[4/3] w-full overflow-hidden rounded-xl', idx === i && 'invisible')}>
              <Art i={i} />
              <span className="absolute inset-0 flex items-center justify-center bg-overlay opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"><Maximize2 className="size-8 text-background" aria-hidden /></span>
            </button>
            <figcaption className="mt-3 flex justify-between text-sm"><span className="font-strong">{w.title}</span><span className="text-muted-foreground">{w.medium} · {w.year}</span></figcaption>
          </figure>
        ))}
      </section>
      <p className="mt-10 text-sm text-muted-foreground">FLIP：translate(dx, dy) scale(sx, sy) → none · cubic-bezier(.2,.8,.2,1) · 滑动阈值 40px · 图片很小或需多图对比时请直接内联放大</p>

      {idx !== null && (
        <div role="dialog" aria-modal="true" aria-label={WORKS[idx].title} className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 lg:p-12">
          <button type="button" aria-label="关闭灯箱" onClick={close} className={cn('absolute inset-0 bg-overlay', blur && 'backdrop-blur-sm')} />
          <div ref={big} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
            className="relative aspect-[4/3] w-full max-w-4xl cursor-grab touch-pan-y overflow-hidden rounded-xl shadow-2xl active:cursor-grabbing"
            style={{ transform: dragX ? `translateX(${dragX}px)` : undefined }}>
            <Art i={idx} />
          </div>
          <div className="relative mt-4 flex w-full max-w-4xl items-center justify-between text-background">
            <span><span className="sr-h text-xl">{WORKS[idx].title}</span><span className="ml-3 text-sm opacity-75">{WORKS[idx].medium} · {WORKS[idx].year}</span></span>
            <span className="sr-num text-sm opacity-75">{idx + 1} / {WORKS.length}</span>
          </div>
          <button type="button" aria-label="上一张" onClick={() => step(-1)} className="absolute top-1/2 left-4 rounded-full bg-background/90 p-3 text-foreground shadow-lg"><ChevronLeft className="size-5" /></button>
          <button type="button" aria-label="下一张" onClick={() => step(1)} className="absolute top-1/2 right-4 rounded-full bg-background/90 p-3 text-foreground shadow-lg"><ChevronRight className="size-5" /></button>
          <button type="button" aria-label="关闭" onClick={close} className="absolute top-4 right-4 rounded-full bg-background/90 p-2.5 text-foreground shadow-lg"><X className="size-5" /></button>
        </div>
      )}
    </div>
  )
}
