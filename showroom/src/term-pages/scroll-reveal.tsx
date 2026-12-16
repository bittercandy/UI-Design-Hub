import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Bot, Feather, FileSearch, Keyboard, Lock, PenLine, RotateCcw, Share2, Sparkles, Tags, WifiOff, Workflow } from 'lucide-react'
import { useInView, useReducedMotion } from '../craft/kit'

// 滚动显现 · Scroll Reveal —— 「Inkwell 2.0」笔记应用发布页：功能卡片滚入视口时一次性淡入上移
const SECTIONS = [
  { title: '写得更快', items: [
    { icon: Keyboard, name: '斜杠命令', desc: '输入 / 即可插入表格、代码块与待办。' },
    { icon: PenLine, name: '手写识别', desc: '平板手写自动转文字，保留原笔迹。' },
    { icon: Sparkles, name: '智能续写', desc: '根据上下文给出下一句建议，按 Tab 采纳。' }
  ] },
  { title: '找得更准', items: [
    { icon: FileSearch, name: '全文检索', desc: 'PDF、图片中的文字也能被搜到。' },
    { icon: Tags, name: '自动标签', desc: '按主题归类笔记，不用再手动整理。' },
    { icon: Bot, name: '问答助手', desc: '直接问“上周会议定了什么”。' }
  ] },
  { title: '协作更稳', items: [
    { icon: Share2, name: '实时协作', desc: '多人同时编辑，光标与评论即时同步。' },
    { icon: WifiOff, name: '离线优先', desc: '断网照常写，联网后自动合并冲突。' },
    { icon: Lock, name: '端到端加密', desc: '私密笔记只有你自己能解锁。' },
    { icon: Workflow, name: '自动化', desc: '笔记打上「待发布」标签即同步到博客。' }
  ] }
]

function Reveal({ root, threshold, once, distance, delay, reduced, onChange, children }: {
  root: RefObject<HTMLDivElement | null>; threshold: number; once: boolean; distance: number; delay: number; reduced: boolean
  onChange: (v: boolean) => void; children: ReactNode
}) {
  const ref = useRef<HTMLLIElement>(null)
  const inView = useInView(ref, { root, threshold, once })
  const cb = useRef(onChange)
  cb.current = onChange
  useEffect(() => { cb.current(inView) }, [inView])
  const show = inView || reduced
  return (
    <li
      ref={ref}
      className="grid gap-3 rounded-xl border border-border bg-card p-6 transition-[opacity,transform]"
      style={{
        opacity: show ? 1 : 0,
        transform: show ? 'none' : `translateY(${distance}px)`,
        transitionDuration: reduced ? '0ms' : '480ms',
        transitionDelay: show && !reduced ? `${delay}ms` : '0ms',
        transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)'
      }}
    >
      {children}
    </li>
  )
}

export default function ScrollRevealRelease() {
  const reduced = useReducedMotion()
  const [threshold, setThreshold] = useState(0.4)
  const [distance, setDistance] = useState(16)
  const [stagger, setStagger] = useState(80)
  const [once, setOnce] = useState(true)
  const [run, setRun] = useState(0)
  const [shown, setShown] = useState<Set<string>>(new Set())
  const root = useRef<HTMLDivElement>(null)
  const total = SECTIONS.reduce((n, s) => n + s.items.length, 0)

  const mark = (id: string) => (v: boolean) => setShown(prev => {
    if (prev.has(id) === v) return prev
    const next = new Set(prev)
    if (v) next.add(id); else next.delete(id)
    return next
  })
  function reset() {
    root.current?.scrollTo({ top: 0 })
    setShown(new Set())
    setRun(r => r + 1)
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Feather aria-hidden className="size-6 text-primary" />Inkwell 2.0
        </div>
        <span className="font-mono text-sm text-muted-foreground">滚动显现 · Scroll Reveal</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">IntersectionObserver · once</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">往下滚，新功能一张张浮上来</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">卡片露出 {Math.round(threshold * 100)}% 时触发入场；同一行按 {stagger}ms 交错。默认只播一次——来回滚动不会反复打扰。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div ref={root} className="h-svh max-h-160 min-w-0 overflow-y-auto rounded-xl border border-border bg-muted">
          <div className="flex h-96 flex-col justify-center px-8">
            <p className="text-sm text-primary">2026 年 12 月发布</p>
            <p className="mt-2 font-heading text-4xl font-strong tracking-tight">记录，从未如此顺手。</p>
            <p className="mt-3 text-muted-foreground">首屏关键信息不做显现动画，直接可读。向下滚动查看 {total} 项更新。</p>
          </div>
          {SECTIONS.map((s, si) => (
            <section key={s.title} className="px-8 pb-20">
              <h2 className="mb-6 text-2xl font-strong">{s.title}</h2>
              <ul key={run} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {s.items.map((it, i) => {
                  const Icon = it.icon
                  const id = `${si}-${i}`
                  return (
                    <Reveal key={id} root={root} threshold={threshold} once={once} distance={distance} delay={(i % 3) * stagger} reduced={reduced} onChange={mark(id)}>
                      <Icon aria-hidden className="size-6 text-primary" />
                      <p className="font-strong">{it.name}</p>
                      <p className="text-sm text-muted-foreground">{it.desc}</p>
                    </Reveal>
                  )
                })}
              </ul>
            </section>
          ))}
          <p className="px-8 pb-16 text-center text-sm text-muted-foreground">到底了 · 立即升级到 Inkwell 2.0</p>
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <p className="rounded-lg bg-muted p-3 font-mono text-sm">已显现 <span className="text-primary tabular-nums">{shown.size}</span> / {total}</p>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">threshold<span className="font-mono text-primary tabular-nums">{threshold.toFixed(2)}</span></span>
            <input type="range" min={0.05} max={0.95} step={0.05} value={threshold} onChange={e => setThreshold(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">上移距离<span className="font-mono text-primary tabular-nums">{distance} px</span></span>
            <input type="range" min={0} max={60} step={2} value={distance} onChange={e => setDistance(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">同行交错<span className="font-mono text-primary tabular-nums">{stagger} ms</span></span>
            <input type="range" min={0} max={200} step={10} value={stagger} onChange={e => setStagger(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" aria-pressed={!once} onClick={() => { setOnce(!once); reset() }} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-warning aria-pressed:text-warning">{once ? '只播一次（推荐）' : '每次往返都重播（忌用）'}</button>
          <button type="button" onClick={reset} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90">
            <RotateCcw aria-hidden size={16} />重置并回到顶部
          </button>
          {reduced && <p className="text-sm text-muted-foreground">已开启“减少动态效果”：卡片始终可见，不做显现。</p>}
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>threshold: {threshold.toFixed(2)}</span><span>opacity 0→1</span><span>translateY {distance}px→0</span><span>480ms</span><span>stagger {stagger}ms</span><span>once: {String(once)}</span>
      </footer>
    </main>
  )
}
