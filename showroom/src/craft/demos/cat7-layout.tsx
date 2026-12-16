import {
  useEffect, useLayoutEffect, useRef, useState,
  type CSSProperties, type FormEvent, type KeyboardEvent, type PointerEvent as RPointerEvent, type ReactNode, type RefObject
} from 'react'
import {
  ArrowRight, Calendar, Camera, Check, ChevronLeft, ChevronRight, ChevronUp, Coffee, Compass, FileText, Folder, GripVertical,
  House, Inbox, MapPin, Menu, MessageCircle, Mic, Music, Pause, Play, Plus, Settings, SkipForward, Star, X
} from 'lucide-react'
import type { DemoMap, DemoProps } from '../types'
import { springStep, useInView, useRaf } from '../kit'
import './cat7-layout.css'

// 布局 · Layout：11 个舞台内缩微可交互 Demo
// 所有覆盖层（遮罩、抽屉、面板、灯箱）均 absolute 限制在舞台内；颜色全部来自主题 Token

/* ============================== 文件内小工具 ============================== */

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const HEAD: CSSProperties = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)' as CSSProperties['fontWeight'] }
const MONO: CSSProperties = { fontFamily: 'var(--typo-mono)' }
const BODY: CSSProperties = { fontFamily: 'var(--typo-body)' }

/** 第 n 个图表色与卡片色混合（n 从 0 起，循环 8 色） */
const tint = (n: number, k = 80) => `color-mix(in oklch, var(--chart-${(((n % 8) + 8) % 8) + 1}) ${k}%, var(--card))`
/** 色块渐变（瀑布流 / 网格卡片） */
const tileBg = (n: number) => `linear-gradient(150deg, ${tint(n, 82)}, ${tint(n + 3, 52)})`
/** 高光描边：仅高光允许 white 混色 */
const GLOSS = 'inset 0 1px 0 color-mix(in oklch, white 32%, transparent)'

/** 元素内容尺寸（ResizeObserver） */
function useSize<T extends HTMLElement>(ref: RefObject<T | null>) {
  const [s, setS] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect
      setS(p => (p.w === width && p.h === height ? p : { w: width, h: height }))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return s
}

/** 舞台内一行极小提示 */
function Tip({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`pointer-events-none shrink-0 truncate text-center text-[11px] leading-4 text-muted-foreground ${className}`}>{children}</p>
}

/** 悬浮在内容之上的提示胶囊（叠在彩色背景上也清晰） */
function FloatTip({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <p className={`pointer-events-none absolute z-20 flex justify-center ${className}`}>
      <span className="max-w-full truncate rounded-full bg-background/85 px-2 text-[11px] leading-4 text-muted-foreground shadow-sm backdrop-blur-sm">{children}</span>
    </p>
  )
}

/** 极小按钮：active 时为主色实心 */
function Btn({ children, onClick, active, label, disabled }: { children: ReactNode; onClick: () => void; active?: boolean; label?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-md border border-border px-1.5 text-[11px] leading-5 transition-colors disabled:opacity-40 ${
        active ? 'bg-primary text-primary-foreground' : 'bg-card text-foreground hover:bg-muted'
      }`}
    >
      {children}
    </button>
  )
}

/** 分段选择器 */
function Seg<T extends string | number>({ items, value, onChange, label }: { items: readonly { v: T; t: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex shrink-0 rounded-md border border-border bg-card p-0.5">
      {items.map(it => (
        <button
          key={String(it.v)}
          type="button"
          aria-pressed={it.v === value}
          onClick={() => onChange(it.v)}
          className={`rounded-[calc(var(--radius)*0.5)] px-1.5 text-[11px] leading-[18px] transition-colors ${
            it.v === value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {it.t}
        </button>
      ))}
    </div>
  )
}

/** 骨架线条 */
function Bar({ w, className = '' }: { w: string; className?: string }) {
  return <span className={`block h-1.5 rounded-full bg-muted ${className}`} style={{ width: w }} />
}

/* ============================== 1. 瀑布流 Masonry ============================== */

interface MCard { id: number; h: number }
const mHeight = (id: number) => 26 + ((id * 7 + 3) % 5) * 11
const M_GAP = 6

function Masonry({ reduced }: DemoProps) {
  const [cols, setCols] = useState(3)
  const [cards, setCards] = useState<MCard[]>(() => Array.from({ length: 9 }, (_, i) => ({ id: i, h: mHeight(i) })))
  const [fresh, setFresh] = useState<number | null>(null)
  const nextId = useRef(9)
  const boxRef = useRef<HTMLDivElement>(null)
  const { w } = useSize(boxRef)

  // 最短列优先放置：逐张找当前最矮的一列
  const colW = w > 0 ? (w - M_GAP * (cols - 1)) / cols : 0
  const colH = new Array<number>(cols).fill(0)
  const placed = cards.map(c => {
    let k = 0
    for (let j = 1; j < cols; j++) if (colH[j] < colH[k] - 0.5) k = j
    const p = { ...c, x: k * (colW + M_GAP), y: colH[k] }
    colH[k] += c.h + M_GAP
    return p
  })
  const total = Math.max(0, Math.max(...colH) - M_GAP)

  // 新卡片若落在可视区外，滚动框内显示它
  const freshPos = placed.find(c => c.id === fresh)
  const freshBottom = freshPos ? freshPos.y + freshPos.h : -1
  useEffect(() => {
    const box = boxRef.current
    if (!box || freshBottom < 0) return
    if (freshBottom > box.scrollTop + box.clientHeight) box.scrollTo({ top: freshBottom - box.clientHeight + 2, behavior: reduced ? 'auto' : 'smooth' })
  }, [fresh, freshBottom, reduced])

  const add = () => {
    if (cards.length >= 16) return
    const id = nextId.current++
    setCards(cs => [...cs, { id, h: mHeight(id) }])
    setFresh(id)
  }
  const remove = (id: number) => setCards(cs => (cs.length <= 1 ? cs : cs.filter(c => c.id !== id)))
  const ease = reduced ? undefined : 'transform 320ms cubic-bezier(.2,.8,.2,1), width 320ms cubic-bezier(.2,.8,.2,1)'

  return (
    <div className="absolute inset-0 flex flex-col gap-1.5 p-2" style={BODY}>
      <div className="flex items-center gap-1.5 pr-24">
        <Seg label="列数" items={[{ v: 2, t: '2 列' }, { v: 3, t: '3 列' }, { v: 4, t: '4 列' }]} value={cols} onChange={setCols} />
        <Btn onClick={add} label="添加卡片" disabled={cards.length >= 16}><Plus className="size-3" />卡片</Btn>
      </div>
      <div ref={boxRef} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-md">
        <div className="relative" style={{ height: total }}>
          {colW > 0 && placed.map(c => (
            <button
              key={c.id}
              type="button"
              aria-label={`移除卡片 ${c.id + 1}`}
              onClick={() => remove(c.id)}
              className="group absolute top-0 left-0 rounded-md"
              style={{ width: colW, height: c.h, transform: `translate(${c.x}px, ${c.y}px)`, transition: ease }}
            >
              <span
                className={`flex h-full w-full items-start justify-between rounded-md p-1 shadow-sm ${c.id === fresh ? 'c7-pop' : ''}`}
                style={{ background: tileBg(c.id), boxShadow: GLOSS }}
              >
                <span className="rounded-sm bg-background/75 px-1 text-[10px] leading-4 text-foreground" style={MONO}>{c.id + 1}</span>
                <X className="size-3 text-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
              </span>
            </button>
          ))}
        </div>
      </div>
      <Tip>切列数 · 点「+卡片」追加 · 点卡片删除，其余自动补位</Tip>
    </div>
  )
}

/* ============================== 2. 分屏 Split Screen ============================== */

