import { useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'

const chapters = ['卷首语', '沿河步道', '旧车站', '市集', '街角书店', '夜航', '后记']

export function TransferList() {
  const [included, setIncluded] = useState(['卷首语', '后记'])
  const [checked, setChecked] = useState<string[]>([])
  const [queries, setQueries] = useState(['', ''])
  const [message, setMessage] = useState('')

  function column(side: 0 | 1) {
    const label = side ? '已选' : '待选'
    const items = chapters.filter(name => included.includes(name) === Boolean(side))
    const visible = items.filter(name => name.includes(queries[side].trim()))
    const selected = visible.filter(name => checked.includes(name))
    const all = visible.length > 0 && selected.length === visible.length

    function toggle(names: string[], remove: boolean) {
      const rest = checked.filter(name => !names.includes(name))
      setChecked(remove ? rest : [...rest, ...names])
      setMessage('')
    }
    function move() {
      setIncluded(side ? included.filter(name => !selected.includes(name)) : [...included, ...selected])
      setChecked(checked.filter(name => !selected.includes(name)))
      setMessage((side ? '已移出 ' : '已加入 ') + selected.length + ' 篇，')
      // 显示刚移入的条目，保留来源栏的筛选。
      setQueries(side ? ['', queries[1]] : [queries[0], ''])
    }

    return <div className="w3f-column" role="group" aria-label={label + '文稿'}>
      <strong>{label} · {items.length}</strong>
      <input type="search" aria-label={'搜索' + label} placeholder="搜索篇名" value={queries[side]}
        onChange={e => {
          const next = queries.slice()
          next[side] = e.currentTarget.value
          setQueries(next)
          setMessage('')
        }} />
      <label><input type="checkbox" aria-label={'全选' + label} checked={all} disabled={!visible.length}
        ref={node => { if (node) node.indeterminate = selected.length > 0 && !all }}
        onChange={() => toggle(visible, all)} />全选 {selected.length}/{visible.length}</label>
      <div className="w3f-list">
        {visible.map(name => <label key={name}>
          <input type="checkbox" aria-label={name} checked={checked.includes(name)}
            onChange={() => toggle([name], checked.includes(name))} />{name}
        </label>)}
        {!visible.length && <span>{items.length ? '未找到文稿' : '暂无文稿'}</span>}
      </div>
      <button type="button" aria-label={side ? '移出已选' : '加入已选'} disabled={!selected.length} onClick={move}>
        {side ? <><ArrowLeft aria-hidden="true" />移出</> : <>加入<ArrowRight aria-hidden="true" /></>}
      </button>
    </div>
  }

  return <div className="w3f">
    <div className="w3f-transfer">{column(0)}{column(1)}</div>
    <span role="status" aria-live="polite" aria-atomic="true">
      {message}待选 {chapters.length - included.length} 篇 · 已选 {included.length} 篇，共勾选 {checked.length} 篇
    </span>
  </div>
}
