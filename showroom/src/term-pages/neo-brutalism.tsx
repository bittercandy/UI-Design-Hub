import { useState, type ReactNode } from 'react'
import { ArrowRight, BookOpen, Minus, Plus, ShoppingBag, Star, Stamp, X } from 'lucide-react'
import { cn } from '../lib/cn'

// 新粗野主义 · Neo-Brutalism —— 「ZINE FEST」独立出版市集：粗描边、零模糊硬投影、高饱和平涂
const BORDERS = { 细: 'border-2', 粗: 'border-4' } as const
type BorderId = keyof typeof BORDERS
const PALETTES = {
  警示黄: ['bg-warning text-warning-foreground', 'bg-brand text-brand-foreground', 'bg-info text-info-foreground'],
  图表色: ['bg-chart-1 text-primary-foreground', 'bg-chart-4 text-primary-foreground', 'bg-chart-2 text-primary-foreground'],
  单色: ['bg-foreground text-background', 'bg-card text-card-foreground', 'bg-muted text-foreground']
} as const
type PaletteId = keyof typeof PALETTES
const ZINES = [
  { id: 'z1', title: '凌晨四点的复印店', by: '纸鸢工作室', price: 38, pages: 48, tag: '摄影' },
  { id: 'z2', title: '不完美字体图鉴', by: 'Type Riot', price: 56, pages: 72, tag: '字体' },
  { id: 'z3', title: '社区菜市场地图', by: '城市漫游者', price: 24, pages: 32, tag: '插画' },
  { id: 'z4', title: '失败原型博物馆', by: 'Proto Club', price: 45, pages: 64, tag: '设计' }
]

/** 硬投影：背后一块同形的 foreground 色块按 offset 平移；按下时主体位移、投影消失 */
function Slab({ offset, border, className, children, onClick, label, pressed }: {
  offset: number; border: BorderId; className?: string; children: ReactNode; onClick?: () => void; label?: string; pressed?: boolean
}) {
  const [down, setDown] = useState(false)
  const sunk = down || pressed
  const body = cn('relative block border-foreground transition-transform duration-75', BORDERS[border], className)
  return (
    <span className="relative inline-block w-full">
      <span aria-hidden className="absolute inset-0 bg-foreground" style={{ transform: `translate(${offset}px, ${offset}px)` }} />
      {onClick
        ? <button type="button" aria-label={label} aria-pressed={pressed} onClick={onClick} onPointerDown={() => setDown(true)} onPointerUp={() => setDown(false)} onPointerLeave={() => setDown(false)}
            className={cn(body, 'w-full text-left')} style={{ transform: sunk ? `translate(${offset}px, ${offset}px)` : 'none' }}>{children}</button>
        : <span className={body}>{children}</span>}
    </span>
  )
}

