import { useRef, useState } from 'react'

// 每 1 美元对应的示例单位数，切换基准时直接计算交叉汇率。
const currencies = [
  { code: 'USD', name: '美元', rate: 1 },
  { code: 'CNY', name: '人民币', rate: 7.2 },
  { code: 'EUR', name: '欧元', rate: 0.92 },
  { code: 'JPY', name: '日元', rate: 150 },
]

export function MultiCurrencySwitcher() {
  const [base, setBase] = useState(currencies[0])
  const [amount, setAmount] = useState('100')
  const [digits, setDigits] = useState(2)
  const valid = amount !== '' && Number(amount) >= 0 && Number(amount) <= 1e12
  const format = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits })
  return <section className="w5-ops" aria-label="多币种换算">
    <div className="ops-row"><strong>金额换算</strong><small>离线示例汇率</small></div>
    <div className="ops-group">
      <label>基准<select aria-label="基准币种" value={base.code} onChange={event =>
        setBase(currencies.find(c => c.code === event.currentTarget.value)!)}>
        {currencies.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
      </select></label>
      <label>金额<input aria-label="金额" type="number" inputMode="decimal" min="0" max={1e12}
        step="any" value={amount} aria-invalid={!valid} onChange={event => setAmount(event.currentTarget.value)} /></label>
    </div>
    <div className="ops-group"><small>小数位</small>{[0, 2, 4].map(n =>
      <button type="button" key={n} aria-pressed={digits === n} onClick={() => setDigits(n)}>{n} 位</button>)}</div>
    {!valid && <output>请输入 0 至 1 万亿之间的金额。</output>}
    <table className="ops-rates" aria-live="polite">
      <thead><tr><th scope="col">币种</th><th scope="col">每 1 {base.code}</th><th scope="col">换算结果</th></tr></thead>
      <tbody>{currencies.filter(c => c !== base).map(c => <tr key={c.code}>
        <th scope="row">{c.code} <small>{c.name}</small></th>
        <td>{(c.rate / base.rate).toFixed(4)}</td>
        <td>{valid ? format.format(Number(amount) * c.rate / base.rate) : '—'}</td>
      </tr>)}</tbody>
    </table>
  </section>
}

const incidents = new Map([
  [12, { minutes: 8, event: '队列积压，扩容后恢复' }],
  [38, { minutes: 42, event: '网关中断，已切换备用节点' }],
  [71, { minutes: 5, event: '缓存超时，重启后恢复' }],
])
const days = Array.from({ length: 90 }, (_, i) => {
  const date = new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(5, 10)
  const incident = incidents.get(i)
  const downtime = incident?.minutes ?? 0
  const health = downtime === 0 ? '正常' : downtime < 15 ? '降级' : '中断'
  const percent = (100 * (1 - downtime / 1440)).toFixed(2)
  const detail = incident ? ' · ' + incident.event + ' · ' + downtime + ' 分钟' : ''
  return { date, health, downtime, label: date + ' · ' + health + ' · ' + percent + '%' + detail }
})
const lost = days.reduce((sum, day) => sum + day.downtime, 0)
const average = (100 * (1 - lost / (days.length * 1440))).toFixed(3)

export function SlaUptimeStrip() {
  const [current, select] = useState(days.length - 1)
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  return <section className="w5-ops" aria-label="SLA 服务可用率">
    <div className="ops-row"><strong>90 天平均可用率</strong><strong className="ops-average">{average}%</strong></div>
    <small>2026 年第一季度样例 · 累计不可用 {lost} 分钟</small>
    <div className="ops-strip" role="group" aria-label="每日健康状态">
      {days.map(({ date, health, label }, i) => <button key={date} type="button"
        data-health={health} aria-label={label} aria-pressed={current === i} tabIndex={current === i ? 0 : -1}
        ref={node => { refs.current[i] = node }}
        onClick={() => select(i)} onFocus={() => select(i)}
        onKeyDown={event => {
          const end = days.length - 1
          const target = event.key === 'ArrowLeft' ? Math.max(0, i - 1)
            : event.key === 'ArrowRight' ? Math.min(end, i + 1)
            : event.key === 'Home' ? 0 : event.key === 'End' ? end : undefined
          if (target === undefined) return
          event.preventDefault()
          select(target)
          refs.current[target]?.focus()
        }} />)}
    </div>
    <div className="ops-row">
      <div className="ops-group">{['正常', '降级', '中断'].map(text =>
        <small key={text}><i data-health={text} />{text}</small>)}</div>
      <small>← → 逐日查看</small>
    </div>
    <output aria-live="polite">{days[current].label}</output>
  </section>
}
