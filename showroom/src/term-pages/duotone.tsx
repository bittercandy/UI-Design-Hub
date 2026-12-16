import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { CalendarDays, Disc3, Headphones, MapPin, MoveHorizontal, Music2 } from 'lucide-react'
import { cn } from '../lib/cn'

// 双色调 · Duotone —— 「Riso Sound」音乐节：去色取明度，暗部映射深色、亮部映射浅色，统一所有照片的品牌色调
const PAIRS = [
  { name: '霓虹', hi: 'bg-warning', lo: 'bg-chart-1', swatch: ['bg-chart-1', 'bg-warning'] },
  { name: '深海', hi: 'bg-info', lo: 'bg-foreground', swatch: ['bg-foreground', 'bg-info'] },
  { name: '薄荷', hi: 'bg-success', lo: 'bg-chart-5', swatch: ['bg-chart-5', 'bg-success'] },
  { name: '品牌', hi: 'bg-secondary', lo: 'bg-brand', swatch: ['bg-brand', 'bg-secondary'] }
]
const CONTRAST = ['contrast-100', 'contrast-125', 'contrast-150', 'contrast-200']
const LINEUP = [
  { day: '周五', acts: ['回声公园', 'Neon Koi', '低频诊所'] },
  { day: '周六', acts: ['白噪音合唱团', 'Mira Vale', '盐湖乐队', '午夜电台'] },
  { day: '周日', acts: ['草莓磁带', 'Dune Static', '城南旧事'] }
]

/** 一张彩色「现场照片」：舞台光束、人群剪影与主唱 —— 用彩色绘制，才能看出双色调的统一效果 */
function Photo({ seed }: { seed: number }) {
  const beams = [0, 1, 2, 3, 4]
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="size-full bg-muted" aria-hidden>
      {beams.map(i => <polygon key={i} points={`${80 + i * 60 + seed * 7},0 ${40 + i * 70},300 ${120 + i * 70},300`} className={['fill-chart-1', 'fill-chart-2', 'fill-chart-3', 'fill-chart-4', 'fill-chart-5'][(i + seed) % 5]} opacity="0.45" />)}
      <circle cx={200 + seed * 12} cy="70" r="34" className="fill-warning" opacity="0.9" />
      <path d="M190 300 L196 190 Q200 150 214 150 Q232 150 232 176 L230 205 L262 236 L254 246 L226 222 L224 300 Z" className="fill-foreground" />
      <circle cx="216" cy="134" r="16" className="fill-foreground" />
      {Array.from({ length: 14 }, (_, i) => <circle key={i} cx={i * 30 + 8} cy={292 - (i % 3) * 8} r={20 + (i % 4) * 3} className="fill-foreground" opacity="0.92" />)}
    </svg>
  )
}

function Duo({ pair, contrast, seed, className }: { pair: (typeof PAIRS)[number]; contrast: number; seed: number; className?: string }) {
  return (
    <div className={cn('relative isolate overflow-hidden', pair.hi, className)}>
      <div className={cn('absolute inset-0 grayscale mix-blend-multiply', CONTRAST[contrast])}><Photo seed={seed} /></div>
      <div className={cn('absolute inset-0 mix-blend-lighten', pair.lo)} />
    </div>
  )
}

