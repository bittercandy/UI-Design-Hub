import { useRef, useState, type ReactNode } from 'react'

type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

const issue: Json = {
  title: '潮汐手记', number: 12, published: true,
  stories: [{ title: '潮间带观察', 'cover.url': null }, { title: '灯塔守望者', pages: 6 }],
}

export function childPath(parent: string, key: string, array: boolean) {
  if (array) return parent + '[' + key + ']'
  return parent + (/^[a-zA-Z_$][\w$]*$/.test(key) ? '.' + key : '[' + JSON.stringify(key) + ']')
}

export function JsonTreeInspector() {
  const [open, setOpen] = useState(['$', '$.stories'])
  const [message, setMessage] = useState('选择任一节点复制 JSON 路径')
  const sequence = useRef(0)

  async function copy(path: string) {
    const request = ++sequence.current
    try {
      await navigator.clipboard.writeText(path)
      if (sequence.current === request) setMessage('已复制 ' + path)
    } catch {
      if (sequence.current === request) setMessage('请手动复制 ' + path)
    }
  }

  function node(name: string, value: Json, path: string): ReactNode {
    const container = value !== null && typeof value === 'object'
    const expanded = open.includes(path)
    const array = Array.isArray(value)
    const entries = container ? Object.entries(value) : []
    const kind = value === null ? 'null' : typeof value
    return <li key={path}>
      <div className="v-node">
        {container ? <button type="button" aria-expanded={expanded} aria-label={path}
          onClick={() => setOpen(prev => expanded ? prev.filter(item => item !== path) : [...prev, path])}>
          <span aria-hidden="true">{expanded ? '▾' : '▸'}</span>{name}
          <span>{array ? '[' + entries.length + ']' : '{' + entries.length + '}'}</span>
        </button> : <code>{name}: <span data-kind={kind}>{JSON.stringify(value)}</span></code>}
        <button type="button" aria-label={'复制路径 ' + path} title={path} onClick={() => copy(path)}>复制</button>
      </div>
      {container && expanded && <ul>{entries.map(([key, child]) =>
        node(array ? '[' + key + ']' : key, child, childPath(path, key, array)))}</ul>}
    </li>
  }

  return <section className="w4-viz" aria-label="JSON 结构检视器">
    <strong>issue.json</strong>
    <ul className="v-tree">{node('$', issue, '$')}</ul>
    <output aria-live="polite">{message}</output>
  </section>
}