function SplitScreen({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [r, setR] = useState(0.5)
  const [drag, setDrag] = useState(false)
  const set = (v: number) => setR(clamp(v, 0.2, 0.8))
  const fromX = (x: number) => {
    const el = rootRef.current
    if (!el) return
    const b = el.getBoundingClientRect()
    set((x - b.left) / b.width)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const next: Record<string, number> = { ArrowLeft: r - 0.05, ArrowRight: r + 0.05, Home: 0.2, End: 0.8, Enter: 0.5 }
    if (!(e.key in next)) return
    e.preventDefault()
    set(next[e.key])
  }
  const pct = Math.round(r * 100)
  const ease = drag || reduced ? undefined : '220ms cubic-bezier(.2,.8,.2,1)'
  const leftNarrow = r < 0.36
  const rightNarrow = r > 0.64

  return (
    <div ref={rootRef} className="absolute inset-0 flex select-none" style={BODY}>
      {/* 左：叙事区 */}
      <section
        className="relative flex min-w-0 flex-col justify-center gap-1 overflow-hidden px-3 text-brand-foreground"
        style={{
          width: `${r * 100}%`,
          transition: ease && `width ${ease}`,
          background: 'linear-gradient(150deg, var(--brand), color-mix(in oklch, var(--brand) 55%, var(--chart-3)))'
        }}
      >
        <span className="text-[10px] tracking-wider opacity-80" style={MONO}>STORY · {pct}%</span>
        <p className="leading-tight" style={{ ...HEAD, fontSize: clamp(10 + r * 18, 13, 20) }}>{leftNarrow ? '专注' : '专注于一件事，做到极致'}</p>
        {!leftNarrow && <p className="line-clamp-2 text-[11px] leading-4 opacity-85">左侧讲故事，右侧给行动，两栏独立排版。</p>}
      </section>

      {/* 右：行动区 */}
      <section className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 overflow-hidden bg-card px-3 text-card-foreground">
        <span className="text-[10px] text-muted-foreground" style={MONO}>{100 - pct}% · 登录</span>
        {rightNarrow ? (
          <span className="mx-auto flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground"><ArrowRight className="size-4" /></span>
        ) : (
          <>
            <span className="flex h-6 items-center rounded-md border border-border bg-background px-2 text-[11px] text-muted-foreground">邮箱</span>
            <span className="flex h-6 items-center rounded-md border border-border bg-background px-2 text-[11px] text-muted-foreground">密码</span>
            <span className="flex h-6 items-center justify-center rounded-md bg-primary text-[11px] text-primary-foreground">继续</span>
          </>
        )}
      </section>

      {/* 分隔条：pointer capture 拖动 + 方向键微调 + 双击复位 */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="拖动调整左右占比"
        aria-valuemin={20}
        aria-valuemax={80}
        aria-valuenow={pct}
        tabIndex={0}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setDrag(true); fromX(e.clientX) }}
        onPointerMove={e => { if (drag) fromX(e.clientX) }}
        onPointerUp={() => setDrag(false)}
        onPointerCancel={() => setDrag(false)}
        onDoubleClick={() => set(0.5)}
        onKeyDown={onKeyDown}
        className="group absolute inset-y-0 z-10 flex w-5 -translate-x-1/2 cursor-col-resize touch-none items-center justify-center outline-none"
        style={{ left: `${r * 100}%`, transition: ease && `left ${ease}` }}
      >
        <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-border" />
        <span className={`relative flex h-10 w-3.5 items-center justify-center rounded-full border border-border bg-card shadow-md ring-ring transition-transform group-focus-visible:ring-2 ${drag ? 'scale-110' : ''}`}>
          <GripVertical className="size-3 text-muted-foreground" />
        </span>
      </div>
      <FloatTip className="inset-x-2 bottom-1.5">拖动分隔条 · ←/→ 微调 · 双击复位</FloatTip>
    </div>
  )
}

/* ============================== 3. 非对称布局 Asymmetric ============================== */

const RATIOS = [
  { v: '1:1', t: '1:1', a: 1, b: 1 },
  { v: 'phi', t: '1.618', a: 1.618, b: 1 },
  { v: '2:1', t: '2:1', a: 2, b: 1 },
  { v: '3:1', t: '3:1', a: 3, b: 1 }
] as const
type RatioKey = (typeof RATIOS)[number]['v']

function AsymmetricLayout({ reduced }: DemoProps) {
  const [ratio, setRatio] = useState<RatioKey>('phi')
  const [offset, setOffset] = useState(true)
  const [mirror, setMirror] = useState(false)
  const R = RATIOS.find(x => x.v === ratio) ?? RATIOS[1]
  const ease = reduced ? undefined : '450ms cubic-bezier(.2,.8,.2,1)'
  const split = (mirror ? R.b : R.a) / (R.a + R.b)

  return (
    <div className="absolute inset-0 flex flex-col gap-1.5 p-2" style={BODY}>
      <div className="flex items-center gap-1.5 pr-24">
        <span className="shrink-0 text-[11px] text-muted-foreground">比例</span>
        <Seg label="主次比例" items={RATIOS.map(x => ({ v: x.v, t: x.t }))} value={ratio} onChange={setRatio} />
      </div>
      <div
        className="relative grid min-h-0 flex-1 grid-rows-1 gap-2 pt-2 pb-4"
        style={{ gridTemplateColumns: mirror ? `${R.b}fr ${R.a}fr` : `${R.a}fr ${R.b}fr`, transition: ease && `grid-template-columns ${ease}` }}
      >
        {/* 主体量 */}
        <div
          className="flex min-w-0 flex-col justify-end overflow-hidden rounded-lg p-2.5 shadow-md"
          style={{
            gridColumn: mirror ? 2 : 1, gridRow: 1,
            background: `linear-gradient(160deg, ${tint(0, 70)}, ${tint(3, 88)})`,
            transform: offset ? 'translateY(-6px)' : 'none',
            transition: ease && `transform ${ease}`
          }}
        >
          <span className="text-[10px] text-foreground/70" style={MONO}>{R.t} : 1</span>
          <p className="truncate leading-tight text-foreground" style={{ ...HEAD, fontSize: 14 + (R.a - 1) * 3 }}>大胆留白</p>
        </div>
        {/* 次体量：两张小卡，错位下沉 */}
        <div
          className="flex min-w-0 flex-col gap-2"
          style={{ gridColumn: mirror ? 1 : 2, gridRow: 1, transform: offset ? 'translateY(14px)' : 'none', transition: ease && `transform ${ease}` }}
        >
          <div className="flex flex-1 flex-col justify-center gap-1 rounded-lg border border-border bg-card p-2 shadow-sm">
            <Bar w="80%" /><Bar w="55%" /><Bar w="68%" />
          </div>
          <div className="flex flex-1 items-center justify-center rounded-lg bg-muted text-[11px] text-muted-foreground">次要</div>
        </div>
        {/* 跨越栏缝的强调标签：打破网格 */}
        <span
          className="pointer-events-none absolute top-[38%] z-10 -translate-x-1/2 rounded-full bg-brand px-1.5 text-[10px] leading-4 text-brand-foreground shadow-md"
          style={{ left: `${split * 100}%`, opacity: offset ? 1 : 0, transition: ease && `left ${ease}, opacity ${ease}` }}
        >
          NEW
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <Btn onClick={() => setOffset(o => !o)} active={offset}>错位</Btn>
        <Btn onClick={() => setMirror(m => !m)} active={mirror}>镜像</Btn>
        <Tip className="min-w-0 flex-1 text-left">切比例 / 错位 / 镜像，看重心偏移</Tip>
      </div>
    </div>
  )
}

