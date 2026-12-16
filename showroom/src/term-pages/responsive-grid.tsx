import { useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import {
  Activity, AlarmClock, Anchor, Aperture, Archive, Award, Banana, Battery, Bell, Bike, Bird, Bluetooth, Bomb, Book, Bot, Box, Brush, Bug, Cake, Calculator,
  Camera, Car, Cat, Cherry, Cloud, Code, Coffee, Compass, Cpu, Crown, Diamond, Dog, Droplet, Feather, Fish, Flag, Flame, Flower, Gamepad2, Gift, Globe,
  GripVertical, Headphones, Heart, Key, Lamp, Leaf, Lightbulb, MonitorSmartphone, Moon, Mountain, Music, Palette, Plane, Rocket, Search, Shell, Snowflake, Star, Sun, Umbrella, Zap
} from 'lucide-react'
import { cn } from '../lib/cn'

// 响应式网格 · Responsive Grid —— 「Glyph」图标库浏览器：auto-fill + minmax 按容器宽度自动增减列数，无需手写断点
const ICON_MAP = { Activity, AlarmClock, Anchor, Aperture, Archive, Award, Banana, Battery, Bell, Bike, Bird, Bluetooth, Bomb, Book, Bot, Box, Brush, Bug, Cake, Calculator,
  Camera, Car, Cat, Cherry, Cloud, Code, Coffee, Compass, Cpu, Crown, Diamond, Dog, Droplet, Feather, Fish, Flag, Flame, Flower, Gamepad2, Gift, Globe,
  Headphones, Heart, Key, Lamp, Leaf, Lightbulb, Moon, Mountain, Music, Palette, Plane, Rocket, Shell, Snowflake, Star, Sun, Umbrella, Zap }
const ICONS = Object.values(ICON_MAP)
const NAMES = Object.keys(ICON_MAP).map(k => k.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase())
const FITS = { 'auto-fill': 'auto-fill', 'auto-fit': 'auto-fit' } as const
type FitId = keyof typeof FITS

export default function ResponsiveGridIconBrowser() {
  const [min, setMin] = useState(96)
  const [gap, setGap] = useState(12)
  const [fit, setFit] = useState<FitId>('auto-fill')
  const [width, setWidth] = useState(100)
  const [count, setCount] = useState(ICONS.length)
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<number | null>(null)
  const [cols, setCols] = useState(0)
  const [px, setPx] = useState(0)
  const outer = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = grid.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      setPx(Math.round(el.clientWidth))
      setCols(getComputedStyle(el).gridTemplateColumns.split(' ').filter(v => v !== '0px').length)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [min, gap, fit, count])

  const resize = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const r = outer.current?.getBoundingClientRect()
    if (!r || e.buttons !== 1) return
    setWidth(Math.min(100, Math.max(22, ((e.clientX - r.left) / r.width) * 100)))
  }
  const list = ICONS.map((I, i) => ({ I, i, name: NAMES[i] })).slice(0, count).filter(x => x.name.includes(q.trim().toLowerCase()))

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background text-foreground">
      <header className="border-b border-border px-6 py-8 lg:px-12">
        <p className="flex items-center gap-2 text-sm text-primary"><MonitorSmartphone className="size-4" aria-hidden />Glyph · 1,400+ 开源图标</p>
        <h1 className="sr-h mt-2 text-4xl lg:text-5xl">一个网格，适配每一种宽度</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">拖动右侧把手改变容器宽度：列数由 <code className="rounded-sm bg-muted px-1.5 font-mono text-sm">repeat({fit}, minmax({min}px, 1fr))</code> 自动推导，没有一个媒体查询。</p>
      </header>

      <div className="grid gap-8 px-6 py-8 lg:grid-cols-[18rem_minmax(0,1fr)] lg:px-12">
        <aside className="sr-card h-fit space-y-5 p-5 lg:sticky lg:top-4">
          <p className="font-strong">调参 · 轨道</p>
          <label className="block text-sm">最小轨道 minmax <span className="sr-num text-muted-foreground">{min}px</span>
            <input type="range" min={52} max={200} step={4} value={min} onChange={e => setMin(Number(e.target.value))} className="mt-1 w-full accent-primary" /></label>
          <label className="block text-sm">间距 gap <span className="sr-num text-muted-foreground">{gap}px</span>
            <input type="range" min={0} max={32} step={2} value={gap} onChange={e => setGap(Number(e.target.value))} className="mt-1 w-full accent-primary" /></label>
          <label className="block text-sm">图标数量 <span className="sr-num text-muted-foreground">{count}</span>
            <input type="range" min={2} max={ICONS.length} value={count} onChange={e => setCount(Number(e.target.value))} className="mt-1 w-full accent-primary" /></label>
          <div className="flex gap-2 text-sm">
            {(Object.keys(FITS) as FitId[]).map(f => <button key={f} type="button" aria-pressed={fit === f} onClick={() => setFit(f)} className={cn('flex-1 rounded-md py-1.5 font-mono', fit === f ? 'bg-foreground text-background' : 'bg-muted')}>{f}</button>)}
          </div>
          <p className="text-xs text-muted-foreground">把数量拖到 3 再对比：auto-fill 保留空轨道，auto-fit 会把空轨道折叠、让已有项拉伸填满。</p>
          <div className="grid grid-cols-2 gap-2 border-t border-border pt-4 text-center">
            <span className="rounded-lg bg-muted py-3"><span className="sr-num block text-3xl font-strong text-primary">{cols}</span><span className="text-xs text-muted-foreground">当前列数</span></span>
            <span className="rounded-lg bg-muted py-3"><span className="sr-num block text-3xl font-strong">{px}</span><span className="text-xs text-muted-foreground">容器宽 px</span></span>
          </div>
        </aside>

        <div ref={outer} className="relative min-w-0">
          <div className="relative rounded-2xl border border-dashed border-border p-4 transition-[width] duration-75" style={{ width: `${width}%` }}>
            <label className="mb-4 flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm">
              <Search className="size-4 text-muted-foreground" aria-hidden />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="搜索图标，如 heart" aria-label="搜索图标" className="min-w-0 flex-1 bg-transparent outline-none" />
              <span className="sr-num text-xs text-muted-foreground">{list.length}</span>
            </label>
            <div ref={grid} className="grid" style={{ gridTemplateColumns: `repeat(${fit}, minmax(${min}px, 1fr))`, gap }}>
              {list.map(({ I, i, name }) => (
                <button key={i} type="button" aria-pressed={picked === i} onClick={() => setPicked(i)} title={name}
                  className={cn('flex aspect-square min-w-0 flex-col items-center justify-center gap-2 rounded-xl border p-2 transition-colors', picked === i ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card hover:border-muted-foreground')}>
                  <I className="size-6 shrink-0" aria-hidden />
                  {min >= 80 && <span className="w-full truncate text-center text-xs text-muted-foreground">{name}</span>}
                </button>
              ))}
            </div>
            <button type="button" aria-label="拖动改变容器宽度" onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={resize}
              onKeyDown={e => { if (e.key === 'ArrowLeft') setWidth(w => Math.max(22, w - 4)); if (e.key === 'ArrowRight') setWidth(w => Math.min(100, w + 4)) }}
              className="absolute top-1/2 -right-3 flex h-16 w-6 -translate-y-1/2 cursor-ew-resize touch-none items-center justify-center rounded-full border border-border bg-background shadow-md hover:border-primary">
              <GripVertical className="size-4 text-muted-foreground" aria-hidden />
            </button>
          </div>
          {picked !== null && (() => { const P = ICONS[picked]; return (
            <div className="mt-6 flex items-center gap-4 rounded-2xl bg-muted p-4">
              <span className="flex size-16 items-center justify-center rounded-xl bg-background"><P className="size-8" aria-hidden /></span>
              <span><span className="block font-mono font-strong">{NAMES[picked]}</span><code className="text-sm text-muted-foreground">{`import { ${Object.keys(ICON_MAP)[picked]} } from 'lucide-react'`}</code></span>
            </div>
          ) })()}
        </div>
      </div>
    </div>
  )
}
