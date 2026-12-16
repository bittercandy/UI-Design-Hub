import { useState } from 'react'
import { BookOpen, Bookmark, Headphones, Layers, Map } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'

const volumes = [
  { icon: Map, title: '沿岸漫步', kind: '地图', length: '7 个停靠点', note: '沿旧码头走到防波堤，寻找石墙上的水位标记。' },
  { icon: Headphones, title: '灯塔来信', kind: '声音', length: '18 分钟', note: '听守塔人讲述雾天里第一班渡轮靠岸的声音。' },
  { icon: BookOpen, title: '岛屿志', kind: '随笔', length: '12 篇短文', note: '从一间船厂到一座小岛，追踪木船的最后一次修缮。' }
]

export default function HoverLift() {
  const [lift, setLift] = useState(6)
  const [selected, setSelected] = useState(0)
  const [saved, setSaved] = useState<number[]>([])
  const [over, setOver] = useState<number | null>(null)
  const [pressed, setPressed] = useState(false)
  const reduced = useReducedMotion()
  const added = saved.includes(selected)
  return (
    <main className="mx-auto flex min-h-full w-full max-w-screen-2xl flex-col gap-6 bg-background px-4 pb-8 text-foreground sm:px-8 lg:gap-9 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading font-strong tracking-tight">
          <Layers className="size-6 text-primary" aria-hidden />渡口 / FIELD NOTES
        </div>
        <span className="font-mono text-sm text-muted-foreground">INTERACTION / 04</span>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl font-strong tracking-tight sm:text-4xl">这周读什么</h1>
          <p className="mt-2 leading-relaxed text-muted-foreground">悬停或聚焦封面让它浮起，按下回落。选中一本查看导读。</p>
        </div>
        <label className="grid w-full gap-2 text-sm sm:w-60">
          <span className="flex justify-between gap-4">浮起高度<span className="font-mono text-primary">{lift} px</span></span>
          <input type="range" className="w-full cursor-pointer accent-primary" min={2} max={14} step={1}
            value={lift} onChange={e => setLift(e.currentTarget.valueAsNumber)} />
        </label>
      </div>
      <section className="grid flex-1 gap-5 py-4 md:grid-cols-3">
        {volumes.map(({ icon: Icon, title, kind, length }, i) => {
          const raised = over === i && !pressed
          return (
            <button key={title} className="group text-left" aria-pressed={selected === i}
              onPointerEnter={() => setOver(i)} onPointerLeave={() => { setOver(null); setPressed(false) }}
              onFocus={() => setOver(i)} onBlur={() => { setOver(null); setPressed(false) }}
              onPointerDown={() => setPressed(true)} onPointerUp={() => setPressed(false)} onPointerCancel={() => setPressed(false)}
              onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') setPressed(true) }}
              onKeyUp={() => setPressed(false)} onClick={() => { setSelected(i); setOver(i) }}>
              <span className={`pointer-events-none flex h-full min-h-72 flex-col rounded-lg border border-border bg-card p-5 transition-all duration-200 ease-out group-aria-pressed:border-primary motion-reduce:transition-none ${raised ? 'shadow-lg' : 'shadow-sm'}`}
                style={{ transform: `translateY(${raised && !reduced ? -lift : 0}px)` }}>
                <span className="flex justify-between font-mono text-sm">VOL. 0{i + 1} / {kind}{saved.includes(i) && <Bookmark size={18} className="fill-primary text-primary" />}</span>
                <span className="relative my-6 grid min-h-40 flex-1 place-items-center overflow-hidden rounded-md bg-muted text-primary">
                  {Array.from({ length: 6 }, (_, n) => <span key={n} className="absolute size-32 rounded-xl border border-primary/30"
                    style={{ transform: `rotate(${(i + 1) * n * 8}deg) scale(${1 + n / 6})` }} />)}
                  <Icon size={64} strokeWidth={1.25} />
                </span>
                <strong className="text-2xl">{title}</strong><span className="mt-1 text-muted-foreground">{length}</span>
              </span>
            </button>
          )
        })}
      </section>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5 text-sm">
        <div aria-live="polite"><h2 className="mb-2 text-xl font-strong">{volumes[selected].title}</h2>{volumes[selected].note}</div>
        <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" aria-pressed={added} onClick={() => setSaved(added ? saved.filter(i => i !== selected) : [...saved, selected])}>
          <Bookmark size={17} />{added ? '移出书架' : '加入书架'} · {saved.length}
        </button>
      </footer>
    </main>
  )
}
