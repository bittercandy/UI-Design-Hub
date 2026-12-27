import { useId, useLayoutEffect, useRef, useState } from 'react'
import { CircleAlert, Plus, Trash2 } from 'lucide-react'

type Row = { id: number; key: string; value: string }
type Mode = 'env' | 'header'

const modes: { id: Mode; name: string }[] = [{ id: 'env', name: '环境变量' }, { id: 'header', name: '请求头' }]
const initial: Record<Mode, Row[]> = {
  env: [{ id: 1, key: 'TZ', value: 'Asia/Shanghai' }, { id: 2, key: 'LOG_LEVEL', value: 'info' }],
  header: [{ id: 3, key: 'Accept', value: 'application/json' }, { id: 4, key: 'X-Region', value: 'cn-east' }],
}

/** 返回有问题的行。请求头名称不区分大小写，环境变量区分。 */
export function findIssues(rows: Row[], mode: Mode) {
  const normalize = (key: string) => mode === 'header' ? key.trim().toLowerCase() : key.trim()
  const issues = new Map<number, string>()
  for (const { id, key, value } of rows) {
    if (!key.trim()) {
      if (value) issues.set(id, '请填写键名')
    } else if (rows.some(row => row.id !== id && normalize(row.key) === normalize(key))) {
      issues.set(id, '“' + key.trim() + '”重复')
    }
  }
  return issues
}

export function toJson(rows: Row[]) {
  return JSON.stringify(Object.fromEntries(rows.filter(row => row.key.trim()).map(row => [row.key.trim(), row.value])), null, 2)
}

export function KeyValueEditor() {
  const [mode, setMode] = useState<Mode>('env')
  const [data, setData] = useState(initial)
  const nextId = useRef(5)
  const root = useRef<HTMLDivElement>(null)
  const focusRow = useRef<number | 'add' | null>(null)
  const errorId = useId()
  const rows = data[mode]
  const issues = findIssues(rows, mode)

  useLayoutEffect(() => {
    if (focusRow.current === null) return
    root.current?.querySelector<HTMLElement>('[data-focus="' + focusRow.current + '"]')?.focus()
    focusRow.current = null
  })

  const save = (next: Row[]) => setData({ ...data, [mode]: next })
  const edit = (id: number, patch: Partial<Row>) => save(rows.map(row => row.id === id ? { ...row, ...patch } : row))

  return <div className="w6c" ref={root}>
    <div className="w6c-row" role="group" aria-label="编辑类型">
      {modes.map(({ id, name }) =>
        <button type="button" key={id} aria-pressed={mode === id} onClick={() => setMode(id)}>{name}</button>)}
    </div>
    {rows.map((row, i) => {
      const issue = issues.get(row.id)
      return <div className="w6c-pair" key={row.id} role="group" aria-label={'第 ' + (i + 1) + ' 项'}>
        <input aria-label={'键名 ' + (i + 1)} placeholder="键名" data-focus={row.id} value={row.key} spellCheck={false} autoComplete="off"
          aria-invalid={Boolean(issue)} aria-describedby={issue ? errorId + row.id : undefined}
          onChange={e => edit(row.id, { key: e.currentTarget.value })} />
        <input aria-label={'值 ' + (i + 1)} placeholder="值" value={row.value} spellCheck={false} autoComplete="off"
          onChange={e => edit(row.id, { value: e.currentTarget.value })} />
        <button type="button" aria-label={'删除第 ' + (i + 1) + ' 项'} onClick={() => {
          focusRow.current = (rows[i + 1] ?? rows[i - 1])?.id ?? 'add'
          save(rows.filter(other => other.id !== row.id))
        }}><Trash2 aria-hidden="true" /></button>
        {issue && <span className="w6c-error" id={errorId + row.id}><CircleAlert aria-hidden="true" />{issue}</span>}
      </div>
    })}
    <div className="w6c-row">
      <button type="button" data-focus="add" onClick={() => {
        focusRow.current = nextId.current
        save([...rows, { id: nextId.current++, key: '', value: '' }])
      }}><Plus aria-hidden="true" />添加一项</button>
      <span role="status" className="w6c-note">
        {issues.size ? issues.size + ' 项需要修改' : rows.filter(row => row.key.trim()).length + ' 项有效'}
      </span>
    </div>
    <figure>
      <figcaption>JSON 预览</figcaption>
      {issues.size ? <p className="w6c-panel">修改标出的键名后，这里会更新预览。</p>
        : <pre className="w6c-panel" tabIndex={0} aria-label="JSON 预览">{toJson(rows)}</pre>}
    </figure>
  </div>
}
