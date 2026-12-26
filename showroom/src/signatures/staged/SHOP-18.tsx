import { useId, useReducer, useRef, useState, type ReactNode } from 'react'
import { Heart, Minus, Plus, ShoppingBag, X } from 'lucide-react'
import { Button } from '../../components/ui/button'
import { cn } from '../../lib/cn'

type Kind = '陶' | '木' | '织' | '铜'
type View = '正面' | '近看' | '材质'

/** 尺寸档位对应的陈列缩放：类名驱动过渡，数值驱动标高线 */
const SCALE = { s: ['scale-72', 0.72], m: ['scale-86', 0.86], l: ['scale-100', 1] } as const

interface Material { name: string; tone: string }
interface Size { name: string; dim: string; height: number; price: number; scale: keyof typeof SCALE }
export interface Product {
  id: string
  name: string
  kind: Kind
  note: string
  care: string
  stock: number
  materials: Material[]
  sizes: Size[]
  /** 悬挂类单品从上沿缩放，落地类从窗台缩放 */
  hang?: boolean
  /** 图形上下沿与近看取景框，坐标系 0 0 400 400，窗台为 y=400 */
  span: [number, number]
  crop: string
  body: string
}

export const PRODUCTS: Product[] = [
  {
    id: 'vase', name: '拢口瓶', kind: '陶', stock: 4,
    note: '手拉坯，瓶口向内收了半指宽，插一两枝就能立住。釉薄处会透出胎色，每只的深浅都不同。',
    care: '清水冲洗，倒扣晾干。',
    materials: [{ name: '青釉炻器', tone: 'text-chart-3' }, { name: '赤陶素烧', tone: 'text-primary' }, { name: '灰釉炻器', tone: 'text-muted-foreground' }],
    sizes: [
      { name: '小', dim: '口径 5 × 高 18 cm', height: 18, price: 460, scale: 's' },
      { name: '中', dim: '口径 7 × 高 24 cm', height: 24, price: 680, scale: 'm' },
      { name: '大', dim: '口径 9 × 高 32 cm', height: 32, price: 980, scale: 'l' }
    ],
    span: [44, 400], crop: '110 36 180 180',
    body: 'M168 52 C168 92 174 116 146 148 C94 200 84 252 98 306 C108 350 134 384 152 400 H248 C266 384 292 350 302 306 C316 252 306 200 254 148 C226 116 232 92 232 52 C232 41 168 41 168 52 Z'
  },
  {
    id: 'pot', name: '提梁壶', kind: '陶', stock: 3,
    note: '壶把用整根藤条弯成，提着不烫手。出水口削得很薄，收水干脆，不会沿壶身往下淌。',
    care: '可用炭炉与电陶炉，忌骤冷。',
    materials: [{ name: '赤陶素烧', tone: 'text-primary' }, { name: '蜜釉粗陶', tone: 'text-chart-2' }, { name: '青釉炻器', tone: 'text-chart-3' }],
    sizes: [
      { name: '两人', dim: '容量 480 ml，连把高 17 cm', height: 17, price: 720, scale: 'm' },
      { name: '四人', dim: '容量 850 ml，连把高 21 cm', height: 21, price: 890, scale: 'l' }
    ],
    span: [70, 400], crop: '180 170 180 180',
    body: 'M96 296 C96 232 140 200 200 200 C260 200 304 232 304 296 C304 350 274 390 246 400 H154 C126 390 96 350 96 296 Z'
  },
  {
    id: 'stool', name: '三足圆凳', kind: '木', stock: 5,
    note: '三条腿在不平的地面也稳。榫头从凳面穿出再磨平，坐久了，那三个圆点会先亮起来。',
    care: '每年擦一次木蜡油。',
    materials: [{ name: '榉木', tone: 'text-chart-2' }, { name: '胡桃木', tone: 'text-primary' }],
    sizes: [
      { name: '矮凳', dim: '面径 30 × 高 28 cm', height: 28, price: 560, scale: 's' },
      { name: '坐凳', dim: '面径 34 × 高 44 cm', height: 44, price: 780, scale: 'l' }
    ],
    span: [124, 400], crop: '70 104 170 170',
    body: 'M92 124 H308 C318 124 322 134 322 146 C322 160 314 168 304 168 H96 C86 168 78 160 78 146 C78 134 82 124 92 124 Z'
  },
  {
    id: 'apron', name: '亚麻围裙', kind: '织', stock: 8, hang: true,
    note: '水洗亚麻，第一次穿就是软的。前袋按手掌的斜度缝，揉泥、做饭时一伸手就能擦到。',
    care: '30℃ 机洗，不必熨烫。',
    materials: [{ name: '石青亚麻', tone: 'text-chart-8' }, { name: '茜红亚麻', tone: 'text-chart-5' }, { name: '灰亚麻', tone: 'text-muted-foreground' }],
    sizes: [
      { name: 'S', dim: '衣长 78 cm，适合身高 150–162', height: 78, price: 320, scale: 's' },
      { name: 'M', dim: '衣长 86 cm，适合身高 160–172', height: 86, price: 320, scale: 'm' },
      { name: 'L', dim: '衣长 94 cm，适合身高 170–185', height: 94, price: 340, scale: 'l' }
    ],
    span: [96, 372], crop: '110 190 180 180',
    body: 'M156 96 H244 C246 136 262 160 302 172 C308 240 306 310 298 372 H102 C94 310 92 240 98 172 C138 160 154 136 156 96 Z'
  },
  {
    id: 'throw', name: '羊毛盖毯', kind: '织', stock: 6, hang: true,
    note: '用没染过的粗纺羊毛做底，只在两端织入色纱。分量压得住腿，午睡时不会滑到地上。',
    care: '干洗，或冷水手洗后平铺。',
    materials: [{ name: '灰羊毛', tone: 'text-muted-foreground' }, { name: '苔绿羊毛', tone: 'text-chart-6' }, { name: '茜红羊毛', tone: 'text-chart-5' }],
    sizes: [
      { name: '膝毯', dim: '90 × 130 cm', height: 130, price: 590, scale: 's' },
      { name: '盖毯', dim: '130 × 180 cm', height: 180, price: 860, scale: 'l' }
    ],
    span: [70, 356], crop: '80 200 180 180',
    body: 'M88 70 H312 V340 H88 Z'
  },
  {
    id: 'candle', name: '锻铜烛台', kind: '铜', stock: 2,
    note: '一整块铜料锻打成形，锤痕留在表面。不上保护漆，用得越久颜色越深。',
    care: '干布擦拭即可，想要亮色可用铜膏。',
    materials: [{ name: '黄铜', tone: 'text-chart-6' }, { name: '紫铜', tone: 'text-chart-5' }],
    sizes: [
      { name: '矮', dim: '底径 11 × 高 14 cm', height: 14, price: 380, scale: 's' },
      { name: '高', dim: '底径 13 × 高 26 cm', height: 26, price: 520, scale: 'l' }
    ],
    span: [160, 400], crop: '115 225 170 170',
    body: 'M160 160 H240 C240 188 226 200 212 204 V330 C216 360 280 366 290 400 H110 C120 366 184 360 188 330 V204 C174 200 160 188 160 160 Z'
  }
]

