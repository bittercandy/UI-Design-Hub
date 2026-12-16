import { useState, type UIEvent } from 'react'
import { Bus, Camera, Coffee, Mic, Plus, ShoppingCart, Utensils, Wallet } from 'lucide-react'
import { cn } from '../lib/cn'

// 悬浮操作按钮 · FAB —— 「Pocket」记账 App：唯一主操作悬浮在内容之上，点开速拨菜单，滚动时收起文字只留图标
type Tx = { id: number; name: string; cat: string; amount: number; time: string; icon: typeof Coffee; tone: string }
const SEED: Tx[] = [
  ['拿铁 · 街角咖啡', '餐饮', -28, '09:12', Coffee, 'bg-chart-4'], ['地铁 2 号线', '交通', -4, '08:40', Bus, 'bg-chart-3'], ['工资 · 12 月', '收入', 18600, '昨天', Wallet, 'bg-success'],
  ['周末超市采购', '购物', -236, '昨天', ShoppingCart, 'bg-chart-1'], ['火锅聚餐 AA', '餐饮', -142, '周六', Utensils, 'bg-chart-4'], ['机场大巴', '交通', -30, '周五', Bus, 'bg-chart-3'],
  ['咖啡豆 250g', '购物', -88, '周五', ShoppingCart, 'bg-chart-1'], ['早餐 · 煎饼', '餐饮', -12, '周四', Utensils, 'bg-chart-4'], ['共享单车月卡', '交通', -15, '周三', Bus, 'bg-chart-3'],
  ['午餐便当', '餐饮', -32, '周三', Utensils, 'bg-chart-4'], ['书店 · 两本小说', '购物', -96, '周二', ShoppingCart, 'bg-chart-1']
].map(([name, cat, amount, time, icon, tone], id) => ({ id, name, cat, amount, time, icon, tone }) as Tx)
const ACTIONS = [
  { key: 'food', label: '记一笔餐饮', icon: Utensils, cat: '餐饮', amount: -36, tone: 'bg-chart-4' },
  { key: 'bus', label: '记一笔交通', icon: Bus, cat: '交通', amount: -6, tone: 'bg-chart-3' },
  { key: 'scan', label: '拍小票识别', icon: Camera, cat: '购物', amount: -128, tone: 'bg-chart-1' },
  { key: 'voice', label: '语音记账', icon: Mic, cat: '餐饮', amount: -18, tone: 'bg-chart-5' }
]
const POS = { 右下: 'right-4', 居中: 'left-1/2 -translate-x-1/2' } as const
type PosId = keyof typeof POS

