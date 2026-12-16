import { useEffect, useRef, useState } from 'react'
import { ArrowDown, BookMarked, CalendarRange, MoveHorizontal } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 横向滚动 · Horizontal Scroll —— 「Atlas 设计年鉴 2026」：纵向滚动距离映射为时间线的横向平移
const MONTHS = [
  { m: '01', title: '可变字体全面普及', body: '主流系统字体全部提供可变轴，字重过渡成为默认能力。', tone: 'bg-chart-1' },
  { m: '02', title: '滚动驱动动画落地', body: '三大引擎支持 animation-timeline，视差不再需要脚本。', tone: 'bg-chart-2' },
  { m: '03', title: 'OKLCH 成为主色空间', body: '设计系统迁移到感知均匀的色彩空间，深浅主题对比更稳。', tone: 'bg-chart-3' },
  { m: '04', title: '锚点定位', body: 'CSS anchor positioning 让气泡与菜单不再依赖 JS 计算。', tone: 'bg-chart-4' },
  { m: '05', title: '视图转场跨文档', body: '多页应用也能拥有共享元素转场。', tone: 'bg-chart-5' },
  { m: '06', title: '无障碍审计自动化', body: '对比度与焦点顺序检查进入每一次提交的 CI。', tone: 'bg-chart-6' },
  { m: '07', title: '空间界面', body: '头显浏览器带来新的层级与景深设计规范。', tone: 'bg-chart-7' },
  { m: '08', title: '容器查询成熟', body: '组件按自身尺寸响应，而不是视口。', tone: 'bg-chart-8' },
  { m: '09', title: '设计令牌标准 1.0', body: 'W3C 设计令牌格式定稿，工具之间终于说同一种语言。', tone: 'bg-chart-1' },
  { m: '10', title: '原生弹层', body: 'popover 与 dialog 取代大部分自制模态框。', tone: 'bg-chart-2' }
]
const SIZES = { 紧凑: 'w-64', 标准: 'w-80', 宽幅: 'w-96' } as const
type Size = keyof typeof SIZES

