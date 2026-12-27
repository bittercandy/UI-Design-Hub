import { useId, useState, type PointerEvent, type ReactNode } from 'react'
import './popular-parallax-tilt-gallery.css'

const MAX_TILT = 8
const clampRatio = (ratio: number) => Math.max(-1, Math.min(1, ratio * 2 - 1))

/** 指针在画框内的相对位置（0–1）换算为画框倾角；正中为 0，越界按边缘计算。 */
export function frameTilt(x: number, y: number) {
  return `perspective(40rem) rotateX(${(0 - clampRatio(y) * MAX_TILT).toFixed(2)}deg) rotateY(${(clampRatio(x) * MAX_TILT).toFixed(2)}deg)`
}

/** 图层朝指针反方向移动，depth 越大离观看者越近、移动越多；单位是画面坐标。 */
export function layerShift(x: number, y: number, depth: number) {
  return `translate(${(0 - clampRatio(x) * depth).toFixed(2)}px, ${(0 - clampRatio(y) * depth).toFixed(2)}px)`
}

export type Work = { id: string; title: string; author: string; note: string; layers: { depth: number; shape: ReactNode }[] }

/** 画面用同一种墨色的不同浓度叠印，再加一处强调色，像两色孔版画；每层都画出画框，移动时不露边。 */
export const WORKS: Work[] = [
  {
    id: 'lamp', title: '夜班', author: '沈渡', note: '北礁灯塔，凌晨三点，曝光 40 秒。',
    layers: [
      { depth: 2, shape: <circle cx="28" cy="36" r="11" opacity="0.7" className="text-chart-2" /> },
      { depth: 4, shape: <path opacity="0.25" d="M66 50 150 24V78Z" /> },
      { depth: 7, shape: <path opacity="0.75" d="M52 46 60 37l8 9v10h-2l4 66H50l4-66h-2Z" /> },
      { depth: 11, shape: <path d="M-20 120Q20 104 46 115T96 119T140 112V180H-20Z" /> }
    ]
  },
  {
    id: 'ebb', title: '退潮以后', author: '周屿', note: '沙纹是水走过的路，六小时后重写。',
    layers: [
      { depth: 2, shape: <circle cx="84" cy="52" r="19" opacity="0.7" className="text-chart-2" /> },
      { depth: 4, shape: <path opacity="0.3" d="M-20 62H140V180H-20Z" /> },
      { depth: 7, shape: <path opacity="0.45" d="M-20 92Q14 76 48 90T140 84V180H-20Z" /> },
      { depth: 11, shape: <path opacity="0.9" d="M-20 128Q26 100 66 122T140 116V180H-20Z" /> }
    ]
  },
  {
    id: 'flock', title: '候鸟过境', author: '林澈', note: '十月第二周，一个上午数到 340 只。',
    layers: [
      { depth: 2, shape: <circle cx="60" cy="62" r="30" opacity="0.7" className="text-chart-2" /> },
      { depth: 5, shape: <path fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" d="M22 40q6-7 10 0q5-7 10 0M74 32q6-7 10 0q5-7 10 0M86 58q5-6 8 0q4-6 8 0" /> },
      { depth: 9, shape: <path fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" d="M34 74q11-13 19 0q9-13 19 0" /> },
      { depth: 11, shape: <path opacity="0.85" d="M-20 124H140V180H-20Z" /> }
    ]
  },
  {
    id: 'fir', title: '冷杉岛', author: '韩砚', note: '岛上有 61 棵树，这里是朝北的 7 棵。',
    layers: [
      { depth: 2, shape: <circle cx="90" cy="34" r="9" opacity="0.7" className="text-chart-2" /> },
      { depth: 4, shape: <path opacity="0.3" d="M-20 104 16 66l20 24 28-40 34 44 42-22V180H-20Z" /> },
      { depth: 7, shape: <path opacity="0.6" d="M20 118 31 74l11 44ZM50 118 64 60l14 58ZM86 118 96 78l10 40Z" /> },
      { depth: 11, shape: <path d="M-20 122Q30 106 62 116T140 118V180H-20ZM2 126 14 84l12 42ZM68 126 82 82l14 44Z" /> }
    ]
  }
]

/** 倾斜与视差只改写变形样式，不触发 React 渲染；触控和键盘用户看到的是同一幅完整画面。 */
export function TiltFrame({ work, selected, describedBy, onSelect }: { work: Work; selected: boolean; describedBy: string; onSelect: () => void }) {
  function follow(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType !== 'mouse') return
    const frame = event.currentTarget.querySelector<HTMLElement>('.ppg-frame')!
    // 量按钮而不是画框：画框自身在旋转，量它会让倾角来回抖动
    const box = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width
    const y = (event.clientY - box.top) / box.height
    frame.style.transform = frameTilt(x, y)
    for (const layer of frame.querySelectorAll<SVGGElement>('.ppg-layer')) layer.style.transform = layerShift(x, y, Number(layer.dataset.depth))
  }

  function settle(event: PointerEvent<HTMLButtonElement>) {
    for (const node of event.currentTarget.querySelectorAll<HTMLElement | SVGGElement>('.ppg-frame, .ppg-layer')) node.style.removeProperty('transform')
  }

  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-controls={describedBy}
      onPointerMove={follow}
      onPointerLeave={settle}
      onClick={onSelect}
      className="ppg-tile block w-full cursor-pointer rounded-md text-start outline-offset-4 outline-ring focus-visible:outline-2"
    >
      <span className="ppg-frame block overflow-hidden rounded-md border border-border bg-secondary text-primary">
        <svg aria-hidden viewBox="0 0 120 150" fill="currentColor" className="block w-full">
          {work.layers.map(({ depth, shape }) => <g key={depth} data-depth={depth} className="ppg-layer">{shape}</g>)}
        </svg>
      </span>
      <span className={`mt-2 block border-b-2 pb-1 text-sm ${selected ? 'border-primary font-strong' : 'border-transparent'}`}>{work.title}</span>
    </button>
  )
}

export function PopularParallaxTiltGalleryDemo({ initialSelected = 'lamp' }: { initialSelected?: string }) {
  const uid = useId()
  const [selected, setSelected] = useState(initialSelected)
  const work = WORKS.find(({ id }) => id === selected)!
  return (
    <section aria-label="海岸摄影展" className="@container text-foreground">
      <ul className="ppg-grid grid grid-cols-2 gap-4 @md:grid-cols-4">
        {WORKS.map(item => (
          <li key={item.id}>
            <TiltFrame work={item} selected={item.id === selected} describedBy={`${uid}-note`} onSelect={() => setSelected(item.id)} />
          </li>
        ))}
      </ul>
      <p id={`${uid}-note`} aria-live="polite" className="mt-3 text-sm text-muted-foreground">
        <span className="font-strong text-foreground">《{work.title}》{work.author}</span>　{work.note}
      </p>
    </section>
  )
}
