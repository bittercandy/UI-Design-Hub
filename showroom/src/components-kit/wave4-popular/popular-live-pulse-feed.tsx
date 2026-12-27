import { useEffect, useReducer, useState } from 'react'
import { Info, OctagonAlert, Pause, Play, TriangleAlert, type LucideIcon } from 'lucide-react'
import './popular-live-pulse-feed.css'

export type Severity = 'critical' | 'warning' | 'info'
export type FeedEvent = { id: number; severity: Severity; title: string; place: string; time: string }

const SCRIPT: Omit<FeedEvent, 'id' | 'time'>[] = [
  { severity: 'info', title: '“海丰 6”靠泊完成', place: '3 号泊位' },
  { severity: 'info', title: '引航员已登船', place: '东航道' },
  { severity: 'warning', title: '阵风超过 7 级', place: '外锚地' },
  { severity: 'info', title: '冷藏箱开始卸货', place: '1 号泊位' },
  { severity: 'critical', title: '岸桥急停，等待检修', place: '2 号泊位' },
  { severity: 'info', title: '拖轮返回待命', place: '工作船码头' },
  { severity: 'warning', title: '航道能见度下降', place: '东航道' },
  { severity: 'info', title: '岸桥恢复作业', place: '2 号泊位' }
]
/** 保留的条数多于窗口行数，筛选后仍有内容可看。 */
export const KEEP = 24
export const ROWS = 5

/** 第 n 条事件；内容循环使用，时间从 09:00 起每条前进两分钟。 */
export function eventAt(n: number): FeedEvent {
  const minutes = 9 * 60 + n * 2
  const pad = (value: number) => String(value).padStart(2, '0')
  return { id: n, ...SCRIPT[n % SCRIPT.length], time: `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}` }
}

export type FeedState = { playing: boolean; events: FeedEvent[] }

export const startFeed = (count: number): FeedState => ({ playing: true, events: Array.from({ length: count }, (_, i) => eventAt(count - 1 - i)) })

/** 新事件插到最前；暂停时不接收，继续后从下一条接上，不会漏掉。 */
export function feedReducer(state: FeedState, action: 'tick' | 'toggle'): FeedState {
  if (action === 'toggle') return { ...state, playing: !state.playing }
  if (!state.playing) return state
  return { ...state, events: [eventAt(state.events[0].id + 1), ...state.events].slice(0, KEEP) }
}

export type Filter = 'all' | Severity
export const filterEvents = (events: FeedEvent[], filter: Filter) => filter === 'all' ? events : events.filter(({ severity }) => severity === filter)

const LEVELS: Record<Severity, { name: string; Icon: LucideIcon; tone: string }> = {
  critical: { name: '紧急', Icon: OctagonAlert, tone: 'text-destructive' },
  warning: { name: '注意', Icon: TriangleAlert, tone: 'text-warning' },
  info: { name: '日常', Icon: Info, tone: 'text-info' }
}
const FILTERS: { id: Filter; name: string }[] = [
  { id: 'all', name: '全部' }, { id: 'critical', name: '紧急' }, { id: 'warning', name: '注意' }, { id: 'info', name: '日常' }
]

/** freshId 是刚插入的事件；只有它排在最前时才播放推入动画，切换筛选不会误触发。 */
export function PulseFeed({ label, events, freshId }: { label: string; events: FeedEvent[]; freshId: number | null }) {
  const newest = events[0]
  const fresh = newest !== undefined && newest.id === freshId
  return (
    <div className="plp-window">
      {events.length === 0 && <p className="py-4 text-sm text-muted-foreground">还没有这一级别的动态，有新消息会出现在这里。</p>}
      <ol key={newest?.id} aria-label={label} data-fresh={fresh} className="plp-list">
        {events.slice(0, ROWS).map(({ id, severity, title, place, time }, i) => {
          const { name, Icon, tone } = LEVELS[severity]
          return (
            <li key={id} className="plp-row flex items-center gap-3 border-b border-border">
              <span className={`relative inline-flex size-5 shrink-0 ${tone}`}>
                {fresh && i === 0 && <span aria-hidden className="plp-pulse" />}
                <Icon aria-hidden className="relative size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate"><span className="sr-only">{name}：</span>{title}</span>
                <span className="block truncate text-sm text-muted-foreground">{place}</span>
              </span>
              <time className="shrink-0 font-numeric text-sm tabular-nums text-muted-foreground">{time}</time>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

const TICK_MS = 3600
const FOCUS = 'cursor-pointer outline-offset-2 outline-ring focus-visible:outline-2'

export function PopularLivePulseFeedDemo({ initialState = startFeed(6), initialFilter = 'all' }: { initialState?: FeedState; initialFilter?: Filter }) {
  const [state, dispatch] = useReducer(feedReducer, initialState)
  const [filter, setFilter] = useState(initialFilter)
  const [firstId] = useState(initialState.events[0]?.id)
  const { playing, events } = state
  const latest = events[0]
  const arrived = latest.id !== firstId
  const visible = filterEvents(events, filter)

  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => dispatch('tick'), TICK_MS)
    return () => clearInterval(timer)
  }, [playing])

  // 只播报新到且符合筛选的事件
  const spoken = arrived && visible[0]?.id === latest.id ? `${LEVELS[latest.severity].name}：${latest.title}，${latest.place}` : ''
  const Icon = playing ? Pause : Play
  return (
    <section aria-label="港口动态" className="rounded-lg border border-border bg-card p-5 text-card-foreground">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h4 className="font-heading text-lg">港口动态</h4>
          <p className="text-sm text-muted-foreground">{playing ? '实时更新中' : `已暂停，停在 ${latest.time}`}</p>
        </div>
        <button type="button" onClick={() => dispatch('toggle')} className={`inline-flex min-h-touch items-center gap-2 rounded-md border border-input bg-card px-4 text-sm hover:bg-accent hover:text-accent-foreground ${FOCUS}`}>
          <Icon aria-hidden className="size-icon" />{playing ? '暂停' : '继续'}
        </button>
      </div>
      <div role="group" aria-label="按级别筛选" className="mt-4 flex gap-1">
        {FILTERS.map(({ id, name }) => (
          <button key={id} type="button" aria-pressed={id === filter} onClick={() => setFilter(id)} className={`min-h-touch flex-1 rounded-md border text-sm ${id === filter ? 'border-primary bg-primary font-strong text-primary-foreground' : 'border-input bg-card hover:bg-accent hover:text-accent-foreground'} ${FOCUS}`}>
            {name}
          </button>
        ))}
      </div>
      <div className="mt-3"><PulseFeed label="最新动态" events={visible} freshId={arrived ? latest.id : null} /></div>
      <p role="status" className="sr-only">{spoken}</p>
    </section>
  )
}
