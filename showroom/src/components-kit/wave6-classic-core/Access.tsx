import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Eye, EyeOff, TriangleAlert } from 'lucide-react'

const fields = [
  { id: 'clone', name: '克隆地址', value: 'https://git.example.com/tide/forecast.git', secret: false },
  { id: 'webhook', name: '回调地址', value: 'https://hooks.example.com/tide/deploy', secret: false },
  { id: 'token', name: '访问令牌', value: 'demo-token-harbor-7f3a', secret: true },
]

// 固定长度，避免从圆点数量推断出令牌长度。
export function maskSecret(value: string) {
  return '•'.repeat(12) + value.slice(-4)
}

export async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    // 非安全上下文没有 clipboard，用户也可能拒绝授权。
    return false
  }
}

export function CopyFieldRow() {
  const [shown, setShown] = useState(false)
  const [receipt, setReceipt] = useState<{ id: string; ok: boolean } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const target = fields.find(field => field.id === receipt?.id)

  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy(id: string, value: string) {
    clearTimeout(timer.current)
    setReceipt(null)
    const ok = await copyText(value)
    setReceipt({ id, ok })
    // 成功回执自动收起；失败提示保留，直到下一次复制。
    clearTimeout(timer.current)
    if (ok) timer.current = setTimeout(() => setReceipt(null), 2500)
  }

  return <div className="w6c">
    {fields.map(({ id, name, value, secret }) => {
      const copied = receipt?.id === id && receipt.ok
      return <div className="w6c-field" key={id}>
        <label>{name}
          <input readOnly aria-label={name} spellCheck={false} value={secret && !shown ? maskSecret(value) : value}
            onFocus={e => e.currentTarget.select()} />
        </label>
        {secret && <button type="button" aria-label={shown ? '隐藏访问令牌' : '显示访问令牌'} onClick={() => setShown(!shown)}>
          {shown ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </button>}
        <button type="button" aria-label={'复制' + name} data-copied={copied} onClick={() => copy(id, value)}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {copied ? '已复制' : '复制'}
        </button>
      </div>
    })}
    <span role="status" className="w6c-note">
      {!target ? '' : receipt?.ok ? '已复制' + target.name
        : '无法访问剪贴板，请' + (target.secret && !shown ? '先显示' + target.name + '，再' : '') + '选中内容手动复制'}
    </span>
  </div>
}

const keys = [
  { id: 'billing', name: '账单同步', services: 2 },
  { id: 'report', name: '周报导出', services: 1 },
  { id: 'archive', name: '归档备份', services: 4 },
]

export function ConfirmInlinePopover() {
  const [open, setOpen] = useState<string | null>(null)
  const [disabled, setDisabled] = useState<string[]>([])
  const [note, setNote] = useState('')
  const trigger = useRef<HTMLButtonElement>(null)
  const row = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function outside(event: PointerEvent) {
      if (!row.current?.contains(event.target as Node)) setOpen(null)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  function close() {
    setOpen(null)
    trigger.current?.focus()
  }

  return <div className="w6c">
    {keys.map(({ id, name, services }) => {
      const off = disabled.includes(id)
      const confirming = open === id
      return <div className="w6c-key" key={id} ref={confirming ? row : undefined}
        onBlur={e => {
          // 切换窗口时 relatedTarget 为空，不收起。
          if (confirming && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(null)
        }}
        onKeyDown={e => {
          if (!confirming || e.key !== 'Escape') return
          e.preventDefault()
          e.stopPropagation()
          close()
        }}>
        <strong>{name}密钥</strong>
        <span className="w6c-note">{off ? '已停用' : services + ' 个服务使用中'}</span>
        <button type="button" className="w6c-end" aria-label={(off ? '启用' : '停用') + name + '密钥'}
          aria-haspopup={off ? undefined : 'dialog'} aria-expanded={off ? undefined : confirming}
          onClick={e => {
            trigger.current = e.currentTarget
            if (off) {
              setDisabled(disabled.filter(key => key !== id))
              setNote(name + '密钥已启用')
            } else setOpen(confirming ? null : id)
          }}>{off ? '启用' : '停用'}</button>
        {confirming && <div role="dialog" className="w6c-popover" aria-label={'确认停用' + name + '密钥'}>
          <TriangleAlert aria-hidden="true" />
          <span>停用后，{services} 个服务会立即断开。</span>
          <div className="w6c-row w6c-end">
            <button type="button" autoFocus onClick={close}>取消</button>
            <button type="button" className="w6c-danger" onClick={() => {
              setDisabled([...disabled, id])
              setNote(name + '密钥已停用')
              close()
            }}>确认停用</button>
          </div>
        </div>}
      </div>
    })}
    <span role="status" className="w6c-note">{note}</span>
  </div>
}
