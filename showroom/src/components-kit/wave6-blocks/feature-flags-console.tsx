import { useEffect, useId, useReducer, useRef, type FormEvent } from 'react'
import { History, ShieldAlert, TriangleAlert } from 'lucide-react'

export type EnvId = 'dev' | 'staging' | 'production'
export type FlagValue = { enabled: boolean; rollout: number }
export type Flag = {
  id: string
  name: string
  description: string
  owner: string
  /** 涉及资金或登录的功能，生产环境的任何改动都要确认 */
  critical?: boolean
  values: Record<EnvId, FlagValue>
}

export const ENVS: { id: EnvId; label: string; users: number }[] = [
  { id: 'dev', label: '开发', users: 40 },
  { id: 'staging', label: '预发', users: 600 },
  { id: 'production', label: '生产', users: 240000 }
]

const on = (rollout: number): FlagValue => ({ enabled: true, rollout })
const off = (rollout = 0): FlagValue => ({ enabled: false, rollout })

export const FLAGS: Flag[] = [
  { id: 'checkout-v2', name: '新版结算页', description: '把地址、支付方式和优惠券合并到一页。', owner: '交易组', critical: true, values: { dev: on(100), staging: on(100), production: on(25) } },
  { id: 'smart-search', name: '语义搜索', description: '搜索时理解近义词，例如“羽绒服”也能找到“鹅绒外套”。', owner: '搜索组', values: { dev: on(100), staging: on(100), production: on(50) } },
  { id: 'passkey-login', name: '通行密钥登录', description: '用指纹或面容登录，不再输入密码。', owner: '账号组', critical: true, values: { dev: on(100), staging: on(50), production: off() } },
  { id: 'order-export', name: '订单批量导出', description: '一次最多导出 5 万条订单，完成后邮件通知。', owner: '商家组', values: { dev: on(100), staging: on(100), production: on(100) } },
  { id: 'live-chat', name: '在线客服浮窗', description: '在商品页右下角显示客服入口。', owner: '客服组', values: { dev: on(100), staging: off(20), production: off(10) } }
]

export type Risk = { level: 'none' | 'confirm'; reasons: string[] }
export type Change = { flagId: string; next: FlagValue }
export type AuditEntry = { id: number; env: EnvId; flagId: string; text: string; time: string; by: string }

export type FlagsState = {
  env: EnvId
  flags: Flag[]
  /** 尚未应用的比例，键为 环境:功能 */
  drafts: Record<string, number>
  pending: Change | null
  acknowledged: string[]
  error: string
  audit: AuditEntry[]
  notice: string
}
export type FlagsAction =
  | { type: 'env'; value: EnvId }
  | { type: 'draft'; id: string; value: number }
  | { type: 'discard'; id: string }
  | { type: 'toggle'; id: string }
  | { type: 'apply'; id: string }
  | { type: 'acknowledge'; reason: string }
  | { type: 'confirm' }
  | { type: 'cancel' }

export const initialFlagsState: FlagsState = {
  env: 'production',
  flags: FLAGS,
  drafts: {},
  pending: null,
  acknowledged: [],
  error: '',
  audit: [
    { id: 2, env: 'production', flagId: 'smart-search', text: '灰度从 25% 调整到 50%', time: '昨天 16:20', by: '周闻笛' },
    { id: 1, env: 'production', flagId: 'checkout-v2', text: '灰度从 10% 调整到 25%', time: '7月17日 11:05', by: '梁以宁' }
  ],
  notice: ''
}

export const draftKey = (env: EnvId, id: string) => `${env}:${id}`
export const flagOf = (s: Pick<FlagsState, 'flags'>, id: string) => s.flags.find(f => f.id === id)!
export const effective = (v: FlagValue) => (v.enabled ? v.rollout : 0)
export const affectedUsers = (env: EnvId, v: FlagValue) => Math.round((ENVS.find(e => e.id === env)!.users * effective(v)) / 100)

export const JUMP_LIMIT = 25

/** 只有生产环境需要确认；每条理由都来自这次改动本身，而不是固定文案。 */
export function assessRisk(flag: Flag, env: EnvId, next: FlagValue): Risk {
  if (env !== 'production') return { level: 'none', reasons: [] }
  const from = effective(flag.values.production)
  const to = effective(next)
  const reasons: string[] = []
  if (flag.critical && from !== to) reasons.push('这项功能涉及资金或登录，我已通知值班负责人')
  if (to - from > JUMP_LIMIT) reasons.push(`一次放量 ${to - from} 个百分点，超过建议的 ${JUMP_LIMIT} 个，我会盯住错误率`)
  if (to > effective(flag.values.staging)) reasons.push(`预发环境只验证到 ${effective(flag.values.staging)}%，我接受未经验证的风险`)
  if (from > 0 && to === 0) reasons.push(`${affectedUsers('production', flag.values.production).toLocaleString('en-US')} 名用户会立即失去这项功能`)
  return { level: 'confirm', reasons }
}

