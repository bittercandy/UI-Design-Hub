import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

// 样例用固定刊期。按 UTC 日历计算，跨时区 SSR 和夏令时切换都不会偏移一天。
const issue = Date.UTC(2026, 11, 16)
const day = 86400000
const weekdays = ['一', '二', '三', '四', '五', '六', '日']
const label = (date: number) => new Date(date).toISOString().slice(0, 10)

function shiftMonth(date: number, delta: number) {
  const d = new Date(date)
  const year = d.getUTCFullYear()
  const month = d.getUTCMonth() + delta
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return Date.UTC(year, month, Math.min(d.getUTCDate(), last))
}

export function DatePicker() {
  const id = useId()
  const [cursor, setCursor] = useState(issue)
  const [range, setRange] = useState(false)
  const [selection, setSelection] = useState<number[]>([issue])
  const [start, end] = selection
  const focus = useRef<HTMLButtonElement>(null)
  const moving = useRef(false)
  const date = new Date(cursor)
  const month = date.getUTCMonth()
  const year = date.getUTCFullYear()
  const first = Date.UTC(year, month, 1)
  const offset = (new Date(first).getUTCDay() + 6) % 7
  const limit = Date.UTC(year, month + 1, 1)
  const weeks = Math.ceil((offset + (limit - first) / day) / 7)

  useLayoutEffect(() => {
    if (moving.current) focus.current?.focus()
    moving.current = false
  }, [cursor])

  function move(event: KeyboardEvent, value: number, column: number) {
    let next: number
    switch (event.key) {
      case 'ArrowLeft': next = value - day; break
      case 'ArrowRight': next = value + day; break
      case 'ArrowUp': next = value - 7 * day; break
      case 'ArrowDown': next = value + 7 * day; break
      case 'Home': next = value - column * day; break
      case 'End': next = value + (6 - column) * day; break
      case 'PageUp': next = shiftMonth(value, event.shiftKey ? -12 : -1); break
      case 'PageDown': next = shiftMonth(value, event.shiftKey ? 12 : 1); break
      default: return
    }
    event.preventDefault()
    moving.current = next !== cursor
    setCursor(next)
  }

  function select(value: number) {
    setCursor(value)
    if (!range || start === undefined || end !== undefined) setSelection([value])
    else setSelection([Math.min(start, value), Math.max(start, value)])
  }

  return <div className="w2c w2c-calendar">
    <div className="w2c-row" role="group" aria-label="日期模式">
      {['单日', '区间'].map((mode, index) =>
        <button key={mode} type="button" aria-pressed={range === Boolean(index)} onClick={() => {
          if (range === Boolean(index)) return
          setRange(Boolean(index))
          setSelection([])
        }}>{mode}</button>)}
    </div>
    <div className="w2c-row w2c-between">
      <button type="button" aria-label="上个月" onClick={() => setCursor(shiftMonth(cursor, -1))}>
        <ChevronLeft aria-hidden="true" />
      </button>
      <strong id={id} aria-live="polite">{year} 年 {month + 1} 月</strong>
      <button type="button" aria-label="下个月" onClick={() => setCursor(shiftMonth(cursor, 1))}>
        <ChevronRight aria-hidden="true" />
      </button>
    </div>
    <table role="grid" aria-labelledby={id} aria-multiselectable={range}>
      <thead><tr>{weekdays.map(w => <th key={w} scope="col" aria-label={'星期' + w}>{w}</th>)}</tr></thead>
      <tbody>{Array.from({ length: weeks }, (_, week) =>
        <tr key={week}>{weekdays.map((w, column) => {
          const value = first + (week * 7 + column - offset) * day
          if (value < first || value >= limit) return <td key={w} />
          const selected = value >= start && value <= (end ?? start)
          return <td key={w} aria-selected={selected}>
            <button type="button" tabIndex={cursor === value ? 0 : -1}
              ref={cursor === value ? focus : undefined} aria-label={label(value)}
              data-edge={value === start || value === end}
              onKeyDown={event => move(event, value, column)} onClick={() => select(value)}>
              {new Date(value).getUTCDate()}
            </button>
          </td>
        })}</tr>)}</tbody>
    </table>
    <span role="status">{start === undefined ? (range ? '选择开始日期' : '选择日期')
      : !range ? label(start) : label(start) + ' 至 ' + (end === undefined ? '请选择结束日期' : label(end))}</span>
  </div>
}
