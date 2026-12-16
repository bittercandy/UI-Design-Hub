import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Aperture, CalendarDays, Clapperboard, Film, MapPin, Ticket } from 'lucide-react'
import { cn } from '../lib/cn'
import { useReducedMotion } from '../craft/kit'

// 胶片颗粒 · Film Grain —— 「Analog 16」独立影展：feTurbulence 单色噪声以 overlay 混合，打散色带、增添胶片质感
const STOCKS = {
  'Portra 400': { warm: 'bg-warning', cool: 'bg-chart-1' },
  'Tri-X 黑白': { warm: 'bg-muted-foreground', cool: 'bg-foreground' },
  'Ektachrome': { warm: 'bg-chart-2', cool: 'bg-info' }
} as const
type StockId = keyof typeof STOCKS
const FILMS = [
  { title: '海边的第七个夏天', dir: '周以宁', time: '12.20 19:30', mins: 98 },
  { title: '夜班公交', dir: 'Marta Ruiz', time: '12.21 14:00', mins: 84 },
  { title: '旧城录音师', dir: '陈默', time: '12.21 20:15', mins: 112 }
]

/** 颗粒层：seed 以 steps(1) 节奏跳变，模拟每帧不同的银盐颗粒 */
function Grain({ amount, size, live, id }: { amount: number; size: number; live: boolean; id: string }) {
  const [seed, setSeed] = useState(3)
  useEffect(() => {
    if (!live) return
    const t = setInterval(() => setSeed(s => (s % 97) + 1), 83)
    return () => clearInterval(t)
  }, [live])
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 size-full mix-blend-overlay" style={{ opacity: amount / 100 }}>
      <filter id={id}>
        <feTurbulence type="fractalNoise" baseFrequency={size} numOctaves={2} seed={seed} stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter={`url(#${id})`} />
    </svg>
  )
}

/** 一张「照片」：天空色带 + 太阳 + 远山，用于观察颗粒如何打散渐变 */
function Scene({ stock }: { stock: StockId }) {
  const s = STOCKS[stock]
  return (
    <div className="absolute inset-0 overflow-hidden bg-foreground">
      {[0, 1, 2, 3, 4, 5].map(i => <div key={i} className={cn('absolute inset-x-0', i % 2 ? s.cool : s.warm)} style={{ top: `${i * 11}%`, height: '14%', opacity: 0.25 + i * 0.12 }} />)}
      <div className={cn('absolute top-1/3 left-1/2 size-40 -translate-x-1/2 rounded-full blur-sm', s.warm)} />
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-2/5 w-full" aria-hidden>
        <path d="M0 22 L14 12 L26 20 L40 6 L55 18 L70 9 L84 19 L100 11 L100 40 L0 40Z" className="fill-foreground" opacity="0.85" />
        <path d="M0 30 L20 22 L38 29 L60 20 L80 28 L100 24 L100 40 L0 40Z" className="fill-foreground" />
      </svg>
    </div>
  )
}