export default function FabExpenseTracker() {
  const [txs, setTxs] = useState(SEED)
  const [open, setOpen] = useState(false)
  const [compact, setCompact] = useState(false)
  const [extended, setExtended] = useState(true)
  const [scrim, setScrim] = useState(true)
  const [pos, setPos] = useState<PosId>('右下')
  const [flash, setFlash] = useState<number | null>(null)
  const spent = txs.filter(t => t.amount < 0).reduce((a, t) => a - t.amount, 0)

  const onScroll = (e: UIEvent<HTMLDivElement>) => setCompact(e.currentTarget.scrollTop > 24)
  const add = (a: (typeof ACTIONS)[number]) => {
    const id = Date.now()
    setTxs(ts => [{ id, name: a.label.replace('记一笔', '').replace('拍小票识别', '小票 · 便利店').replace('语音记账', '语音 · 奶茶'), cat: a.cat, amount: a.amount, time: '刚刚', icon: a.icon, tone: a.tone }, ...ts])
    setFlash(id); setOpen(false)
    setTimeout(() => setFlash(null), 1200)
  }
  const showLabel = extended && !compact && !open

  return (
    <div className="mx-auto grid w-full max-w-[1680px] items-center gap-12 bg-muted px-6 py-12 text-foreground lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:px-12">
      <section>
        <p className="text-sm text-primary">Pocket · 3 秒记一笔</p>
        <h1 className="sr-h mt-2 text-5xl leading-tight">一个按钮，<br />就是全部入口</h1>
        <p className="mt-4 max-w-md text-lg text-muted-foreground">FAB 悬浮在列表之上，永远在拇指够得到的地方。滚动账单时它收起文字只留图标；点开后，四个速拨动作依次弹出。</p>
      </section>

      <div className="relative mx-auto h-176 w-96 max-w-full overflow-hidden rounded-4xl border-8 border-foreground bg-background shadow-2xl">
        <div onScroll={onScroll} className="h-full overflow-y-auto pb-28">
          <header className={cn('sticky top-0 z-10 bg-primary px-5 pt-10 pb-5 text-primary-foreground transition-all', compact && 'pt-6 pb-3')}>
            <p className="text-sm opacity-80">12 月支出</p>
            <p className={cn('sr-num font-strong transition-all', compact ? 'text-2xl' : 'text-4xl')}>¥{spent.toLocaleString()}</p>
          </header>
          <ul className="divide-y divide-border">
            {txs.map(t => {
              const Icon = t.icon
              return (
                <li key={t.id} className={cn('flex items-center gap-3 px-5 py-3.5 transition-colors duration-700', flash === t.id && 'bg-primary/12')}>
                  <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl text-primary-foreground', t.tone)}><Icon className="size-5" aria-hidden /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-strong">{t.name}</span><span className="text-xs text-muted-foreground">{t.cat} · {t.time}</span></span>
                  <span className={cn('sr-num text-sm font-strong', t.amount > 0 ? 'text-success' : 'text-foreground')}>{t.amount > 0 ? '+' : ''}{t.amount}</span>
                </li>
              )
            })}
          </ul>
        </div>

        {open && scrim && <button type="button" aria-label="关闭菜单" onClick={() => setOpen(false)} className="absolute inset-0 z-20 bg-overlay/60" />}
        <div className={cn('absolute bottom-6 z-30 flex flex-col items-end gap-3', POS[pos], pos === '居中' && 'items-center')}>
          {ACTIONS.map((a, i) => {
            const Icon = a.icon
            const k = ACTIONS.length - 1 - i
            return (
              <button key={a.key} type="button" onClick={() => add(a)} tabIndex={open ? 0 : -1} aria-hidden={!open}
                className={cn('flex items-center gap-3 transition-all duration-200 ease-out', open ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0', pos === '居中' && 'flex-col')}
                style={{ transitionDelay: `${(open ? k : i) * 40}ms` }}>
                <span className="rounded-md bg-background px-2.5 py-1 text-sm font-strong shadow-md">{a.label}</span>
                <span className={cn('flex size-11 items-center justify-center rounded-full text-primary-foreground shadow-lg', a.tone)}><Icon className="size-5" aria-hidden /></span>
              </button>
            )
          })}
          <button type="button" aria-expanded={open} aria-label={open ? '收起' : '记一笔'} onClick={() => setOpen(!open)}
            className={cn('flex h-14 items-center justify-center gap-2 rounded-full bg-primary text-primary-foreground shadow-xl transition-all duration-300', showLabel ? 'px-5' : 'w-14')}>
            <Plus className={cn('size-6 shrink-0 transition-transform duration-300', open && 'rotate-45')} aria-hidden />
            <span className={cn('overflow-hidden font-strong whitespace-nowrap transition-all duration-300', showLabel ? 'max-w-24 opacity-100' : 'max-w-0 opacity-0')}>记一笔</span>
          </button>
        </div>
      </div>

      <aside className="sr-card space-y-4 p-6">
        <p className="font-strong">调参 · FAB</p>
        <div className="flex flex-wrap gap-2 text-sm">
          {(Object.keys(POS) as PosId[]).map(p => <button key={p} type="button" aria-pressed={pos === p} onClick={() => setPos(p)} className={cn('rounded-full px-3 py-1', pos === p ? 'bg-foreground text-background' : 'bg-muted')}>{p}</button>)}
          <button type="button" aria-pressed={extended} onClick={() => setExtended(!extended)} className={cn('rounded-full px-3 py-1', extended ? 'bg-foreground text-background' : 'bg-muted')}>扩展文字</button>
          <button type="button" aria-pressed={scrim} onClick={() => setScrim(!scrim)} className={cn('rounded-full px-3 py-1', scrim ? 'bg-foreground text-background' : 'bg-muted')}>遮罩</button>
        </div>
        <ul className="space-y-1.5 text-sm text-muted-foreground">
          <li>尺寸 56px，距右/下 16px</li>
          <li>展开时图标 rotate(45deg) 变成关闭</li>
          <li>子项 stagger 40ms 依次出现</li>
          <li>滚动超过 24px 收起文字</li>
        </ul>
        <p className="text-xs text-muted-foreground">页面没有唯一主操作、或桌面端已有显眼主按钮时，不要用 FAB。</p>
      </aside>
    </div>
  )
}