export interface BagLine { key: string; product: string; material: string; size: string; price: number; stock: number; qty: number }
export type BagAction =
  | { type: 'add'; line: BagLine }
  | { type: 'qty'; key: string; qty: number }
  | { type: 'remove'; key: string }

const clamp = (n: number, max: number) => Math.max(1, Math.min(max, n))

export function toLine(p: Product, material: string, size: string, qty: number): BagLine {
  const price = p.sizes.find(s => s.name === size)!.price
  return { key: [p.id, material, size].join('|'), product: p.id, material, size, price, stock: p.stock, qty }
}

export function bagReducer(bag: BagLine[], action: BagAction): BagLine[] {
  switch (action.type) {
    case 'add': {
      const { line } = action
      return bag.some(l => l.key === line.key)
        ? bag.map(l => l.key === line.key ? { ...l, qty: clamp(l.qty + line.qty, l.stock) } : l)
        : [...bag, { ...line, qty: clamp(line.qty, line.stock) }]
    }
    case 'qty': return bag.map(l => l.key === action.key ? { ...l, qty: clamp(action.qty, l.stock) } : l)
    case 'remove': return bag.filter(l => l.key !== action.key)
  }
}

const FREE_SHIPPING = 800
const SHIPPING = 18

export function summarize(bag: BagLine[]) {
  const count = bag.reduce((n, l) => n + l.qty, 0)
  const subtotal = bag.reduce((n, l) => n + l.qty * l.price, 0)
  const shipping = count === 0 || subtotal >= FREE_SHIPPING ? 0 : SHIPPING
  return { count, subtotal, shipping, total: subtotal + shipping, untilFree: Math.max(0, FREE_SHIPPING - subtotal) }
}

