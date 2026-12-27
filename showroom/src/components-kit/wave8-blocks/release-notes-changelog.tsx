import { useId, useReducer, useRef, type FormEvent } from 'react'
import { ArrowUpCircle, CircleAlert, CircleCheck, TriangleAlert, Wrench } from 'lucide-react'

export type ChangeType = 'breaking' | 'feature' | 'fix'
export type Change = { type: ChangeType; text: string; /** 仅不兼容变更需要：改法说明与前后写法 */ migrate?: { how: string; before: string; after: string } }
export type Release = { version: string; date: string; title: string; changes: Change[] }

export const TYPES: Record<ChangeType, { label: string; term: string; tone: string; Icon: typeof Wrench }> = {
  breaking: { label: '不兼容', term: 'Breaking', tone: 'text-destructive', Icon: TriangleAlert },
  feature: { label: '新功能', term: 'Feature', tone: 'text-success', Icon: ArrowUpCircle },
  fix: { label: '修复', term: 'Fix', tone: 'text-muted-foreground', Icon: Wrench }
}
export const TYPE_IDS = Object.keys(TYPES) as ChangeType[]

export const RELEASES: Release[] = [
  {
    version: '3.0.0', date: '2026-07-15', title: '备份默认加密，恢复快了一倍',
    changes: [
      { type: 'breaking', text: '新建仓库默认加密，必须提供密码文件。', migrate: { how: '创建仓库时指定密码文件。已有的未加密仓库照常使用，不受影响。', before: 'hamster init /mnt/nas', after: 'hamster init /mnt/nas --password-file ~/.hamster-key' } },
      { type: 'breaking', text: '配置文件里的 keep 改成按天、周、月分别设置。', migrate: { how: '把原来的份数写到 daily，其余两项按需要补上。', before: 'keep = 30', after: 'keep = { daily = 30, weekly = 8, monthly = 12 }' } },
      { type: 'feature', text: '恢复时多线程读取，10 万个小文件从 14 分钟降到 6 分钟。' },
      { type: 'feature', text: '新增 hamster diff，列出两次备份之间改动的文件。' },
      { type: 'fix', text: '网络中断后重试时，不再重复上传已完成的分块。' }
    ]
  },
  {
    version: '2.9.1', date: '2026-06-28', title: '修复外接硬盘上的权限问题',
    changes: [
      { type: 'fix', text: '备份到 exFAT 硬盘时，不再因为无法写入权限信息而退出。' },
      { type: 'fix', text: '文件名里有换行符时，日志不再错位。' }
    ]
  },
  {
    version: '2.9.0', date: '2026-06-10', title: '可以暂停的备份',
    changes: [
      { type: 'feature', text: '备份途中按 Ctrl+C 会保存进度，下次从断开处继续。' },
      { type: 'feature', text: '用 --limit 限制上传速度，白天备份也不占满带宽。' },
      { type: 'fix', text: '修复跨夏令时那天定时任务执行两次的问题。' }
    ]
  },
  {
    version: '2.8.0', date: '2026-05-06', title: '排除规则改用 gitignore 语法',
    changes: [
      { type: 'breaking', text: '--exclude 不再接受正则表达式。', migrate: { how: '改用 gitignore 的写法，目录以斜杠结尾。', before: "hamster run --exclude '.*\\.tmp$'", after: "hamster run --exclude '*.tmp'" } },
      { type: 'feature', text: '自动读取各目录下的 .hamsterignore 文件。' }
    ]
  },
  {
    version: '2.7.3', date: '2026-04-19', title: '安全更新',
    changes: [{ type: 'fix', text: '日志不再记录远程仓库地址里的密码，建议更换曾写在地址里的密码。' }]
  }
]

/** 按版本号逐段比较，返回正数表示 a 更新 */
export function compareVersions(a: string, b: string) {
  const [x, y] = [a, b].map(v => v.split('.').map(Number))
  const i = x.findIndex((n, k) => n !== y[k])
  return i === -1 ? 0 : x[i] - y[i]
}

/** types 为空表示不限；from 为正在使用的版本，只留比它新的 */
export function filterReleases(types: ChangeType[], from: string): Release[] {
  return RELEASES.filter(r => !from || compareVersions(r.version, from) > 0)
    .map(r => ({ ...r, changes: r.changes.filter(c => types.length === 0 || types.includes(c.type)) }))
    .filter(r => r.changes.length > 0)
}
export const countOf = (releases: Release[], type: ChangeType) => releases.flatMap(r => r.changes).filter(c => c.type === type).length

/** 从某个版本升级到最新版会遇到什么；没有选版本时返回空字符串 */
export function upgradeAdvice(from: string) {
  if (!from) return ''
  const pending = filterReleases([], from)
  if (pending.length === 0) return `${from} 已经是最新版本`
  const breaking = countOf(pending, 'breaking')
  return `从 ${from} 升级到 ${pending[0].version}，${breaking ? `有 ${breaking} 处写法要改` : '可以直接升级'}`
}