export function describeChange(before: FlagValue, next: FlagValue) {
  if (before.enabled !== next.enabled) return next.enabled ? `开启，灰度 ${next.rollout}%` : '关闭'
  return `灰度从 ${before.rollout}% 调整到 ${next.rollout}%`
}

const without = (drafts: Record<string, number>, key: string) => Object.fromEntries(Object.entries(drafts).filter(([k]) => k !== key))

function commit(s: FlagsState, change: Change): FlagsState {
  const flag = flagOf(s, change.flagId)
  const text = describeChange(flag.values[s.env], change.next)
  return {
    ...s,
    flags: s.flags.map(f => (f.id === flag.id ? { ...f, values: { ...f.values, [s.env]: change.next } } : f)),
    drafts: without(s.drafts, draftKey(s.env, flag.id)),
    pending: null,
    acknowledged: [],
    error: '',
    audit: [{ id: s.audit.length + 1, env: s.env, flagId: flag.id, text, time: '刚刚', by: '你' }, ...s.audit],
    notice: `${flag.name}已${text}`
  }
}

function propose(s: FlagsState, change: Change): FlagsState {
  const risk = assessRisk(flagOf(s, change.flagId), s.env, change.next)
  return risk.level === 'none' ? commit(s, change) : { ...s, pending: change, acknowledged: [], error: '', notice: '' }
}

