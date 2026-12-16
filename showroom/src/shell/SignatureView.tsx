import { Suspense, useCallback, useState } from 'react'
import { FileDown, House, Moon, Sun } from 'lucide-react'
import { catalog, findPreset } from '../lib/catalog'
import { encodeState, VIEWPORTS, type AppState, type Viewport } from '../lib/url'
import { signatures } from '../signatures'
import { ExportDrawer } from './ExportDrawer'
import type { Actions } from './state'

// 保持引用稳定，避免抽屉渲染时重复生成导出文件。
const emptyRecipe: readonly string[] = []

function theme(state: AppState) {
  const { palette, surface, density, typography } = state.look.dims
  return {
    'data-palette': palette, 'data-surface': surface, 'data-density': density, 'data-typo': typography,
    style: { colorScheme: state.mode },
    className: (state.mode === 'dark' ? 'dark ' : '') + 'h-full bg-background text-foreground font-[family-name:var(--typo-body)] text-[length:var(--density-text-base)] leading-[var(--density-leading)]'
  }
}

export function SignaturePage({ state }: { state: AppState }) {
  const preset = findPreset(state.look.base)!
  const Page = signatures.get(preset.id)
  return (
    <div {...theme(state)}>
      <div className="h-full overflow-auto" key={preset.id}>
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

export function SignatureView({ state, actions }: { state: AppState; actions: Actions }) {
  const [width, setWidth] = useState<Viewport | 'fluid'>('fluid')
  const [exporting, setExporting] = useState(false)
  const close = useCallback(() => setExporting(false), [])
  const button = 'inline-flex size-10 shrink-0 items-center justify-center rounded-md hover:bg-accent'
  return (
    <div {...theme(state)}>
      <div className="flex h-full flex-col">
        <nav aria-label="专属风格页" className="relative z-20 mx-auto my-2 flex max-w-[calc(100%-1rem)] items-center gap-1 rounded-xl border border-border bg-card p-1 text-sm shadow-md">
          <button type="button" className={button} aria-label="返回主页" title="返回主页" onClick={() => actions.patch({ view: 'browse' })}><House size={17} /></button>
          <select aria-label="选择预设" className="h-10 min-w-0 max-w-56 bg-card px-1" value={state.look.base} onChange={e => actions.selectPreset(e.target.value)}>
            {catalog.presets.map(p => <option key={p.id} value={p.id}>{p.id} · {p.name}</option>)}
          </select>
          <button type="button" className={button} aria-label={state.mode === 'dark' ? '切换到浅色' : '切换到深色'} onClick={actions.toggleMode}>
            {state.mode === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <select aria-label="预览视口" className="h-10 shrink-0 bg-card px-1" value={width}
            onChange={e => setWidth(VIEWPORTS.find(v => String(v) === e.target.value) ?? 'fluid')}>
            <option value="fluid">流式全宽</option>
            {VIEWPORTS.map(v => <option key={v} value={v}>{v}</option>)}
          </select>
          <button type="button" aria-label="导出" className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg bg-primary px-3 text-primary-foreground" onClick={() => setExporting(true)}>
            <FileDown size={17} /><span className="max-sm:sr-only">导出</span>
          </button>
        </nav>
        <div className="min-h-0 flex-1 overflow-auto bg-muted">
          {width === 'fluid' ? <SignaturePage state={state} /> : (
            <iframe title="专属样板预览" className="mx-auto block h-full max-w-none border-0" width={width}
              src={'?' + encodeState(state) + '&signatureFrame=1'} />
          )}
        </div>
      </div>
      {exporting && <ExportDrawer look={state.look} mode={state.mode} recipe={emptyRecipe} onClose={close} />}
    </div>
  )
}
