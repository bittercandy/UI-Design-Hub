import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'

const otpLength = 6

export function InputField() {
  const id = useId()
  const [name, setName] = useState('')
  const [edited, setEdited] = useState(false)
  const [search, setSearch] = useState('')
  const [digits, setDigits] = useState<string[]>(() => Array(otpLength).fill(''))
  const inputs = useRef<(HTMLInputElement | null)[]>([])
  const invalid = edited && name.trim().length < 2

  function move(index: number) {
    inputs.current[Math.min(otpLength - 1, Math.max(0, index))]?.select()
  }

  // 保留前导零。整串自动填充或粘贴从首格开始，短串从当前格开始。
  function enter(index: number, value: string) {
    const numbers = value.replace(/\D/g, '').slice(0, otpLength)
    if (value && !numbers) return
    const start = numbers.length === otpLength ? 0 : index
    const next = digits.slice()
    if (!numbers) next[start] = ''
    else next.splice(start, numbers.length, ...numbers)
    setDigits(next.slice(0, otpLength))
    if (numbers) move(start + numbers.length)
  }

  return <div className="cb-kit">
    <div className="cb-fields">
      <label>文稿名称
        <input type="text" value={name} placeholder="例：设计周报" required
          aria-invalid={invalid} aria-describedby={id + '-help'}
          onBlur={() => setEdited(true)} onChange={event => {
            setName(event.currentTarget.value)
            setEdited(true)
          }} />
      </label>
      <label>搜索文稿
        <span className="cb-control">
          <Search aria-hidden="true" />
          <input type="search" value={search} placeholder="输入关键词"
            onChange={event => setSearch(event.currentTarget.value)} />
        </span>
      </label>
    </div>
    <p className="cb-note" role="status" id={id + '-help'} data-invalid={invalid}>
      {invalid ? '名称太短，请输入至少 2 个字符。' : edited ? '名称格式正确' : '文稿名称至少 2 个字符。'}
    </p>
    <fieldset aria-describedby={id + '-otp'}>
      <legend>6 位验证码</legend>
      <div className="cb-otp">
        {digits.map((digit, index) =>
          <input key={index} ref={node => { inputs.current[index] = node }}
            aria-label={`验证码第 ${index + 1} 位`} inputMode="numeric" type="text"
            autoComplete={index === 0 ? 'one-time-code' : 'off'} maxLength={index === 0 ? otpLength : 1}
            value={digit} onFocus={event => event.currentTarget.select()}
            onChange={event => enter(index, event.currentTarget.value)}
            onPaste={event => {
              event.preventDefault()
              enter(index, event.clipboardData.getData('text'))
            }}
            onKeyDown={event => {
              if (event.nativeEvent.isComposing || event.metaKey || event.ctrlKey || event.altKey) return
              switch (event.key) {
                case 'ArrowLeft': move(index - 1); break
                case 'ArrowRight': move(index + 1); break
                case 'Backspace': {
                  const target = digit ? index : Math.max(0, index - 1)
                  enter(target, '')
                  move(target)
                  break
                }
                default:
                  if (!/^\d$/.test(event.key)) return
                  enter(index, event.key)
              }
              event.preventDefault()
            }} />)}
      </div>
      <p role="status" className="cb-note" id={id + '-otp'}>
        {digits.every(Boolean) ? '验证码已填满' : '可粘贴整组数字，使用左右键换位。'}
      </p>
    </fieldset>
  </div>
}

const types = [
  { label: '研究报告', spelling: 'yanjiubaogao' },
  { label: '会议笔记', spelling: 'huiyibiji' },
  { label: '项目周报', spelling: 'xiangmuzhoubao' },
  { label: '设计规范', spelling: 'shejiguifan' },
]

export function SelectCombobox() {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [selected, setSelected] = useState('')
  const [query, setQuery] = useState('')
  const [active, setActive] = useState<number | null>(null)
  const open = active !== null
  const term = query.trim().toLowerCase()
  const matches = types.filter(item => item.label.includes(term) || item.spelling.includes(term))

  // 确认或取消后继续键入时，从新关键词开始，而非追加到已选值。
  useEffect(() => {
    if (!open && input.current === document.activeElement) input.current?.select()
  }, [open])

  function close() {
    setActive(null)
    setQuery('')
  }

  function choose(label: string) {
    setSelected(label)
    close()
  }

  return <div className="cb-kit">
    <label htmlFor={id}>文稿类型</label>
    <div className="cb-control">
      <input ref={input} type="text" id={id} role="combobox" autoComplete="off"
        aria-expanded={open} aria-autocomplete="list" aria-controls={id + '-list'}
        aria-activedescendant={open && matches[active] ? id + '-' + active : undefined}
        value={open ? query : selected} placeholder={selected || '按名称或拼音搜索'}
        onFocus={event => event.currentTarget.select()}
        onClick={() => { if (!open) setActive(0) }} onBlur={close}
        onChange={event => {
          setQuery(event.currentTarget.value)
          setActive(0)
        }}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) return
          const size = matches.length
          switch (event.key) {
            case 'ArrowDown': setActive(open && size ? (active + 1) % size : 0); break
            case 'ArrowUp': setActive(size ? ((active ?? 0) + size - 1) % size : 0); break
            case 'Home': if (!open) return; setActive(0); break
            case 'End': if (!open) return; setActive(Math.max(0, size - 1)); break
            case 'Enter':
              if (!open) return
              if (matches[active]) choose(matches[active].label)
              break
            case 'Escape':
              if (!open) return
              event.stopPropagation()
              close()
              break
            default: return
          }
          event.preventDefault()
        }} />
      <ChevronDown aria-hidden="true" />
      <div className="cb-panel" hidden={!open}>
        <div role="listbox" id={id + '-list'} aria-label="文稿类型">
          {matches.map(({ label }, index) =>
            <div role="option" key={label} id={id + '-' + index} aria-selected={label === selected}
              data-active={index === active} onMouseDown={event => event.preventDefault()}
              onClick={() => choose(label)}>
              {label}{label === selected && <Check aria-hidden="true" />}
            </div>)}
        </div>
        {!matches.length && <p className="cb-note" role="status">没有匹配的类型</p>}
      </div>
    </div>
    <p className="cb-note" role="status">{selected ? `已选择：${selected}` : '用上下键浏览，回车确认，Esc 取消。'}</p>
  </div>
}
