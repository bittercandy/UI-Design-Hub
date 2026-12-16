import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Aperture, Bookmark, Camera, Heart, Mountain, Shuffle, Sunset, Trees, Waves } from 'lucide-react'
import { cn } from '../lib/cn'

// 瀑布流布局 · Masonry —— 「Lumière」摄影灵感墙：等宽列按“最短列优先”逐张放置，高度各异也不留空洞
type Shot = { id: number; h: number; tag: string; title: string; by: string; tone: string; icon: typeof Camera; likes: number }
const TAGS = ['全部', '山野', '海岸', '城市', '黄昏'] as const
const TONES = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5', 'bg-chart-6', 'bg-info', 'bg-success']
const META: [string, string, typeof Camera][] = [['山野', '云海之上', Mountain], ['海岸', '退潮之后', Waves], ['城市', '霓虹雨夜', Camera], ['黄昏', '最后一束光', Sunset], ['山野', '松林雾晨', Trees]]
const BY = ['林间', 'Aiko', '老周', 'Mateo', '小满', 'Nina', '阿木', 'Kenji']
const SHOTS: Shot[] = Array.from({ length: 24 }, (_, i) => {
  const [tag, title, icon] = META[(i * 7) % META.length]
  return { id: i, h: [220, 320, 260, 380, 200, 300, 340, 240][(i * 5) % 8], tag, title: `${title} #${i + 1}`, by: BY[i % BY.length], tone: TONES[(i * 3) % TONES.length], icon, likes: 40 + ((i * 37) % 300) }
})

export default function MasonryInspirationWall() {
  const [cols, setCols] = useState(4)
  const [gap, setGap] = useState(16)
  const [tag, setTag] = useState<(typeof TAGS)[number]>('全部')
  const [order, setOrder] = useState(SHOTS.map(s => s.id))
  const [liked, setLiked] = useState<Set<number>>(new Set([3, 8]))
  const [saved, setSaved] = useState<Set<number>>(new Set())
  const [showCols, setShowCols] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(1200)

  useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const list = useMemo(() => order.map(id => SHOTS[id]).filter(s => tag === '全部' || s.tag === tag), [order, tag])
  // 最短列优先：每张卡片放进当前最矮的列，记录 x / y
  const layout = useMemo(() => {
    const colW = (width - gap * (cols - 1)) / cols
    const heights = Array(cols).fill(0) as number[]
    const pos = list.map(s => {
      const c = heights.indexOf(Math.min(...heights))
      const h = s.h * (colW / 280) + 64
      const p = { id: s.id, x: c * (colW + gap), y: heights[c], w: colW, h, c }
      heights[c] += h + gap
      return p
    })
    return { pos, height: Math.max(0, ...heights) - gap, colW, heights }
  }, [list, cols, gap, width])

  const toggle = (set: Set<number>, id: number, fn: (s: Set<number>) => void) => { const n = new Set(set); if (n.has(id)) n.delete(id); else n.add(id); fn(n) }

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background text-foreground">
      <header className="sticky top-0 z-20 flex flex-wrap items-center gap-4 border-b border-border bg-background/90 px-6 py-4 backdrop-blur-md lg:px-12">
        <span className="flex items-center gap-2 text-xl font-strong"><Aperture className="size-6 text-primary" aria-hidden />Lumière</span>
        <nav className="flex gap-1" aria-label="分类">
          {TAGS.map(t => (
            <button key={t} type="button" aria-pressed={tag === t} onClick={() => setTag(t)} className={cn('rounded-full px-4 py-1.5 text-sm transition-colors', tag === t ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted')}>{t}</button>
          ))}
        </nav>
        <div className="ml-auto flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2">列数<input type="range" min={2} max={6} value={cols} onChange={e => setCols(Number(e.target.value))} className="w-24 accent-primary" /><span className="sr-num w-4">{cols}</span></label>
          <label className="flex items-center gap-2">间距<input type="range" min={4} max={32} step={2} value={gap} onChange={e => setGap(Number(e.target.value))} className="w-24 accent-primary" /><span className="sr-num w-8">{gap}px</span></label>
          <button type="button" aria-pressed={showCols} onClick={() => setShowCols(!showCols)} className={cn('rounded-full border border-border px-3 py-1', showCols && 'bg-foreground text-background')}>显示列高</button>
          <button type="button" onClick={() => setOrder(o => [...o].sort(() => Math.random() - 0.5))} className="flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-primary-foreground"><Shuffle className="size-4" aria-hidden />打乱</button>
        </div>
      </header>

      <section className="px-6 py-10 lg:px-12">
        <h1 className="sr-h text-4xl lg:text-5xl">今日灵感 · {list.length} 张</h1>
        <p className="mt-2 text-muted-foreground">等宽 {cols} 列，每张照片落入当前最矮的一列 —— 高低错落，却没有一处空洞。</p>

        <div ref={wrap} className="relative mt-8 transition-[height] duration-300" style={{ height: layout.height }}>
          {showCols && layout.heights.map((h, c) => (
            <div key={c} aria-hidden className="absolute top-0 border-x border-dashed border-primary/40 bg-primary/5" style={{ left: c * (layout.colW + gap), width: layout.colW, height: h - gap }}>
              <span className="sr-num absolute -top-6 left-1 text-xs text-primary">列 {c + 1} · {Math.round(h)}px</span>
            </div>
          ))}
          {layout.pos.map(p => {
            const s = SHOTS[p.id]
            const Icon = s.icon
            return (
              <article key={p.id} className="group absolute top-0 left-0 flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-[transform,width,height] duration-300 ease-out"
                style={{ width: p.w, height: p.h, transform: `translate(${p.x}px, ${p.y}px)` }}>
                <div className={cn('relative flex flex-1 items-center justify-center', s.tone)}>
                  <Icon className="size-12 text-primary-foreground opacity-60" aria-hidden />
                  <span className="absolute inset-x-0 bottom-0 h-1/3 bg-shade-ink" />
                  <button type="button" aria-label={saved.has(p.id) ? '取消收藏' : '收藏'} onClick={() => toggle(saved, p.id, setSaved)}
                    className={cn('absolute top-3 right-3 rounded-full p-2 transition-opacity', saved.has(p.id) ? 'bg-background text-primary' : 'bg-background/80 opacity-0 group-hover:opacity-100 focus-visible:opacity-100')}>
                    <Bookmark className={cn('size-4', saved.has(p.id) && 'fill-current')} />
                  </button>
                </div>
                <div className="flex h-16 shrink-0 items-center justify-between px-4">
                  <span className="min-w-0"><span className="block truncate text-sm font-strong">{s.title}</span><span className="text-xs text-muted-foreground">@{s.by} · {s.tag}</span></span>
                  <button type="button" aria-label="喜欢" aria-pressed={liked.has(p.id)} onClick={() => toggle(liked, p.id, setLiked)} className="flex items-center gap-1 text-sm text-muted-foreground">
                    <Heart className={cn('size-4', liked.has(p.id) && 'fill-destructive text-destructive')} aria-hidden /><span className="sr-num">{s.likes + (liked.has(p.id) ? 1 : 0)}</span>
                  </button>
                </div>
              </article>
            )
          })}
        </div>
        <p className="mt-10 text-center text-sm text-muted-foreground">JS 最短列放置 + transform 过渡 320ms · 有阅读顺序或需横向比对的内容不宜用瀑布流</p>
      </section>
    </div>
  )
}
