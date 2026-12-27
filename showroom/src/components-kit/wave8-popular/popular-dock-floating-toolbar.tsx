import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { BedSingle, DoorClosed, GripVertical, Hash, RotateCcw, TicketCheck, type LucideIcon } from 'lucide-react'
import './popular-dock-floating-toolbar.css'

export type Berth = { number: number; lower: boolean; quiet: boolean; free: boolean }
const TAKEN = [1, 2, 4, 5, 7, 8, 10, 11, 13, 14, 16, 18, 19, 20, 23]
/** 六间包厢，每间四铺：单数在下，双数在上；最靠车门的两间不算安静。 */
export const BERTHS: Berth[] = Array.from({ length: 24 }, (_, i) => {
  const room = Math.floor(i / 4)
  return { number: i + 1, lower: i % 2 === 0, quiet: room > 0 && room < 5, free: !TAKEN.includes(i + 1) }
})

export type FilterId = 'free' | 'lower' | 'quiet'
export type ToolId = FilterId | 'numbers' | 'reset'
export type Tool = { id: ToolId; label: string; keyName: string; Icon: LucideIcon }
export const TOOLS: Tool[] = [
  { id: 'free', label: '只看空铺', keyName: 'E', Icon: TicketCheck },
  { id: 'lower', label: '只看下铺', keyName: 'L', Icon: BedSingle },
  { id: 'quiet', label: '避开车门', keyName: 'Q', Icon: DoorClosed },
  { id: 'numbers', label: '显示编号', keyName: 'N', Icon: Hash },
  { id: 'reset', label: '全部复原', keyName: 'R', Icon: RotateCcw }
]
export const DOCK_KEY = 'D'

export const INITIAL: ToolId[] = ['numbers']
export const applyTool = (on: ToolId[], id: ToolId): ToolId[] =>
  id === 'reset' ? INITIAL : on.includes(id) ? on.filter(item => item !== id) : [...on, id]
export const matches = (berth: Berth, on: ToolId[]) => (['free', 'lower', 'quiet'] as const).every(id => !on.includes(id) || berth[id])

export function berthNote(on: ToolId[]) {
  if (!on.some(id => id !== 'numbers')) return `7 车共 ${BERTHS.length} 个铺位，空 ${BERTHS.filter(({ free }) => free).length} 个`
  const found = BERTHS.filter(berth => matches(berth, on))
  return found.length ? `符合 ${found.length} 个：${found.map(({ number }) => number).join('、')} 号` : '没有符合的铺位，去掉一个条件再看'
}

/** 指针越近图标越大，超出作用半径保持原样。 */
export const nearScale = (distance: number) => 1 + 0.14 * Math.max(0, 1 - Math.abs(distance) / 80)
export type Side = 'top' | 'bottom'
/** 松手时吸向更近的一边。 */
export const nearestSide = (center: number, height: number): Side => center < height / 2 ? 'top' : 'bottom'

export function roamTool(key: string, from: number, count: number) {
  if (key === 'ArrowRight') return (from + 1) % count
  if (key === 'ArrowLeft') return (from - 1 + count) % count
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return null
}

/** 车厢平面图：上面一条是过道，下面六间包厢；短的一格是上铺，长的一格是下铺。 */
export function CarriagePlan({ on }: { on: ToolId[] }) {
  return (
    <svg aria-hidden viewBox="0 0 408 150" className="block w-full">
      <rect x="2" y="2" width="404" height="146" rx="12" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d="M12 34H396" stroke="currentColor" strokeDasharray="2 6" />
      {BERTHS.map(berth => {
        const { number, lower, free } = berth
        const room = Math.floor((number - 1) / 4)
        const x = 12 + room * 65 + ((number - 1) % 4 < 2 ? 3 : 33)
        const y = lower ? 92 : 50
        const height = lower ? 48 : 38
        return (
          <g key={number} className="pft-berth" opacity={matches(berth, on) ? 1 : 0.15}>
            <rect x={x} y={y} width="26" height={height} rx="4" strokeWidth="1.5" className={free ? 'fill-primary stroke-primary' : 'fill-muted stroke-muted-foreground'} />
            {on.includes('numbers') && <text x={x + 13} y={y + height / 2} textAnchor="middle" dominantBaseline="central" fontSize="12" className={`font-numeric ${free ? 'fill-primary-foreground' : 'fill-foreground'}`}>{number}</text>}
          </g>
        )
      })}
      {Array.from({ length: 5 }, (_, i) => <path key={i} d={`M${12 + (i + 1) * 65 - 1.5} 44V148`} stroke="currentColor" strokeWidth="1.5" />)}
    </svg>
  )
}

