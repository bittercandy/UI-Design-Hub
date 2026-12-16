import { Suspense, useCallback, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, FileDown, House, Maximize2, Minimize2, Moon, PanelLeft, PanelRight, Sun, X } from 'lucide-react'
import { AXES, catalog, findPreset } from '../lib/catalog'
import { encodeState, VIEWPORTS, type AppState, type Viewport } from '../lib/url'
import { signatures } from '../signatures'
import { ExportDrawer } from './ExportDrawer'
import type { Actions } from './state'

// 保持引用稳定，避免抽屉渲染时重复生成导出文件。
const emptyRecipe: readonly string[] = []

export function showcaseTheme(state: AppState) {
  const { palette, surface, density, typography } = state.look.dims
  return {
    'data-palette': palette, 'data-surface': surface, 'data-density': density, 'data-typo': typography,
    style: {
      colorScheme: state.mode, fontFamily: 'var(--typo-body)',
      fontSize: 'var(--density-text-base)', lineHeight: 'var(--density-leading)'
    },
    className: (state.mode === 'dark' ? 'dark ' : '') + 'h-full w-full bg-background text-foreground'
  }
}

export function SignaturePage({ state, floatingNav = false }: { state: AppState; floatingNav?: boolean }) {
  const preset = findPreset(state.look.base)!
  const Page = signatures.get(preset.id)
  return (
    <div {...showcaseTheme(state)}>
      <div className={floatingNav ? 'h-full overflow-auto pt-19 max-md:pt-30' : 'h-full overflow-auto'} key={preset.id}>
        {Page ? (
          <Suspense fallback={<p role="status" className="p-8">正在加载 {preset.name}…</p>}>
            <Page />
          </Suspense>
        ) : (
          <main className="grid min-h-full place-content-center gap-4 px-6 text-center">
            <p className="font-mono text-sm tracking-widest text-primary">{preset.id}</p>
            <h1 className="text-3xl font-strong">{preset.name}</h1>
            <p className="max-w-md">{preset.memoryPoint}</p>
            <p className="text-sm text-muted-foreground">专属样板尚未上线，当前主题可预览和导出。</p>
          </main>
        )}
      </div>
    </div>
  )
}

/**
 * 嵌入模式（TASK-014）：由主页双栏壳层承接，左侧目录常驻，本壳层铺满右侧主画布。
 * 悬浮胶囊条与检查器改为相对画布 absolute 定位，不遮挡左侧 240px 目录。
 */
export interface EmbedProps {
  embedded?: boolean
  /** 画布全屏（隐藏左侧目录） */
  fullscreen?: boolean
  onToggleFullscreen?: () => void
  /** 窄屏（<1280px）打开目录抽屉 */
  onOpenMenu?: () => void
}

interface ShellProps extends EmbedProps {
  state: AppState
  actions: Actions
  label: string
  picker: ReactNode
  step: (delta: number) => void
  tools: ReactNode
  inspectorTitle: string
  inspector: ReactNode
  frame: 'termFrame' | 'signatureFrame'
  frameTitle: string
  children: ReactNode
}

const button = 'inline-flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-accent focus-visible:ring-2 focus-visible:ring-primary'

