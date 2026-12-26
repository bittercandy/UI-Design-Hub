import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import './animated-tabs.css'

export type AnimatedTab = { id: string; label: string; content: ReactNode }

/** 标签等宽，滑块位置只由序号决定，无需测量，换字体或密度也不会错位。 */
export function AnimatedTabs({ label, tabs }: { label: string; tabs: AnimatedTab[] }) {
  const uid = useId()
  const [active, setActive] = useState(0)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  // 方向键只移动焦点，Enter / 空格由原生按钮触发激活
  function move(event: KeyboardEvent, from: number) {
    const target = {
      ArrowRight: (from + 1) % tabs.length,
      ArrowLeft: (from - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1
    }[event.key]
    if (target === undefined) return
    event.preventDefault()
    buttons.current[target]?.focus()
  }

  return (
    <div className="text-foreground">
      <div role="tablist" aria-label={label} className="relative grid auto-cols-fr grid-flow-col rounded-lg border border-border bg-card">
        <span
          aria-hidden
          className="at-slider"
          style={{ width: `${100 / tabs.length}%`, translate: `${active * 100}% 0` }}
        />
        {tabs.map((tab, i) => (
          <button
            key={tab.id}
            ref={node => { buttons.current[i] = node }}
            type="button"
            role="tab"
            id={`${uid}-tab-${tab.id}`}
            aria-controls={`${uid}-panel-${tab.id}`}
            aria-selected={active === i}
            tabIndex={active === i ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={event => move(event, i)}
            className="relative min-h-touch min-w-0 cursor-pointer truncate rounded-lg px-2 text-sm outline-offset-2 outline-ring focus-visible:outline-2 aria-selected:text-accent-foreground"
          >
            {tab.label}
          </button>
        ))}
      </div>
      {/* 面板叠在同一格，高度取最高者，切换时下方内容不跳动 */}
      <div className="grid pt-4">
        {tabs.map((tab, i) => (
          <div
            key={tab.id}
            role="tabpanel"
            id={`${uid}-panel-${tab.id}`}
            aria-labelledby={`${uid}-tab-${tab.id}`}
            tabIndex={active === i ? 0 : -1}
            className={`at-panel col-start-1 row-start-1 min-w-0 rounded-md outline-offset-2 outline-ring focus-visible:outline-2 ${active === i ? '' : 'invisible opacity-0'}`}
          >
            {tab.content}
          </div>
        ))}
      </div>
    </div>
  )
}

const TABS: AnimatedTab[] = [
  {
    id: 'summary',
    label: '摘要',
    content: <p>修笔铺开了四十一年，下个月关门。文章从一支送修的旧钢笔写起，记录店主最后一批客人。</p>
  },
  {
    id: 'outline',
    label: '大纲',
    content: <ol className="grid list-inside list-decimal gap-1"><li>一支漏墨的旧钢笔</li><li>柜台后的四十一年</li><li>最后一批客人</li></ol>
  },
  {
    id: 'changes',
    label: '修改记录',
    content: <ul className="grid gap-1"><li>周二，林岚补充了开店年份</li><li>周三，周屿替换了封面照片</li></ul>
  }
]

export function AnimatedTabsDemo() {
  return <AnimatedTabs label="稿件信息" tabs={TABS} />
}
