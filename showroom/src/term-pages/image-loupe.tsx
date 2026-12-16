import { useId, useState } from 'react'
import { ScanSearch, Crosshair } from 'lucide-react'

const marks = [
  { x: 164, y: 192, name: '01 · 山脊' },
  { x: 400, y: 256, name: '02 · 河口' },
  { x: 594, y: 121, name: '03 · 灯塔' }
]

export default function ImageLoupe() {
  const [zoom, setZoom] = useState(3)
  const [p, setP] = useState({ x: 400, y: 256 })
  const [locked, setLocked] = useState(false)
  const map = useId()
  const clip = useId()

  return (
    <main className="mx-auto flex min-h-full w-full max-w-screen-2xl flex-col gap-6 bg-background px-4 pb-8 text-foreground sm:px-8 lg:gap-9 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading font-strong tracking-tight">
          <ScanSearch className="size-6 text-primary" aria-hidden />测绘室 / PLATE 07
        </div>
        <span className="font-mono text-sm text-muted-foreground">INTERACTION / 07</span>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl font-strong tracking-tight sm:text-4xl">对照海岸线</h1>
          <p className="mt-2 leading-relaxed text-muted-foreground">移动或用方向键巡检。点击或按空格锁定镜片，再按一次释放。</p>
        </div>
        <label className="grid w-full gap-2 text-sm sm:w-60">
          <span className="flex justify-between gap-4">放大倍率<span className="font-mono text-primary">{zoom}×</span></span>
          <input type="range" className="w-full cursor-pointer accent-primary" min={2} max={4} step={0.25}
            value={zoom} onChange={e => setZoom(e.currentTarget.valueAsNumber)} />
        </label>
      </div>
      <div className="grid flex-1 items-stretch gap-5 lg:grid-cols-3">
        <button className="grid min-w-0 place-items-center overflow-hidden rounded-lg bg-muted lg:col-span-2"
          aria-pressed={locked} aria-label="锁定镜片"
          onKeyDown={e => {
            const d = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key)
            if (d < 0) return
            e.preventDefault()
            setP({ x: Math.max(0, Math.min(720, p.x + [-12, 12, 0, 0][d])), y: Math.max(0, Math.min(440, p.y + [0, 0, -12, 12][d])) })
          }}
          onClick={e => {
            if (!locked && e.detail) {
              const r = e.currentTarget.querySelector('svg')!.getBoundingClientRect()
              if (e.clientY >= r.top && e.clientY <= r.bottom) setP({ x: (e.clientX - r.left) * 720 / r.width, y: (e.clientY - r.top) * 440 / r.height })
            }
            setLocked(!locked)
          }}>
          <svg className="block w-full cursor-crosshair touch-none" viewBox="0 0 720 440" aria-hidden
            onPointerMove={e => {
              if (locked) return
              const r = e.currentTarget.getBoundingClientRect()
              setP({ x: (e.clientX - r.left) * 720 / r.width, y: (e.clientY - r.top) * 440 / r.height })
            }}>
            <defs>
              <g id={map}>
                <rect width="720" height="440" fill="var(--card)" />
                {Array.from({ length: 40 }, (_, i) => <path key={i} fill="none" stroke="var(--primary)" strokeOpacity=".55"
                  d={`M-10 ${i * 13} Q160 ${i * 8 - 72} 295 ${i * 14} T740 ${i * 10 - 16}`} />)}
                <path d="M275 -10 Q220 148 394 238 T610 460 H760 V-10Z" fill="var(--primary)" fillOpacity=".16" />
                <path d="M0 286 L164 192 L400 256 L594 121 L720 190" fill="none" stroke="var(--foreground)" strokeWidth="2" strokeDasharray="5 5" />
                {marks.map(({ x, y, name }) => <g key={name} transform={`translate(${x} ${y})`}>
                  <circle r="6" fill="var(--primary)" stroke="var(--card)" strokeWidth="2" />
                  <rect x="-30" y="10" width="60" height="16" fill="var(--card)" />
                  <text y="22" textAnchor="middle" className="fill-foreground font-mono text-xs">{name}</text>
                </g>)}
              </g>
              <clipPath id={clip}><circle cx={p.x} cy={p.y} r="73" /></clipPath>
            </defs>
            <use href={`#${map}`} />
            <g clipPath={`url(#${clip})`}>
              <rect width="720" height="440" fill="var(--muted)" />
              <use href={`#${map}`} transform={`translate(${p.x * (1 - zoom)} ${p.y * (1 - zoom)}) scale(${zoom})`} />
            </g>
            <circle cx={p.x} cy={p.y} r="73" stroke="var(--foreground)" strokeWidth="4" fill="none" />
          </svg>
        </button>
        <aside className="flex min-w-0 flex-col gap-5 rounded-xl border border-border bg-card p-5 sm:p-7"><h2 className="text-xl font-strong">定位到样点</h2>
          {marks.map(m => <button key={m.name} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50 justify-between" onClick={() => { setP(m); setLocked(true) }}>
            {m.name}<Crosshair size={17} /></button>)}
          <p className="mt-auto font-mono tabular-nums">X {Math.round(p.x)} / Y {Math.round(p.y)}</p>
          <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" onClick={() => setLocked(!locked)}>{locked ? '解除锁定' : '锁定当前位置'}</button>
        </aside>
      </div>
    </main>
  )
}
