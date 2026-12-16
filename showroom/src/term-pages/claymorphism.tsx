import { useRef, useState, type ReactNode } from 'react'
import { BookOpen, Check, Dumbbell, Flame, GlassWater, Moon, Plus, Shuffle, Sparkles } from 'lucide-react'
import { cn } from '../lib/cn'
import { springStep, useRaf, useReducedMotion } from '../craft/kit'

// 黏土拟态 · Claymorphism —— 「Mochi」习惯打卡：饱和柔色大圆角体块，长按捏压、松手回弹
const TONES = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5']
const PUFF = { 扁: 'shadow-md shadow-shade-ink', 鼓: 'shadow-xl shadow-shade-ink', 胖: 'shadow-2xl shadow-shade-ink' } as const
type PuffId = keyof typeof PUFF
const GLOSS = ['opacity-20', 'opacity-40', 'opacity-60', 'opacity-80']
type Habit = { id: string; name: string; icon: typeof Moon; goal: string; done: boolean; streak: number }
const INIT: Habit[] = [
  { id: 'water', name: '喝 8 杯水', icon: GlassWater, goal: '每日', done: false, streak: 12 },
  { id: 'read', name: '读 20 页书', icon: BookOpen, goal: '每日', done: true, streak: 31 },
  { id: 'gym', name: '力量训练', icon: Dumbbell, goal: '每周 3 次', done: false, streak: 5 },
  { id: 'sleep', name: '23 点前睡', icon: Moon, goal: '每日', done: false, streak: 8 }
]
const WEEK = ['一', '二', '三', '四', '五', '六', '日']
const HOLD_MS = 650

/** 黏土体块：外投影 + 左上白色内高光 + 右下暗色内阴影；scale 由弹簧驱动 */
function Clay({ tone, puff, gloss, scale = 1, className, children }: { tone: string; puff: PuffId; gloss: number; scale?: number; className?: string; children: ReactNode }) {
  return (
    <div className={cn('relative isolate overflow-hidden rounded-3xl text-primary-foreground', tone, PUFF[puff], className)}
      style={{ transform: `scale(${scale}, ${2 - scale})` }}>
      <span aria-hidden className={cn('absolute -top-6 -left-6 -z-10 size-2/3 rounded-full bg-background blur-xl', GLOSS[gloss])} />
      <span aria-hidden className="absolute -right-8 -bottom-8 -z-10 size-2/3 rounded-full bg-shade-ink blur-xl" />
      {children}
    </div>
  )
}

function HabitBlob({ habit, tone, puff, gloss, onDone }: { habit: Habit; tone: string; puff: PuffId; gloss: number; onDone: () => void }) {
  const reduced = useReducedMotion()
  const [s, setS] = useState({ x: 1, v: 0 })
  const [hold, setHold] = useState(0)
  const pressing = useRef<number | null>(null)
  const settled = Math.abs(s.x - 1) < 0.001 && Math.abs(s.v) < 0.01
  useRaf((dt, now) => {
    const target = pressing.current !== null ? 0.9 : 1
    if (pressing.current !== null) {
      const p = Math.min(1, (now - pressing.current) / HOLD_MS)
      setHold(p)
      if (p >= 1) { pressing.current = null; setHold(0); onDone() }
    }
    const [x, v] = springStep(s.x, s.v, target, dt, 520, 9)
    setS({ x, v })
  }, !reduced && (pressing.current !== null || !settled))
  const Icon = habit.icon
  return (
    <button type="button" aria-label={`长按打卡：${habit.name}`} aria-pressed={habit.done}
      onPointerDown={() => { if (!habit.done) { pressing.current = performance.now(); setS({ ...s, v: 0.01 }) } }}
      onPointerUp={() => { pressing.current = null; setHold(0) }} onPointerLeave={() => { pressing.current = null; setHold(0) }}
      onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && !habit.done) { e.preventDefault(); onDone() } }}
      className="touch-none text-left select-none">
      <Clay tone={tone} puff={puff} gloss={gloss} scale={s.x} className="flex h-56 flex-col p-6">
        <span className="flex items-center justify-between">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-background/25"><Icon className="size-6" aria-hidden /></span>
          <span className="flex items-center gap-1 rounded-full bg-background/25 px-3 py-1 text-sm font-strong"><Flame className="size-4" aria-hidden />{habit.streak} 天</span>
        </span>
        <span className="sr-h mt-auto text-2xl">{habit.name}</span>
        <span className="text-sm opacity-80">{habit.goal}</span>
        <span className="mt-3 h-3 overflow-hidden rounded-full bg-background/25">
          <span className="block h-full rounded-full bg-background" style={{ width: `${habit.done ? 100 : hold * 100}%` }} />
        </span>
        <span className="mt-2 flex items-center gap-1 text-sm font-strong">{habit.done ? <><Check className="size-4" aria-hidden />今天已完成</> : '长按 0.6 秒打卡'}</span>
      </Clay>
    </button>
  )
}

