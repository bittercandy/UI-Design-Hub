import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy, Keyboard, Search, X } from 'lucide-react'
import { cn } from '../lib/cn'
import {
  KEYBOARD_SHORTCUTS,
  SHORTCUT_CATEGORIES,
  filterShortcuts,
  formatShortcutGuideMarkdown,
  type ShortcutCategoryId,
  type ShortcutEntry
} from '../lib/shortcuts'
import { copyText } from './state'

type CategoryFilter = ShortcutCategoryId | 'all'

const CATEGORY_PILLS: readonly { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: '全部' },
  ...SHORTCUT_CATEGORIES.map(c => ({ id: c.id, label: c.label }))
]

/**
 * 快捷键手册弹窗焦点陷阱：
 * 打开时优先聚焦搜索框（若不存在则聚焦首个可聚焦控件），Tab / Shift+Tab 双向闭环，
 * Escape 触发关闭，卸载时将焦点还原给触发元素。
 */
export function trapShortcutsFocus(
  dialog: HTMLElement,
  initialFocus: HTMLElement | null,
  close: () => void
) {
  const doc = dialog.ownerDocument
  const trigger = doc.activeElement

  const controls = () => Array.from(dialog.querySelectorAll<HTMLElement>(
    'button, input, select, textarea, a[href], [tabindex]'
  )).filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[hidden], [inert]') && el.getClientRects().length)

  const focusEntry = () => {
    if (initialFocus && initialFocus.isConnected && !initialFocus.matches(':disabled') && initialFocus.getClientRects().length) {
      initialFocus.focus()
      return
    }
    ;(controls()[0] ?? dialog).focus()
  }

  const onFocus = () => {
    if (!dialog.contains(doc.activeElement)) {
      ;(controls()[0] ?? dialog).focus()
    }
  }

  const onKey = (event: KeyboardEvent) => {
    if (event.isComposing || (event.key !== 'Escape' && event.key !== 'Tab')) return
    event.preventDefault()
    event.stopPropagation()
    if (event.key === 'Escape') {
      close()
      return
    }
    const items = controls()
    if (!items.length) {
      dialog.focus()
      return
    }
    const index = items.findIndex(item => item === doc.activeElement)
    const next = event.shiftKey
      ? (index <= 0 ? items.length - 1 : index - 1)
      : (index + 1) % items.length
    items[next].focus()
  }

  doc.addEventListener('keydown', onKey, { capture: true })
  doc.addEventListener('focusin', onFocus)
  focusEntry()

  return () => {
    doc.removeEventListener('keydown', onKey, { capture: true })
    doc.removeEventListener('focusin', onFocus)
    if (trigger instanceof HTMLElement && trigger.isConnected) {
      trigger.focus({ preventScroll: true })
    }
  }
}

function KeyCap({ children }: { children: string }) {
  return (
    <kbd className="inline-flex min-w-6 items-center justify-center rounded-sm border border-border bg-muted px-1.5 py-0.5 font-mono text-xs leading-tight font-strong text-foreground">
      {children}
    </kbd>
  )
}

function KeyCaps({ entry }: { entry: Pick<ShortcutEntry, 'keys' | 'keyJoin'> }) {
  if (entry.keyJoin === 'range' && entry.keys.length >= 2) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1">
        <KeyCap>{entry.keys[0]}</KeyCap>
        <span aria-hidden="true" className="text-xs text-muted-foreground">–</span>
        <KeyCap>{entry.keys[entry.keys.length - 1]}</KeyCap>
      </span>
    )
  }

  const separator = entry.keyJoin === 'seq' ? null : '/'
  return (
    <span className="inline-flex shrink-0 flex-wrap items-center justify-end gap-1">
      {entry.keys.map((key, index) => (
        <span key={key} className="inline-flex items-center gap-1">
          {index > 0 && separator ? (
            <span aria-hidden="true" className="text-xs text-muted-foreground">{separator}</span>
          ) : null}
          <KeyCap>{key}</KeyCap>
        </span>
      ))}
    </span>
  )
}

export interface ShortcutsModalProps {
  onClose: () => void
  initialQuery?: string
  initialCategory?: CategoryFilter
}

