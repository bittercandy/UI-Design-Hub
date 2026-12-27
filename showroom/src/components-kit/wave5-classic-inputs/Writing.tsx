import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Bold, Heading2, Link2, List, Quote } from 'lucide-react'

function useDraft(initial: string) {
  const [text, setText] = useState(initial)
  const field = useRef<HTMLTextAreaElement>(null)
  const pending = useRef<[number, number] | null>(null)
  useLayoutEffect(() => {
    if (!field.current || !pending.current) return
    field.current.focus()
    field.current.setSelectionRange(...pending.current)
    pending.current = null
  })
  function replace(start: number, end: number, value: string, from = value.length, to = from) {
    pending.current = [start + from, start + to]
    setText(text.slice(0, start) + value + text.slice(end))
  }
  return { field, text, setText, replace }
}

// 只解析工具栏生成的行首标记、加粗和 HTTP(S) 链接。用户内容始终作为文本节点。
function inline(line: string) {
  const parts: ReactNode[] = []
  let plain = ''
  let last = 0
  for (const match of line.matchAll(/\*\*([^*]+)\*\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g)) {
    const prefix = line.slice(last, match.index)
    parts.push(prefix, match[1] ? <strong key={match.index}>{match[1]}</strong>
      : <a key={match.index} href={match[3]} rel="noopener noreferrer" target="_blank">{match[2]}</a>)
    plain += prefix + (match[1] ?? match[2])
    last = match.index + match[0].length
  }
  parts.push(line.slice(last))
  return { parts, plain: plain + line.slice(last) }
}

export function preview(text: string) {
  const blocks: ReactNode[] = []
  let list: ReactNode[] = []
  let count = 0
  function flush() {
    if (list.length) blocks.push(<ul key={'list' + blocks.length}>{list}</ul>)
    list = []
  }
  text.split('\n').forEach((line, i) => {
    const marker = line.match(/^(## |- |> )/)?.[0] ?? ''
    const { parts, plain } = inline(line.slice(marker.length))
    count += [...plain.replace(/\s/g, '')].length
    if (marker === '- ') list.push(<li key={i}>{parts}</li>)
    else {
      flush()
      blocks.push(marker === '## ' ? <h2 key={i}>{parts}</h2>
        : marker === '> ' ? <blockquote key={i}>{parts}</blockquote> : <p key={i}>{parts}</p>)
    }
  })
  flush()
  return { blocks, count }
}

const tools = [
  { label: '标题', mark: '## ', icon: Heading2 },
  { label: '加粗', mark: '**', icon: Bold },
  { label: '列表', mark: '- ', icon: List },
  { label: '引用', mark: '> ', icon: Quote },
  { label: '链接', mark: '[', icon: Link2 },
]

export function RichTextToolbar() {
  const { text, field, setText, replace } = useDraft('## 海边来信\n今天的海风很轻。')
  const [reading, setReading] = useState(false)
  const { blocks, count } = preview(text)

  function format(mark: string, label: string) {
    const start = field.current?.selectionStart ?? 0
    const end = field.current?.selectionEnd ?? start
    const selected = text.slice(start, end) || label
    if (mark === '[') {
      const prefix = '[' + selected + ']('
      replace(start, end, prefix + 'https://)', prefix.length + 8)
    } else if (mark === '**') {
      replace(start, end, mark + selected + mark, 2, 2 + selected.length)
    } else {
      const from = text.slice(0, start).lastIndexOf('\n') + 1
      const next = text.indexOf('\n', Math.max(start, end - 1))
      const to = next < 0 ? text.length : next
      const lines = text.slice(from, to).split('\n')
      const remove = lines.every(line => line.startsWith(mark))
      const value = lines.map(line => (remove ? '' : mark) + line.replace(/^(## |- |> )/, '')).join('\n')
      replace(from, to, value, remove ? 0 : mark.length, value.length)
    }
  }

  return <div className="w5i">
    <div className="w5i-row" role="group" aria-label="文本格式">
      {tools.map(({ label, mark, icon: Icon }) =>
        <button type="button" key={label} aria-label={label} title={label} disabled={reading}
          onMouseDown={e => e.preventDefault()} onClick={() => format(mark, label)}>
          <Icon aria-hidden="true" />
        </button>)}
      <button className="w5i-end" type="button" onClick={() => setReading(!reading)}>{reading ? '编辑' : '预览'}</button>
    </div>
    {reading ? <article className="w5i-preview" aria-label="内容预览">{blocks}</article>
      : <textarea ref={field} rows={5} aria-label="编辑正文" value={text} onChange={e => setText(e.currentTarget.value)} />}
    <output>{count} 字</output>
  </div>
}

const people = ['林晓', '陈舟', '林澜', '周宁']
const topics = ['设计', '设计评审', '排期', '发布']
const token = /([@#])([\p{L}\p{N}_-]*)$/u

export function MentionTextarea() {
  const { field, text, setText, replace } = useDraft('')
  const [caret, setCaret] = useState<number | null>(null)
  const [index, setIndex] = useState(0)
  const id = useId()
  const match = caret === null ? null : token.exec(text.slice(0, caret))
  const options = match ? (match[1] === '@' ? people : topics).filter(s => s.includes(match[2])) : []
  const current = index % (options.length || 1)
  const names = Array.from(text.matchAll(/@([\p{L}\p{N}_-]+)/gu), m => m[1])
  const count = new Set(names.filter(name => people.includes(name))).size

  function track(node: HTMLTextAreaElement) {
    setCaret(node.selectionStart === node.selectionEnd ? node.selectionStart : null)
    setIndex(0)
  }

  function insert(name: string) {
    if (!match || caret === null) return
    replace(match.index, caret, match[1] + name + ' ')
    setCaret(null)
  }

  return <div className="w5i">
    <textarea rows={4} ref={field} aria-label="留言" placeholder="输入 @ 提及成员，或用 # 添加标签" value={text}
      aria-autocomplete="list" aria-controls={options.length ? id : undefined}
      aria-activedescendant={options.length ? id + '-' + current : undefined}
      onChange={e => { setText(e.currentTarget.value); track(e.currentTarget) }}
      onClick={e => track(e.currentTarget)} onBlur={() => setCaret(null)}
      onKeyUp={e => {
        if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) track(e.currentTarget)
      }}
      onKeyDown={e => {
        if (e.nativeEvent.isComposing || !match) return
        if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          setCaret(null)
        } else if (options.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
          e.preventDefault()
          setIndex((current + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length)
        } else if (options.length && e.key === 'Enter') {
          e.preventDefault()
          insert(options[current])
        }
      }} />
    {match && (options.length ? <ul id={id} className="w5i-list" role="listbox" aria-label={match[1] === '@' ? '成员' : '标签'}>
      {options.map((name, i) => <li key={name} id={id + '-' + i} role="option" aria-selected={current === i}
        onMouseDown={e => e.preventDefault()} onClick={() => insert(name)}>{match[1]}{name}</li>)}
    </ul> : <span role="status">无匹配结果</span>)}
    <output>已提及 {count} 人</output>
  </div>
}
