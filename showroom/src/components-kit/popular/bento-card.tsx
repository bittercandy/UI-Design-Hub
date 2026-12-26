import { useState, type ReactNode } from 'react'
import './bento-card.css'

/** 非对称网格：DOM 顺序就是阅读与焦点顺序，尺寸只由 size 决定。 */
export function BentoGrid({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="@container">
      <div className="grid grid-cols-2 gap-3 @lg:grid-cols-4">{children}</div>
    </section>
  )
}

const SIZES = {
  large: 'col-span-2 @lg:row-span-2',
  wide: 'col-span-2',
  small: ''
}

export function BentoCard({ title, size = 'small', onOpen, children }: {
  title: string
  size?: keyof typeof SIZES
  onOpen: () => void
  children: ReactNode
}) {
  return (
    <article className={`bc-card relative flex min-w-0 flex-col gap-3 rounded-lg border-(length:--surface-border-width) border-border bg-card p-4 text-card-foreground shadow-sm outline-offset-2 outline-ring has-focus-visible:outline-2 ${SIZES[size]}`}>
      <h4 className="text-sm">
        <button type="button" onClick={onOpen} className="cursor-pointer text-left outline-none after:absolute after:inset-0">{title}</button>
      </h4>
      {children}
    </article>
  )
}

const DAYS = [['一', 3], ['二', 5], ['三', 4], ['四', 7], ['五', 6], ['六', 2], ['日', 1]] as const

export function BentoCardDemo() {
  const [opened, setOpened] = useState('')
  return (
    <div className="grid gap-3">
      <BentoGrid label="编辑部本周概览">
        <BentoCard title="本周完成" size="large" onOpen={() => setOpened('本周完成')}>
          <p className="font-numeric text-3xl font-strong tabular-nums">28 篇</p>
          <ul className="mt-auto flex h-24 items-stretch gap-2">
            {DAYS.map(([day, count]) => (
              <li key={day} className="flex flex-1 flex-col items-center gap-1 text-xs text-muted-foreground">
                <span aria-hidden className="flex w-full flex-1 items-end">
                  <span className="w-full rounded-sm bg-chart-1" style={{ height: `${count / 7 * 100}%` }} />
                </span>
                {day}<span className="sr-only">：{count} 篇</span>
              </li>
            ))}
          </ul>
        </BentoCard>
        <BentoCard title="等你审阅" size="wide" onOpen={() => setOpened('等你审阅')}>
          <ul className="grid gap-1 text-sm text-muted-foreground">
            <li className="truncate">老城区的最后一家修笔铺</li>
            <li className="truncate">潮间带观察笔记</li>
          </ul>
        </BentoCard>
        <BentoCard title="草稿" onOpen={() => setOpened('草稿')}>
          <p className="mt-auto font-numeric text-2xl tabular-nums">6 篇</p>
        </BentoCard>
        <BentoCard title="读者来信" onOpen={() => setOpened('读者来信')}>
          <p className="mt-auto font-numeric text-2xl tabular-nums">14 封</p>
        </BentoCard>
      </BentoGrid>
      <p role="status" className="text-sm text-muted-foreground">{opened ? `已打开“${opened}”` : '选择一张卡片查看详情'}</p>
    </div>
  )
}
