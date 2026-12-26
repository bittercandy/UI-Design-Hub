import { useEffect, useRef, type CSSProperties } from 'react'
import { AXES, AXIS_CN, AXIS_LABEL, catalog, type Axis, type Dims, type Mode } from '../lib/catalog'
import { swatch } from '../lib/contrast'
import { kit } from '../lib/exporters'
import { optionBlock, ruleText } from '../lib/rules'
import { cn } from '../lib/cn'
import { Kbd } from './controls'

/** 色板三联色块：底色 / 主色 / 品牌色（真实取值） */
export function Triad({ palette, mode, className }: { palette: string; mode: Mode; className?: string }) {
  return (
    <span aria-hidden className={cn('inline-flex overflow-hidden rounded-sm ring-1 ring-foreground/12', className)}>
      {['--background', '--primary', '--brand'].map(k => (
        <span key={k} className="h-full flex-1" style={{ background: swatch(palette, mode, k) }} />
      ))}
    </span>
  )
}

const surfaceVar = (id: string, key: string) => kit.sets.surface[id]?.vars[key] ?? ''

/** 材质小样：真实圆角/描边/阴影 */
export function SurfaceTile({ id }: { id: string }) {
  const style: CSSProperties = {
    borderRadius: surfaceVar(id, '--radius'),
    borderWidth: surfaceVar(id, '--surface-border-width'),
    borderStyle: 'solid',
    borderColor: id === 'brutal' ? 'var(--foreground)' : id === 'glass' ? 'color-mix(in oklch, var(--foreground) 22%, transparent)' : 'var(--border)',
    boxShadow: id === 'brutal' ? '2px 2px 0 0 var(--foreground)' : surfaceVar(id, '--surface-shadow-sm'),
    backgroundImage: surfaceVar(id, '--surface-texture'),
    backgroundColor: id === 'inset' ? 'var(--surface-sunken)' : id === 'glass' ? 'color-mix(in oklch, var(--card) 60%, transparent)' : 'var(--card)'
  }
  return <span aria-hidden className="block h-5 w-7" style={style} />
}

const DENSITY_GAP: Record<string, number> = { compact: 2, comfortable: 3, spacious: 4 }
function DensityTile({ id }: { id: string }) {
  return (
    <span aria-hidden className="flex h-5 w-7 flex-col justify-center" style={{ gap: DENSITY_GAP[id] }}>
      {[0, 1, 2].map(i => <span key={i} className="block h-0.5 rounded-full bg-foreground/55" style={{ width: `${100 - i * 18}%` }} />)}
    </span>
  )
}

function TypoTile({ id }: { id: string }) {
  const v = kit.sets.typography[id]?.vars ?? {}
  return (
    <span aria-hidden className="text-base leading-none" style={{ fontFamily: v['--typo-heading'], fontWeight: Number(v['--typo-weight-heading']) || 600 }}>
      永Ag
    </span>
  )
}

/** 只在当前旋钮组内查找，换肤后直接跟随最新选项，不触发点击。 */
export function focusKnobShortcut(event: KeyboardEvent, root: HTMLElement | null) {
  if (!root || event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return
  if (!/^[1-4]$/.test(event.key)) return
  const target = event.target as HTMLElement | null
  if (target?.isContentEditable || target?.closest?.('input, textarea, select, [contenteditable="true"]')) return
  const modal = target?.closest?.('[aria-modal="true"]')
  if (modal && !modal.contains(root)) return

  const button = root.querySelector<HTMLButtonElement>(`button[aria-keyshortcuts="${event.key}"]`)
  if (!button || button.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) === false) return
  button.focus()
  if (button === root.ownerDocument.activeElement) event.preventDefault()
}

export function Knobs({ dims, modes, onChange, preview, compact, onPreview }: {
  dims: Dims; modes: Mode[]; onChange: (axis: Axis, id: string) => void; preview: Mode; compact?: boolean
  /** 悬停预览（活体主页）：指针进入可选项时回调 id，离开时回调 null */
  onPreview?: (axis: Axis, id: string | null) => void
}) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => focusKnobShortcut(event, root.current)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div ref={root} className="flex flex-col gap-5">
      {AXES.map((axis, index) => (
        <fieldset key={axis} className="min-w-0">
          <legend className="mb-2 flex w-full items-baseline gap-2 text-sm">
            <span className="font-strong">{AXIS_LABEL[axis]}</span>
            <Kbd>{index + 1}</Kbd>
            <span className="text-muted-foreground">{AXIS_CN[axis]} · {catalog.dimensions[axis].find(o => o.id === dims[axis])?.name}</span>
          </legend>
          <div className={cn(compact ? 'shell-scroll -mx-4 flex gap-2 overflow-x-auto px-4 pb-1' :
            axis === 'palette' ? 'grid grid-cols-2 gap-1.5' : axis === 'density' ? 'grid grid-cols-3 gap-1.5' : 'grid grid-cols-2 gap-1.5')}>
            {catalog.dimensions[axis].map(o => {
              const selected = dims[axis] === o.id
              const block = selected ? undefined : optionBlock(dims, axis, o.id, modes)
              const tip = block ? `不可选 · ${ruleText(block.rule)}${modes.length > 1 ? `（${block.mode === 'light' ? '浅色' : '深色'}下）` : ''}` : `${o.name}：${o.description}`
              return (
                <button key={o.id} type="button" aria-pressed={selected} aria-disabled={!!block || undefined} title={block ? undefined : tip}
                  aria-keyshortcuts={selected ? String(index + 1) : undefined}
                  onClick={() => { if (!block) onChange(axis, o.id) }}
                  onPointerEnter={onPreview && (e => { if (e.pointerType === 'mouse' && !block && !selected) onPreview(axis, o.id) })}
                  onPointerLeave={onPreview && (e => { if (e.pointerType === 'mouse') onPreview(axis, null) })}
                  className={cn('shell-chip group relative flex min-w-0 items-center gap-2 rounded-md border px-2 text-left text-sm transition-colors',
                    compact ? 'h-11 shrink-0' : 'h-10',
                    selected ? 'border-primary bg-primary/6 text-foreground ring-1 ring-primary' : 'border-border hover:border-foreground/30 hover:bg-accent/60')}>
                  {axis === 'palette' && <Triad palette={o.id} mode={preview} className="h-5 w-8 shrink-0" />}
                  {axis === 'surface' && <SurfaceTile id={o.id} />}
                  {axis === 'density' && <DensityTile id={o.id} />}
                  {axis === 'typography' && <TypoTile id={o.id} />}
                  <span className="truncate">{o.name}</span>
                  {block && <span className="sr-only">（{ruleText(block.rule)}）</span>}
                  {block && (
                    <span role="tooltip" className="pointer-events-none absolute bottom-full left-0 z-30 mb-1.5 hidden w-56 rounded-md bg-foreground px-2.5 py-1.5 text-xs leading-snug text-background group-hover:block">
                      {tip}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </fieldset>
      ))}
    </div>
  )
}
