import { useId, useRef, useState } from 'react'
import { Aperture, Moon, Focus, Sun, Eclipse, Telescope, Orbit } from 'lucide-react'

const rooms = [
  { name: '太阳厅', icon: Sun, note: '沿着光球表面，寻找暗色的太阳黑子。' },
  { name: '月面厅', icon: Moon, note: '对比不同入射角下的环形山阴影。' },
  { name: '日食厅', icon: Eclipse, note: '跟随月影穿越地球的晨昏线。' },
  { name: '引力厅', icon: Orbit, note: '跟踪一颗彗星绕日回归的长轨道。' },
  { name: '深空厅', icon: Telescope, note: '在长曝光中分辨遥远星系的轮廓。' },
  { name: '光学厅', icon: Focus, note: '沿镜筒查看光束如何在焦平面汇聚。' }
]

export default function CursorGradient() {
  const id = useId()
  const [radius, setRadius] = useState(230)
  const [selected, setSelected] = useState(1)
  const grid = useRef<HTMLElement>(null)
  const [light, setLight] = useState<{ x: number; y: number }[] | null>(null)

  // 同一束光映射到各展厅的局部坐标，跨卡片边缘时保持连续。
  function illuminate(x: number, y: number) {
    if (!grid.current) return
    setLight(Array.from(grid.current.children, el => {
      const r = el.getBoundingClientRect()
      return { x: x - r.left, y: y - r.top }
    }))
  }
  function center(el: HTMLButtonElement) {
    const r = el.getBoundingClientRect()
    illuminate(r.left + r.width / 2, r.top + r.height / 2)
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-screen-2xl flex-col gap-6 bg-background px-4 pb-8 text-foreground sm:px-8 lg:gap-9 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading font-strong tracking-tight">
          <Aperture className="size-6 text-primary" aria-hidden />夜游 / PLANETARIUM
        </div>
        <span className="font-mono text-sm text-muted-foreground">INTERACTION / 10</span>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl font-strong tracking-tight sm:text-4xl">借一束光逛星馆</h1>
          <p className="mt-2 leading-relaxed text-muted-foreground">沿展厅之间的缝隙移动，观察相邻边缘。点击或用 Tab 聚光，按回车选择展厅。</p>
        </div>
        <label className="grid w-full gap-2 text-sm sm:w-60">
          <span className="flex justify-between gap-4">光源半径<span className="font-mono text-primary">{radius} px</span></span>
          <input type="range" className="w-full cursor-pointer accent-primary" min={100} max={420} step={10}
            value={radius} onChange={e => setRadius(e.currentTarget.valueAsNumber)} />
        </label>
      </div>
      <section ref={grid} className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="展馆地图"
        onPointerMove={e => illuminate(e.clientX, e.clientY)} onPointerLeave={() => setLight(null)}>
        {rooms.map(({ name, icon: Icon }, i) => {
          const origin = light?.[i]
          const paint = `url(#${id}-${i})`
          return (
            <button key={name} aria-pressed={selected === i} className="relative flex min-h-44 flex-col justify-between gap-8 overflow-hidden rounded-xl bg-card p-6 text-left ring-1 ring-border aria-pressed:text-primary"
              onFocus={e => center(e.currentTarget)} onClick={e => { setSelected(i); center(e.currentTarget) }}>
              <svg aria-hidden className="pointer-events-none absolute inset-0 size-full">
                <defs>
                  <radialGradient id={`${id}-${i}`} gradientUnits="userSpaceOnUse" cx={origin?.x ?? '50%'} cy={origin?.y ?? '50%'} r={radius}>
                    <stop stopColor="var(--primary)" /><stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
                  </radialGradient>
                </defs>
                {(origin || selected === i) && <rect width="100%" height="100%" rx="var(--radius)" fill={paint} fillOpacity=".24" stroke={paint} strokeWidth="5" />}
              </svg>
              <span className="relative flex w-full items-center justify-between"><Icon size={36} strokeWidth={1.4} />
                <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">HALL / 0{i + 1}</span></span>
              <strong className="relative text-2xl">{name}</strong>
            </button>
          )
        })}
      </section>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5 text-sm"><h2 className="text-xl font-strong">下一站 · {rooms[selected].name}</h2>
        <p role="status">{rooms[selected].note}</p></footer>
    </main>
  )
}