/* ============================== 4. 首屏区域 Hero Section ============================== */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function HeroSection({ reduced }: DemoProps) {
  const [step, setStep] = useState<'idle' | 'form' | 'done'>('idle')
  const [email, setEmail] = useState('')
  const [bad, setBad] = useState(false)
  const [split, setSplit] = useState(false)
  const [demo, setDemo] = useState(false)
  const [playing, setPlaying] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const ctaRef = useRef<HTMLButtonElement>(null)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => { if (step === 'form') inputRef.current?.focus({ preventScroll: true }) }, [step])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (EMAIL_RE.test(email.trim())) setStep('done')
    else {
      setBad(true)
      // 校验失败：WAAPI 横向抖动（不重挂载表单，保留输入焦点）
      if (!reduced) formRef.current?.animate([{ transform: 'none' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 360, easing: 'ease-out' })
    }
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Escape' || (!demo && step !== 'form')) return
    e.preventDefault()
    if (demo) { setDemo(false); setPlaying(false) } else { setStep('idle'); requestAnimationFrame(() => ctaRef.current?.focus({ preventScroll: true })) }
  }

  const cta = (
    <div className={`mt-2 flex h-7 items-center gap-1.5 ${split ? '' : 'justify-center'}`}>
      {step === 'idle' && (
        <>
          <button
            ref={ctaRef}
            type="button"
            onClick={() => setStep('form')}
            className="group inline-flex h-7 items-center gap-1 rounded-md bg-primary px-2.5 text-[11px] text-primary-foreground shadow-md transition-transform hover:-translate-y-px active:translate-y-0"
          >
            免费开始<ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
          </button>
          <button type="button" onClick={() => setDemo(true)} className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card/70 px-2 text-[11px] text-foreground hover:bg-muted">
            <Play className="size-3" />看演示
          </button>
        </>
      )}
      {step === 'form' && (
        <form ref={formRef} onSubmit={submit} className="flex h-7 w-full max-w-[220px] items-center gap-1">
          <input
            ref={inputRef}
            type="email"
            value={email}
            onChange={e => { setEmail(e.target.value); setBad(false) }}
            placeholder="you@mail.com"
            aria-label="邮箱"
            className={`h-7 min-w-0 flex-1 rounded-md border bg-background px-2 text-[11px] text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring ${bad ? 'border-destructive' : 'border-border'}`}
          />
          <button type="submit" className="h-7 shrink-0 rounded-md bg-primary px-2 text-[11px] text-primary-foreground">加入</button>
        </form>
      )}
      {step === 'done' && (
        <span className="c7-rise inline-flex h-7 items-center gap-1 rounded-md bg-success/14 px-2 text-[11px] text-success">
          <Check className="size-3" />已加入候补 · 第 128 位
          <button type="button" onClick={() => { setStep('idle'); setEmail(''); setBad(false) }} className="ml-1 underline underline-offset-2">重来</button>
        </span>
      )}
    </div>
  )

  return (
    <div className="absolute inset-0 overflow-hidden" style={BODY} onKeyDown={onKeyDown}>
      {/* 背景：品牌光晕 + 渐隐网格 */}
      <div aria-hidden className="absolute inset-0" style={{ background: 'radial-gradient(120% 75% at 50% 0%, color-mix(in oklch, var(--brand) 22%, transparent), transparent 62%)' }} />
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          backgroundImage: 'linear-gradient(color-mix(in oklch, var(--foreground) 7%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in oklch, var(--foreground) 7%, transparent) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
          maskImage: 'radial-gradient(ellipse at 50% 25%, var(--foreground) 15%, transparent 72%)'
        }}
      />
      <header className="relative flex h-8 items-center gap-3 px-3 pr-24 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1 text-foreground" style={HEAD}><span className="size-3 rounded-[4px] bg-brand" />Nova</span>
        <span>产品</span><span>价格</span><span>文档</span>
      </header>

      <div className={`relative z-10 mt-1 px-3 ${split ? 'grid grid-cols-[1.15fr_1fr] items-center gap-3' : 'flex flex-col items-center text-center'}`}>
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card/70 px-2 text-[10px] leading-4 text-muted-foreground">
            <span className="size-1.5 rounded-full bg-success" />v2.0 已发布
          </span>
          <p className="mt-1.5 leading-tight text-foreground" style={{ ...HEAD, fontSize: split ? 16 : 19 }}>把灵感<span className="text-brand">一键上线</span></p>
          <p className="mt-1 text-[11px] leading-4 text-muted-foreground">零配置部署，30 秒拥有第一个页面。</p>
          {cta}
        </div>
        {split && (
          <div className="c7-rise min-w-0 overflow-hidden rounded-lg border border-border bg-card shadow-lg" aria-hidden>
            <div className="flex gap-1 border-b border-border px-1.5 py-1">
              <span className="size-1.5 rounded-full bg-destructive" /><span className="size-1.5 rounded-full bg-warning" /><span className="size-1.5 rounded-full bg-success" />
            </div>
            <div className="flex flex-col gap-1 p-1.5">
              <span className="h-10 rounded-md" style={{ background: tileBg(1) }} />
              <Bar w="70%" /><Bar w="45%" />
            </div>
          </div>
        )}
      </div>

      <div className="absolute inset-x-2 bottom-1.5 flex items-center gap-1.5">
        <Seg label="首屏布局" items={[{ v: 'c', t: '居中' }, { v: 's', t: '分栏' }]} value={split ? 's' : 'c'} onChange={v => setSplit(v === 's')} />
        <Tip className="min-w-0 flex-1 text-right">点主按钮走一遍 CTA 流程</Tip>
      </div>

      {/* 演示浮层：舞台内 absolute */}
      {demo && (
        <div role="dialog" aria-label="演示视频" className="c7-fade absolute inset-2 z-20 flex flex-col overflow-hidden rounded-lg border border-border bg-card shadow-lg">
          <div className="flex h-7 items-center gap-1.5 border-b border-border px-1.5 text-[11px] text-muted-foreground">
            <button type="button" aria-label="关闭演示" autoFocus onClick={() => { setDemo(false); setPlaying(false) }} className="flex size-5 items-center justify-center rounded-md hover:bg-muted"><X className="size-3" /></button>
            演示 · 0:42（Esc 关闭）
          </div>
          <div className="relative flex flex-1 items-center justify-center" style={{ background: `linear-gradient(140deg, ${tint(0, 55)}, ${tint(4, 40)})` }}>
            <button
              type="button"
              aria-label={playing ? '暂停' : '播放'}
              onClick={() => setPlaying(p => !p)}
              className="flex size-10 items-center justify-center rounded-full bg-background/85 text-foreground shadow-lg"
            >
              {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
            </button>
            <span className="absolute inset-x-3 bottom-2 h-1 overflow-hidden rounded-full bg-background/50">
              <span
                className="block h-full w-full origin-left rounded-full bg-primary"
                style={{ transform: `scaleX(${playing ? 1 : 0.06})`, transition: reduced ? undefined : playing ? 'transform 8s linear' : 'transform 200ms' }}
              />
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

/* ============================== 5. 粘性导航 Sticky Nav ============================== */

const SECTIONS = ['概览', '功能', '价格', 'FAQ'] as const
const NAV_H = 32

function StickyNav({ reduced }: DemoProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const secRefs = useRef<(HTMLElement | null)[]>([])
  const [stuck, setStuck] = useState(false)
  const [active, setActive] = useState(0)

  // 只监听舞台内滚动容器；计算吸顶态与当前章节（scroll-spy）
  const onScroll = () => {
    const el = boxRef.current
    if (!el) return
    const st = el.scrollTop
    setStuck(st > 20)
    let a = 0
    secRefs.current.forEach((s, i) => { if (s && s.offsetTop - NAV_H - el.clientHeight / 3 <= st) a = i }) // 章节顶部越过视口上三分之一即视为当前
    if (st + el.clientHeight >= el.scrollHeight - 2) a = SECTIONS.length - 1
    setActive(a)
  }
  const go = (i: number) => {
    const el = boxRef.current, s = secRefs.current[i]
    if (el && s) el.scrollTo({ top: s.offsetTop - NAV_H, behavior: reduced ? 'auto' : 'smooth' })
  }
  const ease = reduced ? 'none' : 'background-color 220ms, box-shadow 220ms, border-color 220ms'

  return (
    <div ref={boxRef} onScroll={onScroll} className="absolute inset-0 overflow-y-auto overscroll-contain" style={BODY}>
      <div className="flex h-16 flex-col justify-center px-3" style={{ background: `linear-gradient(135deg, ${tint(1, 40)}, ${tint(5, 25)})` }}>
        <p className="text-[15px] leading-tight text-foreground" style={HEAD}>Acme 开发者文档</p>
        <p className="text-[11px] text-muted-foreground">↓ 在框内滚动：导航吸顶并变实 · 点标签跳转</p>
      </div>
      <nav
        aria-label="章节导航"
        className={`sticky top-0 z-10 flex items-center gap-0.5 border-b px-2 ${stuck ? 'border-border bg-background/80 shadow-sm backdrop-blur-md' : 'border-transparent bg-transparent'}`}
        style={{ height: NAV_H, transition: ease }}
      >
        <span
          aria-hidden
          className="flex shrink-0 items-center overflow-hidden"
          style={{ maxWidth: stuck ? 40 : 0, opacity: stuck ? 1 : 0, transition: reduced ? undefined : 'max-width 260ms, opacity 200ms' }}
        >
          <span className="mr-1 size-3 rounded-[4px] bg-brand" /><span className="mr-1 text-[11px] text-foreground" style={HEAD}>Acme</span>
        </span>
        {SECTIONS.map((s, i) => (
          <button
            key={s}
            type="button"
            aria-current={active === i ? 'true' : undefined}
            onClick={() => go(i)}
            className={`relative h-full shrink-0 px-1.5 text-[11px] transition-colors ${active === i ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {s}
            <span
              className="absolute inset-x-1 bottom-0 h-0.5 origin-center rounded-full bg-primary"
              style={{ transform: `scaleX(${active === i ? 1 : 0})`, transition: reduced ? undefined : 'transform 220ms' }}
            />
          </button>
        ))}
      </nav>
      {SECTIONS.map((s, i) => (
        <section key={s} ref={el => { secRefs.current[i] = el }} className="flex flex-col gap-1.5 px-3 py-3" style={{ minHeight: i === SECTIONS.length - 1 ? 150 : 112 }}>
          <p className="text-[12px] text-foreground" style={HEAD}>{i + 1}. {s}</p>
          <Bar w="88%" /><Bar w="72%" /><Bar w="80%" />
          <div className="mt-1 grid grid-cols-3 gap-1.5">
            {[0, 1, 2].map(k => <span key={k} className="h-8 rounded-md" style={{ background: tileBg(i * 2 + k) }} />)}
          </div>
        </section>
      ))}
    </div>
  )
}

/* ============================== 6. 响应式网格 Responsive Grid ============================== */

const G_MIN = 52
const G_GAP = 6

function ResponsiveGrid({ reduced }: DemoProps) {
  const areaRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const [frac, setFrac] = useState(0.94)
  const [drag, setDrag] = useState(false)
  const box = useSize(boxRef)
  const grid = useSize(gridRef)
  // auto-fill 的列数 = floor((可用宽 + gap) / (最小列宽 + gap))
  const cols = grid.w > 0 ? Math.max(1, Math.floor((grid.w + G_GAP) / (G_MIN + G_GAP))) : 0
  const set = (v: number) => setFrac(clamp(v, 0.36, 1))
  const fromX = (x: number) => {
    const el = areaRef.current
    if (!el) return
    const b = el.getBoundingClientRect()
    set((x - b.left) / b.width)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const next: Record<string, number> = { ArrowLeft: frac - 0.05, ArrowRight: frac + 0.05, Home: 0.36, End: 1 }
    if (!(e.key in next)) return
    e.preventDefault()
    set(next[e.key])
  }

  return (
    <div className="absolute inset-0 flex flex-col gap-1.5 p-2 pr-3" style={BODY}>
      <div className="flex items-center gap-1.5 pr-24 text-[11px]">
        <span className="shrink-0 text-muted-foreground" style={MONO}>{Math.round(box.w)}px</span>
        <span className="flex shrink-0 gap-0.5" aria-label={`当前 ${cols} 列`}>
          {[1, 2, 3, 4, 5, 6].map(n => (
            <span key={n} className={`flex size-4 items-center justify-center rounded-sm text-[10px] transition-colors ${n === cols ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`} style={MONO}>{n}</span>
          ))}
        </span>
      </div>
      <div ref={areaRef} className="relative min-h-0 flex-1">
        <div
          ref={boxRef}
          className="absolute inset-y-0 left-0 flex flex-col rounded-lg border border-dashed border-border bg-surface-sunken p-1.5"
          style={{ width: `${frac * 100}%`, transition: drag || reduced ? undefined : 'width 200ms cubic-bezier(.2,.8,.2,1)' }}
        >
          <div
            ref={gridRef}
            className="grid min-h-0 flex-1 content-start overflow-y-auto overscroll-contain"
            style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${G_MIN}px, 1fr))`, gridAutoRows: 28, gap: G_GAP }}
          >
            {Array.from({ length: 9 }, (_, i) => (
              <span key={i} className="flex items-end rounded-md p-1 text-[10px] leading-none text-foreground" style={{ background: tileBg(i), boxShadow: GLOSS, ...MONO }}>{i + 1}</span>
            ))}
          </div>
        </div>
        <div
          role="slider"
          aria-label="容器宽度"
          aria-valuemin={36}
          aria-valuemax={100}
          aria-valuenow={Math.round(frac * 100)}
          tabIndex={0}
          onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setDrag(true); fromX(e.clientX) }}
          onPointerMove={e => { if (drag) fromX(e.clientX) }}
          onPointerUp={() => setDrag(false)}
          onPointerCancel={() => setDrag(false)}
          onKeyDown={onKeyDown}
          className="group absolute top-1/2 z-10 flex h-14 w-5 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none items-center justify-center outline-none"
          style={{ left: `${frac * 100}%`, transition: drag || reduced ? undefined : 'left 200ms cubic-bezier(.2,.8,.2,1)' }}
        >
          <span className={`flex h-10 w-3.5 items-center justify-center rounded-full border border-border bg-card shadow-md ring-ring transition-transform group-focus-visible:ring-2 ${drag ? 'scale-110' : ''}`}>
            <GripVertical className="size-3 text-muted-foreground" />
          </span>
        </div>
      </div>
      <Tip>拖右侧手柄改容器宽度 · 列数随 auto-fill 自动增减</Tip>
    </div>
  )
}

/* ============================== 7. 悬浮操作按钮 FAB ============================== */

const FAB_ACTIONS = [
  { label: '新建文档', Icon: FileText },
  { label: '拍照', Icon: Camera },
  { label: '语音备忘', Icon: Mic }
] as const

function Fab({ reduced }: DemoProps) {
  const [open, setOpen] = useState(false)
  const [compact, setCompact] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const fabRef = useRef<HTMLButtonElement>(null)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const close = (refocus = false) => { setOpen(false); if (refocus) fabRef.current?.focus({ preventScroll: true }) }
  const pick = (label: string) => {
    close(true)
    setToast(`已创建：${label}`)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(null), 1600)
  }

  return (
    <div
      className="absolute inset-0 flex flex-col bg-background"
      style={BODY}
      onKeyDown={e => { if (e.key === 'Escape' && open) { e.preventDefault(); close(true) } }}
    >
      <div className="flex h-8 shrink-0 items-center gap-1.5 border-b border-border px-3 text-[12px] text-foreground" style={HEAD}>
        <Inbox className="size-3.5" />收件箱
      </div>
      <div onScroll={e => setCompact(e.currentTarget.scrollTop > 12)} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className="flex items-center gap-2 border-b border-border/60 px-3 py-1.5">
            <span className="size-5 shrink-0 rounded-full" style={{ background: tint(i, 70) }} />
            <span className="flex min-w-0 flex-1 flex-col gap-1"><Bar w={`${60 + ((i * 13) % 30)}%`} /><Bar w={`${35 + ((i * 7) % 25)}%`} className="opacity-60" /></span>
          </div>
        ))}
      </div>

      {/* 遮罩：限制在舞台内 */}
      <button
        type="button"
        aria-label="关闭菜单"
        tabIndex={-1}
        onClick={() => close()}
        className="absolute inset-0 z-10 bg-overlay/30"
        style={{ opacity: open ? 1 : 0, pointerEvents: open ? 'auto' : 'none', transition: reduced ? undefined : 'opacity 200ms' }}
      />

      {/* 速拨菜单 */}
      <div className="absolute right-3 bottom-[58px] z-20 flex flex-col items-end gap-1.5" inert={!open}>
        {FAB_ACTIONS.map((a, i) => {
          const delay = `${(open ? FAB_ACTIONS.length - 1 - i : i) * 40}ms`
          return (
            <button
              key={a.label}
              type="button"
              onClick={() => pick(a.label)}
              className="flex items-center gap-1.5"
              style={{
                opacity: open ? 1 : 0,
                transform: open ? 'none' : 'translateY(10px) scale(.8)',
                // 延迟直接写进 transition 简写：避免简写与 transitionDelay 长写混用（React 重渲染告警）
                transition: reduced ? undefined : `opacity 180ms ${delay}, transform 220ms cubic-bezier(.2,.9,.3,1.2) ${delay}`
              }}
            >
              <span className="rounded-md bg-card px-1.5 text-[11px] leading-5 text-foreground shadow-sm">{a.label}</span>
              <span className="flex size-8 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-md"><a.Icon className="size-3.5" /></span>
            </button>
          )
        })}
      </div>

      <button
        ref={fabRef}
        type="button"
        aria-expanded={open}
        aria-label={open ? '收起操作菜单' : '新建'}
        onClick={() => setOpen(o => !o)}
        className="absolute right-3 bottom-3 z-20 flex h-11 min-w-11 items-center justify-center rounded-full bg-primary px-3 text-primary-foreground shadow-lg transition-transform hover:scale-105 active:scale-95"
      >
        <Plus className="size-5 shrink-0" style={{ transform: open ? 'rotate(45deg)' : 'none', transition: reduced ? undefined : 'transform 220ms' }} />
        <span
          className="overflow-hidden text-[12px] whitespace-nowrap"
          style={{ maxWidth: compact || open ? 0 : 48, marginLeft: compact || open ? 0 : 4, transition: reduced ? undefined : 'max-width 220ms, margin-left 220ms' }}
        >
          新建
        </span>
      </button>

      <p className="pointer-events-none absolute bottom-3.5 left-3 z-20 max-w-[58%]">
        {toast
          ? <span key={toast} className="c7-rise inline-flex items-center gap-1 rounded-md bg-foreground px-2 text-[11px] leading-6 text-background shadow-md"><Check className="size-3" />{toast}</span>
          : <span className="block truncate rounded-full bg-background/85 px-2 text-[11px] leading-4 text-muted-foreground">点 FAB 展开 · 滚动列表收起文字</span>}
      </p>
    </div>
  )
}

