import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { BookOpen, Crosshair, Newspaper, Printer } from 'lucide-react'
import { cn } from '../lib/cn'

// 半调 · Halftone —— 《THE DOT》复古印刷季刊刊头：规则点阵中网点大小变化表达明暗，拖动光源改变网屏
const INKS = { 品红: 'fill-chart-1', 青: 'fill-chart-3', 黄: 'fill-warning', 墨黑: 'fill-foreground' } as const
type InkId = keyof typeof INKS
const ANGLES = [0, 15, 45, 75] as const
const W = 960, H = 600
const ARTICLES = [
  { no: '01', title: '网点的一百年：从铜版到激光照排', page: 'P.12' },
  { no: '02', title: '为什么报纸照片总带着摩尔纹', page: 'P.28' },
  { no: '03', title: '在东京寻找最后一台海德堡四色机', page: 'P.44' }
]

export default function HalftoneMagazine() {
  const [cell, setCell] = useState(16)
  const [angle, setAngle] = useState<(typeof ANGLES)[number]>(15)
  const [ink, setInk] = useState<InkId>('品红')
  const [gain, setGain] = useState(1)
  const [light, setLight] = useState({ x: 0.68, y: 0.38 })
  const [square, setSquare] = useState(false)
  const art = useRef<HTMLDivElement>(null)

  // 网点：亮度 = 到光源距离的平滑衰减 + 一条斜向“山脊”，半径与暗部面积成正比
  const dots = useMemo(() => {
    const out: { x: number; y: number; r: number }[] = []
    const rad = (angle * Math.PI) / 180, cos = Math.cos(rad), sin = Math.sin(rad)
    const span = Math.hypot(W, H)
    for (let gy = -span / 2; gy < span / 2; gy += cell) {
      for (let gx = -span / 2; gx < span / 2; gx += cell) {
        const x = W / 2 + gx * cos - gy * sin, y = H / 2 + gx * sin + gy * cos
        if (x < -cell || x > W + cell || y < -cell || y > H + cell) continue
        const d = Math.hypot(x / W - light.x, (y / H - light.y) * 0.7)
        const ridge = Math.max(0, 1 - Math.abs((y / H) - (0.85 - (x / W) * 0.35)) * 4)
        const dark = Math.min(1, Math.max(0, d * 1.5 * gain + ridge * 0.55))
        const r = Math.sqrt(dark) * cell * 0.52
        if (r > 0.4) out.push({ x, y, r })
      }
    }
    return out
  }, [cell, angle, light, gain])

  const drag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = art.current?.getBoundingClientRect()
    if (!r || e.buttons !== 1) return
    setLight({ x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) })
  }

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-card px-6 py-8 text-card-foreground lg:px-12">
      <header className="flex items-end justify-between border-b-4 border-double border-foreground pb-3">
        <span className="text-sm tracking-widest uppercase">Vol. 37 · 2026 冬季号</span>
        <span className="sr-h text-7xl leading-none tracking-tight lg:text-9xl">THE DOT</span>
        <span className="text-right text-sm tracking-widest uppercase">印刷文化季刊<br />¥68</span>
      </header>
      <p className="flex justify-between border-b border-foreground py-2 text-xs tracking-widest uppercase"><span>特辑：网屏之美</span><span>Lines per inch · {Math.round(2540 / cell / 10)} lpi</span><span>Screen angle {angle}°</span></p>

      <section className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div ref={art} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); drag(e) }} onPointerMove={drag}
          className="relative aspect-[8/5] cursor-crosshair touch-none overflow-hidden border-2 border-foreground bg-background select-none" aria-label="半调插画，拖动改变光源">
          <svg viewBox={`0 0 ${W} ${H}`} className="size-full" aria-hidden>
            <g className={cn(INKS[ink], 'transition-colors duration-300')}>
              {dots.map((d, i) => square
                ? <rect key={i} x={d.x - d.r} y={d.y - d.r} width={d.r * 2} height={d.r * 2} transform={`rotate(${angle} ${d.x} ${d.y})`} />
                : <circle key={i} cx={d.x} cy={d.y} r={d.r} />)}
            </g>
          </svg>
          <span className="pointer-events-none absolute flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-foreground bg-background/80"
            style={{ left: `${light.x * 100}%`, top: `${light.y * 100}%` }}><Crosshair className="size-5" aria-hidden /></span>
          <span className="absolute bottom-3 left-3 bg-foreground px-2 py-1 text-xs text-background">拖动准星 = 移动光源</span>
        </div>

        <div className="flex flex-col">
          <h1 className="sr-h text-5xl leading-none">一粒网点<br />如何骗过眼睛</h1>
          <p className="mt-4 leading-relaxed text-muted-foreground">印刷机只能印「有墨」与「无墨」。为了表现灰度，工匠把画面切成规则网格，用每个网点的大小来模拟明暗 —— 远看是连续的影调，近看是一片圆点的森林。</p>
          <ol className="mt-6 divide-y divide-foreground border-y-2 border-foreground">
            {ARTICLES.map(a => (
              <li key={a.no} className="flex items-baseline gap-4 py-3"><span className="sr-num text-2xl font-strong">{a.no}</span><span className="flex-1">{a.title}</span><span className="text-sm text-muted-foreground">{a.page}</span></li>
            ))}
          </ol>

          <div className="mt-6 space-y-4 border-2 border-foreground p-4">
            <p className="flex items-center gap-2 font-strong"><Printer className="size-4" aria-hidden />调参 · 制版</p>
            <label className="block text-sm">网格间距 <span className="sr-num text-muted-foreground">{cell}px</span>
              <input type="range" min={10} max={32} value={cell} onChange={e => setCell(Number(e.target.value))} className="mt-1 w-full accent-foreground" /></label>
            <label className="block text-sm">网点扩大 <span className="sr-num text-muted-foreground">{gain.toFixed(1)}×</span>
              <input type="range" min={0.5} max={1.8} step={0.1} value={gain} onChange={e => setGain(Number(e.target.value))} className="mt-1 w-full accent-foreground" /></label>
            <div className="flex flex-wrap gap-2 text-sm">
              {ANGLES.map(a => <button key={a} type="button" aria-pressed={angle === a} onClick={() => setAngle(a)} className={cn('border border-foreground px-2 py-0.5', angle === a && 'bg-foreground text-background')}>{a}°</button>)}
              <button type="button" aria-pressed={square} onClick={() => setSquare(!square)} className={cn('border border-foreground px-2 py-0.5', square && 'bg-foreground text-background')}>方网点</button>
            </div>
            <div className="flex flex-wrap gap-2 text-sm">
              {(Object.keys(INKS) as InkId[]).map(k => (
                <button key={k} type="button" aria-pressed={ink === k} onClick={() => setInk(k)} className={cn('flex items-center gap-1.5 border border-foreground px-2 py-0.5', ink === k && 'bg-foreground text-background')}>
                  <svg className="size-3" viewBox="0 0 10 10" aria-hidden><circle cx="5" cy="5" r="5" className={INKS[k]} /></svg>{k}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <footer className="mt-10 flex items-center justify-between border-t-4 border-double border-foreground pt-3 text-xs tracking-widest uppercase">
        <span className="flex items-center gap-2"><Newspaper className="size-4" aria-hidden />THE DOT 编辑部</span>
        <span>{dots.length} 个网点 · 需还原照片细节或小图标时不宜使用半调</span>
        <span className="flex items-center gap-2"><BookOpen className="size-4" aria-hidden />订阅全年 4 期</span>
      </footer>
    </div>
  )
}
