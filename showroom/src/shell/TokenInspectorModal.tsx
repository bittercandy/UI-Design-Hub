import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy, Layers, Palette, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import { AXIS_CN, catalog, type Catalog, type Look, type Mode } from '../lib/catalog'
import { cn } from '../lib/cn'
import {
  SEMANTIC_SWATCHES,
  buildThemeSummary,
  formatAnalyticsJson,
  formatCssVariablesSnippet,
  formatTailwindThemeSnippet,
  rankNearestPresets,
  resolveThemeVars,
  type SemanticSwatchMeta
} from '../lib/token-analytics'
import { Segmented } from './controls'
import { Triad } from './Knobs'
import { TasteContractPanel } from './TasteContractPanel'
import { copyText } from './state'

export type InspectorCodeTab = 'css' | 'tailwind' | 'json'
export type InspectorView = 'tokens' | 'contract'

const VIEWS: { id: InspectorView; label: string }[] = [
  { id: 'tokens', label: '令牌' },
  { id: 'contract', label: '审美契约' }
]

const VIEW_HINT: Record<InspectorView, string> = {
  tokens: '提示：点击右侧任意预设可一键切换并实时刷新色板与代码片段。',
  contract: '提示：复制 4 行定调后，可直接贴给负责写界面的 Agent。'
}

const CODE_TABS: readonly { id: InspectorCodeTab; label: string }[] = [
  { id: 'css', label: 'CSS 变量' },
  { id: 'tailwind', label: 'Tailwind @theme' },
  { id: 'json', label: 'JSON' }
]

const SWATCH_GROUPS: readonly { id: SemanticSwatchMeta['group']; label: string }[] = [
  { id: 'surface', label: '基础表面' },
  { id: 'brand', label: '品牌与交互' },
  { id: 'status', label: '状态语义' },
  { id: 'chart', label: '边界与图表' }
]

/**
 * 弹窗焦点陷阱：打开自动聚焦首个控件，Tab/Shift+Tab 双向闭环，
 * Escape 触发关闭，卸载时将焦点还原给触发元素。
 */
export function trapModalFocus(dialog: HTMLElement, close: () => void) {
  const doc = dialog.ownerDocument
  const trigger = doc.activeElement
  const controls = () => Array.from(dialog.querySelectorAll<HTMLElement>(
    'button, input, select, textarea, a[href], [tabindex]'
  )).filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[hidden], [inert]') && el.getClientRects().length)

  const focusFirst = () => (controls()[0] ?? dialog).focus()
  const onFocus = () => {
    if (!dialog.contains(doc.activeElement)) focusFirst()
  }
  const onKey = (event: KeyboardEvent) => {
    if (event.isComposing || (event.key !== 'Escape' && event.key !== 'Tab')) return
    event.preventDefault()
    event.stopPropagation()
    if (event.key === 'Escape') {
      close()
      return
    }
    const items = controls()
    if (!items.length) {
      dialog.focus()
      return
    }
    const index = items.findIndex(item => item === doc.activeElement)
    const next = event.shiftKey
      ? (index <= 0 ? items.length - 1 : index - 1)
      : (index + 1) % items.length
    items[next].focus()
  }

  doc.addEventListener('keydown', onKey, { capture: true })
  doc.addEventListener('focusin', onFocus)
  focusFirst()

  return () => {
    doc.removeEventListener('keydown', onKey, { capture: true })
    doc.removeEventListener('focusin', onFocus)
    if (trigger instanceof HTMLElement && trigger.isConnected) {
      trigger.focus({ preventScroll: true })
    }
  }
}

function SwatchCard({ swatch, value }: { swatch: SemanticSwatchMeta; value?: string }) {
  const isAccent = swatch.token === '--accent'
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-md border border-border bg-card p-2 text-card-foreground">
      <span
        aria-hidden="true"
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-sm border border-border text-xs font-strong',
          swatch.bgClass,
          swatch.textClass
        )}
        style={isAccent ? { backgroundColor: 'var(--accent)' } : undefined}
      >
        {swatch.fgToken ? 'Aa' : null}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs leading-tight font-strong">{swatch.label}</p>
        <p className="truncate font-mono text-xs leading-tight text-muted-foreground">{swatch.token}</p>
        {value ? (
          <p className="truncate font-mono text-xs leading-tight text-muted-foreground" title={value}>{value}</p>
        ) : null}
      </div>
    </div>
  )
}

export interface TokenInspectorModalProps {
  look: Look
  mode: Mode
  onClose: () => void
  onSelectPreset: (presetId: string) => void
  cat?: Catalog
  initialTab?: InspectorCodeTab
  initialView?: InspectorView
}

