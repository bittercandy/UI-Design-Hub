import { useId, useLayoutEffect, useRef, useState } from 'react'

const initial = { title: '冬季刊', audience: '编辑部' }

export function FormDirtyGuardBar() {
  const [saved, setSaved] = useState(initial)
  const [draft, setDraft] = useState(initial)
  const [message, setMessage] = useState('')
  const title = useRef<HTMLInputElement>(null)
  const dirty = draft.title !== saved.title || draft.audience !== saved.audience
  const invalid = !draft.title.trim()

  function edit(patch: Partial<typeof draft>) {
    setDraft({ ...draft, ...patch })
    setMessage('')
  }

  function finish(save: boolean) {
    if (save) setSaved(draft)
    else setDraft(saved)
    setMessage(save ? '已保存更改' : '已还原更改')
    title.current?.focus()
  }

  return <div className="w8f">
    <label className="w8f-field">刊物名称
      <input ref={title} required value={draft.title} aria-invalid={invalid}
        onChange={e => edit({ title: e.currentTarget.value })} />
    </label>
    <label className="w8f-field">可见范围
      <select value={draft.audience} onChange={e => edit({ audience: e.currentTarget.value })}>
        <option>编辑部</option><option>全体成员</option>
      </select>
    </label>
    <span role="status">{invalid ? '请填写刊物名称' : dirty ? '有未保存的更改' : message || '暂无更改'}</span>
    {dirty && <div className="w8f-row w8f-guard" role="group" aria-label="未保存的更改">
      <button type="button" onClick={() => finish(false)}>还原更改</button>
      <button type="button" className="w8f-primary" disabled={invalid} onClick={() => finish(true)}>保存更改</button>
    </div>}
  </div>
}

export async function copySecret(secret: string) {
  try {
    await navigator.clipboard.writeText(secret)
    return '已复制密钥'
  } catch {
    return '无法复制，请显示密钥后手动复制'
  }
}

export function MaskedSecretInput() {
  const [secret, setSecret] = useState('demo_7c6e6bd938fa')
  const [visible, setVisible] = useState(false)
  const [editing, setEditing] = useState(false)
  const [notice, setNotice] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const revision = useRef(0)
  const description = useId()
  const mask = secret ? (secret.length > 8 ? secret.slice(0, 5) : '') + '••••••••' : '尚未填写'

  // 离焦且隐藏时不把原值放进静态标记。进入密码框后全选，直接键入即可替换。
  useLayoutEffect(() => {
    if (editing && !visible) field.current?.select()
  }, [editing, visible])

  function change(value: string, message = '') {
    revision.current++
    setSecret(value)
    setNotice(message)
  }

  function generate() {
    const bytes = crypto.getRandomValues(new Uint8Array(16))
    change('demo_' + Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(''), '已重新生成密钥')
    setVisible(false)
  }

  async function copy() {
    const request = ++revision.current
    setNotice('正在复制…')
    const result = await copySecret(secret)
    if (request === revision.current) setNotice(result)
  }

  return <div className="w8f">
    <label className="w8f-field">示例密钥
      <input className="w8f-secret" ref={field} type={visible ? 'text' : 'password'}
        value={visible || editing ? secret : ''} autoComplete="off" spellCheck={false}
        onFocus={() => setEditing(true)} onBlur={() => setEditing(false)} placeholder={mask}
        aria-describedby={description} onChange={e => change(e.currentTarget.value)} />
    </label>
    <div className="w8f-row">
      <button type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? '隐藏' : '显示'}</button>
      <button type="button" onClick={generate}>重新生成</button>
      <button type="button" className="w8f-end w8f-primary" disabled={!secret} onClick={copy}>复制密钥</button>
    </div>
    <span id={description} role="status">{notice || '仅用于演示，请勿输入真实密钥'}</span>
  </div>
}