export default function ClaymorphismHabitTracker() {
  const [habits, setHabits] = useState(INIT)
  const [puff, setPuff] = useState<PuffId>('鼓')
  const [gloss, setGloss] = useState(2)
  const [offset, setOffset] = useState(0)
  const done = habits.filter(h => h.done).length
  const check = (id: string) => setHabits(hs => hs.map(h => (h.id === id ? { ...h, done: true, streak: h.streak + 1 } : h)))

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-secondary text-foreground">
      <header className="flex items-center justify-between px-6 py-6 lg:px-14">
        <span className="flex items-center gap-3">
          <Clay tone="bg-chart-4" puff={puff} gloss={gloss} className="flex size-12 items-center justify-center rounded-2xl"><Sparkles className="size-6" aria-hidden /></Clay>
          <span className="sr-h text-2xl">Mochi 习惯</span>
        </span>
        <span className="rounded-full bg-background px-4 py-2 text-sm font-strong shadow-md">12 月 15 日 · 周二</span>
      </header>

      <section className="grid gap-8 px-6 pb-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:px-14">
        <div>
          <h1 className="sr-h text-5xl leading-tight lg:text-6xl">今天也要<br />软软地坚持一下</h1>
          <p className="mt-3 text-lg text-muted-foreground">已完成 {done} / {habits.length} 个习惯 · 捏一捏方块就能打卡</p>
          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            {habits.map((h, i) => <HabitBlob key={h.id} habit={h} tone={TONES[(i + offset) % TONES.length]} puff={puff} gloss={gloss} onDone={() => check(h.id)} />)}
          </div>
        </div>

        <aside className="flex flex-col gap-6">
          <Clay tone="bg-card" puff={puff} gloss={gloss} className="p-6 text-card-foreground">
            <p className="font-strong">本周进度</p>
            <div className="mt-4 flex items-end justify-between gap-2">
              {WEEK.map((d, i) => {
                const h = i === 1 ? (done / habits.length) * 100 : [70, 100, 85, 100, 40, 0, 0][i]
                return (
                  <span key={d} className="flex flex-1 flex-col items-center gap-2">
                    <span className="flex h-32 w-full items-end overflow-hidden rounded-2xl bg-muted">
                      <span className={cn('w-full rounded-2xl transition-all duration-500', TONES[i % 5])} style={{ height: `${h}%` }} />
                    </span>
                    <span className={cn('text-sm', i === 1 ? 'font-strong' : 'text-muted-foreground')}>{d}</span>
                  </span>
                )
              })}
            </div>
          </Clay>
          <Clay tone="bg-card" puff={puff} gloss={gloss} className="space-y-4 p-6 text-card-foreground">
            <p className="font-strong">调参 · 黏土配方</p>
            <div className="flex items-center gap-2 text-sm">膨胀
              {(Object.keys(PUFF) as PuffId[]).map(p => (
                <button key={p} type="button" aria-pressed={puff === p} onClick={() => setPuff(p)} className={cn('rounded-full px-4 py-1.5', puff === p ? 'bg-primary text-primary-foreground' : 'bg-muted')}>{p}</button>
              ))}
            </div>
            <label className="block text-sm">内高光 <span className="sr-num text-muted-foreground">{[20, 40, 60, 80][gloss]}%</span>
              <input type="range" min={0} max={3} value={gloss} onChange={e => setGloss(Number(e.target.value))} className="mt-1 w-full accent-primary" /></label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setOffset(o => o + 1)} className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-muted py-2 text-sm"><Shuffle className="size-4" aria-hidden />换配色</button>
              <button type="button" onClick={() => setHabits(INIT)} className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-muted py-2 text-sm"><Plus className="size-4" aria-hidden />重置今天</button>
            </div>
            <p className="text-xs text-muted-foreground">弹簧 k=520 c=9；严肃的金融与企业后台慎用这种童趣质感。</p>
          </Clay>
        </aside>
      </section>
    </div>
  )
}