export function TokenInspectorModal({
  look,
  mode,
  onClose,
  onSelectPreset,
  cat = catalog,
  initialTab = 'css',
  initialView = 'tokens'
}: TokenInspectorModalProps) {
  const [view, setView] = useState<InspectorView>(initialView)
  const [tab, setTab] = useState<InspectorCodeTab>(initialTab)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const [announcement, setAnnouncement] = useState('')
  const titleId = useId()
  const descId = useId()
  const tabBaseId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)

  useLayoutEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  useLayoutEffect(() => {
    if (!dialogRef.current) return
    return trapModalFocus(dialogRef.current, () => closeRef.current())
  }, [])

  useEffect(() => {
    if (copyState === 'idle') return
    const timer = setTimeout(() => setCopyState('idle'), 1800)
    return () => clearTimeout(timer)
  }, [copyState])

  const summary = useMemo(() => buildThemeSummary(look, mode, cat), [look, mode, cat])
  const ranked = useMemo(() => rankNearestPresets(look, cat), [look, cat])
  const resolvedVars = useMemo(() => resolveThemeVars(look, mode), [look, mode])

  const snippet = useMemo(() => {
    if (tab === 'tailwind') return formatTailwindThemeSnippet(look, mode, cat)
    if (tab === 'json') return formatAnalyticsJson(look, mode, cat)
    return formatCssVariablesSnippet(look, mode, cat)
  }, [tab, look, mode, cat])

  const activeTabLabel = CODE_TABS.find(item => item.id === tab)?.label ?? 'CSS 变量'
  const lineCount = snippet.trimEnd().split('\n').length

  const handleCopy = async () => {
    const ok = await copyText(snippet)
    setCopyState(ok ? 'copied' : 'failed')
    setAnnouncement(ok ? `已复制 ${activeTabLabel} 片段（${lineCount} 行）` : `复制 ${activeTabLabel} 失败，请手动复制`)
  }

  const handleSelectPreset = (presetId: string, presetName: string) => {
    onSelectPreset(presetId)
    setAnnouncement(`已切换至预设 ${presetId} ${presetName}`)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-overlay/50"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="relative z-10 flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-border bg-background text-foreground"
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <SlidersHorizontal className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <h2 id={titleId} className="text-base leading-tight font-strong">实时令牌分析</h2>
              <span className="rounded-sm border border-border bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                {summary.modeLabel}模式
              </span>
              <span
                className={cn(
                  'rounded-sm px-2 py-0.5 text-xs font-strong',
                  summary.isCustom ? 'bg-info/15 text-info' : 'bg-success/15 text-success'
                )}
              >
                {summary.isCustom
                  ? `自定义组合 · 偏离基准 ${summary.diffFromBaseCount} 维`
                  : '原厂基准预设'}
              </span>
            </div>
            <p id={descId} className="mt-1 truncate text-xs text-muted-foreground">
              {view === 'contract'
                ? `${summary.title} · 适用场景、节奏、字号锚点与禁忌`
                : `${summary.title} · 对比全库 ${summary.totalPresets} 套预设 4D 距离并实时生成可复制代码`}
            </p>
          </div>
          <Segmented
            label="分析视图"
            value={view}
            options={VIEWS}
            onChange={next => {
              setView(next)
              setAnnouncement('')
            }}
          />
          <button
            type="button"
            aria-label="关闭令牌分析（Esc）"
            onClick={onClose}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground motion-reduce:transition-none"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {view === 'contract' ? (
            <TasteContractPanel
              key={look.base}
              presetId={look.base}
              diffFromBase={summary.diffFromBaseCount}
              onAnnounce={setAnnouncement}
            />
          ) : (
            <>
              <section aria-label="四维构成概览" className="mb-5 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                {summary.dimensions.map(dim => (
                  <div
                    key={dim.axis}
                    className={cn(
                      'rounded-md border px-3 py-2.5',
                      dim.changedFromBase ? 'border-primary bg-primary/5' : 'border-border bg-card'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">{dim.cnLabel} · {dim.label}</span>
                      {dim.changedFromBase ? (
                        <span className="rounded-sm bg-primary px-1.5 py-0.5 text-xs font-strong text-primary-foreground">
                          已改
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 truncate text-sm font-strong">
                      {dim.name} <span className="font-mono text-xs text-muted-foreground">({dim.value})</span>
                    </p>
                    {dim.description ? (
                      <p className="mt-0.5 truncate text-xs text-muted-foreground" title={dim.description}>
                        {dim.description}
                      </p>
                    ) : null}
                  </div>
                ))}
              </section>

              <div className="grid gap-5 lg:grid-cols-12">
                <div className="flex min-w-0 flex-col gap-5 lg:col-span-7">
                  <section aria-label="当前主题语义色板实时色卡" className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-sm font-strong">
                        <Palette className="size-4 text-primary" aria-hidden="true" />
                        当前主题语义色板
                      </h3>
                      <span className="font-mono text-xs text-muted-foreground">
                        {look.dims.palette} · {mode}
                      </span>
                    </div>
                    <div
                      data-palette={look.dims.palette}
                      data-surface={look.dims.surface}
                      data-density={look.dims.density}
                      data-typography={look.dims.typography}
                      className={cn(
                        mode === 'dark' && 'dark',
                        'flex flex-col gap-3 rounded-lg border border-border bg-background p-3.5 text-foreground'
                      )}
                    >
                      {SWATCH_GROUPS.map(group => {
                        const items = SEMANTIC_SWATCHES.filter(item => item.group === group.id)
                        return (
                          <div key={group.id} className="flex flex-col gap-1.5">
                            <p className="text-xs text-muted-foreground">{group.label}</p>
                            <div className="grid grid-cols-2 gap-2">
                              {items.map(item => (
                                <SwatchCard
                                  key={item.token}
                                  swatch={item}
                                  value={resolvedVars[item.token]}
                                />
                              ))}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </section>

                  <section aria-label="代码片段预览与复制" className="flex min-w-0 flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div
                        role="tablist"
                        aria-label="令牌代码格式"
                        className="inline-flex rounded-md border border-border bg-muted p-0.5"
                      >
                        {CODE_TABS.map(item => {
                          const active = tab === item.id
                          return (
                            <button
                              key={item.id}
                              id={`${tabBaseId}-tab-${item.id}`}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              aria-controls={`${tabBaseId}-panel-${item.id}`}
                              onClick={() => {
                                setTab(item.id)
                                setCopyState('idle')
                              }}
                              className={cn(
                                'rounded-sm px-2.5 py-1 text-xs transition-colors motion-reduce:transition-none',
                                active
                                  ? 'bg-background font-strong text-foreground'
                                  : 'text-muted-foreground hover:text-foreground'
                              )}
                            >
                              {item.label}
                            </button>
                          )
                        })}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">{lineCount} 行</span>
                        <button
                          type="button"
                          onClick={handleCopy}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-strong text-primary-foreground transition-colors hover:bg-primary/90 motion-reduce:transition-none"
                        >
                          {copyState === 'copied'
                            ? <Check className="size-3.5" aria-hidden="true" />
                            : <Copy className="size-3.5" aria-hidden="true" />}
                          {copyState === 'copied' ? '已复制' : `复制 ${activeTabLabel}`}
                        </button>
                      </div>
                    </div>

                    <div
                      id={`${tabBaseId}-panel-${tab}`}
                      role="tabpanel"
                      aria-labelledby={`${tabBaseId}-tab-${tab}`}
                      className="min-w-0"
                    >
                      <pre
                        tabIndex={0}
                        className="max-h-72 overflow-auto rounded-md border border-border bg-muted px-3.5 py-3 font-mono text-xs leading-5 whitespace-pre text-foreground"
                      >
                        {snippet}
                      </pre>
                    </div>
                  </section>
                </div>

                <section aria-label="最近似预设 4D 距离排行" className="flex min-w-0 flex-col gap-3 lg:col-span-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 text-sm font-strong">
                      <Layers className="size-4 text-primary" aria-hidden="true" />
                      最近似预设 4D 距离排行
                    </h3>
                    <span className="text-xs text-muted-foreground">共 {ranked.length} 套 · 点击切换</span>
                  </div>

                  <ul className="flex max-h-144 flex-col gap-2 overflow-y-auto pr-0.5">
                    {ranked.map(item => {
                      const exact = item.distance === 0
                      const diffLabel = exact
                        ? '四维完全一致'
                        : `差异：${item.diffAxes.map(axis => AXIS_CN[axis]).join('、')}`
                      return (
                        <li key={item.preset.id}>
                          <button
                            type="button"
                            onClick={() => handleSelectPreset(item.preset.id, item.preset.name)}
                            aria-current={exact ? 'true' : undefined}
                            className={cn(
                              'flex w-full items-center gap-3 rounded-md border px-3 py-2.5 text-left transition-colors hover:bg-accent motion-reduce:transition-none',
                              exact ? 'border-primary bg-primary/5' : 'border-border bg-card'
                            )}
                          >
                            <Triad
                              palette={item.preset.dims.palette}
                              mode={item.preset.defaultMode}
                              className="h-7 w-10 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-xs font-strong">{item.preset.id}</span>
                                <span className="truncate text-sm font-strong">{item.preset.name}</span>
                              </div>
                              <p className="mt-0.5 truncate text-xs text-muted-foreground">{diffLabel}</p>
                            </div>
                            <span
                              className={cn(
                                'inline-flex shrink-0 items-center gap-1 rounded-sm px-2 py-0.5 font-mono text-xs font-strong',
                                exact
                                  ? 'bg-primary text-primary-foreground'
                                  : item.distance === 1
                                    ? 'bg-info/15 text-info'
                                    : 'bg-muted text-muted-foreground'
                              )}
                            >
                              {exact ? <Sparkles className="size-3" aria-hidden="true" /> : null}
                              {item.distance}/4 维
                            </span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              </div>
            </>
          )}
        </div>

        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-border bg-muted/40 px-5 py-2.5 text-xs text-muted-foreground">
          <span role="status" aria-live="polite" className="min-w-0 truncate">
            {announcement || VIEW_HINT[view]}
          </span>
          <span className="shrink-0 font-mono">Esc 关闭</span>
        </footer>
      </div>
    </div>
  )
}
