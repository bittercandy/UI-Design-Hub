import { useEffect, useId, useReducer, useRef, useState, type KeyboardEvent } from 'react'
import { CodeXml, ListTree, Pause, Play, RotateCcw, Search, ShieldCheck, type LucideIcon } from 'lucide-react'
import './popular-ai-multi-agent-status.css'

/** at 是拍数；第一条日志的时刻即开工，最后一条即完工。 */
export type AgentLog = { at: number; text: string }
export type Agent = { id: string; name: string; Icon: LucideIcon; logs: AgentLog[] }

export const AGENTS: Agent[] = [
  { id: 'plan', name: '规划', Icon: ListTree, logs: [
    { at: 0, text: '把路书拆成四段：集合、上山、扎营、下撤' },
    { at: 2, text: '雨天备选线交给检索' },
    { at: 4, text: '页面结构交给编码' },
    { at: 6, text: '计划定稿，共 11 项' }
  ] },
  { id: 'search', name: '检索', Icon: Search, logs: [
    { at: 2, text: '查到四处水源，两处枯水期断流' },
    { at: 5, text: '周六午后转雷雨，山脊阵风 7 级' },
    { at: 9, text: '护林站电话已核对' },
    { at: 13, text: '资料齐了，共 9 条出处' }
  ] },
  { id: 'code', name: '编码', Icon: CodeXml, logs: [
    { at: 5, text: '搭好页面骨架' },
    { at: 9, text: '接入离线地图，缓存 420 MB' },
    { at: 14, text: '晴天与雨天路线可以切换' },
    { at: 19, text: '手机和桌面都能正常打开' }
  ] },
  { id: 'review', name: '审校', Icon: ShieldCheck, logs: [
    { at: 9, text: '开始核对距离与爬升' },
    { at: 13, text: '第二段少写了 120 米爬升，退回编码' },
    { at: 17, text: '爬升数据已改正' },
    { at: 22, text: '全部通过，可以发布' }
  ] }
]
export const TOTAL = Math.max(...AGENTS.map(({ logs }) => logs.at(-1)!.at))

export type AgentPhase = 'waiting' | 'running' | 'done'
const PHASE_TEXT: Record<AgentPhase, string> = { waiting: '等待', running: '进行中', done: '完成' }

/** 由当前拍数推出一个 Agent 的状态、进度（0–1）与已产生的日志。 */
export function agentAt({ logs }: Agent, tick: number): { phase: AgentPhase; progress: number; logs: AgentLog[] } {
  const start = logs[0].at
  const end = logs.at(-1)!.at
  return {
    phase: tick < start ? 'waiting' : tick >= end ? 'done' : 'running',
    progress: Math.max(0, Math.min(1, (tick - start) / (end - start))),
    logs: logs.filter(({ at }) => at <= tick)
  }
}

export type CrewState = { tick: number; playing: boolean }
/** 全部完工后自动停下；此时再点一次从头播放。 */
export function crewReducer(state: CrewState, action: 'tick' | 'toggle'): CrewState {
  if (action === 'toggle') return state.tick >= TOTAL ? { tick: 0, playing: true } : { ...state, playing: !state.playing }
  if (!state.playing) return state
  const tick = Math.min(TOTAL, state.tick + 1)
  return { tick, playing: tick < TOTAL }
}

/** 一拍算 5 秒。 */
export const clock = (tick: number) => `${Math.floor(tick * 5 / 60)}:${String(tick * 5 % 60).padStart(2, '0')}`

export function roamAgent(key: string, from: number, count: number) {
  if (key === 'ArrowDown') return (from + 1) % count
  if (key === 'ArrowUp') return (from - 1 + count) % count
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return null
}

