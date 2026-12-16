import { useReducer, useRef, useState } from 'react'
import { Swords, Sword, Target, Zap, Pause } from 'lucide-react'
import { useRaf, useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 顿帧 · Hitstop —— 「铁砧道场」训练模式：命中瞬间冻结双方数十毫秒，木桩高频抖动，打击才有分量
type Pop = { id: number; dmg: number; born: number; heavy: boolean }
type Game = {
  clock: number; freeze: number; shake: number; hp: number; queue: number; hitAt: number
  attack: null | { start: number; heavy: boolean; hit: boolean }
  pops: Pop[]; seq: number; log: string[]
}
const SWING = 360, IMPACT = 160

export default function HitstopDojo() {
  const reduced = useReducedMotion()
  const [light, setLight] = useState(60)
  const [heavy, setHeavy] = useState(120)
  const [amp, setAmp] = useState(3)
  const [enabled, setEnabled] = useState(true)
  const [, tick] = useReducer((x: number) => x + 1, 0)
  const g = useRef<Game>({ clock: 0, freeze: 0, shake: 0, hp: 1000, queue: 0, hitAt: -999, attack: null, pops: [], seq: 0, log: [] }).current
  const active = g.attack !== null || g.freeze > 0 || g.pops.length > 0 || g.clock - g.hitAt < 400

  useRaf(dt => {
    if (g.freeze > 0) {
      g.freeze -= dt
      g.shake = reduced ? 0 : (Math.random() * 2 - 1) * amp
      tick()
      return
    }
    g.shake = 0
    g.clock += dt
    const a = g.attack
    if (a) {
      const p = g.clock - a.start
      if (p >= IMPACT && !a.hit) {
        a.hit = true
        const dmg = a.heavy ? 86 + Math.round(Math.random() * 20) : 24 + Math.round(Math.random() * 8)
        g.hp = Math.max(0, g.hp - dmg)
        g.hitAt = g.clock
        g.pops.push({ id: g.seq++, dmg, born: g.clock, heavy: a.heavy })
        const stop = enabled ? (a.heavy ? heavy : light) : 0
        g.freeze = stop
        g.log = [`${a.heavy ? '重击' : '轻击'} −${dmg} · 冻结 ${stop}ms`, ...g.log].slice(0, 5)
      }
      if (p >= SWING) {
        g.attack = g.queue > 0 ? { start: g.clock, heavy: false, hit: false } : null
        if (g.queue > 0) g.queue--
      }
    }
    g.pops = g.pops.filter(pp => g.clock - pp.born < 700)
    tick()
  }, active)

  function strike(isHeavy: boolean, combo = 0) {
    if (g.attack) return
    if (g.hp <= 0) g.hp = 1000
    g.attack = { start: g.clock, heavy: isHeavy, hit: false }
    g.queue = combo
    tick()
  }

  const a = g.attack
  const p = a ? g.clock - a.start : SWING
  const lunge = reduced ? 0 : p < 120 ? -(p / 120) * 14 : p < IMPACT ? -14 + ((p - 120) / 40) * 84 : 70 * (1 - Math.min(1, (p - IMPACT) / 200))
  const since = g.clock - g.hitAt
  const knock = reduced ? 0 : since < 400 ? 22 * Math.exp(-since / 90) : 0
  const frozen = g.freeze > 0
  const combo = 3 * SWING + (enabled ? 3 * light : 0)

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Swords aria-hidden className="size-6 text-primary" />铁砧道场 · 训练模式
        </div>
        <span className="font-mono text-sm text-muted-foreground">顿帧 · Hitstop</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">命中 → 时钟暂停 {light}–{heavy}ms</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">打中的那一刻，整个世界停一下</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">冻结期间游戏时钟不走，攻守双方都定格，木桩 ±{amp}px 高频抖动。关掉顿帧再打几下，手感立刻变“轻飘”。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="flex min-w-0 flex-col gap-4">
          <div className={cn('relative flex h-80 items-end justify-center gap-24 overflow-hidden rounded-xl border bg-muted px-8 pb-12', frozen ? 'border-warning' : 'border-border')}>
            <div className="absolute inset-x-0 bottom-10 h-px bg-border" />
            <div className="relative flex size-24 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md" style={{ transform: `translateX(${lunge}px)` }}>
              <Sword aria-hidden className="size-10" style={{ transform: `rotate(${a ? Math.min(90, (p / IMPACT) * 90) : 0}deg)` }} />
            </div>
            <div className="relative flex flex-col items-center gap-2" style={{ transform: `translate(${knock + g.shake}px, ${g.shake * 0.5}px)` }}>
              {g.pops.map(pp => (
                <span key={pp.id} className={cn('absolute -top-6 font-numeric font-strong tabular-nums', pp.heavy ? 'text-2xl text-destructive' : 'text-lg text-warning')} style={{ transform: `translateY(${-(g.clock - pp.born) / 12}px)`, opacity: 1 - (g.clock - pp.born) / 700 }}>−{pp.dmg}</span>
              ))}
              <div className={cn('flex size-28 items-center justify-center rounded-full border-4 bg-card', frozen ? 'border-destructive' : 'border-border')}>
                <Target aria-hidden className="size-14 text-destructive" />
              </div>
            </div>
            <div className="absolute top-4 right-4 left-4 grid gap-1">
              <div className="flex justify-between text-xs"><span>训练木桩</span><span className="tabular-nums">{g.hp} / 1000</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-background"><div className="h-full origin-left bg-destructive" style={{ transform: `scaleX(${g.hp / 1000})` }} /></div>
            </div>
            <span className={cn('absolute top-14 left-4 inline-flex items-center gap-1 rounded-md bg-warning px-2 py-1 text-xs text-warning-foreground', !frozen && 'invisible')}><Pause aria-hidden className="size-3" />HITSTOP</span>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => strike(false)} className="inline-flex min-h-10 items-center gap-2 rounded-md border border-border bg-card px-5 py-2 font-strong hover:bg-accent"><Sword aria-hidden className="size-4" />轻击</button>
            <button type="button" onClick={() => strike(true)} className="inline-flex min-h-10 items-center gap-2 rounded-md bg-primary px-5 py-2 font-strong text-primary-foreground hover:opacity-90"><Zap aria-hidden className="size-4" />重击</button>
            <button type="button" onClick={() => strike(false, 2)} className="inline-flex min-h-10 items-center gap-2 rounded-md border border-border bg-card px-5 py-2 hover:bg-accent"><Swords aria-hidden className="size-4" />三段连击</button>
            <span className="self-center text-sm text-muted-foreground">连击总耗时 ≈ {combo}ms（每段都停会拖垮节奏）</span>
          </div>
          <ol aria-label="命中记录" className="grid gap-1 font-mono text-sm text-muted-foreground">
            {g.log.length ? g.log.map((l, i) => <li key={i} className={cn(i === 0 && 'text-foreground')}>{l}</li>) : <li>尚未出招</li>}
          </ol>
        </section>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">轻击顿帧<span className="font-mono text-primary tabular-nums">{light} ms</span></span>
            <input type="range" min={0} max={200} step={10} value={light} onChange={e => setLight(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">重击顿帧<span className="font-mono text-primary tabular-nums">{heavy} ms</span></span>
            <input type="range" min={0} max={300} step={10} value={heavy} onChange={e => setHeavy(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">抖动幅度<span className="font-mono text-primary tabular-nums">±{amp} px</span></span>
            <input type="range" min={0} max={8} step={1} value={amp} onChange={e => setAmp(e.currentTarget.valueAsNumber)} disabled={reduced} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" aria-pressed={!enabled} onClick={() => setEnabled(!enabled)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-destructive aria-pressed:text-destructive">{enabled ? '关闭顿帧对比手感' : '顿帧已关闭：打击发飘'}</button>
          <p className="mt-auto text-sm text-muted-foreground">非打击类 UI 反馈不要用顿帧。{reduced && ' 已开启“减少动态效果”：保留冻结，取消抖动与位移。'}</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>hitstop: 60–120ms（轻 60 · 重 120）</span><span>冻结期 gameClock += 0</span><span>目标 ±{amp}px 抖动</span>
      </footer>
    </main>
  )
}
