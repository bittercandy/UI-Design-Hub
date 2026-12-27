import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import './popular-elastic-tabs.css'

export type ElasticTab = { id: string; label: string; content: ReactNode }

/** 方向键对应的目标下标，首尾相接；无关按键返回 null。 */
export function tabTarget(key: string, from: number, count: number) {
  if (key === 'ArrowRight') return (from + 1) % count
  if (key === 'ArrowLeft') return (from - 1 + count) % count
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return null
}

/** 标签等宽，滑块位置只由序号决定，无需测量；方向键移动焦点的同时切换面板。 */
export function ElasticTabs({ label, tabs, initialActive = 0 }: { label: string; tabs: ElasticTab[]; initialActive?: number }) {
  const uid = useId()
  const [active, setActive] = useState(initialActive)
  const [moves, setMoves] = useState(0)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  function select(target: number) {
    if (target === active) return
    setActive(target)
    setMoves(moves + 1)
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const target = tabTarget(event.key, active, tabs.length)
    if (target === null) return
    event.preventDefault()
    select(target)
    buttons.current[target]!.focus()
  }

  return (
    <div className="text-foreground">
      <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="rounded-lg border border-border bg-muted p-1">
        {/* 裁切层只比滑块轨道大一圈，冲过头的部分不会越出胶囊 */}
        <div className="relative grid auto-cols-fr grid-flow-col overflow-hidden rounded-md">
          <span aria-hidden className="pet-slider" style={{ width: `${100 / tabs.length}%`, translate: `${active * 100}% 0` }}>
            <span key={moves} data-moved={moves > 0} className="pet-pill" />
          </span>
          {tabs.map(({ id, label: name }, i) => (
            <button
              key={id}
              ref={node => { buttons.current[i] = node }}
              type="button"
              role="tab"
              id={`${uid}-tab-${id}`}
              aria-controls={`${uid}-panel-${id}`}
              aria-selected={i === active}
              tabIndex={i === active ? 0 : -1}
              onClick={() => select(i)}
              className={`relative min-h-touch min-w-0 cursor-pointer truncate rounded-md px-2 text-sm -outline-offset-4 focus-visible:outline-2 ${i === active ? 'font-strong text-primary-foreground outline-primary-foreground' : 'text-muted-foreground outline-ring hover:text-foreground'}`}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      {/* 面板叠在同一格，高度取最高者，切换时下方内容不跳动 */}
      <div className="grid pt-4">
        {tabs.map(({ id, content }, i) => (
          <div
            key={id}
            role="tabpanel"
            id={`${uid}-panel-${id}`}
            aria-labelledby={`${uid}-tab-${id}`}
            tabIndex={i === active ? 0 : -1}
            className={`col-start-1 row-start-1 min-w-0 rounded-md outline-offset-2 outline-ring focus-visible:outline-2 ${i === active ? 'pet-panel' : 'invisible'}`}
          >
            {content}
          </div>
        ))}
      </div>
    </div>
  )
}

export const TIDES = [
  { id: 'dawn', label: '清晨', time: '05:40', state: '低潮', height: '0.4 米', advice: '礁石区全部露出，适合找寄居蟹和海葵，07:30 前要往回走。' },
  { id: 'noon', label: '正午', time: '11:52', state: '高潮', height: '3.1 米', advice: '沙滩只剩窄窄一条，适合在防波堤上看浪，不要下礁石。' },
  { id: 'dusk', label: '傍晚', time: '18:06', state: '低潮', height: '0.7 米', advice: '退得没有清晨远，光线好，适合拍沙纹和倒影。' },
  { id: 'night', label: '深夜', time: '00:21', state: '高潮', height: '2.8 米', advice: '风大浪急，栈桥关闭，在屋里听海就好。' }
]

export function PopularElasticTabsDemo({ initialActive = 0 }: { initialActive?: number }) {
  return (
    <ElasticTabs
      label="今日潮汐"
      initialActive={initialActive}
      tabs={TIDES.map(({ id, label, time, state, height, advice }) => ({
        id,
        label,
        content: (
          <>
            <p className="flex flex-wrap items-baseline gap-x-3"><span className="font-numeric text-3xl tabular-nums">{time}</span><span className="font-strong">{state} {height}</span></p>
            <p className="mt-2 text-sm text-muted-foreground">{advice}</p>
          </>
        )
      }))}
    />
  )
}
