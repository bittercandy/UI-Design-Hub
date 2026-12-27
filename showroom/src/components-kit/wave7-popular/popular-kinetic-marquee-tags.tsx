import { useEffect, useRef, useState, type FocusEvent } from 'react'
import { Pause, Play, X } from 'lucide-react'
import './popular-kinetic-marquee-tags.css'

/** speed 为正向左、为负向右，单位是像素每秒；两轨速度不同，错开才不会像一整块在动。 */
export type TagRail = { label: string; speed: number; tags: string[] }
export const RAILS: TagRail[] = [
  { label: '地形', speed: 46, tags: ['山脊', '溪谷', '竹林', '草甸', '石阶', '古道', '峡口'] },
  { label: '条件', speed: -28, tags: ['半天走完', '有补给', '可带狗', '适合新手', '能露营', '看日出'] }
]

export type Trail = { name: string; length: string; tags: string[] }
export const TRAILS: Trail[] = [
  { name: '云脊北段', length: '14.2 公里', tags: ['山脊', '草甸', '能露营', '看日出'] },
  { name: '老茶道', length: '6.8 公里', tags: ['古道', '石阶', '竹林', '半天走完', '有补给', '适合新手'] },
  { name: '白水溪', length: '5.1 公里', tags: ['溪谷', '竹林', '半天走完', '可带狗', '适合新手'] },
  { name: '鹰嘴峡', length: '11.6 公里', tags: ['峡口', '溪谷', '石阶', '有补给'] },
  { name: '风车草甸', length: '8.3 公里', tags: ['草甸', '可带狗', '能露营', '看日出', '有补给'] },
  { name: '七里古道', length: '9.4 公里', tags: ['古道', '山脊', '可带狗', '有补给'] }
]

export const toggleTag = (chosen: string[], tag: string) => chosen.includes(tag) ? chosen.filter(item => item !== tag) : [...chosen, tag]
/** 选中的标签要同时满足；一个都没选时列出全部路线。 */
export const matchTrails = (chosen: string[]) => TRAILS.filter(({ tags }) => chosen.every(tag => tags.includes(tag)))

/** 位移始终折回 0 到一份内容的宽度之间，正反向都能首尾相接。 */
export const wrapRail = (offset: number, width: number) => width > 0 ? ((offset % width) + width) % width : 0
/** 速率在 0 与 1 之间平滑过渡：约半秒刹停或重新起步，与帧率无关。 */
export const easeRate = (rate: number, target: number, seconds: number) => {
  const next = target + (rate - target) * Math.exp(-seconds / 0.16)
  return Math.abs(next - target) < 0.005 ? target : next
}

/** 键盘聚焦的标签不完整可见时，算出让它露出来的位移；at 是标签相对轨道左缘的位置。位移不小于 0，首个标签才不会被折到末尾。 */
export const revealOffset = (offset: number, at: number, width: number, view: number) =>
  at >= 8 && at + width <= view - 8 ? offset : Math.max(0, offset + at - 24)

