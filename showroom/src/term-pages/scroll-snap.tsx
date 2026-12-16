import { useRef, useState, type UIEvent } from 'react'
import { BatteryCharging, ChevronDown, ChevronUp, Eye, Lamp, Moon, Sun, TableProperties, TriangleAlert } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 滚动吸附 · Scroll Snap —— 「Halo Lamp」护眼台灯产品导览：每次滚动停在完整的一屏
const SLIDES = [
  { icon: Lamp, kicker: 'HALO LAMP · 2027', title: '一盏懂得时间的台灯', body: '日出时偏暖、午后偏白、深夜自动调暗。滚一下，看看它的五个瞬间。', tone: 'bg-secondary text-secondary-foreground' },
  { icon: Sun, kicker: '01 · 全光谱', title: 'Ra 98 显色，读纸如读光', body: '接近自然光的光谱，让书页上的灰度与色彩都还原得刚刚好。', tone: 'bg-card text-card-foreground' },
  { icon: Eye, kicker: '02 · 无频闪', title: '盯着屏幕三小时，眼睛不累', body: 'DC 调光 + 双层匀光板，在任何亮度下都没有可感知的频闪。', tone: 'bg-muted text-foreground' },
  { icon: Moon, kicker: '03 · 夜读模式', title: '深夜，它只照亮书', body: '自动收窄光斑到 30cm，不打扰熟睡的人。', tone: 'bg-foreground text-background' },
  { icon: BatteryCharging, kicker: '04 · 无线', title: '拔掉电源，照样亮 12 小时', body: '内置电池，放到阳台、床头、露营桌，随拿随用。', tone: 'bg-primary text-primary-foreground' }
]
const SPECS = ['色温 2700–6500K', '照度 1200 lux @ 40cm', '显色指数 Ra 98 / R9 92', '电池 5000 mAh', '充电 USB-C 18W', '重量 680g', '材质 阳极氧化铝', '光源寿命 50000 小时', '蓝光危害 RG0 豁免级', '待机功耗 < 0.3W', '工作温度 0–40°C', '尺寸 46 × 18 × 12 cm']