const yuan = (n: number) => `¥${n.toLocaleString('zh-CN')}`
const productOf = (id: string) => PRODUCTS.find(p => p.id === id)!
const FILTERS = ['全部', '陶', '木', '织', '铜', '收藏'] as const
type Filter = (typeof FILTERS)[number]
const VIEWS: View[] = ['正面', '近看', '材质']
const START_BAG = [toLine(PRODUCTS[5], '黄铜', '矮', 1)]

/* ---------- 几何陈列图：形体取 currentColor，明暗只用 shade / background 令牌 ---------- */

const steps = (n: number) => Array.from({ length: n }, (_, i) => i)

/** 每种材质自己的工艺痕迹：拉坯弦纹、木纹、经纬、锤痕 */
function Grain({ kind }: { kind: Kind }) {
  const line = 'fill-none stroke-shade-ink'
  if (kind === '陶') return (
    <>
      {steps(17).map(i => <path key={i} className={line} strokeWidth={i % 3 ? 2 : 5} d={`M0 ${i * 25} Q100 ${i * 25 + 7} 200 ${i * 25} T400 ${i * 25}`} />)}
      {steps(46).map(i => <circle key={i} className="fill-background/50" cx={(i * 97) % 400} cy={(i * 61 + 13) % 400} r={1 + (i % 3)} />)}
    </>
  )
  if (kind === '木') return (
    <>{steps(15).map(i => <path key={i} className={line} strokeWidth={i % 4 ? 3 : 7} d={`M0 ${i * 30 - 10} C120 ${i * 30 - 34} 180 ${i * 30 + 26} 400 ${i * 30 - 4}`} />)}</>
  )
  if (kind === '织') return (
    <>
      <g className={line} strokeWidth="6" strokeDasharray="10 10">
        {steps(40).map(i => <path key={i} d={`M${i % 2 ? 10 : 0} ${i * 10 + 5} H400`} />)}
      </g>
      <g className="fill-none stroke-background/25" strokeWidth="2">{steps(40).map(i => <path key={i} d={`M${i * 10} 0 V400`} />)}</g>
    </>
  )
  return (
    <>{steps(88).map(i => (
      <ellipse key={i} className={i % 3 ? 'fill-shade-ink' : 'fill-background/20'} cx={(i % 8) * 54 + (Math.floor(i / 8) % 2) * 27} cy={Math.floor(i / 8) * 40} rx="22" ry="17" />
    ))}</>
  )
}

/** 不属于主体轮廓的附件，分别画在主体之后与之前 */
const BEHIND: Record<string, ReactNode> = {
  pot: (
    <>
      <path className="fill-none stroke-muted-foreground" strokeWidth="13" strokeLinecap="round" d="M128 226 C104 38 296 38 272 226" />
      <path fill="currentColor" d="M288 262 C322 252 324 222 344 204 L362 218 C354 262 334 306 292 326 Z" />
    </>
  ),
  stool: (
    <>
      <path fill="currentColor" d="M188 160 H212 L208 384 H192 Z" />
      <path className="fill-shade-ink" d="M188 160 H212 L208 384 H192 Z" />
      <path fill="currentColor" d="M112 160 H142 L104 400 H86 Z M258 160 H288 L314 400 H296 Z" />
    </>
  ),
  apron: (
    <>
      <path className="fill-none stroke-muted-foreground" strokeWidth="6" d="M166 100 C166 40 186 16 200 16 C214 16 234 40 234 100" />
      <path className="fill-none stroke-muted-foreground" strokeWidth="6" strokeLinecap="round" d="M100 178 C66 190 70 250 58 292 M300 178 C334 190 330 250 342 292" />
      <circle className="fill-foreground" cx="200" cy="14" r="7" />
    </>
  ),
  throw: (
    <>
      <path className="fill-none stroke-foreground" strokeWidth="2" d="M96 66 L200 6 L304 66" />
      <path className="fill-none stroke-foreground" strokeWidth="9" strokeLinecap="round" d="M62 66 H338" />
      <g stroke="currentColor" strokeWidth="4">{steps(19).map(i => <path key={i} d={`M${92 + i * 12} 336 V356`} />)}</g>
    </>
  ),
  candle: (
    <>
      <path className="fill-foreground" d="M184 48 H216 V166 H184 Z" />
      <path className="fill-none stroke-foreground" strokeWidth="3" strokeLinecap="round" d="M200 48 V34" />
    </>
  )
}