export default function NeoBrutalismZineFest() {
  const [offset, setOffset] = useState(6)
  const [border, setBorder] = useState<BorderId>('粗')
  const [palette, setPalette] = useState<PaletteId>('警示黄')
  const [tilt, setTilt] = useState(true)
  const [cart, setCart] = useState<Record<string, number>>({ z2: 1 })
  const [filter, setFilter] = useState('全部')
  const C = PALETTES[palette]
  const S = { offset, border }
  const count = Object.values(cart).reduce((a, b) => a + b, 0)
  const total = ZINES.reduce((a, z) => a + (cart[z.id] ?? 0) * z.price, 0)
  const add = (id: string, d: number) => setCart(c => ({ ...c, [id]: Math.max(0, (c[id] ?? 0) + d) }))
  const list = filter === '全部' ? ZINES : ZINES.filter(z => z.tag === filter)

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background font-strong text-foreground">
      <header className={cn('flex items-center justify-between border-b-4 border-foreground px-6 py-4 lg:px-12', C[0])}>
        <span className="sr-h text-2xl uppercase">Zine Fest '26</span>
        <span className="hidden text-sm uppercase md:block">旧仓库 B2 · 12.20–12.21 · 免费入场</span>
        <span className="flex items-center gap-2 border-2 border-foreground bg-background px-3 py-1 text-sm text-foreground"><ShoppingBag className="size-4" aria-hidden />{count} 本 · ¥{total}</span>
      </header>

      <section className="grid gap-10 px-6 py-12 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:px-12">
        <div>
          <span className={cn('inline-flex items-center gap-2 border-2 border-foreground px-3 py-1 text-sm uppercase', C[1], tilt && '-rotate-2')}><Stamp className="size-4" aria-hidden />第 9 届 · 120 个摊位</span>
          <h1 className="sr-h mt-6 text-6xl uppercase leading-none lg:text-8xl">印出来<br /><span className={cn('inline-block border-4 border-foreground px-3', C[2], tilt && 'rotate-1')}>才算数</span></h1>
          <p className="mt-8 max-w-xl text-xl">两天、一个地下仓库、一百多位独立出版人。没有算法推荐，只有订书钉、油墨味和面对面的交易。</p>
          <div className="mt-8 flex flex-wrap gap-5">
            <span className="w-48"><Slab {...S} onClick={() => add('z1', 1)} label="领取入场券" className={cn('px-5 py-3 text-lg uppercase', C[0])}><span className="flex items-center justify-between">领入场券<ArrowRight className="size-5" aria-hidden /></span></Slab></span>
            <span className="w-40"><Slab {...S} onClick={() => setFilter('全部')} className="bg-background px-5 py-3 text-lg uppercase">逛摊位</Slab></span>
          </div>
        </div>

        <Slab {...S} className={cn('p-6', tilt && 'rotate-1', C[1])}>
          <p className="text-sm uppercase">调参 · 粗野配方</p>
          <label className="mt-4 block text-sm">硬投影偏移 <span className="sr-num">{offset}px</span>
            <input type="range" min={0} max={14} value={offset} onChange={e => setOffset(Number(e.target.value))} className="mt-1 w-full accent-foreground" /></label>
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            {(Object.keys(BORDERS) as BorderId[]).map(b => (
              <button key={b} type="button" aria-pressed={border === b} onClick={() => setBorder(b)} className={cn('border-2 border-foreground px-3 py-1', border === b ? 'bg-foreground text-background' : 'bg-background text-foreground')}>{b}描边</button>
            ))}
            <button type="button" aria-pressed={tilt} onClick={() => setTilt(!tilt)} className={cn('border-2 border-foreground px-3 py-1', tilt ? 'bg-foreground text-background' : 'bg-background text-foreground')}>贴纸歪斜</button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            {(Object.keys(PALETTES) as PaletteId[]).map(p => (
              <button key={p} type="button" aria-pressed={palette === p} onClick={() => setPalette(p)} className={cn('flex items-center gap-2 border-2 border-foreground px-3 py-1', palette === p ? 'bg-foreground text-background' : 'bg-background text-foreground')}>
                <span className={cn('size-3 border border-foreground', PALETTES[p][0].split(' ')[0])} />{p}
              </button>
            ))}
          </div>
          <p className="mt-4 text-xs">:active → translate({offset}px, {offset}px) + 投影归零。高端奢侈与沉静阅读产品忌用。</p>
        </Slab>
      </section>

      <section className="border-t-4 border-foreground px-6 py-12 lg:px-12" aria-label="摊位精选">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 className="sr-h text-5xl uppercase">摊位精选</h2>
          <div className="flex flex-wrap gap-2">
            {['全部', '摄影', '字体', '插画', '设计'].map(t => (
              <button key={t} type="button" aria-pressed={filter === t} onClick={() => setFilter(t)} className={cn('border-2 border-foreground px-4 py-1.5 text-sm', filter === t ? C[0] : 'bg-background')}>{t}</button>
            ))}
          </div>
        </div>
        <div className="grid gap-8 sm:grid-cols-2 xl:grid-cols-4">
          {list.map((z, i) => (
            <Slab key={z.id} {...S} className={cn('flex flex-col bg-card text-card-foreground', tilt && (i % 2 ? 'rotate-1' : '-rotate-1'))}>
              <span className={cn('flex aspect-[4/3] items-center justify-center border-b-4 border-foreground', C[i % 3])}>
                <BookOpen className="size-16" aria-hidden />
              </span>
              <span className="flex flex-1 flex-col p-4">
                <span className="flex items-center justify-between text-xs uppercase"><span className="border-2 border-foreground px-2">{z.tag}</span><span className="flex items-center gap-1"><Star className="size-3.5" aria-hidden />{z.pages} 页</span></span>
                <span className="sr-h mt-3 text-xl">{z.title}</span>
                <span className="text-sm">{z.by}</span>
                <span className="mt-4 flex items-center justify-between">
                  <span className="sr-num text-2xl">¥{z.price}</span>
                  <span className="flex items-center border-2 border-foreground">
                    <button type="button" aria-label="减少" onClick={() => add(z.id, -1)} className="p-1.5 hover:bg-foreground hover:text-background">{cart[z.id] ? <Minus className="size-4" /> : <X className="size-4" />}</button>
                    <span className="sr-num w-8 border-x-2 border-foreground text-center">{cart[z.id] ?? 0}</span>
                    <button type="button" aria-label="增加" onClick={() => add(z.id, 1)} className="p-1.5 hover:bg-foreground hover:text-background"><Plus className="size-4" /></button>
                  </span>
                </span>
              </span>
            </Slab>
          ))}
        </div>
      </section>
    </div>
  )
}
