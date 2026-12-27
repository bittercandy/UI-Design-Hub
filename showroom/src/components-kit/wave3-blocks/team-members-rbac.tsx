import { useEffect, useId, useReducer, useRef, type FormEvent } from 'react'
import { CircleAlert, Search, Shield, UserPlus, Users } from 'lucide-react'

export type MemberRole = 'owner' | 'admin' | 'editor' | 'viewer'
export type MemberStatus = 'active' | 'invited' | 'suspended'

export type Member = {
  id: string
  name: string
  email: string
  role: MemberRole
  status: MemberStatus
  lastSeen: string
}

export const ROLE_LABELS: Record<MemberRole, string> = {
  owner: '所有者',
  admin: '管理员',
  editor: '编辑者',
  viewer: '只读访客'
}

export const STATUS_META: Record<MemberStatus, { label: string; tone: string }> = {
  active: { label: '已启用', tone: 'bg-success text-success-foreground' },
  invited: { label: '待接受', tone: 'bg-warning text-warning-foreground' },
  suspended: { label: '已停用', tone: 'bg-muted text-muted-foreground' }
}

export const INITIAL_MEMBERS: Member[] = [
  { id: 'm1', name: '沈清禾', email: 'shen@rockwork.cn', role: 'owner', status: 'active', lastSeen: '5 分钟前' },
  { id: 'm2', name: '顾明远', email: 'gu@rockwork.cn', role: 'admin', status: 'active', lastSeen: '26 分钟前' },
  { id: 'm3', name: '林知夏', email: 'lin@rockwork.cn', role: 'editor', status: 'active', lastSeen: '2 小时前' },
  { id: 'm4', name: '陈思源', email: 'chen@rockwork.cn', role: 'viewer', status: 'invited', lastSeen: '邀请已发送' },
  { id: 'm5', name: '周牧', email: 'zhou@rockwork.cn', role: 'editor', status: 'suspended', lastSeen: '14 天前' }
]

export type TeamState = {
  members: Member[]
  query: string
  roleFilter: 'all' | MemberRole
  inviteOpen: boolean
  inviteEmail: string
  inviteRole: MemberRole
  inviteError: string
  inviteFailures: number
  notice: string
}

export type TeamAction =
  | { type: 'query'; value: string }
  | { type: 'filter'; value: 'all' | MemberRole }
  | { type: 'toggle-invite' }
  | { type: 'invite-email'; value: string }
  | { type: 'invite-role'; value: MemberRole }
  | { type: 'submit-invite' }
  | { type: 'change-role'; id: string; role: MemberRole }
  | { type: 'toggle-status'; id: string }
  | { type: 'clear-filters' }

export const initialTeamState: TeamState = {
  members: INITIAL_MEMBERS,
  query: '',
  roleFilter: 'all',
  inviteOpen: false,
  inviteEmail: '',
  inviteRole: 'editor',
  inviteError: '',
  inviteFailures: 0,
  notice: ''
}

export function filterMembers(members: Member[], query: string, roleFilter: 'all' | MemberRole) {
  const q = query.trim().toLowerCase()
  return members.filter(m => {
    if (roleFilter !== 'all' && m.role !== roleFilter) return false
    if (!q) return true
    return m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q)
  })
}

export function countOwners(members: Member[]) {
  return members.filter(m => m.role === 'owner' && m.status !== 'suspended').length
}

