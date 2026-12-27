import { useEffect, useId, useReducer, useRef, type FormEvent, type ReactNode } from 'react'
import { Bell, Check, CircleAlert, ShieldCheck, UserRound } from 'lucide-react'

export const BIO_LIMIT = 80
const SAVE_MS = 700

export type Settings = {
  name: string; email: string; bio: string
  twoFactor: boolean; loginAlert: boolean; timeout: string
  review: boolean; reply: boolean; digest: boolean
}
type Key = keyof Settings
export type SectionId = 'profile' | 'security' | 'notice'

const SECTIONS: { id: SectionId; label: string; note: string; icon: typeof Bell; keys: Key[] }[] = [
  { id: 'profile', label: '资料', note: '同事在批注和审阅记录里看到的信息。', icon: UserRound, keys: ['name', 'email', 'bio'] },
  { id: 'security', label: '安全', note: '控制谁能用你的账号登录。', icon: ShieldCheck, keys: ['twoFactor', 'loginAlert', 'timeout'] },
  { id: 'notice', label: '通知', note: '选择哪些事情要发邮件告诉你。', icon: Bell, keys: ['review', 'reply', 'digest'] }
]
const TIMEOUTS = [
  { id: '30m', label: '离开 30 分钟后' },
  { id: '8h', label: '离开 8 小时后' },
  { id: '7d', label: '离开 7 天后' }
]
export const initialSettings: Settings = {
  name: '林知夏', email: 'lin@example.com', bio: '《城南》主编，负责人物稿和封面文案。',
  twoFactor: false, loginAlert: true, timeout: '8h', review: true, reply: true, digest: false
}

export type SettingsState = {
  section: SectionId
  saved: Settings
  draft: Settings
  /** 正在保存的那一份；保存期间继续编辑的内容仍算未保存 */
  pending: Settings | null
  justSaved: boolean
  error: { key: Key; message: string } | null
  /** 每次校验失败递增，用来把焦点送回出错的输入框 */
  failures: number
}
export type SettingsAction =
  | { type: 'section'; value: SectionId }
  | { type: 'edit'; patch: Partial<Settings> }
  | { type: 'save' | 'saved' | 'discard' }

export const initialState: SettingsState = {
  section: 'profile', saved: initialSettings, draft: initialSettings, pending: null, justSaved: false, error: null, failures: 0
}

export const changedKeys = (a: Settings, b: Settings) => (Object.keys(a) as Key[]).filter(k => a[k] !== b[k])

export function settingsError(s: Settings): SettingsState['error'] {
  if (!s.name.trim()) return { key: 'name', message: '请填写显示名称' }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.email.trim())) return { key: 'email', message: '邮箱格式不对，应类似 name@example.com' }
  if (s.bio.length > BIO_LIMIT) return { key: 'bio', message: `简介超出 ${s.bio.length - BIO_LIMIT} 个字，删减后才能保存` }
  return null
}

export function settingsReducer(s: SettingsState, a: SettingsAction): SettingsState {
  switch (a.type) {
    case 'section': return { ...s, section: a.value }
    case 'edit': return { ...s, draft: { ...s.draft, ...a.patch }, justSaved: false, error: s.error && s.error.key in a.patch ? null : s.error }
    case 'save': {
      if (s.pending || changedKeys(s.saved, s.draft).length === 0) return s
      const error = settingsError(s.draft)
      // 出错的字段可能在别的分区，先切过去再聚焦
      if (error) return { ...s, error, failures: s.failures + 1, section: SECTIONS.find(x => x.keys.includes(error.key))!.id }
      return { ...s, pending: s.draft, error: null }
    }
    case 'saved': return s.pending ? { ...s, saved: s.pending, pending: null, justSaved: true } : s
    case 'discard': return s.pending ? s : { ...s, draft: s.saved, error: null, justSaved: false }
  }
}

