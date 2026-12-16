import { Component, useDeferredValue, useEffect, useMemo, useRef, useState, type ErrorInfo, type ReactNode } from 'react'
import {
  Check, ChevronDown, ClipboardCopy, Copy, FileDown, FlaskConical, Hand, Keyboard, ListChecks, MousePointer2, MousePointerClick,
  Move, Plus, RotateCcw, ScrollText, Search, Sparkles, Star, Timer, TriangleAlert, Trash2, Type as TypeIcon, X
} from 'lucide-react'
import type { Look, Mode } from '../lib/catalog'
import { cn } from '../lib/cn'
import { copyText } from '../shell/state'
import { CATEGORIES, filterTerms, TERMS } from './catalog'
import { DEMOS } from './demos'
import { useReducedMotion } from './kit'
import { buildRecipePrompt, lintRecipe, SHOWPIECE_LIMIT, termPrompt, termsOf } from './recipe'
import { SCENES, type CategoryId, type Hint, type Scene, type Term } from './types'

const HINT_ICON: Record<Hint, typeof Hand> = {
  悬停: MousePointer2, 点击: MousePointerClick, 拖动: Move, 滚动: ScrollText, 输入: TypeIcon, 按键: Keyboard, 长按: Timer, 自动: Sparkles
}
const SCENE_TONE: Record<Scene, string> = {
  通用产品: 'bg-secondary text-secondary-foreground',
  展示官网: 'bg-primary/12 text-primary',
  'AI 原生': 'bg-info/12 text-info',
  游戏手感: 'bg-warning/16 text-warning'
}

/** 单卡错误边界：某个 Demo 出错不拖垮整个实验室 */
class DemoBoundary extends Component<{ children: ReactNode; name: string }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: Error, info: ErrorInfo) { console.warn(`[Craft Lab] ${this.props.name} 渲染失败`, error, info.componentStack) }
  render() {
    return this.state.failed
      ? <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Demo 渲染失败，点击右上角重播</div>
      : this.props.children
  }
}

/** 视口附近才挂载 Demo，离开足够远后卸载（100 个 Demo 同时运行会拖慢页面） */
function useNear<T extends Element>(rootMargin = '480px 0px') {
  const ref = useRef<T>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin })
    io.observe(el)
    return () => io.disconnect()
  }, [rootMargin])
  return [ref, near] as const
}

