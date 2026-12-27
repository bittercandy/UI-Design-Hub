import { useState } from 'react'
import { Copy, Search } from 'lucide-react'

const lines = [
  'const projects = ["沿岸漫步", "海岸线", "潮汐手册"]',
  '',
  'function findProject(query: string) {',
  '  return projects.filter(title => title.includes(query.trim()))',
  '}',
]

export async function copySample() {
  try {
    await navigator.clipboard.writeText(lines.join('\n'))
    return '代码已复制'
  } catch {
    return '复制失败，请选中代码手动复制。'
  }
}

export function CopyCodeBlock() {
  const [numbers, setNumbers] = useState(true)
  const [wrap, setWrap] = useState(false)
  const [message, setMessage] = useState('')
  const copying = message === '复制中…'
  return <div className="w4a">
    <div className="w4a-row">
      <strong>TypeScript</strong>
      <button type="button" aria-pressed={numbers} onClick={() => setNumbers(!numbers)}>行号</button>
      <button type="button" aria-pressed={wrap} onClick={() => setWrap(!wrap)}>自动换行</button>
      <button type="button" className="w4a-end" disabled={copying} onClick={async () => {
        setMessage('复制中…')
        setMessage(await copySample())
      }}><Copy aria-hidden="true" />复制</button>
    </div>
    <pre aria-label="示例代码" tabIndex={0} data-wrap={wrap}><code>{lines.map((line, i) =>
      <span className="w4a-line" key={i}>
        {numbers && <span aria-hidden="true">{i + 1}</span>}
        <span>{line + (i < lines.length - 1 ? '\n' : '')}</span>
      </span>)}</code></pre>
    <span role="status" aria-live="polite">{message}</span>
  </div>
}

const shortcuts = [
  { group: '导航', actions: [
    { name: '快速查找', keys: ['⌘', 'K'] }, { name: '切换侧栏', keys: ['⌘', 'B'] },
  ] },
  { group: '编辑', actions: [
    { name: '保存文稿', keys: ['⌘', 'S'] }, { name: '另存为', keys: ['⌘', 'Shift', 'S'] },
  ] },
]

export function KeyboardShortcutBar() {
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState('')
  const keyword = query.trim().toLowerCase()
  const groups = shortcuts.map(({ group, actions }) => ({
    group, actions: actions.filter(({ name, keys }) =>
      [group, name, ...keys].join(' ').toLowerCase().includes(keyword)),
  })).filter(({ actions }) => actions.length)

  return <div className="w4a">
    <label className="w4a-row"><Search aria-hidden="true" />
      <input type="search" aria-label="过滤快捷键" placeholder="搜索操作或按键" value={query}
        onChange={e => { setQuery(e.currentTarget.value); setMessage('') }} />
    </label>
    {groups.map(({ group, actions }) =>
      <div className="w4a-row" key={group} role="group" aria-label={group}>
        <strong>{group}</strong>
        {actions.map(({ name, keys }) =>
          <button type="button" key={name} onClick={() => setMessage('已模拟触发：' + name)}>
            {name}{keys.map(key => <kbd key={key}>{key}</kbd>)}
          </button>)}
      </div>)}
    <span role="status">{groups.length ? message || '点击操作模拟快捷键' : '没有匹配的快捷键'}</span>
  </div>
}
