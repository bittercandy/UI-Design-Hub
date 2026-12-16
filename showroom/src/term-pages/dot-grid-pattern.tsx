import { useRef, useState } from 'react'
import { DraftingCompass, Grid2X2, Move, RotateCcw } from 'lucide-react'
import { usePointer } from '../craft/kit'

const pieces = [
  { name: '长桌', x: 38, y: 28, w: 32, h: 20 },
  { name: '书架', x: 10, y: 12, w: 14, h: 57 },
  { name: '软椅', x: 65, y: 66, w: 20, h: 20 }
]

export default function PlanBoard() {
  const [items, setItems] = useState(pieces)
  const [active, setActive] = useState(0)
  const [step, setStep] = useState(20)
  const [mode, setMode] = useState(0)
  const canvas = useRef<HTMLDivElement>(null)
  const point = usePointer(canvas)
  const item = items[active]
  const px = point ? point.x * 100 : item.x + item.w / 2
  const py = point ? point.y * 100 : item.y + item.h / 2
  function pattern(color: string) {
    const line = `${color} 1px, transparent 1px`
    return {
      backgroundSize: `${step}px ${step}px`,
      backgroundImage: mode
        ? `linear-gradient(90deg, ${line}), linear-gradient(${line})`
        : `radial-gradient(${color} 1.4px, transparent 1.7px)`
    }
  }
  function place(x: number, y: number) {
    const clamp = (p: number, size: number) => Math.min(100 - size, Math.max(0, Math.round(p)))
    setItems(items.map((v, i) => i === active
      ? { ...v, x: clamp(x, v.w), y: clamp(y, v.h) }
      : v))
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <DraftingCompass aria-hidden className="size-6 text-primary" />
          方寸 / PLAN BOARD
        </div>
        <span className="font-mono text-sm text-muted-foreground">工作室布置 · 1:50</span>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-4 py-7">
        <h1 className="text-3xl font-strong tracking-tight sm:text-5xl">北窗工作间</h1>
        <div role="group" aria-label="底图模式" className="flex flex-wrap gap-1">
          {['点阵', '方格'].map((label, i) => (
            <button
              type="button"
              key={label}
              aria-pressed={mode === i}
              onClick={() => setMode(i)}
              className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-3">
        <div className="relative min-h-96 overflow-hidden rounded-lg border border-border bg-card lg:col-span-2" ref={canvas}>
          <button
            className="absolute inset-0 cursor-crosshair opacity-35"
            style={pattern('var(--muted-foreground)')}
            aria-label="点按移动当前家具，也可使用坐标滑杆"
            onClick={event => {
              if (!event.detail) return
              const box = event.currentTarget.getBoundingClientRect()
              place((event.clientX - box.left) * 100 / box.width - item.w / 2,
                (event.clientY - box.top) * 100 / box.height - item.h / 2)
            }}
          />
          <div className="pointer-events-none absolute inset-0" style={{
            ...pattern('var(--primary)'),
            maskImage: `radial-gradient(circle at ${px}% ${py}%, var(--foreground), transparent 150px)`
          }} />
          {items.map(({ x, y, w, h, name }, i) => (
            <button
              key={name}
              aria-pressed={active === i}
              className="absolute rounded-md border border-foreground bg-card text-sm aria-pressed:z-10 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              style={{ left: x + '%', top: y + '%', width: w + '%', height: h + '%' }}
              onClick={() => setActive(i)}
            >
              {name}
            </button>
          ))}
        </div>
        <section className="flex min-w-0 flex-col justify-center gap-6 py-8 lg:pl-8">
          <h2 className="flex flex-wrap items-center gap-3 text-xl"><Grid2X2 />图纸设置</h2>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              底纹间距
              <span className="font-mono tabular-nums text-primary">{step} px</span>
            </span>
            <input
              type="range"
              min={10}
              max={40}
              step={2}
              value={step}
              onChange={event => setStep(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
            />
          </label>
          <p className="flex flex-wrap items-center gap-3"><Move size={18} />选取物件后点按空地放置</p>
          <div role="group" aria-label="家具" className="flex flex-wrap gap-1">
            {['长桌', '书架', '软椅'].map((label, i) => (
              <button
                type="button"
                key={label}
                aria-pressed={active === i}
                onClick={() => setActive(i)}
                className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                {label}
              </button>
            ))}
          </div>
          {(['x', 'y'] as const).map(axis => (
            <label className="grid gap-2 text-sm" key={axis}>
              {axis.toUpperCase()} / {item[axis]}%
              <input
                className="w-full accent-primary"
                type="range"
                min={0}
                max={100 - (axis === 'x' ? item.w : item.h)}
                value={item[axis]}
                onChange={event => {
                  const v = event.currentTarget.valueAsNumber
                  if (axis === 'x') place(v, item.y)
                  else place(item.x, v)
                }}
              />
            </label>
          ))}
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => setItems(pieces)}><RotateCcw size={16} />还原布局</button>
        </section>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border py-5 text-sm">
        <span>平面草图 / 03 件家具</span>
        <span className="font-mono">{item.name} · X {item.x} / Y {item.y}</span>
      </footer>
    </main>
  )
}
