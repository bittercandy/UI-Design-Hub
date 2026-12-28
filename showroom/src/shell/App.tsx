import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Columns2, Dices, FileDown, FlaskConical, House, Monitor, Moon, Shuffle, SlidersHorizontal, Sun, X } from 'lucide-react'
import { catalog, isCustom, lookTitle } from '../lib/catalog'
import { ruleText } from '../lib/rules'
import { SignaturePage } from './SignatureView'
import { decodeState, PAGE_LABEL, PAGES, type AppState } from '../lib/url'
import type { BlindSession } from '../lib/blind'
import { cn } from '../lib/cn'
import { normalizeRecipe, RECIPE_KEY } from '../craft/recipe'
import { normalizeSelection, SELECTION_KEY, SelectionContext, toggleSelection } from '../components/ExportDrawer'
import { Home } from '../home/Home'
import { Blind } from './Blind'
import { Compare } from './Compare'
import { ExportDrawer } from './ExportDrawer'
import { Knobs, Triad } from './Knobs'
import { Preview } from './Preview'
import { SelfCheck } from './SelfCheck'
import { PresetStrip, TopBar } from './TopBar'
import { Segmented } from './controls'
import { BLIND_KEY, DRAFTS_KEY, modesOf, useAppState, useIsMobile, useStored, type Actions, type Draft } from './state'

// 术语示例页的纯净 iframe 渲染路径（?termFrame=1）按需加载；双栏内嵌版由 Home 自行懒加载
const TermShowcasePage = lazy(() => import('./TermShowcaseView').then(m => ({ default: m.TermShowcasePage })))
// URL 同步会清除临时参数，保留本次文档加载时的视口标记。
const termFrame = new URLSearchParams(location.search).get('termFrame') === '1'
const ComponentsGalleryView = lazy(() => import('./ComponentsGalleryView'))
const SectionComposerView = lazy(() => import('./SectionComposerView'))
const CraftLab = lazy(() => import('../craft/CraftLab'))
const ThemeSynthesizerView = lazy(() => import('./ThemeSynthesizerView'))