export type Scope = 'all' | 'breaking'
export const SCOPES: Record<Scope, string> = { all: '每次发布', breaking: '只在有不兼容变更时' }

export type ChangelogState = { types: ChangeType[]; from: string; email: string; scope: Scope; error: string; subscribed: { email: string; scope: Scope } | null }
export type ChangelogAction =
  | { type: 'toggle'; value: ChangeType }
  | { type: 'from'; value: string }
  | { type: 'clear' }
  | { type: 'email'; value: string }
  | { type: 'scope'; value: Scope }
  | { type: 'subscribe' }
  | { type: 'unsubscribe' }

export const initialChangelogState: ChangelogState = { types: [], from: '', email: '', scope: 'all', error: '', subscribed: null }

export function emailProblem(value: string) {
  const email = value.trim()
  if (!email) return '请填写邮箱'
  return /^[^\s@]+@[^\s@]+\.[^\s@.]+$/.test(email) ? '' : '邮箱格式不对，应类似 name@example.com'
}

export function changelogReducer(s: ChangelogState, a: ChangelogAction): ChangelogState {
  switch (a.type) {
    case 'toggle': return { ...s, types: s.types.includes(a.value) ? s.types.filter(t => t !== a.value) : [...s.types, a.value] }
    case 'from': return { ...s, from: a.value }
    case 'clear': return { ...s, types: [], from: '' }
    case 'email': return { ...s, email: a.value, error: '' }
    case 'scope': return { ...s, scope: a.value }
    case 'subscribe': {
      const error = emailProblem(s.email)
      return error ? { ...s, error } : { ...s, error: '', subscribed: { email: s.email.trim(), scope: s.scope } }
    }
    case 'unsubscribe': return { ...s, subscribed: null }
  }
}

const zhDate = (date: string) => { const [y, m, d] = date.split('-').map(Number); return `${y}年${m}月${d}日` }

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const LINK = `cursor-pointer rounded-sm font-strong text-primary underline underline-offset-4 max-md:min-h-touch ${FOCUS}`

