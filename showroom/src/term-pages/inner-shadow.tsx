import { useState } from 'react'
import { SlidersHorizontal, Headphones, RotateCcw, Volume2 } from 'lucide-react'

const channels = ['人声', '钢琴', '低音', '环境']
const mixes = [
  { name: '对白', values: [92, 35, 28, 12] },
  { name: '现场', values: [76, 64, 48, 60] },
  { name: '纯伴奏', values: [0, 80, 66, 38] }
]

export default function DeskMixer() {
  const [preset, setPreset] = useState(1)
  const [levels, setLevels] = useState(mixes[1].values)
  const [solo, setSolo] = useState<number | null>(null)
  const [depth, setDepth] = useState(5)
  const [master, setMaster] = useState(82)
  const inset = {
    boxShadow: `inset 0 ${depth / 2}px ${depth}px var(--shade-ink),
      inset 0 -1px 1px var(--background)`
  }
  function loadMix(index: number) {
    setPreset(index)
    setLevels(mixes[index].values)
    setSolo(null)
  }
  const output = levels.map((v, i) => solo === null || solo === i ? Math.round(v * master / 100) : 0)

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <SlidersHorizontal aria-hidden className="size-6 text-primary" />
          MONO / 近场调音台
        </div>
        <span className="font-mono text-sm text-muted-foreground">STUDIO B · 48 kHz / 24 bit</span>
      </header>

      <section className="flex flex-wrap items-center justify-between gap-4 py-8">
        <div>
          <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">录制工程 07 / 04:32</p>
          <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">海边的排练室</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {mixes.map((mix, i) => (
            <button key={mix.name} onClick={() => loadMix(i)}
              className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground" aria-pressed={preset === i} style={preset === i ? inset : undefined}>
              {mix.name}
            </button>
          ))}
        </div>
      </section>
      <div className="grid flex-1 items-center gap-6 pb-8 lg:grid-cols-3">
        <section aria-label="独立声道" className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-muted p-4 sm:grid-cols-4 lg:col-span-2">
          {channels.map((channel, i) => (
            <div key={channel} className="grid justify-items-center gap-5 rounded-lg bg-card px-2 py-5">
              <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">CH 0{i + 1}</p>
              <h2 className="text-xl">{channel}</h2>
              <div className="flex h-52 gap-3">
                <div className="flex w-4 items-end overflow-hidden rounded-full bg-surface-sunken" style={inset}>
                  <div className="w-full bg-primary" style={{ height: `${output[i]}%` }} />
                </div>
                <input
                  aria-label={channel + '电平'}
                  type="range"
                  min={0}
                  max={100}
                  value={levels[i]}
                  className="h-full w-8 cursor-pointer accent-primary"
                  style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
                  onChange={event => {
                    const volume = event.currentTarget.valueAsNumber
                    setLevels(levels.map((v, j) => j === i ? volume : v))
                  }}
                />
              </div>
              <span className="font-mono tabular-nums">{levels[i]}%</span>
              <button
                className="flex flex-wrap items-center gap-3 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                style={solo === i ? inset : undefined}
                aria-label={'独听' + channel}
                aria-pressed={solo === i}
                onClick={() => setSolo(solo === i ? null : i)}
              >
                <Headphones size={16} />独听
              </button>
            </div>
          ))}
        </section>
        <section className="flex min-w-0 flex-col justify-center gap-6 py-8 lg:pl-8">
          <h2 className="flex flex-wrap items-center gap-3 text-2xl"><Volume2 />总线输出</h2>
          <div className="rounded-lg bg-surface-sunken p-5 font-mono" style={inset}>
            {channels.map((name, i) => (
              <div className="flex flex-wrap items-center justify-between gap-4 py-1" key={name}>
                <span>{name}</span>
                <span>{output[i]}%</span>
              </div>
            ))}
          </div>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              总音量
              <span className="font-mono tabular-nums text-primary">{master}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={master}
              onChange={event => setMaster(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
            />
          </label>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              槽深
              <span className="font-mono tabular-nums text-primary">{depth} px</span>
            </span>
            <input
              type="range"
              min={0}
              max={12}
              step={1}
              value={depth}
              onChange={event => setDepth(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
            />
          </label>
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => loadMix(preset)}>
            <RotateCcw size={16} />还原当前混音
          </button>
        </section>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border py-5 text-sm">
        <span>视觉调音模拟 · 无音频输出</span>
        <span>{solo === null ? '全轨混合' : '独听 / ' + channels[solo]}</span>
      </footer>
    </main>
  )
}
