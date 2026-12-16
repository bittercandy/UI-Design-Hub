import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Calendar, Camera, CloudUpload, Folder, Mail, MessageCircle, Music, Phone, PhoneOff, Settings, Timer, Terminal } from 'lucide-react'
import { cn } from '../lib/cn'

// 悬浮胶囊 / 灵动岛 · Floating Dock / Morphing Pill —— 「Halo」桌面：顶部胶囊随实时任务形变，底部 Dock 按指针距离余弦放大
const APPS = [
  { name: '访达', icon: Folder, tone: 'bg-info' }, { name: '邮件', icon: Mail, tone: 'bg-chart-1' }, { name: '信息', icon: MessageCircle, tone: 'bg-success' },
  { name: '日历', icon: Calendar, tone: 'bg-destructive' }, { name: '相机', icon: Camera, tone: 'bg-foreground' }, { name: '音乐', icon: Music, tone: 'bg-chart-4' },
  { name: '终端', icon: Terminal, tone: 'bg-muted-foreground' }, { name: '设置', icon: Settings, tone: 'bg-chart-3' }
]
type Activity = 'idle' | 'music' | 'timer' | 'call' | 'upload'
const SIZES: Record<Activity, { w: number; h: number; label: string }> = {
  idle: { w: 128, h: 36, label: '空闲' }, music: { w: 360, h: 64, label: '正在播放' }, timer: { w: 220, h: 36, label: '计时器' },
  call: { w: 380, h: 148, label: '来电' }, upload: { w: 260, h: 44, label: '上传中' }
}
const BASE = 52

