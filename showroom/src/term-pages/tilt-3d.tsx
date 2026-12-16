import { useId, useRef, useState } from 'react'
import { Compass, RotateCcw, MountainSnow } from 'lucide-react'
import { usePointer, useReducedMotion } from '../craft/kit'

const stops = [[0.5, 0.5], [0.12, 0.24], [0.88, 0.32], [0.84, 0.84], [0.16, 0.76]]
const peaks = ['白岭', '雾山', '北谷']

export default function TiltPass() {
  const area = useRef<HTMLButtonElement>(null)
  const point = usePointer(area)
  const reduced = useReducedMotion()
  const [angle, setAngle] = useState(14)
  const [view, setView] = useState(0)
  const [peak, setPeak] = useState(0)
  const glare = useId()
  const [x, y] = view || !point ? stops[view] : [point.x, point.y]
  const pitch = reduced ? 0 : (1 - 2 * y) * angle
  const yaw = reduced ? 0 : (2 * x - 1) * angle

  return (
    <main className="mx-auto flex min-h-full w-full max-w-screen-2xl flex-col gap-6 bg-background px-4 pb-8 text-foreground sm:px-8 lg:gap-9 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading font-strong tracking-tight">
          <Compass className="size-6 text-primary" aria-hidden />RIDGE / 山脊档案
        </div>
        <span className="font-mono text-sm text-muted-foreground">INTERACTION / 02</span>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl font-strong tracking-tight sm:text-4xl">山地通行证</h1>
          <p className="mt-2 leading-relaxed text-muted-foreground">沿票面移动查看浮雕。点击或按空格可锁定下一视角，再次移入可自由转动。</p>
        </div>
        <label className="grid w-full gap-2 text-sm sm:w-60">
          <span className="flex justify-between gap-4">倾角上限<span className="font-mono text-primary">{angle}°</span></span>
          <input type="range" className="w-full cursor-pointer accent-primary" min={2} max={15} step={1}
            value={angle} onChange={e => setAngle(e.currentTarget.valueAsNumber)} />
        </label>
      </div>
      <div className="grid flex-1 items-stretch gap-5 lg:grid-cols-3">
        <button ref={area} className="grid min-h-96 place-items-center overflow-hidden rounded-xl bg-muted p-7 sm:p-12 lg:col-span-2"
          aria-label="切换票面视角" onPointerEnter={() => setView(0)} onClick={() => setView((view + 1) % stops.length)}>
          <span className="relative flex aspect-video w-full max-w-xl flex-col justify-between rounded-xl bg-primary p-5 text-left text-primary-foreground shadow-lg transition-transform ease-out motion-reduce:transition-none sm:p-8"
            style={{ transformStyle: 'preserve-3d', transform: `perspective(700px) rotateX(${pitch}deg) rotateY(${yaw}deg)`,
              transitionDuration: reduced ? '0s' : point ? '80ms' : '600ms' }}>
            <svg viewBox="0 0 480 270" preserveAspectRatio="none" className="absolute inset-0 size-full rounded-xl" aria-hidden>
              <defs><radialGradient id={glare} cx={x} cy={y} r="0.68">
                <stop stopColor="var(--primary-foreground)" stopOpacity=".42" /><stop offset="1" stopColor="var(--primary-foreground)" stopOpacity="0" />
              </radialGradient></defs>
              {Array.from({ length: 25 }, (_, i) => <path key={i} d={`M0 ${155 + i * 5} L110 ${82 + 6 * i} L194 ${146 + 4 * i} L${325 - peak * 28} ${34 + 6 * i} L480 ${160 + 5 * i}`}
                stroke="currentColor" fill="none" opacity=".42" />)}
              <rect width="480" height="270" fill={`url(#${glare})`} />
            </svg>
            <span className="flex items-center justify-between gap-3 font-mono"><MountainSnow />RIDGE / 0{peak + 1}</span>
            <span className="mt-12 flex flex-wrap items-end justify-between gap-2" style={{ transform: 'translateZ(28px)' }}>
              <strong className="text-3xl sm:text-5xl">{peaks[peak]}</strong><span className="font-mono">DAY PASS</span>
            </span>
          </span>
        </button>
        <aside className="flex min-w-0 flex-col gap-5 rounded-xl border border-border bg-card p-5 sm:p-7">
          <h2 className="text-xl font-strong">路线印记</h2>
          {peaks.map((name, i) => <button key={name} aria-pressed={i === peak} onClick={() => setPeak(i)}
            className="flex items-center justify-between rounded-md border border-border p-4 text-left aria-pressed:border-primary aria-pressed:bg-primary/10">
            {name}<span className="font-mono">{[3080, 2260, 1680][i]} m</span>
          </button>)}
          <div className="mt-auto font-mono tabular-nums">X {pitch.toFixed(1)}° / Y {yaw.toFixed(1)}°</div>
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => setView(0)}><RotateCcw size={16} />复位视角</button>
        </aside>
      </div>
    </main>
  )
}
