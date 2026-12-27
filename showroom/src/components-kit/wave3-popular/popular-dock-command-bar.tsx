import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { FileText, Search, UserRound, Zap, type LucideIcon } from 'lucide-react'
import './popular-dock-command-bar.css'

export type CommandScope = 'draft' | 'person' | 'action'
export type Command = { id: string; scope: CommandScope; title: string; note: string }

/** 空格分隔的每个词都要命中标题或说明；scope 为 all 时不限类别。 */
export function filterCommands(commands: Command[], scope: CommandScope | 'all', query: string) {
  const words = query.toLowerCase().trim().split(/\s+/)
  return commands.filter(command => {
    if (scope !== 'all' && command.scope !== scope) return false
    const text = `${command.title} ${command.note}`.toLowerCase()
    return words.every(word => text.includes(word))
  })
}

/** 上下键在结果中循环移动；没有结果时返回 0。 */
export const moveActive = (active: number, step: number, count: number) => count ? (active + step + count) % count : 0

const SCOPES: { id: CommandScope | 'all'; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'draft', label: '稿件' },
  { id: 'person', label: '人物' },
  { id: 'action', label: '操作' }
]
const ICONS: Record<CommandScope, LucideIcon> = { draft: FileText, person: UserRound, action: Zap }
const KBD = 'inline-flex min-w-5 items-center justify-center rounded-sm border border-border bg-card px-1 font-sans text-xs text-card-foreground'