export function teamReducer(s: TeamState, a: TeamAction): TeamState {
  switch (a.type) {
    case 'query':
      return { ...s, query: a.value }
    case 'filter':
      return { ...s, roleFilter: a.value }
    case 'clear-filters':
      return { ...s, query: '', roleFilter: 'all', notice: '已重置成员筛选条件' }
    case 'toggle-invite':
      return { ...s, inviteOpen: !s.inviteOpen, inviteError: '' }
    case 'invite-email':
      return { ...s, inviteEmail: a.value, inviteError: '' }
    case 'invite-role':
      return { ...s, inviteRole: a.value }
    case 'submit-invite': {
      const email = s.inviteEmail.trim().toLowerCase()
      if (!email) {
        return { ...s, inviteError: '请输入成员工作邮箱', inviteFailures: s.inviteFailures + 1 }
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        return { ...s, inviteError: '邮箱格式不正确，例如 member@company.cn', inviteFailures: s.inviteFailures + 1 }
      }
      if (s.members.some(m => m.email.toLowerCase() === email)) {
        return { ...s, inviteError: `${email} 已在当前团队列表中`, inviteFailures: s.inviteFailures + 1 }
      }
      const handle = email.split('@')[0]
      const next: Member = {
        id: `m-${s.members.length + 1}`,
        name: handle,
        email,
        role: s.inviteRole,
        status: 'invited',
        lastSeen: '刚刚邀请'
      }
      return {
        ...s,
        members: [next, ...s.members],
        inviteEmail: '',
        inviteError: '',
        inviteOpen: false,
        notice: `已向 ${email} 发送「${ROLE_LABELS[s.inviteRole]}」邀请`
      }
    }
    case 'change-role': {
      const target = s.members.find(m => m.id === a.id)
      if (!target || target.role === a.role) return s
      if (target.role === 'owner' && a.role !== 'owner' && countOwners(s.members) <= 1) {
        return { ...s, notice: '工作区至少需要保留一位启用中的所有者，无法降级当前账号。' }
      }
      return {
        ...s,
        members: s.members.map(m => (m.id === a.id ? { ...m, role: a.role } : m)),
        notice: `已将 ${target.name} 的角色更新为「${ROLE_LABELS[a.role]}」`
      }
    }
    case 'toggle-status': {
      const target = s.members.find(m => m.id === a.id)
      if (!target) return s
      if (target.status === 'invited') {
        return {
          ...s,
          members: s.members.filter(m => m.id !== a.id),
          notice: `已撤回对 ${target.email} 的邀请`
        }
      }
      if (target.role === 'owner' && target.status === 'active' && countOwners(s.members) <= 1) {
        return { ...s, notice: '工作区至少需要保留一位启用中的所有者，无法停用。' }
      }
      const nextStatus: MemberStatus = target.status === 'active' ? 'suspended' : 'active'
      return {
        ...s,
        members: s.members.map(m => (m.id === a.id ? { ...m, status: nextStatus } : m)),
        notice: nextStatus === 'suspended' ? `已停用 ${target.name} 的访问权限` : `已恢复 ${target.name} 的访问权限`
      }
    }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function TeamMembersRbac({ defaultState = initialTeamState }: { defaultState?: TeamState }) {
  const id = useId()
  const [s, dispatch] = useReducer(teamReducer, defaultState)
  const emailInput = useRef<HTMLInputElement>(null)
  const visible = filterMembers(s.members, s.query, s.roleFilter)
  const ownerCount = countOwners(s.members)

  useEffect(() => {
    if (s.inviteFailures > 0) emailInput.current?.focus()
  }, [s.inviteFailures])

  const onInviteSubmit = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'submit-invite' })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8 @3xl:py-10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 id={`${id}-title`} className="flex items-center gap-2 text-2xl" style={HEADING}>
              <Users aria-hidden className="size-icon shrink-0 text-primary" />
              团队成员与权限
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              共 <span className="font-numeric font-strong tabular-nums text-foreground">{s.members.length}</span> 名成员，当前启用所有者{' '}
              <span className="font-numeric font-strong tabular-nums text-foreground">{ownerCount}</span> 位。
            </p>
          </div>
          <button
            type="button"
            aria-expanded={s.inviteOpen}
            aria-controls={`${id}-invite-form`}
            onClick={() => dispatch({ type: 'toggle-invite' })}
            className={`inline-flex h-control-md cursor-pointer items-center gap-2 rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
          >
            <UserPlus aria-hidden className="size-4 shrink-0" />
            {s.inviteOpen ? '收起邀请' : '邀请成员'}
          </button>
        </div>

        <form
          id={`${id}-invite-form`}
          noValidate
          hidden={!s.inviteOpen}
          onSubmit={onInviteSubmit}
          className="mt-5 rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-4 @2xl:p-5"
        >
          <div className="grid grid-cols-1 gap-3 @3xl:grid-cols-12 @3xl:items-end">
            <div className="@3xl:col-span-6">
              <label htmlFor={`${id}-invite-email`} className="mb-1.5 block text-sm font-strong">
                成员邮箱
              </label>
              <input
                ref={emailInput}
                id={`${id}-invite-email`}
                name="inviteEmail"
                type="email"
                autoComplete="email"
                value={s.inviteEmail}
                onChange={e => dispatch({ type: 'invite-email', value: e.target.value })}
                aria-invalid={!!s.inviteError}
                aria-describedby={`${id}-invite-note`}
                placeholder="name@company.cn"
                className={`h-control-md w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`}
              />
            </div>
            <div className="@3xl:col-span-3">
              <label htmlFor={`${id}-invite-role`} className="mb-1.5 block text-sm font-strong">
                分配角色
              </label>
              <select
                id={`${id}-invite-role`}
                name="inviteRole"
                value={s.inviteRole}
                onChange={e => dispatch({ type: 'invite-role', value: e.target.value as MemberRole })}
                className={`h-control-md w-full cursor-pointer rounded-md border border-input bg-background px-3 text-sm text-foreground max-md:min-h-touch ${FOCUS}`}
              >
                {(Object.keys(ROLE_LABELS) as MemberRole[]).map(role => (
                  <option key={role} value={role}>{ROLE_LABELS[role]}</option>
                ))}
              </select>
            </div>
            <div className="@3xl:col-span-3">
              <button
                type="submit"
                className={`inline-flex h-control-md w-full cursor-pointer items-center justify-center rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
              >
                发送邀请
              </button>
            </div>
          </div>
          <p
            id={`${id}-invite-note`}
            role={s.inviteError ? 'alert' : undefined}
            className={`mt-2 flex items-center gap-1.5 text-sm ${s.inviteError ? 'text-destructive' : 'text-muted-foreground'}`}
          >
            {s.inviteError && <CircleAlert aria-hidden className="size-4 shrink-0" />}
            {s.inviteError || '邀请邮件 48 小时内有效，成员接受前可随时撤回。'}
          </p>
        </form>

        <div className="mt-6 flex flex-col gap-3 @3xl:flex-row @3xl:items-center @3xl:justify-between">
          <div className="relative w-full @3xl:max-w-xs">
            <label htmlFor={`${id}-search`} className="sr-only">搜索成员姓名或邮箱</label>
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id={`${id}-search`}
              type="search"
              value={s.query}
              onChange={e => dispatch({ type: 'query', value: e.target.value })}
              placeholder="按姓名或邮箱筛选"
              className={`h-control-md w-full rounded-md border border-input bg-background pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground max-md:min-h-touch ${FOCUS}`}
            />
          </div>

          <fieldset>
            <legend className="sr-only">按角色筛选</legend>
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'owner', 'admin', 'editor', 'viewer'] as const).map(role => {
                const checked = s.roleFilter === role
                const label = role === 'all' ? '全部角色' : ROLE_LABELS[role]
                const count = role === 'all' ? s.members.length : s.members.filter(m => m.role === role).length
                return (
                  <label
                    key={role}
                    className={`inline-flex h-control-sm cursor-pointer items-center gap-1.5 rounded-md border px-3 text-sm font-strong transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring motion-reduce:transition-none max-md:min-h-touch ${
                      checked
                        ? 'border-primary bg-secondary text-secondary-foreground'
                        : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`${id}-role-filter`}
                      value={role}
                      checked={checked}
                      onChange={() => dispatch({ type: 'filter', value: role })}
                      className="sr-only"
                    />
                    {label}
                    <span className="font-numeric text-xs tabular-nums">{count}</span>
                  </label>
                )
              })}
            </div>
          </fieldset>
        </div>

        <p role="status" className="mt-3 min-h-5 text-sm text-muted-foreground">
          {s.notice || `当前显示 ${visible.length} 名成员。`}
        </p>

        {visible.length === 0 ? (
          <div className="mt-4 rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-8 text-center">
            <p className="text-muted-foreground">没有找到符合条件的成员。</p>
            <button
              type="button"
              onClick={() => dispatch({ type: 'clear-filters' })}
              className={`mt-3 inline-flex h-control-md cursor-pointer items-center rounded-md border border-input bg-background px-4 text-sm font-strong text-foreground hover:bg-accent hover:text-accent-foreground max-md:min-h-touch ${FOCUS}`}
            >
              查看全部成员
            </button>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-border rounded-xl border-(length:--surface-border-width) border-border bg-card text-card-foreground">
            {visible.map(member => {
              const status = STATUS_META[member.status]
              return (
                <li
                  key={member.id}
                  data-member={member.id}
                  className="flex flex-col gap-3 px-4 py-4 @3xl:flex-row @3xl:items-center @3xl:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      aria-hidden
                      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary font-strong text-secondary-foreground"
                    >
                      {member.name.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-strong text-foreground">{member.name}</span>
                        <span className={`inline-flex rounded-sm px-2 py-0.5 text-xs font-strong ${status.tone}`}>
                          {status.label}
                        </span>
                      </div>
                      <p className="truncate text-sm text-muted-foreground">{member.email}</p>
                      <p className="text-xs text-muted-foreground">最近活动：{member.lastSeen}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 @3xl:shrink-0">
                    <label htmlFor={`${id}-role-${member.id}`} className="sr-only">
                      {member.name} 的角色
                    </label>
                    <div className="inline-flex items-center gap-1.5">
                      <Shield aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                      <select
                        id={`${id}-role-${member.id}`}
                        value={member.role}
                        onChange={e => dispatch({ type: 'change-role', id: member.id, role: e.target.value as MemberRole })}
                        className={`h-control-sm cursor-pointer rounded-md border border-input bg-background px-2.5 text-sm text-foreground max-md:min-h-touch ${FOCUS}`}
                      >
                        {(Object.keys(ROLE_LABELS) as MemberRole[]).map(role => (
                          <option key={role} value={role}>{ROLE_LABELS[role]}</option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'toggle-status', id: member.id })}
                      className={`inline-flex h-control-sm cursor-pointer items-center rounded-md border border-input px-3 text-sm font-strong transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS} ${
                        member.status === 'active' ? 'text-destructive' : 'text-foreground'
                      }`}
                    >
                      {member.status === 'invited' ? '撤回邀请' : member.status === 'active' ? '停用' : '恢复启用'}
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
