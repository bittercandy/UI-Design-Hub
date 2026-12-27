import { useReducer, useRef, useState, type KeyboardEvent } from 'react'
import { Frown, HandHeart, Heart, Laugh, Lightbulb, type LucideIcon } from 'lucide-react'
import './popular-floating-reaction-bar.css'

/** count 是其他读者的回应数，不含自己。 */
export type Reaction = { id: string; label: string; Icon: LucideIcon; count: number }

export const REACTIONS: Reaction[] = [
  { id: 'love', label: '喜欢', Icon: Heart, count: 128 },
  { id: 'hug', label: '抱抱', Icon: HandHeart, count: 46 },
  { id: 'insight', label: '有启发', Icon: Lightbulb, count: 31 },
  { id: 'laugh', label: '笑了', Icon: Laugh, count: 9 },
  { id: 'sad', label: '难过', Icon: Frown, count: 17 }
]

/** 每种回应各自独立，可以同时选几种；再点一次收回。 */
export const toggleReaction = (mine: string[], id: string) => mine.includes(id) ? mine.filter(item => item !== id) : [...mine, id]
export const countOf = ({ id, count }: Reaction, mine: string[]) => count + (mine.includes(id) ? 1 : 0)

/** 方向键循环移动，Home 与 End 到首尾，数字键直接切换对应的一项。 */
export function reactionKey(key: string, from: number, count: number): { focus: number; toggle: boolean } | null {
  if (key === 'ArrowRight') return { focus: (from + 1) % count, toggle: false }
  if (key === 'ArrowLeft') return { focus: (from - 1 + count) % count, toggle: false }
  if (key === 'Home') return { focus: 0, toggle: false }
  if (key === 'End') return { focus: count - 1, toggle: false }
  const digit = /^[1-9]$/.test(key) ? Number(key) : 0
  return digit && digit <= count ? { focus: digit - 1, toggle: true } : null
}

export function ReactionBar({ label, reactions, mine, onToggle }: {
  label: string
  reactions: Reaction[]
  mine: string[]
  onToggle: (id: string) => void
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const [tabStop, setTabStop] = useState(0)
  // 只有亲手点亮的那一次才放飞图标，首次渲染时已选中的不放
  const [burst, setBurst] = useState<{ id: string; run: number } | null>(null)

  function toggle(id: string) {
    setBurst(mine.includes(id) ? null : { id, run: (burst?.run ?? 0) + 1 })
    onToggle(id)
  }
  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat && /\d/.test(event.key)) return
    const move = reactionKey(event.key, tabStop, reactions.length)
    if (!move) return
    event.preventDefault()
    buttons.current[move.focus]!.focus()
    if (move.toggle) toggle(reactions[move.focus].id)
  }

  return (
    <div role="toolbar" aria-label={label} onKeyDown={onKeyDown} className="flex w-max max-w-full gap-1 rounded-full border border-border bg-popover p-1 text-popover-foreground shadow-lg">
      {reactions.map((reaction, i) => {
        const { id, label: name, Icon } = reaction
        const on = mine.includes(id)
        const total = countOf(reaction, mine)
        return (
          <button
            key={id}
            ref={node => { buttons.current[i] = node }}
            type="button"
            aria-pressed={on}
            aria-keyshortcuts={String(i + 1)}
            tabIndex={i === tabStop ? 0 : -1}
            onFocus={() => setTabStop(i)}
            onClick={() => toggle(id)}
            className={`prb-item relative inline-flex min-h-touch min-w-touch cursor-pointer items-center justify-center gap-1 rounded-full px-2 text-sm -outline-offset-4 focus-visible:outline-2 ${on ? 'bg-primary font-strong text-primary-foreground outline-primary-foreground' : 'outline-ring hover:bg-accent hover:text-accent-foreground'}`}
          >
            <span className="relative">
              {burst?.id === id && <Icon aria-hidden key={burst.run} className="prb-fly size-5 text-primary" />}
              <Icon aria-hidden data-on={on} className="prb-icon size-5" />
            </span>
            <span className="sr-only">{name}</span>
            <span key={total} data-fresh={burst?.id === id} className="prb-count font-numeric text-xs tabular-nums">{total}</span>
          </button>
        )
      })}
    </div>
  )
}

export function PopularFloatingReactionBarDemo({ initialMine = ['love'] }: { initialMine?: string[] }) {
  const [mine, toggle] = useReducer(toggleReaction, initialMine)
  const chosen = REACTIONS.filter(({ id }) => mine.includes(id)).map(({ label }) => label)
  const total = REACTIONS.reduce((sum, reaction) => sum + countOf(reaction, mine), 0)
  return (
    <div className="pb-6">
      <article className="relative rounded-lg border border-border bg-card p-5 pb-12 text-card-foreground">
        <p className="font-heading text-xl">灯塔熄灭的前一晚，老韩把 1985 年的值班日志又抄了一遍。抄到自己上岛那天，他停下来，添了一句：今日有风，来了个新人。</p>
        <p className="mt-3 text-sm text-muted-foreground">《最后一班岗》，周屿</p>
        <p role="status" className="mt-4 text-sm">{total} 次回应，{chosen.length ? `你选了${chosen.join('、')}` : '你还没有回应'}</p>
        {/* 半悬在卡片下缘，不遮正文 */}
        <div className="prb-float absolute inset-x-2 flex justify-center">
          <ReactionBar label="回应这段文字" reactions={REACTIONS} mine={mine} onToggle={toggle} />
        </div>
      </article>
    </div>
  )
}
