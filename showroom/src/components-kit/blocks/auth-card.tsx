import { useEffect, useId, useReducer, useRef, type FormEvent } from 'react'
import { Check, CircleAlert } from 'lucide-react'

export const DEMO_CODE = '246810'
const RESEND_SECONDS = 30

export type AuthState = {
  mode: 'login' | 'register'
  step: 'email' | 'code' | 'done'
  email: string
  code: string
  error: string
  /** 每次提交失败递增，用来把焦点送回出错的输入框 */
  failures: number
  wait: number
}
export type AuthAction =
  | { type: 'email' | 'code'; value: string }
  | { type: 'submit' | 'toggle-mode' | 'back' | 'resend' | 'tick' | 'reset' }

export const initialAuth: AuthState = { mode: 'login', step: 'email', email: '', code: '', error: '', failures: 0, wait: 0 }

export function emailError(email: string) {
  const value = email.trim()
  if (!value) return '请填写邮箱'
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) ? '' : '邮箱格式不对，应类似 name@example.com'
}
export function codeError(code: string) {
  if (!code) return '请填写验证码'
  if (code.length < 6) return `验证码是 6 位数字，还差 ${6 - code.length} 位`
  return code === DEMO_CODE ? '' : '验证码不对，请核对邮件里的 6 位数字'
}

