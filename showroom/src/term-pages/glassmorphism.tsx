import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { CloudSun, Droplets, Focus, Moon, Pause, Play, SkipBack, SkipForward, Sun, Volume2, Wifi, Wind } from 'lucide-react'
import { cn } from '../lib/cn'
import { useRaf, useReducedMotion } from '../craft/kit'

// 玻璃拟态 · Glassmorphism —— 「Aero」桌面控制中心：天气 / 音频 / 快捷开关都是磨砂玻璃
const BLURS = ['backdrop-blur-none', 'backdrop-blur-sm', 'backdrop-blur-md', 'backdrop-blur-lg', 'backdrop-blur-xl', 'backdrop-blur-2xl', 'backdrop-blur-3xl']
const BLUR_PX = [0, 8, 12, 16, 24, 40, 64]
const TINTS = ['bg-card/10', 'bg-card/20', 'bg-card/30', 'bg-card/40', 'bg-card/55', 'bg-card/70']
const BLOBS = [
  { cls: 'fill-chart-1', r: 210, x: 24, y: 30, sx: 0.00021, sy: 0.00017 },
  { cls: 'fill-chart-3', r: 180, x: 70, y: 22, sx: 0.00016, sy: 0.00023 },
  { cls: 'fill-chart-4', r: 230, x: 62, y: 78, sx: 0.00019, sy: 0.00014 },
  { cls: 'fill-chart-2', r: 150, x: 18, y: 82, sx: 0.00025, sy: 0.0002 }
]
const HOURS = [['现在', 23, Sun], ['14 时', 24, Sun], ['15 时', 24, CloudSun], ['16 时', 22, CloudSun], ['17 时', 20, Moon]] as const
const TRACKS = [
  { title: '玻璃海岸', artist: 'Lumen Trio', len: 214 },
  { title: '雾面霓虹', artist: 'Okabe', len: 187 },
  { title: '午后折射', artist: 'Sora Field', len: 242 }
]
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** 背景色斑独立组件：rAF 只重绘这一层 */
function Backdrop({ active }: { active: boolean }) {
  const [t, setT] = useState(0)
  useRaf((_, now) => setT(now), active)
  return (
    <svg aria-hidden className="absolute inset-0 -z-10 size-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 1600 1000">
      <defs><filter id="aero-soft"><feGaussianBlur stdDeviation="60" /></filter></defs>
      <g filter="url(#aero-soft)">
        {BLOBS.map((b, i) => (
          <circle key={i} className={b.cls} r={b.r}
            cx={16 * b.x + Math.sin(t * b.sx + i) * 120} cy={10 * b.y + Math.cos(t * b.sy + i * 2) * 90} />
        ))}
      </g>
    </svg>
  )
}

