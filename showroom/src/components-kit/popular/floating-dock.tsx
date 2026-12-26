import { useRef, useState, type PointerEvent } from 'react'
import { Archive, FilePenLine, Image, MessageSquare, Star, type LucideIcon } from 'lucide-react'
import './floating-dock.css'

const GROWTH = 0.2
const REACH = 96

/** 按指针距离余弦放大，并把邻居向两侧推开相应距离，整排图标不重叠。 */
export function dockLayout(centers: number[], size: number, pointer: number) {
  const extra = centers.map(center => {
    const distance = Math.abs(pointer - center)
    return distance < REACH ? size * GROWTH * Math.cos(distance / REACH * Math.PI / 2) : 0
  })
  const total = extra.reduce((sum, value) => sum + value, 0)
  let before = 0
  return extra.map(value => {
    const shift = before + value / 2 - total / 2
    before += value
    return { scale: 1 + value / size, shift }
  })
}

export type DockItem = { id: string; label: string; icon: LucideIcon }

/** 按钮热区固定，只有内部图标块变换，因此放大不会改变布局或点击位置。 */
export function FloatingDock({ label, items, current, onSelect }: {
  label: string
  items: DockItem[]
  current: string
  onSelect: (id: string) => void
}) {
  const dock = useRef<HTMLElement>(null)

  function magnify(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'mouse') return
    const boxes = [...event.currentTarget.querySelectorAll('button')].map(button => button.getBoundingClientRect())
    const layout = dockLayout(boxes.map(box => box.left + box.width / 2), boxes[0].width, event.clientX)
    event.currentTarget.querySelectorAll<HTMLElement>('.fd-tile').forEach((tile, i) => {
      tile.style.translate = `${layout[i].shift.toFixed(1)}px 0`
      tile.style.scale = layout[i].scale.toFixed(3)
    })
  }

  function rest() {
    dock.current?.querySelectorAll<HTMLElement>('.fd-tile').forEach(tile => {
      tile.style.removeProperty('translate')
      tile.style.removeProperty('scale')
    })
  }

  return (
    <nav ref={dock} aria-label={label} onPointerMove={magnify} onPointerLeave={rest} className="fd-dock flex w-max gap-1 rounded-full border border-border px-4 py-2 text-card-foreground shadow-md">
      {items.map(({ id, label: name, icon: Icon }) => (
        <button
          key={id}
          type="button"
          aria-label={name}
          aria-pressed={current === id}
          onClick={() => onSelect(id)}
          className="fd-item relative size-touch cursor-pointer rounded-full outline-offset-2 outline-ring focus-visible:outline-2"
        >
          <span aria-hidden className="fd-tile flex size-full items-center justify-center rounded-full"><Icon className="size-icon" /></span>
          <span aria-hidden className="fd-label rounded-md bg-foreground px-2 py-1 text-xs text-background">{name}</span>
        </button>
      ))}
    </nav>
  )
}

const TOOLS: (DockItem & { entries: string[] })[] = [
  { id: 'drafts', label: '草稿', icon: FilePenLine, entries: ['潮间带观察笔记', '给孩子的星图', '旧书市集指南'] },
  { id: 'comments', label: '批注', icon: MessageSquare, entries: ['第二段的年份需要核实', '标题可以再短一些', '补一句受访者的近况'] },
  { id: 'images', label: '图片', icon: Image, entries: ['修笔铺的柜台', '退潮后的礁石', '清晨的面馆'] },
  { id: 'starred', label: '收藏', icon: Star, entries: ['城市里的听鸟人', '山路邮差退休了', '河边的露天电影'] },
  { id: 'archive', label: '归档', icon: Archive, entries: ['十月合集', '九月合集', '夏季特刊'] }
]

export function FloatingDockDemo() {
  const [current, setCurrent] = useState('drafts')
  const tool = TOOLS.find(({ id }) => id === current)!
  return (
    <div className="relative rounded-lg border border-border bg-muted p-5 pb-32 text-foreground">
      <h4 className="text-lg">{tool.label}</h4>
      <ul className="mt-3 divide-y divide-border text-sm">
        {tool.entries.map(entry => <li key={entry} className="truncate py-2">{entry}</li>)}
      </ul>
      <div className="absolute inset-x-0 bottom-4 flex justify-center">
        <FloatingDock label="稿件工具" items={TOOLS} current={current} onSelect={setCurrent} />
      </div>
    </div>
  )
}
