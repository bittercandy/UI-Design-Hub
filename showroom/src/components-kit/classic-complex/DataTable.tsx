import { useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'

const nodes = [
  { name: 'Atlas', region: '上海', status: '运行中', latency: 24 },
  { name: 'Beacon', region: '东京', status: '运行中', latency: 56 },
  { name: 'Cedar', region: '上海', status: '运行中', latency: 8 },
  { name: 'Delta', region: '新加坡', status: '需关注', latency: 132 },
]
const columns = { name: '集群', region: '区域', status: '状态', latency: 'P95 延迟' }
type Column = keyof typeof columns
type Sort = { column: Column; direction: 'ascending' | 'descending' }

export function nextSort(sort: Sort, column: Column): Sort {
  const reverse = sort.column === column && sort.direction === 'ascending'
  return { column, direction: reverse ? 'descending' : 'ascending' }
}

export function visibleNodes(query: string, { column, direction }: Sort) {
  const needle = query.trim().toLowerCase()
  return nodes.filter(row => Object.values(row).some(value => String(value).toLowerCase().includes(needle)))
    .sort((a, b) => {
      const x = a[column], y = b[column]
      const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'zh-CN')
      return direction === 'ascending' ? order : -order
    })
}

export function DataTable() {
  const [sort, setSort] = useState<Sort>({ column: 'latency', direction: 'ascending' })
  const [query, setQuery] = useState('')
  const [compact, setCompact] = useState(false)
  const rows = visibleNodes(query, sort)

  return <div className="cc-kit">
    <div className="cc-row">
      <input type="search" aria-label="筛选节点" placeholder="搜索集群、区域或状态" value={query}
        onChange={e => setQuery(e.target.value)} />
      <button type="button" aria-pressed={compact} onClick={() => setCompact(v => !v)}>紧凑行高</button>
    </div>
    <div className="cc-table" tabIndex={0} role="region" aria-label="服务集群">
      <table data-compact={compact} aria-label="节点延迟">
        <thead><tr>{(Object.keys(columns) as Column[]).map(column => {
          const direction = sort.column === column ? sort.direction : undefined
          const Icon = !direction ? ArrowUpDown : direction === 'ascending' ? ArrowUp : ArrowDown
          return <th key={column} scope="col" aria-sort={direction}>
            <button type="button" onClick={() => setSort(prev => nextSort(prev, column))}>
              {columns[column]} <Icon aria-hidden="true" size="1em" />
            </button>
          </th>
        })}</tr></thead>
        <tbody>
          {rows.map(row => <tr key={row.name}>
            <th scope="row">{row.name}</th><td>{row.region}</td><td>{row.status}</td><td>{row.latency} ms</td>
          </tr>)}
          {!rows.length && <tr><td colSpan={4}>没有匹配的节点</td></tr>}
        </tbody>
      </table>
    </div>
    <p role="status">{rows.length} 个节点 · 按{columns[sort.column]}{sort.direction === 'ascending' ? '升序' : '降序'}</p>
  </div>
}
