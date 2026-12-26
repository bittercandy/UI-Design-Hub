import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { ArrowDown, Bot, Check, FileDown, Loader2, Maximize2, Moon, Sparkles, Sun, Wrench } from 'lucide-react'
import { catalog, type Dims, type Mode } from '../lib/catalog'
import { optionBlock } from '../lib/rules'
import { PAGES } from '../lib/url'
import { TERMS } from '../craft/catalog'
import { cn } from '../lib/cn'

const reducedNow = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

// ---------- 标题：响应标题层特效 ----------

const GLYPHS = '#%&*+=<>/\\|[]{}01ABCDEFXYZ'

function useTyped(text: string, on: boolean) {
  const [n, setN] = useState(on ? 0 : text.length)
  useEffect(() => {
    if (!on || reducedNow()) { setN(text.length); return }
    setN(0)
    let i = 0
    const id = setInterval(() => { i++; setN(i); if (i >= text.length) clearInterval(id) }, 70)
    return () => clearInterval(id)
  }, [text, on])
  return n
}

function useScrambled(text: string, on: boolean) {
  const [out, setOut] = useState(text)
  useEffect(() => {
    if (!on || reducedNow()) { setOut(text); return }
    let frame = 0, raf = 0
    const total = 34
    const tick = () => {
      frame++
      const done = Math.floor((frame / total) * text.length)
      setOut(text.split('').map((ch, i) => (i < done || ch === ' ' || ch === '，' || ch === '。') ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0]).join(''))
      if (frame < total) raf = requestAnimationFrame(tick)
      else setOut(text)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [text, on])
  return out
}

const SIZED_FX = new Set(['typewriter', 'scramble', 'variable-font'])

/** 响应标题层特效的一段文字（首屏标题、分区标题、分类标题共用） */
export function FxText({ text, fx, caret }: { text: string; fx: string | null; caret?: boolean }) {
  const typed = useTyped(text, fx === 'typewriter')
  const scrambled = useScrambled(text, fx === 'scramble')
  const shown = fx === 'typewriter' ? text.slice(0, typed) : fx === 'scramble' ? scrambled : text
  const body = (
    <>
      {fx === 'kinetic'
        ? shown.split('').map((ch, j) => <span key={j} className="lv-kin" style={{ '--k': j } as CSSProperties}>{ch}</span>)
        : shown || '\u00a0'}
      {fx === 'typewriter' && caret !== false && typed < text.length && <span className="lv-caret" />}
    </>
  )
  // 文字宽度会随时间变化的特效（逐字打出 / 乱码 / 字重呼吸）：用不可见的完整文字占位锁住行盒，杜绝反复折行导致的整页跳动
  if (fx && SIZED_FX.has(fx)) {
    return (
      <span className="lv-title-text lv-fx-sized" data-text={text}>
        <span className="lv-fx-ghost" aria-hidden>{text}</span>
        <span className="lv-fx-live">{body}</span>
      </span>
    )
  }
  return <span className="lv-title-text" data-text={text}>{body}</span>
}

export function FxTitle({ lines, fx, id }: { lines: string[]; fx: string | null; id?: string }) {
  return (
    <h1 id={id} className="lv-title" aria-label={lines.join('')}>
      {lines.map((line, i) => (
        <span key={`${fx}-${i}`} className="lv-title-line block" aria-hidden>
          <FxText text={line} fx={fx} />
        </span>
      ))}
    </h1>
  )
}

// ---------- 便当格子 ----------

function CountUp({ value, digits = 0, suffix = '' }: { value: number; digits?: number; suffix?: string }) {
  const [shown, setShown] = useState(() => (reducedNow() ? value : 0))
  useEffect(() => {
    if (reducedNow()) { setShown(value); return }
    let raf = 0
    const t0 = performance.now(), dur = 1500
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / dur)
      setShown(value * (p === 1 ? 1 : 1 - Math.pow(2, -10 * p)))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return <span className="lv-num sr-num">{shown.toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}{suffix}</span>
}

function Tile({ i, tid, span, className, children, peek, onClick, skeleton, label }: {
  i: number; tid: number; span: string; className?: string; children: ReactNode; peek: string; onClick?: () => void; skeleton?: boolean; label: string
}) {
  return (
    <section aria-label={label} data-tile={tid} onClick={onClick} style={{ '--i': i } as CSSProperties}
      className={cn('lv-card flex min-w-0 flex-col overflow-hidden p-4', span, onClick && 'cursor-pointer', className)}>
      {children}
      <span className="lv-peek"><Maximize2 className="size-3.5" />{peek}</span>
      {skeleton && <span className="lv-skel" aria-hidden />}
    </section>
  )
}

const BARS = [34, 48, 41, 62, 55, 71, 66, 82, 74, 90, 86, 97]

function ChartTile() {
  const W = 300, H = 92
  const pts = BARS.map((v, i) => [(i / (BARS.length - 1)) * W, H - (v / 100) * H] as const)
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  return (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="sr-h text-sm">近 12 周导出</h3>
        <span className="lv-num sr-num text-xs text-success">+184%</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H + 4}`} className="mt-auto h-24 w-full" role="img" aria-label="近 12 周导出次数逐周上升">
        {BARS.map((v, i) => (
          <rect key={i} x={i * (W / BARS.length) + 4} y={H - (v / 100) * H * 0.7} width={W / BARS.length - 8} height={(v / 100) * H * 0.7}
            rx={3} className={i === BARS.length - 1 ? 'fill-chart-2' : 'fill-chart-2/25'} />
        ))}
        <polyline points={line} fill="none" strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" className="stroke-chart-1" />
      </svg>
    </>
  )
}

const PLAN = [`读取 ${catalog.presets.length} 套预设`, '比对四维与剪枝规则', '生成 tokens.css']
const ANSWER = '推荐 DATA-11：深色优先、等宽数字、紧凑密度，适合实时大屏。已校验对比度 ≥ 4.5:1，可一键导出。'

function AiTile() {
  const [step, setStep] = useState(0)
  const [chars, setChars] = useState(0)
  useEffect(() => {
    if (reducedNow()) { setStep(PLAN.length); setChars(ANSWER.length); return }
    let alive = true
    const timers: ReturnType<typeof setTimeout>[] = []
    const run = () => {
      if (!alive) return
      setStep(0); setChars(0)
      PLAN.forEach((_, i) => timers.push(setTimeout(() => alive && setStep(i + 1), 700 * (i + 1))))
      const start = 700 * (PLAN.length + 1)
      for (let c = 1; c <= ANSWER.length; c++) timers.push(setTimeout(() => alive && setChars(c), start + c * 38))
      timers.push(setTimeout(run, start + ANSWER.length * 38 + 3200))
    }
    run()
    return () => { alive = false; timers.forEach(clearTimeout) }
  }, [])
  const thinking = step < PLAN.length
  return (
    <>
      <div className="flex items-center gap-2">
        <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground"><Bot className="size-4" /></span>
        <h3 className="sr-h text-sm">风格助手</h3>
        <span className={cn('ml-auto inline-flex items-center gap-1 text-xs', thinking ? 'text-muted-foreground' : 'text-success')}>
          {thinking ? <><Loader2 className="size-3 animate-spin" />思考中</> : <><Check className="size-3" />已完成</>}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {PLAN.map((p, i) => (
          <span key={p} className={cn('inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[11px] transition-colors',
            i < step ? 'border-success/40 bg-success/10 text-success' : i === step ? 'border-primary/50 text-foreground' : 'border-border text-muted-foreground')}>
            {i < step ? <Check className="size-3" /> : <Wrench className="size-3" />}{p}
          </span>
        ))}
      </div>
      <p className="mt-3 min-h-[3.2em] text-sm leading-relaxed" aria-live="polite">
        {ANSWER.slice(0, chars)}{chars > 0 && chars < ANSWER.length && <span className="lv-caret" />}
      </p>
    </>
  )
}

/** 当前主题的 Token 实时色板 */
const SWATCHES = ['--background', '--foreground', '--primary', '--brand', '--chart-1', '--chart-2', '--chart-3', '--chart-5']
function TokenTile({ palette, mode }: { palette: string; mode: Mode }) {
  return (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="sr-h text-sm">实时 Token</h3>
        <span className="truncate font-mono text-[11px] text-muted-foreground">{palette} · {mode}</span>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-1.5">
        {SWATCHES.map(v => (
          <span key={v} title={`var(${v})`} className="aspect-square rounded-[calc(var(--radius)*0.6)] ring-1 ring-foreground/12 transition-colors duration-300" style={{ background: `var(${v})` }} />
        ))}
      </div>
      <p className="mt-auto pt-2 font-mono text-[11px] text-muted-foreground">--primary · --brand · --chart-1…8</p>
    </>
  )
}

/** 生成式插画：双色调 / 半调 / 色差 / 变形的承载面 */
export function Art({ className }: { className?: string }) {
  return (
    <div className={cn('lv-art relative overflow-hidden rounded-[calc(var(--lv-radius,var(--radius))*0.7)] bg-chart-1/15', className)}>
      <div className="lv-blob absolute top-[12%] left-[14%] h-[70%] w-[62%] bg-chart-1/70" style={{ borderRadius: '42% 58% 63% 37% / 41% 44% 56% 59%' }} />
      <div className="absolute right-[10%] bottom-[10%] size-[38%] rounded-full bg-brand/80 mix-blend-multiply" />
      <div className="absolute top-[18%] right-[18%] size-[18%] rounded-full border-2 border-foreground/70" />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
        <path d="M0 78 C 22 60, 40 92, 62 70 S 92 58, 100 66 L100 100 L0 100Z" className="fill-chart-3/55" />
      </svg>
    </div>
  )
}

function ControlTile({ dims, mode, hover, onMode, onDensity, onHover }: {
  dims: Dims; mode: Mode; hover: boolean; onMode: () => void; onDensity: (id: string) => void; onHover: () => void
}) {
  const row = 'flex items-center justify-between gap-3 py-1.5'
  return (
    <div className="flex flex-col divide-y divide-border" onClick={e => e.stopPropagation()}>
      <div className={row}>
        <span className="flex items-center gap-2 text-sm">{mode === 'dark' ? <Moon className="size-4" /> : <Sun className="size-4" />}深色模式</span>
        <button type="button" role="switch" aria-checked={mode === 'dark'} onClick={onMode} aria-label="切换深浅色"
          className={cn('relative h-6 w-11 rounded-full transition-colors', mode === 'dark' ? 'bg-primary' : 'bg-muted ring-1 ring-border')}>
          <span className={cn('absolute top-0.5 left-0.5 size-5 rounded-full bg-background shadow-sm transition-transform', mode === 'dark' && 'translate-x-5')} />
        </button>
      </div>
      <div className={row}>
        <span className="text-sm">信息密度</span>
        <div role="radiogroup" aria-label="信息密度" className="inline-flex rounded-full bg-muted p-0.5">
          {catalog.dimensions.density.map(o => {
            const block = dims.density === o.id ? undefined : optionBlock(dims, 'density', o.id, [mode])
            return (
              <button key={o.id} type="button" role="radio" aria-checked={dims.density === o.id} disabled={!!block} onClick={() => onDensity(o.id)}
                title={block ? '当前组合下不可选' : o.description}
                className={cn('h-7 rounded-full px-2.5 text-xs transition-colors disabled:opacity-35', dims.density === o.id ? 'bg-background font-strong shadow-sm' : 'text-muted-foreground')}>
                {o.name}
              </button>
            )
          })}
        </div>
      </div>
      <div className={row}>
        <span className="text-sm">悬停即预览整页</span>
        <button type="button" role="switch" aria-checked={hover} onClick={onHover} aria-label="悬停预览开关"
          className={cn('relative h-6 w-11 rounded-full transition-colors', hover ? 'bg-primary' : 'bg-muted ring-1 ring-border')}>
          <span className={cn('absolute top-0.5 left-0.5 size-5 rounded-full bg-background shadow-sm transition-transform', hover && 'translate-x-5')} />
        </button>
      </div>
    </div>
  )
}

/** FLIP：记录上一帧位置，顺序变化后从旧位置补间到新位置 */
function useFlip(container: RefObject<HTMLElement | null>, deps: unknown) {
  const prev = useRef(new Map<string, DOMRect>())
  useLayoutEffect(() => {
    const el = container.current
    if (!el) return
    const items = [...el.querySelectorAll<HTMLElement>('[data-tile]')]
    for (const it of items) {
      const k = it.dataset.tile!
      const before = prev.current.get(k)
      const now = it.getBoundingClientRect()
      if (before && !reducedNow() && (before.left !== now.left || before.top !== now.top)) {
        it.animate([
          { transform: `translate(${before.left - now.left}px, ${before.top - now.top}px) scale(${before.width / now.width}, ${before.height / now.height})`, transformOrigin: 'top left' },
          { transform: 'none', transformOrigin: 'top left' }
        ], { duration: 520, easing: 'cubic-bezier(.2,0,0,1)' })
      }
    }
    prev.current = new Map(items.map(it => [it.dataset.tile!, it.getBoundingClientRect()]))
  }, [container, deps])
}

/** 首屏信息徽章：数量全部读真实数据源，不写死 */
export const HERO_STATS = [
  { n: catalog.presets.length, label: '预设' },
  { n: TERMS.length, label: '展厅' },
  { n: PAGES.length, label: '样板' }
] as const

const SPANS = ['col-span-4', 'col-span-2', 'col-span-3', 'col-span-3', 'col-span-2', 'col-span-4']

export function Hero({ titleFx, enterKey, flip, countKey, aiKey, skeleton, dims, mode, hover, presetName,
  onMode, onDensity, onHover, onWall, onExport, onLightbox }: {
  titleFx: string | null; enterKey: string; flip: boolean; countKey: number; aiKey: number; skeleton: boolean
  dims: Dims; mode: Mode; hover: boolean; presetName: string
  onMode: () => void; onDensity: (id: string) => void; onHover: () => void; onWall: () => void; onExport: () => void; onLightbox: () => void
}) {
  const [order, setOrder] = useState([0, 1, 2, 3, 4, 5])
  const bento = useRef<HTMLDivElement>(null)
  useFlip(bento, order)
  // 开启 FLIP 时先自动演示一次重排，悬停预览也能看见
  useEffect(() => {
    if (!flip) return
    const id = setTimeout(() => setOrder(o => [...o.slice(1), o[0]]), 180)
    return () => clearTimeout(id)
  }, [flip])
  const promote = (i: number) => { if (flip) setOrder(o => [i, ...o.filter(x => x !== i)]) }

  const tiles: { label: string; peek: string; body: ReactNode; className?: string; onClick?: () => void }[] = [
    {
      label: '关键指标', peek: '数字随「数字递增动画」重播',
      body: (
        <div key={countKey} className="grid h-full grid-cols-3 gap-3 [container-type:inline-size]">
          {[
            { v: catalog.presets.length, s: '', l: '套基准预设' }, { v: 794, s: '+', l: '合法四维组合' }, { v: 6.5, s: ' ms', l: '平均换肤耗时', d: 1 }
          ].map(k => (
            <div key={k.l} className="flex min-w-0 flex-col justify-end">
              <span className="sr-h text-[clamp(1.25rem,7cqi,2.6rem)] leading-none whitespace-nowrap"><CountUp value={k.v} digits={k.d} suffix={k.s} /></span>
              <span className="mt-1.5 text-xs text-muted-foreground">{k.l}</span>
            </div>
          ))}
        </div>
      )
    },
    { label: '实时 Token 色板', peek: '色块直接读取当前主题变量', body: <TokenTile palette={dims.palette} mode={mode} /> },
    { label: '趋势图', peek: '图表色取自 --chart-1 / --chart-2', body: <ChartTile /> },
    { label: 'AI 流式思考', peek: '工具芯片 + 流式响应', body: <AiTile key={aiKey} /> },
    { label: '插画', peek: '点击放大（灯箱）', body: <Art className="h-full min-h-28" />, className: 'p-2', onClick: onLightbox },
    {
      label: '交互开关', peek: '开关真实改动整页',
      body: <ControlTile dims={dims} mode={mode} hover={hover} onMode={onMode} onDensity={onDensity} onHover={onHover} />
    }
  ]

  return (
    <div className="lv-hero-wrap w-full px-6 xl:px-8 pt-20 pb-8 max-md:px-4 max-md:pt-20 max-md:pb-8">
      <div className="lv-hero">
        <div className="lv-hero-copy flex min-w-0 flex-col items-start gap-5">
          <p className="lv-hero-badges" aria-label="主页概览">
            {HERO_STATS.map((b, i) => (
              <span key={b.label} className="contents">
                {i > 0 && <span aria-hidden className="lv-hero-dot">·</span>}
                <span className="lv-hero-badge"><span className="sr-num font-strong text-foreground">{b.n}</span> {b.label}</span>
              </span>
            ))}
          </p>
          <FxTitle key={titleFx ?? 'plain'} fx={titleFx} lines={['指向一种风格，', '整页立刻换上它。']} />
          <p className="max-w-[34em] text-[1.0625rem] leading-relaxed text-muted-foreground">
            {catalog.presets.length} 套基准预设、四维调色、9 大类 100 个质感术语都摊在这一页。悬停预览，点击锁定；导出的 DESIGN.md 与命令行逐字节一致。
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={onWall} className="lv-btn lv-btn-solid lv-magnet"><ArrowDown className="size-4" />逛 100 个术语</button>
            <button type="button" onClick={onExport} className="lv-btn lv-btn-ghost"><FileDown className="size-4" />导出当前风格</button>
          </div>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Sparkles className="size-4 text-primary" />正在使用 <span className="font-strong text-foreground">{presetName}</span>
          </p>
        </div>
        <div className="lv-hero-stage min-w-0">
          <div ref={bento} key={enterKey} className="lv-bento lv-enter w-full">
            {order.map((ti, pos) => {
              const t = tiles[ti]
              return (
                <Tile key={ti} tid={ti} i={pos} span={SPANS[pos]} label={t.label} peek={t.peek} className={t.className} skeleton={skeleton}
                  onClick={flip ? () => promote(ti) : t.onClick}>
                  {t.body}
                </Tile>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
