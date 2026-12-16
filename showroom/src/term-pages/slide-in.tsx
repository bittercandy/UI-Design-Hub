import { useEffect, useRef, useState } from 'react'
import { CircleCheck, Compass, Heart, Library, Menu, Radio, RotateCcw, ShoppingBag, X } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 滑入 · Slide In —— 「Vinyl Lane」唱片店：左上菜单拉出左抽屉，右上购物袋拉出右侧面板，提示从底部升起
const RECORDS = [
  { title: '夏夜晚风', artist: '南方旅馆乐队', price: 168, tone: 'bg-chart-1' },
  { title: '城市边缘', artist: '灰鸽', price: 198, tone: 'bg-chart-2' },
  { title: '慢车', artist: '海盐与雾', price: 158, tone: 'bg-chart-3' },
  { title: '长夜灯塔', artist: '北纬三十度', price: 228, tone: 'bg-chart-4' }
]

export default function SlideInRecords() {
  const reduced = useReducedMotion()
  const [left, setLeft] = useState(false)
  const [right, setRight] = useState(false)
  const [toast, setToast] = useState(false)
  const [duration, setDuration] = useState(380)
  const [short, setShort] = useState(false)
  const [wrong, setWrong] = useState(false)
  const [bag, setBag] = useState<number[]>([1])
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const motion = (open: boolean, from: 'left' | 'right' | 'bottom') => {
    const axis = from === 'bottom' ? 'Y' : 'X'
    const sign = from === 'left' ? -1 : 1
    const off = short ? `translate${axis}(${sign * 16}px)` : `translate${axis}(${sign * 100}%)`
    return {
      transform: open ? 'none' : off,
      opacity: open || !short ? 1 : 0,
      transitionDuration: `${reduced ? 0 : open ? duration : 200}ms`,
      transitionTimingFunction: open ? 'cubic-bezier(0.16, 1, 0.3, 1)' : 'ease-in',
      visibility: open ? ('visible' as const) : ('hidden' as const),
      transitionProperty: 'transform, opacity, visibility'
    }
  }
  function add(i: number) {
    setBag(b => [...b, i])
    setToast(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(false), 2200)
  }
  function replay() {
    setLeft(false); setRight(false); setToast(false)
    window.setTimeout(() => { setLeft(true); window.setTimeout(() => setRight(true), 260) }, 260)
  }
  const openMenu = () => (wrong ? setRight(true) : setLeft(true))
  const openBag = () => (wrong ? setLeft(true) : setRight(true))
  const total = bag.reduce((s, i) => s + RECORDS[i].price, 0)

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Radio aria-hidden className="size-6 text-primary" />Vinyl Lane 唱片店
        </div>
        <span className="font-mono text-sm text-muted-foreground">滑入 · Slide In</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">从哪里来，就从哪里滑入</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">左边的菜单拉出左抽屉，右边的购物袋拉出右面板</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">滑入方向暗示面板“藏在哪儿”。打开「方向错位」对比：右上按钮弹出左侧抽屉，空间记忆立刻被打乱。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-label="唱片店应用" className="relative h-128 min-w-0 overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <button type="button" aria-label="打开菜单" onClick={openMenu} className="rounded-md p-2 hover:bg-accent"><Menu aria-hidden className="size-5" /></button>
            <span className="font-heading font-strong">本周上新</span>
            <button type="button" aria-label="打开购物袋" onClick={openBag} className="relative rounded-md p-2 hover:bg-accent">
              <ShoppingBag aria-hidden className="size-5" />
              <span className="absolute -top-0.5 -right-0.5 flex size-5 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground tabular-nums">{bag.length}</span>
            </button>
          </div>
          <ul className="grid grid-cols-2 gap-4 p-4 xl:grid-cols-4">
            {RECORDS.map((r, i) => (
              <li key={r.title} className="grid gap-2">
                <div className={cn('aspect-square rounded-lg', r.tone)} />
                <p className="font-strong">{r.title}</p>
                <p className="text-sm text-muted-foreground">{r.artist} · ¥{r.price}</p>
                <button type="button" onClick={() => add(i)} className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-accent">加入购物袋</button>
              </li>
            ))}
          </ul>

          {(left || right) && <button type="button" aria-label="关闭面板" onClick={() => { setLeft(false); setRight(false) }} className="absolute inset-0 bg-overlay" />}
          <nav aria-label="菜单抽屉" className="absolute inset-y-0 left-0 flex w-64 flex-col gap-1 border-r border-border bg-popover p-4 text-popover-foreground shadow-lg" style={motion(left, 'left')}>
            <div className="mb-3 flex items-center justify-between"><span className="font-strong">浏览</span><button type="button" aria-label="关闭菜单" onClick={() => setLeft(false)} className="rounded-md p-1 hover:bg-accent"><X aria-hidden className="size-4" /></button></div>
            {[{ i: Compass, t: '发现' }, { i: Library, t: '我的唱片架' }, { i: Heart, t: '收藏' }].map(({ i: Icon, t }) => (
              <a key={t} href="#slide-in" onClick={e => e.preventDefault()} className="flex items-center gap-3 rounded-md px-3 py-2 hover:bg-accent"><Icon aria-hidden className="size-4" />{t}</a>
            ))}
          </nav>
          <aside aria-label="购物袋" className="absolute inset-y-0 right-0 flex w-72 flex-col border-l border-border bg-popover p-4 text-popover-foreground shadow-lg" style={motion(right, 'right')}>
            <div className="mb-3 flex items-center justify-between"><span className="font-strong">购物袋 · {bag.length} 件</span><button type="button" aria-label="关闭购物袋" onClick={() => setRight(false)} className="rounded-md p-1 hover:bg-accent"><X aria-hidden className="size-4" /></button></div>
            <ul className="grid flex-1 content-start gap-2 overflow-y-auto">
              {bag.map((i, k) => <li key={k} className="flex justify-between rounded-md bg-muted px-3 py-2 text-sm"><span>{RECORDS[i].title}</span><span className="tabular-nums">¥{RECORDS[i].price}</span></li>)}
            </ul>
            <p className="mt-3 flex justify-between border-t border-border pt-3 font-strong"><span>合计</span><span className="tabular-nums">¥{total}</span></p>
          </aside>
          <div role="status" className="absolute inset-x-4 bottom-4 flex items-center gap-2 rounded-lg bg-foreground px-4 py-3 text-sm text-background shadow-lg" style={motion(toast, 'bottom')}>
            <CircleCheck aria-hidden className="size-4" />已加入购物袋
          </div>
        </section>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">入场时长<span className="font-mono text-primary tabular-nums">{duration} ms</span></span>
            <input type="range" min={200} max={700} step={20} value={duration} onChange={e => setDuration(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <p className="text-sm text-muted-foreground">离场固定 200ms ease-in：退出要比进入更利落。</p>
          <button type="button" aria-pressed={short} onClick={() => setShort(!short)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">短距版：16px + 淡入</button>
          <button type="button" aria-pressed={wrong} onClick={() => setWrong(!wrong)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-destructive aria-pressed:text-destructive">方向错位（忌用示范）</button>
          <button type="button" onClick={replay} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90">
            <RotateCcw aria-hidden size={16} />重播两侧滑入
          </button>
          {reduced && <p className="text-sm text-muted-foreground">已开启“减少动态效果”：面板直接出现与消失。</p>}
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>translateX(−100%) → none</span><span>{duration}ms cubic-bezier(0.16, 1, 0.3, 1)</span><span>离场 200ms ease-in</span>
      </footer>
    </main>
  )
}
