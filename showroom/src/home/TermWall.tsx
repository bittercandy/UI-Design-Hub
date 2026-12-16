// 主页 Section 2：9 大类 · 100 术语交互墙（按需加载分块：内含 100 个 Live Demo）
import { Component, useDeferredValue, useEffect, useMemo, useRef, useState, type ErrorInfo, type ReactNode } from 'react'
import { ArrowUpRight, Check, Copy, Layers, Lock, MousePointerClick, Plus, RotateCcw, Search, Star, X } from 'lucide-react'
import { cn } from '../lib/cn'
import { copyText } from '../shell/state'
import { CATEGORIES, filterTerms, TERM_BY_ID, TERMS } from '../craft/catalog'
import { DEMOS } from '../craft/demos'
import { useReducedMotion } from '../craft/kit'
import { termPrompt } from '../craft/recipe'
import { SCENES, type CategoryId, type Scene, type Term } from '../craft/types'
import { fxKind, isLayoutShift, PAGE_FX, pageDemoOf, type PreviewTarget } from './living'
import { FxText } from './Hero'

class DemoBoundary extends Component<{ children: ReactNode; name: string }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: Error, info: ErrorInfo) { console.warn(`[Living] ${this.props.name} 渲染失败`, error, info.componentStack) }
  render() {
    return this.state.failed
      ? <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Demo 渲染失败，点右上角重播</div>
      : this.props.children
  }
}

/** 视口附近才挂载 Demo；root 为主页滚动容器 */
function useNear<T extends Element>(rootMargin = '420px 0px') {
  const ref = useRef<T>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { root: el.closest('.lv'), rootMargin })
    io.observe(el)
    return () => io.disconnect()
  }, [rootMargin])
  return [ref, near] as const
}

function useCopied() {
  const [copied, setCopied] = useState(false)
  const copy = async (text: string) => { if (await copyText(text)) { setCopied(true); setTimeout(() => setCopied(false), 1500) } }
  return [copied, copy] as const
}

export interface WallProps {
  recipe: readonly string[]
  shadowed: ReadonlySet<string>
  previewId: string | null
  hoverOn: boolean
  onHover: (t: PreviewTarget | null) => void
  onToggle: (id: string) => void
  onOpenTerm: (id: string) => void
  onInteract: (id: string) => void
  mobile: boolean
  /** 当前生效的标题层特效（分类标题跟随） */
  titleFx: string | null
  /** 当前入场动效（筛选胶囊随之重播） */
  enterFx: string | null
}

function OpenTermButton({ id, onOpenTerm }: Pick<WallProps, 'onOpenTerm'> & { id: string }) {
  return (
    <button type="button" onClick={e => { e.stopPropagation(); onOpenTerm(id) }}
      className="inline-flex h-9 items-center justify-center gap-1 rounded-md px-3 text-sm text-primary hover:bg-accent max-md:h-11">
      完整示例页<ArrowUpRight className="size-4" />
    </button>
  )
}