export function ShortcutsModal({
  onClose,
  initialQuery = '',
  initialCategory = 'all'
}: ShortcutsModalProps) {
  const [query, setQuery] = useState(initialQuery)
  const [category, setCategory] = useState<CategoryFilter>(initialCategory)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const [announcement, setAnnouncement] = useState('')

  const titleId = useId()
  const descId = useId()
  const searchId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const closeRef = useRef(onClose)

  useLayoutEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  useLayoutEffect(() => {
    if (!dialogRef.current) return
    return trapShortcutsFocus(dialogRef.current, searchRef.current, () => closeRef.current())
  }, [])

  useEffect(() => {
    if (copyState === 'idle') return
    const timer = setTimeout(() => setCopyState('idle'), 2000)
    return () => clearTimeout(timer)
  }, [copyState])

  const filtered = useMemo(() => filterShortcuts(query, category), [query, category])

  const countsByCategory = useMemo(() => {
    const allMatching = filterShortcuts(query, 'all')
    const map: Record<CategoryFilter, number> = {
      all: allMatching.length,
      navigation: 0,
      theme: 0,
      compare: 0,
      gallery: 0
    }
    for (const item of allMatching) map[item.category] += 1
    return map
  }, [query])

  const grouped = useMemo(() => {
    const activeCategories = category === 'all'
      ? SHORTCUT_CATEGORIES
      : SHORTCUT_CATEGORIES.filter(c => c.id === category)

    return activeCategories
      .map(cat => ({
        ...cat,
        items: filtered.filter(item => item.category === cat.id)
      }))
      .filter(group => group.items.length > 0)
  }, [category, filtered])

  const handleCopyMarkdown = async () => {
    const markdown = formatShortcutGuideMarkdown(KEYBOARD_SHORTCUTS)
    const lineCount = markdown.trimEnd().split('\n').length
    const ok = await copyText(markdown)
    setCopyState(ok ? 'copied' : 'failed')
    setAnnouncement(
      ok
        ? `已复制 Markdown 快捷键速查表（${KEYBOARD_SHORTCUTS.length} 项，${lineCount} 行）`
        : '复制 Markdown 快捷键速查表失败，请检查剪贴板权限'
    )
  }

  const handleResetFilters = () => {
    setQuery('')
    setCategory('all')
    setAnnouncement('已清空快捷键筛选条件')
    searchRef.current?.focus()
  }

  return (
    <div className="fixed inset-0 z-[89] flex items-center justify-center p-4 sm:p-6">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-overlay/50"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="relative z-10 flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-border bg-background text-foreground"
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Keyboard className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <h2 id={titleId} className="text-base leading-tight font-strong">
                快捷键与工作流指挥手册
              </h2>
              <span className="rounded-sm border border-border bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                {KEYBOARD_SHORTCUTS.length} 项
              </span>
            </div>
            <p id={descId} className="mt-1 text-xs text-muted-foreground">
              覆盖导航、主题四维旋钮、对比盲选与组件画廊；任意非输入区域按 ? 随时开关
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-strong text-card-foreground transition-colors hover:bg-accent motion-reduce:transition-none"
            >
              {copyState === 'copied'
                ? <Check className="size-3.5 text-success" aria-hidden="true" />
                : <Copy className="size-3.5 text-muted-foreground" aria-hidden="true" />}
              <span>{copyState === 'copied' ? '已复制 Markdown' : '复制 Markdown 速查表'}</span>
            </button>
            <button
              type="button"
              aria-label="关闭快捷键手册（Esc）"
              onClick={onClose}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground motion-reduce:transition-none"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="flex shrink-0 flex-col gap-3 border-b border-border bg-muted/30 px-5 py-3">
          <div className="relative flex items-center">
            <label htmlFor={searchId} className="sr-only">筛选快捷键</label>
            <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" aria-hidden="true" />
            <input
              id={searchId}
              ref={searchRef}
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="按按键（如 ⌘K、Esc、←、1-4）或功能说明筛选…"
              aria-label="筛选快捷键"
              className="h-9 w-full rounded-md border border-input bg-background pr-16 pl-9 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => { setQuery(''); searchRef.current?.focus() }}
                className="absolute right-2 rounded-sm px-2 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground motion-reduce:transition-none"
              >
                清除
              </button>
            ) : null}
          </div>

          <div role="group" aria-label="按分组筛选快捷键" className="flex flex-wrap items-center gap-1.5">
            {CATEGORY_PILLS.map(pill => {
              const active = category === pill.id
              return (
                <button
                  key={pill.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(pill.id)}
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs transition-colors motion-reduce:transition-none',
                    active
                      ? 'border-primary bg-primary font-strong text-primary-foreground'
                      : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
                  )}
                >
                  <span>{pill.label}</span>
                  <span
                    className={cn(
                      'font-mono text-xs',
                      active ? 'text-primary-foreground/80' : 'text-muted-foreground'
                    )}
                  >
                    {countsByCategory[pill.id]}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {grouped.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-md border border-border bg-card px-4 py-10 text-center">
              <p className="text-sm font-strong text-card-foreground">未找到匹配的快捷键</p>
              <p className="mt-1 text-xs text-muted-foreground">
                试试搜索「深浅色」「盲选」「⌘K」「Esc」或切换到全部分组
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 inline-flex h-8 items-center rounded-md border border-border bg-background px-3 text-xs font-strong text-foreground transition-colors hover:bg-accent motion-reduce:transition-none"
              >
                重置筛选
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {grouped.map(group => (
                <section key={group.id} aria-label={group.label} className="flex flex-col gap-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-xs font-strong text-foreground">{group.label}</h3>
                    <span className="text-xs text-muted-foreground">{group.description}</span>
                  </div>
                  <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card text-card-foreground">
                    {group.items.map(item => (
                      <li key={item.id} className="flex items-start justify-between gap-4 px-3.5 py-2.5">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-strong text-card-foreground">{item.label}</span>
                            <span className="rounded-sm bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                              {item.scope}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                            {item.description}
                          </p>
                        </div>
                        <KeyCaps entry={item} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>

        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-border bg-muted/40 px-5 py-2.5 text-xs text-muted-foreground">
          <span role="status" aria-live="polite" className="min-w-0 truncate">
            {announcement || `当前显示 ${filtered.length} / ${KEYBOARD_SHORTCUTS.length} 项快捷键`}
          </span>
          <span className="flex shrink-0 items-center gap-2">
            <span className="inline-flex items-center gap-1">
              <KeyCap>?</KeyCap>
              <span>开关</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <KeyCap>Esc</KeyCap>
              <span>关闭</span>
            </span>
          </span>
        </footer>
      </div>
    </div>
  )
}
