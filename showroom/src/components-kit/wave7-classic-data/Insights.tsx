import { useId, useRef, useState } from 'react'

const sections = [
  { title: '纪实', group: '图文', pages: 36, ink: 1 },
  { title: '访谈', group: '图文', pages: 24, ink: 2 },
  { title: '地图', group: '图集', pages: 16, ink: 3 },
  { title: '摄影', group: '图集', pages: 24, ink: 4 },
]
const groups = ['图文', '图集']
const sum = (items: typeof sections) => items.reduce((n, item) => n + item.pages, 0)

export function TreemapSummaryGrid() {
  const [filter, setFilter] = useState('全部')
  const [selected, setSelected] = useState(sections[0])
  const visible = sections.filter(s => filter === '全部' || filter === s.group)
  const total = sum(visible)
  const percent = (pages: number) => Math.round(pages * 100 / total) + '%'

  return <section className="w7d" aria-label="篇幅占比矩阵">
    <div className="w7d-row">
      <strong>篇幅分布 · {total} 页</strong>
      <div className="w7d-group" role="group" aria-label="筛选类别">
        {['全部', ...groups].map(group => <button key={group} type="button" aria-pressed={filter === group}
          onClick={() => {
            setFilter(group)
            if (group !== '全部' && group !== selected.group) setSelected(sections.find(s => s.group === group)!)
          }}>{group}</button>)}
      </div>
    </div>
    {/* 列宽按类别总页数、列内高度按各篇页数分配，两个比例的乘积即总面积占比。 */}
    <div className="w7d-map">
      {groups.map(group => {
        const items = visible.filter(s => s.group === group)
        return items.length > 0 && <div key={group} style={{ flexGrow: sum(items) }}>
          {items.map(item => <button type="button" key={item.title} data-ink={item.ink}
            style={{ flexGrow: item.pages }} aria-pressed={selected === item}
            onFocus={() => setSelected(item)} onClick={() => setSelected(item)}>
            {item.title}<b>{percent(item.pages)}</b>
          </button>)}
        </div>
      })}
    </div>
    <output className="w7d-row" aria-live="polite">
      <b>{selected.group} · {selected.title}</b><span>{selected.pages} 页，占 {percent(selected.pages)}</span>
    </output>
  </section>
}

const metrics = [
  { title: '收稿', unit: '篇', week: [21, 20], month: [64, 80] },
  { title: '校对', unit: '页', week: [68, 80], month: [312, 300] },
  { title: '付印', unit: '册', week: [120, 200], month: [540, 800] },
]

export function MetricGoalTracker() {
  const [period, setPeriod] = useState<'week' | 'month'>('week')
  return <section className="w7d" aria-label="出版目标追踪">
    <div className="w7d-row"><strong>出版目标</strong>
      <div className="w7d-group" role="group" aria-label="统计周期">
        {(['week', 'month'] as const).map(key => <button key={key} type="button" aria-pressed={period === key}
          onClick={() => setPeriod(key)}>{key === 'week' ? '本周' : '本月'}</button>)}
      </div>
    </div>
    <div className="w7d-stack" aria-live="polite">
      {metrics.map(metric => {
        const [done, goal] = metric[period]
        const rate = done * 100 / goal
        const status = rate >= 100 ? '已达标' : rate >= 80 ? '接近目标' : '需跟进'
        const value = Math.min(100, rate)
        return <div key={metric.title}>
          <div className="w7d-row">
            <span><b>{metric.title}</b> {done} / {goal} {metric.unit}</span>
            <span>{status} <b>{rate}%</b></span>
          </div>
          <div className="w7d-track" role="progressbar" aria-label={metric.title}
            aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-valuetext={rate + '%，' + status}>
            <div data-ink={rate >= 100 ? 1 : rate >= 80 ? 2 : 3} style={{ width: value + '%' }} />
          </div>
        </div>
      })}
    </div>
    <small>完成 80% 起接近目标，100% 达标</small>
  </section>
}

// 2027 年 3 月 1 日是周一，四行分别对应连续四周。
const counts = [0, 3, 7, 2, 1, 0, 0, 2, 4, 5, 10, 8, 1, 0, 3, 2, 8, 6, 9, 0, 1, 6, 9, 12, 4, 7, 3, 0]
const levels = ['0', '1–2', '3–5', '6–8', '9+']
const weekdays = ['一', '二', '三', '四', '五', '六', '日']
const describeDay = (i: number) => '3 月 ' + (i + 1) + ' 日 周' + weekdays[i % 7] + ' · ' + counts[i] + ' 次'
const offsets = new Map([['ArrowLeft', -1], ['ArrowRight', 1], ['ArrowUp', -7], ['ArrowDown', 7]])

export function ActivityHeatmapStrip() {
  const hint = useId()
  const [day, setDay] = useState(0)
  const cells = useRef<(HTMLButtonElement | null)[]>([])
  return <section className="w7d" aria-label="四周编辑活跃度">
    <div className="w7d-row"><strong>编辑记录 · 2027.03</strong><output aria-live="polite">{describeDay(day)}</output></div>
    <div className="w7d-heat" role="group" aria-label="每日编辑次数" aria-describedby={hint}>
      {weekdays.map(d => <small key={d} aria-hidden="true">{d}</small>)}
      {counts.map((count, i) => <button key={i} type="button" ref={node => { cells.current[i] = node }}
        tabIndex={i === day ? 0 : -1} aria-label={describeDay(i)} aria-pressed={i === day}
        data-level={count >= 9 ? 4 : count >= 6 ? 3 : count >= 3 ? 2 : count > 0 ? 1 : 0}
        onFocus={() => setDay(i)} onClick={() => setDay(i)}
        onKeyDown={event => {
          const offset = offsets.get(event.key)
          if (!offset) return
          event.preventDefault()
          event.stopPropagation()
          const target = i + offset
          if (target < 0 || target >= counts.length) return
          setDay(target)
          cells.current[target]?.focus()
        }}>{i + 1}</button>)}
    </div>
    <div className="w7d-group" role="group" aria-label="每日次数图例">
      {levels.map((label, i) => <span key={label}><i data-level={i} aria-hidden="true" /> {label}</span>)}
    </div>
    <small id={hint}>左右逐日，上下逐周。图例从左到右按编辑次数递增。</small>
  </section>
}
