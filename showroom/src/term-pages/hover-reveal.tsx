import { useState } from 'react'
import { ArrowUpRight, GalleryVerticalEnd } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'

const editions = [
  ['水面折射', 'REFRACT', '丝网印刷', '沿江记录桥墩倒影，逐层套印波纹。'],
  ['低空飞行', 'GLIDE', '孔版印刷', '把鸟群掠过楼顶的路线压缩进一张纸。'],
  ['引力之井', 'GRAVITY', '凸版印刷', '从偏心的圆环出发，让纸面向内凹陷。'],
  ['潮间带', 'TIDAL', '数码微喷', '一次退潮留下的平行水痕，取自冬日午后。']
]

export default function HoverReveal() {
  const [follow, setFollow] = useState(60)
  const [hover, setHover] = useState<number | null>(null)
  const [pinned, setPinned] = useState<number | null>(null)
  const [position, setPosition] = useState(0)
  const reduced = useReducedMotion()
  const active = hover ?? pinned
  const [last, setLast] = useState(0)
  const index = active ?? last
  return (
    <main className="mx-auto flex min-h-full w-full max-w-screen-2xl flex-col gap-6 bg-background px-4 pb-8 text-foreground sm:px-8 lg:gap-9 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading font-strong tracking-tight">
          <GalleryVerticalEnd className="size-6 text-primary" aria-hidden />纸上展厅 / EDITIONS
        </div>
        <span className="font-mono text-sm text-muted-foreground">INTERACTION / 03</span>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl font-strong tracking-tight sm:text-4xl">版画索引</h1>
          <p className="mt-2 leading-relaxed text-muted-foreground">移过标题或用 Tab 查看样张。点击标题固定预览，再点一次解除。</p>
        </div>
        <label className="grid w-full gap-2 text-sm sm:w-60">
          <span className="flex justify-between gap-4">跟随幅度<span className="font-mono text-primary">{follow}%</span></span>
          <input type="range" className="w-full cursor-pointer accent-primary" min={0} max={100} step={5}
            value={follow} onChange={e => setFollow(e.currentTarget.valueAsNumber)} />
        </label>
      </div>
      <div className="grid flex-1 gap-6 md:grid-cols-2">
        <section className="divide-y divide-border border-y border-border" onPointerLeave={() => setHover(null)}>
          {editions.map(([name, code, type], i) => (
            <button key={code} aria-pressed={pinned === i}
              className="flex w-full items-center gap-4 py-6 text-left hover:text-primary aria-pressed:text-primary lg:py-9"
              onFocus={() => { setPosition(0); setHover(i); setLast(i) }} onBlur={() => setHover(null)}
              onPointerMove={e => {
                const r = e.currentTarget.getBoundingClientRect()
                setPosition((e.clientX - r.left) / r.width - 0.5)
                setHover(i)
                setLast(i)
              }}
              onClick={() => { setPinned(pinned === i ? null : i); setLast(i); setHover(null) }}>
              <span className="font-mono">0{i + 1}</span>
              <span className="flex-1"><strong className="block text-2xl sm:text-3xl">{name}</strong><span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">{code}</span></span>
              <span className="text-sm">{type}</span><ArrowUpRight size={18} />
            </button>
          ))}
        </section>
        <section className="relative grid min-h-80 place-items-center overflow-hidden rounded-lg bg-muted p-6">
          {active === null && (
            <div className="absolute grid place-items-center gap-5 text-muted-foreground">
              <GalleryVerticalEnd className="size-16 text-primary" strokeWidth={1} />
              <p>移过标题，展开版画</p>
            </div>
          )}
          <div className="pointer-events-none w-3/4 max-w-xs transition-transform duration-200 motion-reduce:transition-none"
            style={{ transform: `translateX(${reduced ? 0 : position * follow * 0.26}%)` }}>
            <div aria-hidden={active === null} className="bg-card p-4 shadow-lg transition-all duration-400 ease-out motion-reduce:transition-none"
              style={{ clipPath: active === null ? 'inset(50% 0)' : 'inset(0)' }}>
              <svg viewBox="0 0 240 260" className="w-full bg-primary text-primary-foreground" aria-hidden>
                {Array.from({ length: 28 }, (_, n) => <ellipse key={n} cx={80 + n * 3} cy="130"
                  rx={24 + n * 2} ry={116 - n * 3} transform={`rotate(${index * 42 + n * (index + 1)} 120 130)`}
                  stroke="currentColor" strokeWidth="2" fill="none" />)}
              </svg>
              <p className="mt-3 font-mono text-lg">{editions[index][1]} / 0{index + 1}</p>
              <p className="mt-2 text-sm">{editions[index][3]}</p>
            </div>
          </div>
        </section>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5 text-sm"><span>A3 · 限量 24 版</span><span role="status">{pinned === null ? '自由浏览' : '已固定 · ' + editions[pinned][0]}</span></footer>
    </main>
  )
}
