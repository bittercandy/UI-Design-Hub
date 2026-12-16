import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Check, Copy, Dices, Download, Layers, Move } from 'lucide-react'
import { cn } from '../lib/cn'

// 网格渐变 · Mesh Gradient —— 「Hue Studio」壁纸与品牌背景生成器：拖动色点，多个径向光斑互相融合
type Pt = { x: number; y: number; c: number }
const FILLS = ['fill-chart-1', 'fill-chart-2', 'fill-chart-3', 'fill-chart-4', 'fill-chart-5', 'fill-chart-6']
const DOTS = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5', 'bg-chart-6']
const VARS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)']
const BASES = { 纸白: 'bg-background', 深墨: 'bg-foreground', 柔灰: 'bg-muted' } as const
type BaseId = keyof typeof BASES
const START: Pt[] = [{ x: 16, y: 22, c: 0 }, { x: 78, y: 18, c: 2 }, { x: 70, y: 80, c: 3 }, { x: 24, y: 76, c: 4 }, { x: 50, y: 48, c: 1 }]
const PRESETS: { name: string; pts: Pt[] }[] = [
  { name: '晨雾', pts: START },
  { name: '珊瑚礁', pts: [{ x: 10, y: 10, c: 3 }, { x: 90, y: 30, c: 0 }, { x: 40, y: 90, c: 5 }, { x: 60, y: 50, c: 2 }, { x: 20, y: 55, c: 1 }] },
  { name: '极地', pts: [{ x: 50, y: 0, c: 2 }, { x: 0, y: 60, c: 1 }, { x: 100, y: 70, c: 4 }, { x: 50, y: 100, c: 0 }, { x: 70, y: 35, c: 5 }] }
]

