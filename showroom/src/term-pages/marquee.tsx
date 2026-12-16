import { useState } from 'react'
import { Store, Pause, Play, ArrowLeftRight } from 'lucide-react'
import { cn } from '../lib/cn'
import { useReducedMotion } from '../craft/kit'

const zones = [
  [
    ['山外纸铺', '手工纸'], ['凹版社', '铜版画'], ['活字库', '铅字排印'],
    ['一页山河', '地图集'], ['叠影工房', '孔版印刷'], ['从前书局', '旧书']
  ],
  [
    ['青瓦社', '陶瓷'], ['草木房', '植物染'], ['漆木堂', '漆器'],
    ['线索', '织物'], ['窄门工坊', '木刻'], ['南岸', '皮具']
  ]
]

export default function MarketBoard() {
  const [zone, setZone] = useState(0)
  const [duration, setDuration] = useState(24)
  const [paused, setPaused] = useState(false)
  const [reverse, setReverse] = useState(false)
  const [favorites, setFavorites] = useState<string[]>([])
  const reduced = useReducedMotion()
  const stalls = zones[zone]
  const prefix = zone ? 'B' : 'A'
  const fade = 'linear-gradient(90deg, transparent, var(--foreground) 8% 92%, transparent)'

  function toggle(name: string) {
    setFavorites(prev => prev.includes(name) ? prev.filter(v => v !== name) : [...prev, name])
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Store aria-hidden className="size-6 text-primary" />
          周末印集 / PRINT FAIR
        </div>
        <span className="font-mono text-sm text-muted-foreground">南厂房 · 11:00 — 19:00</span>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-4 py-8">
        <h1 className="text-3xl font-strong tracking-tight sm:text-5xl">沿着摊位逛</h1>
        <div role="group" aria-label="市集分区" className="flex flex-wrap gap-1">
          {['A 区 · 纸品', 'B 区 · 手作'].map((label, i) => (
            <button
              type="button"
              key={label}
              aria-pressed={zone === i}
              onClick={() => setZone(i)}
              className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <section
        aria-label="摊主巡游"
        tabIndex={0}
        className={cn('c6-marquee grid min-h-48 items-center bg-primary text-primary-foreground', reduced ? 'overflow-x-auto' : 'overflow-hidden')}
        style={{ maskImage: reduced ? 'none' : fade }}
      >
        <div
          className={cn(
            'flex w-max',
            !reduced && 'c6-track',
            reverse && 'c6-rev',
            paused && 'c6-paused'
          )}
          style={{ animationDuration: duration + 's' }}
        >
          {(reduced ? [0] : [0, 1]).map(copy => (
            <div key={copy} className="flex shrink-0 items-center" aria-hidden={copy === 1}>
              {stalls.map(([name], i) => (
                <div key={name} className="flex items-center gap-6 pr-10 font-heading text-5xl font-strong whitespace-nowrap lg:text-7xl">
                  <span className="text-xl">{prefix}0{i + 1}</span>
                  {name}
                  <Store className="size-9" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>
      <div className="grid items-center gap-6 py-7 md:grid-cols-3">
        <label className="grid min-w-0 gap-2 text-sm">
          <span className="flex items-center justify-between gap-4">
            巡游周期
            <span className="font-mono tabular-nums text-primary">{duration} 秒</span>
          </span>
          <input
            type="range"
            min={12}
            max={48}
            step={1}
            value={duration}
            onChange={event => setDuration(event.currentTarget.valueAsNumber)}
            className="w-full cursor-pointer accent-primary"
            disabled={reduced}
          />
        </label>
        <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" disabled={reduced} onClick={() => setReverse(!reverse)}>
          <ArrowLeftRight size={18} />{reverse ? '改为向左' : '改为向右'}
        </button>
        <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" disabled={reduced} onClick={() => setPaused(!paused)}>
          {paused ? <Play size={18} /> : <Pause size={18} />}
          {reduced ? '手动横向浏览' : paused ? '继续巡游' : '暂停巡游'}
        </button>
      </div>
      <section className="flex-1 border-t border-border py-6">
        <h2 className="mb-5 text-2xl">摊位手册</h2>
        <ul className="grid gap-x-10 md:grid-cols-2">
          {stalls.map(([name, category], i) => (
            <li className="flex flex-wrap items-center justify-between gap-4 border-b border-border py-4" key={name}>
              <div>
                <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">{prefix}0{i + 1} · {category}</p>
                <h3 className="mt-1 text-xl">{name}</h3>
              </div>
              <button className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground" aria-pressed={favorites.includes(name)} onClick={() => toggle(name)}>
                {favorites.includes(name) ? '已收藏' : '收藏'}
              </button>
            </li>
          ))}
        </ul>
      </section>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border py-5 text-sm">
        <span>逛展清单 / {favorites.length}</span>
        <span>{favorites.join(' · ') || '收藏摊位后在这里查看'}</span>
      </footer>
    </main>
  )
}
