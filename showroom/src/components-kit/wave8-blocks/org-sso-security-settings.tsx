import { useEffect, useId, useReducer, useRef, type FormEvent, type ReactNode } from 'react'
import { CircleAlert, CircleCheck, Clock3, Copy, LoaderCircle } from 'lucide-react'

export type Protocol = 'saml' | 'oidc'
export type Field = { key: string; label: string; hint: string; kind: 'text' | 'url' | 'cert' }
export type DomainStatus = 'verified' | 'pending' | 'failed'
export type Domain = { name: string; status: DomainStatus; record: string }

export const PROTOCOLS: Record<Protocol, { label: string; fields: Field[] }> = {
  saml: {
    label: 'SAML 2.0',
    fields: [
      { key: 'entityId', label: '身份提供商标识', hint: '也叫 Entity ID', kind: 'text' },
      { key: 'ssoUrl', label: '登录地址', hint: '以 https 开头', kind: 'url' },
      { key: 'cert', label: '签名证书', hint: 'PEM 格式，包含首尾两行', kind: 'cert' }
    ]
  },
  oidc: {
    label: 'OIDC',
    fields: [
      { key: 'issuer', label: '签发地址', hint: '也叫 Issuer，以 https 开头', kind: 'url' },
      { key: 'clientId', label: '客户端 ID', hint: '在身份提供商的应用详情里', kind: 'text' }
    ]
  }
}
export const ORG = { name: '衡准会计师事务所', members: 46, withoutMfa: 9, backupAdmin: '郑予安' }
export const GRACE_DAYS = [0, 7, 14]

export type Values = Record<string, string>
/** 保存后才生效的部分 */
export type Policy = { protocol: Protocol; values: Values; enforceSso: boolean; mfa: boolean; grace: number }
export type SecurityState = {
  saved: Policy
  draft: Policy
  errors: Values
  test: 'idle' | 'running' | 'passed'
  domains: Domain[]
  checking: string | null
  newDomain: string
  domainError: string
  /** 反馈显示在操作发生的那一区 */
  notice: { at: 'domain' | 'policy'; text: string } | null
}
export type SecurityAction =
  | { type: 'protocol'; value: Protocol }
  | { type: 'value'; key: string; value: string }
  | { type: 'test' }
  | { type: 'test-done' }
  | { type: 'enforce-sso' }
  | { type: 'mfa' }
  | { type: 'grace'; value: number }
  | { type: 'new-domain'; value: string }
  | { type: 'add-domain' }
  | { type: 'check'; name: string }
  | { type: 'check-done' }
  | { type: 'notice'; value: string }
  | { type: 'save' }
  | { type: 'discard' }

const POLICY: Policy = {
  protocol: 'saml',
  values: {
    entityId: 'https://idp.hengzhun.example/saml',
    ssoUrl: 'https://idp.hengzhun.example/saml/login',
    cert: '-----BEGIN CERTIFICATE-----\nMIIC8DCCAdigAwIBAgIQexample\n-----END CERTIFICATE-----',
    issuer: '',
    clientId: ''
  },
  enforceSso: false, mfa: false, grace: 7
}
export const initialSecurityState: SecurityState = {
  saved: POLICY, draft: POLICY, errors: {}, test: 'idle', checking: null, newDomain: '', domainError: '', notice: null,
  domains: [
    { name: 'hengzhun.example', status: 'verified', record: 'hub-verify=5e2a71' },
    { name: 'hz-tax.example', status: 'pending', record: 'hub-verify=c908d4' },
    { name: 'hengzhun-sh.example', status: 'failed', record: 'hub-verify=17fb36' }
  ]
}

export function connectionErrors(p: Policy): Values {
  const errors: Values = {}
  for (const f of PROTOCOLS[p.protocol].fields) {
    const value = p.values[f.key].trim()
    if (!value) errors[f.key] = `请填写${f.label}`
    else if (f.kind === 'url' && !(URL.canParse(value) && new URL(value).protocol === 'https:')) errors[f.key] = '需要完整的 https 地址'
    else if (f.kind === 'cert' && !/^-----BEGIN CERTIFICATE-----[\s\S]+-----END CERTIFICATE-----$/.test(value)) errors[f.key] = '证书不完整，请连同首尾两行一起粘贴'
  }
  return errors
}