// 此模块随 App 加载，术语页可复用壳层，反向无需引入 Craft Lab。
export function ShowcaseShell({ state, actions, label, picker, step, tools, inspectorTitle, inspector, frame, frameTitle, children, embedded = false, fullscreen = false, onToggleFullscreen, onOpenMenu }: ShellProps) {
  const [width, setWidth] = useState<Viewport | 'fluid'>('fluid')
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const close = () => {
    setOpen(false)
    toggle.current?.focus()
  }
  const theme = showcaseTheme(state)
  const pin = embedded ? 'absolute' : 'fixed'
  return (
    <div {...theme} className={theme.className + (embedded ? ' relative' : '')} data-embedded={embedded || undefined}>
      <nav aria-label={label} className={pin + " top-3 left-1/2 z-30 -translate-x-1/2 flex w-max max-w-11/12 items-center gap-1 rounded-full border border-border/70 bg-card/85 backdrop-blur-md shadow-lg p-1 text-sm max-md:w-11/12 max-md:flex-wrap max-md:justify-center max-md:px-4"}>
        <div className="flex min-w-0 items-center max-md:w-full">
          {embedded && onOpenMenu && (
            <button type="button" className={button + ' xl:hidden'} aria-label="打开目录" onClick={onOpenMenu}><PanelLeft size={17} /></button>
          )}
          <button type="button" className={button} aria-label="返回主页" onClick={() => actions.patch({ view: 'browse' })}><House size={17} /></button>
          <button type="button" className={button} aria-label="上一项" onClick={() => step(-1)}><ArrowLeft size={17} /></button>
          {picker}
          <button type="button" className={button} aria-label="下一项" onClick={() => step(1)}><ArrowRight size={17} /></button>
          <button type="button" className={button} aria-label={state.mode === 'dark' ? '切换到浅色' : '切换到深色'} onClick={actions.toggleMode}>
            {state.mode === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </div>
        <div className="flex min-w-0 shrink-0 items-center gap-1">
          <select aria-label="预览视口" className="h-10 rounded-full bg-muted px-2 max-sm:w-20"
            value={width} onChange={e => setWidth(VIEWPORTS.find(v => String(v) === e.target.value) ?? 'fluid')}>
            <option value="fluid">流式全宽</option>
            {VIEWPORTS.map(v => <option key={v} value={v}>{v}</option>)}
          </select>
          {tools}
          <button type="button" ref={toggle} aria-label="检查器" title={inspectorTitle} aria-expanded={open}
            aria-controls={open ? 'showcase-inspector' : undefined}
            className={button + ' aria-expanded:bg-accent aria-expanded:text-accent-foreground'} onClick={() => setOpen(value => !value)}>
            <PanelRight size={17} />
          </button>
          {embedded && onToggleFullscreen && (
            <button type="button" className={button + ' max-xl:hidden'} aria-label={fullscreen ? '退出全屏' : '全屏'}
              title={fullscreen ? '退出全屏，恢复左侧目录' : '全屏：隐藏左侧目录'} aria-pressed={fullscreen} onClick={onToggleFullscreen}>
              {fullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </button>
          )}
        </div>
      </nav>
      {open && (
        <aside id="showcase-inspector" aria-label={inspectorTitle}
          onKeyDown={event => { if (event.key === 'Escape') close() }}
          className={pin + " right-3 top-19 bottom-3 z-30 flex w-80 flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-lg max-md:inset-x-3 max-md:top-30 max-md:bottom-3 max-md:w-auto"}>
          <header className="flex items-center justify-between border-b border-border py-1 pl-5 pr-2">
            <h2 className="text-sm font-strong">{inspectorTitle}</h2>
            <button type="button" className={button} aria-label="关闭检查器" onClick={close}><X size={17} /></button>
          </header>
          <div key={frameTitle} className="space-y-5 overflow-auto overscroll-contain p-5 text-sm leading-relaxed">
            {inspector}
          </div>
        </aside>
      )}
      <div className={width === 'fluid' ? 'isolate h-full w-full' : 'isolate h-full w-full overflow-auto bg-muted pt-19 max-md:pt-30'}>
        {width === 'fluid' ? children : (
          <iframe title={frameTitle} className="mx-auto block h-full max-w-none border-0" width={width}
            src={'?' + encodeState(state) + '&' + frame + '=1'} />
        )}
      </div>
    </div>
  )
}

export function SignatureView({ state, actions, ...embed }: { state: AppState; actions: Actions } & EmbedProps) {
  const [exporting, setExporting] = useState(false)
  const close = useCallback(() => setExporting(false), [])
  const preset = findPreset(state.look.base)!
  const exportButton = (
    <button type="button" aria-label="导出" className="inline-flex h-10 items-center justify-center gap-1 rounded-full bg-primary px-3 text-primary-foreground" onClick={() => setExporting(true)}>
      <FileDown size={17} />导出
    </button>
  )
  return (
    <div {...showcaseTheme(state)}>
      <ShowcaseShell {...embed} state={state} actions={actions} label="专属风格页" step={actions.stepPreset}
        frame="signatureFrame" frameTitle="专属样板预览" tools={exportButton}
        picker={
          <select aria-label="选择预设" className="h-10 min-w-0 flex-1 rounded-full bg-card px-1 md:max-w-56" value={preset.id} onChange={e => actions.selectPreset(e.target.value)}>
            {catalog.presets.map(p => <option key={p.id} value={p.id}>{p.id} · {p.name}</option>)}
          </select>
        }
        inspectorTitle="预设速览" inspector={
          <>
            <div>
              <p className="font-mono text-xs text-primary">{preset.id}</p>
              <h3 className="mt-1 text-xl font-strong">{preset.name}</h3>
            </div>
            <section>
              <h3 className="mb-2 font-strong">四维 Token 组合</h3>
              <dl className="space-y-2 rounded-xl bg-muted p-3 font-mono text-xs">
                {AXES.map(axis => (
                  <div key={axis} className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">{axis}</dt>
                    <dd>{state.look.dims[axis]}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <section><h3 className="mb-1 font-strong">记忆点</h3><p>{preset.memoryPoint}</p></section>
            <section>
              <h3 className="mb-2 font-strong">适用场景</h3>
              <div className="flex flex-wrap gap-2">
                {preset.scenes.map(scene => <span key={scene} className="rounded-full bg-muted px-3 py-1 text-xs">{scene}</span>)}
              </div>
            </section>
            {exportButton}
          </>
        }>
        <SignaturePage state={state} floatingNav />
      </ShowcaseShell>
      {exporting && <ExportDrawer look={state.look} mode={state.mode} recipe={emptyRecipe} onClose={close} />}
    </div>
  )
}
