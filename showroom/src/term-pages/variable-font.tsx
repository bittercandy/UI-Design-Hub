import { useRef, useState } from 'react'
import { Baseline, RotateCcw, Pause, Play } from 'lucide-react'
import { cn } from '../lib/cn'
import { useRaf, useReducedMotion } from '../craft/kit'

const samples = ['Form', 'Ag82', '晨光', 'AaBb']
const sizes = ['text-5xl', 'text-6xl sm:text-8xl', 'text-7xl sm:text-9xl']

export default function AxisSpecimen() {
  const [word, setWord] = useState(samples[0])
  const [weight, setWeight] = useState(560)
  const [size, setSize] = useState(2)
  const [playing, setPlaying] = useState(false)
  const [family, setFamily] = useState(0)
  const phase = useRef(0)
  const reduced = useReducedMotion()
  const familyClass = ['font-heading', 'font-sans', 'font-mono'][family]

  useRaf(dt => {
    phase.current = (phase.current + dt / 900) % (Math.PI * 2)
    setWeight(Math.round(500 + Math.sin(phase.current) * 400))
  }, playing && !reduced)

  function change(value: number) {
    setPlaying(false)
    setWeight(value)
  }
  const axis = {
    fontWeight: weight,
    fontVariationSettings: `"wght" ${weight}`,
    transition: playing || reduced ? 'none' : 'font-weight 140ms ease-out, font-variation-settings 140ms ease-out'
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Baseline aria-hidden className="size-6 text-primary" />
          字研所 / TYPE LAB
        </div>
        <span className="font-mono text-sm text-muted-foreground">SPECIMEN 06 · WEIGHT</span>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-4 py-7">
        <h1 className="text-3xl font-strong tracking-tight sm:text-5xl">字重试验台</h1>
        <div role="group" aria-label="字体角色" className="flex flex-wrap gap-1">
          {['标题', '正文', '等宽'].map((label, i) => (
            <button
              type="button"
              key={label}
              aria-pressed={family === i}
              onClick={() => setFamily(i)}
              className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid flex-1 items-center gap-8 py-5 lg:grid-cols-3">
        <section className="min-w-0 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border py-3">
            <span className="font-mono text-sm uppercase tracking-widest text-muted-foreground">Live specimen</span>
            <span className="font-mono">wght / {weight}</span>
          </div>
          <div className="flex min-h-80 items-center overflow-x-auto bg-muted p-5">
            <p className={cn('mx-auto w-max whitespace-pre', familyClass, sizes[size])} style={axis}>
              {word || 'Aa'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 mt-4">
            {samples.map(text => (
              <button className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground" key={text} onClick={() => setWord(text)} aria-pressed={text === word}>
                {text}
              </button>
            ))}
          </div>
        </section>
        <section className="flex min-w-0 flex-col justify-center gap-6 py-8 lg:pl-8">
          <label className="grid gap-2 text-sm">
            样本文字
            <input
              value={word}
              maxLength={18}
              className="min-w-0 rounded-md border border-input bg-card p-3 text-base"
              onChange={event => setWord(event.currentTarget.value)}
            />
          </label>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              字重轴
              <span className="font-mono tabular-nums text-primary">{weight}</span>
            </span>
            <input
              type="range"
              min={100}
              max={900}
              step={1}
              value={weight}
              onChange={event => change(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
            />
          </label>
          <div role="group" aria-label="预览字号" className="flex flex-wrap gap-1">
            {['小样', '标题', '海报'].map((label, i) => (
              <button
                type="button"
                key={label}
                aria-pressed={size === i}
                onClick={() => setSize(i)}
                className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" disabled={reduced} onClick={() => setPlaying(!playing)}>
              {playing && !reduced ? <Pause size={16} /> : <Play size={16} />}
              {playing && !reduced ? '暂停' : '扫过字重轴'}
            </button>
            <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => change(400)}>
              <RotateCcw size={16} />常规
            </button>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">预览使用当前主题字体。支持可变字重的字体会连续变化，静态字库按可用字重切换。</p>
        </section>
      </div>
      <footer className="grid grid-cols-3 gap-3 border-t border-border py-6 md:grid-cols-6">
        {[100, 300, 400, 500, 700, 900].map(value => (
          <button
            key={value}
            className="grid gap-2 rounded-lg border border-border p-3 hover:bg-accent aria-pressed:border-primary"
            onClick={() => change(value)}
            aria-pressed={weight === value}
          >
            <span className={cn('text-3xl', familyClass)} style={{ fontWeight: value }}>Aa</span>
            <span className="font-mono text-sm">{value}</span>
          </button>
        ))}
      </footer>
    </main>
  )
}
