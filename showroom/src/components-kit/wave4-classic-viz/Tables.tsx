import { useId, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'

const logs = [
  { time: '16:32', actor: '林一', level: '常规', title: '发布专题', detail: '《潮汐手记》第 12 期已上线。' },
  { time: '15:48', actor: '周宁', level: '警告', title: '撤回图集', detail: '图注待核实，已退回编辑。' },
  { time: '14:06', actor: '周宁', level: '常规', title: '更新封面', detail: '封面从初稿替换为校色版。' },
  { time: '09:24', actor: '陈可', level: '常规', title: '导入素材', detail: '本期共导入 16 张照片。' },
]

export function AuditLogList() {
  const id = useId()
  const [actor, setActor] = useState('')
  const [level, setLevel] = useState('')
  const [expanded, setExpanded] = useState<string[]>([])
  const filtered = logs.filter(log => (!actor || actor === log.actor) && (!level || level === log.level))
  return <section className="w4-viz" aria-label="操作审计日志">
    <div className="v-row"><strong>12 月 16 日</strong><output>共 {filtered.length} 条记录</output></div>
    <div className="v-group">
      <label>操作者<select value={actor} aria-label="操作者" onChange={e => setActor(e.currentTarget.value)}>
        <option value="">全部人员</option>
        {[...new Set(logs.map(log => log.actor))].map(name => <option key={name}>{name}</option>)}
      </select></label>
      <label>级别<select value={level} aria-label="级别" onChange={e => setLevel(e.currentTarget.value)}>
        <option value="">全部级别</option>
        <option>常规</option><option>警告</option>
      </select></label>
    </div>
    <ul>
      {filtered.map(({ time, actor, level, title, detail }) => {
        const open = expanded.includes(time)
        const rowId = id + time
        return <li key={time}>
          <button type="button" className="v-entry" aria-expanded={open} aria-controls={rowId}
            onClick={() => setExpanded(prev => open ? prev.filter(t => t !== time) : [...prev, time])}>
            <time dateTime={'2026-12-16T' + time}>{time}</time>
            <span>{actor} · {title}</span>
            <span className="v-badge" data-tone={level === '警告' ? 'warning' : 'info'}>{level}</span>
            <span aria-hidden="true">{open ? '−' : '+'}</span>
          </button>
          <p id={rowId} hidden={!open}>{detail}</p>
        </li>
      })}
    </ul>
    {!filtered.length && <p role="status">没有符合条件的记录</p>}
  </section>
}

const columns = ['图文', '音频', '视频', '合计']
const rows = [
  { name: '自然', counts: [18, 6, 8] },
  { name: '人文', counts: [24, 9, 3] },
  { name: '城市', counts: [12, 4, 11] },
].map(row => ({ ...row, counts: [...row.counts, row.counts.reduce((a, b) => a + b, 0)] }))
const totals = columns.map((_, col) => rows.reduce((sum, row) => sum + row.counts[col], 0))

export function PivotSummaryTable() {
  const [sort, setSort] = useState({ col: 3, descending: true })
  const [cell, setCell] = useState<{ name: string, col: number, value: number }>()
  const sorted = [...rows].sort((a, b) => (a.counts[sort.col] - b.counts[sort.col]) * (sort.descending ? -1 : 1))
  return <section className="w4-viz" aria-label="栏目汇总">
    <div className="v-row"><strong>栏目发稿量</strong><small>单位 · 篇</small></div>
    <div className="v-scroll" role="region" aria-label="各栏目发稿量" tabIndex={0}>
      <table>
        <thead><tr><th scope="col">栏目</th>
          {columns.map((name, col) => <th key={name} scope="col" data-lit={cell?.col === col}
            aria-sort={sort.col === col ? (sort.descending ? 'descending' : 'ascending') : undefined}>
            <button type="button" onClick={() => setSort({ col, descending: sort.col !== col || !sort.descending })}>
              {name}{sort.col !== col ? <ArrowUpDown aria-hidden /> : sort.descending
                ? <ArrowDown aria-hidden /> : <ArrowUp aria-hidden />}
            </button>
          </th>)}
        </tr></thead>
        <tbody>{sorted.map(({ name, counts }) => <tr key={name} data-lit={cell?.name === name}>
          <th scope="row">{name}</th>
          {counts.map((value, col) => <td key={col} data-lit={cell?.col === col}>
            <button type="button" aria-label={name + ' ' + columns[col] + ' ' + value}
              aria-pressed={cell?.name === name && cell.col === col}
              onClick={() => setCell({ name, col, value })}>{value}</button>
          </td>)}
        </tr>)}</tbody>
        <tfoot><tr><th scope="row">合计</th>
          {totals.map((value, i) => <td key={i} data-lit={cell?.col === i}>{value}</td>)}
        </tr></tfoot>
      </table>
    </div>
    <output>{cell ? cell.name + ' · ' + columns[cell.col] + ' ' + cell.value + ' 篇' : '点击列头排序，选择数值查看对应行列'}</output>
  </section>
}
