import { useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Bookmark, BookmarkCheck } from 'lucide-react'
import './spotlight-card.css'

/** 追光只是装饰层：没有指针时边框与内容照常完整显示。 */
export function SpotlightCard({ children }: { children: ReactNode }) {
  const edge = useRef<HTMLSpanElement>(null)
  const face = useRef<HTMLSpanElement>(null)

  function follow(event: PointerEvent<HTMLElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const position = `${event.clientX - box.left}px ${event.clientY - box.top}px`
    for (const light of [edge.current, face.current]) if (light) light.style.translate = position
  }

  return (
    <article className="sc-card" onPointerEnter={follow} onPointerMove={follow}>
      <span ref={edge} aria-hidden className="sc-light sc-light-edge" />
      <div className="sc-face">
        <span ref={face} aria-hidden className="sc-light sc-light-face" />
        <div className="relative p-5">{children}</div>
      </div>
    </article>
  )
}

export function SpotlightCardDemo() {
  const [saved, setSaved] = useState(false)
  const Icon = saved ? BookmarkCheck : Bookmark
  return (
    <SpotlightCard>
      <h4 className="text-xl">十一月阅读报告</h4>
      <p className="mt-2 text-sm text-muted-foreground">长文的完读率首次超过短讯，周末早晨是读者停留最久的时段。</p>
      <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
        <div><dt className="text-muted-foreground">长文完读率</dt><dd className="mt-1 font-numeric text-2xl tabular-nums">64%</dd></div>
        <div><dt className="text-muted-foreground">平均停留</dt><dd className="mt-1 font-numeric text-2xl tabular-nums">7.2 分钟</dd></div>
      </dl>
      <button
        type="button"
        aria-pressed={saved}
        onClick={() => setSaved(!saved)}
        className="mt-5 inline-flex min-h-touch cursor-pointer items-center gap-2 rounded-md border border-input bg-card px-4 text-sm outline-offset-2 outline-ring hover:bg-accent hover:text-accent-foreground focus-visible:outline-2"
      >
        <Icon aria-hidden className="size-icon" />加入阅读清单
      </button>
    </SpotlightCard>
  )
}