function TermCard({ term, locked, shadowed, previewing, hoverOn, onHover, onToggle, onInteract, onOpenTerm }: {
  term: Term; locked: boolean; shadowed: boolean; previewing: boolean
} & Pick<WallProps, 'hoverOn' | 'onHover' | 'onToggle' | 'onInteract' | 'onOpenTerm'>) {
  const [replay, setReplay] = useState(0)
  const [copied, copy] = useCopied()
  const [ref, near] = useNear<HTMLDivElement>()
  const reduced = useReducedMotion()
  const Demo = DEMOS[term.id]
  const page = fxKind(term.id) === 'page'
  const fx = PAGE_FX[term.id]
  const demo = pageDemoOf(term.id)
  // 布局类：改变文档流几何，不做悬停预览，只能点击锁定生效
  const clickOnly = page && isLayoutShift(term.id)
  const activate = () => (page ? onToggle(term.id) : onInteract(term.id))

  return (
    <article id={`term-${term.id}`} aria-labelledby={`t-${term.id}`} data-locked={locked || undefined} data-previewing={previewing || undefined}
      onPointerEnter={e => { if (page && !clickOnly && hoverOn && e.pointerType === 'mouse') onHover({ kind: 'fx', id: term.id }) }}
      onPointerLeave={e => { if (page && e.pointerType === 'mouse') onHover(null) }}
      onClick={activate}
      className="lv-card lv-lite lv-term flex min-w-0 cursor-pointer flex-col gap-3 p-3">
      <div ref={ref} className="lv-stage" onClick={e => e.stopPropagation()}>
        {near && Demo
          ? <DemoBoundary key={replay} name={term.id}><Demo reduced={reduced} /></DemoBoundary>
          : <div className="craft-stage-skeleton h-full w-full" aria-hidden />}
        <button type="button" onClick={() => setReplay(r => r + 1)} aria-label={`重播 ${term.zh}`} title="重播"
          className="absolute top-1.5 right-1.5 z-30 inline-flex size-7 items-center justify-center rounded-full bg-background/85 text-muted-foreground shadow-[0_1px_2px_var(--shade-soft)] backdrop-blur-sm hover:text-foreground max-md:size-9">
          <RotateCcw className="size-3.5" />
        </button>
      </div>

      <div className="flex min-w-0 flex-col gap-1.5 px-1">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h3 id={`t-${term.id}`} className="sr-h text-base leading-tight">{term.zh}</h3>
            <p className="truncate font-mono text-xs text-muted-foreground">{term.en}</p>
          </div>
          {term.showpiece && <span title="Showpiece：每页最多 2 个" className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-brand/14 text-brand"><Star className="size-3.5" /></span>}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {page
            ? clickOnly
              ? <span className="lv-term-kind bg-primary/12 text-primary" title={`会改变页面布局，悬停不预览，点击卡片锁定生效 · 作用于${fx.layer}`}><Layers className="size-3" />整页联动 · {fx.layer} · 点击生效</span>
              : <span className="lv-term-kind bg-primary/12 text-primary" title={`悬停整页预览，点击卡片锁定 · 作用于${fx.layer}`}><Layers className="size-3" />整页联动 · {fx.layer}</span>
            : <span className="lv-term-kind bg-info/12 text-info" title={demo === 'stage' ? '点击卡片在主页放大演示' : '点击卡片在主页真实弹出'}><MousePointerClick className="size-3" />交互体验</span>}
          {shadowed && <span className="lv-term-kind bg-warning/14 text-warning" title="同槽位的后加入效果正在生效">已被覆盖</span>}
          {term.scenes.map(s => <span key={s} className="lv-term-kind bg-muted text-muted-foreground">{s}</span>)}
        </div>
        <p className="line-clamp-2 text-sm leading-relaxed">{term.principle}</p>
      </div>

      <div className="mt-auto self-start">
        <OpenTermButton id={term.id} onOpenTerm={onOpenTerm} />
      </div>
      <div className="flex gap-2 px-1 pb-1" onClick={e => e.stopPropagation()}>
        <button type="button" onClick={() => copy(termPrompt(term))}
          className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md border border-border px-2 text-xs hover:bg-accent max-md:h-11">
          {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}{copied ? '已复制' : '复制 Prompt'}
        </button>
        <button type="button" onClick={() => onToggle(term.id)} aria-pressed={locked}
          className={cn('inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-xs transition-colors max-md:h-11',
            locked ? 'bg-success/14 text-success ring-1 ring-success/40' : 'bg-primary text-primary-foreground hover:bg-primary/88')}>
          {locked ? <Check className="size-3.5" /> : page ? <Lock className="size-3.5" /> : <Plus className="size-3.5" />}
          {locked ? (page ? '已锁定 · 再点取消' : '已加入配方') : page ? '锁定到主页' : '加入配方'}
        </button>
      </div>
    </article>
  )
}

