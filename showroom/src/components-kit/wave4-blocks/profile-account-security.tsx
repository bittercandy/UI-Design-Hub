import { useId, useReducer, type FormEvent } from 'react'
import { Check, CircleAlert, KeyRound, Laptop, LogOut, ShieldCheck, Smartphone } from 'lucide-react'

export type TwoFactorMethod = 'authenticator' | 'security-key'

export type DeviceSession = {
  id: string
  device: string
  kind: 'desktop' | 'mobile'
  location: string
  ip: string
  lastActive: string
  current: boolean
}

export const INITIAL_DEVICES: DeviceSession[] = [
  {
    id: 'dev-1',
    device: 'MacBook Pro 16 · Chrome 131',
    kind: 'desktop',
    location: '中国 · 杭州',
    ip: '122.224.81.19',
    lastActive: '当前在线',
    current: true
  },
  {
    id: 'dev-2',
    device: 'iPhone 16 Pro · 移动客户端',
    kind: 'mobile',
    location: '中国 · 杭州',
    ip: '122.224.81.42',
    lastActive: '18 分钟前',
    current: false
  },
  {
    id: 'dev-3',
    device: 'Linux Workstation · Firefox 133',
    kind: 'desktop',
    location: '中国 · 上海',
    ip: '101.89.142.73',
    lastActive: '昨天 21:05',
    current: false
  }
]

const BACKUP_CODES = ['HUB-7492-K9', 'HUB-3184-M2', 'HUB-9051-Q7', 'HUB-6620-X4']

export type PasswordStrength = {
  score: number
  percent: number
  label: '未输入' | '较弱' | '中等' | '强' | '极强'
  checks: {
    length: boolean
    mixedCase: boolean
    digit: boolean
    symbol: boolean
  }
}

export type SecurityState = {
  twoFactorEnabled: boolean
  twoFactorMethod: TwoFactorMethod
  showBackupCodes: boolean
  newPassword: string
  confirmPassword: string
  passwordUpdatedAt: string
  passwordError: string
  devices: DeviceSession[]
  notice: string
}

export type SecurityAction =
  | { type: 'toggle-2fa' }
  | { type: 'set-2fa-method'; value: TwoFactorMethod }
  | { type: 'toggle-backup-codes' }
  | { type: 'new-password'; value: string }
  | { type: 'confirm-password'; value: string }
  | { type: 'update-password' }
  | { type: 'revoke-device'; id: string }
  | { type: 'revoke-others' }

export const initialSecurityState: SecurityState = {
  twoFactorEnabled: true,
  twoFactorMethod: 'authenticator',
  showBackupCodes: false,
  newPassword: '',
  confirmPassword: '',
  passwordUpdatedAt: '2026-10-14',
  passwordError: '',
  devices: INITIAL_DEVICES,
  notice: ''
}

export function evaluatePasswordStrength(pwd: string): PasswordStrength {
  const checks = {
    length: pwd.length >= 10,
    mixedCase: /[a-z]/.test(pwd) && /[A-Z]/.test(pwd),
    digit: /\d/.test(pwd),
    symbol: /[^A-Za-z0-9]/.test(pwd)
  }
  if (!pwd) return { score: 0, percent: 0, label: '未输入', checks }
  const score = [checks.length, checks.mixedCase, checks.digit, checks.symbol].filter(Boolean).length
  const labels: PasswordStrength['label'][] = ['较弱', '较弱', '中等', '强', '极强']
  return { score, percent: score * 25, label: labels[score], checks }
}

export function computeSecurityScore(state: SecurityState) {
  let score = 40
  if (state.twoFactorEnabled) score += 35
  if (state.passwordUpdatedAt === '刚刚') score += 15
  if (state.devices.length <= 2) score += 10
  return Math.min(100, score)
}