/** 四条泳道共用一根时间轴：浅色是计划时段，深色是已完成的部分，谁和谁同时开工一眼可见。 */
export function AgentLanes({ tick, active, uid, onSelect }: { tick: number; active: number; uid: string; onSelect: (index: number) => void }) {
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const target = roamAgent(event.key, active, AGENTS.length)
    if (target === null) return
    event.preventDefault()
    onSelect(target)
    tabs.current[target]!.focus()
  }
  return (
    <div role="tablist" aria-label="选择要看日志的 Agent" aria-orientation="vertical" onKeyDown={onKeyDown} className="grid gap-1">
      {AGENTS.map((agent, i) => {
        const { id, name, Icon, logs } = agent
        const { phase, progress } = agentAt(agent, tick)
        const start = logs[0].at
        const current = i === active
        return (
          <button
            key={id}
            ref={node => { tabs.current[i] = node }}
            type="button"
            role="tab"
            id={`${uid}-tab-${id}`}
            aria-selected={current}
            aria-controls={`${uid}-log`}
            tabIndex={current ? 0 : -1}
            onClick={() => onSelect(i)}
            className={`flex min-h-touch cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-start text-sm outline-offset-2 outline-ring focus-visible:outline-2 ${current ? 'border-primary bg-secondary text-secondary-foreground' : 'border-transparent hover:bg-accent hover:text-accent-foreground'}`}
          >
            <Icon aria-hidden className="size-5 shrink-0" />
            <span className="pas-name shrink-0"><span className="block font-strong">{name}</span><span className="block text-xs">{PHASE_TEXT[phase]}</span></span>
            <span aria-hidden className="relative h-3 min-w-0 flex-1">
              <span className="pas-slot overflow-hidden rounded-full bg-muted-foreground/25" style={{ left: `${start / TOTAL * 100}%`, width: `${(logs.at(-1)!.at - start) / TOTAL * 100}%` }}>
                <span className={`pas-fill ${phase === 'done' ? 'bg-success' : 'bg-primary'}`} style={{ transform: `scaleX(${progress.toFixed(3)})` }} />
              </span>
            </span>
            <span className="pas-percent shrink-0 text-end font-numeric tabular-nums">{Math.round(progress * 100)}%</span>
          </button>
        )
      })}
    </div>
  )
}

export function PopularAiMultiAgentStatusDemo({ initialState = { tick: 10, playing: false }, initialActive = 1 }: { initialState?: CrewState; initialActive?: number }) {
  const uid = useId()
  const [{ tick, playing }, dispatch] = useReducer(crewReducer, initialState)
  const [active, setActive] = useState(initialActive)
  const agent = AGENTS[active]
  const { logs, phase } = agentAt(agent, tick)
  const finished = AGENTS.filter(item => agentAt(item, tick).phase === 'done').map(({ name }) => name)
  const over = tick >= TOTAL

  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => dispatch('tick'), 700)
    return () => clearTimeout(timer)
  }, [playing, tick])

  const Icon = over ? RotateCcw : playing ? Pause : Play
  return (
    <section aria-label="多 Agent 协同状态" className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-card p-5 text-card-foreground">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="font-heading text-lg">生成云脊两日路书</h4>
          {/* 读屏只在有 Agent 完工时收到一句，不逐拍播报 */}
          <p role="status" className="text-sm">{over ? '四个 Agent 全部完成' : finished.length ? `${finished.join('、')}已完成，其余还在进行` : '四个 Agent 正在分工'}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-numeric tabular-nums"><span className="sr-only">已用时 </span>{clock(tick)}</span>
          <button type="button" onClick={() => dispatch('toggle')} className="inline-flex min-h-touch cursor-pointer items-center gap-2 rounded-md bg-primary px-4 text-sm text-primary-foreground outline-offset-2 outline-ring focus-visible:outline-2">
            <Icon aria-hidden className="size-icon" />{over ? '重新运行' : playing ? '暂停' : '继续'}
          </button>
        </div>
      </div>
      <AgentLanes tick={tick} active={active} uid={uid} onSelect={setActive} />
      <div role="tabpanel" id={`${uid}-log`} aria-labelledby={`${uid}-tab-${agent.id}`} tabIndex={0} className="pas-log rounded-md bg-muted p-4 text-sm text-foreground outline-offset-2 outline-ring focus-visible:outline-2">
        {phase === 'waiting' && <p>{agent.name}会在 {clock(agent.logs[0].at)} 开工，先等前面的结果。</p>}
        <ol className="grid gap-2">
          {logs.map(({ at, text }) => (
            <li key={agent.id + at} className="pas-line flex gap-4"><span className="font-numeric tabular-nums">{clock(at)}</span><span>{text}</span></li>
          ))}
        </ol>
      </div>
    </section>
  )
}
