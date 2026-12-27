const ITEMS = '[data-sortable-item]'
const HIDDEN = '[hidden], [inert], [aria-hidden="true"]'
const LAYOUT = { visibilityProperty: true, checkVisibilityCSS: true }
// 从这些子控件上按下时不拖拽，点击、输入与选字照常。
const CONTROLS = 'button, a[href], input, select, textarea, label, summary, [contenteditable]:not([contenteditable="false"]), [role="button"], [role="link"], [role="checkbox"], [role="switch"], [role="textbox"], [role="slider"]'
const CONTAINER_ATTRS = ['data-craft-sortable']
const ITEM_ATTRS = ['tabindex', 'aria-roledescription', 'data-sortable-grabbed']
// 指针移动超过该距离（CSS 像素）才算拖拽，否则仍是普通点击。
const THRESHOLD = 4

// 容器 → 当前实例的 destroy，重复挂载时由后者接管。
const owners = new WeakMap()

const isElement = value => value?.nodeType === 1
const disabled = el => Boolean(el.disabled) || el.getAttribute('disabled') !== null
  || el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true'
// Safari 确认候选词的 keydown 在 compositionend 之后派发，isComposing 已为 false，只能靠 229 识别。
const composing = event => event.isComposing || event.keyCode === 229
const labelOf = item => (item.getAttribute('aria-label') || item.textContent).replace(/\s+/g, ' ').trim() || '该项'

/** 记录宿主属性，返回还原函数。 */
function snapshot(el, names) {
  const values = names.map(name => [name, el.getAttribute(name)])
  return () => {
    for (const [name, value] of values) {
      if (value === null) el.removeAttribute(name)
      else el.setAttribute(name, value)
    }
  }
}

// sync() 在每次操作前执行，值未变时不写入，避免无谓的样式失效与 MutationObserver 通知。
function write(el, name, value) {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value)
}

function selectable(container, selector) {
  try {
    container.querySelectorAll(selector)
    return true
  } catch {
    return false
  }
}

/**
 * 键盘与指针均可操作的单轴排序列表，直接调整 DOM 顺序。不支持网格与跨列表拖拽。
 * 未抓起时方向键与 Home / End 移动焦点，到首尾即止。Space / Enter 抓起后，同样的按键改为移动该项，
 * 再按 Space / Enter 落位，Escape 或焦点离开则还原。方向键跟随实际排布方向，RTL 与反向布局同样适用。
 * 禁用与隐藏项不可抓起，也不会被挤动：始终固定在原索引，其余项在剩余位置间重排。
 * 索引均从零开始，按全部项（含禁用与隐藏项）的 DOM 顺序计。order 与 getOrder() 为元素数组。
 * onReorder({ from, to, item, order }) 仅在顺序真正改变后触发，用户操作与 move() 一致，取消与原位放下不触发。
 * move(from, to) 返回是否移动。to 越界时取首尾，落在固定项上时退到靠近 from 的可用位置。抓起期间不执行。
 * liveRegion 须为宿主自备的 aria-live 节点，只改写其文本。缺省时在容器之后自建。
 * 播报名称取 aria-label 或文本。项的 role 与操作提示由宿主提供。
 * 增删项或改变禁用状态后调用 sync()，抓起项因此不可用时自动取消。
 * 对同一容器重复挂载时，旧实例先行销毁。destroy() 取消进行中的抓起并还原宿主属性，不触发回调。
 */
