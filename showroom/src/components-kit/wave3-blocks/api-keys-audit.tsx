import { useEffect, useId, useReducer, useRef, type FormEvent } from 'react'
import { Check, CircleAlert, Copy, Eye, EyeOff, KeyRound, Plus, Trash2 } from 'lucide-react'

export type KeyEnv = 'live' | 'test'
export type ApiScope = 'docs:read' | 'docs:write' | 'webhooks:manage' | 'billing:read'

export const ALL_SCOPES: { id: ApiScope; label: string }[] = [
  { id: 'docs:read', label: '读取文稿' },
  { id: 'docs:write', label: '写入文稿' },
  { id: 'webhooks:manage', label: '管理回调' },
  { id: 'billing:read', label: '读取账单' }
]

export type ApiKeyItem = {
  id: string
  name: string
  env: KeyEnv
  secret: string
  scopes: ApiScope[]
  lastUsed: string
  revoked: boolean
}

export type AuditLogItem = {
  id: string
  time: string
  method: 'GET' | 'POST' | 'DELETE'
  path: string
  status: number
  keyName: string
  latencyMs: number
}

export const INITIAL_KEYS: ApiKeyItem[] = [
  {
    id: 'key-1',
    name: '生产构建同步',
    env: 'live',
    secret: 'hub_live_9k3m8q2p4v7r1x6c7f2a',
    scopes: ['docs:read', 'docs:write'],
    lastUsed: '3 分钟前',
    revoked: false
  },
  {
    id: 'key-2',
    name: '账单对账任务',
    env: 'live',
    secret: 'hub_live_4n8t2w5z9b1j6h3d8e1c',
    scopes: ['billing:read'],
    lastUsed: '1 小时前',
    revoked: false
  },
  {
    id: 'key-3',
    name: '本地集成联调',
    env: 'test',
    secret: 'hub_test_7p2c5m9k1r4v8s3q4a9b',
    scopes: ['docs:read', 'webhooks:manage'],
    lastUsed: '昨天 19:40',
    revoked: false
  }
]

export const INITIAL_AUDIT_LOGS: AuditLogItem[] = [
  { id: 'a1', time: '18:04:12', method: 'POST', path: '/v1/tokens/export', status: 200, keyName: '生产构建同步', latencyMs: 84 },
  { id: 'a2', time: '17:58:03', method: 'GET', path: '/v1/invoices?cycle=2026-12', status: 200, keyName: '账单对账任务', latencyMs: 62 },
  { id: 'a3', time: '17:41:29', method: 'POST', path: '/v1/webhooks/dispatch', status: 429, keyName: '本地集成联调', latencyMs: 19 },
  { id: 'a4', time: '17:12:45', method: 'DELETE', path: '/v1/drafts/legacy-91', status: 401, keyName: '旧版构建密钥', latencyMs: 11 }
]

export type AuditFilter = 'all' | 'ok' | 'error'

export type ApiKeysState = {
  keys: ApiKeyItem[]
  logs: AuditLogItem[]
  revealedIds: string[]
  copiedId: string | null
  createOpen: boolean
  draftName: string
  draftEnv: KeyEnv
  draftScopes: ApiScope[]
  error: string
  failures: number
  auditFilter: AuditFilter
  notice: string
}

export type ApiKeysAction =
  | { type: 'toggle-reveal'; id: string }
  | { type: 'copy'; id: string }
  | { type: 'revoke'; id: string }
  | { type: 'toggle-create' }
  | { type: 'draft-name'; value: string }
  | { type: 'draft-env'; value: KeyEnv }
  | { type: 'toggle-scope'; scope: ApiScope }
  | { type: 'create' }
  | { type: 'audit-filter'; value: AuditFilter }

export const initialApiKeysState: ApiKeysState = {
  keys: INITIAL_KEYS,
  logs: INITIAL_AUDIT_LOGS,
  revealedIds: [],
  copiedId: null,
  createOpen: false,
  draftName: '',
  draftEnv: 'live',
  draftScopes: ['docs:read'],
  error: '',
  failures: 0,
  auditFilter: 'all',
  notice: ''
}

export function maskSecret(secret: string) {
  const prefix = secret.slice(0, 9)
  const suffix = secret.slice(-4)
  return `${prefix}••••••••${suffix}`
}

