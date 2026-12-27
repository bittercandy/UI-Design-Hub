import { useState } from 'react'
import { Rotate3d } from 'lucide-react'
import './popular-3d-flip-product-card.css'

export const PRODUCT = { name: '云脊 C3 指北针', price: '268 元', pitch: '零下四十度，指针照样停得稳。' }
export const SPECS = [
  { name: '重量', value: '46 克' },
  { name: '刻度', value: '每格 2 度' },
  { name: '指针归稳', value: '1.5 秒以内' },
  { name: '工作温度', value: '零下 40 至 60 度' },
  { name: '防水', value: 'IPX8，水下 2 米' },
  { name: '质保', value: '五年，免费校准' }
]

/** 中间几层叠出卡片厚度，单位像素；正反两面贴在最外侧。 */
export const EDGE_LAYERS = [-5, -3, -1, 1, 3, 5]

const MARKS = [{ text: '北', angle: 0 }, { text: '东', angle: 90 }, { text: '南', angle: 180 }, { text: '西', angle: 270 }]

/** 表盘每 5 度一格，30 度处加长；指针带阻尼摆动后停住。 */
export function CompassDial() {
  return (
    <svg aria-hidden viewBox="0 0 200 200" fill="none" stroke="currentColor" className="pfp-dial">
      <circle cx="100" cy="100" r="96" strokeWidth="6" className="fill-muted" />
      <circle cx="100" cy="100" r="86" strokeWidth="1" />
      {Array.from({ length: 72 }, (_, i) => (
        <path key={i} d={`M100 17V${i % 6 ? 23 : 30}`} strokeWidth={i % 6 ? 1 : 2.5} transform={`rotate(${i * 5} 100 100)`} />
      ))}
      {MARKS.map(({ text, angle }) => (
        <text key={text} x={100 + Math.round(Math.sin(angle * Math.PI / 180) * 56)} y={100 - Math.round(Math.cos(angle * Math.PI / 180) * 56)} textAnchor="middle" dominantBaseline="central" fill="currentColor" stroke="none" className="font-strong text-lg">{text}</text>
      ))}
      <g transform="rotate(24 100 100)" stroke="none">
        <g className="pfp-needle">
          <path d="M100 36L109 100H91Z" fill="currentColor" className="text-destructive" />
          <path d="M100 164L109 100H91Z" fill="currentColor" />
        </g>
      </g>
      <circle cx="100" cy="100" r="5" strokeWidth="2" className="fill-card" />
    </svg>
  )
}

/** 看不见的一面设为 inert，读屏与键盘都只会遇到朝前的那一面。 */
export function FlipCard({ flipped, onFlip }: { flipped: boolean; onFlip: () => void }) {
  return (
    // 点卡片只是指针的捷径，键盘与读屏使用下方的按钮
    <div onClick={onFlip} className="pfp-stage cursor-pointer">
      <div data-flipped={flipped} className="pfp-rotor">
        {EDGE_LAYERS.map(depth => <span key={depth} aria-hidden className="pfp-edge rounded-xl bg-muted-foreground" style={{ transform: `translateZ(${depth}px)` }} />)}
        <div data-shown={!flipped} inert={flipped} className="pfp-face pfp-front rounded-xl border border-border bg-card p-6 text-card-foreground">
          <CompassDial key={String(flipped)} />
          <div className="mt-5 flex flex-wrap items-baseline justify-between gap-x-4">
            <h4 className="font-heading text-xl">{PRODUCT.name}</h4>
            <p className="font-strong">{PRODUCT.price}</p>
          </div>
          <p className="mt-1 text-sm">{PRODUCT.pitch}</p>
        </div>
        <div data-shown={flipped} inert={!flipped} className="pfp-face pfp-back flex flex-col rounded-xl border border-foreground bg-foreground p-6 text-background">
          <p className="font-heading text-xl">{PRODUCT.name}</p>
          <dl className="mt-4 grid flex-1 content-between">
            {SPECS.map(({ name, value }) => (
              <div key={name} className="flex justify-between gap-4 border-t border-current py-2 text-sm">
                <dt>{name}</dt>
                <dd className="text-end font-strong">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  )
}

export function Popular3dFlipProductCardDemo({ initialFlipped = false }: { initialFlipped?: boolean }) {
  const [flipped, setFlipped] = useState(initialFlipped)
  const flip = () => setFlipped(!flipped)
  return (
    <article aria-label={PRODUCT.name} className="mx-auto grid max-w-xs grid-cols-1 gap-5 py-3">
      <FlipCard flipped={flipped} onFlip={flip} />
      <button type="button" onClick={flip} className="inline-flex min-h-touch cursor-pointer items-center justify-center gap-2 rounded-md border border-primary bg-primary px-4 text-sm text-primary-foreground outline-offset-2 outline-ring focus-visible:outline-2">
        <Rotate3d aria-hidden className="size-icon" />{flipped ? '翻回正面' : '翻到背面看规格'}
      </button>
      <p role="status" className="sr-only">{flipped ? `背面，${SPECS.length} 项规格` : '正面，产品外观与价格'}</p>
    </article>
  )
}
