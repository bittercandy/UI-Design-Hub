import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import type { DemoMap, DemoProps } from '../types'
import { springStep, useInView, useRaf } from '../kit'
import './cat6-type.css'

// 字体排印 · Typography：10 个真实可交互微型 Demo
// 字体族全部来自主题变量（--typo-heading / --typo-body / --typo-mono / --typo-numeric），切换 Typography 预设时差异明显

/* ============================== 文件内小工具 ============================== */

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)
const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t))

const BODY: CSSProperties = { fontFamily: 'var(--typo-body)' }
const MONO: CSSProperties = { fontFamily: 'var(--typo-mono)' }

/** 舞台底部的一行操作提示 */
function Tip({ children }: { children: ReactNode }) {
  return <p className="pointer-events-none shrink-0 truncate text-center text-[11px] leading-4 text-muted-foreground">{children}</p>
}

/** 极小按钮：active 时为主色实心 */
function Btn({ children, onClick, active, label }: { children: ReactNode; onClick: () => void; active?: boolean; label?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={`shrink-0 rounded-md border border-border px-2 py-0.5 text-[11px] leading-4 transition-colors ${
        active ? 'bg-primary text-primary-foreground' : 'bg-card text-foreground hover:bg-muted'
      }`}
    >
      {children}
    </button>
  )
}

interface SliderProps { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }

/** 自绘滑块：pointer capture 拖动 + 方向键（已消费按键 preventDefault，避免触发外壳快捷键） */
function Slider({ label, value, min, max, step, onChange }: SliderProps) {
  const snap = (v: number) => clamp(Number((Math.round((v - min) / step) * step + min).toFixed(4)), min, max)
  const fromX = (el: HTMLElement, clientX: number) => {
    const r = el.getBoundingClientRect()
    onChange(snap(min + ((clientX - r.left) / r.width) * (max - min)))
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    let v: number | null = null
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') v = value - step
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') v = value + step
    else if (e.key === 'PageDown') v = value - step * 5
    else if (e.key === 'PageUp') v = value + step * 5
    else if (e.key === 'Home') v = min
    else if (e.key === 'End') v = max
    if (v === null) return
    e.preventDefault()
    onChange(snap(v))
  }
  const pct = ((value - min) / (max - min)) * 100
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      className="relative h-5 min-w-0 flex-1 cursor-pointer touch-none select-none rounded-md"
      style={{ touchAction: 'none' }}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); fromX(e.currentTarget, e.clientX) }}
      onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) fromX(e.currentTarget, e.clientX) }}
      onKeyDown={onKeyDown}
    >
      <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-muted" />
      <span className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-primary" style={{ width: `${pct}%` }} />
      <span
        className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-sm ring-2 ring-background"
        style={{ left: `${pct}%` }}
      />
    </div>
  )
}

/* ============================== 1. 动态字体 Kinetic Typography ============================== */

const KINETIC_WORD = 'KINETIC'.split('')

