import { useRef, useState, type KeyboardEvent } from 'react'
import { Bell, Bookmark, House, Waves, type LucideIcon } from 'lucide-react'
import './popular-liquid-glass-pill-nav.css'

export type NavPage = { id: string; label: string; Icon: LucideIcon; unread: number; title: string; body: string }

export const PAGES: NavPage[] = [
  { id: 'home', label: '首页', Icon: House, unread: 0, title: '今天适合早起', body: '05:40 低潮，礁石区露出两小时。' },
  { id: 'tide', label: '潮汐', Icon: Waves, unread: 0, title: '现在水位 1.7 米', body: '还在涨，11:52 到最高点。' },
  { id: 'news', label: '消息', Icon: Bell, unread: 3, title: '北礁栈桥今晚关闭', body: '另有两条：冬季号已寄出，周屿回复了你。' },
  { id: 'saved', label: '收藏', Icon: Bookmark, unread: 12, title: '新增 12 篇待读', body: '最近一篇是《最后一家修笔铺》。' }
]

/** 左右方向键在导航项之间循环，Home 与 End 跳到首尾；无关按键返回 null。 */
export function roam(key: string, from: number, count: number) {
  if (key === 'ArrowRight') return (from + 1) % count
  if (key === 'ArrowLeft') return (from - 1 + count) % count
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return null
}

/** 徽标最多显示两位数，读屏仍读到真实数量。 */
export const badgeText = (unread: number) => unread > 99 ? '99+' : String(unread)

/** 方向键只移动焦点，按 Enter 或空格才切换页面；整条导航只占一个 Tab 位。 */
export function LiquidPillNav({ label, pages, unread, active, onSelect }: {
  label: string
  pages: NavPage[]
  unread: Record<string, number>
  active: number
  onSelect: (index: number) => void
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const [tabStop, setTabStop] = useState(active)
  const drop = { width: `${100 / pages.length}%`, translate: `${active * 100}% 0` }

  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const target = roam(event.key, tabStop, pages.length)
    if (target === null) return
    event.preventDefault()
    buttons.current[target]!.focus()
  }

  return (
    <nav aria-label={label} className="pln-bar rounded-full border p-1 text-card-foreground shadow-lg">
      <div className="relative">
        {/* 两滴同色液体去往同一处，前一滴先到、后一滴跟上，途中连成一道拉长的水痕 */}
        <span aria-hidden className="pln-drop pln-tail" style={drop}><span className="pln-body" /></span>
        <span aria-hidden className="pln-drop pln-lead" style={drop}><span className="pln-body"><span className="pln-shine" /></span></span>
        <ul onKeyDown={onKeyDown} className="relative grid auto-cols-fr grid-flow-col">
          {pages.map(({ id, label: name, Icon }, i) => {
            const current = i === active
            return (
              <li key={id} className="min-w-0">
                <button
                  ref={node => { buttons.current[i] = node }}
                  type="button"
                  aria-current={current ? 'page' : undefined}
                  tabIndex={i === tabStop ? 0 : -1}
                  onFocus={() => setTabStop(i)}
                  onClick={() => onSelect(i)}
                  className={`flex min-h-touch w-full cursor-pointer flex-col items-center justify-center rounded-full px-2 py-1 text-xs -outline-offset-4 focus-visible:outline-2 ${current ? 'font-strong text-primary-foreground outline-primary-foreground' : 'outline-ring'}`}
                >
                  <span className="relative">
                    <Icon aria-hidden className="size-5" />
                    {unread[id] > 0 && (
                      <span aria-hidden key={unread[id]} className="pln-badge rounded-full bg-destructive px-1 text-center font-numeric text-xs tabular-nums text-destructive-foreground">{badgeText(unread[id])}</span>
                    )}
                  </span>
                  <span>{name}{unread[id] > 0 && <span className="sr-only">，{unread[id]} 条未读</span>}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </nav>
  )
}

export function PopularLiquidGlassPillNavDemo({ initialActive = 0 }: { initialActive?: number }) {
  const [active, setActive] = useState(initialActive)
  const [unread, setUnread] = useState<Record<string, number>>(() => Object.fromEntries(PAGES.map((page, i) => [page.id, i === initialActive ? 0 : page.unread])))
  const page = PAGES[active]

  // 打开页面即视为已读，徽标随之清除
  function open(index: number) {
    setActive(index)
    setUnread({ ...unread, [PAGES[index].id]: 0 })
  }

  return (
    <div className="pln-stage relative isolate overflow-hidden rounded-lg border border-border bg-secondary text-secondary-foreground">
      <div aria-live="polite" className="p-5">
        <div key={page.id} className="pln-page">
          <h4 className="font-heading text-2xl">{page.title}</h4>
          <p className="mt-2 text-sm">{page.body}</p>
        </div>
      </div>
      {/* 海面与倒影铺在导航后面，磨砂层才有东西可透 */}
      <svg aria-hidden viewBox="0 0 400 160" preserveAspectRatio="xMidYMax slice" fill="currentColor" className="pln-sea text-primary">
        <circle cx="270" cy="58" r="30" opacity="0.7" className="text-chart-2" />
        <path opacity="0.35" d="M0 70Q50 54 100 70T200 70T300 70T400 70V160H0Z" />
        <path opacity="0.6" d="M0 98Q40 82 90 98T190 98T300 96T400 100V160H0Z" />
        <path d="M0 130Q60 114 120 130T240 128T400 132V160H0Z" />
      </svg>
      <div className="absolute inset-x-3 bottom-3 mx-auto max-w-sm">
        <LiquidPillNav label="主导航" pages={PAGES} unread={unread} active={active} onSelect={open} />
      </div>
    </div>
  )
}
