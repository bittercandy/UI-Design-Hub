import { useRef, useState, type FocusEvent, type ReactNode } from 'react'
import { Check, Plus } from 'lucide-react'
import './popular-glow-bento-grid.css'

type Box = { left: number; top: number }

/** 光斑在单元格内的坐标；落在格外也保留，相邻格子的边缘因此会一起被照亮。 */
export const lightOffset = (x: number, y: number, box: Box) => ({ x: `${Math.round(x - box.left)}px`, y: `${Math.round(y - box.top)}px` })

/**
 * 指针移动时只改写光斑的位移变量，不触发 React 渲染。
 * 变量沿用 Tailwind 内置的 --tw-translate-x / --tw-translate-y，不另造未登记的变量。
 */
export function GlowBentoGrid({ label, children }: { label: string; children: ReactNode }) {
  const grid = useRef<HTMLUListElement>(null)

  function aim(x: number, y: number) {
    const lights = [...grid.current!.querySelectorAll<HTMLElement>('.pgb-light')]
    // 先统一读取再统一写入，避免反复触发布局计算
    const offsets = lights.map(light => lightOffset(x, y, light.parentElement!.getBoundingClientRect()))
    lights.forEach((light, i) => {
      light.style.setProperty('--tw-translate-x', offsets[i].x)
      light.style.setProperty('--tw-translate-y', offsets[i].y)
    })
  }

  // 键盘聚焦时把光斑移到该格中心，与指针悬停得到同样的高亮
  function onFocus(event: FocusEvent<HTMLElement>) {
    const cell = event.target.closest('.pgb-cell')
    if (!cell || !event.target.matches(':focus-visible')) return
    const box = cell.getBoundingClientRect()
    aim(box.left + box.width / 2, box.top + box.height / 2)
  }

  return (
    <div className="@container">
      <ul
        ref={grid}
        aria-label={label}
        onPointerEnter={event => aim(event.clientX, event.clientY)}
        onPointerMove={event => aim(event.clientX, event.clientY)}
        onFocus={onFocus}
        className="pgb-grid grid grid-cols-2 gap-3 @sm:grid-cols-3"
      >
        {children}
      </ul>
    </div>
  )
}

export function GlowBentoCell({ pressed, onToggle, className = '', children }: {
  pressed: boolean
  onToggle: () => void
  className?: string
  children: ReactNode
}) {
  const Icon = pressed ? Check : Plus
  return (
    <li className={`pgb-cell ${className}`}>
      <span aria-hidden className="pgb-light pgb-light-edge" />
      <span aria-hidden className="pgb-ring" />
      <button type="button" aria-pressed={pressed} onClick={onToggle} className="pgb-face flex h-full w-full cursor-pointer flex-col justify-between gap-4 p-4 text-start outline-offset-2 outline-ring focus-visible:outline-2">
        <span aria-hidden className="pgb-light pgb-light-face" />
        <span className="relative min-w-0">{children}</span>
        <span aria-hidden className={`relative inline-flex size-6 items-center justify-center rounded-full border ${pressed ? 'border-primary bg-primary text-primary-foreground' : 'border-input text-muted-foreground'}`}>
          <Icon className="size-3.5" />
        </span>
      </button>
    </li>
  )
}

export const SECTIONS = [
  { id: 'lead', name: '头条', className: 'col-span-2 @sm:row-span-2' },
  { id: 'snow', name: '天气', className: '' },
  { id: 'mail', name: '来信', className: '' },
  { id: 'tide', name: '潮汐', className: 'col-span-2' },
  { id: 'poem', name: '诗', className: 'col-span-2 @sm:col-span-1' }
]

const NOTE = 'mt-1 block text-sm text-muted-foreground'
const CONTENT: Record<string, ReactNode> = {
  lead: <><span className="block font-heading text-2xl text-balance">最后一家修笔铺下月关门</span><span className="mt-2 block text-sm text-muted-foreground">店主每天只修三支笔，四十一年没有换过招牌。</span></>,
  snow: <><span className="block font-numeric text-3xl tabular-nums">-4°</span><span className={NOTE}>入夜有小雪</span></>,
  mail: <><span className="block font-numeric text-3xl tabular-nums">27</span><span className={NOTE}>封读者来信</span></>,
  tide: <><span className="block font-strong">今天 15:20 退到最低</span><span className={NOTE}>适合去礁石区，17:00 前要往回走</span></>,
  poem: <><span className="block font-strong">一首短诗</span><span className={NOTE}>写给早班司机</span></>
}

export function PopularGlowBentoGridDemo({ initialPicked = ['lead', 'snow'] }: { initialPicked?: string[] }) {
  const [picked, setPicked] = useState(initialPicked)
  const names = SECTIONS.filter(({ id }) => picked.includes(id)).map(({ name }) => name)
  return (
    <div className="grid grid-cols-1 gap-3 text-foreground">
      <p role="status" className="text-sm text-muted-foreground">{names.length ? `明天的早报：${names.join('、')}` : '点选版块，放进明天的早报'}</p>
      <GlowBentoGrid label="早报版块">
        {SECTIONS.map(({ id, className }) => (
          <GlowBentoCell
            key={id}
            className={className}
            pressed={picked.includes(id)}
            onToggle={() => setPicked(picked.includes(id) ? picked.filter(item => item !== id) : [...picked, id])}
          >
            {CONTENT[id]}
          </GlowBentoCell>
        ))}
      </GlowBentoGrid>
    </div>
  )
}
