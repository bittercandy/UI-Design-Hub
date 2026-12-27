import { useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { RotateCcw } from 'lucide-react'
import './popular-magnetic-button.css'

const LIMIT = 10

/** 指针离中心越远拉力越大，但不超过上限；零尺寸时保持原位。 */
export function magnetOffset(distance: number, size: number) {
  if (size <= 0) return 0
  return Math.max(-1, Math.min(1, distance / (size / 2))) * LIMIT
}

/** 感应区固定不动，只有内部按钮位移，因此不会在边缘来回抖动。离开、失焦或按 Esc 都会复位。 */
export function MagneticButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  const button = useRef<HTMLButtonElement>(null)
  const label = useRef<HTMLSpanElement>(null)

  function follow(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'mouse' || !button.current || !label.current) return
    const box = event.currentTarget.getBoundingClientRect()
    const x = magnetOffset(event.clientX - box.left - box.width / 2, box.width)
    const y = magnetOffset(event.clientY - box.top - box.height / 2, box.height)
    button.current.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`
    label.current.style.translate = `${(x * 0.4).toFixed(1)}px ${(y * 0.4).toFixed(1)}px`
  }

  function reset() {
    button.current?.style.removeProperty('translate')
    label.current?.style.removeProperty('translate')
  }

  return (
    <span className="inline-block p-5" onPointerMove={follow} onPointerLeave={reset}>
      <button
        ref={button}
        type="button"
        onClick={onClick}
        onBlur={reset}
        onKeyDown={event => { if (event.key === 'Escape') reset() }}
        className="pmb-button min-h-touch cursor-pointer rounded-lg bg-primary px-6 font-strong text-primary-foreground outline-offset-2 outline-ring focus-visible:outline-2"
      >
        <span ref={label} className="pmb-label">{children}</span>
      </button>
    </span>
  )
}

export function PopularMagneticButtonDemo({ initialCount = 0 }: { initialCount?: number }) {
  const [count, setCount] = useState(initialCount)
  return (
    <div className="grid justify-items-center gap-3 py-4 text-center text-foreground">
      <MagneticButton onClick={() => setCount(count + 1)}>领取样刊</MagneticButton>
      <p role="status" className="text-sm text-muted-foreground">
        {count ? `已领取 ${count} 份样刊，将随周五的邮件寄出` : '冬季号样刊，每次领取一份'}
      </p>
      {/* 用 aria-disabled 而非 disabled：重置后焦点仍留在原处 */}
      <button
        type="button"
        aria-disabled={count === 0}
        onClick={() => setCount(0)}
        className="inline-flex min-h-control-md cursor-pointer items-center gap-2 rounded-md border border-input bg-card px-3 text-sm text-card-foreground outline-offset-2 outline-ring hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      >
        <RotateCcw aria-hidden className="size-icon" />重置
      </button>
    </div>
  )
}
