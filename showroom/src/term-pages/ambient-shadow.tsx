import { useState } from 'react'
import { LampDesk, Sun, Eclipse } from 'lucide-react'
import { cn } from '../lib/cn'

const objects = [
  ['晨雾', '陶瓷香插', '直径 76 mm', 'bg-chart-3'],
  ['松露', '磨砂镇纸', '直径 92 mm', 'bg-chart-5'],
  ['潮石', '铸铝杯垫', '直径 110 mm', 'bg-chart-2']
]

export default function ObjectStudio() {
  const [item, setItem] = useState(1)
  const [ambient, setAmbient] = useState(true)
  const [keyLight, setKeyLight] = useState(true)
  const [angle, setAngle] = useState(40)
  const [soft, setSoft] = useState(38)
  const [title, kind, size, tone] = objects[item]
  const rad = angle * Math.PI / 180
  const x = Math.sin(rad) * 24
  const y = Math.cos(rad) * 24
  const shadows = []
  if (ambient) {
    shadows.push(`0 8px ${soft}px var(--shade-ink)`, `0 0 ${soft * 1.6}px var(--shade-soft)`)
  }
  if (keyLight) shadows.push(`${x}px ${y}px 5px var(--shade-ink)`)
  const lighting = { boxShadow: shadows.join(', ') || 'none' }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <LampDesk aria-hidden className="size-6 text-primary" />
          栖物 / OBJECT STUDIES
        </div>
        <span className="font-mono text-sm text-muted-foreground">产品摄影 · 桌面布光 01</span>
      </header>

      <section className="flex flex-wrap items-center justify-between gap-4 py-7">
        <h1 className="text-3xl font-strong tracking-tight sm:text-5xl">静物工作室</h1>
        <div role="group" aria-label="选择样品" className="flex flex-wrap gap-1">
          {['晨雾', '松露', '潮石'].map((label, i) => (
            <button
              type="button"
              key={label}
              aria-pressed={item === i}
              onClick={() => setItem(i)}
              className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {label}
            </button>
          ))}
        </div>
      </section>
      <div className="grid flex-1 gap-6 pb-8 lg:grid-cols-3">
        <figure className="relative grid min-h-96 place-items-center bg-surface-sunken p-8 lg:col-span-2">
          <div className="absolute left-5 top-5 font-mono text-sm uppercase tracking-widest text-muted-foreground">TOP / 0{item + 1}</div>
          <div className="relative grid aspect-square w-full max-w-sm place-items-center rounded-full border border-dashed border-border">
            {keyLight && (
              <Sun
                aria-hidden
                className="absolute text-primary"
                style={{ left: `${47 - x * 2}%`, top: `${47 - y * 2}%` }}
              />
            )}
            <div className={cn('grid aspect-square place-items-center rounded-full border border-border', tone)}
              style={{ ...lighting, width: `${48 + item * 9}%` }}>
              <div className="grid size-4/5 place-items-center rounded-full border border-foreground/25">
                {item === 0 ? (
                  <i className="size-3 rounded-full bg-foreground" />
                ) : (
                  <span className="text-4xl font-strong text-background/80">{title}</span>
                )}
              </div>
            </div>
          </div>
          <figcaption className="mt-6 text-sm">{kind} / {size}</figcaption>
        </figure>
        <section className="flex min-w-0 flex-col justify-center gap-6 py-8 lg:pl-8">
          <h2 className="text-2xl">灯组</h2>
          <button className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground" aria-pressed={ambient} onClick={() => setAmbient(!ambient)}>
            <Eclipse size={18} />环境光 <span>{ambient ? '开启' : '关闭'}</span>
          </button>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              环境光扩散
              <span className="font-mono tabular-nums text-primary">{soft} px</span>
            </span>
            <input
              type="range"
              min={10}
              max={80}
              step={2}
              value={soft}
              onChange={event => setSoft(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
              disabled={!ambient}
            />
          </label>
          <button className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground" aria-pressed={keyLight} onClick={() => setKeyLight(!keyLight)}>
            <Sun size={18} />主光 <span>{keyLight ? '开启' : '关闭'}</span>
          </button>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              主光方位
              <span className="font-mono tabular-nums text-primary">{angle}°</span>
            </span>
            <input
              type="range"
              min={-90}
              max={90}
              step={5}
              value={angle}
              onChange={event => setAngle(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
              disabled={!keyLight}
            />
          </label>
          <p className="text-sm leading-relaxed text-muted-foreground">关闭主光查看样品周围的柔和暗部。保持角度不变，切换环境光对比边缘的接触感。</p>
        </section>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border py-5 text-sm">
        <span>{title} · {kind}</span>
        <span className="font-mono">{shadows.length} 层投影 / 俯拍 90°</span>
      </footer>
    </main>
  )
}