function TermCard({ term, picked, onToggle }: { term: Term; picked: boolean; onToggle: () => void }) {
  const [replay, setReplay] = useState(0)
  const [copied, setCopied] = useState(false)
  const [ref, near] = useNear<HTMLDivElement>()
  const reduced = useReducedMotion()
  const Demo = DEMOS[term.id]
  const HintIcon = HINT_ICON[term.hint] ?? Sparkles
  const copy = async () => { if (await copyText(termPrompt(term))) { setCopied(true); setTimeout(() => setCopied(false), 1500) } }

  return (
    <article id={`term-${term.id}`} aria-labelledby={`term-${term.id}-t`} className="craft-card flex min-w-0 flex-col gap-3 p-3">
      <div ref={ref} className="craft-stage relative h-[208px] overflow-hidden">
        {near && Demo
          ? <DemoBoundary key={replay} name={term.id}><Demo reduced={reduced} /></DemoBoundary>
          : <div className="craft-stage-skeleton h-full w-full" aria-hidden />}
        <div className="pointer-events-none absolute top-1.5 right-1.5 z-30 flex items-center gap-1">
          <span title={`交互方式：${term.hint}`} className="inline-flex h-6 items-center gap-1 rounded-full bg-background/85 px-2 text-[11px] text-muted-foreground shadow-[0_1px_2px_var(--shade-soft)] backdrop-blur-sm">
            <HintIcon className="size-3" />{term.hint}
          </span>
          <button type="button" onClick={() => setReplay(r => r + 1)} aria-label={`重播 ${term.zh}`} title="重播 / 重置"
            className="pointer-events-auto inline-flex size-6 items-center justify-center rounded-full bg-background/85 text-muted-foreground shadow-[0_1px_2px_var(--shade-soft)] backdrop-blur-sm hover:text-foreground max-md:size-9">
            <RotateCcw className="size-3" />
          </button>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2 px-1">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h3 id={`term-${term.id}-t`} className="sr-h text-base leading-tight">{term.zh}</h3>
            <p className="truncate font-mono text-xs text-muted-foreground">{term.en}</p>
          </div>
          {term.showpiece && (
            <span title={`Showpiece：每页最多 ${SHOWPIECE_LIMIT} 个`} className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-brand/12 px-2 text-[11px] font-strong text-brand">
              <Star className="size-3" />Showpiece
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-1">
          {term.scenes.map(s => <span key={s} className={cn('rounded-sm px-1.5 py-0.5 text-[11px] font-strong', SCENE_TONE[s])}>{s}</span>)}
        </div>
        <p className="text-sm leading-relaxed">{term.principle}</p>
        <code className="block rounded-md bg-muted px-2 py-1.5 font-mono text-[11px] leading-4 break-words text-foreground">{term.params}</code>
        <p className="flex gap-1.5 text-xs leading-5 text-muted-foreground"><TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" /><span><span className="font-strong text-foreground">忌用：</span>{term.avoid}</span></p>
      </div>

      <div className="mt-auto flex gap-2 px-1 pb-1">
        <button type="button" onClick={copy}
          className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md border border-border px-2 text-xs hover:bg-accent max-md:h-11">
          {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}{copied ? '已复制' : '复制术语 Prompt'}
        </button>
        <button type="button" onClick={onToggle} aria-pressed={picked}
          className={cn('inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-xs transition-colors max-md:h-11',
            picked ? 'bg-success/14 text-success ring-1 ring-success/40' : 'bg-primary text-primary-foreground hover:bg-primary/88')}>
          {picked ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}{picked ? '已加入配方' : '加入配方'}
        </button>
      </div>
    </article>
  )
}

function Chip({ active, onClick, children, count }: { active: boolean; onClick: () => void; children: ReactNode; count?: number }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cn('inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs whitespace-nowrap transition-colors max-md:h-10',
        active ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-accent')}>
      {children}{count != null && <span className={cn('sr-num', active ? 'text-primary-foreground/75' : 'text-muted-foreground')}>{count}</span>}
    </button>
  )
}

/** 配方面板：已选列表 + 校验提醒 + 生成 Prompt + 去导出 */
function RecipePanel({ recipe, setRecipe, look, mode, onExport, onClose }: {
  recipe: string[]; setRecipe: (fn: (r: string[]) => string[]) => void; look: Look; mode: Mode; onExport: () => void; onClose?: () => void
}) {
  const [copied, setCopied] = useState(false)
  const [preview, setPreview] = useState(false)
  const terms = termsOf(recipe)
  const warnings = lintRecipe(recipe)
  const prompt = useMemo(() => buildRecipePrompt(recipe, look, mode), [recipe, look, mode])
  const shows = terms.filter(t => t.showpiece).length
  // 剪贴板不可用（非安全上下文 / 权限被拒）时展开预览，方便手动复制
  const copy = async () => {
    if (await copyText(prompt)) { setCopied(true); setTimeout(() => setCopied(false), 1600) } else setPreview(true)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-3">
        <ListChecks className="size-4 text-primary" />
        <h2 className="sr-h flex-1 text-sm">当前配方（已选 <span className="sr-num">{terms.length}</span> 项）</h2>
        {terms.length > 0 && (
          <button type="button" onClick={() => setRecipe(() => [])} className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground max-md:h-10">
            <Trash2 className="size-3.5" />清空
          </button>
        )}
        {onClose && <button type="button" aria-label="关闭配方面板" onClick={onClose} className="inline-flex size-10 items-center justify-center rounded-md hover:bg-accent"><X className="size-4" /></button>}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
        {terms.length === 0 ? (
          <div className="rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
            <FlaskConical className="mx-auto mb-2 size-6" />
            在卡片上点「加入配方」，把想要的质感与交互拼成一份可执行的 Prompt。
          </div>
        ) : (
          <>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Star className="size-3.5 text-brand" />Showpiece <span className={cn('sr-num font-strong', shows > SHOWPIECE_LIMIT ? 'text-warning' : 'text-foreground')}>{shows}</span> / 每页 ≤ {SHOWPIECE_LIMIT}
            </p>
            <ul className="flex flex-col gap-1">
              {terms.map(t => (
                <li key={t.id} className="group flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent">
                  {t.showpiece ? <Star className="size-3.5 shrink-0 text-brand" /> : <span className="size-3.5 shrink-0" />}
                  <a href={`#term-${t.id}`} className="min-w-0 flex-1 truncate text-sm">{t.zh} <span className="text-xs text-muted-foreground">{t.en}</span></a>
                  <button type="button" aria-label={`移除 ${t.zh}`} onClick={() => setRecipe(r => r.filter(id => id !== t.id))}
                    className="inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:text-destructive max-md:size-9"><X className="size-3.5" /></button>
                </li>
              ))}
            </ul>
            {warnings.map((w, i) => (
              <p key={i} role="status" className="flex gap-2 rounded-md bg-warning/12 px-3 py-2 text-xs leading-5 text-foreground">
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" />{w.text}
              </p>
            ))}
            <button type="button" onClick={() => setPreview(p => !p)} aria-expanded={preview}
              className="inline-flex items-center gap-1 self-start text-xs text-muted-foreground hover:text-foreground">
              <ChevronDown className={cn('size-3.5 transition-transform', preview && 'rotate-180')} />{preview ? '收起' : '预览'} Prompt
            </button>
            {preview && <pre className="max-h-72 overflow-auto rounded-md bg-muted px-3 py-2 font-mono text-[11px] leading-4 whitespace-pre-wrap">{prompt}</pre>}
          </>
        )}
      </div>

      <div className="flex shrink-0 flex-col gap-2 border-t border-border p-4">
        <button type="button" disabled={!terms.length} onClick={copy}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-sm text-primary-foreground hover:bg-primary/88 disabled:opacity-40 max-md:h-11">
          {copied ? <Check className="size-4" /> : <ClipboardCopy className="size-4" />}{copied ? '已复制 Vibe Coding Prompt' : '一键生成 Vibe Coding Prompt'}
        </button>
        <button type="button" disabled={!terms.length} onClick={onExport}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border px-3 text-sm hover:bg-accent disabled:opacity-40 max-md:h-11">
          <FileDown className="size-4" />导出含配方的 DESIGN.md
        </button>
      </div>
    </div>
  )
}

export default function CraftLab({ look, mode, recipe, setRecipe, onExport, mobile }: {
  look: Look; mode: Mode; recipe: string[]; setRecipe: (fn: (r: string[]) => string[]) => void
  onExport: () => void; mobile: boolean
}) {
  const [cat, setCat] = useState<CategoryId | 'all'>('all')
  const [scene, setScene] = useState<Scene | 'all'>('all')
  const [q, setQ] = useState('')
  const [panel, setPanel] = useState(true)
  const [sheet, setSheet] = useState(false)
  const query = useDeferredValue(q)
  const scroller = useRef<HTMLDivElement>(null)
  const list = useMemo(() => filterTerms({ cat, scene, q: query }), [cat, scene, query])
  const picked = useMemo(() => new Set(recipe), [recipe])
  const toggle = (id: string) => setRecipe(r => (r.includes(id) ? r.filter(x => x !== id) : [...r, id]))
  const counts = useMemo(() => {
    const base = filterTerms({ scene, q: query })
    return Object.fromEntries(CATEGORIES.map(c => [c.id, base.filter(t => t.cat === c.id).length])) as Record<CategoryId, number>
  }, [scene, query])
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }) }, [cat, scene])

  const groups = CATEGORIES.map(c => ({ c, terms: list.filter(t => t.cat === c.id) })).filter(g => g.terms.length)
  const panelProps = { recipe, setRecipe, look, mode, onExport }

  return (
    <div data-palette={look.dims.palette} data-surface={look.dims.surface} data-density={look.dims.density} data-typo={look.dims.typography}
      className={cn('craft-scope relative flex min-h-0 min-w-0 flex-1', mode === 'dark' && 'dark')} style={{ colorScheme: mode }}>
      <div ref={scroller} className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <div className="sticky top-0 z-40 flex flex-col gap-2 border-b border-border bg-background/92 px-5 py-3 backdrop-blur-md max-md:px-3">
          <div className="flex items-center gap-3">
            <div className="min-w-0 max-md:hidden">
              <h1 className="sr-h text-lg leading-tight">Craft Lab · 100 术语交互实验室</h1>
              <p className="text-xs text-muted-foreground">9 大类 · 每张卡都可真实交互 · 随当前主题与深浅色实时换肤</p>
            </div>
            <label className="relative ml-auto w-72 max-md:ml-0 max-md:w-full">
              <span className="sr-only">搜索术语</span>
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="搜索中英文术语，如 玻璃 / spring" type="search"
                className="h-9 w-full rounded-md border border-input bg-background pr-3 pl-8 text-sm outline-none focus:border-ring max-md:h-11" />
            </label>
            {!mobile && (
              <button type="button" onClick={() => setPanel(p => !p)} aria-pressed={panel}
                className={cn('inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border px-3 text-sm', panel ? 'border-primary text-primary' : 'border-border hover:bg-accent')}>
                <ListChecks className="size-4" />配方 <span className="sr-num">{recipe.length}</span>
              </button>
            )}
          </div>
          <div className="shell-scroll -mx-5 flex gap-1.5 overflow-x-auto px-5 max-md:-mx-3 max-md:px-3">
            <Chip active={cat === 'all'} onClick={() => setCat('all')} count={Object.values(counts).reduce((a, b) => a + b, 0)}>全部</Chip>
            {CATEGORIES.map(c => (
              <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)} count={counts[c.id]}>{c.index}. {c.zh}</Chip>
            ))}
          </div>
          <div className="shell-scroll -mx-5 flex items-center gap-1.5 overflow-x-auto px-5 max-md:-mx-3 max-md:px-3">
            <span className="shrink-0 text-xs text-muted-foreground">场景</span>
            <Chip active={scene === 'all'} onClick={() => setScene('all')}>全部</Chip>
            {SCENES.map(s => <Chip key={s} active={scene === s} onClick={() => setScene(s)}>{s}</Chip>)}
            <span className="ml-auto shrink-0 pl-3 text-xs text-muted-foreground">显示 <span className="sr-num text-foreground">{list.length}</span> / {TERMS.length}</span>
          </div>
        </div>

        <div className="flex flex-col gap-10 px-5 pt-6 pb-24 max-md:px-3">
          {groups.length === 0 && <p className="py-20 text-center text-sm text-muted-foreground">没有匹配的术语，换个关键词试试。</p>}
          {groups.map(({ c, terms }) => (
            <section key={c.id} aria-labelledby={`cat-${c.id}`}>
              <div className="mb-3 flex items-baseline gap-3">
                <span className="sr-num text-sm text-muted-foreground">{String(c.index).padStart(2, '0')}</span>
                <h2 id={`cat-${c.id}`} className="sr-h text-xl">{c.zh}</h2>
                <span className="text-sm text-muted-foreground">{c.en} · {terms.length}{terms.length !== c.count ? ` / ${c.count}` : ''} 项</span>
              </div>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-4 max-md:grid-cols-1">
                {terms.map(t => <TermCard key={t.id} term={t} picked={picked.has(t.id)} onToggle={() => toggle(t.id)} />)}
              </div>
            </section>
          ))}
        </div>
      </div>

      {!mobile && panel && (
        <aside aria-label="配方拼装器" className="flex w-80 shrink-0 flex-col border-l border-border bg-background">
          <RecipePanel {...panelProps} />
        </aside>
      )}

      {mobile && (
        <>
          <button type="button" onClick={() => setSheet(true)}
            className="absolute right-3 bottom-3 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-primary px-4 text-sm text-primary-foreground shadow-lg">
            <ListChecks className="size-4" />当前配方 <span className="sr-num rounded-full bg-primary-foreground/20 px-1.5">{recipe.length}</span>
          </button>
          {sheet && (
            <>
              <div className="fixed inset-0 z-40 bg-overlay/50" onClick={() => setSheet(false)} />
              <section role="dialog" aria-modal="true" aria-label="配方拼装器"
                className="craft-sheet fixed inset-x-0 bottom-0 z-50 flex max-h-[82vh] flex-col rounded-t-xl bg-background pb-[env(safe-area-inset-bottom)]">
                <RecipePanel {...panelProps} onClose={() => setSheet(false)} />
              </section>
            </>
          )}
        </>
      )}
    </div>
  )
}
