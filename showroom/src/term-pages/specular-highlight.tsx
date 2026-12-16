import { useRef, useState } from 'react'
import { Orbit, RotateCcw, Sun } from 'lucide-react'
import { usePointer } from '../craft/kit'

const glazes = [
  ['天青', 'var(--chart-1)', '1260', '薄釉，口沿透出胎色。'],
  ['柿红', 'var(--chart-4)', '1230', '铁质结晶，强光下呈细密颗粒。'],
  ['乌金', 'light-dark(var(--foreground), var(--background))', '1280', '厚釉层，镜面反射清晰。']
] as const

export default function GlazeBench() {
  const [sample, setSample] = useState(0)
  const [azimuth, setAzimuth] = useState(-36)
  const [gloss, setGloss] = useState(85)
  const stage = useRef<HTMLDivElement>(null)
  const pointer = usePointer(stage)
  const [name, ink, temp, note] = glazes[sample]
  const x = pointer ? (pointer.x - 0.5) * 60 : azimuth * 0.65
  const y = pointer ? (pointer.y - 0.5) * 60 : -22
  const light = `${50 + x}% ${50 + y}%`
  // 反射始终取主题的亮面，背光边缘始终取暗面。
  const reflection = 'light-dark(var(--background), var(--foreground))'
  const rim = 'light-dark(var(--foreground), var(--background))'
  const sphere = {
    background: `radial-gradient(circle at ${light}, color-mix(in oklch, ${reflection} ${gloss}%, transparent), transparent ${34 - gloss / 4}%),
      radial-gradient(circle at ${light}, color-mix(in oklch, ${ink} 65%, ${reflection}), ${ink} 44%, ${rim} 110%)`,
    boxShadow: `${-x}px ${-y}px 28px var(--shade-ink)`
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Orbit aria-hidden className="size-6 text-primary" />
          泥火 / GLAZE ARCHIVE
        </div>
        <span className="font-mono text-sm text-muted-foreground">试烧记录 041 · 还原焰</span>
      </header>

      <div className="grid flex-1 gap-8 py-8 lg:grid-cols-3">
        <section className="relative flex min-h-112 flex-col justify-between gap-6 rounded-xl bg-muted p-6 lg:col-span-2" ref={stage}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="font-mono text-sm uppercase tracking-widest text-muted-foreground">GL–04{sample + 1} / 球面试片</span>
            <Sun className="text-primary" />
          </div>
          <div className="mx-auto aspect-square w-3/4 max-w-sm rounded-full" style={sphere} />
          <div className="flex flex-wrap items-center justify-between gap-4 mt-6">
            <span className="text-sm leading-relaxed text-muted-foreground">移动光源查看反射</span>
            <span className="font-mono text-sm">X {Math.round(x)} / Y {Math.round(y)}</span>
          </div>
        </section>
        <section className="flex min-w-0 flex-col justify-center gap-6 py-8 lg:pl-8">
          <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">窑口样本 / 0{sample + 1}</p>
          <h1 className="text-3xl font-strong tracking-tight sm:text-5xl">{name}釉</h1>
          <p>{note}</p>
          <div role="group" aria-label="釉色" className="flex flex-wrap gap-1">
            {['天青', '柿红', '乌金'].map((label, i) => (
              <button
                type="button"
                key={label}
                aria-pressed={sample === i}
                onClick={() => setSample(i)}
                className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                {label}
              </button>
            ))}
          </div>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              水平光位
              <span className="font-mono tabular-nums text-primary">{azimuth}°</span>
            </span>
            <input
              type="range"
              min={-45}
              max={45}
              step={1}
              value={azimuth}
              onChange={event => setAzimuth(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
            />
          </label>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              镜面反射
              <span className="font-mono tabular-nums text-primary">{gloss}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={gloss}
              onChange={event => setGloss(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
            />
          </label>
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => { setGloss(85); setAzimuth(-36) }}>
            <RotateCcw size={16} />恢复棚拍灯位
          </button>
        </section>
      </div>
      <footer className="border-t border-border py-6">
        <dl className="grid grid-cols-2 gap-6 md:grid-cols-4">
          {[
            ['峰值温度', temp + ' °C'],
            ['保温时间', '45 分钟'],
            ['坯体', '高白瓷'],
            ['试片直径', '64 mm']
          ].map(([key, value]) => (
            <div key={key}>
              <dt className="text-sm leading-relaxed text-muted-foreground">{key}</dt>
              <dd className="mt-1 text-xl">{value}</dd>
            </div>
          ))}
        </dl>
      </footer>
    </main>
  )
}
