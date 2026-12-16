import { useMemo, useState } from 'react'
import { Flame, ShieldAlert, Skull, Sparkles, Sword, Zap } from 'lucide-react'
import { useRaf, useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 冲击帧 · Impact Frame —— 「苍刃 BLADE ARC」角色奥义演示：命中瞬间 1–3 帧深浅反色 + 放射速度线 + 衰减震屏
const FRAME = 1000 / 60
const END = 420
const SKILLS = [
  { name: '裂空斩', dmg: 3280, icon: Sword },
  { name: '雷鸣破', dmg: 5160, icon: Zap },
  { name: '焚天', dmg: 9999, icon: Flame }
]

export default function ImpactFrameArena() {
  const reduced = useReducedMotion()
  const [frames, setFrames] = useState(2)
  const [amp, setAmp] = useState(7)
  const [decay, setDecay] = useState(70)
  const [lines, setLines] = useState(true)
  const [safe, setSafe] = useState(false)
  const [t, setT] = useState(END)
  const [skill, setSkill] = useState(2)
  const [dir, setDir] = useState(0)
  const calm = safe || reduced

  const rays = useMemo(() => {
    let s = 7
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    return Array.from({ length: 56 }, () => {
      const a = rnd() * Math.PI * 2, r0 = 70 + rnd() * 90, w = 0.6 + rnd() * 2.4
      return { x1: 300 + Math.cos(a) * r0, y1: 180 + Math.sin(a) * r0 * 0.7, x2: 300 + Math.cos(a) * 420, y2: 180 + Math.sin(a) * 300, w }
    })
  }, [])

  useRaf(dt => {
    setT(v => Math.min(END, v + dt))
    setDir(Math.random() * Math.PI * 2)
  }, t < END)

  const idx = Math.floor(t / FRAME)
  const flashing = !calm && t < END && idx < frames
  const inverted = flashing && idx % 2 === 0
  const rayOpacity = lines && t < END ? Math.max(0, 1 - t / (calm ? 300 : 140)) : 0
  const shake = !calm && t < 260 ? amp * Math.exp(-t / decay) : 0
  const pop = t < END ? Math.min(1, t / 120) : 1
  const S = SKILLS[skill]
  const Icon = S.icon

  function fire(i: number) {
    setSkill(i)
    setT(0)
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Sparkles aria-hidden className="size-6 text-primary" />苍刃 BLADE ARC · 角色图鉴
        </div>
        <span className="font-mono text-sm text-muted-foreground">冲击帧 · Impact Frame</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">闪帧 {frames} × 16ms · 震屏 {amp}px·e^(−t/{decay}ms)</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">命中那一帧，画面整个翻过来</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">动画里的“作画冲击”：命中瞬间插入 1–3 帧深浅反转的画面与放射线，再接一段迅速衰减的震屏。持续不到半秒，却让一击有了重量。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="flex min-w-0 flex-col gap-4">
          <div className="overflow-hidden rounded-xl border border-border">
            <div
              aria-live="polite"
              className={cn('relative aspect-[5/3] w-full', inverted ? 'bg-foreground text-background' : flashing ? 'bg-primary text-primary-foreground' : 'bg-card text-card-foreground')}
              style={{ transform: shake ? `translate(${Math.cos(dir) * shake}px, ${Math.sin(dir) * shake}px)` : 'none' }}
            >
              <svg viewBox="0 0 600 360" className="absolute inset-0 size-full" aria-hidden style={{ opacity: rayOpacity }}>
                {rays.map((r, i) => <line key={i} {...{ x1: r.x1, y1: r.y1, x2: r.x2, y2: r.y2 }} strokeWidth={r.w} className={inverted ? 'stroke-background' : 'stroke-foreground'} />)}
              </svg>
              <div className="absolute inset-0 flex items-center justify-between px-8 sm:px-20">
                <div className="flex flex-col items-center gap-2">
                  <div className={cn('flex size-24 items-center justify-center rounded-2xl sm:size-32', inverted ? 'bg-background text-foreground' : 'bg-primary text-primary-foreground')}>
                    <Icon aria-hidden className="size-1/2" />
                  </div>
                  <span className="text-sm font-strong">苍 · 剑士</span>
                </div>
                <div className="flex flex-col items-center gap-2">
                  <div className={cn('flex size-24 items-center justify-center rounded-full border-4 sm:size-32', inverted ? 'border-background' : 'border-destructive')}>
                    <Skull aria-hidden className={cn('size-1/2', !inverted && 'text-destructive')} />
                  </div>
                  <span className="text-sm font-strong">深渊守卫</span>
                </div>
              </div>
              {t < END && (
                <p className="absolute inset-x-0 top-[12%] text-center font-numeric text-4xl font-strong tabular-nums sm:text-6xl" style={{ transform: `scale(${0.6 + pop * 0.4})`, opacity: pop }}>
                  {S.name} −{S.dmg}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            {SKILLS.map((s, i) => {
              const SIcon = s.icon
              return (
                <button key={s.name} type="button" onClick={() => fire(i)} className={cn('inline-flex min-h-10 items-center gap-2 rounded-md px-5 py-2 font-strong', i === 2 ? 'bg-primary text-primary-foreground hover:opacity-90' : 'border border-border bg-card hover:bg-accent')}>
                  <SIcon aria-hidden className="size-4" />释放「{s.name}」
                </button>
              )
            })}
          </div>
        </section>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">闪帧数<span className="font-mono text-primary tabular-nums">{frames} 帧 · {Math.round(frames * FRAME)}ms</span></span>
            <input type="range" min={1} max={3} step={1} value={frames} onChange={e => setFrames(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">震屏幅度<span className="font-mono text-primary tabular-nums">{amp} px</span></span>
            <input type="range" min={0} max={14} step={1} value={amp} onChange={e => setAmp(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">衰减常数<span className="font-mono text-primary tabular-nums">{decay} ms</span></span>
            <input type="range" min={30} max={160} step={5} value={decay} onChange={e => setDecay(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" aria-pressed={lines} onClick={() => setLines(!lines)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">放射速度线</button>
          <button type="button" aria-pressed={safe} onClick={() => setSafe(!safe)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-success aria-pressed:text-success">光敏安全模式（关闭闪烁与震屏）</button>
          <p className="mt-auto flex gap-2 rounded-lg border border-warning p-3 text-sm">
            <ShieldAlert aria-hidden className="size-4 shrink-0 text-warning" />
            {reduced ? '已开启“减少动态效果”：自动关闭闪烁与震屏，仅保留伤害数字。' : '含高对比闪烁。频繁触发或面向光敏人群时必须提供关闭选项。'}
          </p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>闪帧 1–3 帧（16–50ms）深浅交替</span><span>放射线 repeating-conic-gradient / SVG</span><span>震屏 7px·e^(−t/70ms)，260ms</span>
      </footer>
    </main>
  )
}