export default function DuotoneMusicFestival() {
  const [pair, setPair] = useState(0)
  const [contrast, setContrast] = useState(1)
  const [split, setSplit] = useState(50)
  const [day, setDay] = useState(1)
  const hero = useRef<HTMLDivElement>(null)
  const P = PAIRS[pair]
  const drag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = hero.current?.getBoundingClientRect()
    if (!r || e.buttons !== 1) return
    setSplit(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)))
  }

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background text-foreground">
      <header className={cn('flex items-center justify-between px-6 py-4 transition-colors lg:px-12', P.lo, 'text-background')}>
        <span className="flex items-center gap-2 text-lg font-strong uppercase"><Disc3 className="size-5" aria-hidden />Riso Sound</span>
        <span className="hidden items-center gap-6 text-sm md:flex"><span className="flex items-center gap-1.5"><CalendarDays className="size-4" aria-hidden />2027.05.14–16</span><span className="flex items-center gap-1.5"><MapPin className="size-4" aria-hidden />滨江草坪</span></span>
      </header>

      <section className="grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div ref={hero} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); drag(e) }} onPointerMove={drag}
          className="relative aspect-[4/3] cursor-ew-resize touch-none overflow-hidden select-none lg:aspect-auto lg:min-h-svh">
          <div className="absolute inset-0"><Photo seed={0} /></div>
          <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${split}%)` }}><Duo pair={P} contrast={contrast} seed={0} className="size-full" /></div>
          <div className="absolute inset-y-0 w-0.5 bg-background" style={{ left: `${split}%` }}>
            <span className="absolute top-1/2 left-1/2 flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-background text-foreground shadow-lg"><MoveHorizontal className="size-5" aria-hidden /></span>
          </div>
          <span className="absolute top-4 left-4 rounded-full bg-background/85 px-3 py-1 text-xs">原片 · 五颜六色</span>
          <span className="absolute top-4 right-4 rounded-full bg-background/85 px-3 py-1 text-xs">双色调 · {P.name}</span>
          <h1 className="sr-h pointer-events-none absolute bottom-8 left-6 text-7xl leading-none text-background uppercase lg:left-12 lg:text-9xl">Riso<br />Sound<br />27</h1>
        </div>

        <aside className="flex flex-col gap-8 p-6 lg:p-10">
          <div className="space-y-4">
            <p className="font-strong">调参 · 双色映射</p>
            <div className="grid grid-cols-2 gap-3">
              {PAIRS.map((p, i) => (
                <button key={p.name} type="button" aria-pressed={pair === i} onClick={() => setPair(i)}
                  className={cn('flex items-center gap-3 rounded-xl border p-3 text-left text-sm', pair === i ? 'border-foreground' : 'border-border hover:border-muted-foreground')}>
                  <span className="flex overflow-hidden rounded-md">{p.swatch.map(s => <span key={s} className={cn('size-6', s)} />)}</span>{p.name}
                </button>
              ))}
            </div>
            <label className="block text-sm">去色后对比度 <span className="sr-num text-muted-foreground">{['1.0', '1.25', '1.5', '2.0'][contrast]}</span>
              <input type="range" min={0} max={3} value={contrast} onChange={e => setContrast(Number(e.target.value))} className="mt-1 w-full accent-primary" /></label>
            <p className="text-xs text-muted-foreground">浅色底 + grayscale + multiply，再叠深色层 lighten。商品图与人像肤色不宜双色调。</p>
          </div>

          <div>
            <div className="flex gap-2" role="tablist">
              {LINEUP.map((d, i) => (
                <button key={d.day} type="button" role="tab" aria-selected={day === i} onClick={() => setDay(i)}
                  className={cn('rounded-full px-4 py-1.5 text-sm', day === i ? 'bg-foreground text-background' : 'bg-muted')}>{d.day}</button>
              ))}
            </div>
            <ul className="mt-4 grid grid-cols-2 gap-3">
              {LINEUP[day].acts.map((a, i) => (
                <li key={a} className="overflow-hidden rounded-xl border border-border">
                  <Duo pair={P} contrast={contrast} seed={i + day + 1} className="aspect-square" />
                  <p className="flex items-center gap-1.5 p-3 text-sm font-strong">{i === 0 ? <Headphones className="size-4" aria-hidden /> : <Music2 className="size-4" aria-hidden />}{a}</p>
                </li>
              ))}
            </ul>
          </div>
          <button type="button" className={cn('mt-auto rounded-full py-3 font-strong text-background', P.lo)}>购买三日通票 ¥680</button>
        </aside>
      </section>
    </div>
  )
}
