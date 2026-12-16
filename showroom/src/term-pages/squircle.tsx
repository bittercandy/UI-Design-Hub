import { useMemo, useState } from 'react'
import { Calendar, Camera, Compass, Download, Heart, Mail, Map as MapIcon, Music, Settings, ShoppingBag, Sparkles, Wallet } from 'lucide-react'
import { cn } from '../lib/cn'

// 超椭圆连续曲率 · Squircle —— 「Iconic」App 图标工坊：|x|ⁿ+|y|ⁿ=1，比圆角矩形更顺滑、无折点
const ICONS = [
  { icon: Camera, tone: 'bg-chart-1' }, { icon: Music, tone: 'bg-chart-2' }, { icon: Mail, tone: 'bg-info' }, { icon: MapIcon, tone: 'bg-success' },
  { icon: Calendar, tone: 'bg-destructive' }, { icon: Wallet, tone: 'bg-foreground' }, { icon: Heart, tone: 'bg-chart-4' }, { icon: Compass, tone: 'bg-chart-3' },
  { icon: ShoppingBag, tone: 'bg-warning' }, { icon: Settings, tone: 'bg-muted-foreground' }, { icon: Sparkles, tone: 'bg-brand' }, { icon: Download, tone: 'bg-chart-5' }
]
const SHAPES = { 超椭圆: 'squircle', 圆角矩形: 'rounded', 叠加对比: 'both' } as const
type ShapeId = keyof typeof SHAPES

/** 超椭圆路径：x = a·sgn(cos t)|cos t|^(2/n), y = b·sgn(sin t)|sin t|^(2/n) */
function superellipse(size: number, n: number, steps = 96) {
  const a = size / 2, pts: string[] = []
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t)
    const x = a + a * Math.sign(c) * Math.abs(c) ** (2 / n), y = a + a * Math.sign(s) * Math.abs(s) ** (2 / n)
    pts.push(`${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`)
  }
  return pts.join(' ') + 'Z'
}

