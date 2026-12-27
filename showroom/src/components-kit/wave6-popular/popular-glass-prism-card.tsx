import { useRef, useState, type PointerEvent } from 'react'
import './popular-glass-prism-card.css'

export type LensSpec = { id: string; order: string; focal: string; height: string; place: string; prisms: number }

export const SPECS: LensSpec[] = [
  { id: 'first', order: '一等', focal: '920 毫米', height: '2.59 米', place: '远海与岬角', prisms: 9 },
  { id: 'third', order: '三等', focal: '500 毫米', height: '1.58 米', place: '海湾与岛屿', prisms: 7 },
  { id: 'sixth', order: '六等', focal: '150 毫米', height: '0.43 米', place: '港口与防波堤', prisms: 5 }
]

const SPECTRUM = ['text-chart-1', 'text-chart-2', 'text-chart-3', 'text-chart-4']
const LAMP = { x: 84, y: 92 }

/** 透镜侧面图：棱镜自上而下排成一列，离中心越远斜面越陡，厚的一侧朝向中轴；全高随规格变化。 */
export function lensPrisms(count: number) {
  const pitch = 17
  const top = LAMP.y - count * pitch / 2
  return Array.from({ length: count }, (_, i) => {
    const y = top + i * pitch
    const off = i - (count - 1) / 2
    const slant = off * 2.4
    const depth = 26 - Math.abs(off) * 2
    return {
      y: y + pitch / 2,
      face: off === 0 ? 176 : 150 + depth,
      // 出射光在棱镜面上还是一点，越远散得越开，到右缘时与相邻棱镜的光带刚好相接
      fan: SPECTRUM.map((tone, k) => ({ tone, near: y + pitch * k / SPECTRUM.length, far: y + pitch * (k + 1) / SPECTRUM.length })),
      // 中央一块是凸透镜，其余是斜面朝向灯芯的棱镜
      shape: off === 0
        ? `M150 ${y + 1}H164Q188 ${y + pitch / 2} 164 ${y + pitch - 1}H150Z`
        : `M150 ${y + 1}H${150 + depth + slant}L${150 + depth - slant} ${y + pitch - 1}H150Z`
    }
  })
}

/** 指针位置（0–1）换算为高光横移与光束摆角；越界时停在边缘。 */
export function prismLight(x: number, y: number) {
  const ratio = (value: number) => Math.max(-1, Math.min(1, value * 2 - 1))
  return {
    glint: `translateX(${(ratio(x) * 260).toFixed(1)}%)`,
    beams: `rotate(${(ratio(y) * 7).toFixed(2)}deg)`
  }
}

/** 灯光从左侧射入，经棱镜平行射出并散成光谱。纯装饰，对读屏隐藏。 */
export function PrismLens({ prisms }: { prisms: number }) {
  const parts = lensPrisms(prisms)
  return (
    <svg aria-hidden viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
      <g className="text-warning" stroke="currentColor" strokeWidth="1.5" opacity="0.7">
        {parts.map(({ y }) => <line key={y} x1={LAMP.x} y1={LAMP.y} x2="150" y2={y} />)}
      </g>
      <circle cx={LAMP.x} cy={LAMP.y} r="9" fill="currentColor" className="text-warning" />
      <g data-part="beams" className="pgp-light pgp-beams">
        {parts.map(({ y, face, fan }) => fan.map(({ tone, near, far }) => (
          <path key={near} d={`M${face} ${y}L460 ${near.toFixed(2)}V${far.toFixed(2)}Z`} fill="currentColor" className={`pgp-beam ${tone}`} />
        )))}
      </g>
      <g fill="currentColor" stroke="currentColor" strokeWidth="1" className="text-foreground">
        {parts.map(({ y, shape }) => <path key={y} d={shape} fillOpacity="0.12" />)}
      </g>
    </svg>
  )
}

export function GlassPrismCard({ spec }: { spec: LensSpec }) {
  const card = useRef<HTMLElement>(null)

  function follow(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return
    const box = card.current!.getBoundingClientRect()
    const light = prismLight((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height)
    for (const node of card.current!.querySelectorAll<HTMLElement>('.pgp-light')) node.style.transform = light[node.dataset.part as keyof typeof light]
  }
  function settle() {
    for (const node of card.current!.querySelectorAll<HTMLElement>('.pgp-light')) node.style.removeProperty('transform')
  }

  return (
    <article ref={card} aria-label={`${spec.order}灯塔透镜`} onPointerMove={follow} onPointerLeave={settle} className="relative overflow-hidden rounded-xl border border-border bg-muted text-foreground shadow-lg">
      {/* 高光只在透镜画面内扫过，不会冲淡下方文字 */}
      <div key={spec.id} className="pgp-scene relative overflow-hidden">
        <PrismLens prisms={spec.prisms} />
        <span aria-hidden className="pgp-sweep"><span data-part="glint" className="pgp-light pgp-glint" /></span>
      </div>
      {/* 玻璃板压住光束下缘，磨砂后透出底下的颜色；文字区底色足够不透明 */}
      <div className="pgp-glass relative border-t p-5 text-card-foreground">
        <h4 className="font-heading text-2xl">{spec.order}灯塔透镜</h4>
        <p className="mt-1 text-sm">一圈圈棱镜把一盏灯的光收拢，朝海面平行射出。</p>
        <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
          {[['焦距', spec.focal], ['高度', spec.height], ['常见于', spec.place]].map(([name, value]) => (
            <div key={name}>
              <dt className="text-xs">{name}</dt>
              <dd className="font-strong">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </article>
  )
}

export function PopularGlassPrismCardDemo({ initialSpec = 'third' }: { initialSpec?: string }) {
  const [id, setId] = useState(initialSpec)
  const spec = SPECS.find(item => item.id === id)!
  return (
    <div className="mx-auto grid max-w-md grid-cols-1 gap-4">
      <GlassPrismCard spec={spec} />
      <div role="group" aria-label="透镜规格" className="grid grid-cols-3 gap-2">
        {SPECS.map(item => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === id}
            onClick={() => setId(item.id)}
            className={`min-h-touch cursor-pointer rounded-md border px-3 text-sm outline-offset-2 outline-ring focus-visible:outline-2 ${item.id === id ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card text-card-foreground hover:bg-accent hover:text-accent-foreground'}`}
          >
            {item.order}
          </button>
        ))}
      </div>
      <p role="status" className="sr-only">{spec.order}透镜，焦距 {spec.focal}，高度 {spec.height}，常见于{spec.place}</p>
    </div>
  )
}