export default function HorizontalAtlas() {
  const reduced = useReducedMotion()
  const [size, setSize] = useState<Size>('标准')
  const [bar, setBar] = useState(true)
  const [top, setTop] = useState(0)
  const [dims, setDims] = useState({ H: 560, W: 900, T: 3400, S: 256 })
  const box = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const section = useRef<HTMLDivElement>(null)
  const cards = useRef<(HTMLElement | null)[]>([])

  useEffect(() => {
    const measure = () => {
      if (!box.current || !track.current || !section.current) return
      setDims({ H: box.current.clientHeight, W: box.current.clientWidth, T: track.current.scrollWidth, S: section.current.offsetTop })
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (box.current) ro.observe(box.current)
    if (track.current) ro.observe(track.current)
    return () => ro.disconnect()
  }, [size])

  const extra = Math.max(0, dims.T - dims.W)
  const p = extra ? Math.max(0, Math.min(1, (top - dims.S) / extra)) : 0
  const idx = Math.min(MONTHS.length - 1, Math.round(p * (MONTHS.length - 1)))
  const jump = (i: number) => {
    const el = cards.current[i]
    if (el && box.current) box.current.scrollTo({ top: dims.S + Math.min(extra, el.offsetLeft - 32), behavior: reduced ? 'auto' : 'smooth' })
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <BookMarked aria-hidden className="size-6 text-primary" />Atlas 设计年鉴
        </div>
        <span className="font-mono text-sm text-muted-foreground">横向滚动 · Horizontal Scroll</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">纵向滚轮 → 横向时间线</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">往下滚，一年从左边走到右边</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">舞台吸附在画框顶部，外层多出来的高度正好等于轨道比画框宽出的部分。每向下滚 1px，轨道就向左移 1px。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div ref={box} onScroll={e => setTop(e.currentTarget.scrollTop)} tabIndex={0} aria-label="年鉴时间线，可滚动" className="relative h-svh max-h-160 min-w-0 overflow-y-auto rounded-xl border border-border bg-muted">
          <div className="flex h-64 flex-col justify-end gap-2 px-8 pb-8">
            <p className="text-sm text-primary">ATLAS · 2026 年度回顾</p>
            <p className="font-heading text-3xl font-strong">十个月，十件改变界面的事</p>
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><ArrowDown aria-hidden className="size-4" />继续向下滚动</p>
          </div>
          <div ref={section} style={{ height: dims.H + extra }}>
            <div className="sticky top-0 flex flex-col justify-center overflow-hidden" style={{ height: dims.H }}>
              {bar && (
                <div className="absolute inset-x-8 top-6 flex items-center gap-3 text-sm">
                  <CalendarRange aria-hidden className="size-4 text-primary" />
                  <span className="font-mono tabular-nums">{MONTHS[idx].m} 月</span>
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-background"><div className="h-full origin-left bg-primary" style={{ transform: `scaleX(${p})` }} /></div>
                  <span className="font-mono tabular-nums text-muted-foreground">{Math.round(p * 100)}%</span>
                </div>
              )}
              <div ref={track} className="flex w-max gap-6 px-8" style={{ transform: `translate3d(${-p * extra}px, 0, 0)` }}>
                {MONTHS.map((it, i) => (
                  <article key={it.m} ref={el => { cards.current[i] = el }} className={cn('flex shrink-0 flex-col gap-4 rounded-xl border border-border bg-card p-6', SIZES[size])}>
                    <div className={cn('aspect-[4/3] rounded-lg', it.tone)} />
                    <p className="font-mono text-sm text-muted-foreground">2026.{it.m}</p>
                    <h2 className="text-xl font-strong">{it.title}</h2>
                    <p className="text-sm text-muted-foreground">{it.body}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
          <div className="flex h-64 items-center justify-center px-8 text-center text-muted-foreground">时间线结束 · 恢复纵向阅读</div>
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <dl className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-3 font-mono text-xs">
            <dt>画框 W</dt><dd className="text-right tabular-nums">{dims.W}px</dd>
            <dt>轨道 trackW</dt><dd className="text-right tabular-nums">{dims.T}px</dd>
            <dt>外层高度</dt><dd className="text-right tabular-nums">{dims.H + extra}px</dd>
            <dt>进度 p</dt><dd className="text-right text-primary tabular-nums">{p.toFixed(3)}</dd>
          </dl>
          <div role="group" aria-label="卡片宽度" className="flex gap-2">
            {(Object.keys(SIZES) as Size[]).map(s => <button key={s} type="button" aria-pressed={size === s} onClick={() => setSize(s)} className="flex-1 rounded-md border border-border px-2 py-2 text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">{s}</button>)}
          </div>
          <button type="button" aria-pressed={bar} onClick={() => setBar(!bar)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">显示进度指示（关掉试试会不会迷路）</button>
          <div className="grid grid-cols-5 gap-1">
            {MONTHS.map((it, i) => <button key={it.m} type="button" aria-current={idx === i && p > 0 ? 'true' : undefined} onClick={() => jump(i)} className="rounded-md border border-border py-1 font-mono text-xs hover:bg-accent aria-[current=true]:bg-primary aria-[current=true]:text-primary-foreground">{it.m}</button>)}
          </div>
          <p className="mt-auto flex gap-2 text-sm text-muted-foreground"><MoveHorizontal aria-hidden className="size-4 shrink-0" />忌用：移动端主流程与表单。{reduced && ' 已开启“减少动态效果”：跳转不做平滑滚动。'}</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>外层高度 = H + (trackW − W)</span><span>舞台 position: sticky; top: 0</span><span>translateX = −p × (trackW − W)</span>
      </footer>
    </main>
  )
}
