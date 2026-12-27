import { useEffect, useId, useRef, useState } from 'react'

const routes = [
  { name: '东港线', trips: 18, volume: 860, owner: '林清', status: '在途', next: '东港码头' },
  { name: '北岸线', trips: 9, volume: 312, owner: '方遥', status: '待发', next: '北岸仓' },
  { name: '西山线', trips: 12, volume: 524, owner: '江禾', status: '在途', next: '山前站' },
  { name: '南湖线', trips: 24, volume: 1072, owner: '周越', status: '到达', next: '湖滨仓' },
]
const records = Array.from({ length: 100 }, (_, i) => ({
  number: i + 1, route: routes[i % routes.length], parcels: 12 + i * 7 % 51,
}))
const pageSize = 5

export function VirtualListWindow() {
  const viewport = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState(0)
  const [target, setTarget] = useState('50')
  const first = Math.floor(position)
  const end = Math.ceil(position) + pageSize
  const line = Number(target)
  const valid = Number.isInteger(line) && line >= 1 && line <= records.length

  function jump() {
    if (!valid || !viewport.current) return
    const start = Math.min(line - 1, records.length - pageSize)
    viewport.current.scrollTop = start * viewport.current.clientHeight / pageSize
    setPosition(start)
  }

  return <section className="w6-data" aria-label="运单视窗">
    <div className="wd-row">
      <strong>运单流水</strong>
      <output aria-live="polite">可见 {first + 1}–{end} / {records.length}</output>
    </div>
    <div className="wd-window" ref={viewport} tabIndex={0} role="region" aria-label="滚动查看运单"
      onScroll={({ currentTarget: el }) => {
        // 用实际窗口换算行号，保留上下两端只露出一部分的行。
        if (el.clientHeight) setPosition(Math.max(0, Math.min(records.length - pageSize,
          el.scrollTop * pageSize / el.clientHeight)))
      }}>
      <ol style={{ height: 'calc(var(--density-row) * ' + records.length + ')',
        paddingTop: 'calc(var(--density-row) * ' + first + ')' }}>
        {records.slice(first, end).map(({ number, route, parcels }) =>
          <li key={number} aria-posinset={number} aria-setsize={records.length}>
            <code>YD-{String(number).padStart(3, '0')}</code><span>{route.name}</span><b>{parcels} 件</b>
          </li>)}
      </ol>
    </div>
    <div className="wd-group">
      <label>行号 <input type="number" min={1} max={records.length} value={target} aria-invalid={!valid}
        onChange={e => setTarget(e.currentTarget.value)}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); jump() } }} /></label>
      <button type="button" disabled={!valid} onClick={jump}>跳转</button>
      {!valid && <small>请输入 1–100 的整数</small>}
    </div>
  </section>
}

const columns = { name: '线路', trips: '班次', volume: '件数', owner: '调度员' }
type Column = keyof typeof columns
const keys = Object.keys(columns) as Column[]
const collator = new Intl.Collator('zh-CN', { numeric: true })

export function ColumnVisibilityTable() {
  const panel = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const picker = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [hidden, setHidden] = useState<Column[]>([])
  const [density, setDensity] = useState('标准')
  const [sort, setSort] = useState<{ key: Column, ascending: boolean }>({ key: 'volume', ascending: false })
  const visible = keys.filter(key => !hidden.includes(key))
  const rows = [...routes].sort((a, b) =>
    collator.compare(String(a[sort.key]), String(b[sort.key])) * (sort.ascending ? 1 : -1))

  useEffect(() => {
    if (!open) return
    function dismiss(event: Event) {
      if (!picker.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
    }
  }, [open])

  function toggle(key: Column) {
    if (hidden.includes(key)) setHidden(hidden.filter(k => k !== key))
    else if (visible.length > 1) {
      setHidden([...hidden, key])
      if (sort.key === key) setSort({ key: visible.find(k => k !== key)!, ascending: true })
    }
  }

  return <section className="w6-data" aria-label="线路报表">
    <div className="wd-row">
      <div className="wd-picker" ref={picker} onKeyDown={e => {
        if (open && e.key === 'Escape') {
          e.stopPropagation()
          setOpen(false)
          trigger.current?.focus()
        }
      }}>
        <button type="button" ref={trigger} aria-controls={panel} aria-expanded={open}
          onClick={() => setOpen(!open)}>显示列 · {visible.length}</button>
        <div id={panel} hidden={!open} role="group" aria-label="选择显示列">
          {keys.map(key => <label key={key}>
            <input type="checkbox" checked={!hidden.includes(key)}
              disabled={visible.length === 1 && visible.includes(key)} onChange={() => toggle(key)} />
            {columns[key]}
          </label>)}
        </div>
      </div>
      <div className="wd-group" role="group" aria-label="行密度">
        {['紧凑', '标准', '宽松'].map(d => <button key={d} type="button" aria-pressed={density === d}
          onClick={() => setDensity(d)}>{d}</button>)}
      </div>
    </div>
    <div className="wd-scroll">
      <table data-density={density} aria-label="今日线路运量">
        <thead><tr>{visible.map(key => <th scope="col" key={key}
          aria-sort={sort.key !== key ? undefined : sort.ascending ? 'ascending' : 'descending'}>
          <button type="button" aria-label={'按' + columns[key] + '排序'}
            onClick={() => setSort({ key, ascending: sort.key !== key || !sort.ascending })}>
            {columns[key]} <span aria-hidden="true">{sort.key !== key ? '' : sort.ascending ? '↑' : '↓'}</span>
          </button>
        </th>)}</tr></thead>
        <tbody>{rows.map(row => <tr key={row.name}>{visible.map(key =>
          <td key={key}>{row[key]}</td>)}</tr>)}</tbody>
      </table>
    </div>
  </section>
}

export function SplitPaneDrawer() {
  const panel = useId()
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const [active, setActive] = useState<number | null>(null)
  const route = active === null ? null : routes[active]

  function close() {
    if (active !== null) buttons.current[active]?.focus()
    setActive(null)
  }

  return <section className="w6-data" aria-label="线路详情工作区" onKeyDown={e => {
    if (e.key === 'Escape' && active !== null) {
      e.stopPropagation()
      close()
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      e.stopPropagation()
      const focused = buttons.current.indexOf(e.target as HTMLButtonElement)
      const from = focused >= 0 ? focused : active ?? 0
      const next = Math.max(0, Math.min(routes.length - 1, from + (e.key === 'ArrowDown' ? 1 : -1)))
      setActive(next)
      buttons.current[next]?.focus()
    }
  }}>
    <div className="wd-row"><strong>线路调度</strong><small>↑ ↓ 切行 · Esc 收起</small></div>
    <div className="wd-split">
      <div className="wd-list">
        {routes.map((item, i) => <button type="button" key={item.name} ref={el => { buttons.current[i] = el }}
          aria-expanded={active === i} aria-controls={panel} onClick={() => setActive(i)}>
          {item.name}<span>{item.status}</span>
        </button>)}
      </div>
      <div id={panel} hidden={!route} className="wd-detail" role="region" aria-label="线路详情">
        {route && <>
          <div aria-live="polite">
            <strong>{route.name} · {route.status}</strong>
            <p>{route.next}</p>
            <small>{route.owner} 调度 · {route.volume} 件</small>
          </div>
          <button type="button" onClick={close}>收起详情</button>
        </>}
      </div>
    </div>
  </section>
}
