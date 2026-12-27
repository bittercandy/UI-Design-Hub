import { useId, useLayoutEffect, useRef, useState } from 'react'

const manuscripts = [
  { title: '海岸线', kind: '纪实', stage: '校对中', issue: '春季刊' },
  { title: '灯塔志', kind: '访谈', stage: '待排版', issue: '夏季刊' },
  { title: '港口图', kind: '地图', stage: '校对中', issue: '夏季刊' },
  { title: '旧航道', kind: '纪实', stage: '已付印', issue: '春季刊' },
]
const dimensions = { stage: '进度', kind: '栏目', issue: '刊期' }
type Dimension = keyof typeof dimensions
const keys = Object.keys(dimensions) as Dimension[]
const options = (key: Dimension) => [...new Set(manuscripts.map(m => m[key]))]
const toggle = (items: string[], name: string) =>
  items.includes(name) ? items.filter(item => item !== name) : [...items, name]

export function PivotFilterDrawer() {
  const prefix = useId()
  const [expanded, setExpanded] = useState<string[]>(['stage'])
  const [filters, setFilters] = useState<Record<Dimension, string[]>>({ stage: [], kind: [], issue: [] })
  const count = keys.reduce((n, key) => n + filters[key].length, 0)
  const matches = manuscripts.filter(m => keys.every(key => !filters[key].length || filters[key].includes(m[key])))
  return <section className="w7d" aria-label="稿件透视筛选">
    <div className="w7d-row">
      <strong>透视筛选 · 已选 {count} 项</strong>
      <button type="button" disabled={!count} onClick={() => setFilters({ stage: [], kind: [], issue: [] })}>重置</button>
    </div>
    {keys.map(key => {
      const open = expanded.includes(key)
      const id = prefix + key
      return <div key={key}>
        <button type="button" className="w7d-row w7d-disclosure" aria-controls={id} aria-expanded={open}
          onClick={() => setExpanded(toggle(expanded, key))}>
          {dimensions[key]} · {filters[key].length}<span aria-hidden="true">{open ? '−' : '+'}</span>
        </button>
        <div className="w7d-group w7d-options" role="group" aria-label={dimensions[key]} hidden={!open} id={id}>
          {options(key).map(name => <label key={name}>
            <input type="checkbox" checked={filters[key].includes(name)}
              onChange={() => setFilters({ ...filters, [key]: toggle(filters[key], name) })} />{name}
          </label>)}
        </div>
      </div>
    })}
    <output aria-live="polite">匹配 {matches.length} 篇 · {matches.map(m => m.title).join('、') || '请放宽筛选条件'}</output>
  </section>
}

export function BatchActionBar() {
  const [items, setItems] = useState(manuscripts)
  const [selected, setSelected] = useState<string[]>([])
  const [report, setReport] = useState('')
  const selectAll = useRef<HTMLInputElement>(null)
  const summary = useRef<HTMLOutputElement>(null)
  const count = selected.length
  const all = count > 0 && count === items.length
  const chosen = items.filter(m => selected.includes(m.title))
  const csv = ['篇目,栏目,进度,刊期', ...chosen.map(m => [m.title, m.kind, m.stage, m.issue].join(','))].join('\r\n')

  function select(titles: string[]) {
    setSelected(titles)
    setReport('')
  }

  function finish(archive: boolean) {
    if (archive) setItems(items.filter(m => !selected.includes(m.title)))
    setSelected([])
    setReport(archive ? '已归档 ' + count + ' 篇' : '已取消选择')
    if (archive && all) summary.current?.focus()
    else selectAll.current?.focus()
  }

  return <section className="w7d" aria-label="批量处理稿件">
    <div className="w7d-row">
      <label><input type="checkbox" checked={all} disabled={!items.length}
        ref={node => {
          selectAll.current = node
          if (node) node.indeterminate = Boolean(count && !all)
        }}
        onChange={() => select(all ? [] : items.map(m => m.title))} />全选</label>
      <button type="button" disabled={!items.length}
        onClick={() => select(items.filter(m => !selected.includes(m.title)).map(m => m.title))}>反选</button>
    </div>
    <div className="w7d-list">
      {items.map(m => <label key={m.title}>
        <input type="checkbox" checked={selected.includes(m.title)}
          onChange={() => select(toggle(selected, m.title))} />{m.title}<small>{m.issue}</small>
      </label>)}
      {!items.length && <small>所有稿件均已归档</small>}
    </div>
    <output tabIndex={-1} ref={summary} aria-live="polite" aria-atomic="true">
      {report && report + ' · '}已选 {count} / {items.length} 篇
    </output>
    {count > 0 && <div className="w7d-group w7d-bar" role="group" aria-label="批量操作">
      <b>{count} 篇</b>
      <a download="稿件.csv" href={'data:text/csv;charset=utf-8,' + encodeURIComponent('\uFEFF' + csv)}
        onClick={() => setReport('已请求导出 ' + count + ' 篇')}>导出</a>
      <button type="button" onClick={() => finish(true)}>归档</button>
      <button type="button" onClick={() => finish(false)}>取消选择</button>
    </div>}
  </section>
}

