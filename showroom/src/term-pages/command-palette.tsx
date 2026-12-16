import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { ArrowDown, ArrowUp, Bell, Command, CornerDownLeft, FileText, FolderKanban, History, LayoutDashboard, Plus, Search, Settings, UserPlus, Users, type LucideIcon } from 'lucide-react'
import { Kbd } from '../components/ui/misc'

// 命令面板 · Command Palette —— 「Northwind 工作台」：⌘K 唤起，子序列模糊搜索、分组、上下键选择、回车执行
type Group = '导航' | '操作' | '偏好'
type View = 'dash' | 'proj' | 'team' | 'docs'
interface Cmd { id: string; group: Group; label: string; keys: string; icon: LucideIcon; view?: View; shortcut?: string }

const CMDS: Cmd[] = [
  { id: 'go-dash', group: '导航', label: '前往 仪表盘', keys: 'dashboard home qianwang yibiaopan qwybp', icon: LayoutDashboard, view: 'dash', shortcut: 'G D' },
  { id: 'go-proj', group: '导航', label: '前往 项目列表', keys: 'projects qianwang xiangmu liebiao qwxmlb', icon: FolderKanban, view: 'proj', shortcut: 'G P' },
  { id: 'go-team', group: '导航', label: '前往 团队成员', keys: 'team members qianwang tuandui chengyuan qwtdcy', icon: Users, view: 'team', shortcut: 'G T' },
  { id: 'go-docs', group: '导航', label: '前往 文档中心', keys: 'docs qianwang wendang zhongxin qwwdzx', icon: FileText, view: 'docs', shortcut: 'G O' },
  { id: 'new-proj', group: '操作', label: '新建项目', keys: 'new project create xinjian xiangmu xjxm', icon: Plus, shortcut: 'C' },
  { id: 'invite', group: '操作', label: '邀请成员加入工作区', keys: 'invite member yaoqing chengyuan yqcy', icon: UserPlus },
  { id: 'new-doc', group: '操作', label: '新建文档', keys: 'new doc create xinjian wendang xjwd', icon: FileText },
  { id: 'mute', group: '偏好', label: '通知：暂停 1 小时', keys: 'notification mute dnd tongzhi zanting tzzt', icon: Bell },
  { id: 'settings', group: '偏好', label: '打开工作区设置', keys: 'settings preferences gongzuoqu shezhi gzqsz', icon: Settings, shortcut: '⌘ ,' }
]
const GROUPS: Group[] = ['导航', '操作', '偏好']
const VIEWS: Record<View, { label: string; icon: LucideIcon }> = {
  dash: { label: '仪表盘', icon: LayoutDashboard }, proj: { label: '项目列表', icon: FolderKanban },
  team: { label: '团队成员', icon: Users }, docs: { label: '文档中心', icon: FileText }
}

type Mode = 'subsequence' | 'substring'
function match(q: string, text: string, mode: Mode): { score: number; hits: number[] } | null {
  if (!q) return { score: 0, hits: [] }
  const t = text.toLowerCase(), s = q.toLowerCase().replace(/\s+/g, '')
  if (mode === 'substring') {
    const i = t.replace(/\s+/g, '').indexOf(s)
    if (i < 0) return null
    const raw: number[] = []
    for (let k = 0; k < t.length; k++) if (t[k] !== ' ') raw.push(k)
    return { score: 100 - i, hits: raw.slice(i, i + s.length) }
  }
  const hits: number[] = []
  let from = 0, score = 0
  for (const ch of s) {
    const i = t.indexOf(ch, from)
    if (i < 0) return null
    score += i === from ? 3 : 1
    if (i === 0) score += 2
    hits.push(i)
    from = i + 1
  }
  return { score: score - t.length * 0.01, hits }
}

