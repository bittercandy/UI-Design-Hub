import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { CalendarDays, FilePenLine, Inbox, Stamp, type LucideIcon } from 'lucide-react'
import './popular-magnetic-dock-tabs.css'

export type DeskTab = { id: string; label: string; Icon: LucideIcon; count: number; entries: { title: string; note: string }[] }

export const TABS: DeskTab[] = [
  { id: 'inbox', label: '待审', Icon: Inbox, count: 3, entries: [
    { title: '老盐场的最后一季', note: '周屿，4,200 字' },
    { title: '给海鸟装上编号', note: '林见，2,800 字' },
    { title: '台风天的广播站', note: '许砚，3,500 字' }
  ] },
  { id: 'editing', label: '在改', Icon: FilePenLine, count: 2, entries: [
    { title: '最后一班岗', note: '第三稿，等作者核对年份' },
    { title: '退潮以后', note: '第二稿，结尾要重写' }
  ] },
  { id: 'final', label: '定稿', Icon: Stamp, count: 0, entries: [
    { title: '一碗面的二十四小时', note: '12 月 18 日定稿' },
    { title: '山路邮差', note: '12 月 15 日定稿' }
  ] },
  { id: 'schedule', label: '排期', Icon: CalendarDays, count: 0, entries: [
    { title: '冬季号付印', note: '1 月 6 日' },
    { title: '补给船送刊上岛', note: '1 月 9 日，上午九点二十' }
  ] }
]

const REACH = 80

/** 指针越近吸力越大，但到了正中位移归零，图标不会越过指针；超出作用半径不动。 */
export function magnet(dx: number, dy: number) {
  const distance = Math.hypot(dx, dy)
  if (distance >= REACH) return { x: 0, y: 0 }
  const pull = 0.45 * (1 - distance / REACH)
  return { x: dx * pull, y: dy * pull }
}

/** 左右方向键循环，Home 与 End 到首尾；无关按键返回 null。 */
export function roamTab(key: string, from: number, count: number) {
  if (key === 'ArrowRight') return (from + 1) % count
  if (key === 'ArrowLeft') return (from - 1 + count) % count
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return null
}

/** 圆钮与当前图标各自按所在列的中心计算磁力，结果相同，因此始终贴合。 */
export function MagneticDock({ label, tabs, active, uid, onSelect }: {
  label: string
  tabs: DeskTab[]
  active: number
  uid: string
  onSelect: (index: number) => void
}) {
  const dock = useRef<HTMLDivElement>(null)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  function attract(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return
    const centers = buttons.current.map(button => {
      const box = button!.getBoundingClientRect()
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
    })
    for (const node of dock.current!.querySelectorAll<HTMLElement>('.pmt-magnet')) {
      const center = centers[Number(node.dataset.index)]
      const { x, y } = magnet(event.clientX - center.x, event.clientY - center.y)
      node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
    }
  }
  function release() {
    for (const node of dock.current!.querySelectorAll<HTMLElement>('.pmt-magnet')) node.style.removeProperty('transform')
  }
  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const target = roamTab(event.key, active, tabs.length)
    if (target === null) return
    event.preventDefault()
    onSelect(target)
    buttons.current[target]!.focus()
  }

  return (
    <div ref={dock} onPointerMove={attract} onPointerLeave={release} className="relative rounded-xl border border-border bg-popover text-popover-foreground shadow-lg">
      <span aria-hidden className="pmt-slot" style={{ width: `${100 / tabs.length}%`, translate: `${active * 100}% 0` }}>
        <span data-index={active} className="pmt-magnet block"><span className="block size-touch rounded-full bg-primary shadow-md" /></span>
      </span>
      <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="relative grid auto-cols-fr grid-flow-col">
        {tabs.map(({ id, label: name, Icon, count }, i) => {
          const current = i === active
          return (
            <button
              key={id}
              ref={node => { buttons.current[i] = node }}
              type="button"
              role="tab"
              id={`${uid}-tab-${id}`}
              aria-selected={current}
              aria-controls={`${uid}-panel`}
              tabIndex={current ? 0 : -1}
              onClick={() => onSelect(i)}
              className={`grid cursor-pointer justify-items-center rounded-xl pb-2 text-xs -outline-offset-4 outline-ring focus-visible:outline-2 ${current ? 'font-strong' : 'text-muted-foreground hover:text-popover-foreground'}`}
            >
              <span data-index={i} className="pmt-magnet">
                <span data-active={current} className={`pmt-icon relative grid size-touch place-items-center ${current ? 'text-primary-foreground' : ''}`}>
                  <Icon aria-hidden className="size-5" />
                  {count > 0 && <span aria-hidden className="pmt-badge rounded-full border border-popover bg-destructive px-1 text-center font-numeric tabular-nums text-destructive-foreground">{count}</span>}
                </span>
              </span>
              <span>{name}{count > 0 && <span className="sr-only">，{count} 篇待处理</span>}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function PopularMagneticDockTabsDemo({ initialActive = 0 }: { initialActive?: number }) {
  const uid = useId()
  const [active, setActive] = useState(initialActive)
  const tab = TABS[active]
  return (
    <div className="pmt-stage flex flex-col justify-between gap-8 rounded-lg border border-border bg-secondary p-4 text-secondary-foreground">
      <div role="tabpanel" id={`${uid}-panel`} aria-labelledby={`${uid}-tab-${tab.id}`} tabIndex={0} className="rounded-md outline-offset-2 outline-ring focus-visible:outline-2">
        <ul key={tab.id} className="pmt-panel grid gap-3">
          {tab.entries.map(({ title, note }) => (
            <li key={title}>
              <p className="font-heading text-lg">{title}</p>
              <p className="text-sm">{note}</p>
            </li>
          ))}
        </ul>
      </div>
      <div className="mx-auto w-full max-w-sm">
        <MagneticDock label="审稿台" tabs={TABS} active={active} uid={uid} onSelect={setActive} />
      </div>
    </div>
  )
}
