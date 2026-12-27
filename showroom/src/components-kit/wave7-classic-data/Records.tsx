import { useId, useLayoutEffect, useRef, useState } from 'react'

const stages = ['待排版', '校对中', '已付印']
const moves = [
  { key: 'ArrowUp', label: '上移', dx: 0, dy: -1 },
  { key: 'ArrowDown', label: '下移', dx: 0, dy: 1 },
  { key: 'ArrowLeft', label: '移到左列', dx: -1, dy: 0 },
  { key: 'ArrowRight', label: '移到右列', dx: 1, dy: 0 },
]

export function SortableKanbanList() {
  const hint = useId()
  const [lanes, setLanes] = useState([['海岸线', '灯塔志'], ['港口图'], []])
  const [active, setActive] = useState('海岸线')
  const [message, setMessage] = useState('')
  const cards = useRef(new Map<string, HTMLButtonElement>())
  const pending = useRef<string | null>(null)
  const column = lanes.findIndex(lane => lane.includes(active))
  const row = lanes[column].indexOf(active)

  // 跨列时卡片会重新挂载，等新列的 ref 就绪再恢复焦点。
  useLayoutEffect(() => {
    if (pending.current) cards.current.get(pending.current)?.focus()
    pending.current = null
  }, [lanes])

  function canMove({ dx, dy }: typeof moves[number]) {
    return Boolean(lanes[column + dx]) && (dx !== 0 || Boolean(lanes[column][row + dy]))
  }

  function move(direction: typeof moves[number]) {
    if (!canMove(direction)) return
    const next = lanes.map(lane => [...lane])
    const dest = column + direction.dx
    next[column].splice(row, 1)
    const at = direction.dx ? next[dest].length : row + direction.dy
    next[dest].splice(at, 0, active)
    pending.current = active
    setLanes(next)
    setMessage(active + '，' + stages[dest] + '，第 ' + (at + 1) + ' 项，共 ' + next[dest].length + ' 项')
  }

  function select(title: string) {
    if (active !== title) {
      setActive(title)
      setMessage('')
    }
  }

  return <section className="w7d" aria-label="印前看板">
    <div className="w7d-row"><strong>印前排程</strong><small id={hint}>上下排序，左右换列</small></div>
    <div className="w7d-board">
      {lanes.map((lane, i) => <div key={stages[i]}>
        <div className="w7d-row"><b>{stages[i]}</b><small>{lane.length}</small></div>
        <ol aria-label={stages[i]}>
          {lane.map(title => <li key={title}>
            <button type="button" aria-pressed={active === title} aria-describedby={hint}
              ref={node => { if (node) cards.current.set(title, node); else cards.current.delete(title) }}
              onFocus={() => select(title)} onClick={() => select(title)}
              onKeyDown={event => {
                const direction = moves.find(m => m.key === event.key)
                if (!direction) return
                event.preventDefault()
                event.stopPropagation()
                move(direction)
              }}>{title}</button>
          </li>)}
        </ol>
        {!lane.length && <small className="w7d-empty">暂无稿件</small>}
      </div>)}
    </div>
    <div className="w7d-group" role="group" aria-label={'移动' + active}>
      {moves.map(m => <button type="button" key={m.key} disabled={!canMove(m)}
        onClick={() => move(m)}>{m.label}</button>)}
    </div>
    <output aria-live="polite" aria-atomic="true">{message || '已选' + active}</output>
  </section>
}

const revisions = [
  { name: '卷首语', before: 2, after: 2 },
  { name: '海岸线', before: 8, after: 12 },
  { name: '灯塔志', before: null, after: 6 },
  { name: '旧航道', before: 10, after: null },
  { name: '港口图', before: 4, after: 2 },
].map(r => ({ ...r, change: r.before === null ? '新增' : r.after === null ? '删减'
  : r.before === r.after ? '未变' : '变更' }))
const headings = { name: '篇目', before: '初稿', after: '终稿', change: '差异' }
type Column = keyof typeof headings
const collator = new Intl.Collator('zh-CN', { numeric: true })

export function DiffComparisonTable() {
  const [onlyDiff, setOnlyDiff] = useState(false)
  const [sort, setSort] = useState<{ key: Column, asc: boolean }>({ key: 'before', asc: true })
  const rows = revisions.filter(r => !onlyDiff || r.change !== '未变').sort((a, b) => {
    const x = a[sort.key], y = b[sort.key]
    if (x === null || y === null) return Number(x === null) - Number(y === null)
    return collator.compare(String(x), String(y)) * (sort.asc ? 1 : -1)
  })

  return <section className="w7d" aria-label="双版本差异对比">
    <div className="w7d-row">
      <strong>篇幅对照 · 页</strong>
      <label><input type="checkbox" checked={onlyDiff} onChange={() => setOnlyDiff(!onlyDiff)} />仅看差异</label>
    </div>
    <div className="w7d-scroll" role="region" aria-label="篇幅明细" tabIndex={0}>
      <table aria-label="初稿与终稿页数">
        <thead><tr>{(Object.keys(headings) as Column[]).map(key =>
          <th key={key} scope="col" aria-sort={key !== sort.key ? undefined : sort.asc ? 'ascending' : 'descending'}>
            <button type="button" onClick={() => setSort({ key, asc: key !== sort.key || !sort.asc })}>
              {headings[key]}<span aria-hidden="true">{key !== sort.key ? '' : sort.asc ? ' ↑' : ' ↓'}</span>
            </button>
          </th>)}</tr></thead>
        <tbody>{rows.map(r => <tr key={r.name}>
          <th scope="row">{r.name}</th>
          <td>{r.before === null ? '—' : r.change === '未变' ? r.before : <del>{r.before}</del>}</td>
          <td>{r.after === null ? '—' : r.change === '未变' ? r.after : <ins>{r.after}</ins>}</td>
          <td><span className="w7d-mark" data-change={r.change}>{r.change}</span></td>
        </tr>)}</tbody>
      </table>
    </div>
    <output aria-live="polite">显示 {rows.length} / {revisions.length} 篇</output>
  </section>
}
