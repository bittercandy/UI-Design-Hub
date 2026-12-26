import { Component, useDeferredValue, useEffect, useId, useMemo, useRef, useState, type ErrorInfo, type ReactNode } from 'react'
import {
  Activity, Check, ChevronDown, ClipboardCopy, Copy, FileDown, FileJson2, FlaskConical, Hand, Keyboard, Layers,
  Link2, ListChecks, MousePointer2, MousePointerClick, Move, Plus, RotateCcw, ScrollText, Search, Sparkles, Star,
  Timer, Trash2, TriangleAlert, Type as TypeIcon, Upload, X
} from 'lucide-react'
import type { Look, Mode } from '../lib/catalog'
import { cn } from '../lib/cn'
import { copyText } from '../shell/state'
import { CATEGORIES, filterTerms, TERMS } from './catalog'
import { DEMOS } from './demos'
import { useReducedMotion } from './kit'
import {
  buildRecipePrompt, decodeRecipeHash, encodeRecipeHash, exportRecipeJson, importRecipeJson, lintRecipe,
  RECIPE_PRESETS, scoreRecipeHealth, SHOWPIECE_LIMIT, termPrompt, termsOf,
  type RecipeHealth, type RecipePreset, type RecipeVerdict
} from './recipe'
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

const VERDICT_META: Record<RecipeVerdict, { label: string; badge: string; bar: string; text: string }> = {
  clean: {
    label: '克制平衡',
    badge: 'bg-success/14 text-success ring-1 ring-success/30',
    bar: 'bg-success',
    text: 'text-success'
  },
  caution: {
    label: '建议收敛',
    badge: 'bg-warning/16 text-warning ring-1 ring-warning/35',
    bar: 'bg-warning',
    text: 'text-warning'
  },
  overloaded: {
    label: '已过载',
    badge: 'bg-destructive/14 text-destructive ring-1 ring-destructive/35',
    bar: 'bg-destructive',
    text: 'text-destructive'
  }
}

const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1'

function sameRecipe(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((id, i) => id === b[i])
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
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin })
    io.observe(el)
    return () => io.disconnect()
  }, [rootMargin])
  return [ref, near] as const
}

/** 配方健康度仪表条：0–100 克制分 + Showpiece 预算条 + 状态徽标 */
function HealthMeter({ health, compact = false }: { health: RecipeHealth; compact?: boolean }) {
  const meta = VERDICT_META[health.verdict]
  const budgetPct = Math.min(100, Math.round((health.showpieceCount / health.showpieceLimit) * 100))
  const overBudget = health.showpieceCount > health.showpieceLimit

  if (compact) {
    return (
      <div
        role="region"
        aria-label="配方健康度摘要"
        className="flex shrink-0 items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1 text-xs"
      >
        <Activity className={cn('size-3.5 shrink-0', meta.text)} aria-hidden="true" />
        <span className="text-muted-foreground">克制分</span>
        <span className={cn('sr-num font-strong', meta.text)}>{health.score}</span>
        <span className="text-border" aria-hidden="true">/</span>
        <span className="text-muted-foreground">
          ★ <span className={cn('sr-num font-strong', overBudget ? 'text-destructive' : 'text-foreground')}>{health.showpieceCount}</span>/{health.showpieceLimit}
        </span>
        <span className={cn('rounded-full px-2 py-0.5 text-xs font-strong', meta.badge)}>{meta.label}</span>
      </div>
    )
  }

  return (
    <section
      aria-label="配方健康度仪表条"
      className="flex flex-col gap-2.5 rounded-lg border border-border bg-card p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Activity className={cn('size-4 shrink-0', meta.text)} aria-hidden="true" />
          <span className="text-xs font-strong text-foreground">配方健康度</span>
        </div>
        <div className="flex items-center gap-2">
          <span className={cn('sr-num text-sm font-strong', meta.text)}>{health.score}</span>
          <span className="text-xs text-muted-foreground">/ 100</span>
          <span className={cn('rounded-full px-2 py-0.5 text-xs font-strong', meta.badge)}>{meta.label}</span>
        </div>
      </div>

      <div
        role="meter"
        aria-label="配方克制健康分"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={health.score}
        aria-valuetext={`${health.score} 分，${meta.label}`}
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn('h-full rounded-full transition-all motion-reduce:transition-none', meta.bar)}
          style={{ width: `${health.score}%` }}
        />
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1 text-muted-foreground">
            <Star className="size-3 text-brand" aria-hidden="true" />
            Showpiece 预算
          </span>
          <span className={cn('sr-num font-strong', overBudget ? 'text-destructive' : 'text-foreground')}>
            {health.showpieceCount} / {health.showpieceLimit}
            {overBudget ? '（超限）' : ''}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Showpiece 预算使用率"
          aria-valuemin={0}
          aria-valuemax={health.showpieceLimit}
          aria-valuenow={health.showpieceCount}
          aria-valuetext={`已选 ${health.showpieceCount} 个 Showpiece，单页上限 ${health.showpieceLimit} 个`}
          className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
        >
          <div
            className={cn(
              'h-full rounded-full transition-all motion-reduce:transition-none',
              overBudget ? 'bg-destructive' : health.showpieceCount === health.showpieceLimit ? 'bg-brand' : 'bg-primary'
            )}
            style={{ width: `${budgetPct}%` }}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>风格冲突 <strong className={cn('sr-num', health.conflictCount > 0 ? 'text-destructive' : 'text-foreground')}>{health.conflictCount}</strong></span>
        <span aria-hidden="true">·</span>
        <span>场景错配 <strong className={cn('sr-num', health.sceneMismatchCount > 0 ? 'text-warning' : 'text-foreground')}>{health.sceneMismatchCount}</strong></span>
      </div>
      {health.notes[0] && (
        <p className="text-xs leading-relaxed text-muted-foreground">{health.notes[0]}</p>
      )}
    </section>
  )
}

