import { useEffect, useRef, useState } from 'react'
import { CircleDashed, Cpu, Globe2, Orbit, Rocket, Satellite, Telescope, Users, Zap } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 滚动驱动动画 · Scroll-Driven Animation —— 「Orbit 2026 年度报告」：动画时间轴换成滚动进度，进度即关键帧
type TimelineCtor = new (o: { subject?: Element; source?: Element; axis?: 'block' | 'inline' }) => AnimationTimeline
type Effect = 'rise' | 'zoom' | 'wipe'
const EFFECTS: { id: Effect; label: string }[] = [{ id: 'rise', label: '上浮淡入' }, { id: 'zoom', label: '缩放' }, { id: 'wipe', label: '横向擦除' }]
const KF: Record<Effect, Keyframe[]> = {
  rise: [{ opacity: 0, transform: 'translateY(48px) scale(0.96)' }, { opacity: 1, transform: 'none' }],
  zoom: [{ opacity: 0.2, transform: 'scale(0.7)' }, { opacity: 1, transform: 'none' }],
  wipe: [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' }]
}
const STATS = [
  { icon: Rocket, value: '42', unit: '次', label: '全年发射任务', tone: 'text-primary' },
  { icon: Satellite, value: '318', unit: '颗', label: '在轨卫星', tone: 'text-chart-2' },
  { icon: Globe2, value: '97.4', unit: '%', label: '全球覆盖率', tone: 'text-chart-3' },
  { icon: Users, value: '1,260', unit: '万', label: '终端用户', tone: 'text-chart-4' },
  { icon: Zap, value: '0.8', unit: 's', label: '平均建链时延', tone: 'text-chart-5' },
  { icon: Cpu, value: '6', unit: '代', label: '星载芯片迭代', tone: 'text-chart-6' },
  { icon: Telescope, value: '15', unit: '项', label: '深空观测合作', tone: 'text-chart-7' }
]
const C = 2 * Math.PI * 18

function frame(el: HTMLElement, t: number, effect: Effect) {
  if (effect === 'wipe') { el.style.clipPath = `inset(0 ${((1 - t) * 100).toFixed(1)}% 0 0)`; el.style.opacity = ''; el.style.transform = ''; return }
  el.style.clipPath = ''
  el.style.opacity = String(effect === 'rise' ? t : 0.2 + 0.8 * t)
  el.style.transform = effect === 'rise' ? `translateY(${(1 - t) * 48}px) scale(${0.96 + 0.04 * t})` : `scale(${0.7 + 0.3 * t})`
}

export default function ScrollDrivenReport() {
  const reduced = useReducedMotion()
  const [effect, setEffect] = useState<Effect>('rise')
  const [end, setEnd] = useState(40)
  const [forceJs, setForceJs] = useState(false)
  const [native, setNative] = useState(false)
  const [p, setP] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const ring = useRef<SVGCircleElement>(null)
  const cards = useRef<(HTMLLIElement | null)[]>([])
  const useNative = native && !forceJs

  useEffect(() => {
    const w = window as unknown as { ViewTimeline?: TimelineCtor; ScrollTimeline?: TimelineCtor }
    setNative(!!w.ViewTimeline && !!w.ScrollTimeline)
  }, [])

  useEffect(() => {
    const els = cards.current.filter((e): e is HTMLLIElement => !!e)
    els.forEach(el => { el.style.opacity = ''; el.style.transform = ''; el.style.clipPath = '' })
    if (reduced || !useNative || !box.current) { if (!reduced) jsUpdate(); return }
    const w = window as unknown as { ViewTimeline: TimelineCtor; ScrollTimeline: TimelineCtor }
    const anims = els.map(el => el.animate(KF[effect], {
      timeline: new w.ViewTimeline({ subject: el, axis: 'block' }), rangeStart: 'entry 0%', rangeEnd: `cover ${end}%`, fill: 'both', easing: 'linear'
    } as KeyframeAnimationOptions))
    if (ring.current) anims.push(ring.current.animate([{ strokeDashoffset: C }, { strokeDashoffset: 0 }], { timeline: new w.ScrollTimeline({ source: box.current, axis: 'block' }), fill: 'both' } as KeyframeAnimationOptions))
    return () => anims.forEach(a => a.cancel())
  }, [useNative, effect, end, reduced])

  function jsUpdate() {
    const b = box.current
    if (!b) return
    const H = b.clientHeight, top = b.scrollTop
    setP(top / Math.max(1, b.scrollHeight - H))
    if (useNative || reduced) return
    cards.current.forEach(el => {
      if (!el) return
      const raw = (top + H - el.offsetTop) / (H + el.offsetHeight)
      frame(el, Math.max(0, Math.min(1, raw / (end / 100))), effect)
    })
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Orbit aria-hidden className="size-6 text-primary" />Orbit Aerospace
        </div>
        <span className="font-mono text-sm text-muted-foreground">滚动驱动动画 · Scroll-Driven Animation</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">animation-timeline: view()</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">不按时间播放，按你滚到哪儿播放</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">每张数据卡的动画进度绑定在它自己穿过视口的进度上：往下滚正放，往回滚倒放，停住就定格。右上角圆环绑定整个容器的 scroll() 进度。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="relative min-w-0">
          <div ref={box} onScroll={jsUpdate} className="relative h-svh max-h-160 overflow-y-auto rounded-xl border border-border bg-muted px-6 sm:px-10">
            <div className="flex h-96 flex-col justify-center">
              <p className="text-sm text-primary">2026 ANNUAL REPORT</p>
              <p className="mt-2 font-heading text-4xl font-strong tracking-tight">这一年，我们离星星近了一点</p>
              <p className="mt-3 text-muted-foreground">向下滚动查看七个关键数字。</p>
            </div>
            <ul className="grid gap-6 pb-96">
              {STATS.map((s, i) => {
                const Icon = s.icon
                return (
                  <li key={s.label} ref={el => { cards.current[i] = el }} className={cn('flex items-center gap-6 rounded-xl border border-border bg-card p-6 sm:p-8', i % 2 === 1 && 'sm:ml-16')}>
                    <Icon aria-hidden className={cn('size-10 shrink-0', s.tone)} strokeWidth={1.5} />
                    <div>
                      <p className="font-numeric text-5xl font-strong tabular-nums">{s.value}<span className="ml-1 text-xl text-muted-foreground">{s.unit}</span></p>
                      <p className="mt-1 text-muted-foreground">{s.label}</p>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
          <svg viewBox="0 0 44 44" className="absolute top-4 right-4 size-12 -rotate-90 rounded-full bg-background" aria-label={`阅读进度 ${Math.round(p * 100)}%`}>
            <circle cx="22" cy="22" r="18" fill="none" className="stroke-border" strokeWidth="4" />
            <circle ref={ring} cx="22" cy="22" r="18" fill="none" className="stroke-primary" strokeWidth="4" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={useNative && !reduced ? C : C * (1 - p)} />
          </svg>
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <p className={cn('flex items-center gap-2 rounded-lg p-3 text-sm', useNative ? 'bg-success text-success-foreground' : 'bg-muted')}>
            <CircleDashed aria-hidden className="size-4" />
            {useNative ? '原生 ViewTimeline 驱动：无 scroll 监听' : native ? '已强制 JS 回退：onScroll 计算进度' : '当前浏览器不支持，使用 JS 回退'}
          </p>
          <div role="group" aria-label="关键帧效果" className="flex flex-wrap gap-2">
            {EFFECTS.map(e => <button key={e.id} type="button" aria-pressed={effect === e.id} onClick={() => setEffect(e.id)} className="rounded-full border border-border px-3 py-1 text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">{e.label}</button>)}
          </div>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">animation-range 终点<span className="font-mono text-primary tabular-nums">cover {end}%</span></span>
            <input type="range" min={10} max={90} step={5} value={end} onChange={e => setEnd(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" aria-pressed={forceJs} disabled={!native} onClick={() => setForceJs(!forceJs)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent disabled:opacity-50 aria-pressed:bg-foreground aria-pressed:text-background">强制 JS 回退对比</button>
          <p className="mt-auto text-sm text-muted-foreground">忌用：动画承载关键信息、或需兼容旧浏览器却没有回退时。{reduced && ' 已开启“减少动态效果”：卡片静态显示。'}</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>animation-timeline: view()</span><span>animation-range: entry 0% cover {end}%</span><span>圆环 animation-timeline: scroll(nearest block)</span>
      </footer>
    </main>
  )
}
