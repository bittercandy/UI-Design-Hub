import { useState, type PointerEvent } from 'react'
import { Ticket, CalendarDays, MapPin, Bookmark } from 'lucide-react'

const program = [
  ['18', '在场的颜色', '沈一', '印刷工坊', '10:30', '叠印实验，制作一张双色海报。'],
  ['19', '光的边界', '何岸', '棱镜大厅', '14:00', '用透明薄片搭建小型舞台，观察光线在边缘的分解。'],
  ['20', '声音的形状', '俞澜', '放映室', '16:30', '从一段录音出发，绘制属于城市的波形谱。']
]

export default function SessionPass() {
  const [day, setDay] = useState(1)
  const [angle, setAngle] = useState(45)
  const [width, setWidth] = useState(4)
  const [bookmarks, setBookmarks] = useState<number[]>([])
  const [date, title, speaker, room, time, description] = program[day]
  const saved = bookmarks.includes(day)
  const surface = {
    borderWidth: width,
    background: `linear-gradient(var(--card) 0 0) padding-box,
      conic-gradient(from ${angle}deg, var(--chart-1), var(--chart-5), var(--chart-3), var(--chart-1)) border-box`
  }
  function rotate(event: PointerEvent<HTMLElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const dx = event.clientX - rect.left - rect.width / 2
    const dy = event.clientY - rect.top - rect.height / 2
    setAngle(Math.round(180 + Math.atan2(dy, dx) * 180 / Math.PI))
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Ticket aria-hidden className="size-6 text-primary" />
          光谱 / DESIGN DAYS
        </div>
        <span className="font-mono text-sm text-muted-foreground">杭州 · 06.18 — 06.20</span>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-4 py-8">
        <h1 className="text-3xl font-strong tracking-tight sm:text-5xl">工作坊通行证</h1>
        <div role="group" aria-label="工作坊日期" className="flex flex-wrap gap-1">
          {['6 月 18 日', '6 月 19 日', '6 月 20 日'].map((label, i) => (
            <button
              type="button"
              key={label}
              aria-pressed={day === i}
              onClick={() => setDay(i)}
              className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid flex-1 items-center gap-8 py-6 lg:grid-cols-3">
        <article className="grid rounded-xl border-transparent text-card-foreground sm:grid-cols-3 lg:col-span-2"
          style={surface} onPointerMove={rotate}>
          <div className="flex flex-col gap-8 p-6 sm:col-span-2 xl:p-12">
            <span className="font-mono text-sm uppercase tracking-widest text-muted-foreground">Spectrum / Workshop 0{day + 1}</span>
            <h2 className="text-4xl font-strong sm:text-6xl">{title}</h2>
            <p className="max-w-md leading-relaxed">{description}</p>
            <div className="flex flex-wrap items-center gap-3">
              <CalendarDays size={18} />06.{date} / {time}
              <MapPin size={18} />{room}
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">主讲 / {speaker} · 90 min · 材料现场提供</p>
          </div>
          <div className="flex flex-col justify-between gap-5 border-t border-dashed border-border p-6 sm:border-t-0 sm:border-l">
            <span className="text-6xl font-strong text-primary">{date}</span>
            <div className="flex h-20 gap-1" aria-hidden>
              {Array.from({ length: 26 }, (_, i) => (
                <i className="bg-foreground" key={i} style={{ flex: (i * 7 + day) % 5 + 1 }} />
              ))}
            </div>
            <span className="font-mono text-sm">SP–06{date} / ADMIT 1</span>
          </div>
        </article>
        <section className="flex min-w-0 flex-col justify-center gap-6 py-8 lg:pl-8">
          <h2 className="text-2xl">票面调色</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">沿票面移动指针改变色带方向，也可以用滑杆微调。</p>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              色环角度
              <span className="font-mono tabular-nums text-primary">{angle}°</span>
            </span>
            <input
              type="range"
              min={0}
              max={360}
              step={1}
              value={angle}
              onChange={event => setAngle(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
            />
          </label>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              边框宽度
              <span className="font-mono tabular-nums text-primary">{width} px</span>
            </span>
            <input
              type="range"
              min={1}
              max={10}
              step={1}
              value={width}
              onChange={event => setWidth(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
            />
          </label>
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" aria-pressed={saved}
            onClick={() => setBookmarks(saved ? bookmarks.filter(i => i !== day) : [...bookmarks, day])}>
            <Bookmark size={18} />{saved ? '移出日程' : '加入日程'}
          </button>
        </section>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border py-5 text-sm">
        <h2>我的日程 / {bookmarks.length}</h2>
        {program.map(([d, name], i) => bookmarks.includes(i) && (
          <button key={d} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => setDay(i)}>06.{d} · {name}</button>
        ))}
      </footer>
    </main>
  )
}
