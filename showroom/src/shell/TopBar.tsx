import { useState } from 'react'
import { ChevronLeft, ChevronRight, Columns2, Dices, FileDown, FlaskConical, House, Monitor, Moon, Palette, PanelLeft, ScanSearch, Shuffle, Sun, SquareSplitHorizontal } from 'lucide-react'
import { catalog, isCustom, lookTitle, SCENE_GROUPS, sceneOf } from '../lib/catalog'
import { PAGE_LABEL, PAGES, VIEWPORTS, type AppState } from '../lib/url'
import { cn } from '../lib/cn'
import { Triad } from './Knobs'
import { TokenInspectorModal } from './TokenInspectorModal'
import { IconBtn, Kbd, ModeBtn, Segmented } from './controls'
import type { Actions } from './state'

export function TopBar({ state, actions, panelOpen, onTogglePanel }: {
  state: AppState; actions: Actions; panelOpen: boolean; onTogglePanel: () => void
}) {
  const [inspectorOpen, setInspectorOpen] = useState(false)
  const custom = isCustom(state.look)
  const themeValue = state.split ? 'split' : state.mode
  // 自由合成有自己的参数栏：预设切换与样板页控件在这里不起作用，一并隐藏
  const synth = state.view === 'synthesizer'
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-background px-3">
      {synth ? <h1 className="truncate text-sm font-strong max-md:sr-only">自由主题合成器</h1> : (
        <>
          <IconBtn aria-label={panelOpen ? '收起四维面板' : '展开四维面板'} active={panelOpen} onClick={onTogglePanel}><PanelLeft className="size-4" /></IconBtn>
          <div className="flex min-w-0 items-center gap-1">
            <IconBtn aria-label="上一套预设（←）" title="上一套预设 ←" onClick={() => actions.stepPreset(-1)}><ChevronLeft className="size-4" /></IconBtn>
            <div className="min-w-0 px-1">
              <p className="max-w-80 truncate text-sm leading-tight font-strong max-xl:max-w-52" title={lookTitle(state.look)}>{lookTitle(state.look)}</p>
              <p className="truncate text-xs leading-tight text-muted-foreground">
                {custom ? '自定义组合' : catalog.presets.find(p => p.id === state.look.base)?.scenes.join('、')}
              </p>
            </div>
            <IconBtn aria-label="下一套预设（→）" title="下一套预设 →" onClick={() => actions.stepPreset(1)}><ChevronRight className="size-4" /></IconBtn>
          </div>
        </>
      )}

      <div className="ml-auto flex items-center gap-2">
        {state.view !== 'craft' && !synth && (
          <>
            <Segmented label="样板页" value={state.page} onChange={page => actions.patch({ page })}
              options={PAGES.map(p => ({ id: p, label: PAGE_LABEL[p], title: p === 'bento' ? '高级 Bento 展示台' : undefined }))} />
            <Segmented label="视口宽度（V）" value={state.vp} onChange={vp => actions.patch({ vp })}
              options={VIEWPORTS.map(v => ({ id: v, label: v, title: `${v}px 真实宽度` }))} />
          </>
        )}
        {!synth && (
          <>
            <Segmented label="深浅色（D）" value={themeValue}
              onChange={v => actions.patch(v === 'split' ? { split: true } : { split: false, mode: v })}
              options={[
                { id: 'light', label: <Sun className="size-4" />, title: '浅色' },
                { id: 'dark', label: <Moon className="size-4" />, title: '深色' },
                { id: 'split', label: <SquareSplitHorizontal className="size-4" />, title: '左浅右深分屏' }
              ]} />
            <span className="mx-1 h-6 w-px bg-border" />
          </>
        )}
        <nav aria-label="模式" className="flex items-center gap-0.5">
          <ModeBtn active={false} onClick={() => actions.patch({ view: 'browse' })} title="回到活体主页"><House className="size-4" /><span className="max-xl:sr-only">主页</span></ModeBtn>
          <ModeBtn active={state.view === 'samples'} onClick={() => actions.patch({ view: 'samples' })} title="多视口样板（真实 iframe 视口）"><Monitor className="size-4" /><span className="max-xl:sr-only">样板</span></ModeBtn>
          <ModeBtn active={state.view === 'compare'} onClick={() => state.view !== 'compare' && actions.toggleView('compare')} title="对比 C"><Columns2 className="size-4" /><span className="max-xl:sr-only">对比</span></ModeBtn>
          <ModeBtn active={state.view === 'blind'} onClick={() => state.view !== 'blind' && actions.toggleView('blind')} title="盲选 B"><Shuffle className="size-4" /><span className="max-xl:sr-only">盲选</span></ModeBtn>
          <ModeBtn active={state.view === 'craft'} onClick={() => state.view !== 'craft' && actions.toggleView('craft')} title="实验室 L · 100 术语交互"><FlaskConical className="size-4" /><span className="max-xl:sr-only">实验室</span></ModeBtn>
          <ModeBtn active={synth} onClick={() => actions.patch({ view: 'synthesizer' })} title="自由主题合成器"><Palette className="size-4" /><span className="max-xl:sr-only">自由合成</span></ModeBtn>
          <ModeBtn active={inspectorOpen} aria-haspopup="dialog" aria-expanded={inspectorOpen} onClick={() => setInspectorOpen(true)} title="实时令牌分析"><ScanSearch className="size-4" /><span className="max-xl:sr-only">令牌分析</span></ModeBtn>
          <ModeBtn active={state.view === 'export'} onClick={() => state.view !== 'export' && actions.toggleView('export')} title="导出 E"><FileDown className="size-4" /><span className="max-xl:sr-only">导出</span></ModeBtn>
        </nav>
      </div>
      {inspectorOpen ? (
        <TokenInspectorModal
          look={state.look}
          mode={state.mode}
          onClose={() => setInspectorOpen(false)}
          onSelectPreset={id => actions.selectPreset(id)}
        />
      ) : null}
    </header>
  )
}