function Chip({ active, onClick, children, count }: { active: boolean; onClick: () => void; children: ReactNode; count?: number }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cn('inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs whitespace-nowrap transition-colors max-md:h-10',
        active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background/60 hover:bg-accent')}>
      {children}{count != null && <span className={cn('sr-num', active ? 'text-primary-foreground/75' : 'text-muted-foreground')}>{count}</span>}
    </button>
  )
}

export default function TermWall(props: WallProps) {
  const { recipe, shadowed, previewId, mobile } = props
  const [cat, setCat] = useState<CategoryId | 'all'>('all')
  const [scene, setScene] = useState<Scene | 'all'>('all')
  const [kind, setKind] = useState<'all' | 'page' | 'interactive'>('all')
  const [q, setQ] = useState('')
  const query = useDeferredValue(q)
  const base = useMemo(() => filterTerms({ scene, q: query }).filter(t => kind === 'all' || fxKind(t.id) === kind), [scene, query, kind])
  const list = useMemo(() => base.filter(t => cat === 'all' || t.cat === cat), [base, cat])
  const counts = useMemo(() => Object.fromEntries(CATEGORIES.map(c => [c.id, base.filter(t => t.cat === c.id).length])) as Record<CategoryId, number>, [base])
  const picked = useMemo(() => new Set(recipe), [recipe])
  const groups = CATEGORIES.map(c => ({ c, terms: list.filter(t => t.cat === c.id) })).filter(g => g.terms.length)
  const pageCount = TERMS.filter(t => fxKind(t.id) === 'page').length

  return (
    <div className="lv-wall">
      <div className="lv-filterbar sticky top-[68px] z-30 -mx-6 flex flex-col gap-2 border-y border-border px-6 py-3 xl:-mx-8 xl:px-8 max-md:top-[64px] max-md:-mx-4 max-md:px-4">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative w-72 max-md:w-full">
            <span className="sr-only">搜索术语</span>
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="搜中英文，如 玻璃 / spring / 乱码" type="search"
              className="h-9 w-full rounded-full border border-input bg-background pr-3 pl-8 text-sm outline-none focus:border-ring max-md:h-11" />
          </label>
          <div role="radiogroup" aria-label="联动档位" className="inline-flex rounded-full bg-muted p-0.5 text-xs">
            {([['all', '全部'], ['page', `整页联动 ${pageCount}`], ['interactive', `交互体验 ${100 - pageCount}`]] as const).map(([id, label]) => (
              <button key={id} type="button" role="radio" aria-checked={kind === id} onClick={() => setKind(id)}
                className={cn('h-7 rounded-full px-3 whitespace-nowrap max-md:h-9', kind === id ? 'bg-background font-strong shadow-sm' : 'text-muted-foreground')}>{label}</button>
            ))}
          </div>
          {!mobile && <p className="ml-auto text-xs text-muted-foreground">显示 <span className="sr-num text-foreground">{list.length}</span> / {TERMS.length}</p>}
        </div>
        <div key={props.enterFx ?? 'none'} className="lv-enter shell-scroll -mx-6 flex gap-1.5 overflow-x-auto px-6 xl:-mx-8 xl:px-8 max-md:-mx-4 max-md:px-4">
          <Chip active={cat === 'all'} onClick={() => setCat('all')} count={base.length}>全部</Chip>
          {CATEGORIES.map(c => <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)} count={counts[c.id]}>{c.index} {c.zh}</Chip>)}
        </div>
        <div className="shell-scroll -mx-6 flex items-center gap-1.5 overflow-x-auto px-6 xl:-mx-8 xl:px-8 max-md:-mx-4 max-md:px-4">
          <span className="shrink-0 text-xs text-muted-foreground">场景</span>
          <Chip active={scene === 'all'} onClick={() => setScene('all')}>全部</Chip>
          {SCENES.map(s => <Chip key={s} active={scene === s} onClick={() => setScene(s)}>{s}</Chip>)}
        </div>
      </div>

      <div className="flex flex-col gap-12 pt-8">
        {groups.length === 0 && <p className="py-16 text-center text-sm text-muted-foreground">没有匹配的术语。换个关键词，或把档位切回「全部」。</p>}
        {groups.map(({ c, terms }) => (
          <section key={c.id} aria-labelledby={`wall-${c.id}`} data-wall={c.id} className="lv-reveal relative">
            <div className="mb-4 flex items-baseline gap-3">
              <span className="sr-num text-sm text-muted-foreground">{c.index}</span>
              <h3 id={`wall-${c.id}`} className="lv-h sr-h text-xl"><FxText key={props.titleFx ?? 'plain'} text={c.zh} fx={props.titleFx} /></h3>
              <span className="text-sm text-muted-foreground">{c.en} · {terms.length} 项</span>
            </div>
            <div className="lv-wall-grid relative z-[1] xl:[--wall-columns:repeat(4,minmax(0,1fr))] min-[1720px]:[--wall-columns:repeat(5,minmax(0,1fr))]">
              {terms.map(t => (
                <TermCard key={t.id} term={t} locked={picked.has(t.id)} shadowed={shadowed.has(t.id)} previewing={previewId === t.id}
                  hoverOn={props.hoverOn} onHover={props.onHover} onToggle={props.onToggle} onInteract={props.onInteract} onOpenTerm={props.onOpenTerm} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

/** 交互体验类兜底：在主页弹出放大舞台，真实可操作 */
export function StageDialog({ id, picked, onToggle, onClose, onOpenTerm }: { onOpenTerm: WallProps['onOpenTerm']; id: string; picked: boolean; onToggle: () => void; onClose: () => void }) {
  const term = TERM_BY_ID.get(id)
  const reduced = useReducedMotion()
  const [replay, setReplay] = useState(0)
  const [copied, copy] = useCopied()
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [onClose])
  if (!term) return null
  const Demo = DEMOS[term.id]
  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center p-4">
      <div className="lv-scrim absolute inset-0" onClick={onClose} />
      <section role="dialog" aria-modal="true" aria-label={`${term.zh} 演示`}
        className="lv-island-pop sr-pop relative flex max-h-[92vh] w-[min(760px,100%)] flex-col gap-4 overflow-y-auto p-5 max-md:p-3">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="sr-h text-xl">{term.zh} <span className="font-mono text-sm text-muted-foreground">{term.en}</span></h2>
            <p className="mt-1 text-sm text-muted-foreground">{term.principle}</p>
          </div>
          <button type="button" aria-label="关闭演示" onClick={onClose} className="inline-flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-accent max-md:size-11"><X className="size-4" /></button>
        </div>
        <div className="lv-stage h-[360px]! max-md:h-[300px]!">
          {Demo && <DemoBoundary key={replay} name={term.id}><Demo reduced={reduced} /></DemoBoundary>}
          <button type="button" onClick={() => setReplay(r => r + 1)} aria-label="重播" className="absolute top-2 right-2 z-30 inline-flex size-8 items-center justify-center rounded-full bg-background/85 shadow-sm"><RotateCcw className="size-4" /></button>
        </div>
        <code className="block rounded-md bg-muted px-3 py-2 font-mono text-xs leading-5 break-words">{term.params}</code>
        <p className="text-xs leading-5 text-muted-foreground"><span className="font-strong text-foreground">忌用：</span>{term.avoid}</p>
        <div className="flex flex-wrap gap-2">
          <OpenTermButton id={term.id} onOpenTerm={onOpenTerm} />
          <button type="button" onClick={() => copy(termPrompt(term))} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-3 text-sm hover:bg-accent max-md:h-11">
            {copied ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}{copied ? '已复制' : '复制 Prompt'}
          </button>
          <button type="button" onClick={onToggle} aria-pressed={picked}
            className={cn('inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm max-md:h-11', picked ? 'bg-success/14 text-success ring-1 ring-success/40' : 'bg-primary text-primary-foreground')}>
            {picked ? <Check className="size-4" /> : <Plus className="size-4" />}{picked ? '已加入配方' : '加入配方'}
          </button>
        </div>
      </section>
    </div>
  )
}