/* ============================== 8. 底部面板 Bottom Sheet ============================== */

const SHEET_PEEK = 48
const SHEET_TOP = 34 // 全屏档顶部留白：避开卡片右上角的交互徽标
const SNAP_NAMES = ['收起', '半屏', '全屏'] as const

function BottomSheet({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const { h } = useSize(rootRef)
  const H = h || 208
  // 档位：y 为面板顶部到舞台顶部的距离（0 收起 / 1 半屏 / 2 全屏）
  const snaps = [H - SHEET_PEEK, Math.round(H * 0.45), SHEET_TOP]
  const [idx, setIdx] = useState(0)
  const [y, setY] = useState(208 - SHEET_PEEK)
  const [target, setTarget] = useState<number | null>(null)
  const pos = useRef(208 - SHEET_PEEK)
  const vel = useRef(0)
  const drag = useRef<{ y0: number; p0: number; ly: number; lt: number; v: number; moved: boolean } | null>(null)

  // 舞台尺寸变化时保持在当前档位
  const snapAtIdx = snaps[idx]
  useEffect(() => { if (!drag.current && target === null) { pos.current = snapAtIdx; setY(snapAtIdx) } }, [snapAtIdx])

  // 弹簧吸附：仅在吸附动画进行中运行 rAF
  useRaf(dt => {
    if (target === null) return
    const [x, v] = springStep(pos.current, vel.current, target, dt, 420, 36)
    pos.current = x
    vel.current = v
    if (Math.abs(x - target) < 0.5 && Math.abs(v) < 8) { pos.current = target; vel.current = 0; setY(target); setTarget(null) }
    else setY(x)
  }, target !== null)

  const snapTo = (i: number, v0 = 0) => {
    setIdx(i)
    if (reduced) { pos.current = snaps[i]; vel.current = 0; setY(snaps[i]); setTarget(null); return }
    vel.current = v0
    setTarget(snaps[i])
  }

  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    setTarget(null)
    drag.current = { y0: e.clientY, p0: pos.current, ly: e.clientY, lt: e.timeStamp, v: 0, moved: false }
  }
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    const dy = e.clientY - d.y0
    if (Math.abs(dy) > 3) d.moved = true
    const top = snaps[2], bottom = snaps[0]
    let ny = d.p0 + dy
    // 越界橡皮筋阻尼
    if (ny < top) ny = top - (top - ny) * 0.3
    if (ny > bottom) ny = bottom + (ny - bottom) * 0.3
    const dt = Math.max(1, e.timeStamp - d.lt)
    d.v = d.v * 0.6 + ((e.clientY - d.ly) / dt) * 0.4
    d.ly = e.clientY
    d.lt = e.timeStamp
    pos.current = ny
    setY(ny)
  }
  const onUp = () => {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (!d.moved) { snapTo((idx + 1) % 3); return } // 轻点手柄：循环切档
    const projected = pos.current + d.v * 150 // 按释放速度投射落点
    let best = 0
    snaps.forEach((s, i) => { if (Math.abs(s - projected) < Math.abs(snaps[best] - projected)) best = i })
    snapTo(best, d.v * 1000)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    let n: number | null = null
    if (e.key === 'ArrowUp') n = Math.min(2, idx + 1)
    else if (e.key === 'ArrowDown') n = Math.max(0, idx - 1)
    else if (e.key === 'Enter' || e.key === ' ') n = (idx + 1) % 3
    if (n === null) return
    e.preventDefault()
    snapTo(n)
  }

  const progress = clamp((snaps[0] - y) / (snaps[0] - snaps[2]), 0, 1)
  const listH = Math.max(0, H - y - SHEET_PEEK)

  return (
    <div ref={rootRef} className="absolute inset-0 overflow-hidden bg-surface-sunken" style={BODY}>
      {/* 地图底图：CSS 渐变绘制道路与河流 */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          backgroundImage: [
            'linear-gradient(115deg, transparent 46%, color-mix(in oklch, var(--chart-4) 35%, transparent) 46% 52%, transparent 52%)',
            'linear-gradient(90deg, transparent 47%, var(--card) 47% 53%, transparent 53%)',
            'linear-gradient(0deg, transparent 47%, var(--card) 47% 53%, transparent 53%)'
          ].join(', '),
          backgroundSize: '100% 100%, 72px 72px, 72px 72px'
        }}
      />
      {[[22, 26], [58, 40], [74, 18]].map(([x, yy], i) => (
        <MapPin key={i} aria-hidden className="absolute size-5 -translate-x-1/2 -translate-y-full text-brand" style={{ left: `${x}%`, top: `${yy + 20}%` }} />
      ))}

      {/* 遮罩：随面板高度渐深，点击收起 */}
      <button
        type="button"
        aria-label="收起面板"
        tabIndex={-1}
        onClick={() => snapTo(0)}
        className="absolute inset-0 bg-overlay/45"
        style={{ opacity: progress, pointerEvents: progress > 0.3 ? 'auto' : 'none' }}
      />

      <div className="absolute inset-x-0 top-0 z-10 flex h-full flex-col rounded-t-xl border-t border-border bg-card shadow-lg" style={{ transform: `translateY(${y}px)` }}>
        <div
          role="slider"
          aria-label="面板高度：拖动或按上下键"
          aria-valuemin={0}
          aria-valuemax={2}
          aria-valuenow={idx}
          aria-valuetext={SNAP_NAMES[idx]}
          tabIndex={0}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onKeyDown={onKeyDown}
          className="flex h-12 shrink-0 cursor-grab touch-none flex-col items-center gap-0.5 px-3 pt-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
        >
          <span className="h-1 w-9 rounded-full bg-border" />
          <div className="flex w-full items-center justify-between gap-2">
            <span className="truncate text-[12px] text-foreground" style={HEAD}>附近 3 家咖啡店</span>
            <span className="flex shrink-0 items-center gap-1">
              {SNAP_NAMES.map((n, i) => <span key={n} title={n} className={`size-1.5 rounded-full ${i === idx ? 'bg-primary' : 'bg-border'}`} />)}
            </span>
          </div>
          <Tip className="w-full text-left">拖手柄 · 按速度吸附 3 档（↑/↓ 也可）</Tip>
        </div>
        <div className="overflow-y-auto overscroll-contain px-3" style={{ height: listH }} inert={idx === 0}>
          {['山丘咖啡', '慢烘工坊', '转角豆仓', '晨光小馆', '白噪音'].map((n, i) => (
            <div key={n} className="flex items-center gap-2 border-b border-border/60 py-1.5">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-md" style={{ background: tint(i + 2, 45) }}><Coffee className="size-3.5 text-foreground" /></span>
              <span className="min-w-0 flex-1 truncate text-[11px] text-foreground">{n}</span>
              <span className="text-[10px] text-muted-foreground" style={MONO}>{(i + 1) * 180}m</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ============================== 9. 抽屉 Drawer ============================== */

const DRAWER_ITEMS = [
  { label: '首页', Icon: House },
  { label: '收件箱', Icon: Inbox },
  { label: '收藏', Icon: Star },
  { label: '设置', Icon: Settings }
] as const

function Drawer({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLButtonElement>(null)
  const firstRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [side, setSide] = useState<'left' | 'right'>('left')
  const [page, setPage] = useState('首页')
  const [dx, setDx] = useState(0)
  const [pw, setPw] = useState(200) // 拖动开始时记录面板宽度，供遮罩透明度计算
  const drag = useRef<{ x: number; on: boolean; w: number } | null>(null)
  const sign = side === 'left' ? -1 : 1 // 关闭方向

  useEffect(() => { if (open) firstRef.current?.focus({ preventScroll: true }) }, [open])

  const close = () => {
    setOpen(false)
    setDx(0)
    // 面板与主内容的 inert 在下一次提交后才切换，焦点归还放到下一帧
    if (rootRef.current?.contains(document.activeElement)) requestAnimationFrame(() => menuRef.current?.focus({ preventScroll: true }))
  }
  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    const w = panelRef.current?.offsetWidth ?? 200
    drag.current = { x: e.clientX, on: false, w }
    setPw(w)
  }
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    const raw = e.clientX - d.x
    if (!d.on) {
      if (Math.abs(raw) < 6) return
      d.on = true
      e.currentTarget.setPointerCapture(e.pointerId) // 超过阈值才接管，轻点仍能触发菜单项
    }
    setDx(sign < 0 ? Math.min(0, raw) : Math.max(0, raw))
  }
  const onUp = () => {
    const d = drag.current
    drag.current = null
    if (!d?.on) return
    if (Math.abs(dx) > d.w * 0.35) close()
    else setDx(0)
  }

  const dragging = dx !== 0
  const hidden = side === 'left' ? 'translateX(-105%)' : 'translateX(105%)'

  return (
    <div
      ref={rootRef}
      className="absolute inset-0 flex flex-col bg-background"
      style={BODY}
      onKeyDown={e => { if (e.key === 'Escape' && open) { e.preventDefault(); close() } }}
    >
      <div className="flex h-9 shrink-0 items-center gap-1.5 border-b border-border px-2" inert={open}>
        <button ref={menuRef} type="button" aria-label="打开菜单" aria-expanded={open} onClick={() => setOpen(true)} className="flex size-7 items-center justify-center rounded-md text-foreground hover:bg-muted">
          <Menu className="size-4" />
        </button>
        <span className="text-[12px] text-foreground" style={HEAD}>{page}</span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-1.5 p-3" inert={open}>
        <Bar w="70%" /><Bar w="86%" /><Bar w="52%" />
        <div className="mt-1 grid grid-cols-2 gap-1.5">
          <span className="h-10 rounded-md" style={{ background: tileBg(2) }} />
          <span className="h-10 rounded-md" style={{ background: tileBg(5) }} />
        </div>
        <div className="mt-auto flex items-center gap-1.5">
          <Seg label="抽屉方向" items={[{ v: 'left', t: '左侧' }, { v: 'right', t: '右侧' }]} value={side} onChange={setSide} />
          <Tip className="min-w-0 flex-1 text-left">点 ☰ 打开 · Esc / 点遮罩 / 拖回关闭</Tip>
        </div>
      </div>

      {/* 遮罩 */}
      <button
        type="button"
        aria-label="关闭抽屉"
        tabIndex={-1}
        onClick={close}
        className="absolute inset-0 z-10 bg-overlay/45"
        style={{ opacity: open ? 1 - Math.abs(dx) / pw : 0, pointerEvents: open ? 'auto' : 'none', transition: reduced || dragging ? undefined : 'opacity 260ms' }}
      />

      {/* 抽屉面板 */}
      <div
        key={side}
        ref={panelRef}
        role="dialog"
        aria-label="导航抽屉"
        aria-modal="true"
        inert={!open}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        className={`absolute inset-y-0 z-20 flex w-[min(66%,220px)] flex-col gap-0.5 bg-card p-2 shadow-lg ${side === 'left' ? 'left-0 rounded-r-lg' : 'right-0 rounded-l-lg'}`}
        style={{
          touchAction: 'pan-y',
          transform: open ? `translateX(${dx}px)` : hidden,
          transition: reduced || dragging ? undefined : 'transform 280ms cubic-bezier(.32,.72,0,1)'
        }}
      >
        <div className="mb-1 flex items-center gap-1.5 px-1.5 py-1">
          <span className="size-5 rounded-full" style={{ background: tileBg(0) }} />
          <span className="text-[12px] text-foreground" style={HEAD}>我的空间</span>
        </div>
        {DRAWER_ITEMS.map((it, i) => (
          <button
            key={it.label}
            ref={i === 0 ? firstRef : undefined}
            type="button"
            onClick={() => { setPage(it.label); close() }}
            className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-[11px] transition-colors ${page === it.label ? 'bg-primary/12 text-primary' : 'text-foreground hover:bg-muted'}`}
          >
            <it.Icon className="size-3.5" />{it.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/* ============================== 10. 灯箱 Lightbox ============================== */

const PHOTOS = [
  { name: '晨雾', a: 0, b: 2, c: 4, sx: 72, sy: 30 },
  { name: '海岸', a: 3, b: 5, c: 1, sx: 26, sy: 34 },
  { name: '暮色', a: 6, b: 1, c: 4, sx: 50, sy: 42 },
  { name: '高原', a: 2, b: 7, c: 5, sx: 80, sy: 24 },
  { name: '林间', a: 4, b: 0, c: 6, sx: 34, sy: 28 },
  { name: '极光', a: 7, b: 3, c: 2, sx: 62, sy: 36 }
] as const
type Photo = (typeof PHOTOS)[number]

/** 纯 CSS 渐变“风景照”：太阳 + 两层山丘 + 天空 */
const photoBg = (p: Photo) => {
  const v = (n: number) => `var(--chart-${n + 1})`
  return [
    `radial-gradient(circle at ${p.sx}% ${p.sy}%, color-mix(in oklch, ${v(p.c)} 75%, var(--background)) 0 11%, transparent 11.5%)`,
    `linear-gradient(166deg, transparent 57%, color-mix(in oklch, ${v(p.b)} 88%, var(--background)) 57.4%)`,
    `linear-gradient(197deg, transparent 66%, color-mix(in oklch, ${v(p.a)} 92%, var(--foreground) 8%) 66.4%)`,
    `linear-gradient(180deg, color-mix(in oklch, ${v(p.a)} 40%, var(--background)), color-mix(in oklch, ${v(p.b)} 30%, var(--background)))`
  ].join(', ')
}
const flipFrom = (t: DOMRect, b: DOMRect) =>
  `translate(${t.left + t.width / 2 - (b.left + b.width / 2)}px, ${t.top + t.height / 2 - (b.top + b.height / 2)}px) scale(${t.width / b.width}, ${t.height / b.height})`

function Lightbox({ reduced }: DemoProps) {
  const [open, setOpen] = useState<number | null>(null)
  const [dir, setDir] = useState<-1 | 0 | 1>(0)
  const [swipe, setSwipe] = useState(0)
  const thumbs = useRef<(HTMLButtonElement | null)[]>([])
  const layerRef = useRef<HTMLDivElement>(null)
  const scrimRef = useRef<HTMLDivElement>(null)
  const bigRef = useRef<HTMLDivElement>(null)
  const anims = useRef<Animation[]>([])
  const opening = useRef(false)
  const closing = useRef(false)
  const sw = useRef<{ x: number } | null>(null)

  useEffect(() => () => anims.current.forEach(a => a.cancel()), [])

  // FLIP 打开：从缩略图位置放大到中央
  useLayoutEffect(() => {
    if (open === null || !opening.current) return
    opening.current = false
    layerRef.current?.focus({ preventScroll: true })
    const t = thumbs.current[open]?.getBoundingClientRect(), big = bigRef.current
    if (reduced || !t || !big) return
    const b = big.getBoundingClientRect()
    anims.current.push(
      big.animate([{ transform: flipFrom(t, b) }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)' }),
      ...(scrimRef.current ? [scrimRef.current.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240 })] : [])
    )
  }, [open, reduced])

  const show = (i: number) => { opening.current = true; closing.current = false; setDir(0); setOpen(i) }
  const close = () => {
    if (open === null || closing.current) return
    const i = open
    const done = () => { closing.current = false; setOpen(null); requestAnimationFrame(() => thumbs.current[i]?.focus({ preventScroll: true })) }
    const t = thumbs.current[i]?.getBoundingClientRect(), big = bigRef.current
    if (reduced || !t || !big) { done(); return }
    closing.current = true
    const b = big.getBoundingClientRect()
    const a = big.animate([{ transform: 'none' }, { transform: flipFrom(t, b) }], { duration: 260, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' })
    anims.current.push(a)
    if (scrimRef.current) anims.current.push(scrimRef.current.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }))
    a.onfinish = done
  }
  const step = (d: -1 | 1) => { if (open === null) return; setDir(d); setOpen((open + d + PHOTOS.length) % PHOTOS.length) }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') step(-1)
    else if (e.key === 'ArrowRight') step(1)
    else if (e.key === 'Escape') close()
    else return
    e.preventDefault()
  }
  const p = open === null ? null : PHOTOS[open]
  const slide = reduced || dir === 0 ? '' : dir > 0 ? 'c7-slide-r' : 'c7-slide-l'

  return (
    <div className="absolute inset-0 flex flex-col gap-1.5 p-2" style={BODY}>
      <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-1.5 pr-0">
        {PHOTOS.map((ph, i) => (
          <button
            key={ph.name}
            ref={el => { thumbs.current[i] = el }}
            type="button"
            aria-label={`查看大图：${ph.name}`}
            onClick={() => show(i)}
            className="rounded-md shadow-sm transition-transform hover:scale-[1.03] focus-visible:scale-[1.03]"
            style={{ background: photoBg(ph), boxShadow: GLOSS, visibility: open === i ? 'hidden' : undefined }}
          />
        ))}
      </div>
      <Tip>点缩略图放大 · ←/→ 或左右滑动切换 · Esc 关闭</Tip>

      {p && open !== null && (
        <div ref={layerRef} role="dialog" aria-label={`灯箱：${p.name}`} tabIndex={-1} onKeyDown={onKeyDown} className="absolute inset-0 z-20 flex items-center justify-center outline-none">
          <div ref={scrimRef} onClick={close} className="absolute inset-0 bg-overlay/80 backdrop-blur-sm" />
          <div ref={bigRef} className="relative h-[66%] w-[70%]">
            <div
              key={open}
              className={`h-full w-full cursor-grab touch-none rounded-lg shadow-lg active:cursor-grabbing ${slide}`}
              style={{ background: photoBg(p), boxShadow: GLOSS, transform: swipe ? `translateX(${swipe}px)` : undefined }}
              onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); sw.current = { x: e.clientX } }}
              onPointerMove={e => { if (sw.current) setSwipe(clamp(e.clientX - sw.current.x, -80, 80)) }}
              onPointerUp={e => {
                const s = sw.current
                sw.current = null
                setSwipe(0)
                if (!s) return
                const d = e.clientX - s.x
                if (d > 40) step(-1)
                else if (d < -40) step(1)
              }}
              onPointerCancel={() => { sw.current = null; setSwipe(0) }}
            />
          </div>
          <button type="button" aria-label="关闭" onClick={close} className="c7-fade absolute top-2 left-2 flex size-7 items-center justify-center rounded-full bg-background/85 text-foreground shadow-md"><X className="size-3.5" /></button>
          <button type="button" aria-label="上一张" onClick={() => step(-1)} className="c7-fade absolute top-1/2 left-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-background/85 text-foreground shadow-md"><ChevronLeft className="size-4" /></button>
          <button type="button" aria-label="下一张" onClick={() => step(1)} className="c7-fade absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-background/85 text-foreground shadow-md"><ChevronRight className="size-4" /></button>
          <p className="c7-fade pointer-events-none absolute inset-x-0 bottom-1.5 text-center text-[11px] text-foreground">
            <span className="rounded-full bg-background/85 px-2 leading-4">{p.name} · <span style={MONO}>{open + 1}/{PHOTOS.length}</span></span>
          </p>
        </div>
      )}
    </div>
  )
}

/* ============================== 11. 悬浮胶囊 / 灵动岛 Floating Dock ============================== */

const DOCK_APPS = [
  { name: '访达', Icon: Folder },
  { name: '浏览器', Icon: Compass },
  { name: '信息', Icon: MessageCircle },
  { name: '音乐', Icon: Music },
  { name: '日历', Icon: Calendar },
  { name: '相机', Icon: Camera }
] as const
const D_BASE = 26
const D_GAP = 6
const D_MAX = 1.6
const D_R = 76

function FloatingDock({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const inView = useInView(rootRef)
  const [px, setPx] = useState<number | null>(null)
  const [running, setRunning] = useState<number[]>([0])
  const [bounce, setBounce] = useState<{ i: number; k: number } | null>(null)
  const [island, setIsland] = useState<'idle' | 'open'>('idle')
  const [hoverPill, setHoverPill] = useState(false)
  const [playing, setPlaying] = useState(true)
  const islandBtn = useRef<HTMLButtonElement>(null)

  const n = DOCK_APPS.length
  const baseW = n * D_BASE + (n - 1) * D_GAP
  // 余弦衰减放大：以“未放大时”的图标中心计算距离，放大不会反向影响指针映射
  const scales = DOCK_APPS.map((_, i) => {
    if (px === null || reduced) return 1
    const d = Math.abs(px - (i * (D_BASE + D_GAP) + D_BASE / 2))
    return d >= D_R ? 1 : 1 + (D_MAX - 1) * Math.cos((d / D_R) * (Math.PI / 2))
  })
  const hot = px === null ? -1 : clamp(Math.floor((px + D_GAP / 2) / (D_BASE + D_GAP)), 0, n - 1)

  const onDockMove = (e: RPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setPx(e.clientX - (r.left + r.width / 2) + baseW / 2) // Dock 水平居中，中心固定
  }
  const launch = (i: number) => {
    setRunning(rs => (rs.includes(i) ? rs : [...rs, i]))
    setBounce(b => ({ i, k: (b?.k ?? 0) + 1 }))
  }

  const dims = island === 'open' ? { w: 236, h: 64, r: 22 } : hoverPill ? { w: 160, h: 30, r: 15 } : { w: 104, h: 26, r: 13 }
  const morph = reduced ? undefined : 'width 440ms cubic-bezier(.34,1.4,.64,1), height 440ms cubic-bezier(.34,1.4,.64,1), border-radius 440ms'
  const eq = (
    <span className={`c7-eq flex h-3 items-end gap-px ${playing && inView && !reduced ? 'c7-run' : ''}`} aria-hidden>
      {[0, 1, 2].map(k => <span key={k} className="c7-eq-bar block h-full w-[3px] rounded-full bg-brand" />)}
    </span>
  )
  const art = <span className="block size-full rounded-[inherit]" style={{ background: `linear-gradient(135deg, ${tint(3, 90)}, ${tint(6, 70)})` }} />

  return (
    <div ref={rootRef} className="absolute inset-0 overflow-hidden" style={{ ...BODY, background: `radial-gradient(120% 90% at 50% 100%, ${tint(2, 18)}, transparent 70%)` }}>
      <Tip className="absolute top-2 left-2 max-w-[60%] text-left">悬停 Dock 放大 · 点胶囊形变展开</Tip>

      {/* 灵动岛：弹性尺寸过渡形变 */}
      <div
        className="absolute top-8 left-1/2 z-10 max-w-[calc(100%-16px)] -translate-x-1/2 overflow-hidden bg-foreground text-background shadow-lg"
        style={{ width: dims.w, height: dims.h, borderRadius: dims.r, transition: morph }}
        onPointerEnter={() => setHoverPill(true)}
        onPointerLeave={() => setHoverPill(false)}
        onKeyDown={e => { if (e.key === 'Escape' && island === 'open') { e.preventDefault(); setIsland('idle'); requestAnimationFrame(() => islandBtn.current?.focus({ preventScroll: true })) } }}
      >
        {island === 'idle' ? (
          <button ref={islandBtn} type="button" aria-label="展开灵动岛" aria-expanded={false} onClick={() => setIsland('open')} className="flex size-full items-center justify-between gap-2 px-2.5">
            <span className="size-3.5 shrink-0 overflow-hidden rounded-[4px]">{art}</span>
            <span className="min-w-0 flex-1 truncate text-left text-[11px]" style={{ opacity: hoverPill ? 1 : 0, transition: reduced ? undefined : 'opacity 200ms 120ms' }}>Lo-fi · 正在播放</span>
            {eq}
          </button>
        ) : (
          <div className="c7-fade flex size-full items-center gap-2 px-2.5">
            <span className="size-10 shrink-0 overflow-hidden rounded-md">{art}</span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex items-center gap-1.5"><span className="truncate text-[12px]" style={HEAD}>Lo-fi 午后</span>{eq}</span>
              <span className="truncate text-[10px] opacity-70">Craft Radio</span>
              <span className="block h-1 overflow-hidden rounded-full bg-background/25"><span className="block h-full w-2/5 rounded-full bg-background" /></span>
            </span>
            <button type="button" aria-label={playing ? '暂停' : '播放'} onClick={() => setPlaying(p => !p)} className="flex size-7 shrink-0 items-center justify-center rounded-full bg-background/15 hover:bg-background/25">
              {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
            </button>
            <button type="button" aria-label="下一首" className="flex size-7 shrink-0 items-center justify-center rounded-full hover:bg-background/15" onClick={() => setPlaying(true)}>
              <SkipForward className="size-3.5" />
            </button>
            <button type="button" aria-label="收起灵动岛" autoFocus onClick={() => { setIsland('idle'); requestAnimationFrame(() => islandBtn.current?.focus({ preventScroll: true })) }} className="flex size-6 shrink-0 items-center justify-center rounded-full hover:bg-background/15">
              <ChevronUp className="size-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* macOS 式 Dock */}
      <div
        className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-end rounded-2xl border border-border bg-card/70 px-2 pt-2 pb-1.5 shadow-lg backdrop-blur-md"
        style={{ gap: D_GAP }}
        onPointerMove={onDockMove}
        onPointerLeave={() => setPx(null)}
      >
        {DOCK_APPS.map((a, i) => {
          const s = D_BASE * scales[i]
          return (
            <button
              key={a.name}
              type="button"
              aria-label={`打开${a.name}`}
              onClick={() => launch(i)}
              onFocus={() => setPx(i * (D_BASE + D_GAP) + D_BASE / 2)}
              onBlur={() => setPx(null)}
              className="relative flex flex-col items-center outline-none"
            >
              {hot === i && (
                <span className="pointer-events-none absolute -top-5 rounded-md bg-foreground px-1.5 text-[10px] leading-4 whitespace-nowrap text-background shadow-md">{a.name}</span>
              )}
              <span
                key={bounce?.i === i ? bounce.k : 0}
                className={`flex items-center justify-center rounded-[28%] ${bounce?.i === i ? 'c7-bounce' : ''} ${reduced && hot === i ? 'ring-2 ring-ring' : ''}`}
                style={{
                  width: s, height: s,
                  background: `linear-gradient(150deg, ${tint(i, 92)}, ${tint(i, 62)})`,
                  boxShadow: GLOSS,
                  transition: reduced ? undefined : 'width 120ms ease-out, height 120ms ease-out'
                }}
              >
                <a.Icon className="size-[55%] text-foreground" />
              </span>
              <span className={`mt-0.5 size-1 rounded-full ${running.includes(i) ? 'bg-foreground' : 'bg-transparent'}`} />
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ============================== 注册表 ============================== */

export const DEMOS_CAT7: DemoMap = {
  masonry: Masonry,
  'split-screen': SplitScreen,
  'asymmetric-layout': AsymmetricLayout,
  'hero-section': HeroSection,
  'sticky-nav': StickyNav,
  'responsive-grid': ResponsiveGrid,
  fab: Fab,
  'bottom-sheet': BottomSheet,
  drawer: Drawer,
  lightbox: Lightbox,
  'floating-dock': FloatingDock
}