export function FloatingToolbar({ side, on, onSide, onTool }: { side: Side; on: ToolId[]; onSide: (side: Side) => void; onTool: (id: ToolId) => void }) {
  const dock = useRef<HTMLDivElement>(null)
  const drag = useRef<{ from: number; moved: boolean } | null>(null)
  const slideFrom = useRef<number | null>(null)
  const [drops, setDrops] = useState(0)
  const [current, setCurrent] = useState(1)
  const [hint, setHint] = useState<number | null>(null)
  const other: Side = side === 'top' ? 'bottom' : 'top'
  const slots = [{ id: 'dock', label: other === 'top' ? '停到上边' : '停到下边', keyName: DOCK_KEY, Icon: GripVertical }, ...TOOLS]
  const buttons = () => [...dock.current!.querySelectorAll<HTMLButtonElement>('.pft-tool')]

  // 换边或松手后，从眼前的位置滑到新的停靠位；键盘换边也走这里
  const seat = useRef<number | null>(null)
  useLayoutEffect(() => {
    const node = dock.current!
    const from = slideFrom.current ?? seat.current
    slideFrom.current = null
    seat.current = node.offsetTop
    if (from === null || from === node.offsetTop || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const run = node.animate([{ transform: `translateY(${from - node.offsetTop}px)` }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)' })
    return () => run.cancel()
  }, [side, drops])

  function magnify(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    for (const button of buttons()) {
      const { left, width } = button.getBoundingClientRect()
      ;(button.firstElementChild as HTMLElement).style.scale = nearScale(event.clientX - left - width / 2).toFixed(3)
    }
  }
  function settle() {
    for (const button of buttons()) (button.firstElementChild as HTMLElement).style.removeProperty('scale')
    setHint(null)
  }
  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'Escape' && hint !== null) {
      event.stopPropagation()
      return setHint(null)
    }
    const target = roamTool(event.key, current, slots.length)
    if (target === null) return
    event.preventDefault()
    buttons()[target].focus()
  }

  // 拖动把手：跟着指针上下走，松手吸向更近的一边
  function grab(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { from: event.clientY, moved: false }
  }
  function pull(event: PointerEvent) {
    if (!drag.current || event.buttons === 0) return
    const distance = event.clientY - drag.current.from
    if (Math.abs(distance) > 5) drag.current.moved = true
    if (drag.current.moved) dock.current!.style.transform = `translateY(${distance.toFixed(0)}px)`
  }
  function drop(event: PointerEvent) {
    if (!drag.current?.moved) return
    const node = dock.current!
    const top = node.offsetTop + event.clientY - drag.current.from
    node.style.removeProperty('transform')
    slideFrom.current = top
    onSide(nearestSide(top + node.offsetHeight / 2, node.parentElement!.offsetHeight))
    setDrops(drops + 1)
  }
  function cancel() {
    drag.current = null
    dock.current!.style.removeProperty('transform')
  }
  function press(id: string) {
    // 拖动结束时浏览器仍会补发一次点击，不能再换边
    const dragged = drag.current?.moved
    drag.current = null
    if (dragged) return
    if (id === 'dock') onSide(other)
    else onTool(id as ToolId)
  }

  return (
    <div
      ref={dock}
      role="toolbar"
      aria-label="铺位图工具"
      data-side={side}
      onKeyDown={onKeyDown}
      onPointerMove={magnify}
      onPointerLeave={settle}
      onBlur={() => setHint(null)}
      className="pft-dock flex gap-2 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg"
    >
      {slots.map(({ id, label, keyName, Icon }, i) => {
        const isDock = id === 'dock'
        const pressed = on.includes(id as ToolId)
        return (
          <button
            key={id}
            type="button"
            aria-label={label}
            aria-keyshortcuts={keyName}
            aria-pressed={isDock || id === 'reset' ? undefined : pressed}
            tabIndex={i === current ? 0 : -1}
            onFocus={event => { setCurrent(i); if (event.target.matches(':focus-visible')) setHint(i) }}
            onPointerEnter={event => { if (event.pointerType === 'mouse') setHint(i) }}
            onClick={() => press(id)}
            {...(isDock ? { onPointerDown: grab, onPointerMove: pull, onPointerUp: drop, onPointerCancel: cancel } : {})}
            className={`pft-tool relative grid min-h-touch place-items-center rounded-lg outline-none ${isDock ? 'pft-grip w-8 cursor-grab' : 'w-touch cursor-pointer'}`}
          >
            <span className={`pft-tile grid place-items-center rounded-lg ${isDock ? 'h-touch w-8' : 'size-touch'} ${pressed ? 'bg-primary text-primary-foreground' : 'bg-popover text-popover-foreground'}`}><Icon aria-hidden className="size-5" /></span>
            {hint === i && (
              <span aria-hidden className="pft-hint flex items-center gap-2 rounded-md bg-foreground px-3 py-1 text-sm text-background">{label}<kbd className="rounded-sm border border-current px-1 font-mono text-xs">{keyName}</kbd></span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export function PopularDockFloatingToolbarDemo({ initialSide = 'bottom', initialOn = INITIAL }: { initialSide?: Side; initialOn?: ToolId[] }) {
  const [side, setSide] = useState(initialSide)
  const [on, setOn] = useState(initialOn)

  /** 单键快捷键只在焦点位于本组件内时生效，不会抢走页面其他地方的输入。 */
  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return
    const key = event.key.toUpperCase()
    if (key === DOCK_KEY) return setSide(side === 'top' ? 'bottom' : 'top')
    const tool = TOOLS.find(({ keyName }) => keyName === key)
    if (tool) setOn(applyTool(on, tool.id))
  }

  return (
    <section aria-label="7 车铺位图" onKeyDown={onKeyDown} className="grid grid-cols-1 gap-3 text-foreground">
      <div className="pft-stage rounded-lg border border-border bg-card px-4 text-card-foreground">
        <CarriagePlan on={on} />
        <FloatingToolbar side={side} on={on} onSide={setSide} onTool={id => setOn(applyTool(on, id))} />
      </div>
      <p role="status" className="text-sm">{berthNote(on)}</p>
    </section>
  )
}
