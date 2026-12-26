import { useEffect, useId, useReducer, useRef, type FormEvent } from 'react'
import { Check, CircleAlert } from 'lucide-react'

export type Role = 'lead' | 'reporter' | 'editor'
type Field = 'role' | 'name' | 'email' | 'desk'
export type Draft = { role: Role | null; name: string; email: string; desk: string }
export type Errors = Partial<Record<Field, string>>

const ROLES = [
  { id: 'lead', name: '主编', note: '定选题、派稿子、签发定稿', deskTitle: '建一个编辑部', deskLabel: '编辑部名称', deskHint: '建好后可以邀请记者和编辑加入。' },
  { id: 'reporter', name: '记者', note: '写稿、交稿、按批注修改', deskTitle: '加入你的编辑部', deskLabel: '所在编辑部', deskHint: '主编确认后，你就能看到派给你的选题。' },
  { id: 'editor', name: '编辑', note: '审稿、批注、退回或通过', deskTitle: '加入你的编辑部', deskLabel: '所在编辑部', deskHint: '主编确认后，你就能看到待审的稿子。' }
] as const
const STEPS = ['选角色', '填资料', '编辑部'] as const

export type WizardState = {
  /** 1 到 3 为填写中，4 为完成 */
  step: 1 | 2 | 3 | 4
  draft: Draft
  errors: Errors
  /** 每次校验失败递增，用来把焦点送到第一个出错的控件 */
  failures: number
}
export type WizardAction =
  | { type: 'edit'; patch: Partial<Draft> }
  | { type: 'goto'; step: 1 | 2 | 3 }
  | { type: 'next' | 'reset' }

export const initialWizard: WizardState = { step: 1, draft: { role: null, name: '', email: '', desk: '' }, errors: {}, failures: 0 }

export function stepErrors(step: WizardState['step'], d: Draft): Errors {
  const errors: Errors = {}
  if (step === 1 && !d.role) errors.role = '请选一个角色，之后可以在设置里改'
  if (step === 2) {
    if (!d.name.trim()) errors.name = '请填写姓名'
    if (!d.email.trim()) errors.email = '请填写邮箱'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email.trim())) errors.email = '邮箱格式不对，应类似 name@example.com'
  }
  if (step === 3) {
    const length = d.desk.trim().length
    if (length < 2 || length > 20) errors.desk = '编辑部名称要有 2 到 20 个字'
  }
  return errors
}

