import { useId, useLayoutEffect, useReducer, useRef } from 'react'
import { Pin, PinOff, RotateCcw, X } from 'lucide-react'

const pages: Record<string, string> = {
  航线总览: '今日 12 班渡轮，首班 06:40 离港。',
  潮汐表: '高潮 09:18，水位 3.4 米；低潮 15:42，水位 0.8 米。',
  泊位安排: '3 号泊位检修，相关班次改停 5 号泊位。',
  值班日志: '夜班已交接，雾笛测试正常。',
}

type Tab = { id: string; pinned: boolean }
type State = { tabs: Tab[]; active: string; closed: { id: string; index: number }[]; note: string }
type Action = { type: 'select' | 'close' | 'pin'; id: string } | { type: 'restore' }

export const initialTabs: State = {
  tabs: Object.keys(pages).map((id, i) => ({ id, pinned: i === 0 })),
  active: '潮汐表', closed: [], note: '',
}

// tabs 始终满足“固定页签在前”，因此插入位置只需与固定数量比较。
export function reduceTabs(state: State, action: Action): State {
  const { tabs, active, closed } = state
  const pinned = tabs.filter(tab => tab.pinned).length
  if (action.type === 'restore') {
    const last = closed.at(-1)
    if (!last) return state
    const at = Math.max(pinned, last.index)
    return {
      tabs: [...tabs.slice(0, at), { id: last.id, pinned: false }, ...tabs.slice(at)],
      active: last.id, closed: closed.slice(0, -1), note: '已恢复' + last.id,
    }
  }
  const { id } = action
  const index = tabs.findIndex(tab => tab.id === id)
  if (index < 0) return state
  if (action.type === 'select') return { ...state, active: id, note: '' }
  const tab = tabs[index]
  const rest = tabs.filter(other => other !== tab)
  if (action.type === 'pin') {
    // 新固定的排在固定区末尾，取消固定的排在普通区开头。
    const at = tab.pinned ? pinned - 1 : pinned
    return {
      ...state, tabs: [...rest.slice(0, at), { id, pinned: !tab.pinned }, ...rest.slice(at)],
      note: (tab.pinned ? '已取消固定' : '已固定') + id,
    }
  }
  if (tab.pinned) return { ...state, note: id + '已固定，取消固定后才能关闭' }
  return {
    tabs: rest, active: active === id ? (rest[index] ?? rest[index - 1])?.id ?? '' : active,
    closed: [...closed, { id, index }], note: '已关闭' + id,
  }
}

export function PinTabsBar() {
  const [{ tabs, active, closed, note }, dispatch] = useReducer(reduceTabs, initialTabs)
  const bar = useRef<HTMLDivElement>(null)
  const restore = useRef<HTMLButtonElement>(null)
  const moveFocus = useRef(false)
  const panel = useId()
  const index = tabs.findIndex(tab => tab.id === active)
  const current = tabs[index]

  useLayoutEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    const tab = bar.current?.querySelector<HTMLElement>('[aria-selected="true"]')
    ;(tab ?? restore.current)?.focus()
  })

  function act(action: Action) {
    moveFocus.current = true
    dispatch(action)
  }

  return <div className="w6c">
    <div className="w6c-tablist" role="tablist" aria-label="打开的页面" ref={bar} onKeyDown={e => {
      const last = tabs.length - 1
      const next = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index ? index - 1 : last, Home: 0, End: last }[e.key]
      if (next === undefined && e.key !== 'Delete') return
      e.preventDefault()
      act(next === undefined ? { type: 'close', id: active } : { type: 'select', id: tabs[next].id })
    }}>
      {tabs.map(({ id, pinned }) => <div role="presentation" key={id} data-active={id === active}>
        <button type="button" role="tab" id={panel + id} aria-selected={id === active}
          aria-controls={id === active ? panel : undefined} tabIndex={id === active ? 0 : -1}
          onClick={() => dispatch({ type: 'select', id })}>
          {pinned && <Pin aria-label="已固定" />}{id}
        </button>
        {/* 鼠标快捷入口。键盘用 Delete，读屏用面板中的关闭按钮。 */}
        {!pinned && <button type="button" className="w6c-close" tabIndex={-1} aria-hidden="true" title={'关闭' + id}
          onMouseDown={e => e.preventDefault()} onClick={() => act({ type: 'close', id })}>
          <X aria-hidden="true" />
        </button>}
      </div>)}
    </div>
    {current ? <div role="tabpanel" id={panel} aria-labelledby={panel + active} className="w6c-panel">
      <p>{pages[active]}</p>
      <div className="w6c-row">
        <button type="button" onClick={() => dispatch({ type: 'pin', id: active })}>
          {current.pinned ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}
          {current.pinned ? '取消固定' : '固定页签'}
        </button>
        <button type="button" disabled={current.pinned} onClick={() => act({ type: 'close', id: active })}>关闭页签</button>
      </div>
    </div> : <p className="w6c-panel">页签已全部关闭，可逐个恢复。</p>}
    <div className="w6c-row">
      <span role="status" className="w6c-note">{note}</span>
      <button type="button" className="w6c-end" ref={restore} disabled={!closed.length} onClick={() => act({ type: 'restore' })}>
        <RotateCcw aria-hidden="true" />恢复页签
      </button>
    </div>
  </div>
}
