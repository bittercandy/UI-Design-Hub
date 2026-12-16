import { useId, useState, type PointerEvent } from 'react'
import { Disc3, SkipBack, SkipForward, Glasses } from 'lucide-react'

const tracks = [
  ['蓝色时刻', '陆屿', '06:18', 'var(--chart-2)'],
  ['潜流', '山眠', '04:22', 'var(--chart-4)'],
  ['微光群岛', '空弦', '07:06', 'var(--chart-5)']
]

export default function ListeningDesk() {
  const [track, setTrack] = useState(0)
  const [strength, setStrength] = useState(18)
  const [position, setPosition] = useState(60)
  const [lens, setLens] = useState(true)
  const [title, artist, duration, color] = tracks[track]
  const id = useId()
  const highlight = 'light-dark(var(--background), var(--foreground))'
  const x = position * 6
  const [top, setTop] = useState(220)

  function move(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    setPosition(Math.round(100 * (event.clientX - rect.left) / rect.width))
    setTop(480 * (event.clientY - rect.top) / rect.height)
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Disc3 aria-hidden className="size-6 text-primary" />
          潮声 / COVER ROOM
        </div>
        <span className="font-mono text-sm text-muted-foreground">环境音乐 · 封面浏览器</span>
      </header>

      <div className="grid flex-1 items-center gap-8 py-8 lg:grid-cols-3">
        <figure className="min-w-0 lg:col-span-2">
          <svg
            viewBox="0 0 600 480"
            className="mx-auto w-full max-w-3xl cursor-crosshair rounded-xl bg-muted"
            onPointerMove={move}
            onPointerDown={move}
            aria-label={title + '专辑封面'}
          >
            <defs>
              <filter id={id + 'warp'} x="-20%" y="-20%" width="140%" height="140%">
                <feTurbulence type="fractalNoise" baseFrequency=".015" numOctaves="2" seed="8" result="water" />
                <feDisplacementMap in="SourceGraphic" in2="water" scale={strength} xChannelSelector="R" yChannelSelector="G" />
              </filter>
              <clipPath id={id + 'lens'}>
                <circle cx={x} cy={top} r="102" />
              </clipPath>
              <g id={id + 'cover'}>
                <rect width="600" height="480" fill={color} />
                <circle cx={350 - track * 45} cy="190" r="120" fill="var(--background)" opacity=".85" />
                {Array.from({ length: 32 }, (_, i) => (
                  <path
                    key={i}
                    d={`M-10 ${100 + i * 12} Q160 ${420 + track * 42} 320 ${220 + i * 9} T630 ${170 + i * 10}`}
                    fill="none"
                    stroke="var(--foreground)"
                    strokeWidth={i % 4 === 0 ? 6 : 2}
                  />
                ))}
              </g>
            </defs>
            <use href={'#' + id + 'cover'} />
            {lens && (
              <g>
                <g clipPath={`url(#${id}lens)`}>
                  <use
                    href={'#' + id + 'cover'}
                    filter={`url(#${id}warp)`}
                    transform={`translate(${x} ${top}) scale(1.12) translate(${-x} ${-top})`}
                  />
                </g>
                <circle cx={x} cy={top} r="102" fill="var(--background)" fillOpacity=".09" stroke={highlight} strokeWidth="3" />
                <path d={`M${x - 80} ${top - 32} q20 -46 70 -56`} fill="none" stroke={highlight} strokeWidth="7" strokeLinecap="round" />
              </g>
            )}
          </svg>
          <figcaption className="mt-4 text-sm leading-relaxed text-muted-foreground">在唱片封面上移动透镜，查看波纹的局部折射。</figcaption>
        </figure>
        <section className="flex min-w-0 flex-col justify-center gap-6 py-8 lg:pl-8">
          <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">SIDE A / 0{track + 1}</p>
          <h1 className="text-3xl font-strong tracking-tight sm:text-5xl">{title}</h1>
          <p>{artist} · {duration}</p>
          <div className="flex flex-wrap items-center gap-3">
            <button aria-label="上一张封面" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => setTrack((track + 2) % 3)}><SkipBack /></button>
            <button className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground flex flex-wrap items-center gap-3" aria-pressed={lens} onClick={() => setLens(!lens)}>
              <Glasses />透镜
            </button>
            <button aria-label="下一张封面" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => setTrack((track + 1) % 3)}><SkipForward /></button>
          </div>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              折射强度
              <span className="font-mono tabular-nums text-primary">{strength}</span>
            </span>
            <input
              type="range"
              min={0}
              max={48}
              step={1}
              value={strength}
              onChange={event => setStrength(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
              disabled={!lens}
            />
          </label>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              透镜横向位置
              <span className="font-mono tabular-nums text-primary">{position}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={position}
              onChange={event => setPosition(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
              disabled={!lens}
            />
          </label>
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => { setPosition(50); setTop(240) }}>透镜归中</button>
        </section>
      </div>
      <footer className="grid gap-3 border-t border-border py-5 sm:grid-cols-3">
        {tracks.map(([name, author, time], i) => (
          <button key={name} className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground" onClick={() => setTrack(i)} aria-pressed={i === track}>
            <span>0{i + 1} / {name} · {author}</span>
            <span className="font-mono">{time}</span>
          </button>
        ))}
      </footer>
    </main>
  )
}
