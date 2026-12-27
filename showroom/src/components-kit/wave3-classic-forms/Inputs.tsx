import { useId, useRef, useState } from 'react'
import { Minus, Plus, X } from 'lucide-react'

const length = 6

export function OtpInput() {
  const [digits, setDigits] = useState<string[]>(Array(length).fill(''))
  const cells = useRef<(HTMLInputElement | null)[]>([])
  function focus(index: number) {
    const cell = cells.current[Math.max(0, Math.min(length - 1, index))]
    cell?.focus()
    cell?.select()
  }

  function enter(index: number, raw: string) {
    const value = raw.replace(/\D/g, '').slice(0, length)
    if (raw && !value) return
    const start = value.length === length ? 0 : index
    const next = digits.slice()
    if (!value) next[start] = ''
    for (let i = 0; i < value.length && start + i < length; i++) next[start + i] = value[i]
    setDigits(next)
    focus(start + value.length)
  }

  return <div className="w3f">
    <strong>输入 6 位验证码</strong>
    <div className="w3f-otp" role="group" aria-label="验证码">
      {digits.map((digit, index) =>
        <input key={index} ref={node => { cells.current[index] = node }} type="text" inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'} value={digit} aria-label={'第 ' + (index + 1) + ' 位'}
          onFocus={e => e.currentTarget.select()} onClick={e => e.currentTarget.select()}
          onChange={e => enter(index, e.currentTarget.value)}
          onPaste={e => {
            e.preventDefault()
            const text = e.clipboardData.getData('text')
            if (text) enter(index, text)
          }}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Backspace') enter(digit ? index : Math.max(0, index - 1), '')
            else if (e.key === 'ArrowLeft') focus(index - 1)
            else if (e.key === 'ArrowRight') focus(index + 1)
            else return
            e.preventDefault()
          }} />)}
    </div>
    <span role="status">{digits.every(Boolean) ? '已填满 6 位' : '可直接粘贴整串数字'}</span>
  </div>
}

const limit = 5
export function TagInput() {
  const [tags, setTags] = useState(['城市', '建筑'])
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [hint, setHint] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const status = useId()

  function reset(message: string) {
    setDraft('')
    setEditing(null)
    setHint(message)
  }
  function remove(tag: string) {
    setTags(tags.filter(t => t !== tag))
    if (editing === tag) reset('')
    setHint('已移除「' + tag + '」')
    input.current?.focus()
  }
  function save() {
    const value = draft.trim()
    if (!value) return
    if (tags.some(t => t !== editing && t.toLowerCase() === value.toLowerCase())) {
      setHint('标签已存在')
      return
    }
    if (!editing && tags.length >= limit) {
      setHint('已达上限，请先移除一个标签')
      return
    }
    setTags(editing ? tags.map(t => t === editing ? value : t) : [...tags, value])
    reset(editing ? '已更新标签' : '已添加「' + value + '」')
  }

  return <div className="w3f">
    <div className="w3f-row w3f-between"><strong>文稿标签</strong><span>{tags.length} / {limit}</span></div>
    <div className="w3f-row w3f-tags">
      {tags.map(tag => <span key={tag} className="w3f-chip">
        <button type="button" aria-label={'编辑 ' + tag} aria-pressed={editing === tag} onClick={() => {
          setEditing(tag)
          setDraft(tag)
          setHint('按 Enter 保存，Esc 取消')
          input.current?.focus()
        }}>{tag}</button>
        <button type="button" aria-label={'移除 ' + tag} onClick={() => remove(tag)}><X aria-hidden="true" /></button>
      </span>)}
      <input ref={input} aria-label={editing ? '编辑标签' : '新增标签'} placeholder="输入标签" aria-describedby={status}
        value={draft} onChange={e => { setDraft(e.currentTarget.value); setHint('') }}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing) return
          if (['Enter', ',', '，'].includes(e.key)) save()
          else if (e.key === 'Escape' && editing) reset('已取消编辑')
          else if (e.key === 'Backspace' && !draft && !editing && tags.length) remove(tags[tags.length - 1])
          else return
          e.preventDefault()
        }} />
    </div>
    <span id={status} role="status">{hint || (editing ? '按 Enter 保存，Esc 取消' : '回车或逗号添加，点击标签编辑')}</span>
  </div>
}

const min = 1
const max = 50
const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n)))
const steps: Record<string, number> = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }

export function NumberStepper() {
  const id = useId()
  const [draft, setDraft] = useState('5')
  const value = clamp(Number(draft))
  const step = (delta: number) => setDraft(String(clamp(value + delta)))

  return <div className="w3f">
    <label htmlFor={id}>印刷份数</label>
    <div className="w3f-row w3f-step">
      <button type="button" aria-label="减少一份" disabled={value === min} onClick={() => step(-1)}><Minus aria-hidden="true" /></button>
      <input id={id} aria-label="印刷份数" type="number" min={min} max={max} step={1} value={draft}
        onChange={e => setDraft(e.currentTarget.value)} onBlur={() => step(0)}
        onKeyDown={e => {
          if (Object.hasOwn(steps, e.key)) step(steps[e.key])
          else if (e.key === 'Enter') step(0)
          else return
          e.preventDefault()
        }} />
      <button type="button" aria-label="增加一份" disabled={value === max} onClick={() => step(1)}><Plus aria-hidden="true" /></button>
    </div>
    <span role="status">{min}–{max} 份 · PageUp / PageDown 每次调整 10 份</span>
  </div>
}