export function attachSortableList(container, options = {}) {
  const { itemSelector = ITEMS, orientation, onReorder, liveRegion } = options ?? {}
  if (!isElement(container) || !selectable(container, itemSelector)) {
    return { move: () => false, getOrder: () => [], sync() {}, destroy() {} }
  }
  owners.get(container)?.()

  const doc = container.ownerDocument
  const horizontal = orientation === 'horizontal'
  const [previousKey, nextKey] = horizontal ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']
  const region = isElement(liveRegion) ? liveRegion : doc.createElement('div')
  const restoreContainer = snapshot(container, CONTAINER_ATTRS)
  // 项 → 还原函数，仅含当前已绑定的项。
  const bound = new Map()
  let items = []
  let current = null
  // 抓起状态：{ item, origin, pointer }，origin 为抓起前的顺序。
  let grab = null
  // 指针按下状态：{ item, id, x, y }，移动超过阈值后才抓起。
  let press = null
  let dragged = false
  let arranging = false
  let message = ''
  let destroyed = false

  // 容器自身可能尚在收起的面板内，只看容器内部的隐藏标记；CSS 隐藏仅在容器可见时才能判断。
  function visible(item) {
    const hidden = item.closest(HIDDEN)
    if (hidden && hidden !== container && container.contains(hidden)) return false
    return item.checkVisibility?.(LAYOUT) !== false || container.checkVisibility(LAYOUT) === false
  }

  const enabled = item => !disabled(item) && visible(item)
  const activeElement = () => container.getRootNode().activeElement

  function announce(text) {
    message = text
    region.textContent = text
  }

  function position(item) {
    const shown = items.filter(visible)
    return `第 ${shown.indexOf(item) + 1} 位，共 ${shown.length} 位`
  }

  function render(next) {
    current = next
    for (const item of items) write(item, 'tabindex', item === current ? '0' : '-1')
  }

  function sync() {
    if (destroyed) return
    // 嵌套列表的项归内层实例管理，只取最外层。
    items = [...container.querySelectorAll(itemSelector)].filter(item => {
      const outer = item.parentElement.closest(itemSelector)
      return !outer || outer === container || !container.contains(outer)
    })
    const present = new Set(items)
    for (const [item, restore] of bound) {
      if (present.has(item)) continue
      restore()
      bound.delete(item)
    }
    const usable = item => present.has(item) && enabled(item)
    const initial = items.find(item => item.getAttribute('tabindex') === '0' && enabled(item))
    for (const item of items) {
      if (!bound.has(item)) bound.set(item, snapshot(item, ITEM_ATTRS))
      write(item, 'aria-roledescription', 'sortable')
      write(item, 'data-sortable-grabbed', String(item === grab?.item))
    }
    render([activeElement(), current].find(usable) ?? initial ?? items.find(enabled) ?? null)
    if (grab && !usable(grab.item)) finish(false)
  }

  // 以 pivot 为不动点调整其余节点：移动节点会使其失焦并中断触摸，被操作的项须留在原地。
  // 项之间的分隔元素与文本节点保持各自位置。
  function arrange(next, pivot) {
    const place = new Map(items.map((item, i) => [item, next[i]]))
    const layouts = [...new Set(items.map(item => item.parentNode))]
      .map(parent => [parent, [...parent.childNodes].map(node => place.get(node) ?? node)])
    const focused = activeElement()
    items = next
    arranging = true
    for (const [parent, nodes] of layouts) {
      const at = pivot.parentNode === parent ? nodes.indexOf(pivot) : -1
      let ref = at < 0 ? null : pivot
      for (const node of nodes.slice(0, at < 0 ? nodes.length : at).reverse()) {
        if (node.parentNode !== parent || node.nextSibling !== ref) parent.insertBefore(node, ref)
        ref = node
      }
      if (at < 0) continue
      ref = pivot
      for (const node of nodes.slice(at + 1)) {
        if (ref.nextSibling !== node) parent.insertBefore(node, ref.nextSibling)
        ref = node
      }
    }
    // 各项分属不同父节点时 pivot 也得移动，焦点需要补回。
    if (container.contains(focused) && activeElement() !== focused) focused.focus({ preventScroll: true })
    arranging = false
  }

  // target 为目标位置上的可用项。固定项留在原索引，其余依次填入剩余位置。
  function relocate(item, target, pivot = item) {
    const movable = items.filter(enabled)
    const queue = movable.filter(other => other !== item)
    queue.splice(movable.indexOf(target), 0, item)
    const slots = new Set(movable)
    arrange(items.map(other => slots.has(other) ? queue.shift() : other), pivot)
    item.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    announce(`“${labelOf(item)}”已移至${position(item)}。`)
  }

  function begin(item, pointer) {
    if (grab) finish(false)
    if (!bound.has(item) || !enabled(item)) return false
    grab = { item, origin: [...items], pointer }
    render(item)
    write(item, 'data-sortable-grabbed', 'true')
    const hint = pointer ? '' : `按${horizontal ? '左右' : '上下'}方向键移动，空格或回车放下，Esc 取消。`
    announce(`已抓起“${labelOf(item)}”，当前${position(item)}。${hint}`)
    return true
  }

  // 调用前须先 sync()。先复位状态再通知，宿主可在回调内销毁或再次操作。
  function finish(dropped, pivot = grab.item) {
    const { item, origin, pointer } = grab
    if (pointer) untrack()
    // 抓起期间增删过项时，仍在的项恢复原有次序，新增项保持当前索引。
    const queue = origin.filter(other => bound.has(other))
    const known = new Set(queue)
    const before = items.map(other => known.has(other) ? queue.shift() : other)
    grab = null
    if (!dropped) arrange(before, bound.has(pivot) ? pivot : before[0] ?? pivot)
    if (!bound.has(item)) return announce(`已取消移动“${labelOf(item)}”。`)
    write(item, 'data-sortable-grabbed', 'false')
    if (!dropped) return announce(`已取消移动，“${labelOf(item)}”回到${position(item)}。`)
    announce(`已放下“${labelOf(item)}”，最终${position(item)}。`)
    notify(item, before.indexOf(item))
  }

  function notify(item, from) {
    const to = items.indexOf(item)
    if (from !== to) onReorder?.({ from, to, item, order: [...items] })
  }

  const rect = item => item.getBoundingClientRect()
  const center = item => horizontal ? rect(item).left + rect(item).width / 2 : rect(item).top + rect(item).height / 2
  // DOM 顺序与屏幕方向相反（RTL、row-reverse 等）时为 -1。
  const flow = movable => center(movable.at(-1)) < center(movable[0]) ? -1 : 1

  function keydown(event) {
    const { key, target: item } = event
    if (event.defaultPrevented || composing(event) || event.altKey || event.ctrlKey || event.metaKey
      || event.shiftKey || grab?.pointer || !bound.has(item)) return
    const toggle = key === ' ' || key === 'Enter'
    if (!toggle && ![previousKey, nextKey, 'Home', 'End', 'Escape'].includes(key)) return
    const held = grab?.item === item
    sync()
    // 同步时发现抓起项已不可用，取消即为本次按键的结果。
    if (held && !grab) return event.preventDefault()
    if (key === 'Escape') {
      if (!held) return
      event.preventDefault()
      return finish(false)
    }
    const movable = items.filter(enabled)
    const at = movable.indexOf(item)
    if (at < 0) return
    event.preventDefault()
    if (toggle) {
      // 长按产生的重复按键不反复抓放。
      if (event.repeat) return
      if (held) finish(true)
      else begin(item, false)
      return
    }
    let to
    if (key === 'Home') to = 0
    else if (key === 'End') to = movable.length - 1
    else to = at + (key === nextKey ? 1 : -1) * flow(movable)
    const target = movable[Math.min(Math.max(to, 0), movable.length - 1)]
    if (!held) target.focus()
    else if (target !== item) relocate(item, target)
    else announce(`“${labelOf(item)}”无法继续移动，仍在${position(item)}。`)
  }

  function focusin(event) {
    const item = event.target
    if (!arranging && item !== current && bound.has(item) && enabled(item)) render(item)
  }

  function focusout(event) {
    if (arranging || !grab || grab.pointer || event.target !== grab.item) return
    // 切换窗口时 activeElement 不变，返回后可继续操作。
    if (activeElement() === grab.item) return
    sync()
    // 即将获得焦点的项不能移动，否则浏览器会丢弃这次移焦。
    if (grab) finish(false, items.find(item => item.contains(event.relatedTarget)))
  }

  function pointerdown(event) {
    if (event.isPrimary === false) return
    dragged = false
    if (press) cancelPointer()
    // macOS 上 Ctrl+点按打开右键菜单，之后可能收不到 pointerup。
    if (event.button || event.ctrlKey) return
    const path = event.composedPath()
    if (path.find(node => owners.has(node)) !== container) return
    sync()
    const depth = path.findIndex(node => bound.has(node))
    const item = path[depth]
    if (!item || !enabled(item) || path.slice(0, depth).some(node => node.matches?.(CONTROLS))) return
    press = { item, id: event.pointerId, x: event.clientX, y: event.clientY }
    for (const args of tracking) doc.addEventListener(...args)
  }

  function untrack() {
    press = null
    for (const args of tracking) doc.removeEventListener(...args)
  }

  function cancelPointer() {
    if (!grab?.pointer) return untrack()
    sync()
    if (grab) finish(false)
  }

  function pointermove(event) {
    if (event.pointerId !== press.id) return
    const { item } = press
    if (!grab?.pointer && Math.hypot(event.clientX - press.x, event.clientY - press.y) < THRESHOLD) return
    sync()
    if (!press) return
    if (!grab?.pointer) {
      if (!begin(item, true)) return untrack()
      dragged = true
    }
    const movable = items.filter(enabled)
    const sign = flow(movable)
    const point = (horizontal ? event.clientX : event.clientY) * sign
    const at = movable.indexOf(item)
    let to = at
    // 越过相邻项中线才换位，高度不一时也不会来回跳动。
    while (to < movable.length - 1 && point > center(movable[to + 1]) * sign) to++
    if (to === at) while (to > 0 && point < center(movable[to - 1]) * sign) to--
    if (to !== at) relocate(item, movable[to])
  }

  function pointerup(event) {
    if (event.pointerId !== press.id) return
    if (!grab?.pointer) return untrack()
    sync()
    if (grab) finish(true)
  }

  function pointercancel(event) {
    if (event.pointerId === press.id) cancelPointer()
  }

  function escape(event) {
    if (event.key !== 'Escape' || !grab?.pointer || composing(event)) return
    event.preventDefault()
    cancelPointer()
  }

  // 拖拽结束后浏览器仍会派发 click，不应触发项自身的点击行为。辅助技术与键盘的 click 不受影响。
  function click(event) {
    if (!dragged || !event.detail) return
    dragged = false
    event.preventDefault()
    event.stopPropagation()
  }

  // 按住期间不启动原生拖放与文本选择。
  function hold(event) {
    if (press) event.preventDefault()
  }

  const listeners = [
    ['keydown', keydown], ['focusin', focusin], ['focusout', focusout], ['pointerdown', pointerdown],
    ['click', click, true], ['dragstart', hold], ['selectstart', hold],
  ]
  // 仅在指针按下期间监听文档，指针移出列表仍能跟踪。
  const tracking = [
    ['pointermove', pointermove, true], ['pointerup', pointerup, true],
    ['pointercancel', pointercancel, true], ['keydown', escape, true],
  ]

  function move(from, to) {
    if (destroyed || !Number.isInteger(from) || !Number.isInteger(to)) return false
    sync()
    const item = items[from]
    if (grab || !item || !enabled(item)) return false
    let at = Math.min(Math.max(to, 0), items.length - 1)
    while (!enabled(items[at])) at += at < from ? 1 : -1
    if (at === from) return false
    const focused = activeElement()
    relocate(item, items[at], items.find(other => other.contains(focused)))
    notify(item, from)
    return true
  }

  function getOrder() {
    sync()
    return [...items]
  }

  function destroy() {
    if (destroyed) return
    sync()
    if (grab) finish(false)
    untrack()
    destroyed = true
    for (const args of listeners) container.removeEventListener(...args)
    owners.delete(container)
    for (const restore of bound.values()) restore()
    bound.clear()
    items = []
    current = null
    restoreContainer()
    if (region !== liveRegion) region.remove()
    else if (region.textContent === message) region.textContent = ''
  }

  container.setAttribute('data-craft-sortable', horizontal ? 'horizontal' : 'vertical')
  if (region !== liveRegion) {
    region.setAttribute('aria-live', 'assertive')
    region.setAttribute('aria-atomic', 'true')
    region.setAttribute('data-sortable-live', '')
    // 紧邻容器而非放在 body 末尾：容器位于模态弹窗内时，弹窗外的播报会被忽略。
    if (container.parentNode) container.after(region)
    else doc.body.append(region)
  }
  sync()
  owners.set(container, destroy)
  for (const args of listeners) container.addEventListener(...args)

  return { move, getOrder, sync, destroy }
}