export function authReducer(s: AuthState, a: AuthAction): AuthState {
  switch (a.type) {
    case 'email': return { ...s, email: a.value, error: '' }
    // 粘贴“246 810”或“验证码：246810”时只留数字
    case 'code': return { ...s, code: a.value.replace(/\D/g, '').slice(0, 6), error: '' }
    case 'submit': {
      if (s.step === 'done') return s
      const error = s.step === 'email' ? emailError(s.email) : codeError(s.code)
      if (error) return { ...s, error, failures: s.failures + 1 }
      return s.step === 'email'
        ? { ...s, email: s.email.trim(), step: 'code', code: '', error: '', wait: RESEND_SECONDS }
        : { ...s, step: 'done', error: '' }
    }
    case 'toggle-mode': return { ...s, mode: s.mode === 'login' ? 'register' : 'login', error: '' }
    case 'back': return { ...s, step: 'email', code: '', error: '', wait: 0 }
    case 'resend': return s.wait > 0 ? s : { ...s, code: '', error: '', wait: RESEND_SECONDS }
    case 'tick': return { ...s, wait: Math.max(0, s.wait - 1) }
    case 'reset': return { ...initialAuth, mode: s.mode }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FIELD = `h-control-lg w-full rounded-md border border-input bg-background px-3 text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`
const SOLID = `inline-flex h-control-lg w-full cursor-pointer items-center justify-center rounded-md bg-primary px-4 text-base font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`
const LINK = `cursor-pointer rounded-sm font-strong text-primary underline underline-offset-4 disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline max-md:min-h-touch ${FOCUS}`
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function AuthCard({ defaultState = initialAuth }: { defaultState?: AuthState }) {
  const id = useId()
  const [s, dispatch] = useReducer(authReducer, defaultState)
  const field = useRef<HTMLInputElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const firstStep = useRef(s.step)
  const verb = s.mode === 'login' ? '登录' : '注册'

  // 换步骤后把焦点送到新的输入框；首次挂载不抢焦点
  useEffect(() => {
    if (firstStep.current === s.step) return
    firstStep.current = s.step
    ;(s.step === 'done' ? title : field).current?.focus()
  }, [s.step])
  useEffect(() => { if (s.failures > 0) field.current?.focus() }, [s.failures])
  const counting = s.step === 'code' && s.wait > 0
  useEffect(() => {
    if (!counting) return
    const timer = setInterval(() => dispatch({ type: 'tick' }), 1000)
    return () => clearInterval(timer)
  }, [counting])

  const submit = (e: FormEvent) => { e.preventDefault(); dispatch({ type: 'submit' }) }
  const describedBy = `${id}-${s.error ? 'error' : 'hint'}`
  const error = s.error && (
    <p id={`${id}-error`} role="alert" className="mt-2 flex items-start gap-1.5 text-sm text-destructive">
      <CircleAlert aria-hidden className="mt-0.5 size-icon shrink-0" />{s.error}
    </p>
  )

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-surface-sunken text-foreground">
      <div className="flex justify-center px-4 py-10 @2xl:py-16">
        <div style={{ boxShadow: 'var(--surface-shadow-md)' }}
          className="w-full max-w-sm rounded-lg border-(length:--surface-border-width) border-border bg-card p-6 text-card-foreground @2xl:p-8">
          {s.step === 'done' ? (
            <>
              <Check aria-hidden className="size-8 text-success" />
              <h2 ref={title} id={`${id}-title`} tabIndex={-1} className="mt-3 text-2xl outline-none" style={HEADING}>{verb}成功</h2>
              <p className="mt-2 break-words text-muted-foreground">当前账号是 {s.email}。</p>
              <button type="button" onClick={() => dispatch({ type: 'reset' })} className={`mt-6 text-sm ${LINK}`}>退出登录</button>
            </>
          ) : (
            <form noValidate onSubmit={submit}>
              <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>{s.step === 'code' ? '填写验证码' : `${verb}稿库`}</h2>
              {s.step === 'email' ? (
                <>
                  <p id={`${id}-hint`} className="mt-2 text-muted-foreground">不用记密码，我们把验证码发到你的邮箱。</p>
                  <label htmlFor={`${id}-email`} className="mt-6 mb-2 block text-sm font-strong">邮箱</label>
                  <input ref={field} id={`${id}-email`} name="email" type="email" autoComplete="email" inputMode="email" placeholder="name@example.com"
                    value={s.email} onChange={e => dispatch({ type: 'email', value: e.target.value })}
                    aria-invalid={!!s.error} aria-describedby={describedBy} className={`${FIELD} text-base`} />
                  {error}
                  <button type="submit" className={`mt-5 ${SOLID}`}>发送验证码</button>
                  <p className="mt-5 flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
                    {s.mode === 'login' ? '还没有账号？' : '已经有账号？'}
                    <button type="button" onClick={() => dispatch({ type: 'toggle-mode' })} className={LINK}>
                      {s.mode === 'login' ? '改为注册' : '改为登录'}
                    </button>
                  </p>
                </>
              ) : (
                <>
                  <p id={`${id}-hint`} className="mt-2 break-words text-muted-foreground">
                    演示环境不会真的发邮件，请填 <span className="font-mono text-foreground">{DEMO_CODE}</span>。
                  </p>
                  <label htmlFor={`${id}-code`} className="mt-6 mb-2 block text-sm font-strong">发到 {s.email} 的验证码</label>
                  <input ref={field} id={`${id}-code`} name="otp" inputMode="numeric" autoComplete="one-time-code" placeholder="6 位数字"
                    value={s.code} onChange={e => dispatch({ type: 'code', value: e.target.value })}
                    aria-invalid={!!s.error} aria-describedby={describedBy} className={`${FIELD} font-numeric text-xl tracking-widest tabular-nums`} />
                  {error}
                  <button type="submit" className={`mt-5 ${SOLID}`}>{verb}</button>
                  <div className="mt-5 flex flex-wrap justify-between gap-x-4 text-sm">
                    <button type="button" onClick={() => dispatch({ type: 'back' })} className={LINK}>换个邮箱</button>
                    <button type="button" disabled={s.wait > 0} onClick={() => dispatch({ type: 'resend' })} className={`${LINK} tabular-nums`}>
                      {s.wait > 0 ? `${s.wait} 秒后可重发` : '重新发送'}
                    </button>
                  </div>
                </>
              )}
            </form>
          )}
        </div>
      </div>
    </section>
  )
}
