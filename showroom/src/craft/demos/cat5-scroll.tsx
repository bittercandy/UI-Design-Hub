import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject, type UIEvent } from 'react'
import type { DemoMap, DemoProps } from '../types'
import { useInView } from '../kit'
import './cat5-scroll.css'

// 滚动 Demo 注册表：每个 Demo 都在舞台内嵌一个独立滚动容器，绝不监听 window 滚动

/* ------------------------------------------------------------------ */
/* 本文件内的小工具                                                      */
/* ------------------------------------------------------------------ */

/** 舞台底部一行极小的玩法提示 */
function Tip({ children }: { children: ReactNode }) {
  return <p className="pointer-events-none min-w-0 truncate text-[11px] leading-4 text-muted-foreground">{children}</p>
}

/** 底部对比开关按钮 */
function Toggle({ on, onClick, children, label }: { on: boolean; onClick: () => void; children: ReactNode; label: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      onClick={onClick}
      className={`shrink-0 rounded-md border border-border px-2 py-0.5 text-[11px] leading-4 transition-colors ${on ? 'bg-primary text-primary-foreground' : 'bg-card text-foreground hover:bg-accent'}`}
    >
      {children}
    </button>
  )
}

/** 键盘滚动：在可聚焦的滚动容器上消费方向键/翻页键，并 preventDefault 避免触发外壳全局快捷键 */
function scrollByKey(e: KeyboardEvent<HTMLElement>, reduced: boolean, axis: 'x' | 'y' = 'y') {
  if (e.target !== e.currentTarget) return
  const el = e.currentTarget
  const size = axis === 'y' ? el.clientHeight : el.clientWidth
  const max = axis === 'y' ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth
  const cur = axis === 'y' ? el.scrollTop : el.scrollLeft
  const fwd = axis === 'y' ? 'ArrowDown' : 'ArrowRight'
  const back = axis === 'y' ? 'ArrowUp' : 'ArrowLeft'
  let to: number | null = null
  if (e.key === fwd) to = cur + 48
  else if (e.key === back) to = cur - 48
  else if (e.key === 'PageDown' || e.key === ' ') to = cur + size * 0.85
  else if (e.key === 'PageUp') to = cur - size * 0.85
  else if (e.key === 'Home') to = 0
  else if (e.key === 'End') to = max
  if (to === null) return
  e.preventDefault()
  const behavior: ScrollBehavior = reduced ? 'auto' : 'smooth'
  el.scrollTo(axis === 'y' ? { top: to, behavior } : { left: to, behavior })
}

const scrollerCls = 'c5-scroller absolute inset-0 overflow-y-auto overflow-x-hidden rounded-md border border-border'
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
/** 滚动进度 0~1 */
const progressY = (el: HTMLElement) => {
  const max = el.scrollHeight - el.clientHeight
  return max > 0 ? clamp01(el.scrollTop / max) : 0
}
const chart = (n: number) => `var(--chart-${((n % 8) + 8) % 8 + 1})`

/* ------------------------------------------------------------------ */
/* 1. 视差滚动 Parallax                                                 */
/* ------------------------------------------------------------------ */

