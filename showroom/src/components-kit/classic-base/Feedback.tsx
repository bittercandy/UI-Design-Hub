import { useEffect, useId, useRef, useState } from 'react'
import { Check, CircleAlert, Info, Star, X } from 'lucide-react'

export function ToastAlert() {
  const [visible, setVisible] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)

  function dismiss() {
    setVisible(false)
    trigger.current?.focus()
  }

  return <div className="cb-kit" onKeyDown={event => {
    if (visible && event.key === 'Escape') {
      event.stopPropagation()
      dismiss()
    }
  }}>
    <div className="cb-row">
      <button type="button" ref={trigger} data-tone="primary" onClick={() => setVisible(true)}>
        保存草稿
      </button>
      <div className="cb-banner" data-tone="warning" role="alert">
        <CircleAlert aria-hidden="true" />发布前请复核附件
      </div>
    </div>
    <div role="status" aria-live="polite" aria-atomic="true">
      {visible && <div className="cb-banner" data-tone="success">
        <Check aria-hidden="true" />草稿已保存
        <button type="button" aria-label="关闭通知" onClick={dismiss}><X aria-hidden="true" /></button>
      </div>}
    </div>
  </div>
}

export function BadgeStatus() {
  const [pending, setPending] = useState(3)
  return <div className="cb-kit">
    <div className="cb-row" role="status" aria-atomic="true">
      <span className="cb-badge" data-tone="success">已通过 {8 - pending} 项</span>
      <span className="cb-badge" data-tone="warning">待复核 {pending} 项</span>
      <span className="cb-badge" data-tone="info">同步中</span>
      <span className="cb-badge" data-tone="destructive">已驳回</span>
    </div>
    <div className="cb-row">
      <button type="button" data-tone="secondary"
        onClick={() => setPending(count => count ? count - 1 : 3)}>
        {pending ? '通过一项' : '重置计数'}
      </button>
    </div>
  </div>
}

export function TooltipPopover() {
  const id = useId()
  const [saved, setSaved] = useState(false)
  const [tip, setTip] = useState(false)
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  const close = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (open) close.current?.focus()
  }, [open])

  // 仅悬停时键盘焦点可能在组件外。
  useEffect(() => {
    if (!tip) return
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') setTip(false)
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [tip])

  function dismiss() {
    setOpen(false)
    anchor.current?.focus()
  }

  return <div className="cb-kit">
    <div className="cb-row cb-hints">
      <div className="cb-anchor" onMouseEnter={() => { if (!open) setTip(true) }}
        onMouseLeave={event => {
          if (!event.currentTarget.contains(document.activeElement)) setTip(false)
        }}>
        <button type="button" aria-describedby={id + '-tip'} aria-pressed={saved}
          onFocus={() => setTip(true)} onBlur={() => setTip(false)}
          onKeyDown={event => {
            if (tip && event.key === 'Escape') {
              event.stopPropagation()
              setTip(false)
            }
          }}
          onClick={() => setSaved(!saved)}>
          <Star aria-hidden="true" />{saved ? '已收藏' : '收藏'}
        </button>
        <span className="cb-panel" role="tooltip" id={id + '-tip'} hidden={!tip}>
          {saved ? '从收藏夹移除' : '添加到收藏夹'}
        </span>
      </div>
      <div className="cb-anchor" onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }} onKeyDown={event => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation()
          dismiss()
        }
      }}>
        <button type="button" ref={anchor} aria-haspopup="dialog" aria-controls={id + '-details'}
          aria-expanded={open} onClick={() => {
            setTip(false)
            setOpen(!open)
          }}>
          <Info aria-hidden="true" />保存说明
        </button>
        <div className="cb-panel" role="dialog" aria-label="保存说明" id={id + '-details'} hidden={!open}>
          <p>保存草稿后仍可修改，发布后才对团队可见。</p>
          <button type="button" data-tone="secondary" ref={close} onClick={dismiss}>知道了</button>
        </div>
      </div>
    </div>
  </div>
}