export function filterAuditLogs(logs: AuditLogItem[], filter: AuditFilter) {
  if (filter === 'ok') return logs.filter(l => l.status >= 200 && l.status < 300)
  if (filter === 'error') return logs.filter(l => l.status >= 400)
  return logs
}

export function apiKeysReducer(s: ApiKeysState, a: ApiKeysAction): ApiKeysState {
  switch (a.type) {
    case 'toggle-reveal': {
      const target = s.keys.find(k => k.id === a.id)
      if (!target || target.revoked) return s
      const shown = s.revealedIds.includes(a.id)
      return {
        ...s,
        revealedIds: shown ? s.revealedIds.filter(x => x !== a.id) : [...s.revealedIds, a.id],
        notice: shown ? `已重新脱敏「${target.name}」` : `已明文显示「${target.name}」，请勿在公开屏幕留存`
      }
    }
    case 'copy': {
      const target = s.keys.find(k => k.id === a.id)
      if (!target || target.revoked) return s
      return { ...s, copiedId: a.id, notice: `已复制「${target.name}」的访问密钥` }
    }
    case 'revoke': {
      const target = s.keys.find(k => k.id === a.id)
      if (!target || target.revoked) return s
      return {
        ...s,
        keys: s.keys.map(k => (k.id === a.id ? { ...k, revoked: true } : k)),
        revealedIds: s.revealedIds.filter(x => x !== a.id),
        logs: [
          {
            id: `a-${s.logs.length + 1}`,
            time: '刚刚',
            method: 'DELETE',
            path: `/v1/keys/${target.id}`,
            status: 200,
            keyName: target.name,
            latencyMs: 24
          },
          ...s.logs
        ],
        notice: `已吊销「${target.name}」，使用该密钥的新请求将立即被拒绝`
      }
    }
    case 'toggle-create':
      return { ...s, createOpen: !s.createOpen, error: '' }
    case 'draft-name':
      return { ...s, draftName: a.value, error: '' }
    case 'draft-env':
      return { ...s, draftEnv: a.value }
    case 'toggle-scope': {
      const exists = s.draftScopes.includes(a.scope)
      const draftScopes = exists ? s.draftScopes.filter(x => x !== a.scope) : [...s.draftScopes, a.scope]
      return { ...s, draftScopes, error: '' }
    }
    case 'create': {
      const name = s.draftName.trim()
      if (!name) return { ...s, error: '请填写密钥用途名称', failures: s.failures + 1 }
      if (s.draftScopes.length === 0) return { ...s, error: '至少选择一个接口作用域', failures: s.failures + 1 }
      const seq = s.keys.length + 1
      const id = `key-${seq}`
      const secret = `hub_${s.draftEnv}_${seq}x9m2q4v7r1c8k5n${seq}e`
      const created: ApiKeyItem = {
        id,
        name,
        env: s.draftEnv,
        secret,
        scopes: [...s.draftScopes],
        lastUsed: '尚未使用',
        revoked: false
      }
      return {
        ...s,
        keys: [created, ...s.keys],
        revealedIds: [...s.revealedIds, id],
        logs: [
          {
            id: `a-${s.logs.length + 1}`,
            time: '刚刚',
            method: 'POST',
            path: '/v1/keys',
            status: 200,
            keyName: name,
            latencyMs: 31
          },
          ...s.logs
        ],
        createOpen: false,
        draftName: '',
        draftScopes: ['docs:read'],
        error: '',
        notice: `已签发新密钥「${name}」，当前已自动明文展示`
      }
    }
    case 'audit-filter':
      return { ...s, auditFilter: a.value }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function ApiKeysAudit({ defaultState = initialApiKeysState }: { defaultState?: ApiKeysState }) {
  const id = useId()
  const [s, dispatch] = useReducer(apiKeysReducer, defaultState)
  const nameInput = useRef<HTMLInputElement>(null)
  const visibleLogs = filterAuditLogs(s.logs, s.auditFilter)

  useEffect(() => {
    if (s.failures > 0) nameInput.current?.focus()
  }, [s.failures])

  const submitCreate = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'create' })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8 @3xl:py-10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 id={`${id}-title`} className="flex items-center gap-2 text-2xl" style={HEADING}>
              <KeyRound aria-hidden className="size-icon shrink-0 text-primary" />
              API 密钥与调用审计
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">按最小权限原则分配作用域，随时核查近期密钥调用状态。</p>
          </div>
          <button
            type="button"
            aria-expanded={s.createOpen}
            aria-controls={`${id}-create`}
            onClick={() => dispatch({ type: 'toggle-create' })}
            className={`inline-flex h-control-md cursor-pointer items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
          >
            <Plus aria-hidden className="size-4 shrink-0" />
            {s.createOpen ? '取消新建' : '新建密钥'}
          </button>
        </div>

        <form
          id={`${id}-create`}
          noValidate
          hidden={!s.createOpen}
          onSubmit={submitCreate}
          className="mt-5 rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-4 @2xl:p-5"
        >
          <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-12">
            <div className="@3xl:col-span-6">
              <label htmlFor={`${id}-key-name`} className="mb-1.5 block text-sm font-strong">密钥名称</label>
              <input
                ref={nameInput}
                id={`${id}-key-name`}
                type="text"
                value={s.draftName}
                onChange={e => dispatch({ type: 'draft-name', value: e.target.value })}
                aria-invalid={!!s.error}
                aria-describedby={`${id}-create-note`}
                placeholder="例如：夜间文档索引同步"
                className={`h-control-md w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`}
              />
            </div>
            <div className="@3xl:col-span-3">
              <label htmlFor={`${id}-key-env`} className="mb-1.5 block text-sm font-strong">运行环境</label>
              <select
                id={`${id}-key-env`}
                value={s.draftEnv}
                onChange={e => dispatch({ type: 'draft-env', value: e.target.value as KeyEnv })}
                className={`h-control-md w-full cursor-pointer rounded-md border border-input bg-background px-3 text-sm text-foreground max-md:min-h-touch ${FOCUS}`}
              >
                <option value="live">生产环境（live）</option>
                <option value="test">测试环境（test）</option>
              </select>
            </div>
            <div className="flex items-end @3xl:col-span-3">
              <button
                type="submit"
                className={`inline-flex h-control-md w-full cursor-pointer items-center justify-center rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
              >
                签发密钥
              </button>
            </div>
          </div>

          <fieldset className="mt-4">
            <legend className="text-sm font-strong">接口作用域</legend>
            <div className="mt-2 flex flex-wrap gap-3">
              {ALL_SCOPES.map(scope => (
                <label key={scope.id} className="inline-flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={s.draftScopes.includes(scope.id)}
                    onChange={() => dispatch({ type: 'toggle-scope', scope: scope.id })}
                    className={`size-4 cursor-pointer accent-primary ${FOCUS}`}
                  />
                  <span className="font-mono text-xs">{scope.id}</span>
                  <span className="text-muted-foreground">({scope.label})</span>
                </label>
              ))}
            </div>
          </fieldset>

          <p
            id={`${id}-create-note`}
            role={s.error ? 'alert' : undefined}
            className={`mt-3 flex items-center gap-1.5 text-sm ${s.error ? 'text-destructive' : 'text-muted-foreground'}`}
          >
            {s.error && <CircleAlert aria-hidden className="size-4 shrink-0" />}
            {s.error || '签发后请尽快存入密钥管理系统，避免硬编码在代码仓库。'}
          </p>
        </form>

        <p role="status" className="mt-4 min-h-5 text-sm text-muted-foreground">
          {s.notice || `当前有效密钥 ${s.keys.filter(k => !k.revoked).length} 个。`}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-6 @4xl:grid-cols-12">
          <div className="@4xl:col-span-7">
            <h3 className="text-lg" style={HEADING}>已签发密钥</h3>
            <ul className="mt-3 flex flex-col gap-3">
              {s.keys.map(item => {
                const revealed = s.revealedIds.includes(item.id)
                const copied = s.copiedId === item.id
                return (
                  <li
                    key={item.id}
                    data-key-id={item.id}
                    className="rounded-xl border-(length:--surface-border-width) border-border bg-card p-4 text-card-foreground"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-strong text-foreground">{item.name}</span>
                        <span className={`rounded-sm px-2 py-0.5 font-mono text-xs font-strong ${
                          item.env === 'live'
                            ? 'bg-secondary text-secondary-foreground'
                            : 'bg-muted text-muted-foreground'
                        }`}>
                          {item.env}
                        </span>
                        {item.revoked && (
                          <span className="rounded-sm bg-destructive px-2 py-0.5 text-xs font-strong text-destructive-foreground">
                            已吊销
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground">最近调用：{item.lastUsed}</span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-border bg-surface-sunken px-3 py-2">
                      <code className="min-w-0 flex-1 break-all font-mono text-xs text-foreground" data-secret={item.id}>
                        {revealed ? item.secret : maskSecret(item.secret)}
                      </code>
                      <button
                        type="button"
                        aria-pressed={revealed}
                        aria-disabled={item.revoked}
                        onClick={() => dispatch({ type: 'toggle-reveal', id: item.id })}
                        className={`inline-flex h-control-sm cursor-pointer items-center gap-1 rounded-sm px-2.5 text-xs font-strong transition-colors not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-accent-foreground aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                      >
                        {revealed ? <EyeOff aria-hidden className="size-3.5" /> : <Eye aria-hidden className="size-3.5" />}
                        {revealed ? '隐藏' : '显示'}
                      </button>
                      <button
                        type="button"
                        aria-disabled={item.revoked}
                        onClick={() => dispatch({ type: 'copy', id: item.id })}
                        className={`inline-flex h-control-sm cursor-pointer items-center gap-1 rounded-sm px-2.5 text-xs font-strong transition-colors not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-accent-foreground aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                      >
                        {copied ? <Check aria-hidden className="size-3.5 text-success" /> : <Copy aria-hidden className="size-3.5" />}
                        {copied ? '已复制' : '复制'}
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <ul aria-label={`${item.name} 的作用域`} className="flex flex-wrap gap-1.5">
                        {item.scopes.map(scope => (
                          <li key={scope} className="rounded-sm border border-border px-2 py-0.5 font-mono text-xs text-muted-foreground">
                            {scope}
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        aria-disabled={item.revoked}
                        onClick={() => dispatch({ type: 'revoke', id: item.id })}
                        className={`inline-flex h-control-sm cursor-pointer items-center gap-1 rounded-md px-2.5 text-xs font-strong text-destructive transition-colors not-aria-disabled:hover:bg-accent aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                      >
                        <Trash2 aria-hidden className="size-3.5" />
                        {item.revoked ? '已吊销' : '吊销密钥'}
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-4 @4xl:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg" style={HEADING}>近期调用审计</h3>
              <fieldset>
                <legend className="sr-only">筛选调用结果</legend>
                <div className="inline-flex gap-1">
                  {([
                    ['all', '全部'],
                    ['ok', '成功'],
                    ['error', '异常']
                  ] as const).map(([val, label]) => (
                    <label
                      key={val}
                      className={`inline-flex h-control-sm cursor-pointer items-center rounded-md px-2.5 text-xs font-strong transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring motion-reduce:transition-none max-md:min-h-touch ${
                        s.auditFilter === val
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`${id}-audit-filter`}
                        value={val}
                        checked={s.auditFilter === val}
                        onChange={() => dispatch({ type: 'audit-filter', value: val })}
                        className="sr-only"
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>

            <ol className="mt-4 flex flex-col gap-2.5">
              {visibleLogs.map(log => {
                const ok = log.status >= 200 && log.status < 300
                return (
                  <li key={log.id} data-audit-id={log.id} className="rounded-lg border-(length:--surface-border-width) border-border bg-card p-3 text-xs text-card-foreground">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono font-strong">
                        <span className={`rounded-sm px-1.5 py-0.5 ${
                          ok ? 'bg-success text-success-foreground' : 'bg-destructive text-destructive-foreground'
                        }`}>
                          {log.status}
                        </span>
                        <span>{log.method}</span>
                      </span>
                      <span className="font-numeric tabular-nums text-muted-foreground">
                        {log.time} · {log.latencyMs}ms
                      </span>
                    </div>
                    <p className="mt-1.5 break-all font-mono text-foreground">{log.path}</p>
                    <p className="mt-1 text-muted-foreground">来源：{log.keyName}</p>
                  </li>
                )
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  )
}