function ParallaxDemo({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  // 减少动效时默认关闭视差，用户可手动开启
  const [on, setOn] = useState(!reduced)
  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    rootRef.current?.style.setProperty('--c5-y', String(e.currentTarget.scrollTop))
  }
  /** 图层位移：translateY = -scrollTop × factor（关闭视差时背景完全静止） */
  const layer = (factor: number): CSSProperties => ({
    transform: `translate3d(0, calc(var(--c5-y, 0) * ${on ? -factor : 0}px), 0)`,
    willChange: 'transform'
  })
  const sky = useId().replace(/:/g, '')
  return (
    <div ref={rootRef} className="absolute inset-0 flex flex-col gap-1.5 p-2.5" style={{ fontFamily: 'var(--typo-body)' }}>
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-md border border-border">
        {/* 背景：天空 + 太阳 + 远山 + 近山，各自按不同系数位移 */}
        <div aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(to bottom, color-mix(in oklch, var(--chart-1) 28%, var(--background)), var(--background))` }} />
        <div aria-hidden className="absolute left-[16%] top-[12%] h-9 w-9 rounded-full" style={{ ...layer(0.08), background: 'radial-gradient(circle at 35% 35%, color-mix(in oklch, var(--warning) 70%, white 30%), var(--warning))', boxShadow: '0 0 24px color-mix(in oklch, var(--warning) 45%, transparent)' }} />
        <div aria-hidden className="absolute inset-x-0 top-[48%]" style={layer(0.18)}>
          <svg viewBox="0 0 100 20" preserveAspectRatio="none" className="block h-10 w-full">
            <defs>
              <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" style={{ stopColor: 'color-mix(in oklch, var(--chart-2) 55%, var(--background))' }} />
                <stop offset="1" style={{ stopColor: 'color-mix(in oklch, var(--chart-2) 40%, var(--background))' }} />
              </linearGradient>
            </defs>
            <polygon points="0,14 12,4 24,12 38,1 52,11 66,3 80,12 92,5 100,9 100,20 0,20" style={{ fill: `url(#${sky})` }} />
          </svg>
          <div className="h-[420px]" style={{ background: 'color-mix(in oklch, var(--chart-2) 40%, var(--background))' }} />
        </div>
        <div aria-hidden className="absolute inset-x-0 top-[76%]" style={layer(0.35)}>
          <svg viewBox="0 0 100 20" preserveAspectRatio="none" className="block h-8 w-full">
            <path d="M0,12 C15,2 28,4 40,10 C55,18 70,2 85,8 C92,11 96,9 100,7 L100,20 L0,20 Z" style={{ fill: 'color-mix(in oklch, var(--chart-3) 70%, var(--background))' }} />
          </svg>
          <div className="h-[420px]" style={{ background: 'color-mix(in oklch, var(--chart-3) 70%, var(--background))' }} />
        </div>
        {/* 前景：独立滚动容器，内容按 1.0× 正常滚动 */}
        <div
          className="c5-scroller absolute inset-0 overflow-y-auto overflow-x-hidden"
          tabIndex={0}
          role="region"
          aria-label="视差示例滚动区域"
          onScroll={onScroll}
          onKeyDown={e => scrollByKey(e, reduced)}
        >
          <div className="flex flex-col items-start gap-12 px-3 pb-24 pt-16">
            {['前景 1.0×', '近山 0.35×', '远山 0.18×', '太阳 0.08×'].map((t, i) => (
              <div key={t} className={`rounded-md bg-card/90 px-2.5 py-1.5 text-xs text-card-foreground shadow-md ${i % 2 ? 'self-end' : ''}`}>
                <span className="font-medium" style={{ fontFamily: 'var(--typo-heading)' }}>{t}</span>
                <span className="ml-1.5 text-muted-foreground">{i === 0 ? '和内容同速' : '越远越慢'}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <Tip>在框内滚动，看远近图层错速移动</Tip>
        <Toggle on={on} onClick={() => setOn(v => !v)} label="切换视差">{on ? '视差 开' : '视差 关'}</Toggle>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 2. 滚动显现 Scroll Reveal                                            */
/* ------------------------------------------------------------------ */

function RevealCard({ i, rootRef, once, reduced }: { i: number; rootRef: RefObject<HTMLDivElement | null>; once: boolean; reduced: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const shown = useInView(ref, { root: rootRef, threshold: 0.4, once })
  const style: CSSProperties = reduced
    ? { opacity: shown ? 1 : 0.15 }
    : {
        opacity: shown ? 1 : 0,
        transform: shown ? 'none' : 'translateY(16px) scale(0.96)',
        transition: `opacity 420ms ease ${(i % 2) * 80}ms, transform 520ms cubic-bezier(.2,.8,.2,1) ${(i % 2) * 80}ms`
      }
  return (
    <div ref={ref} className="rounded-md border border-border bg-card p-2 shadow-sm" style={style}>
      <div className="mb-1.5 h-6 rounded-sm" style={{ background: `linear-gradient(120deg, ${chart(i)}, color-mix(in oklch, ${chart(i + 3)} 60%, var(--card)))` }} />
      <div className="text-[11px] font-medium text-card-foreground" style={{ fontFamily: 'var(--typo-heading)' }}>卡片 {String(i + 1).padStart(2, '0')}</div>
      <div className="mt-1 h-1.5 w-4/5 rounded-full bg-muted" />
    </div>
  )
}

function ScrollRevealDemo({ reduced }: DemoProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [once, setOnce] = useState(true)
  return (
    <div className="absolute inset-0 flex flex-col gap-1.5 p-2.5" style={{ fontFamily: 'var(--typo-body)' }}>
      <div className="relative min-h-0 flex-1">
        <div ref={boxRef} className={`${scrollerCls} bg-surface-sunken`} tabIndex={0} role="region" aria-label="滚动显现示例滚动区域" onKeyDown={e => scrollByKey(e, reduced)}>
          {/* key 随 once 变化而重建，切换模式后重新观察 */}
          <div key={String(once)} className="grid grid-cols-2 gap-2 p-2">
            {Array.from({ length: 12 }, (_, i) => <RevealCard key={i} i={i} rootRef={boxRef} once={once} reduced={reduced} />)}
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <Tip>在框内滚动，卡片进入视口时浮现</Tip>
        <Toggle on={!once} onClick={() => setOnce(v => !v)} label="切换是否每次进入都重播">{once ? '仅一次' : '每次重播'}</Toggle>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 3. 滚动吸附 Scroll Snap                                              */
/* ------------------------------------------------------------------ */

const SNAP_PAGES = ['封面', '特性', '数据', '案例', '开始']

function ScrollSnapDemo({ reduced }: DemoProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [snap, setSnap] = useState(true)
  const [idx, setIdx] = useState(0)
  const onScroll = () => {
    const el = boxRef.current
    if (!el || !el.clientHeight) return
    setIdx(Math.min(SNAP_PAGES.length - 1, Math.round(el.scrollTop / el.clientHeight)))
  }
  const go = (i: number) => {
    const el = boxRef.current
    if (!el) return
    const n = Math.min(SNAP_PAGES.length - 1, Math.max(0, i))
    el.scrollTo({ top: n * el.clientHeight, behavior: reduced ? 'auto' : 'smooth' })
  }
  // mandatory 吸附下 scrollTo(当前 + 48px) 会被浏览器吸回原页，因此吸附开启时按键直接按整页跳转
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const el = boxRef.current
    if (!snap || !el || e.target !== e.currentTarget || !el.clientHeight) { scrollByKey(e, reduced); return }
    const cur = Math.round(el.scrollTop / el.clientHeight)
    let to: number | null = null
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') to = cur + 1
    else if (e.key === 'ArrowUp' || e.key === 'PageUp') to = cur - 1
    else if (e.key === 'Home') to = 0
    else if (e.key === 'End') to = SNAP_PAGES.length - 1
    if (to === null) return
    e.preventDefault()
    go(to)
  }
  return (
    <div className="absolute inset-0 flex flex-col gap-1.5 p-2.5" style={{ fontFamily: 'var(--typo-body)' }}>
      <div className="relative min-h-0 flex-1">
        <div
          ref={boxRef}
          className={`${scrollerCls} bg-surface-sunken ${snap ? 'snap-y snap-mandatory' : ''}`}
          tabIndex={0}
          role="region"
          aria-label="滚动吸附示例滚动区域"
          onScroll={onScroll}
          onKeyDown={onKey}
        >
          {SNAP_PAGES.map((t, i) => (
            <section key={t} className="h-full snap-start snap-always p-2 pr-7">
              <div
                className="flex h-full flex-col justify-end rounded-md p-3 shadow-sm"
                style={{ background: `linear-gradient(150deg, color-mix(in oklch, ${chart(i)} 75%, var(--card)), color-mix(in oklch, ${chart(i + 2)} 35%, var(--card)))` }}
              >
                <span className="text-3xl font-semibold leading-none text-foreground/80" style={{ fontFamily: 'var(--typo-heading)' }}>{String(i + 1).padStart(2, '0')}</span>
                <span className="mt-1 text-xs text-foreground">{t}</span>
              </div>
            </section>
          ))}
        </div>
        {/* 右侧页码指示器，可点击跳页 */}
        <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 flex-col gap-1.5">
          {SNAP_PAGES.map((t, i) => (
            <button
              key={t}
              type="button"
              aria-label={`跳到第 ${i + 1} 页：${t}`}
              onClick={() => go(i)}
              className={`w-1.5 rounded-full transition-all ${i === idx ? 'h-4 bg-primary' : 'h-1.5 bg-foreground/30 hover:bg-foreground/60'}`}
            />
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <Tip>在框内滚动后松手，自动对齐到整页</Tip>
        <Toggle on={snap} onClick={() => setSnap(v => !v)} label="切换滚动吸附">{snap ? '吸附 开' : '吸附 关'}</Toggle>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 4. 滚动驱动动画 Scroll-Driven Animation                               */
/* ------------------------------------------------------------------ */

/** 浏览器是否原生支持 CSS 滚动时间轴 */
const NATIVE_SDA = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('animation-timeline: scroll()')

function ScrollDrivenDemo({ reduced }: DemoProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  // JS 回退：仅在不支持 animation-timeline 时于 onScroll 中计算进度并写入 CSS 变量
  const fallback = useCallback(() => {
    const el = boxRef.current
    if (!el || NATIVE_SDA) return
    el.style.setProperty('--c5-p', String(progressY(el)))
    const H = el.clientHeight
    el.querySelectorAll<HTMLElement>('.c5-sd-card').forEach(card => {
      const top = card.offsetTop - el.scrollTop
      // 对应 animation-range: entry 0% cover 40%
      const v = clamp01((H - top) / (0.4 * (H + card.offsetHeight)))
      card.style.setProperty('--c5-v', v.toFixed(3))
    })
  }, [])
  useEffect(() => { fallback() }, [fallback])
  return (
    <div className="absolute inset-0 flex flex-col gap-1.5 p-2.5" style={{ fontFamily: 'var(--typo-body)' }}>
      <div className="relative min-h-0 flex-1">
        <div
          ref={boxRef}
          className={`${scrollerCls} bg-surface-sunken ${reduced ? 'c5-sd-static' : ''}`}
          tabIndex={0}
          role="region"
          aria-label="滚动驱动动画示例滚动区域"
          onScroll={fallback}
          onKeyDown={e => scrollByKey(e, reduced)}
        >
          {/* 顶部进度条：scaleX 由 scroll() 时间轴驱动 */}
          <div className="sticky top-0 z-[2] h-1 bg-muted">
            <div className="c5-sd-bar h-full bg-primary" />
          </div>
          <div className="sticky top-2 z-[1] -mb-9 ml-2 mr-auto flex h-9 w-fit items-center gap-1.5">
            <div
              aria-hidden
              className="c5-sd-ring h-8 w-8 rounded-full shadow-md"
              style={{ background: 'conic-gradient(var(--primary) 0 28%, var(--brand) 28% 52%, var(--muted) 52% 100%)', maskImage: 'radial-gradient(circle, transparent 38%, var(--foreground) 40%)', WebkitMaskImage: 'radial-gradient(circle, transparent 38%, var(--foreground) 40%)' }}
            />
            <span className="rounded-md bg-card/90 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground shadow-sm" style={{ fontFamily: 'var(--typo-mono)' }}>
              {NATIVE_SDA ? 'CSS 原生' : 'JS 回退'}
            </span>
          </div>
          <div className="flex flex-col gap-3 px-3 pb-10 pt-12">
            <p className="text-right text-[11px] text-muted-foreground">animation-timeline: view()</p>
            {Array.from({ length: 7 }, (_, i) => (
              <div key={i} className="c5-sd-card flex items-center gap-2 rounded-md border border-border bg-card p-2 shadow-sm">
                <span className="h-7 w-7 shrink-0 rounded-md" style={{ background: chart(i) }} />
                <span className="text-xs text-card-foreground">关键帧进度 = 可见进度 #{i + 1}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <Tip>在框内滚动，动画进度跟随滚动位置（可倒放）</Tip>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 5. 粘性滚动 Sticky Scroll                                            */
/* ------------------------------------------------------------------ */

const STICKY_GROUPS: { title: string; items: string[] }[] = [
  { title: '设计', items: ['需求评审', '线框图', '视觉稿', '交互标注'] },
  { title: '开发', items: ['接口契约', '组件实现', '单元测试', '代码审查'] },
  { title: '测试', items: ['冒烟测试', '回归测试', '性能压测'] },
  { title: '发布', items: ['灰度 5%', '全量上线', '复盘'] }
]

function StickyScrollDemo({ reduced }: DemoProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [sticky, setSticky] = useState(true)
  const [cur, setCur] = useState(0)
  const onScroll = () => {
    const el = boxRef.current
    if (!el) return
    // 当前分组 = 最后一个顶部已越过容器顶端的分组（section 本身不吸附，offsetTop 稳定）
    let c = 0
    el.querySelectorAll<HTMLElement>('section[data-g]').forEach((s, i) => { if (s.offsetTop <= el.scrollTop + 1) c = i })
    setCur(c)
  }
  return (
    <div className="absolute inset-0 flex flex-col gap-1.5 p-2.5" style={{ fontFamily: 'var(--typo-body)' }}>
      <div className="relative min-h-0 flex-1">
        <div
          ref={boxRef}
          key={String(sticky)}
          className={`${scrollerCls} bg-card`}
          tabIndex={0}
          role="region"
          aria-label="粘性滚动示例滚动区域"
          onScroll={onScroll}
          onKeyDown={e => scrollByKey(e, reduced)}
        >
          {STICKY_GROUPS.map((g, gi) => (
            <section key={g.title} data-g className="relative">
              <h4
                className={`${sticky ? 'sticky top-0' : ''} z-[1] flex items-center gap-2 border-b border-border px-2.5 py-1 text-xs backdrop-blur-sm transition-colors ${sticky && gi === cur ? 'bg-primary text-primary-foreground shadow-md' : 'bg-muted/90 text-foreground'}`}
                style={{ fontFamily: 'var(--typo-heading)' }}
              >
                <span>{gi + 1}. {g.title}</span>
                <span className="text-[10px] opacity-75">{g.items.length} 项</span>
              </h4>
              <ul>
                {g.items.map(it => (
                  <li key={it} className="flex items-center gap-2 border-b border-border/60 px-2.5 py-2 text-xs text-card-foreground">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: chart(gi * 2) }} />
                    {it}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <Tip>在框内滚动，分组标题吸顶并被下一组推走</Tip>
        <Toggle on={sticky} onClick={() => { setSticky(v => !v); setCur(0) }} label="切换 position: sticky">{sticky ? 'sticky 开' : 'sticky 关'}</Toggle>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 6. 横向滚动 Horizontal Scroll                                        */
/* ------------------------------------------------------------------ */

const H_PANELS = ['Discover', 'Design', 'Build', 'Launch', 'Grow']
// 每个面板占舞台宽 70%，轨道总宽 350%；最大位移 = (3.5W − W) / 3.5W ≈ 71.43% 轨道宽
const H_TRACK_PCT = H_PANELS.length * 70
const H_MAX_SHIFT = (1 - 100 / H_TRACK_PCT) * 100

function HPanel({ t, i }: { t: string; i: number }) {
  return (
    <div className="h-full shrink-0 p-1.5" style={{ width: `${100 / H_PANELS.length}%` }}>
      <div
        className="flex h-full flex-col justify-between rounded-md p-2.5 shadow-sm"
        style={{ background: `linear-gradient(135deg, color-mix(in oklch, ${chart(i + 1)} 70%, var(--card)), color-mix(in oklch, ${chart(i + 4)} 30%, var(--card)))` }}
      >
        <span className="font-mono text-[10px] text-foreground/70" style={{ fontFamily: 'var(--typo-mono)' }}>0{i + 1} / 0{H_PANELS.length}</span>
        <span className="text-lg font-semibold text-foreground" style={{ fontFamily: 'var(--typo-heading)' }}>{t}</span>
      </div>
    </div>
  )
}

function HorizontalScrollDemo({ reduced }: DemoProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<'pin' | 'native'>('pin')
  const onPinScroll = (e: UIEvent<HTMLDivElement>) => {
    const p = progressY(e.currentTarget)
    if (trackRef.current) trackRef.current.style.transform = `translate3d(${-p * H_MAX_SHIFT}%, 0, 0)`
    if (barRef.current) barRef.current.style.transform = `scaleX(${p})`
  }
  const onNativeScroll = (e: UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    const max = el.scrollWidth - el.clientWidth
    if (barRef.current) barRef.current.style.transform = `scaleX(${max > 0 ? el.scrollLeft / max : 0})`
  }
  return (
    <div className="absolute inset-0 flex flex-col gap-1.5 p-2.5" style={{ fontFamily: 'var(--typo-body)' }}>
      <div className="relative min-h-0 flex-1">
        {mode === 'pin' ? (
          <div key="pin" className={`${scrollerCls} bg-surface-sunken`} tabIndex={0} role="region" aria-label="纵向滚动驱动横向轨道" onScroll={onPinScroll} onKeyDown={e => scrollByKey(e, reduced)}>
            {/* 外层高 400%（= 3 屏滚动距离），舞台 sticky 高 25%（= 一屏） */}
            <div className="relative h-[400%]">
              <div className="sticky top-0 h-1/4 overflow-hidden">
                <div ref={trackRef} className="flex h-full" style={{ width: `${H_TRACK_PCT}%`, willChange: 'transform' }}>
                  {H_PANELS.map((t, i) => <HPanel key={t} t={t} i={i} />)}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div key="native" className="c5-scroller absolute inset-0 overflow-x-auto overflow-y-hidden rounded-md border border-border bg-surface-sunken" tabIndex={0} role="region" aria-label="原生横向滚动轨道" onScroll={onNativeScroll} onKeyDown={e => scrollByKey(e, reduced, 'x')}>
            <div className="flex h-full" style={{ width: `${H_TRACK_PCT}%` }}>
              {H_PANELS.map((t, i) => <HPanel key={t} t={t} i={i} />)}
            </div>
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-2 bottom-1.5 h-1 overflow-hidden rounded-full bg-foreground/15">
          <div ref={barRef} className="h-full origin-left rounded-full bg-primary" style={{ transform: 'scaleX(0)' }} />
        </div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <Tip>{mode === 'pin' ? '在框内上下滚动，轨道横向平移' : '在框内左右滑动（Shift+滚轮）'}</Tip>
        <Toggle on={mode === 'pin'} onClick={() => { setMode(m => (m === 'pin' ? 'native' : 'pin')); if (barRef.current) barRef.current.style.transform = 'scaleX(0)' }} label="切换纵转横与原生横滑">{mode === 'pin' ? '纵转横' : '原生横滑'}</Toggle>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 7. 滚动进度 Scroll Progress                                          */
/* ------------------------------------------------------------------ */

const ARTICLE = [
  '阅读进度条让用户知道自己读到了哪里、还剩多少，是长文页面最朴素的导航。',
  '进度 = 已滚距离 ÷ 可滚总距离。分母要减去容器自身高度，否则永远到不了 100%。',
  '顶部细条适合沉浸阅读，右上角圆环适合同时展示百分比；两者都应只用 transform 更新。',
  '当用户读过三成，出现“回到顶部”按钮，比一开始就常驻更克制。',
  '估算剩余时间时，按每分钟 300 字左右换算中文阅读速度即可。',
  '读到这里，进度应该已经接近完成。试试点右下角按钮回到顶部。'
]

function ScrollProgressDemo({ reduced }: DemoProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [p, setP] = useState(0)
  const R = 9
  const C = 2 * Math.PI * R
  const totalSec = 48
  return (
    <div className="absolute inset-0 flex flex-col gap-1.5 p-2.5" style={{ fontFamily: 'var(--typo-body)' }}>
      <div className="relative min-h-0 flex-1">
        <div
          ref={boxRef}
          className={`${scrollerCls} bg-card`}
          tabIndex={0}
          role="region"
          aria-label="长文阅读示例滚动区域"
          onScroll={e => setP(progressY(e.currentTarget))}
          onKeyDown={e => scrollByKey(e, reduced)}
        >
          <article className="space-y-2.5 px-3 pb-6 pr-12 pt-4 text-xs leading-relaxed text-card-foreground">
            <h4 className="text-sm font-semibold" style={{ fontFamily: 'var(--typo-heading)' }}>如何做一个阅读进度条</h4>
            {ARTICLE.map((t, i) => <p key={i}>{t}</p>)}
          </article>
        </div>
        {/* 顶部进度条 */}
        <div className="pointer-events-none absolute inset-x-px top-px h-1 overflow-hidden rounded-t-md">
          <div className="h-full origin-left bg-primary" style={{ transform: `scaleX(${p})` }} />
        </div>
        {/* 右上角进度圆环 */}
        <div className="pointer-events-none absolute right-2.5 top-8 flex flex-col items-center" role="status" aria-label={`阅读进度 ${Math.round(p * 100)}%`}>
          <svg viewBox="0 0 24 24" className="h-8 w-8 -rotate-90">
            <circle cx="12" cy="12" r={R} fill="none" strokeWidth="3" style={{ stroke: 'var(--muted)' }} />
            <circle cx="12" cy="12" r={R} fill="none" strokeWidth="3" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - p)} style={{ stroke: 'var(--brand)' }} />
          </svg>
          <span className="mt-0.5 font-mono text-[10px] text-muted-foreground" style={{ fontFamily: 'var(--typo-mono)' }}>{Math.round(p * 100)}%</span>
        </div>
        {/* 回到顶部：读过 30% 后出现 */}
        <button
          type="button"
          aria-label="回到顶部"
          tabIndex={p > 0.3 ? 0 : -1}
          onClick={() => boxRef.current?.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })}
          className="absolute bottom-2 right-2.5 rounded-md bg-primary px-2 py-1 text-[11px] text-primary-foreground shadow-md"
          style={{
            opacity: p > 0.3 ? 1 : 0,
            transform: p > 0.3 || reduced ? 'none' : 'translateY(8px)',
            pointerEvents: p > 0.3 ? 'auto' : 'none',
            transition: reduced ? 'none' : 'opacity 200ms ease, transform 200ms ease'
          }}
        >
          ↑ 顶部
        </button>
      </div>
      <Tip>在框内滚动阅读 · 剩余约 {Math.ceil((1 - p) * totalSec)} 秒</Tip>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 8. 滚动逐帧控制 Scroll Scrubbing                                     */
/* ------------------------------------------------------------------ */

const FRAMES = 24

/** 第 f 帧（0~23）的花朵绽放画面：0~7 茎生长，8~15 花瓣展开，16~23 日出 */
function BloomFrame({ f, gid }: { f: number; gid: string }) {
  const stem = clamp01(f / 7)
  const open = clamp01((f - 8) / 7)
  const sun = clamp01((f - 16) / 7)
  return (
    <svg viewBox="0 0 200 110" preserveAspectRatio="xMidYMid meet" className="h-full w-full" aria-hidden>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: `color-mix(in oklch, var(--chart-1) ${10 + sun * 35}%, var(--background))` }} />
          <stop offset="1" style={{ stopColor: 'var(--background)' }} />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="200" height="110" style={{ fill: `url(#${gid})` }} />
      {/* 太阳：16 帧后升起 */}
      <circle cx="42" cy={100 - sun * 70} r={12} style={{ fill: 'var(--warning)', opacity: sun > 0 ? 0.4 + sun * 0.6 : 0 }} />
      <line x1="0" y1="100" x2="200" y2="100" strokeWidth="1.5" style={{ stroke: 'var(--border)' }} />
      {/* 茎：stroke-dashoffset 逐帧绘制 */}
      <path d="M100,100 C96,86 106,70 100,52" fill="none" strokeWidth="3" strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - stem} style={{ stroke: 'var(--success)' }} />
      {f >= 5 && <ellipse cx="92" cy="80" rx={4 + clamp01((f - 5) / 3) * 5} ry="3" transform="rotate(-30 92 80)" style={{ fill: 'var(--success)' }} />}
      {f >= 6 && <ellipse cx="108" cy="72" rx={4 + clamp01((f - 6) / 3) * 5} ry="3" transform="rotate(30 108 72)" style={{ fill: 'var(--success)' }} />}
      {/* 花瓣：8 帧后逐帧张开 */}
      {f >= 8 && (
        <g transform="translate(100 50)">
          {Array.from({ length: 8 }, (_, i) => (
            <ellipse
              key={i}
              cx="0"
              cy={-4 - open * 8}
              rx={2 + open * 4}
              ry={4 + open * 7}
              transform={`rotate(${i * 45 + open * 20})`}
              style={{ fill: i % 2 ? 'var(--chart-5)' : 'var(--chart-1)', opacity: 0.85 }}
            />
          ))}
          <circle r={3 + open * 3} style={{ fill: 'var(--warning)' }} />
        </g>
      )}
      {/* 最后一帧的光点 */}
      {f === FRAMES - 1 && [[72, 30], [130, 26], [62, 60], [140, 58]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.6" style={{ fill: 'var(--brand)' }} />)}
    </svg>
  )
}

function ScrollScrubbingDemo({ reduced }: DemoProps) {
  const [frame, setFrame] = useState(0)
  const gid = useId().replace(/:/g, '')
  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    const f = Math.min(FRAMES - 1, Math.floor(progressY(e.currentTarget) * FRAMES))
    // 仅帧号变化时才触发重绘
    setFrame(prev => (prev === f ? prev : f))
  }
  return (
    <div className="absolute inset-0 flex flex-col gap-1.5 p-2.5" style={{ fontFamily: 'var(--typo-body)' }}>
      <div className="relative min-h-0 flex-1">
        <div className={`${scrollerCls} bg-card`} tabIndex={0} role="region" aria-label="逐帧控制示例滚动区域" onScroll={onScroll} onKeyDown={e => scrollByKey(e, reduced)}>
          <div className="relative h-[400%]">
            <div className="sticky top-0 flex h-1/4 flex-col">
              <div className="min-h-0 flex-1">
                <BloomFrame f={frame} gid={gid} />
              </div>
              {/* 胶片条：24 格，当前帧高亮 */}
              <div className="flex items-center gap-1.5 px-2 pb-1.5">
                <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-muted-foreground" style={{ fontFamily: 'var(--typo-mono)' }}>
                  帧 {String(frame + 1).padStart(2, '0')}/{FRAMES}
                </span>
                <div className="flex h-2 flex-1 gap-px">
                  {Array.from({ length: FRAMES }, (_, i) => (
                    <span key={i} className={`flex-1 rounded-[1px] ${i === frame ? 'bg-primary' : i < frame ? 'bg-primary/35' : 'bg-muted'}`} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <Tip>在框内上下滚动，逐帧正放 / 倒放花开</Tip>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 9. 滚动叙事 Scrollytelling                                           */
/* ------------------------------------------------------------------ */

const STORY = [
  { t: '1. 原始数据', d: '六个城市的样本，先以散点呈现。' },
  { t: '2. 变成柱状', d: '散点落地成柱，高度即数值。' },
  { t: '3. 排序', d: '从低到高排好，差距一目了然。' },
  { t: '4. 聚焦冠军', d: '其余淡出，只突出最大值。' }
]
const STORY_VALUES = [35, 70, 50, 90, 25, 60]
const STORY_RANK = (() => {
  const order = STORY_VALUES.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v)
  const rank: number[] = []
  order.forEach((o, r) => { rank[o.i] = r })
  return rank
})()
const STORY_MAX = STORY_VALUES.indexOf(Math.max(...STORY_VALUES))

function ScrollytellingDemo({ reduced }: DemoProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState(0)
  // 以容器中线为激活线：最后一个顶部越过中线的步骤即当前步骤；滚到底时强制最后一步
  const onScroll = () => {
    const root = boxRef.current
    if (!root) return
    const line = root.scrollTop + root.clientHeight / 2
    let cur = 0
    root.querySelectorAll<HTMLElement>('[data-step]').forEach((n, i) => { if (n.offsetTop <= line) cur = i })
    if (root.scrollTop >= root.scrollHeight - root.clientHeight - 2) cur = STORY.length - 1
    setStep(prev => (prev === cur ? prev : cur))
  }
  const goStep = (i: number) => {
    const root = boxRef.current
    const el = root?.querySelector<HTMLElement>(`[data-step="${i}"]`)
    if (root && el) root.scrollTo({ top: el.offsetTop - root.clientHeight / 2 + el.offsetHeight / 2, behavior: reduced ? 'auto' : 'smooth' })
  }
  const ease = reduced ? 'none' : 'all 500ms cubic-bezier(.2,.8,.2,1)'
  return (
    <div className="absolute inset-0 flex flex-col gap-1.5 p-2.5" style={{ fontFamily: 'var(--typo-body)' }}>
      <div className="flex min-h-0 flex-1 gap-2">
        {/* 左：叙事文字（独立滚动容器） */}
        <div className="relative w-[48%] shrink-0">
          <div ref={boxRef} className={`${scrollerCls} bg-card`} tabIndex={0} role="region" aria-label="叙事文字滚动区域" onScroll={onScroll} onKeyDown={e => scrollByKey(e, reduced)}>
            <div className="px-2.5 pb-12 pt-10">
              {STORY.map((s, i) => (
                <div key={s.t} data-step={i} className={`mb-10 rounded-md border p-2 transition-colors ${i === step ? 'border-primary bg-accent' : 'border-border'}`}>
                  <div className="text-xs font-semibold text-foreground" style={{ fontFamily: 'var(--typo-heading)' }}>{s.t}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{s.d}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
        {/* 右：图形随步骤切换状态 */}
        <div className="flex min-w-0 flex-1 flex-col rounded-md border border-border bg-surface-sunken p-2">
          <div className="relative min-h-0 flex-1" aria-live="polite" aria-label={`当前步骤：${STORY[step].t}`}>
            {STORY_VALUES.map((v, i) => {
              const pos = step >= 2 ? STORY_RANK[i] : i
              const bar = step >= 1
              const dim = step === 3 && i !== STORY_MAX
              const style: CSSProperties = {
                left: `${pos * (100 / 6) + 2}%`,
                width: bar ? `${100 / 6 - 4}%` : '8px',
                height: bar ? `${v}%` : '8px',
                bottom: bar ? '0%' : `${v * 0.85}%`,
                borderRadius: bar ? '3px 3px 0 0' : '999px',
                background: step === 3 && i === STORY_MAX ? 'var(--brand)' : chart(i),
                opacity: dim ? 0.25 : 1,
                transition: ease
              }
              return <span key={i} className="absolute" style={style} />
            })}
            {step === 3 && (
              <span className="absolute left-0 top-0 rounded-sm bg-brand px-1 font-mono text-[10px] text-brand-foreground" style={{ fontFamily: 'var(--typo-mono)' }}>MAX 90</span>
            )}
          </div>
          <div className="mt-1.5 flex justify-center gap-1.5">
            {STORY.map((s, i) => (
              <button key={s.t} type="button" aria-label={`跳到${s.t}`} onClick={() => goStep(i)} className={`h-1.5 rounded-full transition-all ${i === step ? 'w-4 bg-primary' : 'w-1.5 bg-foreground/30 hover:bg-foreground/60'}`} />
            ))}
          </div>
        </div>
      </div>
      <Tip>在左侧框内滚动，右侧图形随步骤变化</Tip>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 10. 无限滚动 Infinite Scroll                                         */
/* ------------------------------------------------------------------ */

const PAGE_SIZE = 6
const MAX_PAGES = 4
const FEED_TEXT = ['发布了新版本', '分享了一张设计稿', '评论了你的提案', '合并了 PR', '更新了文档', '关注了项目']

function InfiniteScrollDemo({ reduced }: DemoProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const [pages, setPages] = useState(1)
  const [loading, setLoading] = useState(false)
  const done = pages >= MAX_PAGES
  // 哨兵进入视口 → 模拟异步加载；每次状态变化重建观察器，以便加载后哨兵仍可见时继续加载
  useEffect(() => {
    const root = boxRef.current
    const s = sentinelRef.current
    if (!root || !s || loading || done) return
    const io = new IntersectionObserver(([en]) => { if (en.isIntersecting) setLoading(true) }, { root, rootMargin: '0px 0px 24px 0px' })
    io.observe(s)
    return () => io.disconnect()
  }, [loading, done, pages])
  useEffect(() => {
    if (!loading) return
    const t = window.setTimeout(() => { setPages(p => p + 1); setLoading(false) }, reduced ? 450 : 800)
    return () => window.clearTimeout(t)
  }, [loading, reduced])
  const count = pages * PAGE_SIZE
  return (
    <div className="absolute inset-0 flex flex-col gap-1.5 p-2.5" style={{ fontFamily: 'var(--typo-body)' }}>
      <div className="relative min-h-0 flex-1">
        <div ref={boxRef} className={`${scrollerCls} bg-card`} tabIndex={0} role="region" aria-label="无限滚动信息流" aria-busy={loading} onKeyDown={e => scrollByKey(e, reduced)}>
          <ul>
            {Array.from({ length: count }, (_, i) => (
              <li key={i} className="flex items-center gap-2 border-b border-border/60 px-2.5 py-1.5">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] font-semibold text-foreground" style={{ background: `color-mix(in oklch, ${chart(i)} 55%, var(--card))` }}>
                  {String.fromCharCode(65 + (i % 26))}
                </span>
                <span className="min-w-0 truncate text-xs text-card-foreground">
                  <span className="font-medium">动态 #{i + 1}</span>
                  <span className="ml-1 text-muted-foreground">{FEED_TEXT[i % FEED_TEXT.length]}</span>
                </span>
              </li>
            ))}
          </ul>
          {loading && (
            <div role="status" aria-label="加载中">
              {[0, 1, 2].map(k => (
                <div key={k} className={`flex items-center gap-2 border-b border-border/60 px-2.5 py-1.5 ${reduced ? '' : 'c5-skeleton'}`}>
                  <span className="h-6 w-6 shrink-0 rounded-full bg-muted" />
                  <span className="h-2 flex-1 rounded-full bg-muted" style={{ maxWidth: `${70 - k * 12}%` }} />
                </div>
              ))}
              <div className="flex items-center justify-center gap-1.5 py-2 text-[11px] text-muted-foreground">
                <span className={`h-3 w-3 rounded-full border-2 border-muted border-t-primary ${reduced ? '' : 'c5-spinner'}`} />
                加载中…
              </div>
            </div>
          )}
          {done && !loading && <div className="py-2.5 text-center text-[11px] text-muted-foreground">— 已到底，共 {count} 条 —</div>}
          <div ref={sentinelRef} className="h-px" aria-hidden />
        </div>
        <span className="pointer-events-none absolute bottom-1.5 right-3 rounded-md bg-primary px-1.5 py-0.5 font-mono text-[10px] text-primary-foreground shadow-sm" style={{ fontFamily: 'var(--typo-mono)' }}>
          {count}/{PAGE_SIZE * MAX_PAGES}
        </span>
      </div>
      <Tip>在框内滚到底部，自动加载下一页</Tip>
    </div>
  )
}

export const DEMOS_CAT5: DemoMap = {
  'parallax': ParallaxDemo,
  'scroll-reveal': ScrollRevealDemo,
  'scroll-snap': ScrollSnapDemo,
  'scroll-driven': ScrollDrivenDemo,
  'sticky-scroll': StickyScrollDemo,
  'horizontal-scroll': HorizontalScrollDemo,
  'scroll-progress': ScrollProgressDemo,
  'scroll-scrubbing': ScrollScrubbingDemo,
  'scrollytelling': ScrollytellingDemo,
  'infinite-scroll': InfiniteScrollDemo
}
