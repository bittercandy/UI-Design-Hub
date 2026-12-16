import { useState, type PointerEvent } from 'react'
import { Footprints, Flag, MapPin, ArrowRight } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'

const runs = [
  { word: 'EASY', title: '河岸慢跑', km: 5, start: '南桥下', pace: '7′30″', time: '07:30' },
  { word: 'PACE', title: '环湖节奏', km: 10, start: '水杉林', pace: '5′40″', time: '06:45' },
  { word: 'HILL', title: '山道爬升', km: 16, start: '北山门', pace: '6′50″', time: '06:00' }
]

export default function RunClub() {
  const [group, setGroup] = useState(1)
  const [stroke, setStroke] = useState(1.5)
  const [progress, setProgress] = useState(48)
  const [joined, setJoined] = useState<number | null>(null)
  const reduced = useReducedMotion()
  const { word, title, km, start, pace, time } = runs[group]
  const ink = {
    WebkitTextStroke: `${stroke}px var(--foreground)`,
    WebkitTextFillColor: 'transparent'
  }
  const fill = {
    clipPath: `inset(0 ${100 - progress}% 0 0)`,
    transition: reduced ? 'none' : 'clip-path 180ms ease-out'
  }
  function scrub(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const value = (event.clientX - box.left) / box.width
    setProgress(Math.max(0, Math.min(100, Math.round(value * 100))))
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Footprints aria-hidden className="size-6 text-primary" />
          领跑 / SUNDAY RUN
        </div>
        <span className="font-mono text-sm text-muted-foreground">城市跑团 · 周日晨跑</span>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-4 py-8">
        <h1 className="text-3xl font-strong tracking-tight sm:text-5xl">选一条路线出发</h1>
        <div role="group" aria-label="距离" className="flex flex-wrap gap-1">
          {['5 km', '10 km', '16 km'].map((label, i) => (
            <button
              type="button"
              key={label}
              aria-pressed={group === i}
              onClick={() => setGroup(i)}
              className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <section className="grid flex-1 items-center gap-8 pb-8 lg:grid-cols-3">
        <div className="grid gap-6 border-y-2 border-foreground py-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-2xl">{title}</h2>
            <span className="font-mono">{km} KM / {pace} 每公里</span>
          </div>
          <div className="grid min-h-64 place-items-center">
            <div
              className="relative cursor-ew-resize select-none font-heading text-7xl font-bold tracking-tight sm:text-9xl"
              onPointerMove={scrub}
              onPointerDown={scrub}
            >
              <span style={ink}>{word}</span>
              <span aria-hidden className="absolute inset-0 text-primary" style={fill}>{word}</span>
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <MapPin size={18} />起点
            <div className="h-2 flex-1 bg-muted">
              <div className="h-full bg-primary" style={{ width: progress + '%' }} />
            </div>
            <Flag size={18} />{km} km
          </div>
        </div>
        <div className="flex min-w-0 flex-col justify-center gap-6 py-8 lg:pl-8">
          <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">路线预演 / 0{group + 1}</p>
          <h2 className="text-3xl">{(km * progress / 100).toFixed(2)} km</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">在队名字母上横向滑动，按里程填充轮廓。</p>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              完成比例
              <span className="font-mono tabular-nums text-primary">{progress}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={progress}
              onChange={event => setProgress(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
            />
          </label>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              轮廓粗细
              <span className="font-mono tabular-nums text-primary">{stroke} px</span>
            </span>
            <input
              type="range"
              min={0.5}
              max={4}
              step={0.5}
              value={stroke}
              onChange={event => setStroke(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
            />
          </label>
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => setProgress(progress === 100 ? 0 : 100)}>
            {progress === 100 ? '返回起点' : '预览终点'} <ArrowRight size={16} />
          </button>
        </div>
      </section>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border py-5 text-sm">
        <span className="flex flex-wrap items-center gap-3"><MapPin size={16} />集合 / {time} · {start}</span>
        <span>{joined === null ? '尚未选择晨跑计划' : '我的计划 / ' + runs[joined].title}</span>
        <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" aria-pressed={joined === group}
          onClick={() => setJoined(joined === group ? null : group)}>
          {joined === group ? '取消计划' : '设为本周计划'}
        </button>
      </footer>
    </main>
  )
}
