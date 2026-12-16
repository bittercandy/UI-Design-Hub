import { useState } from 'react'
import { RadioTower, Power, ScanLine } from 'lucide-react'

const signals = [
  { id: 'DF–01', name: '天鹅座 A', freq: '1 420.4', gain: 38, note: '东侧天区，双瓣射电源。' },
  { id: 'DF–02', name: '仙后座 A', freq: '1 665.9', gain: 56, note: '北侧天区，超新星遗迹。' },
  { id: 'DF–03', name: '金牛座 A', freq: '1 612.2', gain: 24, note: '西侧天区，脉冲星风星云。' }
]

export default function SignalObservatory() {
  const [source, setSource] = useState(0)
  const [gain, setGain] = useState(signals[0].gain)
  const [live, setLive] = useState(true)
  const [near, setNear] = useState(false)
  const signal = signals[source]
  const level = live ? Math.min(100, gain + (near ? 20 : 0)) : 0
  const halo = {
    boxShadow: level ? [
      '0 0 0 1px var(--primary)',
      `0 0 24px 6px color-mix(in oklch, var(--primary) ${level}%, transparent)`,
      `0 0 90px 24px color-mix(in oklch, var(--brand) ${level / 2}%, transparent)`
    ].join(', ') : 'none'
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <RadioTower aria-hidden className="size-6 text-primary" />
          远听 / DEEP FIELD
        </div>
        <span className="font-mono text-sm text-muted-foreground">青海站 · L 波段接收阵列</span>
      </header>

      <div className="grid flex-1 items-center gap-8 py-8 lg:grid-cols-3">
        <section>
          <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">深空监听 / 03</p>
          <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">信号捕获</h1>
          <div className="mt-8 grid gap-2">
            {signals.map((s, i) => (
              <button
                key={s.id}
                aria-pressed={source === i}
                onClick={() => {
                  setSource(i)
                  setGain(s.gain)
                }}
                className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border p-4 hover:bg-accent aria-pressed:border-primary aria-pressed:bg-primary/10"
              >
                <span>{s.name}</span>
                <span className="font-mono text-sm">{s.id}</span>
              </button>
            ))}
          </div>
        </section>
        <figure className="relative grid min-h-80 place-items-center py-12">
          <div className="relative grid aspect-square w-full max-w-sm place-items-center rounded-full border border-border">
            {[0.28, 0.52, 0.76].map(scale => (
              <div key={scale} aria-hidden className="absolute inset-0 rounded-full border border-border" style={{ scale }} />
            ))}
            <button
              className="relative grid size-24 place-items-center rounded-full bg-muted motion-safe:transition-shadow aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              aria-pressed={live}
              aria-label="接收电源"
              onPointerEnter={() => setNear(true)}
              onPointerLeave={() => setNear(false)}
              onClick={() => setLive(!live)}
              style={halo}
            >
              <Power size={32} />
            </button>
          </div>
          <figcaption className="absolute bottom-0 text-sm leading-relaxed text-muted-foreground">悬停增强 · 点按电源{live ? '断开' : '接通'}</figcaption>
        </figure>
        <section className="flex min-w-0 flex-col justify-center gap-6 py-8 lg:pl-8">
          <div className="flex flex-wrap items-center gap-3">
            <ScanLine className="text-primary" />
            <h2 className="text-xl">{signal.name} / {live ? '已锁定' : '待机'}</h2>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">{signal.note}</p>
          <div className="font-numeric text-4xl tabular-nums">
            {signal.freq} <span className="text-base">MHz</span>
          </div>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              接收增益
              <span className="font-mono tabular-nums text-primary">{gain}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={gain}
              onChange={event => setGain(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
              disabled={!live}
            />
          </label>
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => setGain(signal.gain)}>恢复标定值</button>
        </section>
      </div>
      <footer className="border-t border-border py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="font-mono text-sm uppercase tracking-widest text-muted-foreground">频谱快照</span>
          <span className="font-mono">BW / 24 MHz</span>
        </div>
        <div aria-hidden className="mt-4 flex h-24 items-end gap-1">
          {Array.from({ length: 96 }, (_, i) => {
            const peak = Math.exp(-Math.pow((i - 28 - source * 19) / 6, 2))
            const noise = Math.abs(Math.sin(i * 14)) * 0.2
            return <i key={i} className="flex-1 bg-primary" style={{ height: `${2 + level * (peak * 0.78 + noise)}%` }} />
          })}
        </div>
      </footer>
    </main>
  )
}
