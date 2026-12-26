import { useState } from 'react'
import { Pause, Play } from 'lucide-react'
import './infinite-marquee.css'

/** 每条轨道放两份内容，第二份只为无缝衔接，对读屏隐藏。 */
export function InfiniteMarquee({ label, rows }: { label: string; rows: string[][] }) {
  const [paused, setPaused] = useState(false)
  const Icon = paused ? Play : Pause
  return (
    <div className="grid gap-3">
      <div
        role="group"
        aria-label={label}
        tabIndex={0}
        data-paused={paused}
        className="im-viewport grid grid-cols-1 gap-3 rounded-lg outline-offset-2 outline-ring focus-visible:outline-2"
      >
        {rows.map((items, row) => (
          <div key={row} className="im-track">
            {[false, true].map(copy => (
              <ul key={String(copy)} aria-hidden={copy} className="im-list">
                {items.map(item => (
                  <li key={item} className="rounded-md border border-border bg-card px-4 py-2 text-sm text-card-foreground">{item}</li>
                ))}
              </ul>
            ))}
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setPaused(!paused)}
        className="im-toggle min-h-control-md cursor-pointer items-center gap-2 justify-self-start rounded-md border border-input bg-card px-3 text-sm text-card-foreground outline-offset-2 outline-ring hover:bg-accent hover:text-accent-foreground focus-visible:outline-2"
      >
        <Icon aria-hidden className="size-icon" />{paused ? '继续滚动' : '暂停滚动'}
      </button>
    </div>
  )
}

const ROWS = [
  ['老城区的最后一家修笔铺', '潮间带观察笔记', '一碗面的二十四小时', '给孩子的星图'],
  ['山路邮差退休了', '旧书市集指南', '城市里的听鸟人', '河边的露天电影']
]

export function InfiniteMarqueeDemo() {
  return <InfiniteMarquee label="近期发布的稿件" rows={ROWS} />
}
