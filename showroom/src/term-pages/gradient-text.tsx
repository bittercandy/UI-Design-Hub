import { useState } from 'react'
import { Palette, Pause, Play, ArrowRight } from 'lucide-react'
import { cn } from '../lib/cn'
import { useReducedMotion } from '../craft/kit'

const editions = [
  { word: 'DAWN', name: '晨雾', colors: ['var(--chart-1)', 'var(--chart-5)', 'var(--primary)'], note: '第一束光越过山脊，雾层慢慢打开。' },
  { word: 'TIDE', name: '潮水', colors: ['var(--chart-2)', 'var(--chart-3)', 'var(--chart-6)'], note: '落潮后，礁石间浮出一道窄窄的水线。' },
  { word: 'DUSK', name: '黄昏', colors: ['var(--chart-4)', 'var(--brand)', 'var(--chart-7)'], note: '路灯亮起之前，天空还剩最后一抹暖色。' }
]

export default function ColourEditions() {
  const [index, setIndex] = useState(0)
  const [angle, setAngle] = useState(120)
  const [seconds, setSeconds] = useState(5)
  const [paused, setPaused] = useState(false)
  const reduced = useReducedMotion()
  const { word, name, colors, note } = editions[index]
  const ink = {
    backgroundImage: `linear-gradient(${angle}deg, ${[...colors, colors[0]].join(', ')})`,
    backgroundSize: '300% 300%',
    backgroundClip: 'text',
    WebkitBackgroundClip: 'text',
    animationDuration: seconds + 's',
    animationPlayState: paused || reduced ? 'paused' : 'running'
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Palette aria-hidden className="size-6 text-primary" />
          光谱档案 / COLOUR EDITIONS
        </div>
        <span className="font-mono text-sm text-muted-foreground">数字印刷研究室 · VOL 03</span>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-4 py-7">
        <h1 className="text-2xl font-strong">一天的色谱</h1>
        <div role="group" aria-label="色谱" className="flex flex-wrap gap-1">
          {['晨雾', '潮水', '黄昏'].map((label, i) => (
            <button
              type="button"
              key={label}
              aria-pressed={index === i}
              onClick={() => setIndex(i)}
              className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <section className="flex flex-1 flex-col justify-between gap-8 border-y border-border bg-card p-5 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">EDITION 0{index + 1} / 03</p>
          <div className="flex" aria-label="取样色带">
            {colors.map((color, i) => (
              <svg key={i} viewBox="0 0 48 24" width="48" height="24" aria-hidden>
                <rect width="48" height="24" fill={color} />
              </svg>
            ))}
          </div>
        </div>
        <div className="grid min-h-56 place-items-center">
          <h2
            className={cn(
              'font-heading text-6xl font-bold tracking-tight text-transparent sm:text-8xl lg:text-9xl',
              !reduced && 'c6-flow'
            )}
            style={ink}
          >
            {word}
          </h2>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-2xl">{name}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{note}</p>
          </div>
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => setIndex((index + 1) % editions.length)}>
            下一张 <ArrowRight size={16} />
          </button>
        </div>
      </section>
      <section className="grid items-center gap-6 py-8 md:grid-cols-3" aria-label="色带控制">
        <label className="grid min-w-0 gap-2 text-sm">
          <span className="flex items-center justify-between gap-4">
            色带方向
            <span className="font-mono tabular-nums text-primary">{angle}°</span>
          </span>
          <input
            type="range"
            min={0}
            max={360}
            step={1}
            value={angle}
            onChange={event => setAngle(event.currentTarget.valueAsNumber)}
            className="w-full cursor-pointer accent-primary"
          />
        </label>
        <label className="grid min-w-0 gap-2 text-sm">
          <span className="flex items-center justify-between gap-4">
            单程时长
            <span className="font-mono tabular-nums text-primary">{seconds} 秒</span>
          </span>
          <input
            type="range"
            min={2}
            max={16}
            step={1}
            value={seconds}
            onChange={event => setSeconds(event.currentTarget.valueAsNumber)}
            className="w-full cursor-pointer accent-primary"
            disabled={reduced}
          />
        </label>
        <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" onClick={() => setPaused(!paused)} disabled={reduced}>
          {paused || reduced ? <Play size={18} /> : <Pause size={18} />}
          {reduced ? '静态色谱' : paused ? '继续流动' : '暂停流动'}
        </button>
      </section>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border py-5 text-sm">
        <span>色样索引 / 随展厅主题切换</span>
        <div className="flex flex-wrap items-center gap-3 font-mono text-sm">
          {colors.map((color, i) => (
            <span key={color}>{i + 1} · {color.slice(6, -1)}</span>
          ))}
        </div>
      </footer>
    </main>
  )
}
