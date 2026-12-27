import { useEffect, useId, useRef, useState } from 'react'
import { Bell, GripVertical } from 'lucide-react'
import { Choices } from './Choices'

const filters = ['全部', '未读'] as const
export const initialNotices = [
  { id: 1, title: '林一提交了封面终稿', time: '16:40', read: false },
  { id: 2, title: '陈禾在导语中提到了你', time: '15:20', read: false },
  { id: 3, title: '春季特刊已完成校对', time: '13:05', read: true },
]

export function markRead(items: typeof initialNotices, id?: number) {
  return items.map(item => id === undefined || id === item.id ? { ...item, read: true } : item)
}

export function NotificationCenter() {
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<typeof filters[number]>('全部')
  const [items, setItems] = useState(initialNotices)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLElement>(null)
  const id = useId()
  const unread = items.filter(item => !item.read)
  const visible = filter === '全部' ? items : unread

  useEffect(() => {
    if (!open) return
    panel.current?.focus()
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  function read(id?: number) {
    // 标为已读后，操作按钮可能随条目一起消失。
    panel.current?.focus()
    setItems(list => markRead(list, id))
  }
  return <div className="w3-nav" ref={root} onKeyDown={event => {
    if (open && event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      trigger.current?.focus()
    }
  }} onBlur={event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false)
  }}>
    <div className="w3-row">
      <button type="button" ref={trigger} aria-haspopup="dialog" aria-expanded={open} aria-controls={id}
        onClick={() => setOpen(!open)}>
        <Bell aria-hidden="true" />通知中心
        <span className="w3-badge" aria-live="polite">{unread.length} 未读</span>
      </button>
    </div>
    <section role="dialog" id={id} ref={panel} tabIndex={-1} hidden={!open} className="w3-panel" aria-label="通知列表">
      <div className="w3-row">
        <Choices label="筛选通知" options={filters} value={filter} onChange={setFilter} />
        <button type="button" disabled={!unread.length} onClick={() => read()}>全部已读</button>
      </div>
      <ul>
        {visible.map(item => <li className="w3-row" key={item.id}>
          <span><time dateTime={item.time}>{item.time}</time> {item.title}</span>
          {item.read ? <span>已读</span> :
            <button type="button" aria-label={item.title + '，标为已读'} onClick={() => read(item.id)}>标为已读</button>}
        </li>)}
      </ul>
      {!visible.length && <p role="status">暂无未读通知</p>}
    </section>
  </div>
}

const min = 25
const max = 100 - min
const initial = 40

export function clampRatio(value: number) {
  return Math.min(max, Math.max(min, Math.round(value)))
}

export function resizeKey(value: number, key: string) {
  switch (key) {
    case 'ArrowLeft': return clampRatio(value - 5)
    case 'ArrowRight': return clampRatio(value + 5)
    case 'Home': return min
    case 'End': return max
    case 'Enter': return initial
  }
}

export function ResizableSplit() {
  const [ratio, setRatio] = useState(initial)
  const drag = useRef<{ id: number, x: number, start: number, width: number } | null>(null)
  const id = useId()
  return <div className="w3-nav">
    <div className="w3-row"><strong>稿件预览</strong><output>{ratio}% / {100 - ratio}%</output></div>
    <div className="w3-split" style={{ gridTemplateColumns: ratio + 'fr auto ' + (100 - ratio) + 'fr' }}>
      <div id={id}><strong>目录</strong><p>01 潮汐</p><p>02 夜航</p><p>03 归港</p></div>
      <div role="separator" tabIndex={0} aria-label="目录宽度" aria-controls={id}
        aria-orientation="vertical" aria-valuemin={min} aria-valuemax={max}
        aria-valuenow={ratio} aria-valuetext={ratio + '%'} onKeyDown={event => {
          const next = resizeKey(ratio, event.key)
          if (next === undefined) return
          event.preventDefault()
          setRatio(next)
        }}
        onDoubleClick={() => setRatio(initial)}
        onPointerDown={event => {
          if (event.button !== 0 || !event.isPrimary || drag.current) return
          const handle = event.currentTarget
          const width = handle.parentElement!.clientWidth - handle.offsetWidth
          if (width <= 0) return
          handle.setPointerCapture(event.pointerId)
          drag.current = { id: event.pointerId, x: event.clientX, start: ratio, width }
        }}
        onPointerMove={event => {
          const active = drag.current
          if (active?.id === event.pointerId) {
            setRatio(clampRatio(active.start + (event.clientX - active.x) * 100 / active.width))
          }
        }}
        onLostPointerCapture={event => {
          if (drag.current?.id === event.pointerId) drag.current = null
        }}>
        <GripVertical aria-hidden="true" />
      </div>
      <div><strong>02 夜航</strong><p>落日沉入防波堤。灯塔的光扫过海面，渡船驶向对岸。</p></div>
    </div>
    <p>拖动分隔线或按左右键调宽，双击或按 Enter 复位。</p>
  </div>
}