export function flagsReducer(s: FlagsState, a: FlagsAction): FlagsState {
  switch (a.type) {
    case 'env':
      return { ...s, env: a.value, pending: null, acknowledged: [], error: '', notice: '' }
    case 'draft': {
      const value = Math.min(100, Math.max(0, Math.round(a.value)))
      const key = draftKey(s.env, a.id)
      const same = flagOf(s, a.id).values[s.env].rollout === value
      // 比例一旦改动，针对旧比例的确认就不再有效
      return { ...s, drafts: same ? without(s.drafts, key) : { ...s.drafts, [key]: value }, pending: s.pending?.flagId === a.id ? null : s.pending, error: '' }
    }
    case 'discard':
      return { ...s, drafts: without(s.drafts, draftKey(s.env, a.id)), pending: s.pending?.flagId === a.id ? null : s.pending, error: '' }
    case 'toggle': {
      const now = flagOf(s, a.id).values[s.env]
      if (now.enabled) return propose(s, { flagId: a.id, next: { enabled: false, rollout: now.rollout } })
      // 开启时至少放量 5%，否则开关打开了却没有人能看到
      return propose(s, { flagId: a.id, next: { enabled: true, rollout: s.drafts[draftKey(s.env, a.id)] || now.rollout || 5 } })
    }
    case 'apply': {
      const draft = s.drafts[draftKey(s.env, a.id)]
      if (draft === undefined) return s
      return propose(s, { flagId: a.id, next: { ...flagOf(s, a.id).values[s.env], rollout: draft } })
    }
    case 'acknowledge':
      return { ...s, error: '', acknowledged: s.acknowledged.includes(a.reason) ? s.acknowledged.filter(r => r !== a.reason) : [...s.acknowledged, a.reason] }
    case 'confirm': {
      if (!s.pending) return s
      const { reasons } = assessRisk(flagOf(s, s.pending.flagId), s.env, s.pending.next)
      const missing = reasons.filter(r => !s.acknowledged.includes(r)).length
      return missing > 0 ? { ...s, error: `还有 ${missing} 项风险没有勾选` } : commit(s, s.pending)
    }
    case 'cancel':
      return { ...s, pending: null, acknowledged: [], error: '' }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FOCUS_WITHIN = 'has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const PRIMARY = `inline-flex h-control-md cursor-pointer items-center rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`
const OUTLINE = `inline-flex h-control-md cursor-pointer items-center rounded-md border border-input bg-background px-4 text-sm font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`

export function FeatureFlagsConsole({ defaultState = initialFlagsState }: { defaultState?: FlagsState }) {
  const id = useId()
  const [s, dispatch] = useReducer(flagsReducer, defaultState)
  const listRef = useRef<HTMLUListElement>(null)
  const confirmRef = useRef<HTMLHeadingElement>(null)
  const lastPending = useRef(s.pending?.flagId ?? null)
  const env = ENVS.find(e => e.id === s.env)!
  const pendingId = s.pending?.flagId ?? null

  // 打开确认区时聚焦标题；确认、取消后把焦点还给该功能的开关
  useEffect(() => {
    const previous = lastPending.current
    lastPending.current = pendingId
    if (pendingId === previous) return
    if (pendingId) confirmRef.current?.focus()
    else if (document.activeElement === document.body) listRef.current?.querySelector<HTMLButtonElement>(`[data-flag="${previous}"] [role="switch"]`)?.focus()
  }, [pendingId])

  const confirm = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'confirm' })
  }
  // 应用与撤销按钮会随草稿消失，先把焦点交给滑块
  const focusSlider = (flagId: string) => listRef.current?.querySelector<HTMLInputElement>(`[data-flag="${flagId}"] input[type="range"]`)?.focus()

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <header className="flex flex-wrap items-end justify-between gap-5 px-5 pt-8 pb-5 @3xl:px-8">
        <div>
          <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>功能开关</h2>
          <p className="mt-1 text-sm text-muted-foreground">按环境控制功能是否开启，以及对多少用户可见。</p>
        </div>
        <fieldset className="flex overflow-hidden rounded-md border border-input">
          <legend className="sr-only">环境</legend>
          {ENVS.map(e => (
            <label key={e.id} className={`inline-flex h-control-md cursor-pointer items-center px-4 text-sm has-checked:font-strong max-md:min-h-touch ${FOCUS_WITHIN} ${e.id === 'production' ? 'has-checked:bg-destructive has-checked:text-destructive-foreground' : 'has-checked:bg-primary has-checked:text-primary-foreground'}`}>
              <input type="radio" name={`${id}-env`} checked={s.env === e.id} onChange={() => dispatch({ type: 'env', value: e.id })} className="sr-only" />
              {e.label}
            </label>
          ))}
        </fieldset>
      </header>

      <div data-env={s.env} className={`flex items-center gap-2 border-y px-5 py-2 text-sm @3xl:px-8 ${s.env === 'production' ? 'border-destructive text-destructive' : 'border-border text-muted-foreground'}`}>
        {s.env === 'production' && <ShieldAlert aria-hidden className="size-4 shrink-0" />}
        {s.env === 'production' ? `生产环境有 ${env.users.toLocaleString('en-US')} 名用户，改动需要确认后才会生效` : `${env.label}环境有 ${env.users} 名内部用户，改动立即生效`}
      </div>

      <p role="status" className="min-h-5 px-5 pt-3 text-sm text-success @3xl:px-8">{s.notice}</p>

      <ul ref={listRef} aria-label={`${env.label}环境的功能`} className="divide-y divide-border px-5 pb-4 @3xl:px-8">
        {s.flags.map(f => {
          const value = f.values[s.env]
          const draft = s.drafts[draftKey(s.env, f.id)]
          const rollout = draft ?? value.rollout
          const pending = s.pending?.flagId === f.id ? s.pending : null
          const risk = pending && assessRisk(f, s.env, pending.next)
          return (
            <li key={f.id} data-flag={f.id} data-enabled={value.enabled} className="py-5">
              <div className="grid grid-cols-1 items-start gap-x-8 gap-y-4 @4xl:grid-cols-12">
                <div className="flex items-start gap-4 @4xl:col-span-6">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={value.enabled}
                    aria-describedby={`${id}-${f.id}-desc`}
                    onClick={() => dispatch({ type: 'toggle', id: f.id })}
                    className={`mt-0.5 inline-flex shrink-0 cursor-pointer items-center rounded-full max-md:min-h-touch ${FOCUS}`}
                  >
                    <span className="sr-only">{f.name}</span>
                    <span aria-hidden className={`flex h-6 w-11 items-center rounded-full border-2 px-0.5 transition-colors motion-reduce:transition-none ${value.enabled ? 'justify-end border-primary bg-primary' : 'justify-start border-muted-foreground bg-background'}`}>
                      <span className={`size-4 rounded-full ${value.enabled ? 'bg-primary-foreground' : 'bg-muted-foreground'}`} />
                    </span>
                  </button>
                  <div className="min-w-0">
                    <h3 className="text-base font-strong">{f.name}</h3>
                    <p id={`${id}-${f.id}-desc`} className="text-sm text-muted-foreground">{f.description}</p>
                    <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-sm">
                      <code className="font-mono">{f.id}</code>
                      <span>{f.owner}</span>
                      {f.critical && <span className="inline-flex items-center gap-1 text-warning"><TriangleAlert aria-hidden className="size-4" />关键功能</span>}
                    </p>
                  </div>
                </div>

                <div className="min-w-0 @4xl:col-span-4">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <label htmlFor={`${id}-${f.id}-rollout`}>灰度比例</label>
                    <span className="font-numeric text-lg font-strong tabular-nums">{rollout}%</span>
                  </div>
                  <input
                    id={`${id}-${f.id}-rollout`}
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={rollout}
                    aria-valuetext={`${rollout}%`}
                    onChange={e => dispatch({ type: 'draft', id: f.id, value: Number(e.target.value) })}
                    className={`mt-1 block w-full cursor-pointer accent-primary max-md:min-h-touch ${FOCUS}`}
                  />
                  <p className="mt-1 text-sm text-muted-foreground">
                    {value.enabled
                      ? `${draft === undefined ? '当前' : '应用后'}约 ${affectedUsers(s.env, { ...value, rollout }).toLocaleString('en-US')} 名用户可见`
                      : '已关闭，没有用户可见'}
                  </p>
                  {draft !== undefined && (
                    <div data-draft={draft} className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={() => { focusSlider(f.id); dispatch({ type: 'apply', id: f.id }) }} className={PRIMARY}>应用 {value.rollout}% 到 {draft}%</button>
                      <button type="button" onClick={() => { focusSlider(f.id); dispatch({ type: 'discard', id: f.id }) }} className={OUTLINE}>撤销</button>
                    </div>
                  )}
                </div>

                <dl className="grid grid-cols-3 gap-2 text-sm @4xl:col-span-2 @4xl:grid-cols-1 @4xl:gap-1">
                  {ENVS.map(e => (
                    <div key={e.id} className={`flex justify-between gap-2 ${e.id === s.env ? 'font-strong' : 'text-muted-foreground'}`}>
                      <dt>{e.label}</dt>
                      <dd className="font-numeric tabular-nums">{f.values[e.id].enabled ? `${f.values[e.id].rollout}%` : '关闭'}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {pending && risk && (
                <form
                  noValidate
                  onSubmit={confirm}
                  onKeyDown={e => e.key === 'Escape' && dispatch({ type: 'cancel' })}
                  aria-labelledby={`${id}-confirm`}
                  data-risk={risk.reasons.length}
                  className="mt-5 rounded-lg border-2 border-destructive bg-card p-5 text-card-foreground"
                >
                  <h4 id={`${id}-confirm`} ref={confirmRef} tabIndex={-1} className="text-lg outline-none" style={HEADING}>在生产环境{describeChange(value, pending.next)}？</h4>
                  <p className="mt-1 text-sm">
                    可见用户从 {affectedUsers(s.env, value).toLocaleString('en-US')} 名变为 {affectedUsers(s.env, pending.next).toLocaleString('en-US')} 名，约 30 秒内生效。
                  </p>
                  {risk.reasons.length > 0 && (
                    <fieldset className="mt-4" aria-describedby={s.error ? `${id}-error` : undefined}>
                      <legend className="text-sm font-strong">逐项确认风险</legend>
                      {risk.reasons.map(r => (
                        <label key={r} className="mt-2 flex cursor-pointer items-start gap-2.5 text-sm max-md:min-h-touch">
                          <input type="checkbox" checked={s.acknowledged.includes(r)} onChange={() => dispatch({ type: 'acknowledge', reason: r })} className={`mt-0.5 size-4 shrink-0 cursor-pointer accent-primary ${FOCUS}`} />
                          {r}
                        </label>
                      ))}
                    </fieldset>
                  )}
                  {s.error && <p id={`${id}-error`} role="alert" className="mt-3 text-sm font-strong text-destructive">{s.error}</p>}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button type="submit" className={`inline-flex h-control-md cursor-pointer items-center rounded-md bg-destructive px-4 text-sm font-strong text-destructive-foreground transition-colors hover:bg-destructive/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>确认改动</button>
                    <button type="button" onClick={() => dispatch({ type: 'cancel' })} className={OUTLINE}>取消</button>
                  </div>
                </form>
              )}
            </li>
          )
        })}
      </ul>

      <div className="border-t border-border bg-card px-5 py-6 text-card-foreground @3xl:px-8">
        <h3 className="flex items-center gap-2 text-lg" style={HEADING}><History aria-hidden className="size-5" />改动记录</h3>
        <ol className="mt-3 flex flex-col gap-2 text-sm">
          {s.audit.map(x => (
            <li key={x.id} data-audit={x.id} className="flex flex-wrap gap-x-4 gap-y-0.5">
              <span className="w-28 shrink-0 text-muted-foreground">{x.time}</span>
              <span>{x.by}在{ENVS.find(e => e.id === x.env)!.label}环境将<span className="font-strong">{flagOf(s, x.flagId).name}</span>{x.text}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