export function MarqueeTags({ rails, chosen, paused, onToggle }: {
  rails: TagRail[]
  chosen: string[]
  paused: boolean
  onToggle: (tag: string) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const offsets = useRef(rails.map(() => 0))
  const rate = useRef(paused ? 0 : 1)
  // 指针停留与键盘聚焦各记一笔，任意一个在场都要停住
  const held = useRef({ pointer: false, focus: false })

  useEffect(() => {
    const node = box.current!
    const tracks = [...node.querySelectorAll<HTMLElement>('.pkm-track')]
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let last = 0

    function step(now: number) {
      frame = requestAnimationFrame(step)
      const seconds = last ? Math.min(0.05, (now - last) / 1000) : 0
      last = now
      if (still.matches) return
      rate.current = easeRate(rate.current, paused || held.current.pointer || held.current.focus ? 0 : 1, seconds)
      tracks.forEach((track, i) => {
        const width = (track.firstElementChild as HTMLElement).offsetWidth
        offsets.current[i] = wrapRail(offsets.current[i] + rails[i].speed * rate.current * seconds, width)
        track.style.transform = `translateX(${(0 - offsets.current[i]).toFixed(1)}px)`
      })
    }

    // 离开视口就停，回来再继续
    const watcher = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      last = 0
      if (entry.isIntersecting) frame = requestAnimationFrame(step)
    })
    watcher.observe(node)
    return () => {
      watcher.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [paused, rails])

  /** 键盘聚焦才停轨并把标签带进可见范围；指针点按时标签本就在眼前，不移动。 */
  function reveal(event: FocusEvent<HTMLElement>, rail: number) {
    held.current.focus = event.target.matches(':focus-visible')
    if (!held.current.focus) return
    const tag = event.target.getBoundingClientRect()
    const view = event.currentTarget.getBoundingClientRect()
    const next = revealOffset(offsets.current[rail], tag.left - view.left, tag.width, view.width)
    if (next === offsets.current[rail]) return
    offsets.current[rail] = next
    rate.current = 0
  }

  return (
    <div
      ref={box}
      onPointerEnter={event => { held.current.pointer = event.pointerType === 'mouse' }}
      onPointerLeave={() => { held.current.pointer = false }}
      onBlur={() => { held.current.focus = false }}
      className="grid grid-cols-1 gap-1"
    >
      {rails.map(({ label, tags }, rail) => (
        <div key={label} role="group" aria-label={label} onFocus={event => reveal(event, rail)} className="pkm-rail py-1">
          <div className="pkm-track">
            {/* 第二份只为首尾衔接：对读屏与键盘隐藏，但指针点得到 */}
            {[false, true].map(copy => (
              <ul key={String(copy)} aria-hidden={copy} className="pkm-list">
                {tags.map(tag => {
                  const on = chosen.includes(tag)
                  return (
                    <li key={tag}>
                      <button
                        type="button"
                        aria-pressed={on}
                        tabIndex={copy ? -1 : undefined}
                        onMouseDown={copy ? event => event.preventDefault() : undefined}
                        onClick={() => onToggle(tag)}
                        className={`pkm-tag min-h-touch cursor-pointer rounded-full border px-5 outline-offset-2 outline-ring focus-visible:outline-2 ${rail === 0 ? 'font-heading text-xl' : 'text-sm'} ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card text-card-foreground hover:bg-accent hover:text-accent-foreground'}`}
                      >
                        {tag}
                      </button>
                    </li>
                  )
                })}
              </ul>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

const BUTTON = 'min-h-touch cursor-pointer items-center gap-2 rounded-md border border-input bg-card px-3 text-sm text-card-foreground outline-offset-2 outline-ring hover:bg-accent hover:text-accent-foreground focus-visible:outline-2'

export function PopularKineticMarqueeTagsDemo({ initialChosen = ['有补给'], initialPaused = false }: { initialChosen?: string[]; initialPaused?: boolean }) {
  const [chosen, setChosen] = useState(initialChosen)
  const [paused, setPaused] = useState(initialPaused)
  const matched = matchTrails(chosen)
  const Icon = paused ? Play : Pause
  return (
    <section aria-label="按标签找路线" className="grid grid-cols-1 gap-4 text-foreground">
      <MarqueeTags rails={RAILS} chosen={chosen} paused={paused} onToggle={tag => setChosen(toggleTag(chosen, tag))} />
      <div className="flex min-h-touch flex-wrap items-center gap-2">
        <p role="status" className="me-auto text-sm">
          {chosen.length ? `${matched.length} 条路线符合：${chosen.join('、')}` : `全部 ${TRAILS.length} 条路线，点选标签来缩小范围`}
        </p>
        <button type="button" aria-disabled={!chosen.length} onClick={() => setChosen([])} className={`inline-flex aria-disabled:cursor-not-allowed aria-disabled:opacity-40 ${BUTTON}`}><X aria-hidden className="size-icon" />清空标签</button>
        <button type="button" onClick={() => setPaused(!paused)} className={`pkm-toggle ${BUTTON}`}><Icon aria-hidden className="size-icon" />{paused ? '继续滚动' : '暂停滚动'}</button>
      </div>
      <div className="pkm-results">
        {matched.length === 0 && <p className="border-t border-border py-4 text-sm">没有路线同时符合这些标签，去掉一个再看看。</p>}
        <ul className="pkm-trails">
          {matched.map(({ name, length, tags }) => (
            <li key={name} className="pkm-trail border-t border-border py-3">
              <p className="flex items-baseline justify-between gap-3"><span className="font-strong">{name}</span><span className="font-numeric text-sm tabular-nums">{length}</span></p>
              <p className="text-sm text-muted-foreground">{tags.join('、')}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