/** 精选配方模板一键载入栏 */
function PresetBar({ recipe, onApply }: { recipe: readonly string[]; onApply: (preset: RecipePreset) => void }) {
  return (
    <section aria-label="精选配方模板" className="flex flex-col gap-2 border-b border-border bg-muted/40 px-5 py-3 max-md:px-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Layers className="size-4 text-primary" aria-hidden="true" />
          <h2 className="sr-h text-sm">精选配方模板</h2>
          <span className="text-xs text-muted-foreground max-sm:hidden">一键载入零冲突起步方案（全部 Showpiece ≤ {SHOWPIECE_LIMIT}）</span>
        </div>
        <span className="sr-num text-xs text-muted-foreground">{RECIPE_PRESETS.length} 套</span>
      </div>
      <div className="shell-scroll -mx-5 flex gap-2.5 overflow-x-auto px-5 pb-0.5 max-md:-mx-3 max-md:px-3">
        {RECIPE_PRESETS.map(preset => {
          const active = sameRecipe(recipe, preset.ids)
          const showCount = termsOf(preset.ids).filter(t => t.showpiece).length
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApply(preset)}
              aria-pressed={active}
              className={cn(
                'flex w-60 shrink-0 flex-col gap-1.5 rounded-lg border p-2.5 text-left transition-colors motion-reduce:transition-none',
                FOCUS_RING,
                active
                  ? 'border-primary bg-primary/10 text-foreground ring-1 ring-primary/35'
                  : 'border-border bg-card text-card-foreground hover:border-primary/50 hover:bg-accent'
              )}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="truncate text-sm font-strong text-foreground">{preset.name}</span>
                <span className={cn('shrink-0 rounded-sm px-1.5 py-0.5 text-xs font-strong', SCENE_TONE[preset.scene])}>{preset.scene}</span>
              </div>
              <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{preset.summary}</p>
              <div className="mt-auto flex items-center justify-between text-xs text-muted-foreground">
                <span className="sr-num">{preset.ids.length} 项术语 · ★ {showCount}</span>
                <span className={cn('font-strong', active ? 'text-primary' : 'text-foreground')}>
                  {active ? '已应用' : '一键载入'}
                </span>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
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
      <div ref={ref} className="craft-stage relative h-52 overflow-hidden">
        {near && Demo
          ? <DemoBoundary key={replay} name={term.id}><Demo reduced={reduced} /></DemoBoundary>
          : <div className="craft-stage-skeleton h-full w-full" aria-hidden="true" />}
        <div className="pointer-events-none absolute top-1.5 right-1.5 z-30 flex items-center gap-1">
          <span title={`交互方式：${term.hint}`} className="inline-flex h-6 items-center gap-1 rounded-full border border-border bg-background/90 px-2 text-xs text-muted-foreground shadow-sm backdrop-blur-sm">
            <HintIcon className="size-3" aria-hidden="true" />{term.hint}
          </span>
          <button type="button" onClick={() => setReplay(r => r + 1)} aria-label={`重播 ${term.zh}`} title="重播 / 重置"
            className={cn('pointer-events-auto inline-flex size-6 items-center justify-center rounded-full border border-border bg-background/90 text-muted-foreground shadow-sm backdrop-blur-sm hover:text-foreground max-md:size-9', FOCUS_RING)}>
            <RotateCcw className="size-3" aria-hidden="true" />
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
            <span title={`Showpiece：每页最多 ${SHOWPIECE_LIMIT} 个`} className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-brand/12 px-2 text-xs font-strong text-brand">
              <Star className="size-3" aria-hidden="true" />Showpiece
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-1">
          {term.scenes.map(s => <span key={s} className={cn('rounded-sm px-1.5 py-0.5 text-xs font-strong', SCENE_TONE[s])}>{s}</span>)}
        </div>
        <p className="text-sm leading-relaxed">{term.principle}</p>
        <code className="block rounded-md bg-muted px-2 py-1.5 font-mono text-xs leading-4 break-words text-foreground">{term.params}</code>
        <p className="flex gap-1.5 text-xs leading-5 text-muted-foreground"><TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" /><span><span className="font-strong text-foreground">忌用：</span>{term.avoid}</span></p>
      </div>

      <div className="mt-auto flex gap-2 px-1 pb-1">
        <button type="button" onClick={copy}
          className={cn('inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md border border-border px-2 text-xs hover:bg-accent max-md:h-11', FOCUS_RING)}>
          {copied ? <Check className="size-3.5 text-success" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}{copied ? '已复制' : '复制术语 Prompt'}
        </button>
        <button type="button" onClick={onToggle} aria-pressed={picked}
          className={cn('inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-xs transition-colors motion-reduce:transition-none max-md:h-11',
            FOCUS_RING,
            picked ? 'bg-success/14 text-success ring-1 ring-success/40' : 'bg-primary text-primary-foreground hover:bg-primary/88')}>
          {picked ? <Check className="size-3.5" aria-hidden="true" /> : <Plus className="size-3.5" aria-hidden="true" />}{picked ? '已加入配方' : '加入配方'}
        </button>
      </div>
    </article>
  )
}

function Chip({ active, onClick, children, count }: { active: boolean; onClick: () => void; children: ReactNode; count?: number }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cn('inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs whitespace-nowrap transition-colors motion-reduce:transition-none max-md:h-10',
        FOCUS_RING,
        active ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-accent')}>
      {children}{count != null && <span className={cn('sr-num', active ? 'text-primary-foreground/75' : 'text-muted-foreground')}>{count}</span>}
    </button>
  )
}

/** 分享码 / JSON 导入导出交互面板 */
function ShareTransferPanel({ recipe, setRecipe, look, mode }: {
  recipe: string[]; setRecipe: (fn: (r: string[]) => string[]) => void; look: Look; mode: Mode
}) {
  const inputId = useId()
  const [rawInput, setRawInput] = useState('')
  const [copiedKind, setCopiedKind] = useState<'hash' | 'json' | null>(null)
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const shareHash = useMemo(() => encodeRecipeHash(recipe), [recipe])
  const jsonText = useMemo(() => exportRecipeJson(recipe, look, mode), [recipe, look, mode])

  const copyPayload = async (kind: 'hash' | 'json') => {
    const content = kind === 'hash' ? shareHash : jsonText
    if (!content) return
    if (await copyText(content)) {
      setCopiedKind(kind)
      setFeedback({ kind: 'ok', text: kind === 'hash' ? '已复制分享码到剪贴板。' : '已复制配方 JSON 到剪贴板。' })
      setTimeout(() => setCopiedKind(cur => (cur === kind ? null : cur)), 1600)
    } else {
      setRawInput(content)
      setFeedback({ kind: 'ok', text: '剪贴板不可用，已填充到下方输入框方便手动复制。' })
    }
  }

  const handleImport = () => {
    const text = rawInput.trim()
    if (!text) {
      setFeedback({ kind: 'err', text: '请先粘贴分享码（r1.…）或配方 JSON。' })
      return
    }
    if (text.startsWith('{') || text.startsWith('[')) {
      const res = importRecipeJson(text)
      if (!res.ok) {
        setFeedback({ kind: 'err', text: res.error })
        return
      }
      setRecipe(() => res.ids)
      setFeedback({ kind: 'ok', text: `JSON 校验通过，已载入 ${res.ids.length} 项术语。` })
      return
    }
    const decoded = decodeRecipeHash(text)
    if (decoded.length === 0) {
      setFeedback({ kind: 'err', text: '未识别到有效术语 ID，请检查分享码格式（例如 r1.bento-grid~spring）。' })
      return
    }
    setRecipe(() => decoded)
    setFeedback({ kind: 'ok', text: `分享码解析成功，已载入 ${decoded.length} 项有效术语。` })
  }

  return (
    <section aria-label="分享码与 JSON 导入导出" className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-strong text-foreground">
          <Link2 className="size-3.5 text-primary" aria-hidden="true" />
          分享码 / JSON
        </span>
        <span className="text-xs text-muted-foreground">无损互转</span>
      </div>

      {shareHash && (
        <code className="block truncate rounded-md bg-muted px-2 py-1 font-mono text-xs text-foreground" title={shareHash}>
          {shareHash}
        </code>
      )}

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          disabled={!shareHash}
          onClick={() => copyPayload('hash')}
          className={cn('inline-flex h-8 items-center justify-center gap-1 rounded-md border border-border px-2 text-xs hover:bg-accent disabled:opacity-40 max-md:h-10', FOCUS_RING)}
        >
          {copiedKind === 'hash' ? <Check className="size-3.5 text-success" aria-hidden="true" /> : <Link2 className="size-3.5" aria-hidden="true" />}
          {copiedKind === 'hash' ? '已复制分享码' : '复制分享码'}
        </button>
        <button
          type="button"
          disabled={!recipe.length}
          onClick={() => copyPayload('json')}
          className={cn('inline-flex h-8 items-center justify-center gap-1 rounded-md border border-border px-2 text-xs hover:bg-accent disabled:opacity-40 max-md:h-10', FOCUS_RING)}
        >
          {copiedKind === 'json' ? <Check className="size-3.5 text-success" aria-hidden="true" /> : <FileJson2 className="size-3.5" aria-hidden="true" />}
          {copiedKind === 'json' ? '已复制 JSON' : '复制 JSON'}
        </button>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="text-xs text-muted-foreground">
          粘贴分享码或配方 JSON 导入
        </label>
        <textarea
          id={inputId}
          rows={3}
          value={rawInput}
          onChange={e => setRawInput(e.target.value)}
          placeholder="r1.bento-grid~spring 或粘贴完整配方 JSON"
          className={cn('w-full resize-y rounded-md border border-input bg-background px-2 py-1.5 font-mono text-xs text-foreground', FOCUS_RING)}
        />
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={handleImport}
            className={cn('inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-md bg-secondary px-2 text-xs font-strong text-secondary-foreground hover:bg-accent max-md:h-10', FOCUS_RING)}
          >
            <Upload className="size-3.5" aria-hidden="true" />
            校验并导入
          </button>
          {rawInput && (
            <button
              type="button"
              onClick={() => { setRawInput(''); setFeedback(null) }}
              className={cn('inline-flex h-8 items-center justify-center rounded-md border border-border px-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground max-md:h-10', FOCUS_RING)}
            >
              清空输入
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <p
          role={feedback.kind === 'err' ? 'alert' : 'status'}
          aria-live={feedback.kind === 'err' ? 'assertive' : 'polite'}
          className={cn(
            'rounded-md px-2.5 py-1.5 text-xs leading-relaxed',
            feedback.kind === 'err'
              ? 'bg-destructive/12 text-destructive'
              : 'bg-success/12 text-success'
          )}
        >
          {feedback.text}
        </p>
      )}
    </section>
  )
}

/** 配方面板：健康度仪表条 + 已选列表 + 校验提醒 + 分享码/JSON 导入导出 + 生成 Prompt + 去导出 */
function RecipePanel({ recipe, setRecipe, look, mode, health, onExport, onClose }: {
  recipe: string[]; setRecipe: (fn: (r: string[]) => string[]) => void; look: Look; mode: Mode
  health: RecipeHealth; onExport: () => void; onClose?: () => void
}) {
  const [copied, setCopied] = useState(false)
  const [preview, setPreview] = useState(false)
  const terms = termsOf(recipe)
  const warnings = lintRecipe(recipe)
  const prompt = useMemo(() => buildRecipePrompt(recipe, look, mode), [recipe, look, mode])
  // 剪贴板不可用（非安全上下文 / 权限被拒）时展开预览，方便手动复制
  const copy = async () => {
    if (await copyText(prompt)) { setCopied(true); setTimeout(() => setCopied(false), 1600) } else setPreview(true)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-3">
        <ListChecks className="size-4 text-primary" aria-hidden="true" />
        <h2 className="sr-h flex-1 text-sm">当前配方（已选 <span className="sr-num">{terms.length}</span> 项）</h2>
        {terms.length > 0 && (
          <button type="button" onClick={() => setRecipe(() => [])} className={cn('inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground max-md:h-10', FOCUS_RING)}>
            <Trash2 className="size-3.5" aria-hidden="true" />清空
          </button>
        )}
        {onClose && <button type="button" aria-label="关闭配方面板" onClick={onClose} className={cn('inline-flex size-10 items-center justify-center rounded-md hover:bg-accent', FOCUS_RING)}><X className="size-4" aria-hidden="true" /></button>}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
        <HealthMeter health={health} />

        {terms.length === 0 ? (
          <div className="rounded-md border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
            <FlaskConical className="mx-auto mb-2 size-6" aria-hidden="true" />
            在卡片上点「加入配方」，或从上方「精选配方模板」一键起步。
          </div>
        ) : (
          <>
            <ul className="flex flex-col gap-1" aria-label="已选术语列表">
              {terms.map(t => (
                <li key={t.id} className="group flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent">
                  {t.showpiece ? <Star className="size-3.5 shrink-0 text-brand" aria-hidden="true" /> : <span className="size-3.5 shrink-0" aria-hidden="true" />}
                  <a href={`#term-${t.id}`} className={cn('min-w-0 flex-1 truncate rounded-sm text-sm', FOCUS_RING)}>{t.zh} <span className="text-xs text-muted-foreground">{t.en}</span></a>
                  <button type="button" aria-label={`移除 ${t.zh}`} onClick={() => setRecipe(r => r.filter(id => id !== t.id))}
                    className={cn('inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:text-destructive max-md:size-9', FOCUS_RING)}><X className="size-3.5" aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
            {warnings.map((w, i) => (
              <p key={i} role="status" className="flex gap-2 rounded-md bg-warning/12 px-3 py-2 text-xs leading-5 text-foreground">
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />{w.text}
              </p>
            ))}
            <button type="button" onClick={() => setPreview(p => !p)} aria-expanded={preview}
              className={cn('inline-flex items-center gap-1 self-start rounded-sm text-xs text-muted-foreground hover:text-foreground', FOCUS_RING)}>
              <ChevronDown className={cn('size-3.5 transition-transform motion-reduce:transition-none', preview && 'rotate-180')} aria-hidden="true" />{preview ? '收起' : '预览'} Prompt
            </button>
            {preview && <pre className="max-h-72 overflow-auto rounded-md bg-muted px-3 py-2 font-mono text-xs leading-4 whitespace-pre-wrap">{prompt}</pre>}
          </>
        )}

        <ShareTransferPanel recipe={recipe} setRecipe={setRecipe} look={look} mode={mode} />
      </div>

      <div className="flex shrink-0 flex-col gap-2 border-t border-border p-4">
        <button type="button" disabled={!terms.length} onClick={copy}
          className={cn('inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-sm text-primary-foreground hover:bg-primary/88 disabled:opacity-40 max-md:h-11', FOCUS_RING)}>
          {copied ? <Check className="size-4" aria-hidden="true" /> : <ClipboardCopy className="size-4" aria-hidden="true" />}{copied ? '已复制 Vibe Coding Prompt' : '一键生成 Vibe Coding Prompt'}
        </button>
        <button type="button" disabled={!terms.length} onClick={onExport}
          className={cn('inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border px-3 text-sm hover:bg-accent disabled:opacity-40 max-md:h-11', FOCUS_RING)}>
          <FileDown className="size-4" aria-hidden="true" />导出含配方的 DESIGN.md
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
  const [announcement, setAnnouncement] = useState('')
  const query = useDeferredValue(q)
  const scroller = useRef<HTMLDivElement>(null)
  const list = useMemo(() => filterTerms({ cat, scene, q: query }), [cat, scene, query])
  const picked = useMemo(() => new Set(recipe), [recipe])
  const health = useMemo(() => scoreRecipeHealth(recipe), [recipe])
  const toggle = (id: string) => setRecipe(r => (r.includes(id) ? r.filter(x => x !== id) : [...r, id]))
  const applyPreset = (preset: RecipePreset) => {
    setRecipe(() => [...preset.ids])
    setAnnouncement(`已载入精选模板「${preset.name}」（共 ${preset.ids.length} 项术语）`)
  }
  const counts = useMemo(() => {
    const base = filterTerms({ scene, q: query })
    return Object.fromEntries(CATEGORIES.map(c => [c.id, base.filter(t => t.cat === c.id).length])) as Record<CategoryId, number>
  }, [scene, query])
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }) }, [cat, scene])

  const groups = CATEGORIES.map(c => ({ c, terms: list.filter(t => t.cat === c.id) })).filter(g => g.terms.length)
  const panelProps = { recipe, setRecipe, look, mode, health, onExport }

  return (
    <div data-palette={look.dims.palette} data-surface={look.dims.surface} data-density={look.dims.density} data-typo={look.dims.typography}
      className={cn('craft-scope relative flex min-h-0 min-w-0 flex-1', mode === 'dark' && 'dark')} style={{ colorScheme: mode }}>
      <div className="sr-only" role="status" aria-live="polite">{announcement}</div>
      <div ref={scroller} className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <div className="sticky top-0 z-40 flex flex-col gap-2 border-b border-border bg-background/92 px-5 py-3 backdrop-blur-md max-md:px-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 max-md:hidden">
              <h1 className="sr-h text-lg leading-tight">Craft Lab · 100 术语交互实验室</h1>
              <p className="text-xs text-muted-foreground">9 大类 · 每张卡都可真实交互 · 随当前主题与深浅色实时换肤</p>
            </div>
            <div className="ml-auto flex items-center gap-2 max-md:ml-0 max-md:w-full">
              <div className="max-lg:hidden">
                <HealthMeter health={health} compact />
              </div>
              <label className="relative w-64 max-md:w-full">
                <span className="sr-only">搜索术语</span>
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <input value={q} onChange={e => setQ(e.target.value)} placeholder="搜索中英文术语，如 玻璃 / spring" type="search"
                  className={cn('h-9 w-full rounded-md border border-input bg-background pr-3 pl-8 text-sm max-md:h-11', FOCUS_RING)} />
              </label>
              {!mobile && (
                <button type="button" onClick={() => setPanel(p => !p)} aria-pressed={panel}
                  className={cn('inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border px-3 text-sm', FOCUS_RING, panel ? 'border-primary text-primary' : 'border-border hover:bg-accent')}>
                  <ListChecks className="size-4" aria-hidden="true" />配方 <span className="sr-num">{recipe.length}</span>
                </button>
              )}
            </div>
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

        <PresetBar recipe={recipe} onApply={applyPreset} />

        <div className="flex flex-col gap-10 px-5 pt-6 pb-24 max-md:px-3">
          {groups.length === 0 && <p className="py-20 text-center text-sm text-muted-foreground">没有匹配的术语，换个关键词试试。</p>}
          {groups.map(({ c, terms }) => (
            <section key={c.id} aria-labelledby={`cat-${c.id}`}>
              <div className="mb-3 flex items-baseline gap-3">
                <span className="sr-num text-sm text-muted-foreground">{String(c.index).padStart(2, '0')}</span>
                <h2 id={`cat-${c.id}`} className="sr-h text-xl">{c.zh}</h2>
                <span className="text-sm text-muted-foreground">{c.en} · {terms.length}{terms.length !== c.count ? ` / ${c.count}` : ''} 项</span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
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
            className={cn('absolute right-3 bottom-3 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-primary px-4 text-sm text-primary-foreground shadow-lg', FOCUS_RING)}>
            <ListChecks className="size-4" aria-hidden="true" />当前配方 <span className="sr-num rounded-full bg-primary-foreground/20 px-1.5">{recipe.length}</span>
          </button>
          {sheet && (
            <>
              <div className="fixed inset-0 z-40 bg-overlay/50" onClick={() => setSheet(false)} />
              <section role="dialog" aria-modal="true" aria-label="配方拼装器"
                style={{ maxHeight: '82vh', paddingBottom: 'env(safe-area-inset-bottom)' }}
                className="craft-sheet fixed inset-x-0 bottom-0 z-50 flex flex-col rounded-t-xl bg-background">
                <RecipePanel {...panelProps} onClose={() => setSheet(false)} />
              </section>
            </>
          )}
        </>
      )}
    </div>
  )
}