export default function FilmGrainFestival() {
  const reduced = useReducedMotion()
  const [amount, setAmount] = useState(38)
  const [size, setSize] = useState(0.85)
  const [live, setLive] = useState(true)
  const [stock, setStock] = useState<StockId>('Portra 400')
  const [split, setSplit] = useState(55)
  const [picked, setPicked] = useState<string | null>(null)
  const frame = useRef<HTMLDivElement>(null)
  const drag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = frame.current?.getBoundingClientRect()
    if (!r || e.buttons !== 1) return
    setSplit(Math.min(95, Math.max(5, ((e.clientX - r.left) / r.width) * 100)))
  }

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-foreground text-background">
      <header className="flex items-center justify-between px-6 py-5 lg:px-12">
        <span className="flex items-center gap-2 text-lg font-strong tracking-widest uppercase"><Film className="size-5" aria-hidden />Analog 16</span>
        <span className="hidden items-center gap-6 text-sm opacity-70 md:flex"><span className="flex items-center gap-1.5"><MapPin className="size-4" aria-hidden />老电影院 · 2 号厅</span><span className="flex items-center gap-1.5"><CalendarDays className="size-4" aria-hidden />12.20 – 12.22</span></span>
      </header>

      <section className="px-6 lg:px-12">
        <div ref={frame} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); drag(e) }} onPointerMove={drag}
          className="relative isolate aspect-[21/9] w-full cursor-ew-resize touch-none overflow-hidden rounded-xl select-none max-md:aspect-[4/5]">
          <Scene stock={stock} />
          <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
            <Grain amount={amount} size={size} live={live && !reduced} id="analog-grain" />
          </div>
          <div className="absolute inset-y-0 w-0.5 bg-background" style={{ left: `${split}%` }}>
            <span className="absolute top-1/2 left-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-background text-foreground"><Aperture className="size-5" aria-hidden /></span>
          </div>
          <span className="absolute top-4 left-4 rounded-full bg-foreground/60 px-3 py-1 text-xs">数码 · 无颗粒</span>
          <span className="absolute top-4 right-4 rounded-full bg-foreground/60 px-3 py-1 text-xs">{stock} · 颗粒 {amount}%</span>
          <div className="absolute bottom-6 left-6 max-w-xl lg:bottom-10 lg:left-10">
            <p className="text-sm tracking-widest uppercase opacity-80">第 16 届独立影像展</p>
            <h1 className="sr-h mt-2 text-5xl leading-none lg:text-8xl">慢一点<br />再按快门</h1>
          </div>
        </div>
        <p className="mt-3 text-sm opacity-60">左右拖动画面比较：右侧叠加 feTurbulence 噪声（overlay 混合），注意天空色带被颗粒打散。</p>
      </section>

      <section className="grid gap-8 px-6 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:px-12">
        <div className="space-y-5 rounded-2xl border border-background/15 p-6">
          <p className="font-strong">调参 · 冲印台</p>
          <label className="block text-sm">颗粒强度 <span className="sr-num opacity-60">opacity {amount / 100}</span>
            <input type="range" min={0} max={70} value={amount} onChange={e => setAmount(Number(e.target.value))} className="mt-1 w-full accent-background" /></label>
          <label className="block text-sm">颗粒细度 <span className="sr-num opacity-60">baseFrequency {size}</span>
            <input type="range" min={0.3} max={1.6} step={0.05} value={size} onChange={e => setSize(Number(e.target.value))} className="mt-1 w-full accent-background" /></label>
          <div className="flex flex-wrap gap-2 text-sm">
            {(Object.keys(STOCKS) as StockId[]).map(s => (
              <button key={s} type="button" aria-pressed={stock === s} onClick={() => setStock(s)} className={cn('rounded-full border border-background/30 px-3 py-1', stock === s && 'bg-background text-foreground')}>{s}</button>
            ))}
            <button type="button" aria-pressed={live} onClick={() => setLive(!live)} className={cn('rounded-full border border-background/30 px-3 py-1', live && 'bg-background text-foreground')}>逐帧抖动</button>
          </div>
          <p className="text-xs opacity-60">小字号正文与精细图表上不要叠颗粒，会降低可读性。</p>
        </div>

        <div>
          <h2 className="sr-h flex items-center gap-2 text-3xl"><Clapperboard className="size-7" aria-hidden />本周放映</h2>
          <ul className="mt-6 divide-y divide-background/15 border-y border-background/15">
            {FILMS.map(f => (
              <li key={f.title} className="flex flex-wrap items-center gap-4 py-5">
                <span className="sr-num w-28 text-sm opacity-70">{f.time}</span>
                <span className="flex-1"><span className="sr-h block text-xl">{f.title}</span><span className="text-sm opacity-60">{f.dir} · {f.mins} 分钟 · 16mm 拷贝</span></span>
                <button type="button" aria-pressed={picked === f.title} onClick={() => setPicked(f.title)}
                  className={cn('flex items-center gap-2 rounded-full px-4 py-2 text-sm font-strong', picked === f.title ? 'bg-background text-foreground' : 'border border-background/30')}>
                  <Ticket className="size-4" aria-hidden />{picked === f.title ? '已选座' : '选座'}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
