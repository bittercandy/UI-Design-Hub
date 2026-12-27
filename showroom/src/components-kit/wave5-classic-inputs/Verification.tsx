import { useEffect, useRef, useState } from 'react'
import { CircleCheck, Mail, ShieldAlert, X } from 'lucide-react'

const states = {
  pending: { title: '请验证邮箱', detail: '打开邮件中的链接，确认你的邮箱地址。', icon: Mail },
  risk: { title: '检测到异地登录', detail: '请通过邮件确认本次登录是否由你发起。', icon: ShieldAlert },
  verified: { title: '验证通过', detail: '已确认账号归属。', icon: CircleCheck },
}

const cooldown = 30

export function startCooldown(update: (seconds: number) => void) {
  const deadline = Date.now() + cooldown * 1000
  const timer = setInterval(() => {
    const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
    update(left)
    if (!left) clearInterval(timer)
  }, 1000)
  return () => clearInterval(timer)
}

export function VerificationBanner() {
  const [state, setState] = useState<keyof typeof states>('pending')
  const [open, setOpen] = useState(true)
  const [remaining, setRemaining] = useState(0)
  const trigger = useRef<HTMLButtonElement>(null)
  const { title, detail, icon: Icon } = states[state]
  const waiting = remaining > 0

  useEffect(() => {
    if (!waiting) return
    return startCooldown(setRemaining)
  }, [waiting])

  function dismiss() {
    setOpen(false)
    trigger.current?.focus()
  }

  return <div className="w5i">
    <div className="w5i-row">
      <label>模拟状态
        <select aria-label="模拟状态" value={state} onChange={e => {
          setState(e.currentTarget.value as keyof typeof states)
          setRemaining(0)
          setOpen(true)
        }}>
          <option value="pending">待验证</option>
          <option value="risk">异地登录</option>
          <option value="verified">已验证</option>
        </select>
      </label>
      <button type="button" ref={trigger} aria-expanded={open} onClick={() => setOpen(!open)}>验证提示</button>
    </div>
    {open && <div className="w5i-banner" data-state={state} onKeyDown={e => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        dismiss()
      }
    }}>
      <div className="w5i-row">
        <Icon aria-hidden="true" />
        <strong role={state === 'risk' ? 'alert' : 'status'}>{title}</strong>
        <button type="button" className="w5i-end" aria-label="关闭提示" onClick={dismiss}>
          <X aria-hidden="true" />
        </button>
      </div>
      <span>{detail}</span>
      {state !== 'verified' && <div className="w5i-row">
        <button type="button" disabled={waiting} onClick={() => setRemaining(cooldown)}>
          {waiting ? remaining + ' 秒后重发' : '重新发送'}
        </button>
        <span role="status">{waiting ? '已模拟发送验证邮件' : '可重新发送'}</span>
      </div>}
    </div>}
  </div>
}
