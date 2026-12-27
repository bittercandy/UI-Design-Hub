import { useId, useRef, useState } from 'react'

const articles = [
  { title: '配置 Webhook 重试', text: '投递失败后按指数退避，最多重试 5 次。' },
  { title: '轮换 API 密钥', text: '新旧密钥可并行使用 24 小时。' },
  { title: '导出审计日志', text: '按成员和日期筛选，导出为 CSV。' },
  { title: '限制 API 请求频率', text: '超出限额时返回 429 与重试时间。' },
]

const toWords = (query: string) => query.trim().split(/\s+/).filter(Boolean)
const pattern = (words: string[]) => new RegExp('(' + [...words].sort((a, b) => b.length - a.length)
  .map(word => word.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')).join('|') + ')', 'iu')

export function highlight(text: string, words: string[]) {
  // 带捕获组的 split 会把命中片段放在奇数位。
  if (!words.length) return text
  return text.split(pattern(words)).map((part, i) => i % 2 ? <mark key={i}>{part}</mark> : part)
}

export function search(query: string) {
  const tests = toWords(query).map(word => pattern([word]))
  return articles.filter(({ title, text }) => tests.every(test => test.test(title) || test.test(text)))
}

export function SearchHighlightList() {
  const [query, setQuery] = useState('API')
  const [index, setIndex] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const id = useId()
  const words = toWords(query)
  const results = search(query)

  function update(value: string) {
    setQuery(value)
    setIndex(0)
  }

  return <div className="w6c">
    <label>搜索帮助文档
      <input ref={input} type="text" role="combobox" aria-label="搜索帮助文档" autoComplete="off" value={query}
        aria-autocomplete="list" aria-expanded={results.length > 0} aria-controls={results.length ? id : undefined}
        aria-activedescendant={results.length ? id + index : undefined}
        onChange={e => update(e.currentTarget.value)}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Escape' && query) {
            e.preventDefault()
            e.stopPropagation()
            update('')
          } else if (results.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault()
            setIndex((index + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length)
          }
        }} />
    </label>
    {results.length ? <ul id={id} className="w6c-list" role="listbox" aria-label="搜索结果">
      {results.map(({ title, text }, i) => <li key={title} id={id + i} role="option" aria-selected={i === index}
        onMouseDown={e => e.preventDefault()} onClick={() => setIndex(i)}>
        <strong>{highlight(title, words)}</strong>
        <span>{highlight(text, words)}</span>
      </li>)}
    </ul> : <div className="w6c-panel">
      <p>没有同时包含“{words.join('”和“')}”的文档。</p>
      <button type="button" onClick={() => {
        update('')
        input.current?.focus()
      }}>清空搜索</button>
    </div>}
    <span role="status" className="w6c-note">
      {results.length ? results.length + ' 篇文档，已选中' + results[index].title : '0 篇文档'}
    </span>
  </div>
}
