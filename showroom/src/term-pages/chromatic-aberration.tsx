import { useRef, useState } from 'react'
import { Focus, Film, MapPin } from 'lucide-react'
import { usePointer, useReducedMotion } from '../craft/kit'

const films = [
  ['ECHO', '回声', '周五 19:30', '17 min', '空置剧场里，最后一排的座椅仍在震动。'],
  ['HALO', '光晕', '周六 17:00', '32 min', '穿过雨夜的玻璃，出租车灯连成一条河。'],
  ['TWIN', '双生', '周日 14:30', '24 min', '两台摄影机从不同方向记录同一次日出。']
]

export default function LensFestival() {
  const [film, setFilm] = useState(0)
  const [shift, setShift] = useState(5)
  const [clean, setClean] = useState(false)
  const reduced = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const point = usePointer(ref)
  const [word, title, time, length, logline] = films[film]
  const distance = point ? Math.min(1, Math.hypot(point.x - 0.5, point.y - 0.5) * 2) : 0.8
  const dx = clean || reduced ? 0 : distance * shift
  const dy = dx / 2
  const ghost = {
    textShadow: `${dx}px ${dy}px var(--destructive), ${-dx}px ${-dy}px var(--info)`
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Focus aria-hidden className="size-6 text-primary" />
          离轴 / OFF AXIS
        </div>
        <span className="font-mono text-sm text-muted-foreground">实验影像周 · 35 mm 专场</span>
      </header>

      <section className="grid flex-1 items-center gap-8 py-8 lg:grid-cols-3">
        <div className="relative flex min-h-112 flex-col justify-between overflow-hidden bg-foreground p-5 text-background lg:col-span-2" ref={ref}>
          <div className="flex flex-wrap items-center justify-between gap-4 font-mono text-sm">
            <span>OFF AXIS / VOL. 08</span>
            <span>REEL 0{film + 1}</span>
          </div>
          <div className="relative grid place-items-center py-16">
            <div aria-hidden className="absolute aspect-square w-2/3 max-w-72 rounded-full border border-background/40">
              {Array.from({ length: 8 }, (_, i) => (
                <i
                  key={i}
                  className="absolute inset-0 rounded-full border border-background/30"
                  style={{ transform: `scale(${0.12 * i + 0.1}) translateX(${dx * i}px)` }}
                />
              ))}
            </div>
            <h1 className="relative font-mono text-6xl font-bold tracking-tight sm:text-8xl xl:text-9xl" style={ghost}>{word}</h1>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="text-xl">{title}</span>
            <span>{length}</span>
          </div>
        </div>
        <div className="flex min-w-0 flex-col justify-center gap-6 py-8 lg:pl-8">
          <p className="flex flex-wrap items-center gap-3"><Film size={18} />本周放映</p>
          <h2 className="text-3xl font-strong tracking-tight sm:text-5xl">{title}</h2>
          <p className="leading-relaxed">{logline}</p>
          <p className="flex flex-wrap items-center gap-3 text-sm"><MapPin size={16} />旧仓库 2 厅 / {time}</p>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              通道偏移
              <span className="font-mono tabular-nums text-primary">{shift} px</span>
            </span>
            <input
              type="range"
              min={0}
              max={10}
              step={1}
              value={shift}
              onChange={event => setShift(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
              disabled={clean }
            />
          </label>
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" disabled={reduced} aria-pressed={clean} onClick={() => setClean(!clean)}>
            {reduced ? '已按系统偏好关闭色差' : clean ? '开启镜头色差' : '对比无色差画面'}
          </button>
          <p className="text-sm leading-relaxed text-muted-foreground">将指针从海报中心移向边缘，观察字形分色。</p>
        </div>
      </section>
      <footer className="grid gap-3 border-t border-border py-6 sm:grid-cols-3">
        {films.map(([id, name, when], i) => (
          <button
            key={id}
            onClick={() => setFilm(i)}
            aria-pressed={film === i}
            className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground flex flex-wrap items-center justify-between gap-4"
          >
            <span>{id} / {name}</span>
            <span>{when}</span>
          </button>
        ))}
      </footer>
    </main>
  )
}
