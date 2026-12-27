import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const day = 86400000
const shortcuts = ['近 7 天', '近 30 天', '本季度'] as const
type Shortcut = typeof shortcuts[number]
type Range = [number, number | null]

// 用本地年月日确定「今天」，在 UTC 日历上运算，跨夏令时也按自然日计数。
function today() {
  const now = new Date()
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
}

function monthOf(time: number, offset = 0) {
  const date = new Date(time)
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1)
}

function label(time: number) {
  return new Date(time).toISOString().slice(0, 10)
}

function interval(name: Shortcut, now: number): [number, number] {
  if (name === '本季度') {
    const start = monthOf(now, -(new Date(now).getUTCMonth() % 3))
    return [start, monthOf(start, 3) - day]
  }
  return [now - (name === '近 7 天' ? 6 : 29) * day, now]
}

export function DualMonthRange() {
  const [now] = useState(today)
  const [first, setFirst] = useState(() => monthOf(now, -1))
  const [cursor, setCursor] = useState(now)
  const [[start, end], setRange] = useState<Range>(() => interval('近 7 天', now))
  const calendar = useRef<HTMLDivElement>(null)

  const moving = useRef(false)
  useLayoutEffect(() => {
    if (!moving.current) return
    moving.current = false
    calendar.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus()
  }, [cursor])

  function select(time: number) {
    setCursor(time)
    setRange(end !== null ? [time, null] : [Math.min(start, time), Math.max(start, time)])
  }

  function move(target: number) {
    if (target < first) setFirst(monthOf(target))
    if (target >= monthOf(first, 2)) setFirst(monthOf(target, -1))
    setCursor(target)
    moving.current = true
  }

  function month(time: number) {
    const date = new Date(time)
    const title = date.getUTCFullYear() + ' 年 ' + (date.getUTCMonth() + 1) + ' 月'
    const offset = (date.getUTCDay() + 6) % 7
    const days = (monthOf(time, 1) - time) / day
    return <div role="group" aria-label={title} key={time} className="w7u-month">
      <strong>{title}</strong>
      {Array.from('一二三四五六日', name => <span aria-hidden key={name}>{name}</span>)}
      {Array.from({ length: offset }, (_, i) => <span aria-hidden key={'pad' + i} />)}
      {Array.from({ length: days }, (_, i) => {
        const value = time + i * day
        const edge = value === start || value === end
        return <button type="button" key={value} aria-label={label(value)} tabIndex={value === cursor ? 0 : -1}
          aria-pressed={value >= start && value <= (end ?? start)} data-edge={edge}
          aria-current={value === now ? 'date' : undefined}
          onClick={() => select(value)} onKeyDown={e => {
            const delta = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[e.key]
            if (delta !== undefined) {
              e.preventDefault()
              move(value + delta * day)
            }
          }}>{i + 1}</button>
      })}
    </div>
  }

  return <div className="w7u">
    <div className="w7u-row" role="group" aria-label="快捷区间">
      {shortcuts.map(name => {
        const [from, to] = interval(name, now)
        return <button type="button" key={name} aria-pressed={start === from && end === to}
          onClick={() => {
            setRange([from, to])
            setFirst(name === '本季度' ? from : monthOf(to, -1))
            setCursor(name === '本季度' ? from : to)
          }}>{name}</button>
      })}
    </div>
    <div className="w7u-range">
      <button type="button" aria-label="上个月" onClick={() => {
        setFirst(monthOf(first, -1))
        setCursor(monthOf(first, -1))
      }}><ChevronLeft aria-hidden size="1.2em" /></button>
      <output aria-live="polite" aria-atomic="true">{label(start)}{end === null
        ? ' · 请选择结束日期' : ' 至 ' + label(end) + ' · ' + ((end - start) / day + 1) + ' 天'}</output>
      <button type="button" aria-label="下个月" onClick={() => {
        setFirst(monthOf(first, 1))
        setCursor(monthOf(first, 2))
      }}><ChevronRight aria-hidden size="1.2em" /></button>
    </div>
    <div className="w7u-months" ref={calendar}>{month(first)}{month(monthOf(first, 1))}</div>
  </div>
}
