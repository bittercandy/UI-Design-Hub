import { useRef, useState } from 'react'

const views = [128, 164, 146, 212, 184, 245, 228]
const weekdays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const points = views.map((count, i) => ({
  x: 24 + 48 * i, y: 112 - count * .4, label: weekdays[i] + ' · ' + count + ' 次阅读',
}))

export function SparklineBar() {
  const [bars, setBars] = useState(false)
  const [active, setActive] = useState(points.length - 1)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  return <section className="w4-viz" aria-label="本周阅读趋势">
    <div className="v-row">
      <strong>本周阅读趋势</strong>
      <div className="v-group">
        {['折线', '柱状'].map((name, i) => <button key={name} type="button" aria-pressed={bars === !!i}
          onClick={() => setBars(!!i)}>{name}</button>)}
      </div>
    </div>
    <output aria-live="polite" className="v-value">{points[active].label}</output>
    <div className="v-plot">
      <svg viewBox="0 0 336 116" aria-hidden="true">
        {[32, 72, 112].map(y => <line key={y} x1="0" x2="336" y1={y} y2={y} stroke="var(--border)" />)}
        {bars ? points.map(({ x, y }, i) =>
          <rect key={x} x={x - 13} y={y} width="26" height={112 - y} rx="3"
            fill={i === active ? 'var(--primary)' : 'var(--chart-2)'} />)
          : <>
            <polyline fill="none" stroke="var(--chart-1)" strokeWidth="2.5" strokeLinejoin="round"
              points={points.map(p => p.x + ',' + p.y).join(' ')} />
            {points.map(({ x, y }, i) => <circle key={x} cx={x} cy={y} r={i === active ? 6 : 3}
              stroke="var(--primary)" strokeWidth="2" fill={i === active ? 'var(--primary)' : 'var(--card)'} />)}
          </>}
      </svg>
      <div className="v-days">
        {points.map(({ label }, i) => <button type="button" key={label} aria-label={label}
          ref={node => { buttons.current[i] = node }}
          aria-pressed={i === active} tabIndex={i === active ? 0 : -1}
          onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onClick={() => setActive(i)}
          onKeyDown={event => {
            const end = points.length - 1
            const next = event.key === 'ArrowLeft' ? Math.max(0, i - 1)
              : event.key === 'ArrowRight' ? Math.min(end, i + 1)
              : event.key === 'Home' ? 0 : event.key === 'End' ? end : undefined
            if (next === undefined) return
            event.preventDefault()
            setActive(next)
            buttons.current[next]?.focus()
          }}>{weekdays[i]}</button>)}
      </div>
    </div>
  </section>
}

const storage = [
  { name: '影像', size: 96 }, { name: '音频', size: 48 }, { name: '文档', size: 16 },
]
const capacity = 200
const used = storage.reduce((sum, part) => sum + part.size, 0)
const segments = [...storage, { name: '可用', size: capacity - used }]

export function SegmentedProgress() {
  const [active, setActive] = useState(0)
  const current = segments[active]
  const controls = (i: number) => ({
    'aria-pressed': active === i,
    onMouseEnter: () => setActive(i), onFocus: () => setActive(i), onClick: () => setActive(i),
  })
  return <section className="w4-viz" aria-label="存储空间分配">
    <div className="v-row"><strong>素材库</strong><span>已用 {used} GB / 共 {capacity} GB</span></div>
    <div className="v-segments" role="group" aria-label="容量占比">
      {segments.map(({ name, size }, i) => <button type="button" key={name} {...controls(i)}
        aria-label={name + '占比 ' + size / capacity * 100 + '%'} style={{ width: size / capacity * 100 + '%' }}
        data-part={i} />)}
    </div>
    <div className="v-group" role="group" aria-label="分类图例">
      {segments.map(({ name, size }, i) => <button type="button" key={name} {...controls(i)}>
        <i data-part={i} />{name} {size} GB</button>)}
    </div>
    <output aria-live="polite">{current.name} · {current.size} GB，占总量 {current.size / capacity * 100}%</output>
  </section>
}

const metrics = [
  { label: '初审', goal: 80, values: [92, 72] },
  { label: '复核', goal: 60, values: [48, 60] },
]

export function ComparisonMeter() {
  const [week, setWeek] = useState(0)
  return <section className="w4-viz" aria-label="稿件处理进度">
    <div className="v-row">
      <strong>审稿达成率</strong>
      <div className="v-group">{['本周', '上周'].map((name, i) =>
        <button type="button" key={name} aria-pressed={i === week} onClick={() => setWeek(i)}>{name}</button>)}</div>
    </div>
    <div className="v-stack" aria-live="polite">
      {metrics.map(({ label, goal, values }) => {
        const value = values[week]
        const rate = Math.round(value / goal * 100)
        const diff = value - goal
        const status = diff > 0 ? '超额 ' + diff + ' 篇' : diff < 0 ? '落后 ' + -diff + ' 篇' : '已达标'
        return <div key={label} className="v-metric">
          <div className="v-row"><strong>{label} · {rate}%</strong>
            <span className="v-badge" data-tone={diff < 0 ? 'warning' : 'success'}>{status}</span></div>
          <div className="v-track" role="meter" aria-label={label + '达成率'} aria-valuemin={0}
            aria-valuemax={125} aria-valuenow={rate} aria-valuetext={rate + '%，' + status}>
            <i style={{ width: rate / 125 * 100 + '%' }} />
          </div>
          <small>实际 {value} 篇 · 目标 {goal} 篇</small>
        </div>
      })}
    </div>
    <small>竖线标记目标 100% · 满刻度 125%</small>
  </section>
}
