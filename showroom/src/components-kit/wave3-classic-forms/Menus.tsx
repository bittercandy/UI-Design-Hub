import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronDown, FileText, Send } from 'lucide-react'

type Action = { name: string; shortcut?: string; disabled?: boolean; divider?: boolean }
type Anchor = { x: number; y: number } | 'first' | 'last'

function useMenu(name: string, actions: Action[], choose: (action: string) => void) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const [anchor, setAnchor] = useState<Anchor | null>(null)

  useEffect(() => {
    const menu = popup.current
    const button = trigger.current
    if (!menu || !button || !anchor) return
    menu.showPopover()
    const rect = button.getBoundingClientRect()
    const x = typeof anchor === 'string' ? rect.left : anchor.x
    const y = typeof anchor === 'string' ? rect.bottom : anchor.y
    const above = typeof anchor === 'string' ? rect.top : y
    const left = Math.max(0, Math.min(x, window.innerWidth - menu.offsetWidth))
    const top = y + menu.offsetHeight > window.innerHeight ? above - menu.offsetHeight : y
    menu.style.left = left + 'px'
    menu.style.top = Math.max(0, Math.min(top, window.innerHeight - menu.offsetHeight)) + 'px'
    const items = menu.querySelectorAll<HTMLButtonElement>('button:enabled')
    items[anchor === 'last' ? items.length - 1 : 0]?.focus()
    function outside(e: Event) {
      const target = e.target
      if (target instanceof Node && (menu?.contains(target) || button?.contains(target))) return
      setAnchor(null)
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside, true)
    window.addEventListener('resize', outside)
    document.addEventListener('scroll', outside, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('focusin', outside, true)
      window.removeEventListener('resize', outside)
      document.removeEventListener('scroll', outside, true)
      menu.hidePopover()
    }
  }, [anchor])

  function close() {
    setAnchor(null)
    trigger.current?.focus()
  }
  function navigate(e: KeyboardEvent<HTMLDivElement>) {
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled'))
    const index = items.indexOf(e.target as HTMLButtonElement)
    let next: number
    switch (e.key) {
      case 'Escape':
        e.preventDefault()
        e.stopPropagation()
        close()
        return
      case 'Tab': close(); return
      case 'Home': next = 0; break
      case 'End': next = items.length - 1; break
      case 'ArrowUp': next = (index + items.length - 1) % items.length; break
      case 'ArrowDown': next = (index + 1) % items.length; break
      default: return
    }
    e.preventDefault()
    items[next]?.focus()
  }
  const props = {
    ref: trigger, 'aria-haspopup': 'menu' as const, 'aria-expanded': !!anchor, 'aria-controls': id,
    onClick: () => setAnchor(anchor ? null : 'first'),
    onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && anchor) {
        e.preventDefault()
        e.stopPropagation()
        close()
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'ContextMenu' ||
        (e.key === 'F10' && e.shiftKey)) {
        e.preventDefault()
        setAnchor(e.key === 'ArrowUp' ? 'last' : 'first')
      }
    },
  }

  const menu = <div id={id} ref={popup} role="menu" aria-label={name} popover="manual" hidden={!anchor} onKeyDown={navigate}>
    {actions.map(action => <div role="none" key={action.name}>
      {action.divider && <div role="separator" />}
      <button type="button" role="menuitem" tabIndex={-1} disabled={action.disabled} onClick={() => {
        if (action.disabled) return
        choose(action.name)
        close()
      }}>{action.name}{action.shortcut && <kbd>{action.shortcut}</kbd>}</button>
    </div>)}
  </div>
  return { props, menu, setAnchor }
}

const variants = [{ name: '发送校样' }, { name: '发送副本' }, { name: '发送预览链接' }]

export function SplitButton() {
  const [result, setResult] = useState('尚未发送')
  const send = (name: string) => setResult('已模拟执行「' + name + '」')
  const { props, menu } = useMenu('发送方式', variants, send)
  return <div className="w3f">
    <div className="w3f-split" role="group" aria-label="交付文稿">
      <button type="button" onClick={() => send('发送定稿')}><Send aria-hidden="true" />发送定稿</button>
      <button type="button" aria-label="更多发送方式" {...props}><ChevronDown aria-hidden="true" /></button>
    </div>
    {menu}
    <span role="status">{result}</span>
  </div>
}

const actions = [
  { name: '打开预览', shortcut: '↵' }, { name: '复制副本', shortcut: '⌘ D' },
  { name: '标为收藏', shortcut: '⌘ ⇧ S', divider: true }, { name: '移至废纸篓', shortcut: '⌘ ⌫', disabled: true },
]

export function ContextMenu() {
  const [result, setResult] = useState('右键或 Shift + F10 查看操作')
  const { props, menu, setAnchor } = useMenu('文稿操作', actions, name => setResult('已选择「' + name + '」'))
  return <div className="w3f">
    <button type="button" className="w3f-file" aria-keyshortcuts="Shift+F10" {...props} onContextMenu={e => {
      e.preventDefault()
      setAnchor({ x: e.clientX, y: e.clientY })
    }}><FileText aria-hidden="true" />城市漫步 · 校样稿</button>
    {menu}
    <span role="status">{result}</span>
  </div>
}
