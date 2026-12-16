import { useState } from 'react'
import { PanelsTopLeft, RotateCcw, Pause, Play } from 'lucide-react'
import { useRaf, useReducedMotion } from '../craft/kit'

const projects = [
  ['风穿过', '院子', '苏州', '茶室改造', '旧砖墙上开一扇窄窗，让庭院里的树影落到茶桌。'],
  ['雨落在', '屋檐', '泉州', '街角书店', '把入口退回两米，为路过的人留出一个避雨的檐下。'],
  ['光停在', '台阶', '大理', '山间民宿', '顺着山势错开楼层，让每一级台阶都能接住午后的阳光。']
]

export default function ArchitectureTitles() {
  const [project, setProject] = useState(0)
  const [duration, setDuration] = useState(1600)
  const [elapsed, setElapsed] = useState(0)
  const [playing, setPlaying] = useState(true)
  const reduced = useReducedMotion()
  const [first, second, city, type, brief] = projects[project]
  const total = duration + 400
  const now = reduced ? total : Math.min(elapsed, total)
  const ended = now >= total

  useRaf(dt => setElapsed(v => Math.min(total, v + dt)), playing && !ended)

  function replay(i: number) {
    setProject(i)
    setElapsed(0)
    setPlaying(true)
  }
  function reveal(i: number) {
    const fraction = Math.min(1, Math.max(0, (now - i * 200) / duration))
    const rest = (1 - fraction) ** 3
    return { transform: `translateY(${rest * 110}%) skewY(${rest * 6}deg)` }
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <PanelsTopLeft aria-hidden className="size-6 text-primary" />
          留白 / VOID ARCHITECTS
        </div>
        <span className="font-mono text-sm text-muted-foreground">建筑短片 · 片头剪辑室</span>
      </header>

      <div className="grid flex-1 items-center gap-8 py-8 lg:grid-cols-3">
        <article className="relative flex min-h-112 flex-col justify-between overflow-hidden bg-muted p-6 sm:p-12 lg:col-span-2">
          <svg viewBox="0 0 400 420" aria-hidden className="absolute inset-y-0 right-0 h-full w-2/3 text-primary/20" preserveAspectRatio="xMaxYMax slice">
            {Array.from({ length: 16 }, (_, i) => (
              <path
                key={i}
                d={`M${i * 18} 420 V${220 - i * 10} L400 ${project * 40 + i * 5}`}
                stroke="currentColor"
                strokeWidth="3"
                fill="none"
              />
            ))}
          </svg>
          <span className="relative font-mono text-sm uppercase tracking-widest text-muted-foreground">SPATIAL FILMS / 0{project + 1}</span>
          <h1 className="relative my-10 text-5xl font-strong sm:text-7xl xl:text-8xl">
            {[first, second].map((line, i) => (
              <span className="block overflow-hidden" key={line}>
                <span className="block py-2" style={reveal(i)}>{line}</span>
              </span>
            ))}
          </h1>
          <div className="relative overflow-hidden">
            <p className="text-xl" style={reveal(2)}>{city} / {type}</p>
          </div>
        </article>
        <section className="flex min-w-0 flex-col justify-center gap-6 py-8 lg:pl-8">
          <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">作品索引</p>
          <div role="group" aria-label="案例" className="flex flex-wrap gap-1">
            {['苏州', '泉州', '大理'].map((label, i) => (
              <button
                type="button"
                key={label}
                aria-pressed={project === i}
                onClick={() => replay(i)}
                className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                {label}
              </button>
            ))}
          </div>
          <h2 className="text-2xl">{type}</h2>
          <p className="leading-relaxed">{brief}</p>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              每行时长
              <span className="font-mono tabular-nums text-primary">{duration} ms</span>
            </span>
            <input
              type="range"
              min={600}
              max={3000}
              step={100}
              value={duration}
              onChange={event => setDuration(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
              disabled={reduced}
            />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" disabled={reduced} onClick={() => replay(project)}>
              <RotateCcw size={16} />重播片头
            </button>
            <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" disabled={ended} onClick={() => setPlaying(!playing)}>
              {playing ? <Pause size={16} /> : <Play size={16} />}{playing ? '暂停' : '继续'}
            </button>
          </div>
        </section>
      </div>
      <footer className="border-t border-border py-6">
        <label className="grid gap-3">
          <span className="flex flex-wrap items-center justify-between gap-4 font-mono text-sm">
            <span>时间轴 / 拖动逐帧预览</span>
            <span>{Math.round(now)} / {total} ms</span>
          </span>
          <input type="range" className="w-full accent-primary" min={0} max={total} value={now} disabled={reduced}
            onChange={event => { setPlaying(false); setElapsed(event.currentTarget.valueAsNumber) }} />
        </label>
      </footer>
    </main>
  )
}
