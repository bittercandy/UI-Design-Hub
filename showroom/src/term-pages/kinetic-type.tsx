import { useRef, useState } from 'react'
import { Activity, Pause, Play, Ticket } from 'lucide-react'
import { usePointer, useRaf, useReducedMotion } from '../craft/kit'

const shows = [
  ['PULSE', '脉搏', '04.12', '齐步与错拍之间，两个人共享一条呼吸线。'],
  ['SHIFT', '转向', '04.13', '重心沿地面传递，身体在失衡之前改变方向。'],
  ['FLOAT', '悬停', '04.14', '从一次缓慢的下落开始，在靠近地面时停住。']
]

export default function DanceProgram() {
  const [show, setShow] = useState(0)
  const [lift, setLift] = useState(24)
  const [tempo, setTempo] = useState(96)
  const [running, setRunning] = useState(true)
  const [saved, setSaved] = useState<number[]>([])
  const reduced = useReducedMotion()
  const stage = useRef<HTMLDivElement>(null)
  const pointer = usePointer(stage)
  const [phase, setPhase] = useState(0)
  const [word, title, date, intro] = shows[show]

  useRaf(dt => {
    setPhase(v => (v + dt * tempo * Math.PI / 30000) % (Math.PI * 2))
  }, running && !reduced && !pointer)

  function motion(i: number) {
    const distance = (pointer?.x ?? 0.5) * word.length - i - 0.5
    const wave = pointer ? Math.exp(-(distance ** 2) / 2.4) : Math.sin(phase - i * 1.2)
    const amplitude = reduced ? 0 : lift * wave
    return {
      transform: `translateY(${-amplitude}px) scale(${1 + amplitude / 120}) rotate(${amplitude / 4}deg)`
    }
  }
  const picked = saved.includes(show)

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Activity aria-hidden className="size-6 text-primary" />
          动线 / BODY IN MOTION
        </div>
        <span className="font-mono text-sm text-muted-foreground">当代舞双人季 · 黑匣子剧场</span>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-4 py-6">
        <h1 className="text-2xl">{title} / {date} 19:30</h1>
        <div role="group" aria-label="演出场次" className="flex flex-wrap gap-1">
          {['脉搏', '转向', '悬停'].map((label, i) => (
            <button
              type="button"
              key={label}
              aria-pressed={show === i}
              onClick={() => setShow(i)}
              className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <section className="grid flex-1 place-items-center bg-primary py-12 text-primary-foreground">
        <div className="w-full max-w-5xl px-5">
          <div className="flex flex-wrap items-center justify-between gap-4 font-mono text-sm">
            <span>CHOREOGRAPHY / 0{show + 1}</span>
            <span>{tempo} BPM</span>
          </div>
          <div
            ref={stage}
            className="my-6 flex min-h-64 items-center justify-around border-y border-primary-foreground/40 font-heading text-5xl font-bold sm:text-8xl lg:text-9xl"
          >
            <span className="sr-only">{word}</span>
            {[...word].map((letter, i) => (
              <span key={i} aria-hidden className="inline-block motion-safe:transition-transform motion-safe:duration-100" style={motion(i)}>
                {letter}
              </span>
            ))}
          </div>
          <p className="text-lg">{intro}</p>
        </div>
      </section>
      <section className="grid items-center gap-5 py-7 md:grid-cols-3" aria-label="舞台节奏">
        <label className="grid min-w-0 gap-2 text-sm">
          <span className="flex items-center justify-between gap-4">
            弹跳幅度
            <span className="font-mono tabular-nums text-primary">{lift} px</span>
          </span>
          <input
            type="range"
            min={0}
            max={36}
            step={1}
            value={lift}
            onChange={event => setLift(event.currentTarget.valueAsNumber)}
            className="w-full cursor-pointer accent-primary"
            disabled={reduced}
          />
        </label>
        <label className="grid min-w-0 gap-2 text-sm">
          <span className="flex items-center justify-between gap-4">
            节拍
            <span className="font-mono tabular-nums text-primary">{tempo} BPM</span>
          </span>
          <input
            type="range"
            min={60}
            max={160}
            step={2}
            value={tempo}
            onChange={event => setTempo(event.currentTarget.valueAsNumber)}
            className="w-full cursor-pointer accent-primary"
            disabled={reduced}
          />
        </label>
        <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => setRunning(!running)} disabled={reduced}>
          {running && !reduced ? <Pause size={16} /> : <Play size={16} />}
          {reduced ? '静态演出海报' : running ? '暂停节拍' : '恢复节拍'}
        </button>
      </section>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border py-5 text-sm">
        <span>全长 55 分钟 · 不设中场休息</span>
        <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" aria-pressed={picked}
          onClick={() => setSaved(picked ? saved.filter(i => i !== show) : [...saved, show])}>
          <Ticket size={18} />{picked ? '移出观演单' : '加入观演单'} / {saved.length}
        </button>
      </footer>
    </main>
  )
}
