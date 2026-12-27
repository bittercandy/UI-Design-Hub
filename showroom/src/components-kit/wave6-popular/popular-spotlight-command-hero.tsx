import { useEffect, useId, useReducer, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { ArrowDown, ArrowUp, CalendarClock, Captions, Clock, CornerDownLeft, ImageOff, Scissors, Search, Sparkles, type LucideIcon } from 'lucide-react'
import './popular-spotlight-command-hero.css'

export type HeroCommand = { id: string; label: string; keywords: string; Icon: LucideIcon; result: string }

export const COMMANDS: HeroCommand[] = [
  { id: 'trim', label: '把《最后一班岗》缩到 800 字', keywords: '删减 字数 压缩', Icon: Scissors, result: '缩好了，现在 796 字。删掉了两段天气描写，老韩的原话都留着。' },
  { id: 'missing', label: '找出冬季号还没配图的稿子', keywords: '图片 照片 缺图', Icon: ImageOff, result: '还差 3 篇：《退潮以后》《山路邮差》《旧渡口》。' },
  { id: 'caption', label: '给灯塔照片写三条图片说明', keywords: '图说 配文 文案', Icon: Captions, result: '写好三条。第一条：“凌晨三点，北礁灯塔的第四次换班。”' },
  { id: 'schedule', label: '排一版下周的发布日程', keywords: '排期 计划 日历', Icon: CalendarClock, result: '周二发《退潮以后》，周四发《山路邮差》，周六留给读者来信。' },
  { id: 'tide', label: '核对文中出现的潮汐时间', keywords: '校对 事实 查证', Icon: Clock, result: '查了 5 处，1 处不对：周六低潮是 05:40，稿子里写成了 04:50。' }
]
const ASK = 'ask'

/** 按空格拆词，全部命中才算匹配；有输入时末尾总附一条自由提问，因此不会出现空列表。 */
export function suggest(query: string): HeroCommand[] {
  const text = query.trim()
  if (!text) return COMMANDS
  const words = text.toLowerCase().split(/\s+/)
  return [
    ...COMMANDS.filter(({ label, keywords }) => words.every(word => `${label} ${keywords}`.toLowerCase().includes(word))),
    { id: ASK, label: `直接问：${text}`, keywords: '', Icon: Sparkles, result: `已收到“${text}”，接入模型后回答会显示在这里。` }
  ]
}

export type HeroState = { query: string; active: number; result: string }
export type HeroAction = { type: 'edit'; query: string } | { type: 'move'; by: 1 | -1 } | { type: 'point'; index: number } | { type: 'run'; index: number } | { type: 'clear' }

/** 改动文字后高亮回到第一条，旧结果一并清除；上下选择首尾相接。 */
export function heroReducer(state: HeroState, action: HeroAction): HeroState {
  const options = suggest(state.query)
  switch (action.type) {
    case 'edit': return { query: action.query, active: 0, result: '' }
    case 'move': return { ...state, active: (state.active + action.by + options.length) % options.length }
    case 'point': return { ...state, active: action.index }
    case 'run': return { ...state, active: action.index, result: options[action.index].result }
    case 'clear': return { query: '', active: 0, result: '' }
  }
}

const COAST = [
  'M600 40Q500 70 520 130T440 230T470 330T400 420',
  'M600 90Q540 110 556 160T486 250T516 340T450 420',
  'M600 10Q450 30 480 110T390 210T420 320T340 420',
  'M600 150Q580 160 590 190T540 270T560 350T510 420'
]
const SOUNDINGS = [[330, 60, 18], [410, 40, 14], [300, 150, 22], [370, 190, 16], [250, 90, 27], [200, 40, 31], [140, 130, 38], [310, 290, 19], [230, 230, 25], [150, 320, 34], [70, 60, 42], [60, 250, 45], [280, 380, 20]]

/** 海图：等深线平时隐约可见，水深与地名只有被灯照到才显出来。 */
export function SeaChart({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 600 420" preserveAspectRatio="xMaxYMin slice" fill="none" stroke="currentColor" className={`absolute inset-0 size-full ${lit ? 'text-primary' : 'text-muted-foreground'}`}>
      {COAST.map(d => <path key={d} d={d} strokeWidth={lit ? 2 : 1} opacity={lit ? 0.5 : 0.35} />)}
      {lit && (
        <g fill="currentColor" stroke="none" className="font-numeric text-xs">
          {SOUNDINGS.map(([x, y, depth]) => <text key={`${x}-${y}`} x={x} y={y}>{depth}</text>)}
          <text x="552" y="45">北礁</text>
          <text x="500" y="300">南湾</text>
          <circle cx="542" cy="40" r="5" />
        </g>
      )}
    </svg>
  )
}

const FOCUS = 'outline-ring focus-visible:outline-2'
const HINT = `inline-flex min-h-touch cursor-pointer items-center gap-2 rounded-full border border-input bg-card px-3 text-card-foreground outline-offset-2 hover:bg-accent hover:text-accent-foreground ${FOCUS}`
const START: HeroState = { query: '', active: 0, result: '' }

export function PopularSpotlightCommandHeroDemo({ initialState = START }: { initialState?: HeroState }) {
  const uid = useId()
  const [{ query, active, result }, dispatch] = useReducer(heroReducer, initialState)
  const stage = useRef<HTMLElement>(null)
  const lamp = useRef({ frame: 0, x: 0, y: 0, toX: 0, toY: 0, lit: false })
  const options = suggest(query)

  useEffect(() => () => cancelAnimationFrame(lamp.current.frame), [])

  /** 光圈追着目标点走，越近越慢；减少动态效果时停在样式里设定的位置。 */
  function aim(clientX: number, clientY: number) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const box = stage.current!.getBoundingClientRect()
    const light = lamp.current
    light.toX = clientX - box.left
    light.toY = clientY - box.top
    if (!light.lit) Object.assign(light, { x: light.toX, y: light.toY, lit: true })
    cancelAnimationFrame(light.frame)
    light.frame = requestAnimationFrame(chase)
  }
  function chase() {
    const light = lamp.current
    light.x += (light.toX - light.x) * 0.18
    light.y += (light.toY - light.y) * 0.18
    for (const node of stage.current!.querySelectorAll<HTMLElement>('.psh-light')) {
      node.style.clipPath = `circle(${node.dataset.reach} at ${light.x.toFixed(1)}px ${light.y.toFixed(1)}px)`
    }
    if (Math.hypot(light.toX - light.x, light.toY - light.y) > 0.5) light.frame = requestAnimationFrame(chase)
  }
  function follow(event: PointerEvent) {
    if (event.pointerType === 'mouse') aim(event.clientX, event.clientY)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // 输入法选词时的回车与方向键属于输入法
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      dispatch({ type: 'move', by: event.key === 'ArrowDown' ? 1 : -1 })
    } else if (event.key === 'Enter') {
      event.preventDefault()
      dispatch({ type: 'run', index: active })
    } else if (event.key === 'Escape' && (query || result)) {
      event.preventDefault()
      event.stopPropagation()
      dispatch({ type: 'clear' })
    }
  }

  return (
    <section ref={stage} aria-label="AI 命令搜索" onPointerMove={follow} className="relative isolate overflow-hidden rounded-xl border border-border bg-background px-5 pt-28 pb-8 text-foreground">
      <div aria-hidden className="psh-chart">
        <SeaChart lit={false} />
        <span data-reach="34%" className="psh-light psh-halo" />
        <span data-reach="24%" className="psh-light psh-core"><SeaChart lit /></span>
      </div>
      <div className="mx-auto grid max-w-lg grid-cols-1 gap-5">
        <h3 className="font-heading text-2xl text-balance">冬季号还有九天付印，先做哪件？</h3>
        <div className="psh-panel overflow-hidden rounded-lg border border-input bg-popover text-popover-foreground shadow-lg">
          <div className="flex items-center gap-2 border-b border-border ps-4">
            <Search aria-hidden className="size-5 shrink-0 text-muted-foreground" />
            <label htmlFor={`${uid}-input`} className="sr-only">输入命令或问题</label>
            <input
              id={`${uid}-input`}
              type="text"
              role="combobox"
              autoComplete="off"
              aria-autocomplete="list"
              aria-expanded
              aria-controls={`${uid}-list`}
              aria-activedescendant={`${uid}-${options[active].id}`}
              placeholder="输入命令，或直接提问"
              value={query}
              onChange={event => dispatch({ type: 'edit', query: event.target.value })}
              onKeyDown={onKeyDown}
              className={`min-h-touch min-w-0 flex-1 rounded-sm bg-transparent px-2 py-3 -outline-offset-2 placeholder:text-muted-foreground ${FOCUS}`}
            />
          </div>
          <ul id={`${uid}-list`} role="listbox" aria-label="建议" className="p-1">
            {options.map(({ id, label, Icon }, i) => (
              <li
                key={id}
                id={`${uid}-${id}`}
                role="option"
                aria-selected={i === active}
                onPointerMove={() => { if (i !== active) dispatch({ type: 'point', index: i }) }}
                onPointerDown={event => event.preventDefault()}
                onClick={() => dispatch({ type: 'run', index: i })}
                className={`flex min-h-touch cursor-pointer items-center gap-3 rounded-md px-3 text-sm ${i === active ? 'bg-primary text-primary-foreground' : ''}`}
              >
                <Icon aria-hidden className="size-icon shrink-0" />
                <span className="min-w-0 flex-1">{label}</span>
                {i === active && <CornerDownLeft aria-hidden className="size-icon shrink-0" />}
              </li>
            ))}
          </ul>
          <div role="status" className="border-t border-border px-4 py-3 text-sm">
            {result
              ? <p key={result} className="psh-result">{result}</p>
              : <p className="text-muted-foreground"><span className="sr-only">{options.length} 条建议。</span>选一条执行，结果会显示在这里。</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center min-h-touch gap-2 rounded-full border border-border bg-card px-3 text-card-foreground"><kbd className="flex font-sans"><span className="sr-only">上下方向键</span><ArrowUp aria-hidden className="size-3" /><ArrowDown aria-hidden className="size-3" /></kbd>选择</span>
          <button type="button" onClick={() => dispatch({ type: 'run', index: active })} className={HINT}><kbd className="font-sans">Enter</kbd>执行</button>
          <button type="button" onClick={() => dispatch({ type: 'clear' })} className={HINT}><kbd className="font-sans">Esc</kbd>清空</button>
        </div>
      </div>
    </section>
  )
}
