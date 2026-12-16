import { useEffect, useRef, useState } from 'react'
import { ChevronRight, CircleCheck, CircleX, Footprints, Gamepad2, MousePointer2, Play, RotateCcw, Square } from 'lucide-react'
import { useRaf } from '../craft/kit'
import { cn } from '../lib/cn'

// 土狼时间 · Coyote Time —— 「Ledgehop」跳台实验：同一次按键同时驱动“无宽限”与“有宽限”两个角色；
// 下半页把同一原理用在 UI：悬停菜单的宽限期，斜穿兄弟项时子菜单不乱切
const WORLD = 600, EDGE = 300, GAP = 110, START = 30
const G = 2400, JUMP_V = 720, SCALE = 0.55
type Phase = 'run' | 'coyote' | 'air' | 'fall' | 'win' | 'dead'
interface Lane { x: number; y: number; vy: number; phase: Phase; leftAt: number; pressX: number | null; ok: boolean | null }
const fresh = (): Lane => ({ x: START, y: 0, vy: 0, phase: 'run', leftAt: 0, pressX: null, ok: null })

function LaneView({ lane, coyote, speed, label }: { lane: Lane; coyote: number; speed: number; label: string }) {
  const pct = (u: number) => `${(u / WORLD) * 100}%`
  const win = (speed * coyote) / 1000
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-strong">{label}</span>
        <span className="font-mono text-xs text-muted-foreground">coyoteMs = {coyote}</span>
      </div>
      <div className="relative h-36 overflow-hidden rounded-lg border border-border bg-muted">
        <div className="absolute bottom-0 h-10 rounded-tr-md bg-foreground" style={{ left: 0, width: pct(EDGE) }} />
        <div className="absolute right-0 bottom-0 h-10 rounded-tl-md bg-foreground" style={{ left: pct(EDGE + GAP) }} />
        {coyote > 0 && <div aria-hidden className="absolute bottom-10 h-2 bg-primary" style={{ left: pct(EDGE), width: pct(win) }} />}
        {lane.pressX != null && <div aria-hidden className="absolute bottom-10 h-16 w-px bg-warning" style={{ left: pct(lane.pressX) }} />}
        <div aria-hidden className={cn('absolute size-5 -translate-x-1/2 rounded-md', lane.ok === false ? 'bg-destructive' : lane.ok ? 'bg-success' : 'bg-primary')}
          style={{ left: pct(lane.x), bottom: 40 + lane.y * SCALE }} />
        {lane.ok != null && (
          <span className={cn('absolute top-3 right-3 flex items-center gap-1 rounded-md px-2 py-1 text-xs font-strong', lane.ok ? 'bg-success text-success-foreground' : 'bg-destructive text-destructive-foreground')}>
            {lane.ok ? <CircleCheck aria-hidden className="size-3.5" /> : <CircleX aria-hidden className="size-3.5" />}{lane.ok ? '跳过去了' : '掉下去了'}
          </span>
        )}
      </div>
    </div>
  )
}

const MENU: { name: string; items: string[] }[] = [
  { name: '文件', items: ['新建', '打开…', '最近使用', '另存为…', '打印', '导出为 PDF'] },
  { name: '编辑', items: ['撤销', '重做', '剪切', '复制', '粘贴', '全选'] },
  { name: '视图', items: ['放大', '缩小', '实际大小', '标尺', '网格', '全屏'] },
  { name: '插入', items: ['图片', '表格', '链接', '分隔线', '公式', '批注'] },
  { name: '帮助', items: ['快捷键', '文档', '反馈', '更新日志', '关于', '社区'] }
]

function GraceMenu({ grace, label, onResult }: { grace: number; label: string; onResult: (hit: boolean, slips: number) => void }) {
  const [open, setOpen] = useState<number | null>(null)
  const [slips, setSlips] = useState(0)
  const timer = useRef(0)
  const openRef = useRef(open)
  openRef.current = open
  useEffect(() => () => window.clearTimeout(timer.current), [])

  function schedule(fn: () => void, ms: number) {
    window.clearTimeout(timer.current)
    if (ms <= 0) fn()
    else timer.current = window.setTimeout(fn, ms)
  }
  function enterItem(i: number) {
    if (openRef.current === i) { window.clearTimeout(timer.current); return }
    schedule(() => {
      if (openRef.current === 0 && i !== 0) setSlips(s => s + 1)
      setOpen(i)
    }, openRef.current == null ? 0 : grace)
  }
  function pick(menu: number, item: string) {
    const hit = menu === 0 && item === '导出为 PDF'
    onResult(hit, slips)
    setSlips(0)
    setOpen(null)
  }

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-strong">{label}</span>
        <span className="font-mono text-xs text-muted-foreground">子菜单误切换 {slips} 次</span>
      </div>
      <div className="relative h-72 rounded-lg border border-border bg-muted p-3" onMouseLeave={() => schedule(() => setOpen(null), grace)}>
        <ul role="menu" aria-label={label} className="relative w-36 rounded-md border border-border bg-popover p-1 text-sm text-popover-foreground">
          {MENU.map((m, i) => (
            <li key={m.name} role="none" onMouseEnter={() => enterItem(i)}>
              <button type="button" role="menuitem" aria-haspopup="menu" aria-expanded={open === i} onClick={() => setOpen(i)} onFocus={() => setOpen(i)}
                className="flex w-full items-center justify-between rounded-sm px-3 py-1.5 text-left hover:bg-accent aria-expanded:bg-accent aria-expanded:text-accent-foreground">
                {m.name}<ChevronRight aria-hidden className="size-3.5 text-muted-foreground" />
              </button>
            </li>
          ))}
          {open != null && (
            <li role="none" className="absolute top-0 left-full ml-1" onMouseEnter={() => window.clearTimeout(timer.current)}>
              <ul role="menu" aria-label={MENU[open].name} className="w-40 rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md">
                {MENU[open].items.map(it => (
                  <li key={it} role="none">
                    <button type="button" role="menuitem" onClick={() => pick(open, it)} className={cn('w-full rounded-sm px-3 py-1.5 text-left hover:bg-accent', it === '导出为 PDF' && open === 0 && 'font-strong text-primary')}>{it}</button>
                  </li>
                ))}
              </ul>
            </li>
          )}
        </ul>
      </div>
    </div>
  )
}

