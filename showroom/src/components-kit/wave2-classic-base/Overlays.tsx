import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronDown, FileText, Info, PanelLeft, PanelRight, X } from 'lucide-react'

export function Drawer() {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const [side, setSide] = useState<'left' | 'right' | null>(null)

  function close() {
    dialog.current?.close()
    setSide(null)
    trigger.current?.focus()
  }

  return <div className="w2c">
    <div className="w2c-row">
      {(['left', 'right'] as const).map(edge =>
        <button type="button" key={edge} aria-haspopup="dialog" aria-controls={id} aria-expanded={side === edge}
          onClick={event => {
            trigger.current = event.currentTarget
            setSide(edge)
            dialog.current?.showModal()
          }}>
          {edge === 'left' ? <PanelLeft aria-hidden="true" /> : <PanelRight aria-hidden="true" />}
          {edge === 'left' ? '从左侧打开' : '从右侧打开'}
        </button>)}
    </div>
    <dialog ref={dialog} id={id} role="dialog" aria-modal={side ? true : undefined}
      aria-labelledby={id + '-title'} data-side={side} onCancel={event => {
        event.preventDefault()
        close()
      }} onKeyDown={event => {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          close()
        }
      }}>
      <div className="w2c-row w2c-between">
        <strong id={id + '-title'}>文稿详情</strong>
        <button type="button" aria-label="关闭抽屉" onClick={close}><X aria-hidden="true" /></button>
      </div>
      <h3>冬季刊 · 城市漫步</h3>
      <p>终校稿已就绪。请在交付前核对封面署名与目录页码。</p>
      <button type="button" className="w2c-primary" onClick={close}>返回编辑台</button>
    </dialog>
  </div>
}

// 监听指针和焦点离开。只有主动取消和确认才把焦点还给触发器。
function usePopup(open: boolean, dismiss: () => void) {
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    function outside(event: Event) {
      if (!root.current?.contains(event.target as Node)) dismiss()
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('focusin', outside, true)
    }
  }, [open, dismiss])

  function finish() {
    dismiss()
    trigger.current?.focus()
  }
  function escape(event: KeyboardEvent) {
    if (!open || event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    finish()
  }
  return { root, trigger, finish, escape }
}

export function Popover() {
  const id = useId()
  const [open, setOpen] = useState(false)
  const close = useRef<HTMLButtonElement>(null)
  const popup = usePopup(open, () => setOpen(false))
  useEffect(() => {
    if (open) close.current?.focus()
  }, [open])

  return <div className="w2c" ref={popup.root} onKeyDown={popup.escape}>
    <button type="button" ref={popup.trigger} aria-haspopup="dialog" aria-controls={id}
      aria-expanded={open} onClick={() => setOpen(!open)}>
      <Info aria-hidden="true" />校对说明
    </button>
    <div className="w2c-popup" id={id} role="dialog" aria-labelledby={id + '-title'} hidden={!open}>
      <strong id={id + '-title'}>交付前检查</strong>
      <p>在目录中逐项核对标题。修改页码后，记得重新生成目录。</p>
      <button type="button" ref={close} onClick={popup.finish}>知道了</button>
    </div>
  </div>
}

const groups = [
  { name: '文稿', actions: ['打开预览', '复制副本'] },
  { name: '整理', actions: ['移到收藏', '归档'] },
]
const actions = groups.flatMap(group => group.actions)

export function DropdownMenu() {
  const id = useId()
  const [active, setActive] = useState<number | null>(null)
  const [position, setPosition] = useState<{ left: number; top: number }>()
  const [last, setLast] = useState('')
  const items = useRef<(HTMLButtonElement | null)[]>([])
  const open = active !== null
  const popup = usePopup(open, () => setActive(null))
  useEffect(() => {
    if (active !== null) items.current[active]?.focus()
  }, [active, position])

  function navigate(event: KeyboardEvent) {
    if (event.key === 'Escape') return popup.escape(event)
    let next: number
    switch (event.key) {
      case 'ArrowDown': next = ((active ?? -1) + 1) % actions.length; break
      case 'ArrowUp': next = ((active ?? 0) + actions.length - 1) % actions.length; break
      case 'Home': if (!open) return; next = 0; break
      case 'End': if (!open) return; next = actions.length - 1; break
      case 'ContextMenu': next = 0; break
      case 'F10': if (!event.shiftKey) return; next = 0; break
      default: return
    }
    event.preventDefault()
    if (!open) setPosition(undefined)
    setActive(next)
  }

  return <div className="w2c" ref={popup.root} onKeyDown={navigate}
    onContextMenu={event => {
      event.preventDefault()
      const rect = event.currentTarget.getBoundingClientRect()
      setPosition({ left: event.clientX - rect.left, top: event.clientY - rect.top })
      setActive(0)
    }}>
    <button type="button" ref={popup.trigger} aria-haspopup="menu" aria-controls={id}
      aria-expanded={open} onClick={() => {
        setPosition(undefined)
        setActive(open ? null : 0)
      }}>
      <FileText aria-hidden="true" />文稿操作<ChevronDown aria-hidden="true" />
    </button>
    <div className="w2c-popup" role="menu" aria-label="文稿操作" id={id} hidden={!open}
      style={position && { top: position.top, left: 'clamp(0px, ' + position.left + 'px, 100% - min(100%, 14em))' }}>
      {groups.map((group, i) => <div role="none" key={group.name}>
        {i > 0 && <div role="separator" />}
        <div role="group" aria-label={group.name}>
          {group.actions.map(action => {
            const index = actions.indexOf(action)
            return <button type="button" role="menuitem" key={action} tabIndex={-1}
              ref={node => { items.current[index] = node }} data-active={active === index}
              onClick={() => {
                setLast(action)
                popup.finish()
              }}>{action}</button>
          })}
        </div>
      </div>)}
    </div>
    <span role="status">{last ? '已选择：' + last : '也可以右键或按 Shift + F10 打开'}</span>
  </div>
}
