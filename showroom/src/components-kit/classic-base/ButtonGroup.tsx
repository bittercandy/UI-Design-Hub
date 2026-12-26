import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, Play } from 'lucide-react'

const actions = [
  ['primary', '发布版本', '版本已发布'],
  ['secondary', '保存草稿', '草稿已保存'],
  ['ghost', '重置', '已恢复默认配置'],
  ['destructive', '终止任务', '任务已终止'],
] as const
const builds = ['仅检查类型', '构建并导出', '重新构建']

export function ButtonGroup() {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<number | null>(null)
  const [message, setMessage] = useState('选择操作，预览执行结果。')
  const open = active !== null

  useEffect(() => {
    if (active !== null) menu.current?.querySelectorAll('button')[active]?.focus()
  }, [active])

  function dismiss() {
    setActive(null)
    trigger.current?.focus()
  }

  return <div className="cb-kit">
    <div className="cb-row" role="group" aria-label="版本操作">
      {actions.map(([tone, label, result]) =>
        <button key={tone} type="button" data-craft-press="" data-tone={tone}
          onClick={() => setMessage(result)}>{label}</button>)}
      <div className="cb-split">
        <button type="button" data-craft-press="" onClick={() => setMessage('构建验证通过')}>
          <Play aria-hidden="true" />构建并验证
        </button>
        <div onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) setActive(null)
        }} onKeyDown={event => {
          const last = builds.length - 1
          switch (event.key) {
            case 'Escape':
              if (!open) return
              dismiss()
              event.stopPropagation()
              break
            case 'ArrowDown': setActive(open ? (active + 1) % builds.length : 0); break
            case 'ArrowUp': setActive(open ? (active + last) % builds.length : last); break
            case 'Home': if (!open) return; setActive(0); break
            case 'End': if (!open) return; setActive(last); break
            default: return
          }
          event.preventDefault()
        }}>
          <button type="button" ref={trigger} aria-label="更多构建选项" aria-haspopup="menu"
            aria-expanded={open} aria-controls={id} onClick={() => setActive(open ? null : 0)}>
            <ChevronDown aria-hidden="true" />
          </button>
          <div className="cb-panel" role="menu" aria-label="构建选项" id={id} ref={menu} hidden={!open}>
            {builds.map((label, index) =>
              <button key={label} type="button" role="menuitem" tabIndex={-1}
                data-active={active === index} onClick={() => {
                  setMessage(`${label}已完成`)
                  dismiss()
                }}>{label}</button>)}
          </div>
        </div>
      </div>
    </div>
    <p role="status" className="cb-note">{message}</p>
  </div>
}