export default function MeshGradientStudio() {
  const [pts, setPts] = useState<Pt[]>(START)
  const [count, setCount] = useState(4)
  const [soft, setSoft] = useState(110)
  const [radius, setRadius] = useState(62)
  const [base, setBase] = useState<BaseId>('纸白')
  const [handles, setHandles] = useState(true)
  const [copied, setCopied] = useState(false)
  const [active, setActive] = useState<number | null>(null)
  const area = useRef<HTMLDivElement>(null)
  const shown = pts.slice(0, count)

  const move = (i: number, e: ReactPointerEvent) => {
    const r = area.current?.getBoundingClientRect()
    if (!r || active !== i) return
    const x = Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100))
    const y = Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100))
    setPts(ps => ps.map((p, j) => (j === i ? { ...p, x, y } : p)))
  }
  const shuffle = () => setPts(ps => ps.map(p => ({ x: Math.round(Math.random() * 100), y: Math.round(Math.random() * 100), c: (p.c + 1 + Math.floor(Math.random() * 4)) % 6 })))
  const css = shown.map(p => `radial-gradient(circle at ${Math.round(p.x)}% ${Math.round(p.y)}%, ${VARS[p.c]} 0, transparent ${radius}%)`).join(',\n  ')
  const copy = () => { void navigator.clipboard?.writeText(`background:\n  ${css};`); setCopied(true); setTimeout(() => setCopied(false), 1400) }

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background text-foreground">
      <section ref={area} className={cn('relative isolate min-h-svh overflow-hidden transition-colors duration-500', BASES[base])}>
        <svg aria-hidden className="absolute inset-0 -z-10 size-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs><filter id="mesh-melt" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={soft / 10} /></filter></defs>
          <g filter="url(#mesh-melt)">
            {shown.map((p, i) => <ellipse key={i} cx={p.x} cy={p.y} rx={radius * 0.55} ry={radius * 0.55} className={cn(FILLS[p.c], 'transition-colors duration-500')} opacity="0.85" />)}
          </g>
        </svg>

        <header className="flex items-center justify-between px-6 py-5 lg:px-12">
          <span className="flex items-center gap-2 rounded-full bg-background/80 px-4 py-2 font-strong backdrop-blur-md"><Layers className="size-4" aria-hidden />Hue Studio</span>
          <button type="button" className="flex items-center gap-2 rounded-full bg-foreground px-4 py-2 text-sm font-strong text-background"><Download className="size-4" aria-hidden />导出 4K 壁纸</button>
        </header>

        <div className="px-6 pt-16 lg:px-12">
          <h1 className="sr-h max-w-3xl text-6xl leading-none text-foreground lg:text-8xl">让颜色<br />自己流动起来</h1>
          <p className="mt-6 max-w-md rounded-2xl bg-background/70 p-4 text-lg backdrop-blur-md">拖动画面上的色点，{count} 个径向光斑会实时融合成一张有机的网格渐变。</p>
        </div>

        {handles && shown.map((p, i) => (
          <button key={i} type="button" aria-label={`色点 ${i + 1}，拖动改变位置`}
            onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setActive(i) }} onPointerMove={e => move(i, e)} onPointerUp={() => setActive(null)}
            onKeyDown={e => {
              const d: Record<string, [number, number]> = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }
              const v = d[e.key]
              if (!v) return
              e.preventDefault()
              setPts(ps => ps.map((q, j) => (j === i ? { ...q, x: Math.min(100, Math.max(0, q.x + v[0])), y: Math.min(100, Math.max(0, q.y + v[1])) } : q)))
            }}
            className={cn('absolute z-10 flex size-9 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none items-center justify-center rounded-full border-4 border-background shadow-lg active:cursor-grabbing', DOTS[p.c], active === i && 'scale-125')}
            style={{ left: `${p.x}%`, top: `${p.y}%` }}>
            <Move className="size-3.5 text-background" aria-hidden />
          </button>
        ))}

        <aside className="absolute right-6 bottom-6 z-20 w-80 space-y-4 rounded-3xl border border-border bg-background/85 p-5 shadow-xl backdrop-blur-xl max-sm:left-6 max-sm:w-auto lg:right-12">
          <p className="flex items-center justify-between font-strong">调参 · 网格配方
            <span className="flex gap-1">{PRESETS.map(p => <button key={p.name} type="button" onClick={() => setPts(p.pts)} className="rounded-full px-2 py-0.5 text-xs text-muted-foreground hover:bg-muted">{p.name}</button>)}</span>
          </p>
          <label className="block text-sm">色点数量 <span className="sr-num text-muted-foreground">{count}</span>
            <input type="range" min={3} max={5} value={count} onChange={e => setCount(Number(e.target.value))} className="mt-1 w-full accent-primary" /></label>
          <label className="block text-sm">融合柔度 <span className="sr-num text-muted-foreground">σ {soft / 10}</span>
            <input type="range" min={20} max={200} step={10} value={soft} onChange={e => setSoft(Number(e.target.value))} className="mt-1 w-full accent-primary" /></label>
          <label className="block text-sm">光斑半径 <span className="sr-num text-muted-foreground">{radius}%</span>
            <input type="range" min={30} max={90} value={radius} onChange={e => setRadius(Number(e.target.value))} className="mt-1 w-full accent-primary" /></label>
          <div className="flex flex-wrap gap-2 text-sm">
            {(Object.keys(BASES) as BaseId[]).map(b => (
              <button key={b} type="button" aria-pressed={base === b} onClick={() => setBase(b)} className={cn('rounded-full px-3 py-1', base === b ? 'bg-foreground text-background' : 'bg-muted')}>{b}</button>
            ))}
            <button type="button" aria-pressed={handles} onClick={() => setHandles(!handles)} className={cn('rounded-full px-3 py-1', handles ? 'bg-foreground text-background' : 'bg-muted')}>控制点</button>
          </div>
          <pre className="max-h-28 overflow-auto rounded-xl bg-muted p-3 font-mono text-xs leading-relaxed text-muted-foreground">{`background:\n  ${css};`}</pre>
          <div className="flex gap-2">
            <button type="button" onClick={shuffle} className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-border py-2 text-sm hover:bg-muted"><Dices className="size-4" aria-hidden />随机</button>
            <button type="button" onClick={copy} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-2 text-sm text-primary-foreground">{copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}{copied ? '已复制' : '复制 CSS'}</button>
          </div>
        </aside>
      </section>
    </div>
  )
}
