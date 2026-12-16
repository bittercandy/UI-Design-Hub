import { useState } from 'react'
import { Layers, RotateCcw, FlipHorizontal2 } from 'lucide-react'

const papers = [
  { title: '山间', series: 'RIDGE', code: 'RP–12', tone: 'text-chart-1', stock: '松厚纸 · 320 g' },
  { title: '涟漪', series: 'RIPPLE', code: 'RP–18', tone: 'text-chart-4', stock: '珠光纸 · 290 g' },
  { title: '暮色', series: 'DUSK', code: 'RP–23', tone: 'text-chart-5', stock: '细纹纸 · 240 g' }
]

export default function PaperProof() {
  const [print, setPrint] = useState(0)
  const [height, setHeight] = useState(12)
  const [count, setCount] = useState(5)
  const [back, setBack] = useState(false)
  const paper = papers[print]
  const layers = Array.from({ length: count }, (_, i) => {
    const y = height * 2 ** (i - 3)
    const ink = i < 2 ? 'var(--shade-ink)' : 'var(--shade-soft)'
    return { y, blur: y * 2, ink }
  })
  const elevation = {
    boxShadow: layers.map(l => `0 ${l.y}px ${l.blur}px ${l.ink}`).join(', '),
    transform: `translateY(-${height}px)`
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Layers aria-hidden className="size-6 text-primary" />
          拾印 / EDITION PRESS
        </div>
        <span className="font-mono text-sm text-muted-foreground">印前校样 · 第 04 批</span>
      </header>

      <div className="grid flex-1 gap-6 py-8 lg:grid-cols-3">
        <section className="grid min-h-112 place-items-center bg-muted px-8 py-16 lg:col-span-2">
          <article className="flex aspect-3/4 w-full max-w-xs flex-col justify-between bg-card p-6 text-card-foreground" style={elevation}>
            <div className="flex flex-wrap items-center justify-between gap-4 font-mono text-sm">
              <span>EDITION</span>
              <span>{paper.code}</span>
            </div>
            {back ? (
              <div className="grid gap-6">
                <h2 className="text-3xl">致远方的你</h2>
                {Array.from({ length: 4 }, (_, i) => <hr key={i} className="border-border" />)}
                <p className="text-sm leading-relaxed text-muted-foreground">{paper.stock} / 限量 120 份</p>
              </div>
            ) : (
              <svg viewBox="0 0 240 240" className={paper.tone} aria-hidden>
                {Array.from({ length: 24 }, (_, i) => (
                  <ellipse
                    key={i}
                    cx="120"
                    cy="120"
                    rx={104 - i * 3}
                    ry={42 + print * 12}
                    fill="none"
                    stroke="currentColor"
                    transform={`rotate(${i * (4 + print)} 120 120)`}
                  />
                ))}
              </svg>
            )}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <span className="text-3xl font-strong">{paper.title}</span>
              <span className="font-mono">{paper.series}</span>
            </div>
          </article>
        </section>
        <section className="flex min-w-0 flex-col justify-center gap-6 py-8 lg:pl-8">
          <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">POSTCARD / 03</p>
          <h1 className="text-3xl font-strong tracking-tight sm:text-5xl">纸样浮台</h1>
          <div role="group" aria-label="版号" className="flex flex-wrap gap-1">
            {['山间', '涟漪', '暮色'].map((label, i) => (
              <button
                type="button"
                key={label}
                aria-pressed={print === i}
                onClick={() => setPrint(i)}
                className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                {label}
              </button>
            ))}
          </div>
          <p>{paper.stock} / 105 × 140 mm</p>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              悬浮高度
              <span className="font-mono tabular-nums text-primary">{height} px</span>
            </span>
            <input
              type="range"
              min={0}
              max={24}
              step={1}
              value={height}
              onChange={event => setHeight(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
            />
          </label>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              投影层数
              <span className="font-mono tabular-nums text-primary">{count} 层</span>
            </span>
            <input
              type="range"
              min={1}
              max={6}
              step={1}
              value={count}
              onChange={event => setCount(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
            />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" onClick={() => setBack(!back)}>
              <FlipHorizontal2 size={18} />查看{back ? '正' : '背'}面
            </button>
            <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => { setHeight(12); setCount(5) }}>
              <RotateCcw size={16} />重置光影
            </button>
          </div>
        </section>
      </div>
      <footer className="border-t border-border py-6">
        <h2 className="font-mono text-sm uppercase tracking-widest text-muted-foreground">分层参数 / 偏移 × 模糊半径</h2>
        <ol className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-6">
          {layers.map(({ y, blur }, i) => (
            <li className="border-l-2 border-primary pl-3 font-mono text-sm" key={i}>
              L{i + 1} / {y} × {blur} px
            </li>
          ))}
        </ol>
      </footer>
    </main>
  )
}