export function domainProblem(name: string, domains: Domain[]) {
  const value = name.trim().toLowerCase()
  if (!value) return '请填写域名'
  if (!/^(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z]{2,}$/.test(value)) return '只填域名，例如 example.com'
  return domains.some(d => d.name === value) ? '这个域名已经添加过' : ''
}

/** 强制单点登录前必须满足的条件，否则可能把所有人锁在外面 */
export function ssoBlockers(s: Pick<SecurityState, 'domains' | 'test'>) {
  return [
    s.domains.some(d => d.status === 'verified') ? '' : '至少验证一个域名',
    s.test === 'passed' ? '' : '用当前配置测试连接并通过'
  ].filter(Boolean)
}
export const isDirty = (s: SecurityState) => JSON.stringify(s.saved) !== JSON.stringify(s.draft)

/** 保存后谁会受到影响 */
export function impactOf(saved: Policy, draft: Policy): string[] {
  const out: string[] = []
  if (draft.enforceSso && !saved.enforceSso) out.push(`${ORG.members - 1} 人只能通过 ${PROTOCOLS[draft.protocol].label} 登录，备用管理员${ORG.backupAdmin}仍可用密码`)
  if (!draft.enforceSso && saved.enforceSso) out.push('所有人都可以重新使用密码登录')
  if (draft.mfa && (!saved.mfa || saved.grace !== draft.grace)) out.push(`${ORG.withoutMfa} 人还没设置二次验证，${draft.grace ? `${draft.grace} 天后` : '下次登录时'}必须完成设置`)
  if (!draft.mfa && saved.mfa) out.push('二次验证改为自愿开启')
  if (JSON.stringify([draft.protocol, draft.values]) !== JSON.stringify([saved.protocol, saved.values])) out.push('更新身份提供商的连接配置')
  return out
}

/** 改动连接配置后，之前的测试结果不再可信，强制登录也要一并撤下 */
const editConnection = (s: SecurityState, patch: Partial<Policy>): SecurityState => ({ ...s, draft: { ...s.draft, ...patch, enforceSso: false }, test: 'idle', notice: null })

