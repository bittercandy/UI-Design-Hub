import { useEffect, useReducer, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { MessageSquarePlus, MousePointer2, Sparkles, ZoomIn, type LucideIcon } from 'lucide-react'
import './popular-ai-canvas-toolbar.css'

/** 与样式中生成扫光的时长一致。 */
export const GENERATE_MS = 1400

export type ToolId = 'select' | 'note' | 'generate' | 'zoom'
export type PartId = 'title' | 'image' | 'caption'
export const TOOLS: { id: ToolId; label: string; key: string; Icon: LucideIcon; hint: string }[] = [
  { id: 'select', label: '选择', key: 'V', Icon: MousePointer2, hint: '点画布上的内容，选中它' },
  { id: 'note', label: '批注', key: 'C', Icon: MessageSquarePlus, hint: '点一处内容，加上或去掉批注' },
  { id: 'generate', label: '生成', key: 'G', Icon: Sparkles, hint: '点一处内容，让 AI 换一版' },
  { id: 'zoom', label: '缩放', key: 'Z', Icon: ZoomIn, hint: '点一处内容放大，第三次回到原大' }
]
/** center 是内容中心在画布上的高度百分比，放大时以它为定点。 */
export const PARTS: Record<PartId, { name: string; center: number; note: string; versions: string[] }> = {
  title: { name: '标题', center: 14, note: '字再大一号', versions: ['退潮之后', '海退了三公里'] },
  image: { name: '主图', center: 52, note: '地平线往下放一点', versions: ['落日与沙纹', '夜里的灯塔'] },
  caption: { name: '说明', center: 91, note: '日期核对过了吗', versions: ['11 月 8 日，北礁', '低潮 05:40，北礁南侧'] }
}
const PART_IDS = Object.keys(PARTS) as PartId[]
export const ZOOMS = [1, 1.5, 2]

export type CanvasState = { tool: ToolId; selected: PartId | null; notes: PartId[]; versions: Record<PartId, number>; generating: PartId | null; zoom: number; aim: PartId }
export type CanvasAction = { type: 'tool'; tool: ToolId } | { type: 'use'; part: PartId } | { type: 'finish' }

export const START: CanvasState = { tool: 'select', selected: null, notes: [], versions: { title: 0, image: 0, caption: 0 }, generating: null, zoom: 0, aim: 'image' }

/** 同一次点击的含义由当前工具决定；生成未完成时不接受新的生成。 */
export function canvasReducer(state: CanvasState, action: CanvasAction): CanvasState {
  if (action.type === 'tool') return { ...state, tool: action.tool }
  if (action.type === 'finish') {
    const part = state.generating
    if (!part) return state
    return { ...state, generating: null, versions: { ...state.versions, [part]: (state.versions[part] + 1) % PARTS[part].versions.length } }
  }
  const { part } = action
  const next = { ...state, selected: part }
  if (state.tool === 'note') return { ...next, notes: state.notes.includes(part) ? state.notes.filter(id => id !== part) : [...state.notes, part] }
  if (state.tool === 'generate') return state.generating ? state : { ...next, generating: part }
  if (state.tool === 'zoom') return { ...next, aim: part, zoom: (state.zoom + 1) % ZOOMS.length }
  return next
}

/** 以 center 处为定点放大所需的变形；原大时位移为 0。 */
export const zoomTransform = (zoom: number, center: number) => `translateY(${(50 - center) * (zoom - 1)}%) scale(${zoom})`

/** 单键快捷键：不与组合键冲突，大小写均可。 */
export const toolForKey = (key: string) => TOOLS.find(tool => tool.key === key.toUpperCase())?.id ?? null

export function CanvasToolbar({ tool, onPick }: { tool: ToolId; onPick: (tool: ToolId) => void }) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const [tabStop, setTabStop] = useState(TOOLS.findIndex(({ id }) => id === tool))

  function onKeyDown(event: KeyboardEvent) {
    const last = TOOLS.length - 1
    const target = { ArrowRight: tabStop === last ? 0 : tabStop + 1, ArrowLeft: tabStop === 0 ? last : tabStop - 1, Home: 0, End: last }[event.key]
    if (target === undefined || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    buttons.current[target]!.focus()
  }

  return (
    <div role="toolbar" aria-label="画布工具" onKeyDown={onKeyDown} className="grid grid-cols-4 gap-1 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg">
      {TOOLS.map(({ id, label, key, Icon }, i) => (
        <button
          key={id}
          ref={node => { buttons.current[i] = node }}
          type="button"
          aria-pressed={id === tool}
          aria-keyshortcuts={key}
          tabIndex={i === tabStop ? 0 : -1}
          onFocus={() => setTabStop(i)}
          onClick={() => onPick(id)}
          className={`grid min-h-touch cursor-pointer justify-items-center gap-1 rounded-lg px-1 py-2 text-xs outline-offset-2 outline-ring focus-visible:outline-2 ${id === tool ? 'bg-primary text-primary-foreground' : 'hover:bg-accent hover:text-accent-foreground'}`}
        >
          <Icon key={`${id === tool}`} aria-hidden data-active={id === tool} className="pct-icon size-5" />
          <span className="flex items-center gap-1">{label}<kbd aria-hidden className="rounded-sm border border-current px-1 font-sans">{key}</kbd></span>
        </button>
      ))}
    </div>
  )
}

const ART: ReactNode[] = [
  <g key="ebb"><circle cx="146" cy="40" r="20" opacity="0.7" className="text-chart-2" /><path opacity="0.4" d="M0 52H200V100H0Z" /><path d="M0 78Q50 60 100 76T200 72V100H0Z" /></g>,
  <g key="lamp"><path opacity="0.3" d="M66 34 200 8V62Z" /><path opacity="0.8" d="M52 32 60 24l8 8v8h-2l4 46H50l4-46h-2Z" /><path d="M0 84Q50 70 100 82T200 80V100H0Z" /></g>
]

export function PopularAiCanvasToolbarDemo({ initialState = START }: { initialState?: CanvasState }) {
  const [state, dispatch] = useReducer(canvasReducer, initialState)
  const { tool, selected, notes, versions, generating, zoom, aim } = state

  useEffect(() => {
    if (!generating) return
    const timer = setTimeout(() => dispatch({ type: 'finish' }), GENERATE_MS)
    return () => clearTimeout(timer)
  }, [generating])

  // 只在焦点位于本组件内时响应，不占用页面其他位置的单键快捷键
  function onShortcut(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return
    const picked = toolForKey(event.key)
    if (!picked) return
    event.preventDefault()
    dispatch({ type: 'tool', tool: picked })
  }

  const content = (part: PartId) => {
    const text = PARTS[part].versions[versions[part]]
    if (part === 'title') return <span className="block font-heading text-2xl">{text}</span>
    if (part === 'caption') return <span className="block text-sm">{text}</span>
    return (
      <>
        <span className="sr-only">{text}</span>
        <svg aria-hidden viewBox="0 0 200 100" fill="currentColor" className="block w-full rounded-sm bg-secondary text-primary">{ART[versions.image]}</svg>
      </>
    )
  }

  const status = generating ? `正在给${PARTS[generating].name}换一版…` : TOOLS.find(({ id }) => id === tool)!.hint
  return (
    <section aria-label="海报画布" onKeyDown={onShortcut} className="grid grid-cols-1 gap-3 text-foreground">
      <div className="overflow-clip rounded-lg border border-border bg-muted p-4">
        <div className="pct-sheet mx-auto grid max-w-xs gap-2 rounded-md border border-border bg-card p-3 text-card-foreground" style={{ transform: zoomTransform(ZOOMS[zoom], PARTS[aim].center) }}>
          {PART_IDS.map(part => (
            <button
              key={part}
              type="button"
              aria-pressed={selected === part}
              onClick={() => dispatch({ type: 'use', part })}
              className={`relative block w-full cursor-pointer rounded-md border-2 p-1 text-start outline-offset-2 outline-ring focus-visible:outline-2 ${selected === part ? 'border-primary' : 'border-transparent hover:border-input'}`}
            >
              <span className="sr-only">{PARTS[part].name}：</span>
              <span key={versions[part]} className={`block ${versions[part] !== initialState.versions[part] ? 'pct-fresh' : ''}`}>{content(part)}</span>
              {generating === part && <span aria-hidden className="absolute inset-0 overflow-hidden rounded-sm"><span className="pct-scan" /></span>}
              {notes.includes(part) && (
                <span className="pct-pin absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-info font-numeric text-xs text-info-foreground"><span className="sr-only">批注 </span>{notes.indexOf(part) + 1}</span>
              )}
            </button>
          ))}
        </div>
      </div>
      <CanvasToolbar tool={tool} onPick={picked => dispatch({ type: 'tool', tool: picked })} />
      <div className="flex justify-between gap-3 text-sm text-muted-foreground">
        <p role="status">{status}</p>
        <p className="shrink-0 font-numeric tabular-nums"><span className="sr-only">画布缩放 </span>{ZOOMS[zoom] * 100}%</p>
      </div>
      {notes.length > 0 && (
        <ol aria-label="批注" className="grid gap-1 border-t border-border pt-3 text-sm">
          {notes.map((part, i) => <li key={part}><span className="font-numeric tabular-nums">{i + 1}. </span>{PARTS[part].name}：{PARTS[part].note}</li>)}
        </ol>
      )}
    </section>
  )
}