const presets = [
  { name: '全部稿件', stage: '', issue: '' },
  { name: '春季校样', stage: '校对中', issue: '春季刊' },
  { name: '待排版', stage: '待排版', issue: '' },
]
type Mode = '另存为' | '重命名' | '删除'

export function SavedViewsSwitcher() {
  const [views, setViews] = useState(presets)
  const [current, setCurrent] = useState(presets[0])
  const [stage, setStage] = useState('')
  const [issue, setIssue] = useState('')
  const [mode, setMode] = useState<Mode | null>(null)
  const [name, setName] = useState('')
  const [notice, setNotice] = useState('')
  const trigger = useRef<HTMLButtonElement | null>(null)
  const saveAs = useRef<HTMLButtonElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const errorId = useId()
  const trimmed = name.trim()
  const duplicate = views.some(v => v.name === trimmed && !(mode === '重命名' && current === v))
  const error = !trimmed ? '请输入视图名称' : duplicate ? '视图名称已存在' : ''
  const filtered = manuscripts.filter(m => (!stage || m.stage === stage) && (!issue || m.issue === issue))
  const changed = current.stage !== stage || current.issue !== issue

  useLayoutEffect(() => {
    if (mode === '删除') cancel.current?.focus()
    else if (mode) field.current?.focus()
    else if (trigger.current?.disabled) saveAs.current?.focus()
    else trigger.current?.focus()
  }, [mode])

  function load(view: typeof current) {
    setCurrent(view)
    setStage(view.stage)
    setIssue(view.issue)
    setNotice('')
  }

  function submit() {
    if (mode === '删除') {
      const rest = views.filter(v => v !== current)
      if (!rest.length) return
      setViews(rest)
      load(rest[0])
      setNotice('已删除「' + current.name + '」')
    } else {
      if (error) return
      // 改名只改已保存快照的标题，未另存的筛选仍留在编辑区。
      const view = mode === '另存为' ? { name: trimmed, stage, issue } : { ...current, name: trimmed }
      setViews(mode === '另存为' ? [...views, view] : views.map(v => v === current ? view : v))
      setCurrent(view)
      setNotice('已保存「' + trimmed + '」')
    }
    setMode(null)
  }

  return <section className="w7d" aria-label="已保存视图">
    <div className="w7d-group" role="group" aria-label="切换视图">
      {views.map(v => <button type="button" key={v.name} disabled={!!mode}
        aria-pressed={current === v} onClick={() => load(v)}>{v.name}</button>)}
    </div>
    <div className="w7d-group">
      {(['stage', 'issue'] as const).map(key => <label key={key}>{dimensions[key]}
        <select value={key === 'stage' ? stage : issue} disabled={!!mode}
          onChange={e => {
            if (key === 'stage') setStage(e.currentTarget.value)
            else setIssue(e.currentTarget.value)
            setNotice('')
          }}>
          <option value="">全部</option>
          {options(key).map(value => <option key={value}>{value}</option>)}
        </select>
      </label>)}
    </div>
    <output aria-live="polite">
      {notice && notice + ' · '}{changed && '筛选已修改 · '}共 {filtered.length} 篇
      <br />{filtered.map(m => m.title).join('、') || '无匹配稿件'}
    </output>
    <div className="w7d-group">
      {(['另存为', '重命名', '删除'] as const).map(action =>
        <button type="button" key={action} ref={action === '另存为' ? saveAs : undefined}
          disabled={!!mode || (action === '删除' && views.length === 1)}
          onClick={e => {
            trigger.current = e.currentTarget
            setMode(action)
            setName(action === '重命名' ? current.name : '')
            setNotice('')
          }}>{action}</button>)}
    </div>
    {mode && <form className="w7d-group w7d-edit" aria-label={mode + '视图'}
      onSubmit={e => { e.preventDefault(); submit() }}
      onKeyDown={e => {
        if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          setMode(null)
        }
      }}>
      {mode === '删除' ? <span role="alert">删除「{current.name}」视图？</span> : <>
        <label>视图名称<input ref={field} value={name} maxLength={24} aria-invalid={!!error}
          aria-describedby={errorId} onChange={e => setName(e.currentTarget.value)} /></label>
        <small id={errorId} aria-live="polite">{error}</small>
      </>}
      <button type="button" ref={cancel} onClick={() => setMode(null)}>取消</button>
      <button type="submit" disabled={mode !== '删除' && !!error}>{mode === '删除' ? '确认删除' : '保存'}</button>
    </form>}
  </section>
}