export function wizardReducer(s: WizardState, a: WizardAction): WizardState {
  switch (a.type) {
    case 'edit': {
      const errors = { ...s.errors }
      for (const key of Object.keys(a.patch) as Field[]) delete errors[key]
      return { ...s, draft: { ...s.draft, ...a.patch }, errors }
    }
    case 'next': {
      if (s.step === 4) return s
      const errors = stepErrors(s.step, s.draft)
      if (Object.keys(errors).length > 0) return { ...s, errors, failures: s.failures + 1 }
      return { ...s, step: (s.step + 1) as WizardState['step'], errors: {} }
    }
    // 只能回到已经填过的步骤，已填内容保留
    case 'goto': return a.step < s.step && s.step < 4 ? { ...s, step: a.step, errors: {} } : s
    case 'reset': return initialWizard
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const BUTTON = `inline-flex h-control-lg cursor-pointer items-center justify-center rounded-md px-5 text-base font-strong transition-colors motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function OnboardingWizard({ defaultState = initialWizard }: { defaultState?: WizardState }) {
  const id = useId()
  const [s, dispatch] = useReducer(wizardReducer, defaultState)
  const heading = useRef<HTMLHeadingElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const shownStep = useRef(s.step)
  const { draft, errors } = s
  const role = ROLES.find(r => r.id === draft.role)

  // 换步骤后从标题开始读；首次挂载不抢焦点
  useEffect(() => {
    if (shownStep.current === s.step) return
    shownStep.current = s.step
    heading.current?.focus()
  }, [s.step])
  useEffect(() => { if (s.failures > 0) form.current?.querySelector<HTMLElement>('input[aria-invalid="true"], [aria-invalid="true"] input')?.focus() }, [s.failures])

  const submit = (e: FormEvent) => { e.preventDefault(); dispatch({ type: 'next' }) }
  const note = (key: Field, hint = '') => (errors[key] || hint) && (
    <p id={`${id}-${key}-note`} role={errors[key] ? 'alert' : undefined} className={`mt-1.5 flex items-start gap-1.5 text-sm ${errors[key] ? 'text-destructive' : 'text-muted-foreground'}`}>
      {errors[key] && <CircleAlert aria-hidden className="mt-0.5 size-icon shrink-0" />}{errors[key] || hint}
    </p>
  )
  const text = (key: 'name' | 'email' | 'desk', label: string, type: string, autoComplete: string, hint = '') => (
    <div>
      <label htmlFor={`${id}-${key}`} className="mb-2 block text-sm font-strong">{label}</label>
      <input id={`${id}-${key}`} name={key} type={type} autoComplete={autoComplete} value={draft[key]} onChange={e => dispatch({ type: 'edit', patch: { [key]: e.target.value } })}
        aria-invalid={!!errors[key]} aria-describedby={errors[key] || hint ? `${id}-${key}-note` : undefined}
        className={`h-control-lg w-full rounded-md border border-input bg-background px-3 text-base text-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`} />
      {note(key, hint)}
    </div>
  )
  const title = (label: string) => <h3 ref={heading} id={`${id}-step`} tabIndex={-1} className="text-2xl text-balance outline-none" style={HEADING}>{label}</h3>

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="flex flex-col @3xl:min-h-112 @3xl:flex-row">
        <div className="bg-primary px-5 py-6 text-primary-foreground @3xl:w-64 @3xl:shrink-0 @3xl:px-8 @3xl:py-10">
          <h2 id={`${id}-title`} className="text-xl" style={HEADING}>开始用稿库</h2>
          <ol aria-label="注册步骤" className="mt-5 grid grid-cols-3 gap-3 @3xl:mt-8 @3xl:grid-cols-1 @3xl:gap-1">
            {STEPS.map((label, i) => {
              const n = i + 1
              const done = s.step > n
              const inner = (
                <>
                  <span aria-hidden className={`inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-primary-foreground font-numeric text-sm tabular-nums ${s.step === n || done ? 'bg-primary-foreground text-primary' : ''}`}>
                    {done ? <Check className="size-4" /> : n}
                  </span>
                  <span className={s.step === n ? 'font-strong underline underline-offset-4' : ''}>{label}</span>
                  {done && <span className="sr-only">，已填完</span>}
                </>
              )
              return (
                <li key={label} aria-current={s.step === n ? 'step' : undefined}>
                  {done && s.step < 4
                    ? <button type="button" onClick={() => dispatch({ type: 'goto', step: n as 1 | 2 | 3 })}
                        className="flex min-h-10 w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 rounded-sm text-left text-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-foreground max-md:min-h-touch">{inner}</button>
                    : <span className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1 text-sm max-md:min-h-touch">{inner}</span>}
                </li>
              )
            })}
          </ol>
        </div>

        <div className="min-w-0 flex-1 px-5 py-8 @3xl:px-10 @3xl:py-10">
          {s.step === 4 ? (
            <div className="max-w-md">
              <Check aria-hidden className="size-8 text-success" />
              <div className="mt-3">{title(draft.role === 'lead' ? `“${draft.desk.trim()}”建好了` : '申请已提交')}</div>
              <p className="mt-2 text-muted-foreground">{draft.role === 'lead' ? '接下来可以邀请同事，或先建第一篇稿子。' : `等“${draft.desk.trim()}”的主编确认，结果会发到你的邮箱。`}</p>
              <dl className="mt-6 divide-y divide-border border-y border-border">
                {[['姓名', draft.name], ['邮箱', draft.email], ['角色', role?.name ?? '']].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-6 py-3"><dt className="shrink-0 text-muted-foreground">{k}</dt><dd className="min-w-0 text-right break-words">{v.trim()}</dd></div>
                ))}
              </dl>
              <button type="button" onClick={() => dispatch({ type: 'reset' })} className={`mt-6 border border-input hover:bg-accent hover:text-accent-foreground ${BUTTON}`}>重新填写</button>
            </div>
          ) : (
            <form ref={form} noValidate onSubmit={submit} className="flex h-full max-w-lg flex-col">
              {s.step === 1 && (
                <>
                  {title('你在编辑部做什么？')}
                  <p className="mt-1 text-muted-foreground">我们按角色安排你首页看到的内容。</p>
                  <div role="radiogroup" aria-labelledby={`${id}-step`} aria-invalid={!!errors.role} aria-describedby={errors.role ? `${id}-role-note` : undefined} className="mt-6 flex flex-col gap-2">
                    {ROLES.map(r => (
                      <label key={r.id} className="flex cursor-pointer items-center gap-3 rounded-md border border-input px-4 py-3 transition-colors has-checked:border-primary has-checked:bg-secondary has-checked:text-secondary-foreground not-has-checked:hover:bg-accent not-has-checked:hover:text-accent-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring motion-reduce:transition-none">
                        <input type="radio" name={`${id}-role`} value={r.id} checked={draft.role === r.id} onChange={() => dispatch({ type: 'edit', patch: { role: r.id } })} className="size-4 shrink-0 cursor-pointer accent-primary outline-none" />
                        <span><span className="block font-strong">{r.name}</span><span className="block text-sm text-muted-foreground">{r.note}</span></span>
                      </label>
                    ))}
                  </div>
                  {note('role')}
                </>
              )}
              {s.step === 2 && (
                <>
                  {title('怎么称呼你？')}
                  <p className="mt-1 text-muted-foreground">稿子署名和批注都用这个姓名。</p>
                  <div className="mt-6 flex flex-col gap-5">{text('name', '姓名', 'text', 'name')}{text('email', '工作邮箱', 'email', 'email', '用来登录和接收审稿通知。')}</div>
                </>
              )}
              {s.step === 3 && role && (
                <>
                  {title(role.deskTitle)}
                  <div className="mt-6">{text('desk', role.deskLabel, 'text', 'organization', role.deskHint)}</div>
                </>
              )}
              <div className="mt-auto flex flex-wrap gap-3 pt-8">
                <button type="submit" className={`bg-primary text-primary-foreground hover:bg-primary/88 ${BUTTON}`}>{s.step < 3 ? '下一步' : draft.role === 'lead' ? '建好编辑部' : '提交申请'}</button>
                {s.step > 1 && <button type="button" onClick={() => dispatch({ type: 'goto', step: (s.step - 1) as 1 | 2 })} className={`border border-input hover:bg-accent hover:text-accent-foreground ${BUTTON}`}>上一步</button>}
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  )
}
