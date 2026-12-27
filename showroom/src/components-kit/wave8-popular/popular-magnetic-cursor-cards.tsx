import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Check, Plus, Soup, Sunrise, Telescope, VolumeX, type LucideIcon } from 'lucide-react'
import './popular-magnetic-cursor-cards.css'

export type Extra = { id: string; name: string; when: string; detail: string; price: number; Icon: LucideIcon; wide: boolean }

export const EXTRAS: Extra[] = [
  { id: 'window', name: '观景车厢', when: '整夜开放', detail: '朝东的单人座。熄灯以后，窗外反而看得更清楚。', price: 36, Icon: Telescope, wide: true },
  { id: 'soup', name: '餐车宵夜', when: '21:50 起', detail: '一碗热汤面，也可以送到铺位。', price: 28, Icon: Soup, wide: false },
  { id: 'quiet', name: '静音包厢', when: '22:00 以后', detail: '同屋都答应不外放、不打电话。', price: 0, Icon: VolumeX, wide: false },
  { id: 'dawn', name: '日出叫醒', when: '05:50', detail: '乘务员轻敲两下门，正好赶上雪岭的日出。', price: 0, Icon: Sunrise, wide: true }
]

export type Box = { x: number; y: number; width: number; height: number }
/** 离卡片边缘这么近就会被吸住，单位像素。 */
export const REACH = 9
/** 空隙里准星的边长。 */
export const PUCK = 26
/** 准星框在卡片外侧留出的距离。 */
export const OUTSET = 5

/** 指针落在卡片内或边缘附近时返回最近的一张；离得都远返回 -1。 */
export function snapTarget(x: number, y: number, boxes: Box[]) {
  let best = -1
  let nearest = REACH
  boxes.forEach((box, i) => {
    const distance = Math.hypot(Math.max(box.x - x, 0, x - box.x - box.width), Math.max(box.y - y, 0, y - box.y - box.height))
    if (distance > nearest) return
    best = i
    nearest = distance
  })
  return best
}

/** 内容朝指针倾过去的距离：在正中为零，到边缘为上限。 */
export const lean = (point: number, start: number, size: number, limit = 6) =>
  size > 0 ? Math.max(-1, Math.min(1, (point - start - size / 2) / (size / 2))) * limit : 0

/** 依次为左上、右上、左下、右下。 */
export const cornersOf = ({ x, y, width, height }: Box, outset = 0) =>
  [y - outset, y + height + outset].flatMap(top => [x - outset, x + width + outset].map(left => ({ x: left, y: top })))

export const totalPrice = (ids: string[]) => EXTRAS.filter(({ id }) => ids.includes(id)).reduce((sum, { price }) => sum + price, 0)

export function MagneticCards({ chosen, onToggle }: { chosen: string[]; onToggle: (id: string) => void }) {
  const field = useRef<HTMLDivElement>(null)
  const cards = useRef<(HTMLButtonElement | null)[]>([])
  // 指针离开后准星回到最近一张用过的卡片
  const home = useRef(0)

  const boxes = () => cards.current.map(card => ({ x: card!.offsetLeft, y: card!.offsetTop, width: card!.offsetWidth, height: card!.offsetHeight }))
  const bodyOf = (i: number) => cards.current[i]!.firstElementChild as HTMLElement

  function aim(box: Box, loose: boolean) {
    const node = field.current!
    node.dataset.loose = String(loose)
    const corners = cornersOf(box, loose ? 0 : OUTSET)
    node.querySelectorAll<HTMLElement>('.pmc-corner').forEach((corner, i) => {
      corner.style.transform = `translate(${corners[i].x.toFixed(1)}px, ${corners[i].y.toFixed(1)}px)`
    })
  }
  function park(index = home.current) {
    home.current = index
    aim(boxes()[index], false)
    cards.current.forEach((_, i) => bodyOf(i).style.removeProperty('transform'))
  }

  // 首次布局与尺寸变化时重新贴合
  useEffect(() => {
    const watcher = new ResizeObserver(() => {
      park()
      requestAnimationFrame(() => { if (field.current) field.current.dataset.ready = 'true' })
    })
    watcher.observe(field.current!)
    return () => watcher.disconnect()
  }, [])

  function follow(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return
    const origin = field.current!.getBoundingClientRect()
    const x = event.clientX - origin.left
    const y = event.clientY - origin.top
    const all = boxes()
    const hit = snapTarget(x, y, all)
    if (hit >= 0) {
      if (hit !== home.current) bodyOf(home.current).style.removeProperty('transform')
      home.current = hit
      aim(all[hit], false)
      const { x: left, y: top, width, height } = all[hit]
      bodyOf(hit).style.transform = `translate(${lean(x, left, width).toFixed(1)}px, ${lean(y, top, height).toFixed(1)}px)`
    } else if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      bodyOf(home.current).style.removeProperty('transform')
      aim({ x: x - PUCK / 2, y: y - PUCK / 2, width: PUCK, height: PUCK }, true)
    }
  }

  return (
    <div ref={field} role="group" aria-label="夜车加选" onPointerMove={follow} onPointerLeave={() => park()} className="pmc-field">
      {EXTRAS.map(({ id, name, when, detail, price, Icon, wide }, i) => {
        const on = chosen.includes(id)
        return (
          <button
            key={id}
            ref={node => { cards.current[i] = node }}
            type="button"
            aria-pressed={on}
            onFocus={() => park(i)}
            onClick={() => onToggle(id)}
            className={`${wide ? 'pmc-wide' : 'pmc-card'} cursor-pointer rounded-md border p-5 text-start -outline-offset-4 focus-visible:outline-2 ${on ? 'border-primary bg-primary text-primary-foreground outline-primary-foreground' : 'border-border bg-card text-card-foreground outline-ring'}`}
          >
            <span className="pmc-body">
              <span className="flex items-start justify-between gap-3">
                <Icon aria-hidden className="size-7" strokeWidth={1.5} />
                <span className="inline-flex items-center gap-1 text-sm">{on ? <Check aria-hidden className="size-icon" /> : <Plus aria-hidden className="size-icon" />}{price ? `${price} 元` : '免费'}</span>
              </span>
              <span className="mt-5 flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-heading text-lg">{name}</span>
                <span className="font-numeric text-sm tabular-nums">{when}</span>
              </span>
              <span className="mt-1 block text-sm">{detail}</span>
            </span>
          </button>
        )
      })}
      {[0, 1, 2, 3].map(at => <span key={at} aria-hidden data-at={at} className="pmc-corner" />)}
    </div>
  )
}

export function PopularMagneticCursorCardsDemo({ initialChosen = ['quiet'] }: { initialChosen?: string[] }) {
  const [chosen, setChosen] = useState(initialChosen)
  const toggle = (id: string) => setChosen(chosen.includes(id) ? chosen.filter(item => item !== id) : [...chosen, id])
  return (
    <section aria-label="给这趟夜车加点什么" className="grid grid-cols-1 gap-5 p-2 text-foreground">
      <MagneticCards chosen={chosen} onToggle={toggle} />
      <p role="status" className="text-sm">{chosen.length ? `已加 ${chosen.length} 项，共 ${totalPrice(chosen)} 元，随车票一起付` : '还没有加选，上车后也能找乘务员补'}</p>
    </section>
  )
}
