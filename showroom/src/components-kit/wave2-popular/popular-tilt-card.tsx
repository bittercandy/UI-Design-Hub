import { useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { BookmarkCheck, BookmarkPlus } from 'lucide-react'
import './popular-tilt-card.css'

const MAX_TILT = 9

/** 指针在卡片内的相对位置（0–1）换算为倾角：靠近的一侧向后沉。 */
export function tiltAngles(x: number, y: number) {
  const angle = (ratio: number) => (Math.max(0, Math.min(1, ratio)) * 2 - 1) * MAX_TILT
  return { rotateX: 0 - angle(y), rotateY: angle(x) }
}

/** 倾斜只是装饰：触控和键盘用户看到的是同样完整的正面卡片。 */
export function TiltCard({ children }: { children: ReactNode }) {
  const card = useRef<HTMLElement>(null)

  function tilt(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'mouse' || !card.current) return
    const box = event.currentTarget.getBoundingClientRect()
    const { rotateX, rotateY } = tiltAngles((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height)
    card.current.style.transform = `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`
  }

  return (
    <div className="ptc-stage" onPointerMove={tilt} onPointerLeave={() => card.current?.style.removeProperty('transform')}>
      <article ref={card} className="ptc-card rounded-lg border border-border bg-card p-4 text-card-foreground shadow-md">
        {children}
      </article>
    </div>
  )
}

export function PopularTiltCardDemo({ initialSaved = false }: { initialSaved?: boolean }) {
  const [saved, setSaved] = useState(initialSaved)
  const Icon = saved ? BookmarkCheck : BookmarkPlus
  return (
    <div className="mx-auto max-w-xs py-4">
      <TiltCard>
        <div className="relative h-52 rounded-md bg-primary text-primary-foreground">
          <span aria-hidden className="ptc-mid absolute top-5 right-5 size-24 rounded-full bg-primary-foreground opacity-20" />
          <div className="ptc-near absolute inset-x-5 bottom-5">
            <h4 className="text-3xl">退潮之后</h4>
            <p className="mt-1 text-sm">冬季号，礁石与海鸟专题</p>
          </div>
        </div>
        <div className="ptc-mid mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">共 96 页</p>
          <button
            type="button"
            aria-pressed={saved}
            onClick={() => setSaved(!saved)}
            className="inline-flex min-h-touch cursor-pointer items-center gap-2 rounded-md border border-input bg-card px-4 text-sm outline-offset-2 outline-ring hover:bg-accent hover:text-accent-foreground focus-visible:outline-2"
          >
            <Icon aria-hidden className="size-icon" />加入书架
          </button>
        </div>
      </TiltCard>
    </div>
  )
}
