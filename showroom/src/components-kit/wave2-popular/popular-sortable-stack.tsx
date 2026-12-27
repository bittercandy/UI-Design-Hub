import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react'
import './popular-sortable-stack.css'

/** 返回新数组；目标越界时收敛到首尾，来源无效时原样返回。 */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  const target = Math.max(0, Math.min(list.length - 1, to))
  if (from < 0 || from >= list.length || from === target) return list
  const next = [...list]
  next.splice(target, 0, ...next.splice(from, 1))
  return next
}

/** 手柄上的方向键对应的目标位置；其他按键返回 null。 */
export function keyTarget(key: string, index: number, count: number) {
  switch (key) {
    case 'ArrowUp': return Math.max(0, index - 1)
    case 'ArrowDown': return Math.min(count - 1, index + 1)
    case 'Home': return 0
    case 'End': return count - 1
    default: return null
  }
}

export type StackItem = { id: string; title: string; note: string }

const ICON_BUTTON = 'inline-flex size-touch shrink-0 cursor-pointer items-center justify-center rounded-md outline-offset-2 outline-ring hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-40'

export function SortableStack({ label, items, movedId, onMove }: {
  label: string
  items: StackItem[]
  movedId?: string
  onMove: (from: number, to: number) => void
}) {
  const hint = useId()
  const cards = useRef(new Map<string, HTMLLIElement>())
  const tops = useRef(new Map<string, number>())

  useLayoutEffect(() => {
    const shifted: HTMLLIElement[] = []
    for (const [id, card] of cards.current) {
      const before = tops.current.get(id)
      const top = card.offsetTop
      tops.current.set(id, top)
      if (before === undefined || before === top) continue
      card.style.transition = 'none'
      card.style.translate = `0 ${before - top}px`
      shifted.push(card)
    }
    if (!shifted.length) return
    shifted[0].getBoundingClientRect()
    for (const card of shifted) {
      card.style.removeProperty('transition')
      card.style.removeProperty('translate')
    }
  }, [items])

  function onKeyDown(event: KeyboardEvent, index: number) {
    const target = keyTarget(event.key, index, items.length)
    if (target === null) return
    event.preventDefault()
    onMove(index, target)
  }

  return (
    <div className="grid grid-cols-1 gap-3">
      <p id={hint} className="text-sm text-muted-foreground">用箭头按钮调整顺序，或聚焦手柄后按上下方向键</p>
      <ol aria-label={label} className="relative grid grid-cols-1 gap-2">
        {items.map(({ id, title, note }, i) => (
          <li
            key={id}
            ref={node => {
              if (node) cards.current.set(id, node)
              return () => { cards.current.delete(id) }
            }}
            data-moved={movedId === id}
            className="pss-card flex items-center gap-1 rounded-lg border border-border bg-card p-2 text-card-foreground shadow-sm"
          >
            <button type="button" aria-label={`移动《${title}》，当前第 ${i + 1} 位`} aria-describedby={hint} onKeyDown={event => onKeyDown(event, i)} className={ICON_BUTTON}>
              <GripVertical aria-hidden className="size-icon" />
            </button>
            <span aria-hidden className="w-6 shrink-0 font-numeric text-lg tabular-nums text-muted-foreground">{i + 1}</span>
            <p className="min-w-0 flex-1 text-sm"><span className="block truncate font-strong">{title}</span><span className="block truncate text-muted-foreground">{note}</span></p>
            {/* 首尾按钮保留在 Tab 序列中，连续移动到边界时焦点不会丢失 */}
            <button type="button" aria-label={`上移《${title}》`} aria-disabled={i === 0} onClick={() => onMove(i, i - 1)} className={ICON_BUTTON}><ArrowUp aria-hidden className="size-icon" /></button>
            <button type="button" aria-label={`下移《${title}》`} aria-disabled={i === items.length - 1} onClick={() => onMove(i, i + 1)} className={ICON_BUTTON}><ArrowDown aria-hidden className="size-icon" /></button>
          </li>
        ))}
      </ol>
    </div>
  )
}

export const STACK_ITEMS: StackItem[] = [
  { id: 'pen', title: '最后一家修笔铺', note: '人物，3,200 字' },
  { id: 'tide', title: '潮间带观察笔记', note: '自然，1,800 字' },
  { id: 'noodle', title: '一碗面的二十四小时', note: '城市，2,600 字' },
  { id: 'star', title: '给孩子的星图', note: '科普，1,200 字' }
]

export function PopularSortableStackDemo({ initialItems = STACK_ITEMS }: { initialItems?: StackItem[] }) {
  const [items, setItems] = useState(initialItems)
  const [movedId, setMovedId] = useState<string>()
  const [message, setMessage] = useState('')

  function move(from: number, to: number) {
    const next = moveItem(items, from, to)
    if (next === items) return
    const item = items[from]
    setItems(next)
    setMovedId(item.id)
    setMessage(`《${item.title}》已移到第 ${next.indexOf(item) + 1} 位，共 ${next.length} 篇`)
  }

  return (
    <div className="text-foreground">
      <SortableStack label="本期稿件顺序" items={items} movedId={movedId} onMove={move} />
      <p role="status" className="sr-only">{message}</p>
    </div>
  )
}