export function saveStatus(s: SettingsState) {
  if (s.pending) return '正在保存…'
  const count = changedKeys(s.saved, s.draft).length
  if (count > 0) return `有 ${count} 处改动未保存`
  return s.justSaved ? '改动已保存' : '没有未保存的改动'
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FIELD = `w-full rounded-md border border-input bg-background px-3 text-base text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive ${FOCUS}`
const BUTTON = `inline-flex h-control-md cursor-pointer items-center justify-center rounded-md px-4 text-sm font-strong transition-colors aria-disabled:cursor-not-allowed motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

function Toggle({ id, label, note, checked, onChange }: { id: string; label: string; note: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="relative flex items-center justify-between gap-6 py-4">
      <div className="min-w-0">
        <label htmlFor={id} className="cursor-pointer font-strong after:absolute after:inset-0">{label}</label>
        <p id={`${id}-note`} className="text-sm text-muted-foreground">{note}</p>
      </div>
      <span className="relative h-6 w-11 shrink-0">
        <input id={id} type="checkbox" role="switch" checked={checked} onChange={e => onChange(e.target.checked)} aria-describedby={`${id}-note`} className="peer absolute inset-0 opacity-0" />
        <span aria-hidden className="absolute inset-0 rounded-full border border-input bg-muted transition-colors peer-checked:border-primary peer-checked:bg-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring motion-reduce:transition-none" />
        <span aria-hidden className="absolute top-1 left-1 size-4 rounded-full bg-muted-foreground transition-transform peer-checked:translate-x-5 peer-checked:bg-primary-foreground motion-reduce:transition-none" />
      </span>
    </div>
  )
}

export function SettingsSplit({ defaultState = initialState }: { defaultState?: SettingsState }) {
  const id = useId()
  const [s, dispatch] = useReducer(settingsReducer, defaultState)
  const form = useRef<HTMLFormElement>(null)
  const { draft, error, pending } = s
  const changed = changedKeys(s.saved, draft)
  const clean = changed.length === 0
  const section = SECTIONS.find(x => x.id === s.section)!
  const edit = (patch: Partial<Settings>) => dispatch({ type: 'edit', patch })

  // 演示用的本地保存；接入真实接口时替换这一段
  useEffect(() => {
    if (!pending) return
    const timer = setTimeout(() => dispatch({ type: 'saved' }), SAVE_MS)
    return () => clearTimeout(timer)
  }, [pending])
  useEffect(() => { if (s.failures > 0) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus() }, [s.failures])

  const submit = (e: FormEvent) => { e.preventDefault(); dispatch({ type: 'save' }) }
  const field = (key: 'name' | 'email' | 'bio', label: string, hint: string, control: (props: object) => ReactNode) => {
    const wrong = error?.key === key
    return (
      <div>
        <label htmlFor={`${id}-${key}`} className="mb-2 block text-sm font-strong">{label}</label>
        {control({ id: `${id}-${key}`, name: key, 'aria-invalid': wrong, 'aria-describedby': `${id}-${key}-note` })}
        <p id={`${id}-${key}-note`} role={wrong ? 'alert' : undefined} className={`mt-1.5 flex items-start gap-1.5 text-sm ${wrong ? 'text-destructive' : 'text-muted-foreground'}`}>
          {wrong && <CircleAlert aria-hidden className="mt-0.5 size-icon shrink-0" />}{wrong ? error.message : hint}
        </p>
      </div>
    )
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8 @3xl:py-10">
        <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>账号设置</h2>
        <div className="mt-6 flex flex-col gap-6 @3xl:flex-row @3xl:gap-10">
          <nav aria-label="设置分区" className="shrink-0 @3xl:w-48">
            <ul className="grid grid-cols-3 gap-1 @3xl:grid-cols-1">
              {SECTIONS.map(({ id: key, label, icon: Icon, keys }) => (
                <li key={key}>
                  <button type="button" aria-current={s.section === key ? 'true' : undefined} onClick={() => dispatch({ type: 'section', value: key })}
                    className={`flex h-control-lg w-full cursor-pointer items-center justify-center gap-2 rounded-md px-3 text-left max-md:min-h-touch @3xl:justify-start @3xl:gap-3 ${FOCUS} ${s.section === key
                      ? 'bg-secondary font-strong text-secondary-foreground'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'}`}>
                    <Icon aria-hidden className="size-icon shrink-0" />
                    {label}
                    {keys.some(k => changed.includes(k)) && (
                      <span className="size-2 shrink-0 rounded-full bg-primary @3xl:ml-auto"><span className="sr-only">有未保存的改动</span></span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <form ref={form} noValidate onSubmit={submit} className="min-w-0 max-w-2xl flex-1">
            <h3 className="text-xl" style={HEADING}>{section.label}</h3>
            <p className="mt-1 text-muted-foreground">{section.note}</p>

            {s.section === 'profile' && (
              <div className="mt-6 flex flex-col gap-5">
                {field('name', '显示名称', '用真名，方便同事找到你。', props =>
                  <input {...props} type="text" autoComplete="name" value={draft.name} onChange={e => edit({ name: e.target.value })} className={`h-control-lg max-md:min-h-touch ${FIELD}`} />)}
                {field('email', '联系邮箱', '登录验证码和通知都发到这里。', props =>
                  <input {...props} type="email" autoComplete="email" value={draft.email} onChange={e => edit({ email: e.target.value })} className={`h-control-lg max-md:min-h-touch ${FIELD}`} />)}
                {field('bio', '简介', `已写 ${draft.bio.length} 个字，最多 ${BIO_LIMIT} 个。`, props =>
                  <textarea {...props} rows={3} value={draft.bio} onChange={e => edit({ bio: e.target.value })} className={`block resize-y py-2 ${FIELD}`} />)}
              </div>
            )}
            {s.section === 'security' && (
              <div className="mt-2 divide-y divide-border">
                <Toggle id={`${id}-twoFactor`} label="登录时再验证一次" note="除验证码外，还要在手机上确认。" checked={draft.twoFactor} onChange={twoFactor => edit({ twoFactor })} />
                <Toggle id={`${id}-loginAlert`} label="新设备登录时提醒我" note="邮件里会写明时间和城市。" checked={draft.loginAlert} onChange={loginAlert => edit({ loginAlert })} />
                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4">
                  <label htmlFor={`${id}-timeout`} className="font-strong">自动退出登录</label>
                  <select id={`${id}-timeout`} name="timeout" value={draft.timeout} onChange={e => edit({ timeout: e.target.value })}
                    className={`h-control-md cursor-pointer rounded-md border border-input bg-background px-3 text-sm text-foreground max-md:min-h-touch ${FOCUS}`}>
                    {TIMEOUTS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                </div>
              </div>
            )}
            {s.section === 'notice' && (
              <div className="mt-2 divide-y divide-border">
                <Toggle id={`${id}-review`} label="有稿子等我审" note="送审后立即发送。" checked={draft.review} onChange={review => edit({ review })} />
                <Toggle id={`${id}-reply`} label="有人回复我的批注" note="同一篇稿子一小时内只发一封。" checked={draft.reply} onChange={reply => edit({ reply })} />
                <Toggle id={`${id}-digest`} label="每周汇总" note="周一早上发送上周的定稿和退稿。" checked={draft.digest} onChange={digest => edit({ digest })} />
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
              <p role="status" className="mr-auto flex min-h-6 items-center gap-2 text-sm text-muted-foreground">
                {!pending && clean && s.justSaved && <Check aria-hidden className="size-icon text-success" />}
                {saveStatus(s)}
              </p>
              {/* 用 aria-disabled 而不是 disabled，保存完成后焦点仍留在按钮上 */}
              <button type="button" aria-disabled={clean || !!pending} onClick={() => dispatch({ type: 'discard' })}
                className={`border border-input not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-accent-foreground aria-disabled:text-muted-foreground ${BUTTON}`}>放弃改动</button>
              <button type="submit" aria-disabled={clean || !!pending}
                className={`bg-primary text-primary-foreground not-aria-disabled:hover:bg-primary/88 aria-disabled:bg-muted aria-disabled:text-muted-foreground ${BUTTON}`}>保存改动</button>
            </div>
          </form>
        </div>
      </div>
    </section>
  )
}
