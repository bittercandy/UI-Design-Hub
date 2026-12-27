import { useEffect, useId, useRef, useState } from 'react'
import { Check, Search, X } from 'lucide-react'

const tags = ['城市', '建筑', '摄影', '人文', '自然', '旅行']

export function Combobox() {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [selected, setSelected] = useState(['城市'])
  const [query, setQuery] = useState('')
  const [active, setActive] = useState<number | null>(null)
  const options = tags.filter(tag => tag.includes(query.trim()))
  const open = active !== null
  const current = open ? options[active] : undefined
  const optionId = (tag: string) => id + '-' + tags.indexOf(tag)
  const descendant = current && optionId(current)
  useEffect(() => {
    if (descendant) document.getElementById(descendant)?.scrollIntoView({ block: 'nearest' })
  }, [descendant])

  function toggle(tag: string) {
    setSelected(selected.includes(tag) ? selected.filter(t => t !== tag) : [...selected, tag])
    setQuery('')
    setActive(tags.indexOf(tag))
    input.current?.focus()
  }

  return <div className="w2c">
    <label htmlFor={id}>文稿标签</label>
    <div className="w2c-row w2c-tags">
      {selected.map(tag => <button type="button" key={tag} aria-label={'移除' + tag}
        onClick={() => {
          input.current?.focus()
          setSelected(selected.filter(t => t !== tag))
        }}>{tag}<X aria-hidden="true" /></button>)}
    </div>
    <div className="w2c-field">
      <Search aria-hidden="true" />
      <input ref={input} id={id} role="combobox" autoComplete="off" placeholder="搜索并添加标签"
        aria-autocomplete="list" aria-expanded={open} aria-controls={id + '-list'}
        aria-activedescendant={descendant} value={query}
        onFocus={() => setActive(0)} onClick={() => { if (!open) setActive(0) }}
        onBlur={() => setActive(null)}
        onChange={event => {
          setQuery(event.currentTarget.value)
          setActive(0)
        }}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing || event.ctrlKey || event.metaKey) return
          switch (event.key) {
            case 'ArrowDown':
              setActive(options.length ? ((active ?? -1) + 1) % options.length : 0)
              break
            case 'ArrowUp':
              setActive(options.length ? ((active ?? 0) + options.length - 1) % options.length : 0)
              break
            case 'Enter':
              if (!current) return
              toggle(current)
              break
            case 'Escape':
              if (!open) return
              event.stopPropagation()
              setActive(null)
              break
            case 'Backspace':
              if (query || !selected.length) return
              setSelected(selected.slice(0, -1))
              break
            default: return
          }
          event.preventDefault()
        }} />
      <div className="w2c-popup" hidden={!open}>
        <div role="listbox" id={id + '-list'} aria-label="可选标签" aria-multiselectable="true">
          {options.map(tag =>
            <div key={tag} role="option" id={optionId(tag)} aria-selected={selected.includes(tag)}
              data-active={tag === current} onMouseDown={event => event.preventDefault()}
              onClick={() => toggle(tag)}>
              {tag}{selected.includes(tag) && <Check aria-hidden="true" />}
            </div>)}
        </div>
        {!options.length && <span role="status">没有匹配的标签</span>}
      </div>
    </div>
    <span role="status">{selected.length ? '已选：' + selected.join('、') : '尚未选择标签'}</span>
  </div>
}
