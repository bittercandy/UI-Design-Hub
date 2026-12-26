import { useEffect, useLayoutEffect, useReducer, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { BellRing, Headphones, Moon, Pause, Play, Plus, Timer } from 'lucide-react'
import './popular-dynamic-island.css'

export type IslandMode = 'idle' | 'playing' | 'timer' | 'notice'
export type IslandState = { mode: IslandMode; playing: boolean; elapsed: number; running: boolean; left: number }
export type IslandAction = { type: 'show'; mode: IslandMode } | { type: 'toggle' } | { type: 'tick' } | { type: 'extend' }

const TRACK_SECONDS = 180
const TIMER_SECONDS = 300
export const ISLAND_START: IslandState = { mode: 'idle', playing: true, elapsed: 42, running: true, left: TIMER_SECONDS }

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** 播放与计时只在各自形态下推进；走到尽头自动停住，再次开始则从头计。 */
export function islandReducer(state: IslandState, action: IslandAction): IslandState {
  if (action.type === 'show') return { ...state, mode: action.mode }
  if (state.mode === 'playing') {
    if (action.type === 'toggle') return { ...state, playing: !state.playing, elapsed: state.elapsed >= TRACK_SECONDS ? 0 : state.elapsed }
    if (action.type === 'tick' && state.playing) {
      const elapsed = Math.min(TRACK_SECONDS, state.elapsed + 1)
      return { ...state, elapsed, playing: elapsed < TRACK_SECONDS }
    }
  }
  if (state.mode === 'timer') {
    if (action.type === 'toggle') return { ...state, running: !state.running, left: state.left || TIMER_SECONDS }
    if (action.type === 'extend') return { ...state, left: state.left + 60 }
    if (action.type === 'tick' && state.running) {
      const left = Math.max(0, state.left - 1)
      return { ...state, left, running: left > 0 }
    }
  }
  return state
}

/** 形态变化时先把背景层放回旧尺寸，再交给样式过渡到新尺寸；关闭动画时样式会忽略这段缩放。 */
export function DynamicIsland({ mode, children }: { mode: IslandMode; children: ReactNode }) {
  const shape = useRef<HTMLSpanElement>(null)
  const last = useRef<{ width: number; height: number } | null>(null)

  useLayoutEffect(() => {
    const node = shape.current
    if (!node) return
    const next = { width: node.offsetWidth, height: node.offsetHeight }
    const previous = last.current
    last.current = next
    if (!previous || !next.width || !next.height) return
    node.style.transition = 'none'
    node.style.scale = `${previous.width / next.width} ${previous.height / next.height}`
    node.getBoundingClientRect()
    node.style.removeProperty('transition')
    node.style.removeProperty('scale')
  }, [mode])

  return (
    <div data-mode={mode} className="relative w-max max-w-full text-background">
      <span ref={shape} aria-hidden className="pdi-shape" />
      <div key={mode} className="pdi-content">{children}</div>
    </div>
  )
}

const MODES: { id: IslandMode; label: string; status: string }[] = [
  { id: 'idle', label: '空闲', status: '没有进行中的活动' },
  { id: 'playing', label: '播放', status: '正在播放《退潮之后》有声版' },
  { id: 'timer', label: '计时', status: '校样计时已打开' },
  { id: 'notice', label: '通知', status: '周屿批注了第三段，建议补充开店年份' }
]
const ROUND = 'inline-flex size-touch shrink-0 cursor-pointer items-center justify-center rounded-full bg-background text-foreground outline-offset-2 outline-background focus-visible:outline-2'

export function PopularDynamicIslandDemo({ initialState = ISLAND_START }: { initialState?: IslandState }) {
  const [state, dispatch] = useReducer(islandReducer, initialState)
  const { mode, playing, elapsed, running, left } = state
  const idle = useRef<HTMLButtonElement>(null)
  const ticking = mode === 'playing' ? playing : mode === 'timer' && running

  useEffect(() => {
    if (!ticking) return
    const timer = setInterval(() => dispatch({ type: 'tick' }), 1000)
    return () => clearInterval(timer)
  }, [ticking])

  // 收起后岛内按钮会消失，先把焦点交还给“空闲”按钮
  function collapse() {
    idle.current?.focus()
    dispatch({ type: 'show', mode: 'idle' })
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || mode === 'idle') return
    event.stopPropagation()
    collapse()
  }

  return (
    <div className="grid grid-cols-1 gap-4 text-foreground" onKeyDown={onKeyDown}>
      <div className="flex h-36 items-start justify-center rounded-lg border border-border bg-muted p-4">
        <DynamicIsland mode={mode}>
          {mode === 'idle' && (
            <p className="flex min-h-control-md items-center gap-2 px-5 text-sm"><Moon aria-hidden className="size-icon" />专注中</p>
          )}
          {mode === 'playing' && (
            <div className="grid gap-2 px-5 py-3">
              <div className="flex items-center gap-4">
                <Headphones aria-hidden className="size-icon shrink-0" />
                <p className="min-w-0 text-sm"><span className="block truncate font-strong">退潮之后</span><span className="block truncate">有声版，第 3 集</span></p>
                <button type="button" aria-label={playing ? '暂停播放' : '继续播放'} onClick={() => dispatch({ type: 'toggle' })} className={ROUND}>
                  {playing ? <Pause aria-hidden className="size-icon" /> : <Play aria-hidden className="size-icon" />}
                </button>
              </div>
              <div className="flex items-center gap-3 font-numeric text-xs tabular-nums">
                <span>{clock(elapsed)}</span>
                <span aria-hidden className="relative h-1 flex-1 overflow-hidden rounded-full">
                  <span className="absolute inset-0 bg-background opacity-30" />
                  <span className="pdi-progress relative h-full bg-background" style={{ scale: `${elapsed / TRACK_SECONDS} 1` }} />
                </span>
                <span>{clock(TRACK_SECONDS)}</span>
              </div>
            </div>
          )}
          {mode === 'timer' && (
            <div className="flex items-center gap-3 px-5 py-3">
              <Timer aria-hidden className="size-icon shrink-0" />
              <p className="min-w-0"><span className="block text-xs">{left ? '校样计时' : '时间到'}</span><span className="block font-numeric text-2xl tabular-nums">{clock(left)}</span></p>
              <button type="button" aria-label={running ? '暂停计时' : left ? '继续计时' : '重新计时'} onClick={() => dispatch({ type: 'toggle' })} className={ROUND}>
                {running ? <Pause aria-hidden className="size-icon" /> : <Play aria-hidden className="size-icon" />}
              </button>
              <button type="button" aria-label="增加一分钟" onClick={() => dispatch({ type: 'extend' })} className={ROUND}><Plus aria-hidden className="size-icon" /></button>
            </div>
          )}
          {mode === 'notice' && (
            <div className="flex items-center gap-3 px-5 py-3">
              <BellRing aria-hidden className="size-icon shrink-0" />
              <p className="min-w-0 text-sm"><span className="block font-strong">周屿批注了第三段</span><span className="block">建议补充开店年份</span></p>
              <button type="button" onClick={collapse} className="min-h-touch shrink-0 cursor-pointer rounded-full bg-background px-4 text-sm text-foreground outline-offset-2 outline-background focus-visible:outline-2">知道了</button>
            </div>
          )}
        </DynamicIsland>
      </div>
      {/* 只播报形态变化，逐秒跳动的读数不进入播报区 */}
      <p role="status" className="sr-only">{MODES.find(({ id }) => id === mode)!.status}</p>
      <div role="group" aria-label="灵动岛形态" className="flex flex-wrap gap-2">
        {MODES.map(({ id, label }) => (
          <button
            key={id}
            ref={id === 'idle' ? idle : undefined}
            type="button"
            aria-pressed={mode === id}
            onClick={() => dispatch({ type: 'show', mode: id })}
            className="min-h-control-md cursor-pointer rounded-md border border-border px-3 text-sm outline-offset-2 outline-ring focus-visible:outline-2 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
