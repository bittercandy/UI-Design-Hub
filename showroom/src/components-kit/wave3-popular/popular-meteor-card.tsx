import { useState, type ReactNode } from 'react'
import { BellPlus, BellRing, RotateCcw } from 'lucide-react'
import './popular-meteor-card.css'

export type Meteor = { left: number; top: number; delay: number; length: number }

/** 由序号推出位置与延迟，不用随机数：服务端与浏览器渲染一致，重播时轨迹也相同。 */
export const meteorField = (count: number): Meteor[] => Array.from({ length: count }, (_, i) => ({
  left: 32 + (i * 29) % 68,
  top: (i * 13) % 23,
  delay: (i * 470) % 2600,
  length: 16 + (i * 11) % 15
}))

const METEORS = meteorField(8)
const STARS = Array.from({ length: 14 }, (_, i) => ({ left: 3 + (i * 41) % 93, top: 5 + (i * i * 7) % 43 }))

/** 流星只铺在内容背后，对读屏隐藏；改变 run 会重新播放一轮。 */
export function MeteorCard({ run = 0, children }: { run?: number; children: ReactNode }) {
  return (
    <article className="pme-card rounded-lg border border-border bg-card text-card-foreground shadow-sm">
      <span aria-hidden key={run} className="pme-sky">
        {STARS.map(({ left, top }) => <span key={left} className="pme-star" style={{ left: `${left}%`, top: `${top}%` }} />)}
        {METEORS.map(({ left, top, delay, length }) => (
          <span key={`${left}-${top}`} className="pme-path" style={{ left: `${left}%`, top: `${top}%` }}>
            <span className="pme-streak" style={{ animationDelay: `${delay}ms`, width: `calc(var(--density-unit) * ${length})` }} />
          </span>
        ))}
      </span>
      <div className="relative p-5 pt-28">{children}</div>
    </article>
  )
}

const BUTTON = 'min-h-touch cursor-pointer items-center gap-2 rounded-md border px-4 text-sm outline-offset-2 outline-ring focus-visible:outline-2'

export function PopularMeteorCardDemo({ initialReminded = false }: { initialReminded?: boolean }) {
  const [reminded, setReminded] = useState(initialReminded)
  const [run, setRun] = useState(0)
  const Icon = reminded ? BellRing : BellPlus
  return (
    <MeteorCard run={run}>
      <h4 className="text-2xl">双子座流星雨</h4>
      <p className="mt-2 text-sm text-muted-foreground">12 月 14 日凌晨最密，天气好时每小时能看到上百颗。找一块避开路灯的空地，不需要望远镜。</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" aria-pressed={reminded} onClick={() => setReminded(!reminded)} className={`inline-flex border-primary bg-primary text-primary-foreground ${BUTTON}`}>
          <Icon aria-hidden className="size-icon" />{reminded ? '已设提醒' : '到时提醒我'}
        </button>
        <button type="button" onClick={() => setRun(run + 1)} className={`pme-replay inline-flex border-input bg-card hover:bg-accent hover:text-accent-foreground ${BUTTON}`}>
          <RotateCcw aria-hidden className="size-icon" />重播流星
        </button>
      </div>
    </MeteorCard>
  )
}