/** 输入框始终持有焦点，用 aria-activedescendant 标出当前结果。 */
export function DockCommandBar({ label, commands, onRun, initialOpen = false, initialQuery = '', initialScope = 'all' }: {
  label: string
  commands: Command[]
  onRun: (command: Command) => void
  initialOpen?: boolean
  initialQuery?: string
  initialScope?: CommandScope | 'all'
}) {
  const uid = useId()
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(initialOpen)
  const [query, setQuery] = useState(initialQuery)
  const [scope, setScope] = useState(initialScope)
  const [active, setActive] = useState(0)
  const results = filterCommands(commands, scope, query)

  function run(command: Command | undefined) {
    if (!command) return
    onRun(command)
    setQuery('')
    setActive(0)
    setOpen(false)
  }

  function move(step: number) {
    if (!open) return setOpen(true)
    const next = moveActive(active, step, results.length)
    setActive(next)
    list.current?.querySelectorAll('[role="option"]')[next]?.scrollIntoView({ block: 'nearest' })
  }

  function onKeyDown(event: KeyboardEvent) {
    // 输入法选词时的回车与方向键不当作命令
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown') move(1)
    else if (event.key === 'ArrowUp') move(-1)
    else if (event.key === 'Enter' && open) run(results[active])
    else if (event.key === 'Escape' && query) {
      setQuery('')
      setActive(0)
    } else if (event.key === 'Escape' && open) setOpen(false)
    else return
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <div
      role="search"
      aria-label={label}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}
      className="pdc-dock rounded-xl border border-border text-card-foreground shadow-lg"
    >
      {open && (
        <div className="pdc-panel rounded-xl border border-border bg-popover p-2 text-popover-foreground shadow-lg">
          {results.length > 0
            ? (
                <ul ref={list} id={`${uid}-list`} role="listbox" aria-label="匹配结果" className="pdc-list relative overflow-y-auto">
                  <li role="presentation" aria-hidden className="pdc-active h-touch rounded-md" style={{ translate: `0 ${active * 100}%` }} />
                  {results.map((command, i) => {
                    const Icon = ICONS[command.scope]
                    return (
                      <li
                        key={command.id}
                        id={`${uid}-${command.id}`}
                        role="option"
                        aria-selected={active === i}
                        onPointerMove={() => setActive(i)}
                        onMouseDown={event => event.preventDefault()}
                        onClick={() => run(command)}
                        className="relative flex h-touch cursor-pointer items-center gap-3 px-3 text-sm aria-selected:text-accent-foreground"
                      >
                        <Icon aria-hidden className="size-icon shrink-0" />
                        <span className="min-w-0 truncate">{command.title}</span>
                        <span className="ms-auto shrink-0 text-xs">{command.note}</span>
                      </li>
                    )
                  })}
                </ul>
              )
            : <p className="px-3 py-4 text-sm">没有找到“{query.trim()}”。{scope === 'all' ? '换个词试试。' : '切换到“全部”，或换个词试试。'}</p>}
          <p aria-hidden className="mt-2 flex flex-wrap gap-x-4 gap-y-1 border-t border-border px-3 pt-2 text-xs text-muted-foreground">
            {results.length > 0 && (
              <>
                <span className="inline-flex items-center gap-1"><kbd className={KBD}>↑</kbd><kbd className={KBD}>↓</kbd>选择</span>
                <span className="inline-flex items-center gap-1"><kbd className={KBD}>Enter</kbd>打开</span>
              </>
            )}
            <span className="inline-flex items-center gap-1"><kbd className={KBD}>Esc</kbd>{query ? '清空' : '收起'}</span>
          </p>
        </div>
      )}
      <div className="grid grid-cols-1 gap-2 p-2">
        <div role="group" aria-label="筛选类别" className="flex flex-wrap gap-1">
          {SCOPES.map(({ id, label: name }) => (
            <button
              key={id}
              type="button"
              aria-pressed={scope === id}
              onMouseDown={event => event.preventDefault()}
              onClick={event => {
                setScope(id)
                setActive(0)
                setOpen(true)
                // 指针点选后接着输入；键盘操作时焦点留在胶囊上
                if (event.detail > 0) input.current?.focus()
              }}
              className="inline-flex min-h-control-md cursor-pointer items-center gap-1.5 rounded-full border border-transparent px-3 text-sm outline-offset-2 outline-ring hover:border-border focus-visible:outline-2 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {name}<span className="font-numeric text-xs tabular-nums">{filterCommands(commands, id, query).length}</span>
            </button>
          ))}
        </div>
        <label className="flex min-h-touch items-center gap-2 rounded-lg border border-input bg-background px-3 text-foreground outline-offset-2 outline-ring has-focus-visible:outline-2">
          <Search aria-hidden className="size-icon shrink-0 text-muted-foreground" />
          <input
            ref={input}
            type="text"
            role="combobox"
            aria-label={label}
            aria-autocomplete="list"
            aria-expanded={open && results.length > 0}
            aria-controls={open && results.length > 0 ? `${uid}-list` : undefined}
            aria-activedescendant={open && results[active] ? `${uid}-${results[active].id}` : undefined}
            autoComplete="off"
            placeholder="找稿件、同事或操作"
            value={query}
            onChange={event => {
              setQuery(event.target.value)
              setActive(0)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onClick={() => setOpen(true)}
            onKeyDown={onKeyDown}
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <kbd aria-hidden className={KBD}>/</kbd>
        </label>
      </div>
      <p role="status" className="sr-only">{open ? `${results.length} 条结果` : ''}</p>
    </div>
  )
}

export const COMMANDS: Command[] = [
  { id: 'pen', scope: 'draft', title: '最后一家修笔铺', note: '待校对' },
  { id: 'tide', scope: 'draft', title: '潮间带观察笔记', note: '已定稿' },
  { id: 'noodle', scope: 'draft', title: '一碗面的二十四小时', note: '缺配图' },
  { id: 'zhou', scope: 'person', title: '周屿', note: '责任编辑' },
  { id: 'lin', scope: 'person', title: '林澈', note: '插画' },
  { id: 'new', scope: 'action', title: '新建选题', note: '选题板' },
  { id: 'proof', scope: 'action', title: '导出校样', note: 'PDF' }
]
const DONE: Record<CommandScope, string> = { draft: '已打开稿件', person: '已打开同事主页', action: '已执行' }

export function PopularDockCommandBarDemo({ initialOpen, initialQuery, initialScope }: {
  initialOpen?: boolean
  initialQuery?: string
  initialScope?: CommandScope | 'all'
}) {
  const stage = useRef<HTMLDivElement>(null)
  const [last, setLast] = useState<Command | null>(null)

  // “/” 只在指针或焦点位于工作台内时生效，不抢占页面其他位置的同名快捷键
  useEffect(() => {
    function onSlash(event: globalThis.KeyboardEvent) {
      if (event.key !== '/' || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return
      if ((event.target as HTMLElement).closest?.('input, textarea, select, [contenteditable]')) return
      if (!stage.current?.matches(':hover, :focus-within')) return
      event.preventDefault()
      stage.current.querySelector('input')?.focus()
    }
    addEventListener('keydown', onSlash, true)
    return () => removeEventListener('keydown', onSlash, true)
  }, [])

  return (
    <div ref={stage} className="pdc-stage relative isolate overflow-hidden rounded-lg border border-border bg-muted p-5 text-foreground">
      <h4 className="text-xl">冬季号工作台</h4>
      <p role="status" className="mt-1 text-sm text-muted-foreground">{last ? `${DONE[last.scope]}：${last.title}` : '还有 3 篇稿件，周五截稿'}</p>
      <ul className="mt-4 grid gap-2 text-sm">
        {COMMANDS.filter(({ scope }) => scope === 'draft').map(({ id, title, note }) => (
          <li key={id} className={`flex justify-between gap-3 rounded-md border bg-card px-4 py-3 text-card-foreground ${last?.id === id ? 'border-primary' : 'border-border'}`}>
            <span className="truncate">{title}</span><span className="shrink-0 text-muted-foreground">{note}</span>
          </li>
        ))}
      </ul>
      <div className="absolute inset-x-3 bottom-3 mx-auto max-w-md">
        <DockCommandBar label="快捷命令" commands={COMMANDS} onRun={setLast} initialOpen={initialOpen} initialQuery={initialQuery} initialScope={initialScope} />
      </div>
    </div>
  )
}
