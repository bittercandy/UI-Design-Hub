import { useState } from 'react'
import { Map, MapPin, Clock3, Route } from 'lucide-react'

const routes = [
  { name: '星海湾', time: 45, km: '3.2', x: 140, y: 240, tip: '沿木栈道向东，桥下有观景平台。' },
  { name: '燕窝岭', time: 80, km: '4.6', x: 395, y: 135, tip: '从北门登上石阶，沿山脊走到海边。' },
  { name: '老虎滩', time: 55, km: '3.8', x: 668, y: 215, tip: '穿过老码头，在渔人村看船只归港。' }
]

export default function FrostAtlas() {
  const [stop, setStop] = useState(1)
  const [blur, setBlur] = useState(16)
  const [opacity, setOpacity] = useState(68)
  const route = routes[stop]
  const frost = {
    backdropFilter: `blur(${blur}px) saturate(1.4)`,
    WebkitBackdropFilter: `blur(${blur}px) saturate(1.4)`,
    backgroundColor: `color-mix(in oklch, var(--card) ${opacity}%, transparent)`
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Map aria-hidden className="size-6 text-primary" />
          步行志 / CITY WALKS
        </div>
        <span className="font-mono text-sm text-muted-foreground">大连 · 滨海路步行指南</span>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-4 py-7">
        <h1 className="text-3xl font-strong tracking-tight sm:text-5xl">沿海去散步</h1>
        <div role="group" aria-label="路线" className="flex flex-wrap gap-1">
          {['星海湾', '燕窝岭', '老虎滩'].map((label, i) => (
            <button
              type="button"
              key={label}
              aria-pressed={stop === i}
              onClick={() => setStop(i)}
              className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <section className="relative grid min-h-112 flex-1 items-end overflow-hidden rounded-xl bg-chart-2/30 p-4 sm:p-10">
        <svg className="absolute inset-0 size-full" viewBox="0 0 800 440" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <path d="M0 0H800V280Q670 170 550 280T260 290T0 410Z" fill="var(--card)" />
          {Array.from({ length: 26 }, (_, i) => (
            <path
              key={i}
              d="M-40 270 Q120 130 200 200 T400 145 T600 180 T850 110"
              transform={`translate(0 ${i * 12 - 232})`}
              stroke="var(--chart-3)"
              fill="none"
              opacity=".34"
            />
          ))}
          <path d="M0 313 L140 240 Q210 308 395 135 Q490 100 560 244 L668 215 L800 170"
            fill="none" stroke="var(--primary)" strokeWidth="5" strokeDasharray="10 5" />
          {routes.map((r, i) => (
            <g transform={`translate(${r.x} ${r.y})`} key={r.name}>
              {stop === i && <circle r="38" fill="var(--primary)" opacity=".24" />}
              <circle r="10" fill="var(--primary)" stroke="var(--card)" strokeWidth="4" />
              <text x="16" y="-14" fill="var(--foreground)">{r.name}</text>
            </g>
          ))}
        </svg>
        <article className="relative grid w-full max-w-sm gap-5 rounded-xl border border-border p-6 text-card-foreground shadow-md" style={frost}>
          <span className="flex flex-wrap items-center gap-3 text-sm"><MapPin size={16} />滨海段 / 0{stop + 1}</span>
          <h2 className="text-4xl">{route.name}</h2>
          <div className="flex flex-wrap items-center gap-3">
            <Route size={16} />{route.km} km
            <Clock3 size={16} />{route.time} 分钟
          </div>
          <p className="leading-relaxed">{route.tip}</p>
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" onClick={() => setStop((stop + 1) % routes.length)}>
            下一段 · {routes[(stop + 1) % routes.length].name}
          </button>
        </article>
      </section>
      <footer className="grid items-center gap-6 py-8 md:grid-cols-3">
        <div>
          <h2 className="text-xl">导览浮层</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">路线示意图 · 非实地导航</p>
        </div>
        <label className="grid min-w-0 gap-2 text-sm">
          <span className="flex items-center justify-between gap-4">
            雾化半径
            <span className="font-mono tabular-nums text-primary">{blur} px</span>
          </span>
          <input
            type="range"
            min={0}
            max={32}
            step={1}
            value={blur}
            onChange={event => setBlur(event.currentTarget.valueAsNumber)}
            className="w-full cursor-pointer accent-primary"
          />
        </label>
        <label className="grid min-w-0 gap-2 text-sm">
          <span className="flex items-center justify-between gap-4">
            底色不透明度
            <span className="font-mono tabular-nums text-primary">{opacity}%</span>
          </span>
          <input
            type="range"
            min={50}
            max={100}
            step={1}
            value={opacity}
            onChange={event => setOpacity(event.currentTarget.valueAsNumber)}
            className="w-full cursor-pointer accent-primary"
          />
        </label>
      </footer>
    </main>
  )
}