export default function SquircleIconStudio() {
  const [n, setN] = useState(4.6)
  const [radius, setRadius] = useState(22)
  const [shape, setShape] = useState<ShapeId>('叠加对比')
  const [iconSize, setIconSize] = useState(88)
  const [picked, setPicked] = useState(0)
  const big = useMemo(() => superellipse(400, n), [n])
  const clip = useMemo(() => `path('${superellipse(iconSize, n)}')`, [iconSize, n])
  const rx = (radius / 100) * 400
  const mode = SHAPES[shape]
  const Picked = ICONS[picked]

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background text-foreground">
      <header className="flex items-center justify-between border-b border-border px-6 py-4 lg:px-12">
        <span className="flex items-center gap-3 text-lg font-strong">
          <span className="flex items-center justify-center bg-primary text-primary-foreground" style={{ width: 32, height: 32, clipPath: `path('${superellipse(32, n)}')` }}><Sparkles className="size-4" aria-hidden /></span>Iconic
        </span>
        <span className="text-sm text-muted-foreground">图标导出 · iOS / visionOS / Android 自适应</span>
      </header>

      <section className="grid gap-10 px-6 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:px-12">
        <div>
          <h1 className="sr-h text-5xl leading-tight lg:text-6xl">圆角的尽头，<br />是连续曲率</h1>
          <p className="mt-4 max-w-lg text-lg text-muted-foreground">圆角矩形在直线与圆弧交界处曲率突变，光线一照就露出「折点」。超椭圆让曲率从 0 平滑过渡，边缘像被水流打磨过。</p>

          <div className="relative mt-8 aspect-square w-full max-w-md">
            <svg viewBox="-10 -10 420 420" className="size-full" aria-label={`n=${n.toFixed(1)} 的超椭圆与圆角矩形对比`}>
              <defs><pattern id="sq-grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" className="fill-none stroke-border" /></pattern></defs>
              <rect x="-10" y="-10" width="420" height="420" fill="url(#sq-grid)" />
              {mode !== 'rounded' && <path d={big} className="fill-primary/15 stroke-primary transition-all" strokeWidth={3} />}
              {mode !== 'squircle' && <rect x="0" y="0" width="400" height="400" rx={rx} className={cn('stroke-muted-foreground', mode === 'both' ? 'fill-none' : 'fill-muted')} strokeWidth={2.5} strokeDasharray={mode === 'both' ? '8 6' : undefined} />}
              <circle cx={400 - rx} cy="0" r="5" className="fill-destructive" opacity={mode === 'squircle' ? 0 : 1} />
              <circle cx="400" cy={rx} r="5" className="fill-destructive" opacity={mode === 'squircle' ? 0 : 1} />
            </svg>
            <span className="absolute top-2 right-2 rounded-md bg-background/90 px-2 py-1 text-xs text-muted-foreground">红点 = 圆角矩形的曲率折点</span>
          </div>
        </div>

        <div className="flex flex-col gap-8">
          <div className="sr-card space-y-5 p-6">
            <p className="font-strong">调参 · 曲线</p>
            <label className="block text-sm">指数 n <span className="sr-num text-muted-foreground">{n.toFixed(1)}（2 = 椭圆，∞ = 直角）</span>
              <input type="range" min={2} max={10} step={0.1} value={n} onChange={e => setN(Number(e.target.value))} className="mt-1 w-full accent-primary" /></label>
            <label className="block text-sm">对照圆角 <span className="sr-num text-muted-foreground">{radius}%</span>
              <input type="range" min={0} max={50} value={radius} onChange={e => setRadius(Number(e.target.value))} className="mt-1 w-full accent-primary" /></label>
            <label className="block text-sm">图标尺寸 <span className="sr-num text-muted-foreground">{iconSize}px</span>
              <input type="range" min={24} max={120} step={4} value={iconSize} onChange={e => setIconSize(Number(e.target.value))} className="mt-1 w-full accent-primary" /></label>
            <div className="flex flex-wrap gap-2 text-sm">
              {(Object.keys(SHAPES) as ShapeId[]).map(s => (
                <button key={s} type="button" aria-pressed={shape === s} onClick={() => setShape(s)} className={cn('rounded-full px-3 py-1', shape === s ? 'bg-foreground text-background' : 'bg-muted')}>{s}</button>
              ))}
              {[['iOS', 4.6], ['圆润', 3.2], ['锐利', 7]].map(([l, v]) => (
                <button key={l} type="button" onClick={() => setN(v as number)} className="rounded-full border border-border px-3 py-1 hover:bg-muted">{l}</button>
              ))}
            </div>
            {iconSize < 32 && <p className="text-xs text-warning">尺寸小于 24–32px 时，超椭圆与圆角几乎无差别，不值得额外的 SVG 成本。</p>}
          </div>

          <div className="rounded-3xl bg-muted p-6">
            <p className="mb-4 text-sm text-muted-foreground">主屏预览 · 点选图标</p>
            <div className="grid grid-cols-4 justify-items-center gap-5">
              {ICONS.map(({ icon: Icon, tone }, i) => (
                <button key={i} type="button" aria-label={`图标 ${i + 1}`} aria-pressed={picked === i} onClick={() => setPicked(i)}
                  className={cn('flex items-center justify-center text-primary-foreground transition-transform hover:scale-105', tone, picked === i && 'scale-110')}
                  style={{ width: iconSize, height: iconSize, clipPath: clip }}>
                  <Icon className="size-1/2" aria-hidden />
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-5">
            <span className={cn('flex items-center justify-center text-primary-foreground', Picked.tone)} style={{ width: 96, height: 96, clipPath: `path('${superellipse(96, n)}')` }}><Picked.icon className="size-12" aria-hidden /></span>
            <span className={cn('flex items-center justify-center rounded-3xl text-primary-foreground', Picked.tone)} style={{ width: 96, height: 96 }}><Picked.icon className="size-12" aria-hidden /></span>
            <p className="text-sm text-muted-foreground">左：超椭圆 n={n.toFixed(1)}<br />右：rounded-3xl 圆角<br />注意四角的高光过渡。</p>
          </div>
        </div>
      </section>
    </div>
  )
}
