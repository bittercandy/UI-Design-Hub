import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'

// 原生模态层负责焦点约束和 Esc。显式聚焦触发器以兼容鼠标点击不聚焦按钮的浏览器。
function show(dialog: HTMLDialogElement | null, trigger?: HTMLButtonElement) {
  if (!dialog || dialog.open) return
  trigger?.focus()
  dialog.showModal()
}

function isolateEscape(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key === 'Escape') event.stopPropagation()
}

export function DialogDrawer() {
  const id = useId()
  const modal = useRef<HTMLDialogElement>(null)
  const drawer = useRef<HTMLDialogElement>(null)
  const [saved, setSaved] = useState(false)
  return <div className="cc-kit">
    <div className="cc-row">
      <button type="button" className="cc-primary" aria-haspopup="dialog" aria-controls={id}
        onClick={e => show(modal.current, e.currentTarget)}>打开确认弹窗</button>
      <button type="button" aria-haspopup="dialog" aria-controls={id + '-drawer'}
        onClick={e => show(drawer.current, e.currentTarget)}>查看草稿详情</button>
    </div>
    <span role="status">{saved ? '已保存 · 组件规范 v2' : '未保存 · 组件规范 v2'}</span>
    <dialog ref={modal} id={id} aria-labelledby={id + '-title'} onKeyDown={isolateEscape}>
      <form method="dialog" className="cc-stack">
        <h3 id={id + '-title'}>保存当前草稿？</h3>
        <p>将「组件规范 v2」保存为本次预览的当前版本。</p>
        <div className="cc-row">
          <button type="submit">取消</button>
          <button type="submit" className="cc-primary" onClick={() => setSaved(true)}>保存草稿</button>
        </div>
      </form>
    </dialog>
    <dialog ref={drawer} id={id + '-drawer'} className="cc-drawer" aria-labelledby={id + '-details'}
      onKeyDown={isolateEscape}>
      <div className="cc-stack">
        <h3 id={id + '-details'}>草稿详情</h3>
        <strong>组件规范 v2</strong>
        <p>{saved ? '已保存' : '未保存'} · 包含语义变量、键盘操作与动效降级说明。</p>
        <button type="button" onClick={() => drawer.current?.close()}>关闭抽屉</button>
      </div>
    </dialog>
  </div>
}

const commands = [
  { title: '打开草稿箱', hint: 'Drafts', result: '草稿箱 · 组件规范 v2、交互清单' },
  { title: '打开收藏夹', hint: 'Favorites', result: '收藏夹 · 命令面板、数据表格' },
  { title: '查看快捷键', hint: 'Keyboard', result: '快捷键 · ↑ ↓ 浏览，Enter 执行，Esc 关闭' },
  { title: '清空预览', hint: 'Clear', result: '预览已清空' },
]

export function matchCommands(query: string) {
  const needle = query.trim().toLowerCase()
  return commands.filter(({ title, hint }) => (title + ' ' + hint).toLowerCase().includes(needle))
}

export function commandIndex(index: number, key: string, count: number) {
  if (!count || (key !== 'ArrowDown' && key !== 'ArrowUp')) return
  return (index + (key === 'ArrowDown' ? 1 : -1) + count) % count
}

export function CommandPalette() {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [result, setResult] = useState('输入命令名称或英文关键词')
  const options = matchCommands(query)

  function open(trigger?: HTMLButtonElement) {
    setQuery('')
    setActive(0)
    show(dialog.current, trigger)
  }

  useEffect(() => {
    function shortcut(e: globalThis.KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || e.altKey || e.shiftKey || !(e.ctrlKey || e.metaKey)
        || e.key.toLowerCase() !== 'k') return
      // 只接管当前演示区或页面空白处的快捷键，避免抢占宿主搜索和其他输入框。
      const root = dialog.current?.parentElement
      if (!root || (document.activeElement !== document.body && !root.contains(document.activeElement))) return
      if (!dialog.current?.open && document.querySelector('dialog[open]')) return
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat && !dialog.current?.open) open()
    }
    document.addEventListener('keydown', shortcut)
    return () => document.removeEventListener('keydown', shortcut)
  }, [])

  function run(index: number) {
    const command = options[index]
    if (!command) return
    setResult(command.result)
    dialog.current?.close()
  }

  function navigate(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing || e.metaKey || e.ctrlKey || e.altKey) return
    const next = commandIndex(active, e.key, options.length)
    if (e.key === 'Enter') {
      e.preventDefault()
      run(active)
    } else if (next !== undefined) {
      e.preventDefault()
      setActive(next)
      document.getElementById(id + '-' + next)?.scrollIntoView({ block: 'nearest' })
    }
  }

  return <div className="cc-kit">
    <button type="button" aria-haspopup="dialog" aria-controls={id} aria-keyshortcuts="Meta+k Control+k"
      onClick={e => open(e.currentTarget)}>打开命令面板 <kbd>⌘K / Ctrl K</kbd></button>
    <p role="status">{result}</p>
    <dialog ref={dialog} id={id} aria-label="命令面板" onKeyDown={isolateEscape}>
      <div className="cc-stack">
        <div className="cc-row">
          <input role="combobox" aria-label="搜索命令" placeholder="搜索命令…" autoComplete="off"
            aria-autocomplete="list" aria-expanded="true" aria-controls={id + '-list'}
            aria-activedescendant={options[active] ? id + '-' + active : undefined}
            value={query} onChange={e => { setQuery(e.target.value); setActive(0) }} onKeyDown={navigate} />
          <button type="button" onClick={() => dialog.current?.close()}>关闭</button>
        </div>
        <ul role="listbox" id={id + '-list'} aria-label="匹配命令">
          {options.map(({ title, hint }, i) =>
            <li key={hint} id={id + '-' + i} role="option" aria-selected={active === i}
              onMouseDown={e => e.preventDefault()} onClick={() => run(i)}>
              {title}<span>{hint}</span>
            </li>)}
        </ul>
        <p role="status">{options.length ? '↑ ↓ 浏览 · Enter 执行 · Esc 关闭' : '未找到匹配命令'}</p>
      </div>
    </dialog>
  </div>
}
