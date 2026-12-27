import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Search, X } from 'lucide-react'

const workspaces = ['设计部 · 上海', '设计部 · 杭州', '编辑部 · 上海', '编辑部 · 北京', '产品组 · 深圳']
const topics = ['访谈', '专栏', '摄影', '插画', '排版', '校对', '印刷', 'Web']

function useSuggestions() {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)

  function reset(expanded: boolean) {
    setOpen(expanded)
    setActive(-1)
  }

  function navigate(e: KeyboardEvent<HTMLInputElement>, items: string[], select: (value: string) => void) {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Escape' && open) {
      e.preventDefault()
      e.stopPropagation()
      reset(false)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setOpen(true)
      if (items.length) {
        const step = e.key === 'ArrowDown' ? 1 : -1
        const start = active < 0 && step < 0 ? 0 : active
        setActive((start + step + items.length) % items.length)
      }
    } else if (e.key === 'Enter' && open && items[active]) {
      e.preventDefault()
      select(items[active])
    }
  }

  const input = {
    role: 'combobox', 'aria-autocomplete': 'list' as const, 'aria-controls': id,
    'aria-expanded': open, 'aria-activedescendant': open && active >= 0 ? id + '-' + active : undefined,
    autoComplete: 'off', onBlur: () => reset(false),
  }

  function list(name: string, items: string[], select: (item: string) => void) {
    return <ul id={id} role="listbox" aria-label={name} hidden={!open}>
      {items.map((item, i) => <li key={item} id={id + '-' + i} role="option" aria-selected={active === i}
        onMouseDown={e => e.preventDefault()} onClick={() => select(item)}>{item}</li>)}
    </ul>
  }
  return { open, active, reset, input, navigate, list }
}

export function ComboboxAsyncSearch() {
  const menu = useSuggestions()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState('')
  const [results, setResults] = useState<string[] | null>(workspaces)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  function search(value: string) {
    clearTimeout(timer.current)
    setQuery(value)
    setSelected('')
    menu.reset(true)
    setResults(null)
    timer.current = setTimeout(() => {
      setResults(workspaces.filter(item => item.includes(value.trim())))
    }, 300)
  }

  function choose(value: string) {
    setSelected(value)
    setQuery(value)
    setResults(workspaces)
    menu.reset(false)
  }

  const items = results ?? []
  const status = !menu.open ? (selected ? '已选择 ' + selected : '按上下键浏览，回车选择')
    : results === null ? '正在加载工作区…' : items.length ? '找到 ' + items.length + ' 个工作区' : '无匹配结果'
  return <div className="w8f">
    <label className="w8f-field">所属工作区
      <span className="w8f-search"><Search size="1.2em" aria-hidden />
        <input {...menu.input} value={query} placeholder="搜索部门或城市" aria-busy={results === null}
          onFocus={() => menu.reset(true)} onClick={() => { if (!menu.open) menu.reset(true) }}
          onChange={e => search(e.currentTarget.value)} onKeyDown={e => menu.navigate(e, items, choose)} />
      </span>
    </label>
    {menu.list('工作区建议', items, choose)}
    <span role="status">{status}</span>
  </div>
}

export function InlineTagAutocomplete() {
  const menu = useSuggestions()
  const [tags, setTags] = useState(['摄影', '访谈'])
  const [draft, setDraft] = useState('')
  const [message, setMessage] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const value = draft.trim()
  const matches = topics.filter(topic => !tags.includes(topic) && topic.toLowerCase().includes(value.toLowerCase()))

  function add(tag: string) {
    if (!tag) return
    if (tags.some(t => t.toLowerCase() === tag.toLowerCase())) {
      setMessage('标签已存在 · ' + tag)
    } else {
      setTags([...tags, tag])
      setMessage('已添加 ' + tag)
      setDraft('')
    }
    field.current?.focus()
    menu.reset(false)
  }

  function remove(tag: string) {
    setTags(tags.filter(t => t !== tag))
    setMessage('已移除 ' + tag)
    field.current?.focus()
    menu.reset(false)
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Backspace' && !draft && tags.length) {
      e.preventDefault()
      remove(tags[tags.length - 1])
    } else if (e.key === 'Enter' && menu.active < 0 && value) {
      e.preventDefault()
      add(menu.open ? matches[0] ?? value : value)
    } else menu.navigate(e, matches, add)
  }

  return <div className="w8f">
    <strong>稿件标签 · {tags.length}</strong>
    <div className="w8f-row w8f-tags">
      {tags.map(tag => <button type="button" key={tag} aria-label={'移除 ' + tag}
        onClick={() => remove(tag)}>{tag}<X aria-hidden size="1em" /></button>)}
      <input {...menu.input} ref={field} aria-label="添加标签" placeholder="输入标签，回车添加" value={draft}
        onKeyDown={onKeyDown} onFocus={() => menu.reset(true)} onChange={e => {
          setDraft(e.currentTarget.value)
          setMessage('')
          menu.reset(true)
        }} />
    </div>
    {menu.list('标签建议', matches, add)}
    <span role="status">{message || (menu.open && !matches.length ? '回车添加新标签' : '输入框为空时，退格删除最后一个标签')}</span>
  </div>
}