export function securityReducer(s: SecurityState, a: SecurityAction): SecurityState {
  switch (a.type) {
    case 'protocol': return a.value === s.draft.protocol ? s : { ...editConnection(s, { protocol: a.value }), errors: {} }
    case 'value': {
      const { [a.key]: _, ...errors } = s.errors
      return { ...editConnection(s, { values: { ...s.draft.values, [a.key]: a.value } }), errors }
    }
    case 'test': {
      const errors = connectionErrors(s.draft)
      return { ...s, errors, test: Object.keys(errors).length ? 'idle' : 'running', notice: null }
    }
    case 'test-done': return s.test === 'running' ? { ...s, test: 'passed' } : s
    case 'enforce-sso':
      if (!s.draft.enforceSso && ssoBlockers(s).length > 0) return s
      return { ...s, draft: { ...s.draft, enforceSso: !s.draft.enforceSso }, notice: null }
    case 'mfa': return { ...s, draft: { ...s.draft, mfa: !s.draft.mfa }, notice: null }
    case 'grace': return GRACE_DAYS.includes(a.value) ? { ...s, draft: { ...s.draft, grace: a.value }, notice: null } : s
    case 'new-domain': return { ...s, newDomain: a.value, domainError: '' }
    case 'add-domain': {
      const domainError = domainProblem(s.newDomain, s.domains)
      if (domainError) return { ...s, domainError }
      const name = s.newDomain.trim().toLowerCase()
      return { ...s, newDomain: '', domains: [...s.domains, { name, status: 'pending', record: `hub-verify=${(0xa10000 + s.domains.length * 4099).toString(16)}` }], notice: { at: 'domain', text: `已添加 ${name}，请到域名服务商处添加记录` } }
    }
    case 'check': return s.checking ? s : { ...s, checking: a.name, notice: null }
    case 'check-done': {
      // 演示：等待中的域名会通过，记录写错的仍然失败
      const target = s.domains.find(d => d.name === s.checking)
      if (!target) return { ...s, checking: null }
      const status: DomainStatus = target.status === 'failed' ? 'failed' : 'verified'
      return { ...s, checking: null, domains: s.domains.map(d => (d === target ? { ...d, status } : d)), notice: { at: 'domain', text: status === 'verified' ? `${target.name} 已通过验证` : `${target.name} 的记录仍不一致` } }
    }
    case 'notice': return { ...s, notice: { at: 'domain', text: a.value } }
    case 'save': {
      const errors = connectionErrors(s.draft)
      if (Object.keys(errors).length) return { ...s, errors, notice: null }
      return isDirty(s) ? { ...s, saved: s.draft, errors: {}, notice: { at: 'policy', text: '安全策略已保存' } } : s
    }
    case 'discard': return { ...s, draft: s.saved, errors: {}, test: s.saved.enforceSso ? 'passed' : 'idle', notice: { at: 'policy', text: '已放弃更改' } }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const FIELD = `mt-1 w-full rounded-md border border-input bg-background px-3 text-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`
const BUTTON = `inline-flex h-control-md shrink-0 cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`
const PRIMARY = `inline-flex h-control-md cursor-pointer items-center rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`
const ROW = 'grid grid-cols-1 gap-x-8 gap-y-4 border-t border-border px-5 py-7 @3xl:px-8 @4xl:grid-cols-12'
const STATUS: Record<DomainStatus, { label: string; note: string; tone: string; Icon: typeof Clock3 }> = {
  verified: { label: '已验证', note: '该域名的邮箱可以使用单点登录', tone: 'text-success', Icon: CircleCheck },
  pending: { label: '等待验证', note: '在域名服务商处添加下面的 TXT 记录，生效后点“检查”', tone: 'text-warning', Icon: Clock3 },
  failed: { label: '验证失败', note: '找到了 TXT 记录，但值不一致。请改成下面的值', tone: 'text-destructive', Icon: CircleAlert }
}

function PolicySwitch({ id, label, on, disabled, onToggle, children }: { id: string; label: string; on: boolean; disabled?: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-5 py-4">
      <div className="min-w-0">
        <h4 id={`${id}-label`} className="font-strong">{label}</h4>
        <div id={`${id}-note`} className="mt-0.5 text-sm text-muted-foreground">{children}</div>
      </div>
      <button type="button" role="switch" aria-checked={on} aria-disabled={disabled} aria-labelledby={`${id}-label`} aria-describedby={`${id}-note`} onClick={() => { if (!disabled) onToggle() }} className={`group inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-md text-sm aria-disabled:cursor-not-allowed max-md:min-h-touch ${FOCUS}`}>
        <span aria-hidden className="w-8 text-right">{on ? '开' : '关'}</span>
        <span aria-hidden className={`inline-flex h-6 w-11 items-center rounded-full border p-0.5 transition-colors motion-reduce:transition-none ${on ? 'border-primary bg-primary' : 'border-input bg-muted'} ${disabled ? 'opacity-50' : ''}`}>
          <span className={`size-4 rounded-full transition-transform motion-reduce:transition-none ${on ? 'translate-x-5 bg-primary-foreground' : 'bg-foreground'}`} />
        </span>
      </button>
    </div>
  )
}

export function OrgSsoSecuritySettings({ defaultState = initialSecurityState }: { defaultState?: SecurityState }) {
  const id = useId()
  const [s, dispatch] = useReducer(securityReducer, defaultState)
  const rootRef = useRef<HTMLElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const { draft } = s
  const blockers = ssoBlockers(s)
  const impact = impactOf(s.saved, draft)

  useEffect(() => {
    if (s.test !== 'running') return
    const timer = setTimeout(() => dispatch({ type: 'test-done' }), 900)
    return () => clearTimeout(timer)
  }, [s.test])
  useEffect(() => {
    if (!s.checking) return
    const timer = setTimeout(() => dispatch({ type: 'check-done' }), 900)
    return () => clearTimeout(timer)
  }, [s.checking])

  const focusField = (key: string) => rootRef.current?.querySelector<HTMLElement>(`[data-field="${key}"]`)?.focus()
  const attempt = (type: 'test' | 'save') => {
    dispatch({ type })
    const [first] = Object.keys(connectionErrors(draft))
    if (first) focusField(first)
    else if (type === 'save') headingRef.current?.focus()
  }
  const addDomain = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'add-domain' })
    focusField('domain')
  }
  const copy = async (record: string) => {
    try {
      await navigator.clipboard.writeText(record)
      dispatch({ type: 'notice', value: `已复制 ${record}` })
    } catch {
      dispatch({ type: 'notice', value: '浏览器不允许访问剪贴板，请选中记录手动复制' })
    }
  }

  return (
    <section ref={rootRef} aria-label="单点登录与安全策略" className="@container bg-background text-foreground">
      <header className="px-5 pt-8 pb-6 @3xl:px-8">
        <h2 ref={headingRef} tabIndex={-1} className="text-2xl outline-none" style={HEADING}>登录与安全</h2>
        <p className="mt-1 text-sm text-muted-foreground">{ORG.name}，{ORG.members} 名成员，{s.saved.enforceSso ? `统一用 ${PROTOCOLS[s.saved.protocol].label} 登录` : '目前用密码登录'}</p>
        <p role="status" className="mt-1 text-sm">{s.notice?.at === 'policy' && s.notice.text}</p>
      </header>

      <div className={ROW}>
        <div className="@4xl:col-span-4">
          <h3 className="text-lg" style={HEADING}>公司域名</h3>
          <p className="mt-1 text-sm text-muted-foreground">证明域名属于你们，才能接管这些邮箱的登录。</p>
        </div>
        <div className="min-w-0 @4xl:col-span-8">
          <ul className="divide-y divide-border border-y border-border">
            {s.domains.map(d => {
              const { label, note, tone, Icon } = STATUS[d.status]
              const busy = s.checking === d.name
              return (
                <li key={d.name} data-domain={d.name} data-status={d.status} className="py-4">
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                    <h4 className="min-w-0 font-strong break-all">{d.name}</h4>
                    <span className={`inline-flex items-center gap-1.5 text-sm font-strong ${tone}`}><Icon aria-hidden className="size-4" />{label}</span>
                  </div>
                  <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>
                  {d.status !== 'verified' && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <code className="min-w-0 rounded-sm bg-surface-sunken px-2 py-1.5 font-mono text-sm break-all">{d.record}</code>
                      <button type="button" onClick={() => copy(d.record)} className={BUTTON}><Copy aria-hidden className="size-4" />复制<span className="sr-only">{d.name} 的记录</span></button>
                      <button type="button" disabled={s.checking !== null && !busy} aria-disabled={busy} onClick={() => dispatch({ type: 'check', name: d.name })} className={BUTTON}>{busy && <LoaderCircle aria-hidden className="size-4" />}{busy ? '检查中' : '检查'}<span className="sr-only"> {d.name}</span></button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
          <p role="status" className="mt-2 min-h-5 text-sm break-words">{s.notice?.at === 'domain' && s.notice.text}</p>
          <form noValidate onSubmit={addDomain} className="mt-2">
            <label htmlFor={`${id}-domain`} className="block text-sm font-strong">添加域名</label>
            <div className="flex flex-wrap items-end gap-2">
              <input id={`${id}-domain`} data-field="domain" autoComplete="off" autoCapitalize="none" spellCheck={false} value={s.newDomain} onChange={e => dispatch({ type: 'new-domain', value: e.target.value })} aria-invalid={Boolean(s.domainError)} aria-describedby={s.domainError ? `${id}-domain-error` : undefined} className={`${FIELD} h-control-md max-w-xs min-w-0 flex-1`} />
              <button type="submit" className={BUTTON}>添加</button>
            </div>
            {s.domainError && <p id={`${id}-domain-error`} role="alert" className="mt-1.5 text-sm text-destructive">{s.domainError}</p>}
          </form>
        </div>
      </div>

      <div className={ROW}>
        <div className="@4xl:col-span-4">
          <h3 className="text-lg" style={HEADING}>身份提供商</h3>
          <p className="mt-1 text-sm text-muted-foreground">成员在这里验证身份，再回到本系统。</p>
        </div>
        <div className="min-w-0 @4xl:col-span-8">
          <fieldset className="min-w-0 inline-flex overflow-hidden rounded-md border border-input">
            <legend className="sr-only">连接协议</legend>
            {(Object.keys(PROTOCOLS) as Protocol[]).map(p => (
              <label key={p} className="relative inline-flex h-control-md cursor-pointer items-center px-5 text-sm has-checked:bg-primary has-checked:font-strong has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring max-md:min-h-touch">
                <input type="radio" name={`${id}-protocol`} checked={draft.protocol === p} onChange={() => dispatch({ type: 'protocol', value: p })} className="sr-only" />{PROTOCOLS[p].label}
              </label>
            ))}
          </fieldset>
          <div data-protocol={draft.protocol} className="mt-5 flex flex-col gap-4">
            {PROTOCOLS[draft.protocol].fields.map(f => {
              const error = s.errors[f.key]
              const shared = {
                id: `${id}-${f.key}`, 'data-field': f.key, value: draft.values[f.key], spellCheck: false, 'aria-invalid': Boolean(error), 'aria-describedby': `${id}-${f.key}-note`,
                onChange: (e: { target: { value: string } }) => dispatch({ type: 'value', key: f.key, value: e.target.value })
              }
              return (
                <div key={f.key}>
                  <label htmlFor={shared.id} className="block text-sm font-strong">{f.label}</label>
                  {f.kind === 'cert' ? <textarea {...shared} rows={4} className={`${FIELD} py-2 font-mono text-sm break-all`} /> : <input {...shared} inputMode={f.kind === 'url' ? 'url' : undefined} autoComplete="off" className={`${FIELD} h-control-lg`} />}
                  <p id={`${id}-${f.key}-note`} className={`mt-1 text-sm ${error ? 'text-destructive' : 'text-muted-foreground'}`}>{error ?? f.hint}</p>
                </div>
              )
            })}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="button" aria-disabled={s.test === 'running'} onClick={() => { if (s.test !== 'running') attempt('test') }} className={BUTTON}>{s.test === 'running' && <LoaderCircle aria-hidden className="size-4" />}{s.test === 'running' ? '测试中' : '测试连接'}</button>
            <p role="status" data-test={s.test} className={`text-sm ${s.test === 'passed' ? 'text-success' : 'text-muted-foreground'}`}>{s.test === 'passed' ? '连接正常，可以用它登录' : s.test === 'idle' ? '改动配置后需要重新测试' : ''}</p>
          </div>
        </div>
      </div>

      <div className={ROW}>
        <div className="@4xl:col-span-4">
          <h3 className="text-lg" style={HEADING}>登录要求</h3>
          <p className="mt-1 text-sm text-muted-foreground">对全部成员生效，保存后才会执行。</p>
        </div>
        <div className="min-w-0 divide-y divide-border border-y border-border @4xl:col-span-8">
          <PolicySwitch id={`${id}-sso`} label="只允许单点登录" on={draft.enforceSso} disabled={!draft.enforceSso && blockers.length > 0} onToggle={() => dispatch({ type: 'enforce-sso' })}>
            {!draft.enforceSso && blockers.length > 0 ? `开启前需要：${blockers.join('；')}` : `停用密码登录。备用管理员${ORG.backupAdmin}不受限制，以防身份提供商故障`}
          </PolicySwitch>
          <div>
            <PolicySwitch id={`${id}-mfa`} label="必须开启二次验证" on={draft.mfa} onToggle={() => dispatch({ type: 'mfa' })}>
              {ORG.members} 人中有 {ORG.members - ORG.withoutMfa} 人已经开启
            </PolicySwitch>
            {draft.mfa && (
              <div className="flex flex-wrap items-center gap-2 pb-4 text-sm">
                <label htmlFor={`${id}-grace`}>还没开启的人</label>
                <select id={`${id}-grace`} value={draft.grace} onChange={e => dispatch({ type: 'grace', value: Number(e.target.value) })} className={`h-control-md cursor-pointer rounded-md border border-input bg-background px-3 text-foreground max-md:min-h-touch ${FOCUS}`}>
                  {GRACE_DAYS.map(d => <option key={d} value={d}>{d ? `给 ${d} 天时间` : '下次登录时设置'}</option>)}
                </select>
              </div>
            )}
          </div>
        </div>
      </div>

      {isDirty(s) && (
        <div data-dirty="true" role="region" aria-label="未保存的更改" className="sticky bottom-0 flex flex-wrap items-center justify-between gap-4 border-t-2 border-primary bg-card px-5 py-4 text-card-foreground @3xl:px-8">
          <div className="min-w-0 text-sm">
            <p className="font-strong">保存后</p>
            <ul>{impact.map(x => <li key={x}>{x}</li>)}</ul>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => attempt('save')} className={PRIMARY}>保存更改</button>
            <button type="button" onClick={() => { dispatch({ type: 'discard' }); headingRef.current?.focus() }} className={BUTTON}>放弃</button>
          </div>
        </div>
      )}
    </section>
  )
}