function KineticType({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const wordRef = useRef<HTMLDivElement>(null)
  const spans = useRef<(HTMLSpanElement | null)[]>([])
  // 指针在单词上的相对 x（0~1，可越界），null 表示无指针 → 时间驱动波浪
  const px = useRef<number | null>(null)
  const sim = useRef(KINETIC_WORD.map(() => ({ s: 1, vs: 0, y: 0, vy: 0, r: 0, vr: 0 })))
  const [hover, setHover] = useState(false)
  const [mode, setMode] = useState<'lens' | 'lift'>('lens')
  const inView = useInView(rootRef, { threshold: 0.1 })
  // 只在视口内运行；减少动效时只有指针交互期间才跑
  const active = inView && (hover || !reduced)

  useRaf((dt, t) => {
    const n = sim.current.length
    sim.current.forEach((st, i) => {
      let ts = 1, ty = 0, tr = 0, k = 0
      if (px.current !== null) {
        const d = (px.current - (i + 0.5) / n) * n
        k = Math.exp(-(d * d) / 2.4)
        if (mode === 'lens') { ts = 1 + 0.6 * k; ty = -10 * k }
        else { ty = -30 * k; tr = Math.sign(d) * k * -14 }
      } else {
        ts = 1 + 0.1 * Math.sin(t / 360 - i * 0.8)
        ty = 7 * Math.sin(t / 420 - i * 0.7)
      }
      if (reduced) { st.s = ts; st.y = ty; st.r = tr }
      else {
        ;[st.s, st.vs] = springStep(st.s, st.vs, ts, dt, 260, 18)
        ;[st.y, st.vy] = springStep(st.y, st.vy, ty, dt, 260, 18)
        ;[st.r, st.vr] = springStep(st.r, st.vr, tr, dt, 260, 18)
      }
      const el = spans.current[i]
      if (el) {
        el.style.transform = `translateY(${st.y.toFixed(2)}px) rotate(${st.r.toFixed(2)}deg) scale(${st.s.toFixed(3)})`
        el.style.color = k > 0.55 ? 'var(--primary)' : ''
      }
    })
  }, active)

  // 减少动效且无交互时：回到静止的标准排版
  useEffect(() => {
    if (!reduced || hover) return
    sim.current.forEach(st => { st.s = 1; st.y = 0; st.r = 0; st.vs = st.vy = st.vr = 0 })
    spans.current.forEach(el => { if (el) { el.style.transform = ''; el.style.color = '' } })
  }, [reduced, hover])

  const setFromClient = (clientX: number) => {
    const r = wordRef.current?.getBoundingClientRect()
    if (r) px.current = (clientX - r.left) / r.width
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const step = 1 / KINETIC_WORD.length
    px.current = clamp((px.current ?? 0.5) + (e.key === 'ArrowLeft' ? -step : step), 0, 1)
  }

  return (
    <div ref={rootRef} className="absolute inset-0 flex flex-col gap-2 p-3" style={BODY}>
      <div className="flex shrink-0 items-center gap-1 pr-24">
        <Btn active={mode === 'lens'} onClick={() => setMode('lens')}>放大镜</Btn>
        <Btn active={mode === 'lift'} onClick={() => setMode('lift')}>跃起</Btn>
      </div>
      <div
        tabIndex={0}
        aria-label="动态字体舞台，左右方向键移动焦点字母"
        className="flex min-h-0 flex-1 cursor-crosshair flex-col items-center justify-center rounded-lg"
        style={{ touchAction: 'pan-y' }}
        onPointerEnter={e => { setHover(true); setFromClient(e.clientX) }}
        onPointerMove={e => setFromClient(e.clientX)}
        onPointerLeave={() => { px.current = null; setHover(false) }}
        onFocus={() => { px.current = 0.5; setHover(true) }}
        onBlur={() => { px.current = null; setHover(false) }}
        onKeyDown={onKeyDown}
      >
        <div ref={wordRef} className="sr-h flex text-[44px] leading-none text-foreground" aria-label="KINETIC">
          {KINETIC_WORD.map((c, i) => (
            <span
              key={i}
              ref={el => { spans.current[i] = el }}
              aria-hidden
              className="inline-block origin-bottom px-[1px] will-change-transform"
            >
              {c}
            </span>
          ))}
        </div>
        <p className="mt-3 text-[12px] text-muted-foreground">字随指针起舞 · Motion carries meaning</p>
      </div>
      <Tip>悬停并左右移动指针，字母按距离缩放 / 跃起</Tip>
    </div>
  )
}

/* ============================== 2. 打字机效果 Typewriter ============================== */

const TW_TEXT = '> 你好，我是打字机。\n> Typing one glyph at a time…\n> 标点处会停顿，像真人一样。'

function Typewriter({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const inView = useInView(rootRef, { threshold: 0.3, once: true })
  const [idx, setIdx] = useState(0)
  const [fast, setFast] = useState(false)
  const total = TW_TEXT.length
  const shownLen = reduced ? total : idx
  const done = shownLen >= total

  // 逐字定时器：只在入视口后、未完成时运行；标点与换行处加长停顿
  useEffect(() => {
    if (reduced || !inView || idx >= total) return
    const prev = idx > 0 ? TW_TEXT[idx - 1] : ''
    const base = fast ? 26 : 68
    const delay = prev === '\n' ? base * 6 : '，。,.…'.includes(prev) && prev !== '' ? base * 5 : base * (0.6 + Math.random() * 0.8)
    const id = window.setTimeout(() => setIdx(i => i + 1), delay)
    return () => window.clearTimeout(id)
  }, [idx, inView, reduced, fast, total])

  return (
    <div ref={rootRef} className={`absolute inset-0 flex flex-col gap-2 p-3 ${reduced ? 'c6-still' : ''}`} style={BODY}>
      <div className="flex shrink-0 items-center gap-1 pr-24">
        <Btn active={!fast} onClick={() => setFast(false)}>慢</Btn>
        <Btn active={fast} onClick={() => setFast(true)}>快</Btn>
        <Btn label="重播打字机" onClick={() => setIdx(0)}>重播</Btn>
        <span className="ml-1 truncate text-[11px] tabular-nums text-muted-foreground" style={MONO}>{shownLen}/{total}</span>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden rounded-lg border border-border bg-surface-sunken p-3">
        <p className="whitespace-pre-wrap break-words text-[13px] leading-[22px] text-foreground" style={MONO} aria-label={TW_TEXT}>
          <span aria-hidden>{TW_TEXT.slice(0, shownLen)}</span>
          <span
            aria-hidden
            className={`ml-px inline-block h-[1.1em] w-[0.5em] translate-y-[0.18em] bg-primary ${done ? 'c6-caret' : ''}`}
          />
        </p>
      </div>
      <Tip>切换速度或点「重播」，观察标点处的停顿</Tip>
    </div>
  )
}

/* ============================== 3. 文字乱码 Text Scramble ============================== */

const SCRAMBLE_WORDS = ['DESIGN', '设计系统', 'TOKENS', '字体排印', 'SIGNAL']
const GLYPHS_LATIN = '!<>-_\\/[]{}=+*^?#ABCDEFXYZ0123456789'
const GLYPHS_CJK = '字形码乱序排印设计系统光影动效网格'
const isCjk = (s: string) => /[一-鿿]/.test(s)
const randGlyph = (cjk: boolean) => {
  const set = cjk ? GLYPHS_CJK : GLYPHS_LATIN
  return set[Math.floor(Math.random() * set.length)]
}

interface ScrambleSlot { from: string; to: string; start: number; end: number; glyph: string }
interface ScrambleChar { c: string; done: boolean }

function TextScramble({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const inView = useInView(rootRef, { threshold: 0.3 })
  const [wi, setWi] = useState(0)
  const [chars, setChars] = useState<ScrambleChar[]>([])
  const [running, setRunning] = useState(false)
  const queue = useRef<ScrambleSlot[]>([])
  const frame = useRef(0)
  const current = useRef('')
  const started = useRef(false)

  const scrambleTo = useCallback((next: string) => {
    if (reduced) {
      current.current = next
      setChars([...next].map(c => ({ c, done: true })))
      return
    }
    const from = [...current.current]
    const to = [...next]
    const len = Math.max(from.length, to.length)
    queue.current = Array.from({ length: len }, (_, i) => {
      const start = Math.floor(Math.random() * 12)
      return { from: from[i] ?? '', to: to[i] ?? '', start, end: start + 10 + Math.floor(Math.random() * 22), glyph: '' }
    })
    frame.current = 0
    current.current = next
    setRunning(true)
  }, [reduced])

  // 首次进入视口：从空白解码出第一个词
  useEffect(() => {
    if (inView && !started.current) { started.current = true; scrambleTo(SCRAMBLE_WORDS[0]) }
  }, [inView, scrambleTo])

  // 仅在解码过程中运行 rAF
  useRaf(() => {
    frame.current += 1
    let complete = 0
    const out = queue.current.map<ScrambleChar>(q => {
      if (frame.current >= q.end) { complete += 1; return { c: q.to, done: true } }
      if (frame.current >= q.start) {
        if (!q.glyph || Math.random() < 0.28) q.glyph = randGlyph(isCjk(q.to || q.from))
        return { c: q.glyph, done: false }
      }
      return { c: q.from, done: false }
    })
    setChars(out)
    if (complete === queue.current.length) setRunning(false)
  }, running)

  const next = () => {
    const n = (wi + 1) % SCRAMBLE_WORDS.length
    setWi(n)
    scrambleTo(SCRAMBLE_WORDS[n])
  }

  return (
    <div ref={rootRef} className="absolute inset-0 flex flex-col gap-2 p-3" style={BODY}>
      <div className="flex shrink-0 items-center gap-2 pr-24 text-[11px] text-muted-foreground" style={MONO}>
        <span>decode {wi + 1}/{SCRAMBLE_WORDS.length}</span>
        <span className={running ? 'text-primary' : ''}>{running ? 'SCRAMBLING…' : 'RESOLVED'}</span>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <button
          type="button"
          aria-label={`文字乱码：${SCRAMBLE_WORDS[wi]}，点击切换下一个词`}
          // 仅鼠标悬停触发；触控的 pointerenter 紧随 click，避免一次轻触连跳两个词
          onPointerEnter={e => { if (e.pointerType === 'mouse' && !running) next() }}
          onClick={next}
          className="min-h-14 min-w-40 rounded-lg px-3 py-2 text-[38px] leading-none tracking-wider text-foreground hover:bg-muted"
          style={MONO}
        >
          <span aria-hidden>
            {chars.map((ch, i) => ch.c === '' ? null : (
              <span key={i} className={ch.done ? '' : 'text-primary opacity-70'}>{ch.c === ' ' ? ' ' : ch.c}</span>
            ))}
          </span>
        </button>
      </div>
      <Tip>悬停或点击文字，乱码逐位解码为下一个词</Tip>
    </div>
  )
}

/* ============================== 4. 渐变文字 Gradient Text ============================== */

const GRAD_SETS = [
  { name: '极光', stops: ['var(--chart-1)', 'var(--chart-3)', 'var(--chart-5)'] },
  { name: '品牌', stops: ['var(--primary)', 'var(--brand)', 'var(--chart-2)'] },
  { name: '暖调', stops: ['var(--chart-4)', 'var(--chart-6)', 'var(--chart-8)'] }
]

function GradientText({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const inView = useInView(rootRef, { threshold: 0.1 })
  const [angle, setAngle] = useState(120)
  const [set, setSet] = useState(0)
  const [flow, setFlow] = useState(true)
  const [a, b, c] = GRAD_SETS[set].stops
  const fill: CSSProperties = {
    backgroundImage: `linear-gradient(${angle}deg, ${a}, ${b}, ${c}, ${a})`,
    backgroundSize: '300% 300%',
    backgroundPosition: '50% 50%',
    backgroundClip: 'text',
    WebkitBackgroundClip: 'text',
    color: 'transparent',
    WebkitTextFillColor: 'transparent',
    animationPlayState: inView ? 'running' : 'paused'
  }
  const flowCls = flow && !reduced ? 'c6-flow' : ''

  return (
    <div ref={rootRef} className="absolute inset-0 flex flex-col gap-2 p-3" style={BODY}>
      <div className="flex shrink-0 items-center gap-1 pr-24">
        {GRAD_SETS.map((g, i) => <Btn key={g.name} active={set === i} onClick={() => setSet(i)}>{g.name}</Btn>)}
      </div>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
        <span className={`sr-h block pb-1 text-[46px] leading-none ${flowCls}`} style={fill}>Gradient</span>
        <span className={`sr-h block pb-1 text-[28px] leading-tight ${flowCls}`} style={fill}>渐变文字</span>
      </div>
      <div className="flex shrink-0 items-center gap-2 text-[11px] text-muted-foreground" style={MONO}>
        <span>angle</span>
        <Slider label="渐变角度" value={angle} min={0} max={360} step={5} onChange={setAngle} />
        <span className="w-9 text-right tabular-nums text-foreground">{angle}°</span>
        <Btn active={flow} label="切换渐变流动" onClick={() => setFlow(f => !f)}>流动</Btn>
      </div>
      <Tip>拖动滑块旋转渐变角度，切换色带或流动</Tip>
    </div>
  )
}

/* ============================== 5. 文字显现 Text Mask Reveal ============================== */

const REVEAL_LINES = ['Reveal the', 'story, line', '逐行显现。']

function TextMaskReveal({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const inView = useInView(rootRef, { threshold: 0.4, once: true })
  const [p, setP] = useState(reduced ? 1 : 0)
  const pRef = useRef(p)
  const [playing, setPlaying] = useState(false)
  const [mode, setMode] = useState<'rise' | 'wipe'>('rise')

  // 首次入视口自动播放一次
  useEffect(() => { if (inView && !reduced && pRef.current === 0) setPlaying(true) }, [inView, reduced])

  useRaf(dt => {
    const n = Math.min(1, pRef.current + dt / 1600)
    pRef.current = n
    setP(n)
    if (n >= 1) setPlaying(false)
  }, playing && !reduced)

  const scrub = (v: number) => { setPlaying(false); pRef.current = v; setP(v) }
  const replay = () => {
    if (reduced) { scrub(1); return }
    pRef.current = 0
    setP(0)
    setPlaying(true)
  }

  return (
    <div ref={rootRef} className="absolute inset-0 flex flex-col gap-2 p-3" style={BODY}>
      <div className="flex shrink-0 items-center gap-1 pr-24">
        <Btn active={mode === 'rise'} onClick={() => setMode('rise')}>上移遮罩</Btn>
        <Btn active={mode === 'wipe'} onClick={() => setMode('wipe')}>擦除遮罩</Btn>
      </div>
      <div className="flex min-h-0 flex-1 flex-col justify-center" aria-label={REVEAL_LINES.join(' ')}>
        {REVEAL_LINES.map((line, i) => {
          const lp = easeOutCubic(clamp((p - i * 0.2) / 0.6, 0, 1))
          return (
            <div key={i} aria-hidden className="sr-h overflow-hidden pb-1 text-[25px] leading-[1.1] text-foreground">
              {mode === 'rise' ? (
                <span
                  className="block origin-bottom-left"
                  style={{ transform: `translateY(${((1 - lp) * 110).toFixed(2)}%) skewY(${((1 - lp) * 6).toFixed(2)}deg)` }}
                >
                  {line}
                </span>
              ) : (
                <span className="relative inline-block">
                  <span className="block" style={{ clipPath: `inset(0 ${((1 - lp) * 100).toFixed(2)}% 0 0)` }}>{line}</span>
                  {lp > 0 && lp < 1 && (
                    <span className="absolute inset-y-0 w-[3px] rounded-full bg-primary" style={{ left: `${(lp * 100).toFixed(2)}%` }} />
                  )}
                </span>
              )}
            </div>
          )
        })}
      </div>
      <div className="flex shrink-0 items-center gap-2 text-[11px] text-muted-foreground" style={MONO}>
        <span>progress</span>
        <Slider label="揭示进度" value={Math.round(p * 100)} min={0} max={100} step={1} onChange={v => scrub(v / 100)} />
        <span className="w-9 text-right tabular-nums text-foreground">{Math.round(p * 100)}%</span>
        <Btn label="重播文字显现" onClick={replay}>重播</Btn>
      </div>
      <Tip>拖动进度条逐帧刷洗遮罩，或点「重播」</Tip>
    </div>
  )
}

/* ============================== 6. 文字跑马灯 Marquee ============================== */

const MQ_A = ['Typography', '字体排印', 'Kerning', '字距', 'Leading', '行高']
const MQ_B = ['Serif', '衬线', 'Sans', '无衬线', 'Mono', '等宽', 'Display', '展示体']
const MQ_SPEEDS = [{ name: '慢', dur: 30 }, { name: '中', dur: 18 }, { name: '快', dur: 9 }]
const MQ_MASK = 'linear-gradient(90deg, transparent, var(--foreground) 12%, var(--foreground) 88%, transparent)'

function Marquee({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const inView = useInView(rootRef, { threshold: 0.05 })
  const [rev, setRev] = useState(false)
  const [speed, setSpeed] = useState(1)

  // 一行：内容复制两份，transform 从 0 → -50% 实现无缝循环；减少动效时改为可横向滚动的静态行
  const row = (words: string[], back: boolean, cls: string, sep: string) => {
    const group = (key: string, hidden: boolean) => (
      <div key={key} aria-hidden={hidden} className="flex shrink-0 items-center gap-4 pr-4">
        {[...words, ...words].map((w, i) => (
          <span key={i} className="flex shrink-0 items-center gap-4 whitespace-nowrap">
            {w}<span className="text-primary">{sep}</span>
          </span>
        ))}
      </div>
    )
    return (
      <div
        tabIndex={0}
        aria-label={`跑马灯：${words.join(' ')}`}
        className={`c6-marquee rounded-md py-1 ${reduced ? 'overflow-x-auto' : 'overflow-hidden'}`}
        style={{ maskImage: MQ_MASK, WebkitMaskImage: MQ_MASK }}
      >
        <div
          className={`flex w-max ${cls} ${reduced ? '' : 'c6-track'} ${back !== rev ? 'c6-rev' : ''} ${inView ? '' : 'c6-paused'}`}
          style={{ '--c6-dur': `${MQ_SPEEDS[speed].dur}s` } as CSSProperties}
        >
          {group('a', false)}
          {!reduced && group('b', true)}
        </div>
      </div>
    )
  }

  return (
    <div ref={rootRef} className="absolute inset-0 flex flex-col gap-2 p-3" style={BODY}>
      <div className="flex shrink-0 items-center gap-1 pr-24">
        {MQ_SPEEDS.map((s, i) => <Btn key={s.name} active={speed === i} onClick={() => setSpeed(i)}>{s.name}</Btn>)}
        <span className="w-1" />
        <Btn active={rev} label="切换跑马灯方向" onClick={() => setRev(r => !r)}>反向</Btn>
      </div>
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-2">
        {row(MQ_A, false, 'sr-h text-[30px] leading-tight text-foreground', '✦')}
        {row(MQ_B, true, 'text-[17px] leading-tight text-muted-foreground', '/')}
      </div>
      <Tip>{reduced ? '已停用自动滚动：在行内横向滚动浏览' : '悬停任一行即暂停，切换速度或方向'}</Tip>
    </div>
  )
}

/* ============================== 7. 数字递增动画 Count-Up ============================== */

const CU_SETS = [[128400, 37.6, 9280], [86210, 52.3, 15640], [342900, 18.9, 4120]]
const CU_META = [
  { label: '月活跃用户', pre: '', suf: '', fmt: new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 }) },
  { label: '转化率', pre: '', suf: '%', fmt: new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) },
  { label: '今日营收', pre: '¥', suf: '', fmt: new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 }) }
]
const CU_DUR = 1600
const CU_STAGGER = 140

function CountUp({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const inView = useInView(rootRef, { threshold: 0.3 })
  const [vals, setVals] = useState<number[]>(() => CU_SETS[0].map(() => 0))
  const valsRef = useRef(vals)
  const [setIdx, setSetIdx] = useState(0)
  const [prevIdx, setPrevIdx] = useState<number | null>(null)
  const [running, setRunning] = useState(false)
  const anim = useRef({ from: [0, 0, 0], to: CU_SETS[0], t: 0 })
  const started = useRef(false)

  const apply = (v: number[]) => { valsRef.current = v; setVals(v) }
  const start = useCallback((from: number[], to: number[]) => {
    if (reduced) { valsRef.current = to; setVals(to); return }
    anim.current = { from, to, t: 0 }
    setRunning(true)
  }, [reduced])

  useEffect(() => {
    if (inView && !started.current) { started.current = true; start([0, 0, 0], CU_SETS[0]) }
  }, [inView, start])

  // 仅在递增进行中且在视口内运行
  useRaf(dt => {
    const a = anim.current
    a.t += dt
    let finished = true
    const next = a.to.map((to, i) => {
      const k = clamp((a.t - i * CU_STAGGER) / CU_DUR, 0, 1)
      if (k < 1) finished = false
      return a.from[i] + (to - a.from[i]) * easeOutExpo(k)
    })
    apply(next)
    if (finished) setRunning(false)
  }, running && inView)

  const replay = () => { setPrevIdx(null); start([0, 0, 0], CU_SETS[setIdx]) }
  const shuffle = () => {
    const n = (setIdx + 1) % CU_SETS.length
    setPrevIdx(setIdx)
    setSetIdx(n)
    start(valsRef.current, CU_SETS[n])
  }
  const show = (i: number) => `${CU_META[i].pre}${CU_META[i].fmt.format(vals[i])}${CU_META[i].suf}`
  const trend = (i: number) => {
    if (prevIdx === null) return null
    const up = CU_SETS[setIdx][i] >= CU_SETS[prevIdx][i]
    return <span className={`text-[11px] ${up ? 'text-success' : 'text-destructive'}`}>{up ? '▲' : '▼'}</span>
  }

  return (
    <div ref={rootRef} className="absolute inset-0 flex flex-col gap-2 p-3" style={BODY}>
      <div className="flex shrink-0 items-start pr-24">
        <div className="min-w-0">
          <p className="text-[11px] text-muted-foreground">{CU_META[0].label} {trend(0)}</p>
          <p className="sr-num truncate text-[34px] leading-none text-foreground">{show(0)}</p>
        </div>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-2 content-center gap-2">
        {[1, 2].map(i => (
          <div key={i} className="min-w-0 rounded-lg border border-border bg-card p-2 shadow-sm">
            <p className="text-[11px] text-muted-foreground">{CU_META[i].label} {trend(i)}</p>
            <p className="sr-num truncate text-[22px] leading-tight text-foreground">{show(i)}</p>
          </div>
        ))}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Btn label="重播数字递增" onClick={replay}>重播</Btn>
        <Btn label="换一组数据" onClick={shuffle}>换一组</Btn>
        <span className="ml-1 truncate text-[11px] text-muted-foreground">tabular-nums 等宽不抖动</span>
      </div>
      <Tip>点「换一组」从当前值滚动到新值</Tip>
    </div>
  )
}

/* ============================== 8. 可变字体动画 Variable Font Animation ============================== */

const VF_WORD = 'Weight'.split('')
const VF_FAMILY = 'system-ui, -apple-system, "Segoe UI Variable Display", "Segoe UI", sans-serif'

function VariableFont({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const wordRef = useRef<HTMLDivElement>(null)
  const inView = useInView(rootRef, { threshold: 0.1 })
  const [base, setBase] = useState(300)
  const [px, setPx] = useState<number | null>(null)
  const [breathe, setBreathe] = useState(false)
  const [phase, setPhase] = useState(0)

  // 呼吸模式：仅开关打开、在视口内、非减少动效时运行
  useRaf(dt => setPhase(ph => ph + dt / 1000), breathe && inView && !reduced)
  const breatheW = breathe && !reduced ? 500 + 400 * Math.sin(phase * 2) : null
  const baseW = breatheW ?? base

  const weights = VF_WORD.map((_, i) => {
    if (px === null) return baseW
    const d = (px - (i + 0.5) / VF_WORD.length) * VF_WORD.length
    return Math.round(baseW + (900 - baseW) * Math.exp(-(d * d) / 1.8))
  })
  const avg = Math.round(weights.reduce((s, w) => s + w, 0) / weights.length)
  const trans = reduced ? 'none' : 'font-weight 140ms ease-out, font-variation-settings 140ms ease-out'

  const setFromClient = (clientX: number) => {
    const r = wordRef.current?.getBoundingClientRect()
    if (r) setPx((clientX - r.left) / r.width)
  }

  return (
    <div ref={rootRef} className="absolute inset-0 flex flex-col gap-2 p-3" style={BODY}>
      <div className="flex shrink-0 items-center pr-24">
        <span className="truncate text-[10px] text-muted-foreground" style={MONO}>"wght" {avg}</span>
      </div>
      <div
        className="flex min-h-0 flex-1 cursor-ew-resize flex-col items-center justify-center"
        style={{ touchAction: 'pan-y' }}
        onPointerMove={e => setFromClient(e.clientX)}
        onPointerLeave={() => setPx(null)}
      >
        <div ref={wordRef} className="flex text-[50px] leading-none text-foreground" style={{ fontFamily: VF_FAMILY }} aria-label="Weight">
          {VF_WORD.map((c, i) => (
            <span
              key={i}
              aria-hidden
              style={{ fontWeight: weights[i], fontVariationSettings: `"wght" ${weights[i]}`, transition: trans, color: weights[i] > 750 ? 'var(--primary)' : undefined }}
            >
              {c}
            </span>
          ))}
        </div>
        <p className="mt-1 text-[16px] text-muted-foreground" style={{ fontFamily: VF_FAMILY, fontWeight: baseW, transition: trans }}>可变字重 Aa 0123</p>
      </div>
      <div className="flex shrink-0 items-center gap-2 text-[11px] text-muted-foreground" style={MONO}>
        <span>wght</span>
        <Slider label="字重 wght" value={base} min={100} max={900} step={10} onChange={v => { setBreathe(false); setBase(v) }} />
        <span className="w-8 text-right tabular-nums text-foreground">{base}</span>
        <Btn active={breathe} label="切换字重呼吸动画" onClick={() => setBreathe(b => !b)}>呼吸</Btn>
      </div>
      <Tip>拖动滑块连续调字重；悬停单词让指针附近变粗</Tip>
    </div>
  )
}

/* ============================== 9. 文字描边 Text Stroke ============================== */

function TextStroke({ reduced }: DemoProps) {
  const [w, setW] = useState(1.5)
  const [fill, setFill] = useState(0)
  const [tracking, setTracking] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)

  const setFromClient = (clientX: number) => {
    const r = boxRef.current?.getBoundingClientRect()
    if (r) setFill(clamp(((clientX - r.left) / r.width) * 100, 0, 100))
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    setFill(f => clamp(f + (e.key === 'ArrowLeft' ? -10 : 10), 0, 100))
  }
  // 跟随指针时短过渡，进出时较长过渡；减少动效时瞬时
  const clipTrans = reduced ? 'none' : `clip-path ${tracking ? 90 : 420}ms cubic-bezier(0.2, 0, 0, 1)`
  const stroke = `${w}px var(--foreground)`
  const lines = ['OUTLINE', '描边字']
  const lineCls = ['text-[44px] leading-none', 'text-[34px] leading-tight']

  return (
    <div className="absolute inset-0 flex flex-col gap-2 p-3" style={BODY}>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div
          ref={boxRef}
          tabIndex={0}
          aria-label="描边文字，悬停或用左右方向键填充"
          className="sr-h relative cursor-col-resize select-none rounded-md px-1 text-center"
          style={{ touchAction: 'pan-y' }}
          onPointerEnter={e => { setTracking(true); setFromClient(e.clientX) }}
          onPointerMove={e => setFromClient(e.clientX)}
          onPointerLeave={() => { setTracking(false); setFill(0) }}
          onFocus={() => setFill(100)}
          onBlur={() => setFill(0)}
          onKeyDown={onKeyDown}
        >
          {/* 底层：透明填充 + 描边 */}
          <div aria-hidden style={{ color: 'transparent', WebkitTextFillColor: 'transparent', WebkitTextStroke: stroke }}>
            {lines.map((l, i) => <span key={l} className={`block ${lineCls[i]}`}>{l}</span>)}
          </div>
          {/* 顶层：实心填充，用 clip-path 从左向右揭示 */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 px-1"
            style={{
              color: 'var(--primary)',
              WebkitTextStroke: `${w}px var(--primary)`,
              clipPath: `inset(0 ${(100 - fill).toFixed(2)}% 0 0)`,
              transition: clipTrans
            }}
          >
            {lines.map((l, i) => <span key={l} className={`block ${lineCls[i]}`}>{l}</span>)}
          </div>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 text-[11px] text-muted-foreground" style={MONO}>
        <span>stroke</span>
        <Slider label="描边宽度" value={w} min={0.5} max={3} step={0.25} onChange={setW} />
        <span className="w-10 text-right tabular-nums text-foreground">{w.toFixed(2)}px</span>
      </div>
      <Tip>悬停文字从左到右填色；拖动滑块调描边粗细</Tip>
    </div>
  )
}

/* ============================== 10. 故障效果 Glitch ============================== */

function Glitch({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const inView = useInView(rootRef, { threshold: 0.3 })
  const [hover, setHover] = useState(false)
  const [burst, setBurst] = useState(false)
  const [amp, setAmp] = useState(2)
  const [auto, setAuto] = useState(false)
  const seen = useRef(false)
  const on = hover || burst

  // 单次爆发 650ms 后自动熄灭
  useEffect(() => {
    if (!burst) return
    const id = window.setTimeout(() => setBurst(false), 650)
    return () => window.clearTimeout(id)
  }, [burst])

  // 首次入视口闪一次，提示效果
  useEffect(() => { if (inView && !seen.current) { seen.current = true; setBurst(true) } }, [inView])

  // 自动脉冲：开关打开 + 在视口内 + 非减少动效
  useEffect(() => {
    if (!auto || !inView || reduced) return
    const id = window.setInterval(() => setBurst(true), 2200)
    return () => window.clearInterval(id)
  }, [auto, inView, reduced])

  const ampStyle = { '--c6-amp': amp } as CSSProperties

  return (
    <div ref={rootRef} className={`absolute inset-0 flex flex-col gap-2 p-3 ${reduced ? 'c6-still' : ''}`} style={BODY}>
      <div className="flex shrink-0 items-center gap-1 pr-24">
        <span className={`text-[11px] ${on ? 'text-destructive' : 'text-muted-foreground'}`} style={MONO}>
          {on ? 'SIGNAL LOST' : 'SIGNAL OK'}
        </span>
        <span className="w-1" />
        <Btn label="触发一次故障" onClick={() => setBurst(true)}>触发</Btn>
      </div>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1">
        <button
          type="button"
          data-text="GLITCH"
          aria-label="故障文字，悬停或点击触发"
          className={`c6-glitch sr-h rounded-md px-2 text-center text-[48px] leading-none text-foreground ${on ? 'c6-glitch-on' : ''}`}
          style={ampStyle}
          onPointerEnter={() => setHover(true)}
          onPointerLeave={() => setHover(false)}
          onFocus={() => setHover(true)}
          onBlur={() => setHover(false)}
          onClick={() => setBurst(true)}
        >
          GLITCH
        </button>
        <span
          data-text="信号故障 · ERR_0x1F"
          aria-hidden
          className={`c6-glitch inline-block text-center text-[13px] text-muted-foreground ${on ? 'c6-glitch-on' : ''}`}
          style={{ ...MONO, ...ampStyle }}
        >
          信号故障 · ERR_0x1F
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-2 text-[11px] text-muted-foreground" style={MONO}>
        <span>amp</span>
        <Slider label="故障强度" value={amp} min={1} max={4} step={0.5} onChange={setAmp} />
        <span className="w-6 text-right tabular-nums text-foreground">{amp}</span>
        <Btn active={auto} label="切换自动故障脉冲" onClick={() => setAuto(a => !a)}>自动脉冲</Btn>
      </div>
      <Tip>悬停或点击文字触发色散切片，拖动调强度</Tip>
    </div>
  )
}

/* ============================== 注册表 ============================== */

export const DEMOS_CAT6: DemoMap = {
  'kinetic-type': KineticType,
  'typewriter': Typewriter,
  'text-scramble': TextScramble,
  'gradient-text': GradientText,
  'text-mask-reveal': TextMaskReveal,
  'marquee': Marquee,
  'count-up': CountUp,
  'variable-font': VariableFont,
  'text-stroke': TextStroke,
  'glitch': Glitch
}
