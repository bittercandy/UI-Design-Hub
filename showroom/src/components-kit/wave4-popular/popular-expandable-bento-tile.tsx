import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Maximize2, X } from 'lucide-react'
import './popular-expandable-bento-tile.css'

type Box = { left: number; top: number; width: number; height: number }

/** 把铺满网格的底板摆回瓷砖位置所需的变换（原点在左上角）；尺寸为零时不变换。 */
export function tileTransform(tile: Box, panel: Box) {
  if (!panel.width || !panel.height) return 'none'
  return `translate(${tile.left - panel.left}px, ${tile.top - panel.top}px) scale(${tile.width / panel.width}, ${tile.height / panel.height})`
}

export type BentoTile = { id: string; name: string; className: string; face: ReactNode; detail: ReactNode }

const FOCUS = 'cursor-pointer outline-offset-2 outline-ring focus-visible:outline-2'
// 服务端渲染时没有布局可量，退回普通 effect
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect

/** 原地展开而非弹窗：页面其他部分照常可用，只有被盖住的瓷砖暂时不可操作。 */
export function ExpandableBento({ label, tiles, initialOpen = null }: { label: string; tiles: BentoTile[]; initialOpen?: string | null }) {
  const uid = useId()
  const [openId, setOpenId] = useState(initialOpen)
  const triggers = useRef(new Map<string, HTMLButtonElement>())
  const panel = useRef<HTMLDivElement>(null)
  const shape = useRef<HTMLSpanElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  /** 由用户展开的瓷砖；收起后把焦点还给它。 */
  const origin = useRef<string | null>(null)
  const opened = tiles.find(({ id }) => id === openId)

  function moveToTile(id: string) {
    shape.current!.style.transform = tileTransform(triggers.current.get(id)!.getBoundingClientRect(), panel.current!.getBoundingClientRect())
  }

  useBeforePaint(() => {
    if (!origin.current) return
    if (!openId) {
      triggers.current.get(origin.current)?.focus()
      origin.current = null
      return
    }
    const layer = shape.current!
    layer.style.transition = 'none'
    moveToTile(openId)
    layer.getBoundingClientRect()
    layer.style.removeProperty('transition')
    layer.style.removeProperty('transform')
    closeButton.current!.focus()
  }, [openId])

  function open(id: string) {
    origin.current = id
    setOpenId(id)
  }

  // 等底板缩回瓷砖再卸载；没有过渡可等时立即收起
  async function close() {
    if (!openId || panel.current!.dataset.closing) return
    origin.current = openId
    panel.current!.dataset.closing = 'true'
    moveToTile(openId)
    await Promise.allSettled(shape.current!.getAnimations().map(({ finished }) => finished))
    setOpenId(null)
  }

  return (
    <div className="@container text-foreground">
      <div
        onKeyDown={event => {
          if (event.key !== 'Escape' || !openId) return
          event.preventDefault()
          event.stopPropagation()
          close()
        }}
        className="relative"
      >
        <ul aria-label={label} inert={Boolean(opened)} data-away={Boolean(opened)} className="peb-stage peb-grid grid grid-cols-2 gap-3 @md:grid-cols-3">
          {tiles.map(({ id, name, className, face }) => (
            <li key={id} className={className}>
              <button
                ref={node => {
                  if (node) triggers.current.set(id, node)
                  else triggers.current.delete(id)
                }}
                type="button"
                aria-expanded={id === openId}
                aria-controls={id === openId ? `${uid}-panel` : undefined}
                onClick={() => open(id)}
                className={`flex h-full w-full flex-col rounded-lg border border-border bg-card p-4 text-start text-card-foreground hover:border-primary ${FOCUS}`}
              >
                <span className="flex w-full items-center justify-between gap-2 text-sm text-muted-foreground">{name}<Maximize2 aria-hidden className="size-4 shrink-0" /></span>
                <span className="mt-auto block w-full pt-4">{face}</span>
              </button>
            </li>
          ))}
        </ul>
        {opened && (
          <div ref={panel} id={`${uid}-panel`} role="region" aria-labelledby={`${uid}-title`} className="peb-panel text-card-foreground">
            <span ref={shape} aria-hidden className="peb-shape" />
            <div className="peb-body p-5">
              <div className="flex items-center justify-between gap-3">
                <h4 id={`${uid}-title`} className="font-heading text-2xl">{opened.name}</h4>
                <button ref={closeButton} type="button" aria-label={`收起${opened.name}`} onClick={close} className={`inline-flex size-touch shrink-0 items-center justify-center rounded-md border border-input bg-card hover:bg-accent hover:text-accent-foreground ${FOCUS}`}>
                  <X aria-hidden className="size-icon" />
                </button>
              </div>
              {opened.detail}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/** 一轮十二秒里，第一秒和第三秒亮灯。 */
const RHYTHM = Array.from({ length: 12 }, (_, second) => second === 0 || second === 2)
function Rhythm({ className }: { className: string }) {
  return (
    <span aria-hidden className={`flex gap-1 ${className}`}>
      {RHYTHM.map((lit, i) => <span key={i} className={`flex-1 rounded-sm ${lit ? 'bg-primary' : 'bg-muted'}`} />)}
    </span>
  )
}

function Detail({ children, facts }: { children: ReactNode; facts: [string, string][] }) {
  return (
    <>
      <div className="mt-4">{children}</div>
      <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-border pt-4">
        {facts.map(([term, value]) => <div key={term}><dt className="text-sm text-muted-foreground">{term}</dt><dd className="mt-1 font-strong">{value}</dd></div>)}
      </dl>
    </>
  )
}

const NUMBER = 'block font-numeric text-3xl tabular-nums'
export const TILES: BentoTile[] = [
  {
    id: 'lamp',
    name: '灯光',
    className: 'col-span-2 @md:row-span-2',
    face: <><Rhythm className="h-12" /><span className="mt-3 block font-heading text-xl">每十二秒闪两次</span></>,
    detail: (
      <Detail facts={[['射程', '18 海里'], ['灯高', '41 米'], ['点灯', '17:02']]}>
        <Rhythm className="h-16" />
        <p className="mt-3">每格一秒，亮起的两格就是闪光。海图上每座灯塔的节奏都不一样，船员数一轮秒数，就知道自己看见的是哪一座。</p>
      </Detail>
    )
  },
  {
    id: 'fog',
    name: '能见度',
    className: '',
    face: <><span className={NUMBER}>4.2</span><span className="block text-sm text-muted-foreground">海里，正在变差</span></>,
    detail: (
      <Detail facts={[['14:00', '6.1 海里'], ['15:00', '5.0 海里'], ['16:00', '4.2 海里']]}>
        <p>海雾从东南方向压过来，预计入夜后低于 2 海里。低于这个数时，雾号每三十秒响一次，直到天亮。</p>
      </Detail>
    )
  },
  {
    id: 'birds',
    name: '过境的鸟',
    className: '',
    face: <><span className={NUMBER}>31</span><span className="block text-sm text-muted-foreground">只红嘴鸥</span></>,
    detail: (
      <Detail facts={[['红嘴鸥', '31 只'], ['鸬鹚', '8 只'], ['白鹭', '2 只']]}>
        <p>傍晚的数目比昨天多一倍，大多停在背风的石阶上。有一只脚上带着蓝色旗标，编号已经抄进日志。</p>
      </Detail>
    )
  },
  {
    id: 'log',
    name: '值班日志',
    className: 'col-span-2 @md:col-span-3',
    face: <span className="block font-heading text-lg">擦了一遍透镜，换下一只旧灯泡。</span>,
    detail: (
      <Detail facts={[['值班', '老秦'], ['接班', '06:00'], ['天气', '雾，东南风']]}>
        <p>擦了一遍透镜，换下一只旧灯泡。下午有艘小艇绕着礁石转了两圈，用灯语问过，说是在找丢了的浮标。傍晚起雾，雾号试响一次，正常。</p>
      </Detail>
    )
  }
]

export function PopularExpandableBentoTileDemo({ initialOpen }: { initialOpen?: string }) {
  return <ExpandableBento label="灯塔值班室" tiles={TILES} initialOpen={initialOpen} />
}