export default function ScrollSnapLamp() {
  const reduced = useReducedMotion()
  const [mandatory, setMandatory] = useState(true)
  const [stop, setStop] = useState(true)
  const [center, setCenter] = useState(false)
  const [long, setLong] = useState(false)
  const [active, setActive] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const refs = useRef<(HTMLElement | null)[]>([])
  const count = SLIDES.length + (long ? 1 : 0)

  function onScroll(e: UIEvent<HTMLDivElement>) {
    const top = e.currentTarget.scrollTop + e.currentTarget.clientHeight / 2
    let cur = 0
    refs.current.slice(0, count).forEach((el, i) => { if (el && el.offsetTop <= top) cur = i })
    setActive(cur)
  }
  const go = (i: number) => {
    const el = refs.current[Math.max(0, Math.min(count - 1, i))]
    if (el && box.current) box.current.scrollTo({ top: el.offsetTop, behavior: reduced ? 'auto' : 'smooth' })
  }
  const slideCls = cn('relative flex h-full flex-col justify-center gap-4 px-8 sm:px-16', center ? 'snap-center' : 'snap-start', stop ? 'snap-always' : 'snap-normal')
  const items = SLIDES.map((s, i) => ({ ...s, key: `s${i}` }))

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Lamp aria-hidden className="size-6 text-primary" />Halo Lamp
        </div>
        <span className="font-mono text-sm text-muted-foreground">滚动吸附 · Scroll Snap</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">scroll-snap-type: y {mandatory ? 'mandatory' : 'proximity'}</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">滚一下，就是完整的一页</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">滚动结束时浏览器把视口对齐到最近的吸附点。打开「超长规格表」再滚：mandatory 会把你从页中间强行拽走。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="relative min-w-0">
          <div
            ref={box}
            onScroll={onScroll}
            tabIndex={0}
            aria-label="产品导览，可滚动"
            className={cn('relative h-svh max-h-160 overflow-y-auto overscroll-contain rounded-xl border border-border snap-y', mandatory ? 'snap-mandatory' : 'snap-proximity')}
          >
            {items.slice(0, 4).map((s, i) => {
              const Icon = s.icon
              return (
                <section key={s.key} ref={el => { refs.current[i] = el }} className={cn(slideCls, s.tone)}>
                  <Icon aria-hidden className="size-12" strokeWidth={1.4} />
                  <p className="font-mono text-sm opacity-70">{s.kicker}</p>
                  <h2 className="max-w-xl font-heading text-4xl font-strong tracking-tight sm:text-5xl">{s.title}</h2>
                  <p className="max-w-lg text-lg opacity-80">{s.body}</p>
                </section>
              )
            })}
            {long && (
              <section ref={el => { refs.current[4] = el }} className={cn('flex flex-col gap-4 bg-card px-8 py-16 sm:px-16', center ? 'snap-center' : 'snap-start')}>
                <TableProperties aria-hidden className="size-10 text-primary" />
                <h2 className="text-3xl font-strong">完整技术规格</h2>
                <p className="flex items-center gap-2 text-sm text-warning"><TriangleAlert aria-hidden className="size-4" />这一页比视口高：试着停在中间读第 8 行</p>
                <dl className="grid gap-px overflow-hidden rounded-lg border border-border bg-border">
                  {[...SPECS, ...SPECS].map((sp, i) => <div key={i} className="flex justify-between bg-card px-4 py-4"><dt className="text-muted-foreground">第 {i + 1} 行</dt><dd>{sp}</dd></div>)}
                </dl>
              </section>
            )}
            {(() => {
              const s = items[4], i = long ? 5 : 4, Icon = s.icon
              return (
                <section ref={el => { refs.current[i] = el }} className={cn(slideCls, s.tone)}>
                  <Icon aria-hidden className="size-12" strokeWidth={1.4} />
                  <p className="font-mono text-sm opacity-70">{s.kicker}</p>
                  <h2 className="max-w-xl font-heading text-4xl font-strong tracking-tight sm:text-5xl">{s.title}</h2>
                  <p className="max-w-lg text-lg opacity-80">{s.body}</p>
                </section>
              )
            })()}
          </div>
          <nav aria-label="页码" className="absolute top-1/2 right-4 flex -translate-y-1/2 flex-col items-center gap-2">
            <button type="button" aria-label="上一页" onClick={() => go(active - 1)} className="rounded-full bg-background p-1 shadow-sm hover:bg-accent"><ChevronUp aria-hidden className="size-4" /></button>
            {Array.from({ length: count }, (_, i) => (
              <button key={i} type="button" aria-label={`第 ${i + 1} 页`} aria-current={active === i ? 'true' : undefined} onClick={() => go(i)} className={cn('w-2 rounded-full transition-all', active === i ? 'h-6 bg-primary' : 'h-2 bg-muted-foreground')} />
            ))}
            <button type="button" aria-label="下一页" onClick={() => go(active + 1)} className="rounded-full bg-background p-1 shadow-sm hover:bg-accent"><ChevronDown aria-hidden className="size-4" /></button>
          </nav>
        </div>

        <aside className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <p className="rounded-lg bg-muted p-3 font-mono text-sm">当前 <span className="text-primary">{active + 1}</span> / {count}</p>
          <div role="group" aria-label="吸附强度" className="flex gap-2">
            <button type="button" aria-pressed={mandatory} onClick={() => setMandatory(true)} className="flex-1 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">mandatory</button>
            <button type="button" aria-pressed={!mandatory} onClick={() => setMandatory(false)} className="flex-1 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">proximity</button>
          </div>
          <div role="group" aria-label="对齐方式" className="flex gap-2">
            <button type="button" aria-pressed={!center} onClick={() => setCenter(false)} className="flex-1 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">align: start</button>
            <button type="button" aria-pressed={center} onClick={() => setCenter(true)} className="flex-1 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">align: center</button>
          </div>
          <button type="button" aria-pressed={stop} onClick={() => setStop(!stop)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">scroll-snap-stop: {stop ? 'always（不可跳页）' : 'normal（快甩可跳页）'}</button>
          <button type="button" aria-pressed={long} onClick={() => { setLong(!long); box.current?.scrollTo({ top: 0 }) }} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-warning aria-pressed:text-warning">插入超长规格表（忌用场景）</button>
          <p className="mt-auto text-sm text-muted-foreground">键盘：聚焦画框后用 PageDown / 方向键，同样会吸附。{reduced && ' 已开启“减少动态效果”：翻页按钮直接跳转。'}</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>scroll-snap-type: y {mandatory ? 'mandatory' : 'proximity'}</span><span>scroll-snap-align: {center ? 'center' : 'start'}</span><span>scroll-snap-stop: {stop ? 'always' : 'normal'}</span>
      </footer>
    </main>
  )
}