export default function GlassmorphismControlCenter() {
  const reduced = useReducedMotion()
  const [blur, setBlur] = useState(4)
  const [tint, setTint] = useState(2)
  const [edge, setEdge] = useState(true)
  const [drift, setDrift] = useState(true)
  const [playing, setPlaying] = useState(true)
  const [track, setTrack] = useState(0)
  const [pos, setPos] = useState(48)
  const [vol, setVol] = useState(64)
  const [toggles, setToggles] = useState({ wifi: true, focus: false, night: true })
  const [win, setWin] = useState({ x: 30, y: 84 })
  const stage = useRef<HTMLDivElement>(null)
  const grab = useRef<{ dx: number; dy: number } | null>(null)

  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => setPos(p => (p + 1 >= TRACKS[track].len ? 0 : p + 1)), 1000)
    return () => clearInterval(id)
  }, [playing, track])

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = stage.current?.getBoundingClientRect()
    if (!r) return
    e.currentTarget.setPointerCapture(e.pointerId)
    grab.current = { dx: ((e.clientX - r.left) / r.width) * 100 - win.x, dy: ((e.clientY - r.top) / r.height) * 100 - win.y }
  }
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = stage.current?.getBoundingClientRect()
    if (!grab.current || !r) return
    const x = ((e.clientX - r.left) / r.width) * 100 - grab.current.dx
    const y = ((e.clientY - r.top) / r.height) * 100 - grab.current.dy
    setWin({ x: Math.min(80, Math.max(20, x)), y: Math.min(80, Math.max(24, y)) })
  }
  const glass = cn('relative isolate overflow-hidden rounded-3xl text-foreground shadow-xl shadow-shade-ink backdrop-saturate-150 transition-colors', BLURS[blur], TINTS[tint],
    edge ? 'border border-background/40' : 'border border-transparent')
  const song = TRACKS[track]

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background text-foreground">
      <section ref={stage} className="relative isolate min-h-svh overflow-hidden bg-surface-sunken px-4 py-6 lg:px-10">
        <Backdrop active={drift && !reduced} />

        <header className={cn(glass, 'flex items-center justify-between rounded-2xl px-5 py-3')}>
          <span className="flex items-center gap-2 font-strong"><span className="size-2.5 rounded-full bg-primary" />Aero Desk</span>
          <span className="sr-num text-sm text-muted-foreground">周二 · 13:42</span>
          <span className="flex gap-2 text-muted-foreground"><Wifi className="size-4" aria-hidden /><Volume2 className="size-4" aria-hidden /></span>
        </header>

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,0.9fr)]">
          <article className={cn(glass, 'p-6')}>
            <p className="text-sm text-muted-foreground">上海 · 静安</p>
            <div className="mt-2 flex items-end justify-between">
              <span className="sr-num text-8xl font-strong leading-none">23°</span>
              <CloudSun className="size-20 text-primary" aria-hidden />
            </div>
            <p className="mt-3 text-lg font-strong">晴间多云 · 体感 25°</p>
            <div className="mt-6 grid grid-cols-5 gap-2 border-t border-background/30 pt-4">
              {HOURS.map(([h, deg, Icon]) => (
                <div key={h} className="flex flex-col items-center gap-2 rounded-xl py-2 text-sm hover:bg-background/20">
                  <span className="text-muted-foreground">{h}</span><Icon className="size-5" aria-hidden /><span className="sr-num font-strong">{deg}°</span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex gap-6 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5"><Droplets className="size-4" aria-hidden />湿度 62%</span>
              <span className="flex items-center gap-1.5"><Wind className="size-4" aria-hidden />东南风 3 级</span>
            </div>
          </article>

          <article className={cn(glass, 'flex flex-col p-6')}>
            <div className="aspect-square w-full overflow-hidden rounded-2xl bg-background/20">
              <svg viewBox="0 0 100 100" className="size-full" aria-hidden>
                <circle cx="35" cy="40" r="30" className="fill-chart-3" opacity="0.8" />
                <circle cx="66" cy="62" r="26" className="fill-chart-1" opacity="0.75" />
                <rect x="20" y="78" width="60" height="3" rx="1.5" className="fill-background" opacity="0.6" />
              </svg>
            </div>
            <h2 className="sr-h mt-4 text-2xl">{song.title}</h2>
            <p className="text-sm text-muted-foreground">{song.artist}</p>
            <input type="range" aria-label="播放进度" min={0} max={song.len} value={Math.floor(pos)} onChange={e => setPos(Number(e.target.value))} className="mt-4 w-full accent-primary" />
            <div className="sr-num flex justify-between text-xs text-muted-foreground"><span>{fmt(pos)}</span><span>{fmt(song.len)}</span></div>
            <div className="mt-3 flex items-center justify-center gap-4">
              <button type="button" aria-label="上一首" onClick={() => { setTrack((track + 2) % 3); setPos(0) }} className="rounded-full p-2 hover:bg-background/25"><SkipBack className="size-5" /></button>
              <button type="button" aria-label={playing ? '暂停' : '播放'} onClick={() => setPlaying(!playing)} className="rounded-full bg-primary p-4 text-primary-foreground shadow-lg">
                {playing ? <Pause className="size-6" /> : <Play className="size-6" />}
              </button>
              <button type="button" aria-label="下一首" onClick={() => { setTrack((track + 1) % 3); setPos(0) }} className="rounded-full p-2 hover:bg-background/25"><SkipForward className="size-5" /></button>
            </div>
          </article>

          <aside className="flex flex-col gap-6">
            <div className={cn(glass, 'grid grid-cols-3 gap-3 p-4')}>
              {([['wifi', '无线网', Wifi], ['focus', '专注', Focus], ['night', '夜览', Moon]] as const).map(([k, label, Icon]) => (
                <button key={k} type="button" aria-pressed={toggles[k]} onClick={() => setToggles({ ...toggles, [k]: !toggles[k] })}
                  className={cn('flex flex-col items-center gap-2 rounded-2xl p-3 text-sm transition-colors', toggles[k] ? 'bg-primary text-primary-foreground' : 'bg-background/25 hover:bg-background/40')}>
                  <Icon className="size-5" aria-hidden />{label}
                </button>
              ))}
            </div>
            <div className={cn(glass, 'p-4')}>
              <label className="flex items-center gap-3 text-sm"><Volume2 className="size-4" aria-hidden /><span className="whitespace-nowrap">音量</span>
                <input type="range" min={0} max={100} value={vol} onChange={e => setVol(Number(e.target.value))} className="flex-1 accent-primary" />
                <span className="sr-num w-8 text-right">{vol}</span></label>
            </div>
            <div className={cn(glass, 'space-y-4 p-5')}>
              <p className="font-strong">调参 · 玻璃配方</p>
              <label className="block text-sm">背景模糊 <span className="sr-num text-muted-foreground">blur({BLUR_PX[blur]}px)</span>
                <input type="range" min={0} max={6} value={blur} onChange={e => setBlur(Number(e.target.value))} className="mt-1 w-full accent-primary" /></label>
              <label className="block text-sm">表面透明度 <span className="sr-num text-muted-foreground">card {[10, 20, 30, 40, 55, 70][tint]}%</span>
                <input type="range" min={0} max={5} value={tint} onChange={e => setTint(Number(e.target.value))} className="mt-1 w-full accent-primary" /></label>
              <div className="flex flex-wrap gap-2 text-sm">
                <button type="button" aria-pressed={edge} onClick={() => setEdge(!edge)} className={cn('rounded-full px-3 py-1', edge ? 'bg-foreground text-background' : 'bg-background/30')}>高光描边</button>
                <button type="button" aria-pressed={drift} onClick={() => setDrift(!drift)} className={cn('rounded-full px-3 py-1', drift ? 'bg-foreground text-background' : 'bg-background/30')}>背景流动</button>
              </div>
            </div>
          </aside>
        </div>

        <div role="group" aria-label="可拖动的玻璃便签" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => { grab.current = null }}
          className={cn(glass, 'absolute w-72 cursor-grab touch-none p-5 select-none active:cursor-grabbing max-lg:hidden')}
          style={{ left: `${win.x}%`, top: `${win.y}%`, transform: 'translate(-50%, -50%)' }}>
          <p className="text-xs text-muted-foreground">拖我掠过色斑 · 看背景如何被磨砂</p>
          <p className="sr-h mt-2 text-xl">15:00 设计评审</p>
          <p className="mt-1 text-sm text-muted-foreground">3 楼玻璃会议室 · 带上新版控制中心稿</p>
        </div>
      </section>
    </div>
  )
}