export function PresetStrip({ state, actions }: { state: AppState; actions: Actions }) {
  const [scene, setScene] = useState<string>('all')
  const presets = catalog.presets.filter(p => scene === 'all' || sceneOf(p) === scene)
  return (
    <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border bg-background pr-3 pl-3">
      <label className="sr-only" htmlFor="scene">按场景筛选</label>
      <select id="scene" value={scene} onChange={e => setScene(e.target.value)}
        className="h-8 shrink-0 rounded-md border border-border bg-background px-2 text-sm">
        <option value="all">全部场景</option>
        {SCENE_GROUPS.map(g => <option key={g.id} value={g.id}>{g.label}</option>)}
      </select>
      <div className="shell-scroll flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-1">
        {presets.map(p => {
          const active = p.id === state.look.base
          const exact = active && !isCustom(state.look)
          return (
            <button key={p.id} type="button" onClick={() => actions.selectPreset(p.id)} aria-pressed={exact}
              title={`${p.id} ${p.name} · ${p.memoryPoint}`}
              className={cn('flex h-8 shrink-0 items-center gap-2 rounded-full border pr-3 pl-1.5 text-sm transition-colors',
                exact ? 'border-primary bg-primary text-primary-foreground' : active ? 'border-primary text-foreground' : 'border-border hover:bg-accent')}>
              <span data-surface={p.dims.surface} className="flex h-5 w-8 overflow-hidden rounded-sm ring-1 ring-foreground/15">
                <Triad palette={p.dims.palette} mode={p.defaultMode} className="h-full w-full rounded-none! ring-0!" />
              </span>
              <span className="font-strong">{p.id}</span>
              <span className={cn(exact ? 'text-primary-foreground/80' : 'text-muted-foreground')}>{p.name}</span>
            </button>
          )
        })}
      </div>
      <button type="button" onClick={actions.random} title="随机合法组合（R）"
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border px-2.5 text-sm hover:bg-accent">
        <Dices className="size-4" />随机合法组合 <Kbd>R</Kbd>
      </button>
    </div>
  )
}
