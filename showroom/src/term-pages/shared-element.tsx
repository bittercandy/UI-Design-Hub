import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, Disc3, Pause, Play, RotateCcw } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 共享元素转场 · Shared Element Transition —— 「Tonearm」播放器：专辑封面从网格飞到详情页头图，返回时再飞回原位
const ALBUMS = [
  { title: '潮汐时刻', artist: '白沙乐团', year: 2026, tone: 'bg-chart-1', tracks: ['涨潮', '灯塔信号', '退潮之后', '海雾'] },
  { title: '北方以北', artist: '林间录音室', year: 2025, tone: 'bg-chart-2', tracks: ['松针', '雪原电台', '极光练习曲'] },
  { title: '霓虹慢车', artist: 'Kilo 与夜班', year: 2026, tone: 'bg-chart-3', tracks: ['末班地铁', '便利店灯光', '慢车', '凌晨两点'] },
  { title: '纸飞机', artist: '许多', year: 2024, tone: 'bg-chart-4', tracks: ['折痕', '起飞', '风向'] },
  { title: '温室', artist: '植物园合唱团', year: 2025, tone: 'bg-chart-5', tracks: ['藤蔓', '光合作用', '玻璃屋顶', '雨季'] },
  { title: '低空飞行', artist: '海鸟计划', year: 2026, tone: 'bg-chart-6', tracks: ['滑翔', '侧风', '归巢'] }
]

export default function SharedElementPlayer() {
  const reduced = useReducedMotion()
  const [open, setOpen] = useState<number | null>(null)
  const [last, setLast] = useState(0)
  const [duration, setDuration] = useState(440)
  const [slow, setSlow] = useState(false)
  const [playing, setPlaying] = useState(false)
  const cells = useRef<(HTMLButtonElement | null)[]>([])
  const hero = useRef<HTMLDivElement>(null)
  const info = useRef<HTMLDivElement>(null)
  const first = useRef<DOMRect | null>(null)
  const ms = duration * (slow ? 4 : 1)

  useLayoutEffect(() => {
    const from = first.current
    first.current = null
    if (!from || reduced) return
    const el = open === null ? cells.current[last] : hero.current
    if (!el?.animate) return
    const to = el.getBoundingClientRect()
    const dx = from.left - to.left, dy = from.top - to.top
    el.animate(
      [{ transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width}, ${from.height / to.height})` }, { transform: 'none' }],
      { duration: ms, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)' }
    )
    info.current?.animate(
      [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
      { duration: ms * 0.7, delay: ms * 0.3, fill: 'backwards', easing: 'ease-out' }
    )
  }, [open, last, ms, reduced])

  function show(i: number) {
    first.current = cells.current[i]?.getBoundingClientRect() ?? null
    setLast(i)
    setOpen(i)
  }
  function back() {
    first.current = hero.current?.getBoundingClientRect() ?? null
    setOpen(null)
  }
  function replay() {
    if (open === null) show(last)
    else { back(); window.setTimeout(() => show(last), ms + 120) }
  }
  const a = open === null ? null : ALBUMS[open]

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Disc3 aria-hidden className="size-6 text-primary" />Tonearm
        </div>
        <span className="font-mono text-sm text-muted-foreground">共享元素转场 · Shared Element Transition</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">First → Last → Invert → Play</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">点开专辑，封面不会“消失再出现”</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">同一张封面在两个视图里是同一个对象：先记录它在网格里的位置，切换视图后再从那里飞到头图位置。返回时沿原路飞回。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-label="专辑库" className="min-h-128 min-w-0 rounded-xl border border-border bg-card p-4 sm:p-6">
          {a === null ? (
            <>
              <h2 className="mb-4 font-strong">最近添加</h2>
              <ul className="grid grid-cols-2 gap-4 md:grid-cols-3">
                {ALBUMS.map((al, i) => (
                  <li key={al.title}>
                    <button
                      type="button"
                      ref={el => { cells.current[i] = el }}
                      onClick={() => show(i)}
                      className={cn('relative grid aspect-square w-full origin-top-left place-items-center rounded-lg text-background hover:opacity-90', al.tone, i === last && 'z-10')}
                    >
                      <Disc3 aria-hidden className="size-1/3" strokeWidth={1.2} />
                      <span className="sr-only">打开 {al.title}</span>
                    </button>
                    <p className="mt-2 font-strong">{al.title}</p>
                    <p className="text-sm text-muted-foreground">{al.artist}</p>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="grid gap-6 md:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
              <div ref={hero} className={cn('relative z-10 grid aspect-square w-full origin-top-left place-items-center rounded-xl text-background shadow-lg', a.tone)}>
                <Disc3 aria-hidden className="size-1/3" strokeWidth={1.2} />
              </div>
              <div ref={info} className="flex flex-col gap-4">
                <button type="button" onClick={back} className="inline-flex w-fit items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-accent"><ArrowLeft aria-hidden className="size-4" />返回专辑库</button>
                <p className="text-sm text-muted-foreground">专辑 · {a.year}</p>
                <h2 className="text-4xl font-strong tracking-tight">{a.title}</h2>
                <p className="text-muted-foreground">{a.artist} · {a.tracks.length} 首</p>
                <button type="button" onClick={() => setPlaying(!playing)} className="inline-flex w-fit items-center gap-2 rounded-full bg-primary px-5 py-2 font-strong text-primary-foreground hover:opacity-90">
                  {playing ? <Pause aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}{playing ? '暂停' : '播放'}
                </button>
                <ol className="grid gap-1 border-t border-border pt-4">
                  {a.tracks.map((t, i) => <li key={t} className="flex gap-4 rounded-md px-2 py-2 hover:bg-accent"><span className="w-5 font-mono text-sm text-muted-foreground">{i + 1}</span>{t}</li>)}
                </ol>
              </div>
            </div>
          )}
        </section>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">飞行时长<span className="font-mono text-primary tabular-nums">{duration} ms</span></span>
            <input type="range" min={200} max={900} step={20} value={duration} onChange={e => setDuration(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" aria-pressed={slow} onClick={() => setSlow(!slow)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">慢放 ×4 观察轨迹</button>
          <p className="text-sm text-muted-foreground">只有两个视图里语义相同的对象才配得上“共享”——不要让无关元素强行飞过去。</p>
          <button type="button" onClick={replay} disabled={reduced} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50">
            <RotateCcw aria-hidden size={16} />重播「{ALBUMS[last].title}」转场
          </button>
          {reduced && <p className="text-sm text-muted-foreground">已开启“减少动态效果”：视图直接切换。</p>}
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>view-transition-name: cover</span><span>回退 FLIP：translate(dx,dy) scale(sx,sy) → none</span><span>{ms}ms</span>
      </footer>
    </main>
  )
}
