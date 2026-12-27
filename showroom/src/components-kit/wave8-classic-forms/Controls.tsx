import { useRef, useState, type KeyboardEvent } from 'react'

const zones = [
  ['+08:00', '上海'], ['+09:00', '东京'], ['+05:30', '新德里'], ['+00:00', '协调世界时'],
  ['-03:00', '布宜诺斯艾利斯'], ['-10:00', '檀香山'],
]

export function DateTimeTzPicker() {
  const [day, setDay] = useState('2026-12-28')
  const [time, setTime] = useState('09:30')
  const [offset, setOffset] = useState(zones[0][0])
  // 始终用明确的固定偏移解析墙上时间，避免依赖运行机器所在的时区。
  const instant = Date.parse(day + 'T' + time + offset)
  const utc = day && time && Number.isFinite(instant) ? new Date(instant).toISOString() : ''
  return <div className="w8f">
    <div className="w8f-row">
      <label className="w8f-field">发布日期<input type="date" value={day} min="0001-01-01" max="9999-12-31"
        onChange={e => setDay(e.currentTarget.value)} /></label>
      <label className="w8f-field">当地时间<input type="time" value={time}
        onChange={e => setTime(e.currentTarget.value)} /></label>
    </div>
    <label className="w8f-field">时区（固定偏移）
      <select value={offset} onChange={e => setOffset(e.currentTarget.value)}>
        {zones.map(([zone, city]) => <option key={zone} value={zone}>{city} · UTC{zone}</option>)}
      </select>
    </label>
    <output className="w8f-band" aria-live="polite"><strong>UTC</strong>
      {utc ? <time dateTime={utc}>{utc.split('T')[0]} {utc.split('T')[1].slice(0, 5)}</time> : '请补全日期和时间'}
    </output>
  </div>
}

const step = 5

export function SliderDualBounds() {
  const [low, setLow] = useState(20)
  const [high, setHigh] = useState(80)

  function slider(label: string, value: number, min: number, max: number, update: (n: number) => void) {
    function change(n: number) {
      update(Math.min(max, Math.max(min, Math.round(n / step) * step)))
    }
    return <div className="w8f-row">
      <strong>{label} {value}</strong>
      <button type="button" aria-label={'降低' + label} disabled={value <= min} onClick={() => change(value - step)}>−</button>
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value}
        onChange={e => change(Number(e.currentTarget.value))} />
      <button type="button" aria-label={'提高' + label} disabled={value >= max} onClick={() => change(value + step)}>+</button>
    </div>
  }

  return <div className="w8f">
    <div className="w8f-band"><strong>评分区间</strong><output aria-live="polite">{low} 至 {high} 分</output></div>
    {slider('最小值', low, 0, high, setLow)}
    {slider('最大值', high, low, 100, setHigh)}
    <span className="w8f-note">每次调整 {step} 分</span>
  </div>
}

const segments = [['全部', 24], ['待审', 6], ['已发布', 18]] as const

export function SegmentedPillSwitch() {
  const [current, setCurrent] = useState(0)
  const group = useRef<HTMLDivElement>(null)

  function move(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = segments.length
    let next: number
    switch (e.key) {
      case 'ArrowLeft': next = (index + count - 1) % count; break
      case 'ArrowRight': next = (index + 1) % count; break
      case 'Home': next = 0; break
      case 'End': next = count - 1; break
      default: return
    }
    e.preventDefault()
    setCurrent(next)
    group.current?.querySelectorAll('button')[next]?.focus()
  }

  return <div className="w8f">
    <strong>稿件状态</strong>
    <div className="w8f-pills" ref={group} role="group" aria-label="筛选稿件">
      {segments.map(([label, count], i) => <button key={label} type="button" aria-pressed={i === current}
        tabIndex={i === current ? 0 : -1} onClick={() => setCurrent(i)} onKeyDown={e => move(e, i)}>
        {label} <span>{count}</span>
      </button>)}
    </div>
    <span role="status">{segments[current][0]} · {segments[current][1]} 篇稿件</span>
  </div>
}