export default function CommandPalettePage() {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const [mode, setMode] = useState<Mode>('subsequence')
  const [maxH, setMaxH] = useState(320)
  const [view, setView] = useState<View>('dash')
  const [recent, setRecent] = useState<string[]>(['new-proj', 'go-docs'])
  const [feed, setFeed] = useState<string[]>(['欢迎回来，按 ⌘K / Ctrl K 唤起命令面板'])
  const [stats, setStats] = useState({ opens: 0, keys: 0, runs: 0 })
  const input = useRef<HTMLInputElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)

  const results = useMemo(() => {
    const scored = CMDS.map(c => {
      const onLabel = match(q, c.label, mode)
      const onKeys = onLabel ? null : match(q, c.keys, mode)
      const m = onLabel ?? onKeys
      return m ? { c, score: m.score - (onLabel ? 0 : 1), hits: onLabel ? m.hits : [] } : null
    }).filter(Boolean) as { c: Cmd; score: number; hits: number[] }[]
    const groups: { name: string; items: typeof scored }[] = []
    if (!q) {
      const rec = recent.map(id => scored.find(s => s.c.id === id)).filter(Boolean) as typeof scored
      if (rec.length) groups.push({ name: '最近使用', items: rec })
    }
    for (const g of GROUPS) {
      const items = scored.filter(s => s.c.group === g && (q || !recent.includes(s.c.id))).sort((a, b) => b.score - a.score)
      if (items.length) groups.push({ name: g, items })
    }
    return groups
  }, [q, mode, recent])
  const flat = results.flatMap(g => g.items)
  const current = flat[Math.min(active, flat.length - 1)]

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(o => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const wasOpen = useRef(false)
  useEffect(() => {
    if (open) {
      setStats(s => ({ ...s, opens: s.opens + 1 }))
      setQ('')
      setActive(0)
      requestAnimationFrame(() => input.current?.focus())
    } else if (wasOpen.current) trigger.current?.focus({ preventScroll: true })
    wasOpen.current = open
  }, [open])
  useEffect(() => {
    if (!current) return
    list.current?.querySelector(`#cp-${current.c.id}`)?.scrollIntoView({ block: 'nearest' })
  }, [current])

  function run(c: Cmd) {
    setOpen(false)
    setRecent(r => [c.id, ...r.filter(x => x !== c.id)].slice(0, 3))
    setStats(s => ({ ...s, runs: s.runs + 1 }))
    if (c.view) setView(c.view)
    setFeed(f => [`已执行「${c.label}」`, ...f].slice(0, 6))
  }
  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setStats(s => ({ ...s, keys: s.keys + 1 }))
      if (!flat.length) return
      const d = e.key === 'ArrowDown' ? 1 : -1
      setActive(a => (Math.min(a, flat.length - 1) + d + flat.length) % flat.length)
    } else if (e.key === 'Enter' && current) {
      e.preventDefault()
      run(current.c)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(false)
    }
  }

  const ViewIcon = VIEWS[view].icon
  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Command aria-hidden className="size-6 text-primary" />Northwind 工作台
        </div>
        <span className="font-mono text-sm text-muted-foreground">命令面板 · Command Palette</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">⌘K · 模糊搜索 · 键盘优先</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">一个快捷键，抵达任何角落</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">按 <Kbd>⌘</Kbd> <Kbd>K</Kbd>（Windows 为 <Kbd>Ctrl</Kbd> <Kbd>K</Kbd>）唤起命令面板。输入「xjxm」也能命中「新建项目」——子序列匹配允许跳字，方向键选择、回车执行、Esc 关闭，全程不碰鼠标。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="relative min-h-128 min-w-0 overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
            <nav aria-label="工作台导航" className="flex flex-wrap gap-1">
              {(Object.keys(VIEWS) as View[]).map(v => (
                <button key={v} type="button" aria-current={view === v ? 'page' : undefined} onClick={() => setView(v)}
                  className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent aria-[current=page]:bg-muted aria-[current=page]:text-foreground">{VIEWS[v].label}</button>
              ))}
            </nav>
            <button ref={trigger} type="button" onClick={() => setOpen(true)} aria-haspopup="dialog"
              className="inline-flex min-w-56 items-center gap-2 rounded-md border border-border bg-background px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent">
              <Search aria-hidden className="size-4" /><span className="flex-1 text-left">搜索命令…</span><Kbd>⌘K</Kbd>
            </button>
          </div>
          <div className="p-6">
            <h2 className="flex items-center gap-2 text-xl font-strong"><ViewIcon aria-hidden className="size-5 text-primary" />{VIEWS[view].label}</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {['本周交付', '进行中', '待评审'].map((k, i) => (
                <div key={k} className="rounded-lg border border-border bg-muted p-4">
                  <p className="text-sm text-muted-foreground">{k}</p>
                  <p className="mt-1 font-numeric text-2xl font-strong tabular-nums">{[12, 7, 3][i] + stats.runs}</p>
                </div>
              ))}
            </div>
            <h3 className="mt-6 text-sm font-strong text-muted-foreground">活动记录</h3>
            <ul className="mt-2 divide-y divide-border rounded-lg border border-border" aria-live="polite">
              {feed.map((f, i) => <li key={`${f}${i}`} className="flex items-center gap-2 px-4 py-2.5 text-sm"><History aria-hidden className="size-4 text-muted-foreground" />{f}</li>)}
            </ul>
          </div>

          {open && (
            <div className="absolute inset-0 z-10 flex justify-center bg-overlay px-4 pt-14" onMouseDown={e => { if (e.target === e.currentTarget) setOpen(false) }}>
              <div role="dialog" aria-modal="true" aria-label="命令面板" className="flex h-fit w-full max-w-xl flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg">
                <div className="flex items-center gap-3 border-b border-border px-4">
                  <Search aria-hidden className="size-5 text-muted-foreground" />
                  <input ref={input} value={q} onChange={e => { setQ(e.currentTarget.value); setActive(0) }} onKeyDown={onKeyDown}
                    role="combobox" aria-expanded="true" aria-controls="cp-list" aria-autocomplete="list" aria-activedescendant={current ? `cp-${current.c.id}` : undefined}
                    placeholder="输入命令，试试 xjxm、team、设置" className="h-control-lg flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground" />
                  <Kbd>Esc</Kbd>
                </div>
                <ul ref={list} id="cp-list" role="listbox" aria-label="命令结果" className="overflow-y-auto p-2" style={{ maxHeight: maxH }}>
                  {results.map(g => (
                    <li key={g.name} role="presentation">
                      <p className="px-3 pt-2 pb-1 font-mono text-xs text-muted-foreground">{g.name}</p>
                      <ul role="group" aria-label={g.name}>
                        {g.items.map(({ c, hits }) => {
                          const on = current?.c.id === c.id
                          const Icon = c.icon
                          return (
                            <li key={c.id} id={`cp-${c.id}`} role="option" aria-selected={on} onMouseMove={() => setActive(flat.findIndex(f => f.c.id === c.id))} onClick={() => run(c)}
                              className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm aria-selected:bg-accent aria-selected:text-accent-foreground">
                              <Icon aria-hidden className="size-4 text-muted-foreground" />
                              <span className="flex-1">{[...c.label].map((ch, i) => hits.includes(i) ? <span key={i} className="font-strong text-primary">{ch}</span> : ch)}</span>
                              {c.shortcut && <span className="font-mono text-xs text-muted-foreground">{c.shortcut}</span>}
                              {on && <CornerDownLeft aria-hidden className="size-4 text-muted-foreground" />}
                            </li>
                          )
                        })}
                      </ul>
                    </li>
                  ))}
                  {!flat.length && <li role="presentation" className="px-3 py-8 text-center text-sm text-muted-foreground">没有匹配「{q}」的命令</li>}
                </ul>
                <div className="flex items-center gap-4 border-t border-border px-4 py-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><ArrowUp aria-hidden className="size-3.5" /><ArrowDown aria-hidden className="size-3.5" />选择</span>
                  <span className="flex items-center gap-1"><CornerDownLeft aria-hidden className="size-3.5" />执行</span>
                  <span className="ml-auto font-mono">{flat.length} / {CMDS.length}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <dl className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-3 font-mono text-xs">
            <dt>唤起次数</dt><dd className="text-right text-primary tabular-nums">{stats.opens}</dd>
            <dt>方向键操作</dt><dd className="text-right tabular-nums">{stats.keys}</dd>
            <dt>已执行命令</dt><dd className="text-right tabular-nums">{stats.runs}</dd>
          </dl>
          <fieldset className="grid gap-2 text-sm">
            <legend className="mb-2">匹配算法</legend>
            <div className="grid grid-cols-2 gap-2">
              {(['subsequence', 'substring'] as Mode[]).map(m => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
                  className="rounded-md border border-border px-3 py-2 text-left hover:bg-accent aria-pressed:border-primary aria-pressed:text-primary">{m === 'subsequence' ? '子序列（跳字）' : '连续子串'}</button>
              ))}
            </div>
          </fieldset>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">列表最大高度 maxH<span className="font-mono text-primary tabular-nums">{maxH} px</span></span>
            <input type="range" min={160} max={480} step={16} value={maxH} onChange={e => setMaxH(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" onClick={() => setOpen(true)} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90">
            <Command aria-hidden size={16} />打开命令面板
          </button>
          <p className="text-sm text-muted-foreground">忌用：命令少于 5 个或用户主要用触屏时，直接放按钮更快。</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>trigger: (metaKey||ctrlKey) &amp;&amp; key==="k"</span><span>fuzzy: {mode}</span><span>role="combobox" + aria-activedescendant</span><span>maxH: {maxH}px</span>
      </footer>
    </main>
  )
}