const FRONT: Record<string, ReactNode> = {
  vase: (
    <>
      <path className="fill-shade-ink" d="M121 344 C146 360 170 340 206 352 C240 364 262 344 280 346 C270 370 256 390 248 400 H152 C140 390 128 370 121 344 Z" />
      <ellipse className="fill-overlay" cx="200" cy="51" rx="27" ry="5" />
    </>
  ),
  pot: (
    <>
      <path className="fill-none stroke-shade-ink" strokeWidth="6" d="M140 222 C170 236 230 236 260 222" />
      <path fill="currentColor" d="M184 182 C176 160 224 160 216 182 L222 202 H178 Z" />
    </>
  ),
  stool: <g className="fill-shade-ink"><rect x="112" y="132" width="26" height="9" rx="4" /><rect x="187" y="132" width="26" height="9" rx="4" /><rect x="262" y="132" width="26" height="9" rx="4" /></g>,
  apron: (
    <>
      <path className="fill-shade-ink" d="M142 226 H258 L250 298 H150 Z" />
      <path className="fill-none stroke-background/60" strokeWidth="2.5" strokeDasharray="7 5" d="M148 232 H252 L245 292 H155 Z M200 232 V292" />
    </>
  ),
  throw: (
    <g className="stroke-background/70"><path strokeWidth="14" d="M88 282 H312" /><path strokeWidth="5" d="M88 300 H312 M88 264 H312 M88 96 H312" /></g>
  ),
  candle: <path className="fill-none stroke-shade-ink" strokeWidth="6" d="M160 172 H240 M188 214 H212 M188 322 H212" />
}

function Figure({ product: p, tone, view = '正面', scale, label }: { product: Product; tone: string; view?: View; scale?: Size; label?: string }) {
  const clip = useId()
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true }
  if (view === '材质') return (
    <svg viewBox="0 0 400 400" className={cn('block w-full', tone)} {...a11y}>
      <defs><clipPath id={clip}><rect x="50" y="60" width="300" height="340" /></clipPath></defs>
      <g clipPath={`url(#${clip})`}><rect width="400" height="400" fill="currentColor" /><Grain kind={p.kind} /></g>
    </svg>
  )
  const [top, bottom] = p.span
  const [zoom, k] = SCALE[scale?.scale ?? 'l']
  const motion = cn('transition-transform duration-300 ease-out motion-reduce:transition-none', p.hang ? 'origin-top' : 'origin-bottom', zoom)
  const y = (v: number) => p.hang ? v * k : 400 - (400 - v) * k
  return (
    <svg viewBox={view === '近看' ? p.crop : '0 0 400 400'} className={cn('block w-full', tone)} {...a11y}>
      <defs><clipPath id={clip}><path d={p.body} /></clipPath></defs>
      <g className={view === '正面' ? motion : undefined}>
        {BEHIND[p.id]}
        <path d={p.body} fill="currentColor" />
        <g clipPath={`url(#${clip})`}>
          {view === '近看' && <Grain kind={p.kind} />}
          <path className="fill-shade-ink" d="M236 0 C262 120 268 280 226 400 H400 V0 Z" />
        </g>
        {FRONT[p.id]}
      </g>
      {scale && view === '正面' && (
        <g className="text-muted-foreground">
          <path className="fill-none stroke-current" d={`M372 ${y(top)} H388 M380 ${y(top)} V${y(bottom)} M372 ${y(bottom)} H388`} />
          <text x="370" y={y(bottom) - 10} textAnchor="end" fontSize="15" fill="currentColor" className="sr-num">{scale.height} cm</text>
        </g>
      )}
    </svg>
  )
}

/** 系列名逐字放大到整栏宽，字脚与单品同立在窗台上 */
function Glyph({ children }: { children: string }) {
  return (
    <svg viewBox="0 0 100 94" className="block w-full" aria-hidden>
      <text x="50" y="86" textAnchor="middle" fontSize="98" fill="currentColor" className="sr-h">{children}</text>
    </svg>
  )
}

/* ---------- 控件 ---------- */

