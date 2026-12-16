import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUpRight, Bot, CalendarCheck, Cloud, Lock, Maximize2, PenLine, Search, Sparkles, Users, Zap } from 'lucide-react'
import { cn } from '../lib/cn'
import { useReducedMotion } from '../craft/kit'

// 便当网格 · Bento Grid —— 「Nimbus Notes 3.0」发布页：面积即权重，点任意模块把它升为主角
type Tile = { id: string; title: string; desc: string; tone: string; icon: typeof Bot; visual: ReactNode }

const BARS = [38, 52, 44, 70, 62, 88, 76]
const TILES: Tile[] = [
  { id: 'ai', title: '会写作的 AI 副驾', desc: '续写、改写、提炼要点，全部发生在光标旁。', tone: 'bg-primary text-primary-foreground', icon: Bot,
    visual: <div className="space-y-2 text-sm"><p className="rounded-lg bg-background/15 px-3 py-2">把这段会议记录提炼成 3 条行动项</p><p className="rounded-lg bg-background/90 px-3 py-2 text-foreground"><Sparkles className="mr-1 inline size-4 text-primary" aria-hidden />① 周五前确认报价 ② 补齐埋点 ③ 约法务过合同</p></div> },
  { id: 'sync', title: '毫秒级同步', desc: '离线编辑，回到网络后自动合并。', tone: 'bg-card', icon: Cloud,
    visual: <div className="flex h-16 items-end gap-1.5">{BARS.map((h, i) => <span key={i} className="flex-1 rounded-t-md bg-chart-2" style={{ height: `${h}%` }} />)}</div> },
  { id: 'team', title: '实时协作', desc: '光标、评论、@ 提及一应俱全。', tone: 'bg-card', icon: Users,
    visual: <div className="flex -space-x-2">{['林', '周', '陈', '吴', '许'].map((n, i) => <span key={n} className={cn('flex size-9 items-center justify-center rounded-full border-2 border-card text-sm font-strong text-primary-foreground', ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5'][i])}>{n}</span>)}</div> },
  { id: 'search', title: '全文搜索', desc: '图片里的字也能搜到。', tone: 'bg-secondary text-secondary-foreground', icon: Search,
    visual: <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm text-muted-foreground"><Search className="size-4" aria-hidden />合同 2026 Q4</div> },
  { id: 'lock', title: '端到端加密', desc: '密钥只在你的设备上。', tone: 'bg-card', icon: Lock,
    visual: <p className="sr-num font-mono text-sm text-muted-foreground">AES-256 · E2EE · SOC 2</p> },
  { id: 'cal', title: '日程联动', desc: '笔记自动挂到会议上。', tone: 'bg-brand text-brand-foreground', icon: CalendarCheck,
    visual: <p className="sr-num text-4xl font-strong">14:30</p> },
  { id: 'speed', title: '冷启动 0.3 秒', desc: '比上一代快 4 倍。', tone: 'bg-card', icon: Zap,
    visual: <p className="sr-num text-5xl font-strong text-primary">4×</p> }
]
/** 三种排布：第 0 位永远是 2×2 主卡 */
const LAYOUTS = {
  launch: { label: '发布会', slots: ['col-span-2 row-span-2', 'col-span-2', '', '', 'col-span-2', '', ''] },
  studio: { label: '工作台', slots: ['col-span-2 row-span-2', '', '', 'row-span-2', 'col-span-2', '', 'col-span-2'] },
  gallery: { label: '画廊', slots: ['col-span-2 row-span-2', 'row-span-2', '', 'col-span-2', '', '', 'col-span-2'] }
} as const
type LayoutId = keyof typeof LAYOUTS
const GAPS = { 紧凑: 'gap-2', 舒适: 'gap-4', 宽松: 'gap-7' } as const
type GapId = keyof typeof GAPS

export default function BentoGridLaunchPage() {
  const reduced = useReducedMotion()
  const [order, setOrder] = useState(TILES.map(t => t.id))
  const [layout, setLayout] = useState<LayoutId>('launch')
  const [gap, setGap] = useState<GapId>('舒适')
  const [round, setRound] = useState(true)
  const els = useRef(new Map<string, HTMLElement>())
  const before = useRef<Map<string, DOMRect> | null>(null)

  const snapshot = () => { before.current = new Map([...els.current].map(([id, el]) => [id, el.getBoundingClientRect()])) }
  const promote = (id: string) => { snapshot(); setOrder(o => [id, ...o.filter(x => x !== id)]) }
  const change = (fn: () => void) => { snapshot(); fn() }

  // FLIP：重排后每块从旧位置/尺寸补间到新位置
  useLayoutEffect(() => {
    const prev = before.current
    before.current = null
    if (!prev || reduced) return
    els.current.forEach((el, id) => {
      const a = prev.get(id), b = el.getBoundingClientRect()
      if (!a || !b.width || !b.height) return
      const dx = a.left - b.left, dy = a.top - b.top, sx = a.width / b.width, sy = a.height / b.height
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return
      el.animate([{ transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` }, { transformOrigin: '0 0', transform: 'none' }],
        { duration: 420, easing: 'cubic-bezier(.2,0,0,1)' })
    })
  }, [order, layout, gap, reduced])

  const slots = LAYOUTS[layout].slots
  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background text-foreground">
      <header className="flex items-center justify-between border-b border-border px-6 py-4 lg:px-12">
        <span className="flex items-center gap-2 text-lg font-strong"><PenLine className="size-5 text-primary" aria-hidden />Nimbus Notes</span>
        <nav className="hidden gap-8 text-sm text-muted-foreground md:flex"><span>功能</span><span>模板</span><span>定价</span><span>更新日志</span></nav>
        <button type="button" className="sr-btn rounded-full bg-foreground px-4 py-2 text-sm font-strong text-background">免费下载</button>
      </header>

      <section className="px-6 pt-16 pb-10 text-center lg:px-12">
        <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-sm text-muted-foreground"><Sparkles className="size-4 text-primary" aria-hidden />3.0 正式发布 · 12 月 15 日</p>
        <h1 className="sr-h mx-auto mt-6 max-w-4xl text-5xl leading-tight lg:text-7xl">一张网格，讲清这一代笔记的全部升级</h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">面积越大，越值得你先看。点任意模块，它就会成为今天的主角。</p>
      </section>

      <div className="sticky top-0 z-10 mx-6 flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-background/90 px-4 py-3 shadow-sm backdrop-blur-md lg:mx-12">
        <span className="text-sm font-strong">调参</span>
        <div role="radiogroup" aria-label="排布" className="flex rounded-full bg-muted p-1">
          {(Object.keys(LAYOUTS) as LayoutId[]).map(k => (
            <button key={k} type="button" role="radio" aria-checked={layout === k} onClick={() => change(() => setLayout(k))}
              className={cn('rounded-full px-3 py-1 text-sm', layout === k ? 'bg-background font-strong shadow-sm' : 'text-muted-foreground')}>{LAYOUTS[k].label}</button>
          ))}
        </div>
        <div role="radiogroup" aria-label="间距" className="flex rounded-full bg-muted p-1">
          {(Object.keys(GAPS) as GapId[]).map(k => (
            <button key={k} type="button" role="radio" aria-checked={gap === k} onClick={() => change(() => setGap(k))}
              className={cn('rounded-full px-3 py-1 text-sm', gap === k ? 'bg-background font-strong shadow-sm' : 'text-muted-foreground')}>{k}</button>
          ))}
        </div>
        <button type="button" aria-pressed={round} onClick={() => setRound(!round)} className="rounded-full border border-border px-3 py-1 text-sm">{round ? '大圆角' : '小圆角'}</button>
        <button type="button" onClick={() => change(() => setOrder(TILES.map(t => t.id)))} className="ml-auto text-sm text-primary underline-offset-4 hover:underline">复位</button>
      </div>

      <section className={cn('grid auto-rows-[11rem] grid-cols-2 px-6 py-8 transition-[gap] md:grid-cols-4 lg:px-12', GAPS[gap])} aria-label="功能便当盒">
          {order.map((id, i) => {
            const tile = TILES.find(t => t.id === id)!
            const Icon = tile.icon
            const hero = i === 0
            return (
              <button key={id} type="button" ref={el => { if (el) els.current.set(id, el); else els.current.delete(id) }} onClick={() => promote(id)}
                aria-label={`${tile.title}${hero ? '（当前主卡）' : '，点击设为主卡'}`}
                className={cn('group relative flex flex-col overflow-hidden border border-border p-5 text-left transition-shadow hover:shadow-lg', tile.tone, slots[i],
                  round ? 'rounded-3xl' : 'rounded-md')}>
                <span className="flex items-center justify-between">
                  <Icon className={cn(hero ? 'size-8' : 'size-6')} aria-hidden />
                  {hero ? <Maximize2 className="size-4 opacity-60" aria-hidden /> : <ArrowUpRight className="size-4 opacity-0 transition-opacity group-hover:opacity-60" aria-hidden />}
                </span>
                <span className={cn('sr-h mt-auto', hero ? 'text-3xl' : 'text-lg')}>{tile.title}</span>
                <span className={cn('mt-1 text-sm opacity-75', !hero && 'line-clamp-1')}>{tile.desc}</span>
                {(hero || slots[i].includes('span-2')) && <span className="mt-4 block">{tile.visual}</span>}
              </button>
            )
          })}
      </section>

      <footer className="border-t border-border px-6 py-10 text-center text-sm text-muted-foreground lg:px-12">
        Bento Grid · 主卡 span 2×2，FLIP 420ms cubic-bezier(.2,0,0,1) · 内容需线性阅读时请改用列表
      </footer>
    </div>
  )
}
