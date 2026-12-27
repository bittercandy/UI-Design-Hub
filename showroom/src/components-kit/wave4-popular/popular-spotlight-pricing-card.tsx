import { useEffect, useId, useRef, useState, type FocusEvent, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import './popular-spotlight-pricing-card.css'

type Box = { left: number; top: number; width: number; height: number }

/** 目标中心相对卡片左上角的位移，用于把灯光移到某个控件上。 */
export const centerOffset = (target: Box, card: Box) =>
  `${Math.round(target.left + target.width / 2 - card.left)}px ${Math.round(target.top + target.height / 2 - card.top)}px`

/**
 * 灯光有三个去处：跟随指针、停在键盘聚焦的控件上、平时照着选中的方案（带 data-rest 的元素）。
 * 只改写两层灯光的位移，移动时不触发 React 渲染。rest 变化时灯光移向新的选中项。
 */
export function SpotlightCard({ label, rest, children }: { label: string; rest: string; children: ReactNode }) {
  const card = useRef<HTMLElement>(null)

  function aim(translate: string) {
    for (const light of card.current!.querySelectorAll<HTMLElement>('.psp-light')) light.style.translate = translate
  }
  function aimAt(target: Element | null) {
    if (target) aim(centerOffset(target.getBoundingClientRect(), card.current!.getBoundingClientRect()))
  }
  const goRest = () => aimAt(card.current!.querySelector('[data-rest="true"]'))

  useEffect(goRest, [rest])

  function onFocus(event: FocusEvent<HTMLElement>) {
    if (event.target.matches(':focus-visible')) aimAt(event.target.closest('label, button'))
  }

  return (
    <article
      ref={card}
      aria-label={label}
      onPointerMove={event => aim(centerOffset({ left: event.clientX, top: event.clientY, width: 0, height: 0 }, card.current!.getBoundingClientRect()))}
      onPointerLeave={goRest}
      onFocus={onFocus}
      onBlur={event => { if (!card.current!.contains(event.relatedTarget)) goRest() }}
      className="psp-card"
    >
      <span aria-hidden className="psp-light" />
      <span aria-hidden className="psp-ring" />
      <div className="psp-face">
        <span aria-hidden className="psp-light psp-light-face" />
        <div className="relative p-5">{children}</div>
      </div>
    </article>
  )
}

export type Cycle = 'month' | 'year'
export type Plan = { id: string; name: string; note: string; month: number; year: number; perks: string[] }

export const PLANS: Plan[] = [
  { id: 'digital', name: '电子版', note: '手机和平板随时读', month: 18, year: 168, perks: ['每周五更新', '全部往期可查', '支持离线下载'] },
  { id: 'print', name: '纸质版', note: '每月一本，寄到家', month: 48, year: 498, perks: ['胶版纸印刷，附一张海图', '全国包邮', '搬家可随时改地址'] },
  { id: 'both', name: '合订', note: '电子版和纸质版都有', month: 58, year: 598, perks: ['包含电子版全部内容', '包含每月纸质刊', '年底送一本精装合集'] }
]
const CYCLES: { id: Cycle; name: string; unit: string }[] = [{ id: 'month', name: '按月付', unit: '月' }, { id: 'year', name: '按年付', unit: '年' }]

/** 年付相对连续付十二个月省下的金额。 */
export const yearlySaving = ({ month, year }: Plan) => month * 12 - year

const CHOICE = 'relative flex cursor-pointer items-center justify-center rounded-md border px-2 text-center text-sm outline-offset-2 outline-ring has-focus-visible:outline-2'

export function PopularSpotlightPricingCardDemo({ initialPlan = 'print', initialCycle = 'month' }: { initialPlan?: string; initialCycle?: Cycle }) {
  const uid = useId()
  const [planId, setPlanId] = useState(initialPlan)
  const [cycle, setCycle] = useState(initialCycle)
  const [ordered, setOrdered] = useState('')
  const plan = PLANS.find(({ id }) => id === planId)!
  const { unit } = CYCLES.find(({ id }) => id === cycle)!
  const choice = `${plan.name}，每${unit} ¥${plan[cycle]}`

  return (
    <SpotlightCard label="订阅《海岸》" rest={planId}>
      <h4 className="font-heading text-xl">订阅《海岸》</h4>
      <fieldset className="mt-4">
        <legend className="sr-only">方案</legend>
        <div className="grid grid-cols-3 gap-2">
          {PLANS.map(({ id, name }) => (
            <label key={id} data-rest={id === planId} className={`${CHOICE} min-h-touch ${id === planId ? 'border-primary bg-primary font-strong text-primary-foreground' : 'border-input bg-card hover:bg-accent hover:text-accent-foreground'}`}>
              <input type="radio" name={`${uid}-plan`} checked={id === planId} onChange={() => setPlanId(id)} className="sr-only" />{name}
            </label>
          ))}
        </div>
      </fieldset>
      <div key={`${planId}-${cycle}`} className="psp-price mt-5">
        <p><span className="font-numeric text-4xl tabular-nums">¥{plan[cycle]}</span><span className="text-muted-foreground"> / {unit}</span></p>
        <p className="mt-1 text-sm text-muted-foreground">{cycle === 'year' ? `比按月付省 ¥${yearlySaving(plan)}` : plan.note}</p>
      </div>
      <fieldset className="mt-4">
        <legend className="sr-only">付款周期</legend>
        <div className="flex gap-5">
          {CYCLES.map(({ id, name }) => (
            <label key={id} className="inline-flex min-h-touch cursor-pointer items-center gap-2 rounded-md text-sm outline-offset-2 outline-ring has-focus-visible:outline-2">
              <input type="radio" name={`${uid}-cycle`} checked={id === cycle} onChange={() => setCycle(id)} className="size-4 accent-primary outline-none" />{name}
            </label>
          ))}
        </div>
      </fieldset>
      <ul aria-label={`${plan.name}包含`} className="mt-3 grid gap-2 border-t border-border pt-4 text-sm">
        {plan.perks.map(perk => <li key={perk} className="flex items-center gap-2"><Check aria-hidden className="size-icon shrink-0 text-primary" />{perk}</li>)}
      </ul>
      <button type="button" onClick={() => setOrdered(choice)} className="mt-5 min-h-touch w-full cursor-pointer rounded-md bg-primary px-4 font-strong text-primary-foreground outline-offset-2 outline-ring focus-visible:outline-2">
        订阅{plan.name}
      </button>
      <p role="status" className="mt-3 text-sm text-muted-foreground">{ordered ? `已选好：${ordered}` : '随时可以换方案或取消'}</p>
    </SpotlightCard>
  )
}
