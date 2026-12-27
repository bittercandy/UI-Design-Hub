import { useRef, useState } from 'react'

const reports = [
  { name: '东港运量日报', period: '今天', type: '运量' },
  { name: '北岸时效日报', period: '今天', type: '时效' },
  { name: '南湖成本月报', period: '本月', type: '成本' },
  { name: '西山运量月报', period: '本月', type: '运量' },
]
const topics = ['运量', '时效', '成本']

export function FilterChipsBar() {
  const [period, setPeriod] = useState('全部')
  const [types, setTypes] = useState<string[]>([])
  const count = Number(period !== '全部') + types.length
  const matches = reports.filter(report => (period === '全部' || report.period === period)
    && (!types.length || types.includes(report.type)))

  return <section className="w6-data" aria-label="快捷筛选">
    <div className="wd-row">
      <strong>已选 {count} 项</strong>
      <button type="button" disabled={!count} onClick={() => { setPeriod('全部'); setTypes([]) }}>清空筛选</button>
    </div>
    <div className="wd-chips" role="group" aria-label="周期单选">
      <small>周期</small>
      {['全部', '今天', '本月'].map(p => <button type="button" key={p} aria-pressed={period === p}
        onClick={() => setPeriod(p)}>{p}</button>)}
    </div>
    <div className="wd-chips" role="group" aria-label="主题多选">
      <small>主题</small>
      {topics.map(t => <button key={t} type="button" aria-pressed={types.includes(t)}
        onClick={() => setTypes(types.includes(t) ? types.filter(topic => topic !== t) : [...types, t])}>
        {types.includes(t) && <span aria-hidden="true">✓ </span>}{t}
      </button>)}
    </div>
    <output>{matches.length} 份报告 · {matches.map(r => r.name).join('、') || '请放宽筛选条件'}</output>
  </section>
}

const metrics = [
  { label: '派件量', unit: '件', year: 2400, values: [2140, 2310, 2260, 2590, 2460, 2550, 2760] },
  { label: '准点率', unit: '%', year: 96, values: [94, 98, 97, 95, 97, 99, 99] },
  { label: '中转时长', unit: '分', year: 40, values: [42, 39, 43, 40, 36, 38, 35] },
  { label: '单票成本', unit: '元', year: 5, values: [5.1, 4.9, 4.6, 4.8, 4.7, 4.5, 4.6] },
]

export function StatSparklineGrid() {
  const [focus, setFocus] = useState(0)
  const current = metrics[focus]
  return <section className="w6-data" aria-label="近七日运营指标">
    <div className="wd-metrics">
      {metrics.map(({ label, unit, year, values }, i) => {
        const last = values.at(-1)!
        const change = (last / year - 1) * 100
        const low = Math.min(...values)
        const range = Math.max(...values) - low || 1
        const points = values.map((v, day) => day * 20 + ',' + (30 - (v - low) * 26 / range))
        return <button type="button" key={label} aria-pressed={focus === i} onClick={() => setFocus(i)}>
          <span>{label}</span>
          <strong>{last}<small>{unit}</small></strong>
          <span className="wd-delta">同比 {change >= 0 ? '+' : '−'}{Math.abs(change).toFixed(1)}%</span>
          <svg viewBox="0 0 120 34" role="img" aria-label={label + '近七日（' + unit + '）' + values.join('、')}>
            <polyline fill="none" points={points.join(' ')} strokeWidth="2.5" strokeLinejoin="round" />
          </svg>
        </button>
      })}
    </div>
    <output>{current.label} · 去年同期 {current.year}{current.unit} · 近七日均值 {
      (current.values.reduce((sum, v) => sum + v, 0) / current.values.length).toFixed(1)
    }{current.unit}</output>
  </section>
}

export function EmptyFilteredBanner() {
  const search = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('跨境订单')
  const matches = reports.filter(r => r.name.includes(query.trim()))
  return <section className="w6-data" aria-label="查找报告">
    <label className="wd-search">报告名称
      <input ref={search} type="search" value={query} onChange={e => setQuery(e.currentTarget.value)} />
    </label>
    <div className="wd-banner">
      <strong role="status">{matches.length ? '找到 ' + matches.length + ' 份报告' : '没有匹配“' + query + '”的报告'}</strong>
      {matches.length > 0
        ? <ul>{matches.map(r => <li key={r.name}>{r.name}</li>)}</ul>
        : <div className="wd-chips">
          <small>试试</small>
          {topics.map(t => <button type="button" key={t} onClick={() => {
            setQuery(t)
            search.current?.focus()
          }}>{t}</button>)}
        </div>}
    </div>
  </section>
}