export function securityReducer(s: SecurityState, a: SecurityAction): SecurityState {
  switch (a.type) {
    case 'toggle-2fa': {
      const enabled = !s.twoFactorEnabled
      return {
        ...s,
        twoFactorEnabled: enabled,
        showBackupCodes: enabled ? s.showBackupCodes : false,
        notice: enabled ? '已重新启用双重身份验证（2FA）' : '已关闭双重身份验证，建议尽快重新开启以防凭据泄露'
      }
    }
    case 'set-2fa-method':
      return {
        ...s,
        twoFactorMethod: a.value,
        notice: `主验证方式已切换为「${a.value === 'authenticator' ? '动态认证器应用' : '硬件安全密钥（Passkey）'}」`
      }
    case 'toggle-backup-codes':
      return { ...s, showBackupCodes: !s.showBackupCodes }
    case 'new-password':
      return { ...s, newPassword: a.value, passwordError: '' }
    case 'confirm-password':
      return { ...s, confirmPassword: a.value, passwordError: '' }
    case 'update-password': {
      const strength = evaluatePasswordStrength(s.newPassword)
      if (strength.score < 3) {
        return { ...s, passwordError: '密码强度不足，请至少满足 3 项安全规则（含 10 位以上与混合字符）' }
      }
      if (s.newPassword !== s.confirmPassword) {
        return { ...s, passwordError: '两次输入的新密码不一致，请核对' }
      }
      return {
        ...s,
        newPassword: '',
        confirmPassword: '',
        passwordUpdatedAt: '刚刚',
        passwordError: '',
        notice: '账号密码已更新，其余非当前设备将需要重新登录验证'
      }
    }
    case 'revoke-device': {
      const target = s.devices.find(d => d.id === a.id)
      if (!target || target.current) return s
      return {
        ...s,
        devices: s.devices.filter(d => d.id !== a.id),
        notice: `已强制下线设备「${target.device}」`
      }
    }
    case 'revoke-others': {
      const others = s.devices.filter(d => !d.current)
      if (others.length === 0) return s
      return {
        ...s,
        devices: s.devices.filter(d => d.current),
        notice: `已下线其余 ${others.length} 台登录设备，仅保留当前会话`
      }
    }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function ProfileAccountSecurity({ defaultState = initialSecurityState }: { defaultState?: SecurityState }) {
  const id = useId()
  const [s, dispatch] = useReducer(securityReducer, defaultState)
  const strength = evaluatePasswordStrength(s.newPassword)
  const securityScore = computeSecurityScore(s)
  const otherDeviceCount = s.devices.filter(d => !d.current).length

  const onUpdatePassword = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'update-password' })
  }

  const strengthTone =
    strength.score >= 4 ? 'bg-success' : strength.score === 3 ? 'bg-info' : strength.score === 2 ? 'bg-warning' : 'bg-destructive'

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8 @3xl:py-10">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <h2 id={`${id}-title`} className="flex items-center gap-2 text-2xl" style={HEADING}>
              <ShieldCheck aria-hidden className="size-icon shrink-0 text-primary" />
              账号安全与登录设备
            </h2>
            <p role="status" className="mt-1 min-h-5 text-sm text-muted-foreground">
              {s.notice || '管理双重验证方式、定期轮换高强度密码并核查所有活跃登录会话。'}
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-xl border-(length:--surface-border-width) border-border bg-card px-4 py-2.5 text-card-foreground">
            <div>
              <span className="block text-xs text-muted-foreground">当前防护评分</span>
              <span className="font-numeric text-xl font-strong tabular-nums text-foreground" data-security-score>
                {securityScore} / 100
              </span>
            </div>
            <span className={`rounded-sm px-2 py-0.5 text-xs font-strong ${
              securityScore >= 75 ? 'bg-success text-success-foreground' : 'bg-warning text-warning-foreground'
            }`}>
              {securityScore >= 75 ? '安全稳固' : '建议加固'}
            </span>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 @4xl:grid-cols-12">
          <div className="flex flex-col gap-6 @4xl:col-span-7">
            <div className="rounded-xl border-(length:--surface-border-width) border-border bg-card p-5 text-card-foreground">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg" style={HEADING}>双重身份验证（2FA）</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    登录或导出敏感凭证时要求二次动态校验，阻断凭据撞库风险。
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-strong text-foreground">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={s.twoFactorEnabled}
                    onChange={() => dispatch({ type: 'toggle-2fa' })}
                    className={`size-4 cursor-pointer accent-primary ${FOCUS}`}
                  />
                  {s.twoFactorEnabled ? '已启用' : '已关闭'}
                </label>
              </div>

              <fieldset className="mt-4" disabled={!s.twoFactorEnabled}>
                <legend className="text-xs font-strong text-muted-foreground">优先验证方式</legend>
                <div className="mt-2 grid grid-cols-1 gap-2.5 @xl:grid-cols-2">
                  {([
                    ['authenticator', '动态认证器应用', '支持 1Password / Google Authenticator 6 位口令'],
                    ['security-key', '硬件安全密钥（Passkey）', '支持 Touch ID / YubiKey 防钓鱼 WebAuthn 签名']
                  ] as const).map(([val, label, desc]) => (
                    <label
                      key={val}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-lg border-(length:--surface-border-width) p-3 text-sm transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring motion-reduce:transition-none ${
                        s.twoFactorMethod === val && s.twoFactorEnabled
                          ? 'border-primary bg-surface-sunken'
                          : 'border-border bg-background hover:bg-accent hover:text-accent-foreground'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`${id}-2fa-method`}
                        value={val}
                        checked={s.twoFactorMethod === val}
                        onChange={() => dispatch({ type: 'set-2fa-method', value: val })}
                        className="mt-1 size-4 cursor-pointer accent-primary"
                      />
                      <span>
                        <span className="block font-strong text-foreground">{label}</span>
                        <span className="block text-xs text-muted-foreground">{desc}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="mt-4 border-t border-border pt-3">
                <button
                  type="button"
                  aria-expanded={s.showBackupCodes}
                  aria-controls={`${id}-backup-codes`}
                  aria-disabled={!s.twoFactorEnabled}
                  onClick={() => {
                    if (s.twoFactorEnabled) dispatch({ type: 'toggle-backup-codes' })
                  }}
                  className={`inline-flex h-control-sm cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 text-xs font-strong text-foreground transition-colors not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-accent-foreground aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                >
                  <KeyRound aria-hidden className="size-3.5" />
                  {s.showBackupCodes ? '隐藏备用恢复码' : '查看备用恢复码'}
                </button>

                <div id={`${id}-backup-codes`} hidden={!s.showBackupCodes} className="mt-3 rounded-lg border border-border bg-surface-sunken p-3">
                  <p className="text-xs text-muted-foreground">每组恢复码仅限离线紧急登录使用一次：</p>
                  <ul className="mt-2 grid grid-cols-2 gap-2 font-mono text-xs text-foreground">
                    {BACKUP_CODES.map(code => (
                      <li key={code} className="rounded-sm border border-border bg-card px-2.5 py-1.5 text-center">
                        {code}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <form
              noValidate
              onSubmit={onUpdatePassword}
              className="rounded-xl border-(length:--surface-border-width) border-border bg-card p-5 text-card-foreground"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-lg" style={HEADING}>登录密码与强度评估</h3>
                <span className="font-numeric text-xs text-muted-foreground tabular-nums">
                  上次更新：{s.passwordUpdatedAt}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 @xl:grid-cols-2">
                <div>
                  <label htmlFor={`${id}-new-pwd`} className="mb-1.5 block text-sm font-strong">新密码</label>
                  <input
                    id={`${id}-new-pwd`}
                    type="password"
                    autoComplete="new-password"
                    value={s.newPassword}
                    onChange={e => dispatch({ type: 'new-password', value: e.target.value })}
                    aria-invalid={!!s.passwordError}
                    aria-describedby={`${id}-pwd-note`}
                    placeholder="至少 10 位含大小写与数字"
                    className={`h-control-md w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`}
                  />
                </div>
                <div>
                  <label htmlFor={`${id}-confirm-pwd`} className="mb-1.5 block text-sm font-strong">确认新密码</label>
                  <input
                    id={`${id}-confirm-pwd`}
                    type="password"
                    autoComplete="new-password"
                    value={s.confirmPassword}
                    onChange={e => dispatch({ type: 'confirm-password', value: e.target.value })}
                    aria-invalid={!!s.passwordError}
                    placeholder="再次输入新密码"
                    className={`h-control-md w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`}
                  />
                </div>
              </div>

              <div className="mt-4 rounded-lg border border-border bg-surface-sunken p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-strong text-foreground">实时强度评估</span>
                  <span className="font-strong text-foreground" data-password-strength={strength.label}>
                    {strength.label}（{strength.percent}%）
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label="密码强度评估"
                  aria-valuenow={strength.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted"
                >
                  <div className={`h-full rounded-full ${strengthTone}`} style={{ width: `${strength.percent}%` }} />
                </div>
                <ul className="mt-3 grid grid-cols-2 gap-1.5 text-xs">
                  {([
                    [strength.checks.length, '长度不少于 10 位'],
                    [strength.checks.mixedCase, '包含大小写字母'],
                    [strength.checks.digit, '包含数字 0–9'],
                    [strength.checks.symbol, '包含特殊符号']
                  ] as const).map(([passed, label]) => (
                    <li key={label} className={`inline-flex items-center gap-1.5 ${passed ? 'text-success' : 'text-muted-foreground'}`}>
                      <Check aria-hidden className="size-3.5 shrink-0" />
                      {label}
                    </li>
                  ))}
                </ul>
              </div>

              <p
                id={`${id}-pwd-note`}
                role={s.passwordError ? 'alert' : undefined}
                className={`mt-3 flex items-center gap-1.5 text-xs ${s.passwordError ? 'text-destructive' : 'text-muted-foreground'}`}
              >
                {s.passwordError && <CircleAlert aria-hidden className="size-3.5 shrink-0" />}
                {s.passwordError || '密码需至少满足以上 3 项规则，不建议复用其他平台密码。'}
              </p>

              <div className="mt-4 flex justify-end">
                <button
                  type="submit"
                  className={`inline-flex h-control-md cursor-pointer items-center rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                >
                  更新登录密码
                </button>
              </div>
            </form>
          </div>

          <div className="rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-5 @4xl:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
              <div>
                <h3 className="text-lg" style={HEADING}>活跃登录设备</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">共 {s.devices.length} 台设备持有有效会话令牌</p>
              </div>
              <button
                type="button"
                aria-disabled={otherDeviceCount === 0}
                onClick={() => dispatch({ type: 'revoke-others' })}
                className={`inline-flex h-control-sm cursor-pointer items-center gap-1 rounded-md border border-input bg-background px-3 text-xs font-strong text-destructive transition-colors not-aria-disabled:hover:bg-accent aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
              >
                <LogOut aria-hidden className="size-3.5" />
                下线其余设备
              </button>
            </div>

            <ul className="mt-4 flex flex-col gap-3" aria-label="活跃设备列表">
              {s.devices.map(dev => (
                <li
                  key={dev.id}
                  data-device-id={dev.id}
                  className="rounded-lg border-(length:--surface-border-width) border-border bg-card p-4 text-card-foreground"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      {dev.kind === 'desktop' ? (
                        <Laptop aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                      ) : (
                        <Smartphone aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-strong text-foreground">{dev.device}</span>
                          {dev.current && (
                            <span className="rounded-sm bg-success px-2 py-0.5 text-xs font-strong text-success-foreground">
                              当前设备
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {dev.location} · <span className="font-mono">{dev.ip}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">最近活跃：{dev.lastActive}</p>
                      </div>
                    </div>

                    {!dev.current && (
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'revoke-device', id: dev.id })}
                        className={`inline-flex h-control-sm shrink-0 cursor-pointer items-center gap-1 rounded-md border border-input bg-background px-2.5 text-xs font-strong text-destructive transition-colors hover:bg-accent motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                      >
                        <LogOut aria-hidden className="size-3.5" />
                        下线
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
