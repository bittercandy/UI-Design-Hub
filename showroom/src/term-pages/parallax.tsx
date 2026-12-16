import { useMemo, useRef, useState } from 'react'
import { ArrowUp, Mountain, MapPin, Tent, Footprints, Layers } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 视差滚动 · Parallax —— 「云岭徒步」春季线路官网：远山慢、近林快，滚动时拉出景深
const LAYERS = [
  { name: '远山', f: 0.08, base: 330, amp: 60, freq: 2.1, seed: 1, tone: 'fill-muted-foreground opacity-25' },
  { name: '中景', f: 0.18, base: 400, amp: 55, freq: 3.4, seed: 2, tone: 'fill-muted-foreground opacity-45' },
  { name: '近景', f: 0.35, base: 470, amp: 45, freq: 5.2, seed: 3, tone: 'fill-primary opacity-70' },
  { name: '前景', f: 1.0, base: 545, amp: 30, freq: 9, seed: 4, tone: 'fill-foreground' }
]
const ROUTES = [
  { name: '雾凇岭环线', km: 14.2, days: 1, level: '入门', desc: '沿溪谷上行，午后抵达观景台，可眺望整片云海。' },
  { name: '老鹰嘴穿越', km: 26.8, days: 2, level: '进阶', desc: '夜宿高山营地，凌晨起身追日出，第二天经碎石坡下撤。' },
  { name: '七湖连走', km: 38.5, days: 3, level: '挑战', desc: '串联七个高山湖泊，全程需自背帐篷与三日补给。' },
  { name: '杜鹃花海步道', km: 9.6, days: 1, level: '入门', desc: '四月中旬花期最盛，适合亲子与摄影爱好者。' }
]

function ridge(base: number, amp: number, freq: number, seed: number) {
  const pts: string[] = []
  for (let x = 0; x <= 1200; x += 20) {
    const t = x / 1200
    const y = base - amp * (0.6 * Math.sin(t * freq * Math.PI + seed) + 0.3 * Math.sin(t * freq * 2.3 * Math.PI + seed * 2) + 0.1 * Math.sin(t * freq * 5.1 * Math.PI))
    pts.push(`${x},${y.toFixed(1)}`)
  }
  return `M0,900 L${pts.join(' L')} L1200,900 Z`
}

export default function ParallaxTrails() {
  const reduced = useReducedMotion()
  const [top, setTop] = useState(0)
  const [k, setK] = useState(1)
  const [labels, setLabels] = useState(true)
  const scroller = useRef<HTMLDivElement>(null)
  const paths = useMemo(() => LAYERS.map(l => ridge(l.base, l.amp, l.freq, l.seed)), [])
  const gain = reduced ? 0 : k

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Mountain aria-hidden className="size-6 text-primary" />云岭徒步 CLOUDRIDGE
        </div>
        <span className="font-mono text-sm text-muted-foreground">视差滚动 · Parallax</span>
      </header>

      <section className="flex flex-wrap items-end justify-between gap-6 py-8">
        <div>
          <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">在下方画框内滚动</p>
          <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">远山走得慢，近林走得快</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">四层山脊以不同速率跟随滚动：远景 ×0.08、中景 ×0.18、近景 ×0.35、前景 ×1.0。速率差制造了景深错觉。</p>
        </div>
        <div className="flex w-full max-w-sm flex-col gap-3 rounded-xl border border-border bg-card p-4">
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">视差强度<span className="font-mono text-primary tabular-nums">×{gain.toFixed(2)}</span></span>
            <input type="range" min={0} max={2} step={0.05} value={k} disabled={reduced} onChange={e => setK(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <div className="flex gap-2">
            <button type="button" aria-pressed={labels} onClick={() => setLabels(!labels)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background"><Layers aria-hidden className="size-4" />图层标注</button>
            <button type="button" onClick={() => scroller.current?.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })} className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-strong text-primary-foreground hover:opacity-90"><ArrowUp aria-hidden className="size-4" />回到山脚</button>
          </div>
          {reduced && <p className="text-sm text-muted-foreground">已开启“减少动态效果”：所有图层随内容同步滚动。</p>}
        </div>
      </section>

      <div className="relative mb-8 h-svh max-h-176 overflow-hidden rounded-xl border border-border bg-secondary">
        <div aria-hidden className="absolute inset-0">
          <svg viewBox="0 0 1200 600" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full" style={{ transform: `translate3d(0, ${(-top * 0.03 * gain).toFixed(1)}px, 0)` }}>
            <circle cx="880" cy="170" r="70" className="fill-warning opacity-60" />
          </svg>
          {LAYERS.map((l, i) => (
            <svg key={l.name} viewBox="0 0 1200 600" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full" style={{ transform: `translate3d(0, ${(-top * (l.f === 1 ? 1 : l.f * gain)).toFixed(1)}px, 0)` }}>
              <path d={paths[i]} className={l.tone} />
              {labels && <text x={140 + i * 250} y={l.base - l.amp - 14} className="fill-foreground text-xs font-strong">{l.name} ×{l.f}</text>}
            </svg>
          ))}
        </div>

        <div ref={scroller} onScroll={e => setTop(e.currentTarget.scrollTop)} className="absolute inset-0 overflow-y-auto">
          <div className="flex h-full flex-col justify-center px-8 sm:px-16">
            <p className="font-mono text-sm text-secondary-foreground">2027 春季 · 报名开放</p>
            <p className="mt-2 max-w-xl font-heading text-4xl font-strong tracking-tight text-secondary-foreground sm:text-6xl">走进云层之上</p>
            <p className="mt-4 flex items-center gap-2 text-sm text-secondary-foreground"><Footprints aria-hidden className="size-4" />向下滚动，穿过山脊</p>
          </div>
          <div className="relative bg-background px-8 py-12 sm:px-16">
            <h2 className="text-3xl font-strong tracking-tight">四条春季线路</h2>
            <ul className="mt-8 grid gap-4 md:grid-cols-2">
              {ROUTES.map(r => (
                <li key={r.name} className="grid gap-3 rounded-xl border border-border bg-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-strong"><MapPin aria-hidden className="size-4 text-primary" />{r.name}</span>
                    <span className={cn('rounded-full px-2 py-0.5 text-xs', r.level === '挑战' ? 'bg-destructive text-destructive-foreground' : r.level === '进阶' ? 'bg-warning text-warning-foreground' : 'bg-success text-success-foreground')}>{r.level}</span>
                  </div>
                  <p className="text-muted-foreground">{r.desc}</p>
                  <p className="flex gap-4 font-mono text-sm"><span>{r.km} km</span><span>{r.days} 天</span></p>
                </li>
              ))}
            </ul>
            <div className="mt-12 flex items-center gap-4 rounded-xl bg-muted p-6">
              <Tent aria-hidden className="size-8 shrink-0 text-primary" />
              <p>所有营地均为无痕山林认证点位。为前庭敏感的伙伴，我们的官网遵循系统“减少动态效果”设置。</p>
            </div>
            <div className="h-64" />
          </div>
        </div>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>scrollTop = {Math.round(top)}px</span><span>translateY = −scrollTop × factor</span><span>translate3d 走合成层</span><span>忌用：正文阅读页、低端设备</span>
      </footer>
    </main>
  )
}
