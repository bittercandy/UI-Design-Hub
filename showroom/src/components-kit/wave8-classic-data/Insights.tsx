import { useId, useState } from 'react'

const periods = [
  { name: '本周', compare: '上周', metrics: [
    { name: '试读', value: 1260, previous: 1200, goal: 1200 },
    { name: '收藏', value: 360, previous: 400, goal: 380 },
    { name: '订阅', value: 144, previous: 120, goal: 140 },
  ] },
  { name: '本月', compare: '上月', metrics: [
    { name: '试读', value: 4560, previous: 4800, goal: 5000 },
    { name: '收藏', value: 1680, previous: 1500, goal: 1600 },
    { name: '订阅', value: 520, previous: 500, goal: 560 },
  ] },
]

export function KpiDeltaTickerRow() {
  const [period, setPeriod] = useState(periods[0])
  const reached = period.metrics.filter(m => m.value >= m.goal).length
  return <section className="w8d" aria-label="读者指标环比">
    <div className="w8d-row">
      <strong>读者增长 · 人</strong>
      <div role="group" aria-label="统计周期" className="w8d-group">
        {periods.map(p => <button type="button" key={p.name} aria-pressed={period === p}
          onClick={() => setPeriod(p)}>{p.name}</button>)}
      </div>
    </div>
    <dl className="w8d-kpi">
      {period.metrics.map(m => {
        const delta = (m.value - m.previous) * 100 / m.previous
        return <div key={m.name}>
          <dt>{m.name}</dt>
          <dd><strong>{m.value}</strong></dd>
          <dd data-tone={delta > 0 ? 'success' : 'destructive'}>{delta > 0 ? '+' : ''}{delta.toFixed(1)}%</dd>
          <dd>目标 {m.goal}</dd>
          <dd>{m.value >= m.goal ? '已达标' : '差 ' + (m.goal - m.value) + ' 人'}</dd>
        </div>
      })}
    </dl>
    <output aria-live="polite">{period.name}对比{period.compare} · {reached} / {period.metrics.length} 项达标</output>
  </section>
}

const stages = [
  { name: '访问', count: 2400, reasons: ['专题推荐 1500 人', '站内搜索 900 人'] },
  { name: '试读', count: 1440, reasons: ['未打开样章 720 人', '加载中退出 240 人'] },
  { name: '加入书架', count: 720, reasons: ['未读完样章 520 人', '读完未收藏 200 人'] },
  { name: '订阅', count: 540, reasons: ['暂缓订阅 150 人', '支付未完成 30 人'] },
]

export function FunnelStageBars() {
  const [selected, setSelected] = useState(1)
  const detailId = useId()
  const stage = stages[selected]
  return <section className="w8d" aria-label="读者转化漏斗">
    <div className="w8d-row"><strong>订阅路径</strong><small>转化与流失均相对上一步</small></div>
    <ol className="w8d-funnel">
      {stages.map((s, i) => {
        const previous = stages[Math.max(0, i - 1)].count
        return <li key={s.name}>
          <button type="button" aria-pressed={selected === i} aria-controls={detailId} onClick={() => setSelected(i)}>
            <span className="w8d-row"><b>{s.name}</b>{s.count} 人</span>
            <span className="w8d-track" aria-hidden="true">
              <span style={{ width: (100 * s.count / stages[0].count) + '%' }} />
            </span>
            <span className="w8d-row">
              <span>转化 {(100 * s.count / previous).toFixed(1)}%</span>
              <span>流失 {(100 * (previous - s.count) / previous).toFixed(1)}%</span>
            </span>
          </button>
        </li>
      })}
    </ol>
    <output id={detailId} aria-live="polite">
      <b>{stage.name} · {selected ? '流失原因' : '来源分布'}</b><br />{stage.reasons.join('，')}
    </output>
  </section>
}

const quotas = [
  { name: 'CPU', used: 6, max: 12, unit: '核', warn: 70, critical: 90, advice: '保留当前 12 核，暂不扩容。' },
  { name: '存储', used: 840, max: 1000, unit: 'GB', warn: 80, critical: 95, advice: '先归档旧版样张，仍不足时增加 250 GB。' },
  { name: 'API 调用', used: 9600, max: 10000, unit: '次', warn: 75, critical: 90, advice: '将日配额提高到 15000 次，合并重复请求。' },
]

export function ResourceQuotaMeters() {
  const [advice, setAdvice] = useState(false)
  return <section className="w8d" aria-label="资源配额">
    <div className="w8d-row">
      <strong>工作室用量</strong>
      <button type="button" aria-pressed={advice} onClick={() => setAdvice(v => !v)}>扩容建议</button>
    </div>
    {quotas.map(q => {
      const percent = q.used * 100 / q.max
      const critical = percent >= q.critical
      const warn = percent >= q.warn
      const status = critical ? '告警' : warn ? '预警' : '正常'
      return <div className="w8d-quota" key={q.name}>
        <div className="w8d-row">
          <b>{q.name}</b>
          <span>{q.used} / {q.max} {q.unit}</span>
          <span data-tone={critical ? 'destructive' : warn ? 'warning' : 'success'}>{percent}% · {status}</span>
        </div>
        <meter min={0} max={100} value={percent} low={q.warn} high={q.critical} optimum={0}
          aria-label={q.name} aria-valuetext={percent + '%，' + status}>{percent}%</meter>
        <small>{advice ? q.advice : '预警 ' + q.warn + '% · 告警 ' + q.critical + '%'}</small>
      </div>
    })}
  </section>
}
