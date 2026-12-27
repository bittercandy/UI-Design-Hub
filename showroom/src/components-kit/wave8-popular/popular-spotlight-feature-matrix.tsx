import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Check, Minus } from 'lucide-react'
import './popular-spotlight-feature-matrix.css'

export type Plan = { id: string; name: string; price: number; advice: string }
export const PLANS: Plan[] = [
  { id: 'open', name: '硬卧', price: 198, advice: '一个人轻装赶路，睡一觉就到。带耳塞，贵重物品放在枕边。' },
  { id: 'soft', name: '软卧', price: 318, advice: '门能反锁，早餐也算在票里。两三个人同行，凑一间最划算。' },
  { id: 'solo', name: '单人包厢', price: 686, advice: '床宽九十厘米，洗漱不用排队。适合第二天一早就要见人的行程。' }
]
/** values 与 PLANS 顺序一致；布尔值显示为有或没有。 */
export const FEATURES: { name: string; values: (string | boolean)[] }[] = [
  { name: '同屋旅客', values: ['5 人', '3 人', '没有'] },
  { name: '床宽', values: ['60 厘米', '70 厘米', '90 厘米'] },
  { name: '可锁的门', values: [false, true, true] },
  { name: '充电插座', values: ['两铺合用', '每铺 1 个', '每铺 2 个'] },
  { name: '早餐', values: [false, true, true] },
  { name: '洗漱', values: ['车厢公用', '车厢公用', '包厢内'] }
]

/** 指针横向位置（0–1）落在哪一列；最左边的特性名称列返回 null。 */
export function planAt(ratio: number) {
  const column = Math.floor(ratio * 4) - 1
  return column < 0 ? null : Math.min(PLANS.length - 1, column)
}

/** 灯头朝指针转的角度。光束向下，顺时针为正时光斑往左走，因此取反；转角有限，光不会离开所在列太远。 */
export function aimAngle(dx: number, dy: number, limit = 12) {
  const degrees = -Math.atan2(dx, Math.max(dy, 60)) * 180 / Math.PI
  return Math.max(-limit, Math.min(limit, degrees))
}

/** 左右方向键循环，Home 与 End 到首尾；无关按键返回 null。 */
export function roamPlan(key: string, from: number, count: number) {
  if (key === 'ArrowRight') return (from + 1) % count
  if (key === 'ArrowLeft') return (from - 1 + count) % count
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return null
}

function Value({ value }: { value: string | boolean }) {
  if (typeof value === 'string') return value
  const Icon = value ? Check : Minus
  return <><Icon aria-hidden className="mx-auto size-5" /><span className="sr-only">{value ? '有' : '没有'}</span></>
}

export function SpotlightMatrix({ selected, onSelect }: { selected: number; onSelect: (index: number) => void }) {
  const stage = useRef<HTMLDivElement>(null)
  const aim = useRef<HTMLDivElement>(null)
  const pool = useRef<HTMLSpanElement>(null)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  // 指针经过只是预览，离开后灯光回到选中的一列
  const [hovered, setHovered] = useState<number | null>(null)
  const lit = hovered ?? selected

  function follow(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return
    const box = stage.current!.getBoundingClientRect()
    const x = event.clientX - box.left
    const y = event.clientY - box.top
    const column = planAt(x / box.width)
    setHovered(column)
    stage.current!.dataset.probe = String(column !== null)
    if (column === null) return aim.current!.style.removeProperty('transform')
    aim.current!.style.transform = `rotate(${aimAngle(x - box.width * (column + 1.5) / 4, y).toFixed(1)}deg)`
    pool.current!.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`
  }
  function leave() {
    setHovered(null)
    stage.current!.dataset.probe = 'false'
    aim.current!.style.removeProperty('transform')
  }
  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const target = roamPlan(event.key, selected, PLANS.length)
    if (target === null) return
    event.preventDefault()
    onSelect(target)
    buttons.current[target]!.focus()
  }

  return (
    <div ref={stage} onPointerMove={follow} onPointerLeave={leave} className="psf-stage">
      <span aria-hidden className="psf-rail bg-muted-foreground" />
      <div aria-hidden className="psf-slot" style={{ transform: `translateX(${lit * 100}%)` }}>
        <div ref={aim} className="psf-aim">
          <span className="psf-beam" />
          <span className="psf-beam psf-core" />
          <svg viewBox="0 0 36 36" className="psf-lamp">
            <path d="M18 0V9" stroke="currentColor" strokeWidth="3" />
            <path d="M11 8H25L31 28H5Z" fill="currentColor" />
            <path d="M5 28H31V32H5Z" className="fill-primary" />
          </svg>
        </div>
      </div>
      <span ref={pool} aria-hidden className="psf-pool" />
      <table className="psf-table text-center text-sm">
        <caption className="sr-only">三种铺位逐项对比，票价从澄江到鹤川</caption>
        <thead onKeyDown={onKeyDown}>
          <tr>
            <td />
            {PLANS.map(({ id, name, price }, i) => (
              <th key={id} scope="col" className="p-1 font-body">
                <button
                  ref={node => { buttons.current[i] = node }}
                  type="button"
                  aria-pressed={i === selected}
                  onClick={() => onSelect(i)}
                  className={`min-h-touch w-full cursor-pointer rounded-md border py-2 outline-offset-2 outline-ring focus-visible:outline-2 ${i === selected ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card text-card-foreground'}`}
                >
                  <span className="block font-strong">{name}</span>
                  <span className="block font-numeric tabular-nums">{price} 元</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {FEATURES.map(({ name, values }) => (
            <tr key={name} className="border-t border-border">
              <th scope="row" className="py-3 pe-1 text-start font-body">{name}</th>
              {values.map((value, i) => (
                // 点单元格是指针的捷径，键盘使用表头按钮
                <td key={PLANS[i].id} data-lit={i === lit} onClick={() => onSelect(i)} className={`cursor-pointer px-1 py-3 ${i === lit ? 'font-strong' : ''}`}><Value value={value} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function PopularSpotlightFeatureMatrixDemo({ initialSelected = 1 }: { initialSelected?: number }) {
  const [selected, setSelected] = useState(initialSelected)
  const { id, name, advice } = PLANS[selected]
  return (
    <section aria-label="夜车铺位对比" className="rounded-lg border border-border bg-card px-4 pb-4 text-card-foreground">
      <SpotlightMatrix selected={selected} onSelect={setSelected} />
      <div role="status" className="psf-note border-t border-border pt-4">
        <p key={id} className="psf-text"><span className="font-strong">选{name}：</span>{advice}</p>
      </div>
    </section>
  )
}
