import { useRef, useState, type PointerEvent } from 'react'
import { RotateCw } from 'lucide-react'
import './popular-holographic-id-card.css'

const MAX_TILT = 10

/** 指针位置（0–1）换算为卡片倾角、箔片色带与两组水纹的位移；水纹反向移动，交叠处产生摩尔纹。 */
export function refract(x: number, y: number) {
  const ratio = (value: number) => Math.max(-1, Math.min(1, value * 2 - 1))
  const [h, v] = [ratio(x), ratio(y)]
  return {
    tilt: `rotateX(${(0 - v * MAX_TILT).toFixed(2)}deg) rotateY(${(h * MAX_TILT).toFixed(2)}deg)`,
    foil: `translate(${(h * 14 + v * 6).toFixed(2)}%, 0)`,
    near: `translate(${(h * 5).toFixed(2)}px, ${(v * 5).toFixed(2)}px)`,
    far: `translate(${(0 - h * 5).toFixed(2)}px, ${(0 - v * 5).toFixed(2)}px)`,
    glint: `translate(${(0 - h * 120).toFixed(2)}%, 0)`
  }
}

const RINGS = Array.from({ length: 15 }, (_, i) => 8 + i * 7)
const STRIPS = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5', 'bg-chart-6']

/** 防伪箔片：模糊色带打底，上面是两组同心水纹和一道窄高光。文字不会落在箔片上，因此对比度不受影响。 */
export function Foil() {
  return (
    <span aria-hidden className="absolute inset-0 overflow-hidden text-primary">
      <span data-part="foil" className="phi-move phi-strips">
        {STRIPS.map((tone, i) => <span key={tone} className={`phi-strip ${tone}`} style={{ left: `${i * 18 - 6}%` }} />)}
      </span>
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" strokeWidth="0.8" opacity="0.55" className="absolute inset-0 size-full">
        <g data-part="near" className="phi-move">{RINGS.map(r => <circle key={r} cx="34" cy="104" r={r} />)}</g>
        <g data-part="far" className="phi-move">{RINGS.map(r => <circle key={r} cx="66" cy="104" r={r} />)}</g>
      </svg>
      <span data-part="glint" className="phi-move phi-glint" />
    </span>
  )
}

export type Side = 'front' | 'back'
export const MEMBER = { name: '沈渡', number: 'HA-2019-0417', since: '2019 年 4 月', until: '2027 年 3 月' }
export const PERKS = ['每月一本纸质刊，寄到家', '全部往期在线阅读', '灯塔开放日优先预约']

/** 倾斜在外层，翻面在内层，两种旋转互不覆盖；背对读者的一面设为 inert，读屏与 Tab 都不会进入。 */
export function HolographicCard({ side }: { side: Side }) {
  const stage = useRef<HTMLDivElement>(null)

  function follow(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return
    const box = stage.current!.getBoundingClientRect()
    const light = refract((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height)
    for (const node of stage.current!.querySelectorAll<HTMLElement>('.phi-move')) node.style.transform = light[node.dataset.part as keyof typeof light]
  }
  function settle() {
    for (const node of stage.current!.querySelectorAll<HTMLElement>('.phi-move')) node.style.removeProperty('transform')
  }

  return (
    <div ref={stage} role="group" aria-label={`《海岸》读者证，${side === 'front' ? '正面' : '背面'}`} onPointerMove={follow} onPointerLeave={settle} className="phi-stage">
      <div data-part="tilt" className="phi-move phi-tilt">
        <div data-side={side} className="phi-flip">
          <div inert={side !== 'front'} className="phi-face rounded-xl border border-border bg-primary text-primary-foreground shadow-lg">
            <span aria-hidden className="phi-window"><Foil /></span>
            <div className="relative flex h-full w-1/2 flex-col justify-between p-5">
              <p className="font-heading text-xl">海岸</p>
              <div>
                <p className="font-heading text-3xl">{MEMBER.name}</p>
                <p className="mt-2 font-numeric text-xs whitespace-nowrap tabular-nums"><span className="sr-only">证号 </span>{MEMBER.number}</p>
                <p className="text-xs whitespace-nowrap">{MEMBER.since}起</p>
              </div>
            </div>
          </div>
          <div inert={side !== 'back'} className="phi-face phi-back rounded-xl border border-border bg-card text-card-foreground shadow-lg">
            <span aria-hidden className="relative block h-8"><Foil /></span>
            <div className="p-5 pt-4 text-sm">
              <ul className="grid gap-1">{PERKS.map(perk => <li key={perk}>{perk}</li>)}</ul>
              <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">有效期至 {MEMBER.until}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function PopularHolographicIdCardDemo({ initialSide = 'front' }: { initialSide?: Side }) {
  const [side, setSide] = useState(initialSide)
  const [spoken, setSpoken] = useState('')
  function flip() {
    const next = side === 'front' ? 'back' : 'front'
    setSide(next)
    setSpoken(next === 'back' ? `已翻到背面。${PERKS.join('，')}` : `已翻到正面。${MEMBER.name}，${MEMBER.number}`)
  }
  return (
    <div className="mx-auto grid max-w-sm grid-cols-1 justify-items-center gap-5 py-2">
      <div className="w-full"><HolographicCard side={side} /></div>
      <button type="button" onClick={flip} className="inline-flex min-h-touch cursor-pointer items-center gap-2 rounded-md border border-input bg-card px-4 text-sm text-card-foreground outline-offset-2 outline-ring hover:bg-accent hover:text-accent-foreground focus-visible:outline-2">
        <RotateCw aria-hidden className="size-icon" />{side === 'front' ? '看背面权益' : '翻回正面'}
      </button>
      <p role="status" className="sr-only">{spoken}</p>
    </div>
  )
}