export function ReleaseNotesChangelog({ defaultState = initialChangelogState }: { defaultState?: ChangelogState }) {
  const id = useId()
  const [s, dispatch] = useReducer(changelogReducer, defaultState)
  const emailRef = useRef<HTMLInputElement>(null)
  const subscribeRef = useRef<HTMLHeadingElement>(null)
  const firstTypeRef = useRef<HTMLButtonElement>(null)
  const releases = filterReleases(s.types, s.from)
  // 各标签的数量随“正在使用的版本”变化，不随标签自身变化
  const pool = filterReleases([], s.from)
  const advice = upgradeAdvice(s.from)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'subscribe' })
    if (emailProblem(s.email)) emailRef.current?.focus()
    else subscribeRef.current?.focus()
  }

  return (
    <section aria-label="版本发布日志" className="@container bg-background text-foreground">
      <header className="px-5 pt-8 pb-6 @3xl:px-8">
        <h2 className="text-3xl" style={HEADING}>仓鼠备份更新日志</h2>
        <p className="mt-2 text-muted-foreground">最新版本 {RELEASES[0].version}，{zhDate(RELEASES[0].date)}发布</p>
      </header>

      <div role="group" aria-label="筛选" className="flex flex-wrap items-center gap-x-6 gap-y-3 border-y border-border px-5 py-4 @3xl:px-8">
        <div role="group" aria-label="变更类型" className="flex flex-wrap gap-2">
          {TYPE_IDS.map((t, i) => {
            const { Icon, label, term } = TYPES[t]
            return (
              <button key={t} ref={i === 0 ? firstTypeRef : undefined} type="button" data-type={t} aria-pressed={s.types.includes(t)} onClick={() => dispatch({ type: 'toggle', value: t })} className={`inline-flex h-control-md cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 text-sm text-foreground transition-colors hover:bg-accent hover:text-accent-foreground aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
                <Icon aria-hidden className="size-4" />{label}<span lang="en" className="hidden @2xl:inline">{term}</span><span className="font-numeric tabular-nums">{countOf(pool, t)}</span>
              </button>
            )
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={`${id}-from`} className="text-sm">我在用</label>
          <select id={`${id}-from`} value={s.from} onChange={e => dispatch({ type: 'from', value: e.target.value })} className={`h-control-md cursor-pointer rounded-md border border-input bg-background px-3 font-numeric text-sm text-foreground max-md:min-h-touch ${FOCUS}`}>
            <option value="">不限版本</option>
            {RELEASES.map(r => <option key={r.version} value={r.version}>{r.version}</option>)}
          </select>
        </div>
        <p role="status" className="text-sm font-strong">{advice || (s.types.length ? `${releases.length} 个版本有这类变更` : '')}</p>
      </div>

      <div className="grid grid-cols-1 @4xl:grid-cols-12">
        <div className="min-w-0 px-5 @3xl:px-8 @4xl:col-span-8">
          {releases.length === 0 ? (
            <div data-empty="true" className="py-10 text-sm">
              <p>{pool.length === 0 ? '没有比它更新的版本，不需要升级。' : '这些版本里没有所选类型的变更。'}</p>
              <button type="button" onClick={() => { firstTypeRef.current?.focus(); dispatch({ type: 'clear' }) }} className={`mt-2 ${LINK}`}>查看全部版本</button>
            </div>
          ) : (
            <ol className="divide-y divide-border">
              {releases.map(r => (
                <li key={r.version} data-release={r.version} className="grid grid-cols-1 gap-x-6 gap-y-3 py-7 @2xl:grid-cols-4">
                  <div>
                    <h3 id={`${id}-v${r.version}`} className="font-numeric text-xl tabular-nums" style={HEADING}>{r.version}</h3>
                    <time dateTime={r.date} className="text-sm text-muted-foreground">{zhDate(r.date)}</time>
                  </div>
                  <div className="min-w-0 @2xl:col-span-3">
                    <p className="text-lg font-strong">{r.title}</p>
                    <ul aria-labelledby={`${id}-v${r.version}`} className="mt-3 flex flex-col gap-3">
                      {r.changes.map(c => {
                        const { Icon, label, tone } = TYPES[c.type]
                        return (
                          <li key={c.text} data-change={c.type} className="flex items-start gap-2.5">
                            <Icon aria-hidden className={`mt-1 size-4 shrink-0 ${tone}`} />
                            <div className="min-w-0 flex-1">
                              <p><span className={`mr-2 text-sm font-strong ${tone}`}>{label}</span>{c.text}</p>
                              {c.migrate && (
                                <details className="mt-1 text-sm">
                                  <summary className={`w-fit ${LINK}`}>怎么改<span className="sr-only">：{c.text}</span></summary>
                                  <p className="mt-2">{c.migrate.how}</p>
                                  <dl className="mt-2 divide-y divide-border rounded-md border border-border bg-card text-card-foreground">
                                    {[['原来', c.migrate.before], ['现在', c.migrate.after]].map(([k, code]) => (
                                      <div key={k} className="flex gap-3 px-3 py-2"><dt className="shrink-0 text-muted-foreground">{k}</dt><dd className="min-w-0"><code className="font-mono break-all">{code}</code></dd></div>
                                    ))}
                                  </dl>
                                </details>
                              )}
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="border-border bg-card px-5 py-7 text-card-foreground @max-4xl:border-t @3xl:px-8 @4xl:col-span-4 @4xl:border-l @4xl:px-6">
          <h3 ref={subscribeRef} tabIndex={-1} className="text-lg outline-none" style={HEADING}>{s.subscribed ? '已订阅新版本' : '有新版本时告诉我'}</h3>
          {s.subscribed ? (
            <div data-subscribed={s.subscribed.scope}>
              <p role="status" className="mt-3 flex items-start gap-2 text-sm"><CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success" /><span className="min-w-0 break-words">{SCOPES[s.subscribed.scope]}，会发邮件到 {s.subscribed.email}</span></p>
              <button type="button" onClick={() => { dispatch({ type: 'unsubscribe' }); subscribeRef.current?.focus() }} className={`mt-3 text-sm ${LINK}`}>取消订阅</button>
            </div>
          ) : (
            <form noValidate onSubmit={submit} className="mt-4">
              <label htmlFor={`${id}-email`} className="block text-sm">邮箱</label>
              <input ref={emailRef} id={`${id}-email`} type="email" autoComplete="email" value={s.email} onChange={e => dispatch({ type: 'email', value: e.target.value })} aria-invalid={Boolean(s.error)} aria-describedby={s.error ? `${id}-email-error` : undefined} className={`mt-1 h-control-lg w-full rounded-md border border-input bg-background px-3 text-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`} />
              {s.error && <p id={`${id}-email-error`} role="alert" className="mt-1.5 flex items-start gap-1.5 text-sm text-destructive"><CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />{s.error}</p>}
              <fieldset className="min-w-0 mt-4 flex flex-col gap-1 text-sm">
                <legend className="mb-1">什么时候发</legend>
                {(Object.keys(SCOPES) as Scope[]).map(k => (
                  <label key={k} className="flex cursor-pointer items-center gap-2 py-1 max-md:min-h-touch">
                    <input type="radio" name={`${id}-scope`} checked={s.scope === k} onChange={() => dispatch({ type: 'scope', value: k })} className={`size-4 cursor-pointer accent-primary ${FOCUS}`} />{SCOPES[k]}
                  </label>
                ))}
              </fieldset>
              <button type="submit" className={`mt-4 inline-flex h-control-lg cursor-pointer items-center rounded-md bg-primary px-5 font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>订阅</button>
            </form>
          )}
        </div>
      </div>
    </section>
  )
}
