import { useEffect, useId, useRef, useState } from 'react'
import { Pencil } from 'lucide-react'

const currencies = [
  { code: 'CNY', name: '人民币', decimals: 2 },
  { code: 'USD', name: '美元', decimals: 2 },
  { code: 'EUR', name: '欧元', decimals: 2 },
  { code: 'JPY', name: '日元', decimals: 0 },
]

export function CurrencyInput() {
  const hint = useId()
  const [code, setCode] = useState('CNY')
  const [raw, setRaw] = useState('12800')
  const { decimals } = currencies.find(item => item.code === code)!
  // 限制整数位数，保证预览转换为 Number 时保留分位精度。
  const valid = decimals ? /^\d{1,12}(?:\.\d{1,2})?$/.test(raw) : /^\d{1,12}$/.test(raw)
  const preview = valid && new Intl.NumberFormat('zh-CN', {
    style: 'currency', currency: code, minimumFractionDigits: decimals, maximumFractionDigits: decimals,
  }).format(Number(raw))

  return <div className="w4a">
    <div className="w4a-row">
      <label className="w4a-field">币种
        <select aria-label="币种" value={code} onChange={e => setCode(e.currentTarget.value)}>
          {currencies.map(({ code, name }) => <option key={code} value={code}>{code} · {name}</option>)}
        </select>
      </label>
      <label className="w4a-field">金额
        <input type="text" aria-label="金额" aria-invalid={!valid} aria-describedby={hint} value={raw}
          inputMode={decimals ? 'decimal' : 'numeric'} onChange={e => setRaw(e.currentTarget.value)} />
      </label>
    </div>
    <div className="w4a-row" role="group" aria-label="快捷金额">
      {['500', '1000', '5000', '10000'].map(amount =>
        <button key={amount} type="button" className="w4a-pill" onClick={() => setRaw(amount)}>{amount}</button>)}
    </div>
    <div id={hint} aria-live="polite" aria-atomic="true">
      {valid ? <strong className="w4a-amount">{preview}</strong> :
        <span role="alert">{decimals ? '请输入非负金额，整数最多 12 位，小数最多 2 位。' : '日元请输入不超过 12 位的非负整数。'}</span>}
    </div>
  </div>
}

export function InlineEditableField() {
  const [saved, setSaved] = useState('沿岸漫步')
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const hint = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const editing = draft !== null
  const restore = useRef(false)

  useEffect(() => {
    if (editing) {
      input.current?.focus()
      input.current?.select()
    } else if (restore.current) {
      trigger.current?.focus()
      restore.current = false
    }
  }, [editing])

  function finish(save: boolean) {
    if (save && !draft?.trim()) {
      setError(true)
      input.current?.focus()
      return
    }
    if (save && draft !== null) setSaved(draft.trim())
    restore.current = true
    setDraft(null)
    setError(false)
  }

  return <div className="w4a">
    <strong>项目名称</strong>
    {editing ? <div className="w4a-row" onKeyDown={e => {
      if (e.nativeEvent.isComposing || e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      finish(false)
    }}>
      <input ref={input} aria-label="项目名称" value={draft} aria-invalid={error} aria-describedby={error ? hint : undefined}
        onChange={e => { setDraft(e.currentTarget.value); setError(false) }}
        onKeyDown={e => {
          if (!e.nativeEvent.isComposing && e.key === 'Enter') {
            e.preventDefault()
            finish(true)
          }
        }} />
      <button type="button" className="w4a-primary" onClick={() => finish(true)}>保存</button>
      <button type="button" onClick={() => finish(false)}>取消</button>
    </div> :
      <button type="button" className="w4a-edit" ref={trigger} aria-label={'编辑项目名称 ' + saved}
        onClick={() => setDraft(saved)}>{saved}<Pencil aria-hidden="true" /></button>}
    {error && <span id={hint} role="alert">项目名称不能为空。</span>}
  </div>
}