function Choice({ name, value, checked, onChange, children }: { name: string; value: string; checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label className="flex min-h-touch cursor-pointer items-center gap-2 rounded-sm border border-border px-3 hover:border-foreground has-checked:border-foreground has-checked:bg-foreground has-checked:text-background has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} className="sr-only" />
      {children}
    </label>
  )
}

function Stepper({ value, max, onChange, label }: { value: number; max: number; onChange: (n: number) => void; label: string }) {
  const step = 'grid size-touch place-items-center hover:bg-accent disabled:pointer-events-none disabled:opacity-40'
  return (
    <div role="group" aria-label={label} className="flex w-fit items-center rounded-sm border border-border">
      <button type="button" className={step} aria-label="减少一件" disabled={value <= 1} onClick={() => onChange(value - 1)}><Minus className="size-4" aria-hidden /></button>
      <output className="sr-num w-8 text-center">{value}</output>
      <button type="button" className={step} aria-label="增加一件" disabled={value >= max} onClick={() => onChange(value + 1)}><Plus className="size-4" aria-hidden /></button>
    </div>
  )
}

export default function Shop18() {
  const [id, setId] = useState(PRODUCTS[0].id)
  const [material, setMaterial] = useState(PRODUCTS[0].materials[0].name)
  const [sizeName, setSizeName] = useState('中')
  const [view, setView] = useState<View>('正面')
  const [qty, setQty] = useState(1)
  const [filter, setFilter] = useState<Filter>('全部')
  const [saved, setSaved] = useState<string[]>(['stool'])
  const [bag, dispatch] = useReducer(bagReducer, START_BAG)
  const [notice, setNotice] = useState('')
  const drawer = useRef<HTMLDialogElement>(null)
  const stage = useRef<HTMLElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const bagTitle = useRef<HTMLHeadingElement>(null)
  const group = useId()

  const product = productOf(id)
  const mat = product.materials.find(m => m.name === material)!
  const size = product.sizes.find(s => s.name === sizeName)!
  const line = toLine(product, material, sizeName, qty)
  const left = product.stock - (bag.find(l => l.key === line.key)?.qty ?? 0)
  const sum = summarize(bag)
  const isSaved = saved.includes(id)
  const shelf = PRODUCTS.filter(p => filter === '全部' || (filter === '收藏' ? saved.includes(p.id) : p.kind === filter))

  const toggleSaved = (pid: string) => setSaved(s => s.includes(pid) ? s.filter(x => x !== pid) : [...s, pid])
  const openBag = () => { setNotice(''); drawer.current?.showModal() }
  const pickMaterial = (name: string) => { setMaterial(name); setQty(1) }
  const pickSize = (name: string) => { setSizeName(name); setQty(1) }
  const display = (p: Product) => {
    setId(p.id)
    setMaterial(p.materials[0].name)
    setSizeName(p.sizes[p.sizes.length === 3 ? 1 : p.sizes.length - 1].name)
    setView('正面')
    setQty(1)
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    stage.current?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' })
    title.current?.focus({ preventScroll: true })
  }
  // 被移除的按钮会带走焦点，交还给抽屉标题
  const remove = (key: string) => {
    dispatch({ type: 'remove', key })
    bagTitle.current?.focus()
  }
  const add = () => {
    dispatch({ type: 'add', line })
    setQty(1)
    openBag()
  }

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background px-4 pb-12 text-foreground lg:px-10">
      <header className="flex items-center justify-between gap-4 py-4">
        <div className="flex items-baseline gap-4">
          <span className="sr-h text-xl">粗坯</span>
          <span className="hidden text-muted-foreground sm:inline">手作器物店</span>
        </div>
        <button type="button" onClick={openBag} aria-haspopup="dialog" className="flex min-h-touch items-center gap-2 rounded-sm px-3 hover:bg-accent">
          <ShoppingBag className="size-icon" aria-hidden />购物袋
          <span className="sr-num" aria-live="polite">{sum.count} 件</span>
        </button>
      </header>

      <main>
        <section ref={stage} aria-label="主推橱窗" className="scroll-mt-4">
          <div className="pt-4">
            <h1 className="sr-only">2026 冬季系列：慢火</h1>
            <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
              <p className="max-w-md text-balance">2026 冬季系列。柴窑连烧四天三夜，火走得慢，釉色才沉得下去。</p>
              <div role="group" aria-label="单品视角" className="flex gap-1">
                {VIEWS.map(v => (
                  <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
                    className={cn('min-h-touch border-b-2 px-3', view === v ? 'border-foreground font-strong' : 'border-transparent text-muted-foreground hover:text-foreground')}>{v}</button>
                ))}
              </div>
            </div>
            <div className="mt-6 grid grid-cols-2 items-end gap-x-4 gap-y-8 border-b-2 border-foreground md:grid-cols-3 lg:gap-x-8">
              <Glyph>慢</Glyph>
              <div className="order-last col-span-2 mx-auto w-full max-w-sm md:order-none md:col-span-1 md:max-w-none">
                <Figure product={product} tone={mat.tone} view={view} scale={size} label={`${product.name}，${material}，${sizeName}，${view}`} />
              </div>
              <Glyph>火</Glyph>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-4">
              <h2 ref={title} tabIndex={-1} className="text-lg outline-none md:text-xl">
                {product.name}<span className="ml-3 font-sans text-base font-body tracking-normal text-muted-foreground">{material}</span>
              </h2>
              <p className="sr-num text-lg md:text-xl">{yuan(size.price)}</p>
            </div>
          </div>

          <div className="grid gap-8 py-8 md:grid-cols-2 lg:grid-cols-3">
            <div className="md:max-lg:col-span-2">
              <p className="sr-prose max-w-md">{product.note}</p>
              <p className="mt-3 text-muted-foreground">{product.care}</p>
            </div>
            <div className="space-y-6">
              <fieldset>
                <legend className="mb-2 font-strong">材质</legend>
                <div className="flex flex-wrap gap-2">
                  {product.materials.map(m => (
                    <Choice key={m.name} name={group + 'm'} value={m.name} checked={m.name === material} onChange={() => pickMaterial(m.name)}>
                      <span className={cn('size-4 rounded-full border border-background bg-current', m.tone)} aria-hidden />{m.name}
                    </Choice>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="mb-2 font-strong">{product.id === 'apron' ? '尺码' : '尺寸'}</legend>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map(s => (
                    <Choice key={s.name} name={group + 's'} value={s.name} checked={s.name === sizeName} onChange={() => pickSize(s.name)}>{s.name}</Choice>
                  ))}
                </div>
                <p className="mt-2 text-muted-foreground" aria-live="polite">{size.dim}</p>
              </fieldset>
            </div>
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-4">
                <Stepper label="购买数量" value={qty} max={left} onChange={setQty} />
                <span className="text-muted-foreground" aria-live="polite">{left > 0 ? `还能买 ${left} 件` : '库存都在你的购物袋里了'}</span>
              </div>
              <div className="flex gap-2">
                <Button size="lg" className="min-w-0 flex-1" disabled={left < 1} onClick={add}>
                  加入购物袋<span className="sr-num">{yuan(line.price * qty)}</span>
                </Button>
                <Button size="lg" variant="outline" aria-pressed={isSaved} aria-label={`收藏${product.name}`} onClick={() => toggleSaved(id)}>
                  <Heart className={cn('size-icon', isSaved && 'fill-primary text-primary')} aria-hidden />
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section aria-label="当季陈列" className="border-t border-border pt-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-2xl">这一季，只做六样</h2>
            <div role="group" aria-label="按材料筛选" className="flex flex-wrap gap-1">
              {FILTERS.map(f => (
                <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
                  className={cn('min-h-touch min-w-touch rounded-sm px-3', filter === f ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground')}>
                  {f}{f === '收藏' && <span className="sr-num ml-1">{saved.length}</span>}
                </button>
              ))}
            </div>
          </div>
          <p className="sr-only" role="status">{filter}：{shelf.length} 件</p>
          {shelf.length > 0 ? (
            <ul className="mt-8 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {shelf.map(p => {
                const on = p.id === id
                const fav = saved.includes(p.id)
                return (
                  <li key={p.id} className="relative">
                    <button type="button" onClick={() => display(p)} aria-current={on || undefined} aria-label={`把${p.name}放进橱窗`} className="group block w-full text-left">
                      <span className="block rounded-t-lg px-12 pt-16 group-hover:bg-muted">
                        <span className="mx-auto block max-w-xs"><Figure product={p} tone={p.materials[0].tone} /></span>
                      </span>
                      <span className="flex items-baseline justify-between gap-4 border-t-2 border-foreground pt-3">
                        <span className="min-w-0"><span className="font-strong">{p.name}</span><span className="ml-3 text-muted-foreground">{on ? '正在橱窗' : p.materials[0].name}</span></span>
                        <span className="sr-num shrink-0">{yuan(p.sizes[0].price)} 起</span>
                      </span>
                    </button>
                    <button type="button" aria-pressed={fav} aria-label={`收藏${p.name}`} onClick={() => toggleSaved(p.id)}
                      className="absolute right-2 top-2 grid size-touch place-items-center rounded-full hover:bg-background">
                      <Heart className={cn('size-icon', fav && 'fill-primary text-primary')} aria-hidden />
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="mt-8 rounded-lg bg-muted px-6 py-16 text-center">
              <p>还没有收藏。点单品右上角的心形，它就会留在这里。</p>
              <Button variant="outline" className="mt-4" onClick={() => setFilter('全部')}>看全部六样</Button>
            </div>
          )}
        </section>
      </main>

      <footer className="mt-16 grid gap-6 border-t border-border pt-8 md:grid-cols-2">
        <p className="max-w-lg"><span className="font-strong">来店里拿在手上看。</span>云州市旧窑巷 12 号，周三至周日 11:00–19:30。</p>
        <p className="max-w-lg text-muted-foreground">手作器物的尺寸和釉色会有细微差别。收到七天内，未使用可退。</p>
      </footer>

      <dialog ref={drawer} aria-labelledby={group + 'bag'} onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}
        className="ml-auto h-dvh max-h-none w-full max-w-md border-l border-border bg-card text-card-foreground transition-transform duration-200 ease-out backdrop:bg-overlay motion-reduce:transition-none starting:open:translate-x-full">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-border py-3 pl-6 pr-3">
            <h2 ref={bagTitle} id={group + 'bag'} tabIndex={-1} className="text-lg outline-none">购物袋</h2>
            <button type="button" aria-label="关闭购物袋" onClick={() => drawer.current?.close()} className="grid size-touch place-items-center rounded-sm hover:bg-accent"><X className="size-icon" aria-hidden /></button>
          </div>
          {bag.length > 0 ? (
            <>
              <ul className="flex-1 divide-y divide-border overflow-y-auto overscroll-contain px-6">
                {bag.map(l => {
                  const p = productOf(l.product)
                  return (
                    <li key={l.key} className="flex gap-4 py-5">
                      <div className="h-fit w-20 shrink-0 rounded-sm bg-muted px-2 pt-2"><Figure product={p} tone={p.materials.find(m => m.name === l.material)!.tone} /></div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-3"><span className="font-strong">{p.name}</span><span className="sr-num">{yuan(l.price * l.qty)}</span></div>
                        <p className="text-muted-foreground">{l.material}，{l.size}</p>
                        <div className="mt-3 flex items-center justify-between">
                          <Stepper label={`${p.name}数量`} value={l.qty} max={l.stock} onChange={n => dispatch({ type: 'qty', key: l.key, qty: n })} />
                          <button type="button" aria-label={`移除${p.name}，${l.material}，${l.size}`} onClick={() => remove(l.key)} className="min-h-touch px-2 text-muted-foreground underline underline-offset-4 hover:text-foreground">移除</button>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
              <div className="border-t border-border p-6">
                <dl className="space-y-1" aria-live="polite">
                  <div className="flex justify-between"><dt>小计</dt><dd className="sr-num">{yuan(sum.subtotal)}</dd></div>
                  <div className="flex justify-between text-muted-foreground"><dt>运费{sum.untilFree > 0 && `，再买 ${yuan(sum.untilFree)} 免运费`}</dt><dd className="sr-num">{sum.shipping ? yuan(sum.shipping) : '免'}</dd></div>
                  <div className="flex items-baseline justify-between pt-2 font-strong"><dt>合计</dt><dd className="sr-num text-xl">{yuan(sum.total)}</dd></div>
                </dl>
                <Button size="lg" className="mt-4 w-full" onClick={() => setNotice('这是风格样板，不会产生真实订单。')}>去结算</Button>
                <p role="status" className="mt-2 text-center text-muted-foreground">{notice}</p>
              </div>
            </>
          ) : (
            <div className="grid flex-1 place-content-center gap-4 px-6 text-center">
              <p>购物袋是空的。挑一件，先放进来看看。</p>
              <Button variant="outline" onClick={() => drawer.current?.close()}>继续逛</Button>
            </div>
          )}
        </div>
      </dialog>
    </div>
  )
}