export default function FloatingDockDesktop() {
  const [act, setAct] = useState<Activity>('music')
  const [amp, setAmp] = useState(0.6)
  const [range, setRange] = useState(76)
  const [mx, setMx] = useState<number | null>(null)
  const [auto, setAuto] = useState(false)
  const [secs, setSecs] = useState(25 * 60)
  const [up, setUp] = useState(0.18)
  const [launched, setLaunched] = useState<string | null>(null)
  const dock = useRef<HTMLDivElement>(null)

  useEffect(() => { const t = setInterval(() => { setSecs(s => (s > 0 ? s - 1 : 25 * 60)); setUp(u => (u >= 1 ? 0 : u + 0.02)) }, 1000); return () => clearInterval(t) }, [])
  useEffect(() => {
    if (!auto) return
    const order: Activity[] = ['idle', 'music', 'timer', 'upload', 'call']
    const t = setInterval(() => setAct(a => order[(order.indexOf(a) + 1) % order.length]), 2200)
    return () => clearInterval(t)
  }, [auto])

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => { const r = dock.current?.getBoundingClientRect(); if (r) setMx(e.clientX - r.left) }
  // 每个图标的放大倍数：scale = 1 + amp·cos(d / range · π/2)，d ≥ range 时为 1
  const scales = APPS.map((_, i) => {
    if (mx === null) return 1
    const d = Math.abs(mx - (12 + i * (BASE + 10) + BASE / 2)) // 以静止布局的图标中心计算距离
    return d < range ? 1 + amp * Math.cos((d / range) * (Math.PI / 2)) : 1
  })
  const S = SIZES[act]
  const mmss = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`
  const spring = 'width 440ms cubic-bezier(.34,1.4,.64,1), height 440ms cubic-bezier(.34,1.4,.64,1)'

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background text-foreground">
      <section className="relative isolate flex min-h-svh flex-col overflow-hidden bg-secondary">
        <svg aria-hidden className="absolute inset-0 -z-10 size-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 160 90">
          <defs><filter id="halo-wall"><feGaussianBlur stdDeviation="9" /></filter></defs>
          <g filter="url(#halo-wall)" opacity="0.55"><circle cx="30" cy="70" r="34" className="fill-chart-3" /><circle cx="130" cy="20" r="30" className="fill-chart-1" /><circle cx="95" cy="80" r="22" className="fill-chart-4" /></g>
        </svg>

        <div className="flex justify-center pt-4">
          <div role="status" aria-live="polite" aria-label={S.label} className={cn('overflow-hidden bg-foreground text-background shadow-2xl', act === 'call' ? 'rounded-4xl' : 'rounded-full')}
            style={{ width: S.w, height: S.h, transition: spring }}>
            {act === 'idle' && <div className="flex h-full items-center justify-center gap-2 text-xs"><span className="size-1.5 rounded-full bg-success" />13:42</div>}
            {act === 'music' && (
              <div className="flex h-full items-center gap-3 px-3">
                <span className="size-11 shrink-0 rounded-xl bg-chart-4" />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-strong">雾面霓虹</span><span className="block truncate text-xs opacity-60">Okabe · Glass Coast</span></span>
                <span className="flex h-6 items-end gap-0.5">{[0.4, 0.9, 0.6, 1, 0.5].map((v, i) => <span key={i} className="w-1 rounded-full bg-chart-4" style={{ height: `${v * 100}%` }} />)}</span>
              </div>
            )}
            {act === 'timer' && <div className="flex h-full items-center justify-between px-4 text-sm"><span className="flex items-center gap-2 text-warning"><Timer className="size-4" aria-hidden />专注</span><span className="sr-num font-strong text-warning">{mmss}</span></div>}
            {act === 'upload' && (
              <div className="flex h-full items-center gap-3 px-4 text-sm">
                <CloudUpload className="size-4 text-info" aria-hidden /><span className="flex-1 truncate">设计稿.fig</span>
                <span className="h-1.5 w-16 overflow-hidden rounded-full bg-background/20"><span className="block h-full rounded-full bg-info transition-all" style={{ width: `${up * 100}%` }} /></span>
              </div>
            )}
            {act === 'call' && (
              <div className="flex h-full flex-col justify-between p-5">
                <div className="flex items-center gap-3"><span className="flex size-12 items-center justify-center rounded-full bg-chart-2 font-strong">林</span><span><span className="block text-xs opacity-60">语音来电</span><span className="block text-lg font-strong">林岚 · 设计组</span></span></div>
                <div className="flex justify-end gap-3">
                  <button type="button" aria-label="拒绝" onClick={() => setAct('idle')} className="rounded-full bg-destructive p-3 text-destructive-foreground"><PhoneOff className="size-5" /></button>
                  <button type="button" aria-label="接听" onClick={() => setAct('timer')} className="rounded-full bg-success p-3 text-success-foreground"><Phone className="size-5" /></button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mx-auto mt-16 max-w-3xl px-6 text-center">
          <h1 className="sr-h text-5xl leading-tight lg:text-6xl">实时任务，收进一颗胶囊</h1>
          <p className="mt-4 text-lg text-muted-foreground">切换下方的活动，看胶囊用弹性尺寸过渡形变；把指针扫过底部 Dock，邻近图标按余弦衰减放大。</p>
          <div className="mt-8 inline-flex flex-wrap justify-center gap-2 rounded-2xl bg-background/80 p-2 shadow-lg backdrop-blur-md">
            {(Object.keys(SIZES) as Activity[]).map(a => <button key={a} type="button" aria-pressed={act === a} onClick={() => { setAct(a); setAuto(false) }} className={cn('rounded-xl px-4 py-2 text-sm', act === a ? 'bg-foreground text-background' : 'hover:bg-muted')}>{SIZES[a].label}</button>)}
            <button type="button" aria-pressed={auto} onClick={() => setAuto(!auto)} className={cn('rounded-xl px-4 py-2 text-sm', auto ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>自动轮播</button>
          </div>
          <div className="mx-auto mt-4 flex max-w-xl flex-wrap justify-center gap-6 rounded-2xl bg-background/80 px-5 py-3 text-sm shadow-lg backdrop-blur-md">
            <label className="flex items-center gap-2">放大幅度<input type="range" min={0} max={1.2} step={0.1} value={amp} onChange={e => setAmp(Number(e.target.value))} className="w-24 accent-primary" /><span className="sr-num w-8">{amp.toFixed(1)}</span></label>
            <label className="flex items-center gap-2">影响半径<input type="range" min={40} max={180} step={4} value={range} onChange={e => setRange(Number(e.target.value))} className="w-24 accent-primary" /><span className="sr-num w-12">{range}px</span></label>
          </div>
          {launched && <p className="mt-4 text-sm text-muted-foreground">已打开「{launched}」</p>}
        </div>

        <div className="mt-auto flex justify-center pb-6">
          <div ref={dock} onPointerMove={onMove} onPointerLeave={() => setMx(null)} role="toolbar" aria-label="程序坞"
            className="flex items-end gap-2.5 rounded-3xl border border-background/40 bg-background/60 px-3 pt-3 pb-2.5 shadow-2xl backdrop-blur-xl">
            {APPS.map((app, i) => {
              const s = scales[i]
              return (
                <button key={app.name} type="button" aria-label={app.name} onClick={() => setLaunched(app.name)} className="group relative flex flex-col items-center"
                  style={{ width: BASE * s, transition: mx === null ? 'width 220ms ease-out' : 'width 60ms linear' }}>
                  <span className="pointer-events-none absolute -top-9 rounded-md bg-foreground px-2 py-0.5 text-xs whitespace-nowrap text-background opacity-0 transition-opacity group-hover:opacity-100">{app.name}</span>
                  <span className={cn('flex aspect-square w-full items-center justify-center rounded-2xl text-primary-foreground shadow-md', app.tone)}><app.icon className="size-1/2" aria-hidden /></span>
                  <span className={cn('mt-1 size-1 rounded-full bg-foreground', launched === app.name ? 'opacity-100' : 'opacity-0')} />
                </button>
              )
            })}
          </div>
        </div>
        <p className="pb-4 text-center text-xs text-muted-foreground">scale = 1 + {amp.toFixed(1)}·cos(d / {range}px · π/2) · 图标超过 8 个或以触屏为主时忌用</p>
      </section>
    </div>
  )
}