export default function CoyoteTimePage() {
  const [coyote, setCoyote] = useState(120)
  const [speed, setSpeed] = useState(240)
  const [grace, setGrace] = useState(300)
  const [running, setRunning] = useState(false)
  const [lanes, setLanes] = useState<[Lane, Lane]>([fresh(), fresh()])
  const [score, setScore] = useState({ a: 0, b: 0, runs: 0 })
  const [lastPress, setLastPress] = useState<number | null>(null)
  const [menuScore, setMenuScore] = useState({ a: [0, 0], b: [0, 0] })
  const sim = useRef({ t: 0, lanes: [fresh(), fresh()] as [Lane, Lane], doneAt: 0 })
  const cfg = useRef({ coyote, speed })
  cfg.current = { coyote, speed }

  function restart() { sim.current = { t: sim.current.t, lanes: [fresh(), fresh()], doneAt: 0 }; setLanes(sim.current.lanes); setLastPress(null) }

  useRaf(dt => {
    const s = sim.current
    s.t += dt
    const sec = dt / 1000
    s.lanes = s.lanes.map((l0, i) => {
      const l = { ...l0 }
      if (l.phase === 'win' || l.phase === 'dead') return l
      l.x += cfg.current.speed * sec
      if (l.phase === 'run' && l.x > EDGE) { l.phase = 'coyote'; l.leftAt = s.t }
      if (l.phase !== 'run') { l.vy -= G * sec; l.y += l.vy * sec }
      if (l.phase === 'coyote' && s.t - l.leftAt > (i === 0 ? 0 : cfg.current.coyote)) l.phase = 'fall'
      if (l.phase === 'air' && l.y <= 0 && l.vy < 0) {
        if (l.x >= EDGE + GAP) { l.y = 0; l.vy = 0; l.phase = 'win'; l.ok = true }
        else if (l.x <= EDGE) { l.y = 0; l.vy = 0; l.phase = 'run' }
        else l.phase = 'fall'
      }
      if (l.phase === 'fall' && l.y < -90) { l.phase = 'dead'; l.ok = false }
      if (l.phase === 'run' && l.x >= WORLD - 10) { l.phase = 'win'; l.ok = true }
      return l
    }) as [Lane, Lane]
    const done = s.lanes.every(l => l.phase === 'win' || l.phase === 'dead')
    if (done && !s.doneAt) {
      s.doneAt = s.t
      setScore(sc => ({ a: sc.a + (s.lanes[0].ok ? 1 : 0), b: sc.b + (s.lanes[1].ok ? 1 : 0), runs: sc.runs + 1 }))
    }
    if (done && s.t - s.doneAt > 900) { s.lanes = [fresh(), fresh()]; s.doneAt = 0; setLastPress(null) }
    setLanes(s.lanes)
  }, running)

  const jump = () => {
    const s = sim.current
    if (!running || s.lanes.every(l => l.phase === 'air' || l.phase === 'win' || l.phase === 'dead')) return
    s.lanes = s.lanes.map((l0, i) => {
      if (l0.phase === 'air' || l0.phase === 'win' || l0.phase === 'dead') return l0
      const l = { ...l0, pressX: l0.x }
      const can = l.phase === 'run' || (l.phase === 'coyote' && s.t - l.leftAt <= (i === 0 ? 0 : cfg.current.coyote))
      if (can) { l.phase = 'air'; l.y = Math.max(0, l.y); l.vy = JUMP_V }
      return l
    }) as [Lane, Lane]
    setLastPress(((s.lanes[1].pressX ?? s.lanes[1].x) - EDGE) / cfg.current.speed * 1000)
    setLanes(s.lanes)
  }
  const jumpRef = useRef(jump)
  jumpRef.current = jump
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName)) return
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') { e.preventDefault(); jumpRef.current() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const earliest = Math.round(((EDGE + GAP - (2 * JUMP_V / G) * speed) - EDGE) / speed * 1000)
  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Gamepad2 aria-hidden className="size-6 text-primary" />Ledgehop 手感实验室
        </div>
        <span className="font-mono text-sm text-muted-foreground">土狼时间 · Coyote Time</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">canJump = grounded || t − leftGroundAt ≤ coyoteMs</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">明明按了跳，凭什么掉下去？</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">人眼看到“到边缘了”再按下键，往往已经晚了几十毫秒。土狼时间让角色离开平台后仍保留 {coyote}ms 的起跳窗口（图中蓝色短条）。两个角色同步奔跑、共用你的同一次按键——只差一个宽限期，结局就不同。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-6 rounded-xl border border-border bg-card p-6">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => { if (!running) restart(); setRunning(!running) }} className="inline-flex items-center gap-2 rounded-md border border-border px-4 py-2 text-sm hover:bg-accent">
              {running ? <Square aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}{running ? '暂停' : '开始奔跑'}
            </button>
            <button type="button" onPointerDown={e => { e.preventDefault(); jump() }} onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); jump() } }} disabled={!running}
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-md bg-primary px-6 py-2 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50">
              <Footprints aria-hidden className="size-4" />跳！（空格 / ↑ / W）
            </button>
          </div>
          <LaneView lane={lanes[0]} coyote={0} speed={speed} label="A · 无宽限" />
          <LaneView lane={lanes[1]} coyote={coyote} speed={speed} label="B · 土狼时间" />
          <p className="rounded-lg bg-muted px-4 py-3 text-sm" role="status" aria-live="polite">
            {lastPress == null ? `提示：最早可在边缘前 ${-earliest}ms 起跳；越晚按，越需要宽限。` : lastPress <= 0 ? `你在边缘前 ${Math.round(-lastPress)}ms 按下——两边都来得及。` : `你在离开边缘后 +${Math.round(lastPress)}ms 才按下${lastPress <= coyote ? `，只有 B 靠宽限救了回来` : '，超出了宽限窗口'}。`}
          </p>

          <div className="border-t border-border pt-6">
            <h2 className="flex items-center gap-2 text-lg font-strong"><MousePointer2 aria-hidden className="size-5 text-primary" />同一原理用在 UI：悬停菜单宽限期</h2>
            <p className="mt-1 text-sm text-muted-foreground">目标：从「文件」斜着移到子菜单最下方的「导出为 PDF」。无宽限时，鼠标穿过「编辑」「视图」的一瞬间子菜单就被切走。</p>
            <div className="mt-4 grid gap-6 md:grid-cols-2">
              <GraceMenu grace={0} label="无宽限 · 0ms" onResult={(hit, sl) => setMenuScore(m => ({ ...m, a: [m.a[0] + (hit ? 1 : 0), m.a[1] + sl] }))} />
              <GraceMenu grace={grace} label={`宽限 · ${grace}ms`} onResult={(hit, sl) => setMenuScore(m => ({ ...m, b: [m.b[0] + (hit ? 1 : 0), m.b[1] + sl] }))} />
            </div>
          </div>
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <dl className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-3 font-mono text-xs">
            <dt>回合</dt><dd className="text-right tabular-nums">{score.runs}</dd>
            <dt>A 无宽限成功</dt><dd className="text-right tabular-nums">{score.a}</dd>
            <dt>B 土狼成功</dt><dd className="text-right text-primary tabular-nums">{score.b}</dd>
            <dt>菜单命中 A / B</dt><dd className="text-right tabular-nums">{menuScore.a[0]} / {menuScore.b[0]}</dd>
            <dt>菜单误切 A / B</dt><dd className="text-right tabular-nums">{menuScore.a[1]} / {menuScore.b[1]}</dd>
          </dl>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">土狼时间 coyoteMs<span className="font-mono text-primary tabular-nums">{coyote} ms</span></span>
            <input type="range" min={0} max={250} step={10} value={coyote} onChange={e => setCoyote(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
            <span className="text-xs text-muted-foreground">推荐 80–150ms</span>
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">奔跑速度<span className="font-mono text-primary tabular-nums">{speed} u/s</span></span>
            <input type="range" min={200} max={360} step={20} value={speed} onChange={e => setSpeed(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">菜单宽限 graceMs<span className="font-mono text-primary tabular-nums">{grace} ms</span></span>
            <input type="range" min={100} max={600} step={50} value={grace} onChange={e => setGrace(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" onClick={() => { setScore({ a: 0, b: 0, runs: 0 }); setMenuScore({ a: [0, 0], b: [0, 0] }); restart() }} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90">
            <RotateCcw aria-hidden size={16} />清零比分
          </button>
          <p className="text-sm text-muted-foreground">忌用：竞技精确判定或以“跳得准”为核心挑战的关卡，宽限会削弱难度设计。</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>coyoteMs: {coyote}</span><span>canJump = grounded || (t − leftGroundAt ≤ coyoteMs &amp;&amp; !jumped)</span><span>常与 jumpBuffer 100ms 搭配</span><span>menu grace: {grace}ms</span>
      </footer>
    </main>
  )
}
