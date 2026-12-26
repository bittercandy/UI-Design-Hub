const ITEMS = 'button, a[href], [tabindex], [data-roving-item], [role="button"], [role="tab"], [role="option"], [role="radio"], [role="menuitem"], [role="gridcell"]'
const HIDDEN = '[hidden], [inert], [aria-hidden="true"]'
const LAYOUT = { visibilityProperty: true, checkVisibilityCSS: true }
const ACTIVE = 'data-roving-active'

function enabled(item) {
  return !item.disabled && item.getAttribute('disabled') === null && !item.matches?.(':disabled')
    && item.getAttribute('aria-disabled') !== 'true' && item.type !== 'hidden'
    && !item.hidden && item.getAttribute('hidden') === null && !item.closest?.(HIDDEN)
    && item.checkVisibility?.(LAYOUT) !== false
}

/**
 * 默认水平导航，挂载与 sync() 只整理 Tab 顺序，不主动移焦或改变选中状态。
 * focusIndex(i) 使用从零开始的 DOM 索引，越界或不可用时忽略。增删、重排后调用 sync()。
 * 网格左右按 DOM 顺序，上下沿同一列，禁用或隐藏项保留索引。Home / End 定位全组首尾。
 */
export function attachRovingTabindex(container, {
  selector = ITEMS, orientation = 'horizontal', columns = 1, loop = true,
} = {}) {
  if (!container?.querySelectorAll) return { focusIndex() {}, sync() {}, destroy() {} }

  const stride = orientation === 'grid' && Number.isInteger(columns) && columns > 0 ? columns : 1
  const original = new Map()
  let items = []
  let current
  let destroyed = false

  function render(next) {
    current = next
    for (const item of items) {
      const active = item === current
      item.setAttribute('tabindex', active ? '0' : '-1')
      if (active) item.setAttribute(ACTIVE, 'true')
      else item.removeAttribute(ACTIVE)
    }
  }

  function focusIndex(i) {
    if (destroyed || !Number.isInteger(i) || !items[i] || !enabled(items[i])) return
    render(items[i])
    current.focus()
  }

  function focus(event) {
    const item = event.currentTarget
    if (item !== current && enabled(item)) render(item)
  }

  // 先确定本列的实际首尾，避免末行不满时取模跳到相邻列。最多查找一圈。
  function neighbor(from, step) {
    const width = Math.abs(step)
    const first = from % width
    const last = first + Math.floor((items.length - 1 - first) / width) * width
    let i = from
    while (true) {
      i += step
      if (i < first || i > last) {
        if (!loop) return -1
        i = step > 0 ? first : last
      }
      if (i === from) return -1
      if (enabled(items[i])) return i
    }
  }

  function keydown(event) {
    if (event.defaultPrevented || event.isComposing || event.shiftKey || event.altKey
      || event.ctrlKey || event.metaKey || !enabled(event.currentTarget)) return
    const { key } = event
    const from = items.indexOf(event.currentTarget)
    let next
    if (key === 'Home') next = items.findIndex(enabled)
    else if (key === 'End') next = items.findLastIndex(enabled)
    else if (orientation !== 'vertical' && (key === 'ArrowLeft' || key === 'ArrowRight')) {
      next = neighbor(from, key === 'ArrowLeft' ? -1 : 1)
    } else if (orientation !== 'horizontal' && (key === 'ArrowUp' || key === 'ArrowDown')) {
      next = neighbor(from, key === 'ArrowUp' ? -stride : stride)
    } else return
    event.preventDefault()
    if (next !== from) focusIndex(next)
  }

  function release(item) {
    item.removeEventListener('focus', focus)
    item.removeEventListener('keydown', keydown)
    for (const [name, value] of original.get(item)) {
      if (value === null) item.removeAttribute(name)
      else item.setAttribute(name, value)
    }
    original.delete(item)
  }

  function sync() {
    if (destroyed) return
    items = [...container.querySelectorAll(selector)]
    const present = new Set(items)
    for (const item of original.keys()) {
      if (!present.has(item)) release(item)
    }
    for (const item of items) {
      if (original.has(item)) continue
      original.set(item, ['tabindex', ACTIVE].map(name => [name, item.getAttribute(name)]))
      item.addEventListener('focus', focus)
      item.addEventListener('keydown', keydown)
    }
    const initial = item => item.getAttribute('tabindex') === '0' || item.getAttribute(ACTIVE) === 'true'
    const focused = container.getRootNode?.().activeElement
    if (present.has(focused) && enabled(focused)) render(focused)
    else if (present.has(current) && enabled(current)) render(current)
    else render(items.find(item => initial(item) && enabled(item)) ?? items.find(enabled))
  }

  function destroy() {
    if (destroyed) return
    destroyed = true
    for (const item of items) release(item)
    items = []
    current = undefined
  }

  sync()
  return { focusIndex, sync, destroy }
}
