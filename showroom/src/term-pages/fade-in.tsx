import { useEffect, useRef, useState } from 'react'
import { Cloud, CloudRain, CloudSnow, CloudSun, RotateCcw, Sun, Wind, Droplets } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 淡入 · Fade In —— 「Skyline」城市天气：切换城市时，左侧硬切、右侧淡入，对比闪跳与柔和
const CITIES = [
  { name: '杭州', icon: CloudRain, temp: 18, desc: '小雨转阴', wind: '东北风 2 级', hum: 86, tone: 'text-info' },
  { name: '昆明', icon: Sun, temp: 23, desc: '晴，紫外线强', wind: '西南风 3 级', hum: 41, tone: 'text-warning' },
  { name: '哈尔滨', icon: CloudSnow, temp: -12, desc: '小雪，路面结冰', wind: '西北风 4 级', hum: 63, tone: 'text-chart-2' },
  { name: '成都', icon: Cloud, temp: 14, desc: '阴天，空气湿润', wind: '静风', hum: 78, tone: 'text-muted-foreground' },
  { name: '厦门', icon: CloudSun, temp: 21, desc: '多云，适合出行', wind: '东风 3 级', hum: 70, tone: 'text-primary' }
]

function WeatherCard({ i }: { i: number }) {
  const c = CITIES[i]
  const Icon = c.icon
  return (
    <div className="grid gap-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">现在 · {c.name}</p>
          <p className="font-numeric text-6xl font-strong tabular-nums">{c.temp}°</p>
        </div>
        <Icon aria-hidden className={cn('size-20', c.tone)} strokeWidth={1.4} />
      </div>
      <p className="text-xl">{c.desc}</p>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-lg bg-muted p-3"><dt className="flex items-center gap-1 text-muted-foreground"><Wind aria-hidden className="size-4" />风</dt><dd className="mt-1 font-strong">{c.wind}</dd></div>
        <div className="rounded-lg bg-muted p-3"><dt className="flex items-center gap-1 text-muted-foreground"><Droplets aria-hidden className="size-4" />湿度</dt><dd className="mt-1 font-strong tabular-nums">{c.hum}%</dd></div>
      </dl>
    </div>
  )
}

export default function FadeInWeather() {
  const reduced = useReducedMotion()
  const [target, setTarget] = useState(0)
  const [shown, setShown] = useState(0)
  const [visible, setVisible] = useState(true)
  const [enter, setEnter] = useState(240)
  const [rapid, setRapid] = useState(false)
  const timer = useRef(0)
  const exit = Math.round(enter * 0.6)

  function go(i: number) {
    setTarget(i)
    window.clearTimeout(timer.current)
    if (reduced) { setShown(i); setVisible(true); return }
    setVisible(false)
    timer.current = window.setTimeout(() => {
      setShown(i)
      requestAnimationFrame(() => setVisible(true))
    }, exit)
  }
  const goRef = useRef(go)
  goRef.current = go

  useEffect(() => () => window.clearTimeout(timer.current), [])
  useEffect(() => {
    if (!rapid) return
    let i = 0
    const id = window.setInterval(() => { i = (i + 1) % CITIES.length; goRef.current(i) }, 180)
    return () => window.clearInterval(id)
  }, [rapid])

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <CloudSun aria-hidden className="size-6 text-primary" />Skyline 天气
        </div>
        <span className="font-mono text-sm text-muted-foreground">淡入 · Fade In</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">opacity 0 → 1</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">换个城市，别让画面“跳”一下</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">左边直接替换内容，右边先以入场 60% 的时长淡出，再以 {enter}ms 淡入。差别在切换的那一瞬间。</p>
      </section>

      <div role="tablist" aria-label="城市" className="flex flex-wrap gap-2 pb-6">
        {CITIES.map((c, i) => (
          <button key={c.name} role="tab" type="button" aria-selected={target === i} onClick={() => go(i)} className="rounded-full border border-border px-4 py-2 text-sm hover:bg-accent aria-selected:bg-foreground aria-selected:text-background">{c.name}</button>
        ))}
      </div>

      <div className="grid flex-1 gap-6 pb-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_320px]">
        <section className="rounded-xl border border-border bg-card p-6">
          <h2 className="mb-6 flex items-center justify-between text-sm"><span className="font-strong">硬切</span><span className="font-mono text-muted-foreground">0ms</span></h2>
          <WeatherCard i={target} />
        </section>
        <section className="rounded-xl border border-primary bg-card p-6">
          <h2 className="mb-6 flex items-center justify-between text-sm"><span className="font-strong">淡入</span><span className="font-mono text-muted-foreground">出 {exit}ms · 入 {enter}ms</span></h2>
          <div
            className="transition-opacity"
            style={{ opacity: visible ? 1 : 0, transitionDuration: `${reduced ? 0 : visible ? enter : exit}ms`, transitionTimingFunction: visible ? 'cubic-bezier(0.16, 1, 0.3, 1)' : 'ease-in' }}
          >
            <WeatherCard i={shown} />
          </div>
        </section>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">入场时长<span className="font-mono text-primary tabular-nums">{enter} ms</span></span>
            <input type="range" min={100} max={800} step={20} value={enter} onChange={e => setEnter(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <p className="text-sm text-muted-foreground">离场 = 入场 × 60% = <span className="font-mono text-foreground">{exit}ms</span>。150–300ms 最自然，超过 400ms 会显得迟钝。</p>
          <button type="button" aria-pressed={rapid} onClick={() => setRapid(!rapid)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-destructive aria-pressed:text-destructive">
            {rapid ? '停止高频刷新' : '模拟边输入边刷新（忌用）'}
          </button>
          {rapid && <p className="text-sm text-destructive">每 180ms 换一次内容：右侧始终半透明、拖影迟滞——高频场景应直接替换。</p>}
          <button type="button" onClick={() => go(target)} disabled={reduced} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50">
            <RotateCcw aria-hidden size={16} />重播淡入
          </button>
          {reduced && <p className="text-sm text-muted-foreground">已开启“减少动态效果”：两侧均直接替换。</p>}
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>transition: opacity {enter}ms cubic-bezier(0.16, 1, 0.3, 1)</span><span>离场约为入场的 60%</span>
      </footer>
    </main>
  )
}