function useShortcuts(actions: Actions | null, onHomeExport?: () => void) {
  useEffect(() => {
    if (!actions) return
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return
      if (t && 'tagName' in t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
      const map: Record<string, () => void> = {
        ArrowLeft: () => actions.stepPreset(-1), ArrowRight: () => actions.stepPreset(1),
        d: actions.toggleMode, v: actions.cycleViewport, r: actions.random,
        b: () => actions.toggleView('blind'), c: () => actions.toggleView('compare'), e: onHomeExport ?? (() => actions.toggleView('export')),
        l: () => actions.toggleView('craft')
      }
      if (map[k]) { e.preventDefault(); map[k]() }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [actions, onHomeExport])
}

/**
 * 浏览历史（TASK-014）：URL 同步本身只做 replaceState；这里在「右侧画布换页」（视图 / 术语 / 专属页预设）时
 * 把上一条地址保留为历史记录并 push 新地址，popstate 时按地址还原状态，使双栏工作台支持前进 / 后退。
 */
function useHistoryNav(state: AppState, patch: Actions['patch']) {
  const page = (state.view === 'components' ? [state.view, state.category, state.component].join('|') : state.view) + '|' + (state.view === 'term' ? state.term : '') + '|' + (state.view === 'signature' ? state.look.base : '')
  const last = useRef({ page, href: location.href })
  const popping = useRef(false)
  useEffect(() => {
    // 在 useAppState 的 replaceState 之后执行：此刻 location 已是新地址
    const href = location.href
    if (page !== last.current.page && !popping.current) {
      history.replaceState(null, '', last.current.href)
      history.pushState(null, '', href)
    }
    popping.current = false
    last.current = { page, href }
  }, [page, state])
  useEffect(() => {
    const onPop = () => { popping.current = true; patch(decodeState(location.search)) }
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [patch])
}

function Canvas({ state, onApplied, mobile }: { state: AppState; onApplied: (ms: number) => void; mobile: boolean }) {
  const vp = mobile ? 'fluid' : state.vp
  if (!state.split) {
    return <Preview look={state.look} mode={state.mode} page={state.page} vp={vp} onApplied={onApplied}
      label={`样板页预览：${lookTitle(state.look)}`} className="flex-1" />
  }
  return (
    <div className={cn('grid min-h-0 flex-1 gap-px bg-border', mobile ? 'grid-rows-2' : 'grid-cols-2')}>
      {(['light', 'dark'] as const).map(m => (
        <div key={m} className="flex min-h-0 min-w-0 flex-col bg-background">
          <p className="shrink-0 border-b border-border px-3 py-1 text-xs text-muted-foreground">{m === 'light' ? '浅色' : '深色'}</p>
          <Preview look={state.look} mode={m} page={state.page} vp={vp} onApplied={onApplied} group="split"
            label={`${m === 'light' ? '浅色' : '深色'}预览：${lookTitle(state.look)}`} className="flex-1" />
        </div>
      ))}
    </div>
  )
}

function useDrafts(look: AppState['look'], mode: AppState['mode']) {
  const [drafts, setDrafts] = useStored<Draft[]>(DRAFTS_KEY, [])
  const save = () => setDrafts(list => {
    const n = list.reduce((m, d) => Math.max(m, Number(d.id.split('-')[1]) || 0), 0) + 1
    return [{ id: `DRAFT-${String(n).padStart(2, '0')}`, name: lookTitle(look), look, mode, createdAt: new Date().toISOString() }, ...list].slice(0, 30)
  })
  const remove = (id: string) => setDrafts(list => list.filter(d => d.id !== id))
  return { drafts, save, remove }
}

export default function App() {
  const [raw, setRaw] = useStored<string[]>(SELECTION_KEY, [])
  const selection = useMemo(() => ({
    ids: normalizeSelection(raw),
    toggle: (id: string) => setRaw(prev => toggleSelection(prev, id)),
    clear: () => setRaw([])
  }), [raw, setRaw])
  return <SelectionContext value={selection}><Workspace /></SelectionContext>
}

function Workspace() {
  const { state, actions, violation } = useAppState()
  useHistoryNav(state, actions.patch)
  const mobile = useIsMobile()
  const [panel, setPanel] = useState(true)
  const [sheet, setSheet] = useState(false)
  const [applied, setApplied] = useState<number | null>(null)
  const [blind, setBlind] = useStored<BlindSession | null>(BLIND_KEY, null)
  const { drafts, save, remove } = useDrafts(state.look, state.mode)
  const [storedRecipe, setStoredRecipe] = useStored<string[]>(RECIPE_KEY, [])
  const recipe = useMemo(() => normalizeRecipe(storedRecipe), [storedRecipe])
  const setRecipe = useCallback((fn: (r: string[]) => string[]) => setStoredRecipe(r => fn(normalizeRecipe(r))), [setStoredRecipe])
  // 在实验室里打开导出：抽屉叠加在实验室上，关闭后留在实验室
  const [labExport, setLabExport] = useState(false)
  // 活体主页（view=browse）：导出抽屉直接叠在主页上，不跳到样板视图
  const [homeExport, setHomeExport] = useState(false)
  const home = state.view === 'browse'
  // TASK-014：总览 / 术语示例页 / 预设专属页统一由 Home 双栏壳层承接（左侧目录常驻，右侧原地切换）
  const shell = home || state.view === 'term' || state.view === 'signature' || state.view === 'components' || state.view === 'composer'
  const openHomeExport = useCallback(() => setHomeExport(true), [])
  useShortcuts(shell && !home ? null : actions, home ? openHomeExport : undefined)
  useEffect(() => { if (!shell) setHomeExport(false) }, [shell])
  const modes = modesOf(state)
  const closeExport = useCallback(() => { if (labExport) setLabExport(false); else actions.patch({ view: 'browse' }) }, [actions, labExport])
  useEffect(() => { if (state.view !== 'craft') setLabExport(false) }, [state.view])
  const onApplied = useCallback((ms: number) => setApplied(ms), [])

  const selfCheck = (
    <SelfCheck look={state.look} modes={modes} violation={violation} appliedMs={applied} drafts={drafts}
      onSaveDraft={save} onDeleteDraft={remove}
      onApplyDraft={d => actions.setLook(d.look, d.mode)} />
  )
  const knobs = (compact?: boolean) => (
    <Knobs dims={state.look.dims} modes={modes} onChange={actions.setDim} preview={state.split ? 'light' : state.mode} compact={compact} />
  )
  const lab = (
    <Suspense fallback={<p className="m-auto text-sm text-muted-foreground">正在加载实验室…</p>}>
      <CraftLab look={state.look} mode={state.split ? 'light' : state.mode} recipe={recipe} setRecipe={setRecipe}
        onExport={() => setLabExport(true)} mobile={mobile} />
    </Suspense>
  )
  const main = state.view === 'craft' ? lab : state.view === 'compare'
    ? <Compare state={state} actions={actions} mobile={mobile} />
    : state.view === 'blind'
      ? <Blind state={state} actions={actions} session={blind} setSession={setBlind} mobile={mobile} />
      : <Canvas state={state} onApplied={onApplied} mobile={mobile} />
  const exporting = (state.view === 'export' || (state.view === 'craft' && labExport)) && (
    <ExportDrawer look={state.look} mode={state.split ? 'light' : state.mode} recipe={recipe}
      invalid={violation ? ruleText(violation.rule) : undefined} onClose={closeExport} />
  )

  // 纯净 iframe 渲染路径：多视口预览时只渲染页面本身，不嵌套壳层
  if (state.view === 'term' && termFrame) {
    return (
      <Suspense fallback={<p role="status" className="p-6">正在加载术语展厅…</p>}>
        <TermShowcasePage state={state} />
      </Suspense>
    )
  }
  if (state.view === 'signature' && window.self !== window.top && new URLSearchParams(location.search).get('signatureFrame') === '1') {
    return <SignaturePage state={state} />
  }
  if (shell) {
    return <Home state={state} actions={actions} recipe={recipe} setRecipe={setRecipe} violation={violation} mobile={mobile}
      gallery={(shown, onOpenMenu, onExport) => (
        <Suspense fallback={<p className="p-6" role="status">正在加载组件与区块…</p>}>
          <ComponentsGalleryView state={shown} actions={actions} onOpenMenu={onOpenMenu} onExport={onExport} />
        </Suspense>
      )}
      composer={(shown, onOpenMenu, onExport) => (
        <Suspense fallback={<p className="p-6" role="status">正在加载区块拼装台…</p>}>
          <SectionComposerView state={shown} actions={actions} onOpenMenu={onOpenMenu} onExport={onExport} />
        </Suspense>
      )}
      exportOpen={homeExport} setExportOpen={setHomeExport} />
  }
  // 自由合成不依赖预设与样板页：桌面与手机共用顶栏，下方整块交给工作台
  if (state.view === 'synthesizer') {
    return (
      <div className="flex h-full flex-col">
        <TopBar state={state} actions={actions} panelOpen={panel} onTogglePanel={() => setPanel(p => !p)} />
        <main className="flex min-h-0 flex-1 flex-col">
          <Suspense fallback={<p className="m-auto text-sm text-muted-foreground" role="status">正在加载主题合成器…</p>}>
            <ThemeSynthesizerView />
          </Suspense>
        </main>
      </div>
    )
  }
  if (mobile) return <MobileShell {...{ state, actions, main, exporting, sheet, setSheet, knobs, selfCheck }} />

  return (
    <div className="flex h-full flex-col">
      <TopBar state={state} actions={actions} panelOpen={panel} onTogglePanel={() => setPanel(p => !p)} />
      <PresetStrip state={state} actions={actions} />
      <div className="flex min-h-0 flex-1">
        {panel && (state.view === 'samples' || state.view === 'export' || state.view === 'craft') && (
          <aside aria-label="四维旋钮" className="flex w-80 shrink-0 flex-col overflow-y-auto border-r border-border bg-background">
            <div className="flex flex-col gap-5 p-4">
              {knobs()}
              <div className="border-t border-border pt-4">{selfCheck}</div>
              <p className="text-xs leading-5 text-muted-foreground">
                快捷键：← → 切预设 · D 深浅色 · V 视口 · R 随机 · C 对比 · B 盲选 · E 导出 · L 实验室
              </p>
            </div>
          </aside>
        )}
        <main className="shell-canvas flex min-h-0 min-w-0 flex-1 flex-col">{main}</main>
      </div>
      {exporting}
    </div>
  )
}

function MobileShell({ state, actions, main, exporting, sheet, setSheet, knobs, selfCheck }: {
  state: AppState; actions: Actions; main: ReactNode; exporting: ReactNode
  sheet: boolean; setSheet: (v: boolean) => void; knobs: (compact?: boolean) => ReactNode; selfCheck: ReactNode
}) {
  const touch = useRef<{ x: number; y: number } | null>(null)
  const preset = catalog.presets.find(p => p.id === state.look.base)!
  const views = [
    { id: 'browse', label: '主页', icon: House }, { id: 'samples', label: '样板', icon: Monitor }, { id: 'compare', label: '对比', icon: Columns2 },
    { id: 'blind', label: '盲选', icon: Shuffle }, { id: 'craft', label: '实验室', icon: FlaskConical },
    { id: 'export', label: '导出', icon: FileDown }
  ] as const
  return (
    <div className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center gap-1 border-b border-border bg-background px-1.5"
        onTouchStart={e => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY } }}
        onTouchEnd={e => {
          const s = touch.current; touch.current = null
          if (!s) return
          const dx = e.changedTouches[0].clientX - s.x, dy = e.changedTouches[0].clientY - s.y
          if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) actions.stepPreset(dx < 0 ? 1 : -1)
        }}>
        <button type="button" aria-label="上一套预设" onClick={() => actions.stepPreset(-1)} className="inline-flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-accent"><ChevronLeft className="size-5" /></button>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Triad palette={state.look.dims.palette} mode={state.mode} className="h-5 w-8 shrink-0" />
          <div className="min-w-0">
            <p className="truncate text-sm leading-tight font-strong">{lookTitle(state.look)}</p>
            <p className="truncate text-xs leading-tight text-muted-foreground">{isCustom(state.look) ? '自定义组合' : preset.scenes[0]} · 左右滑动切换</p>
          </div>
        </div>
        <button type="button" aria-label="下一套预设" onClick={() => actions.stepPreset(1)} className="inline-flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-accent"><ChevronRight className="size-5" /></button>
        <button type="button" aria-label={state.mode === 'dark' ? '切换到浅色' : '切换到深色'} onClick={actions.toggleMode}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-accent">
          {state.mode === 'dark' ? <Sun className="size-5" /> : <Moon className="size-5" />}
        </button>
      </header>
      <div className="flex shrink-0 items-center gap-2 border-b border-border bg-background px-2 py-1.5">
        <label className="sr-only" htmlFor="m-page">样板页</label>
        {state.view === 'craft'
          ? <p className="min-w-0 flex-1 truncate px-1 text-sm text-muted-foreground">实验室随当前风格实时换肤</p>
          : <select id="m-page" value={state.page} onChange={e => actions.patch({ page: e.target.value as AppState['page'] })}
              className="h-11 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-sm">
              {PAGES.map(p => <option key={p} value={p}>{PAGE_LABEL[p]}</option>)}
            </select>}
        <button type="button" onClick={actions.random} aria-label="随机合法组合" className="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-border"><Dices className="size-5" /></button>
        <button type="button" onClick={() => setSheet(true)} className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 text-sm text-primary-foreground">
          <SlidersHorizontal className="size-4" />调风格
        </button>
      </div>
      <main className="shell-canvas flex min-h-0 flex-1 flex-col">{main}</main>
      <nav aria-label="模式" className="grid shrink-0 grid-cols-6 border-t border-border bg-background" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {views.map(v => (
          <button key={v.id} type="button" aria-pressed={state.view === v.id} onClick={() => { if (state.view !== v.id) { if (v.id === 'browse' || v.id === 'samples') actions.patch({ view: v.id }); else actions.toggleView(v.id) } }}
            className={cn('flex h-14 flex-col items-center justify-center gap-0.5 text-xs', state.view === v.id ? 'text-primary' : 'text-muted-foreground')}>
            <v.icon className="size-5" />{v.label}
          </button>
        ))}
      </nav>

      {sheet && (
        <>
          <div className="fixed inset-0 z-40 bg-overlay/50" onClick={() => setSheet(false)} />
          <section role="dialog" aria-modal="true" aria-label="调整四维风格"
            className="shell-sheet fixed inset-x-0 bottom-0 z-50 flex flex-col rounded-t-xl bg-background" style={{ maxHeight: '82vh' }}>
            <div className="flex shrink-0 items-center gap-2 px-4 pt-2 pb-1">
              <span className="absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-border" />
              <p className="mt-3 flex-1 font-strong">调整风格</p>
              <Segmented label="深浅色" size="sm" value={state.mode} onChange={m => actions.patch({ mode: m, split: false })}
                className="mt-3" options={[{ id: 'light', label: '浅色' }, { id: 'dark', label: '深色' }]} />
              <button type="button" aria-label="关闭" onClick={() => setSheet(false)} className="mt-3 inline-flex size-11 items-center justify-center rounded-md hover:bg-accent"><X className="size-5" /></button>
            </div>
            <div className="flex min-h-0 flex-col gap-5 overflow-y-auto px-4 pt-2 pb-6">
              <div>
                <p className="mb-2 text-sm font-strong">基准预设</p>
                <div className="shell-scroll -mx-4 flex gap-2 overflow-x-auto px-4">
                  {catalog.presets.map(p => (
                    <button key={p.id} type="button" onClick={() => actions.selectPreset(p.id)} aria-pressed={p.id === state.look.base && !isCustom(state.look)}
                      className={cn('flex h-11 shrink-0 items-center gap-2 rounded-full border pr-3 pl-2 text-sm',
                        p.id === state.look.base && !isCustom(state.look) ? 'border-primary bg-primary text-primary-foreground' : 'border-border')}>
                      <Triad palette={p.dims.palette} mode={p.defaultMode} className="h-5 w-7" />{p.id}
                    </button>
                  ))}
                </div>
              </div>
              {knobs(true)}
              {selfCheck}
            </div>
          </section>
        </>
      )}
      {exporting}
    </div>
  )
}
