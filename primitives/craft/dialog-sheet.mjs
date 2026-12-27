import { attachFocusTrap } from './focus-trap.mjs'

const HIDDEN = '[hidden], [inert], [aria-hidden="true"]'
const LAYOUT = { visibilityProperty: true, checkVisibilityCSS: true }
const TRIGGER_ATTRS = ['aria-expanded', 'aria-controls', 'aria-haspopup', 'data-craft-dialog-trigger']
const PANEL_ATTRS = [
  'id', 'role', 'aria-modal', 'aria-hidden', 'hidden', 'tabindex',
  'data-state', 'data-placement', 'data-craft-dialog-sheet',
]
const BACKDROP_ATTRS = ['hidden', 'data-state', 'data-craft-dialog-backdrop']
const PLACEMENTS = new Set(['center', 'right', 'left', 'bottom'])

// 已打开的面板，后打开的在末尾。Escape 与焦点归还只由最上层处理。
const layers = []
// 面板 → 当前实例的 destroy，重复挂载时由后者接管。
const owners = new WeakMap()
// 文档 → { count, restore }，多层弹窗共用一次滚动锁，全部关闭后才恢复。
const locks = new WeakMap()
let uid = 0

const isElement = value => value?.nodeType === 1
const shown = el => !el.closest(HIDDEN) && el.checkVisibility?.(LAYOUT) !== false
const disabled = el => Boolean(el.disabled) || el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true'
// Safari 确认候选词的 keydown 在 compositionend 之后派发，isComposing 已为 false，只能靠 229 识别。
const composing = event => event.isComposing || event.keyCode === 229

/** 记录宿主属性，返回还原函数。 */
function snapshot(el, names) {
  const values = names.map(name => [name, el.getAttribute(name)])
  return () => {
    for (const [name, value] of values) write(el, name, value)
  }
}

// value 为 null 时移除属性。值未变时不写入，避免无谓的样式失效与 MutationObserver 通知。
function write(el, name, value) {
  if (el.getAttribute(name) === value) return
  if (value === null) el.removeAttribute(name)
  else el.setAttribute(name, value)
}

function ensureId(panel) {
  const current = panel.getAttribute('id')
  if (current && !/\s/.test(current)) return current
  let id
  do id = 'craft-dialog-' + ++uid
  while (panel.ownerDocument.getElementById(id))
  panel.setAttribute('id', id)
  return id
}

function queryAll(doc, selector) {
  try {
    return [...doc.querySelectorAll(selector)]
  } catch {
    return []
  }
}

/** 覆盖一条内联样式，返回还原函数。期间宿主改写过的值不再还原。 */
function pin(el, name, value) {
  const previous = el.style.getPropertyValue(name)
  const priority = el.style.getPropertyPriority(name)
  el.style.setProperty(name, value, 'important')
  return () => {
    if (el.style.getPropertyValue(name) !== value) return
    if (previous) el.style.setProperty(name, previous, priority)
    else el.style.removeProperty(name)
  }
}

// html 的 overflow 为 visible 时，视口滚动由 body 的取值决定，此时只锁 body。
// 若连 html 一并锁定，body 会变成独立的滚动容器，页面内的 sticky 元素随之跳位。
function freeze(doc) {
  const { documentElement: root, body, defaultView: view } = doc
  const overflow = el => view.getComputedStyle(el).overflowY
  const targets = overflow(root) === 'visible' ? [body]
    : /auto|scroll/.test(overflow(body)) ? [root, body] : [root]
  // 经典滚动条消失会让页面横移，保留其占位。
  const gutter = view.innerWidth > root.clientWidth && view.getComputedStyle(root).scrollbarGutter === 'auto'
  return [
    ...targets.flatMap(el => ['overflow-x', 'overflow-y'].map(name => pin(el, name, 'hidden'))),
    ...(gutter ? [pin(root, 'scrollbar-gutter', 'stable')] : []),
  ]
}

function lockScroll(doc) {
  const lock = locks.get(doc) ?? { count: 0, restore: [] }
  locks.set(doc, lock)
  if (!lock.count++) lock.restore = freeze(doc)
  return () => {
    if (!--lock.count) for (const restore of lock.restore) restore()
  }
}

/**
 * 模态对话框与侧 / 底抽屉。placement 为 center / right / left / bottom，默认 center。
 * modal 默认 true：显示遮罩、锁定页面滚动、Tab 在面板内循环。传 false 时三者均不启用，页面仍可操作。
 * trigger 为元素、选择器或元素集合，点击切换开合。也可不传，只用句柄控制。
 * 打开时依次尝试聚焦 [data-autofocus]、首个可聚焦项、面板自身，关闭时还焦触发器或打开前的焦点元素。
 * 非模态面板仅在焦点位于面板内或按 Escape 关闭时还焦。
 * closeOnEscape 与 closeOnBackdrop 默认 true。Escape 每次只关最上层，该层禁用时也不会改关下层。
 * backdrop 可传宿主自备的遮罩，允许包裹面板。缺省时在面板之前自建，销毁时移除。
 * 触发器或面板位于另一面板内的视为嵌套，外层关闭时一并关闭。层叠跟随 DOM 顺序，后打开的面板应排在后面。
 * onOpenChange(open) 在状态真正改变后触发，用户操作与 API 调用一致。defaultOpen 不触发。
 * 面板须为普通元素而非原生 <dialog>，未接入文档时不能打开。可访问名称（aria-label / aria-labelledby）由宿主提供。
 * 增删触发器、重写面板属性或移除了焦点所在内容后调用 sync()。
 * 对同一面板重复挂载时，旧实例先行销毁。destroy() 解除滚动锁、归还焦点并还原宿主属性，不触发回调。
 */
export function attachDialogSheet(panelEl, options = {}) {
  if (!isElement(panelEl)) {
    return { open() {}, close() {}, toggle() {}, isOpen: () => false, sync() {}, destroy() {} }
  }
  owners.get(panelEl)?.()

  const {
    placement, modal = true, trigger, backdrop: hostBackdrop, defaultOpen = false,
    closeOnEscape = true, closeOnBackdrop = true, onOpenChange,
  } = options ?? {}
  const panel = panelEl
  const doc = panel.ownerDocument
  const ownBackdrop = !isElement(hostBackdrop) || panel.contains(hostBackdrop)
  const backdrop = !modal ? null : ownBackdrop ? doc.createElement('div') : hostBackdrop
  const restorePanel = snapshot(panel, PANEL_ATTRS)
  const restoreBackdrop = backdrop && snapshot(backdrop, BACKDROP_ATTRS)
  const role = panel.getAttribute('role') === 'alertdialog' ? 'alertdialog' : 'dialog'
  // 触发器 → 解绑函数，仅含当前已绑定的触发器。
  const bound = new Map()
  // returns 为还焦候选，按优先级排列。
  const layer = { doc, panel, modal, bound, returns: [], close: () => set(false), recapture }
  let expanded = false
  let destroyed = false
  let trap = null
  let unlock = null
  let pressedInside = false
  // 每次状态改变递增。宿主代码可能在焦点或回调中再次操作，过期的流程据此中止。
  let revision = 0

  const inside = () => panel.contains(panel.getRootNode().activeElement)
  const above = () => layers.slice(layers.indexOf(layer) + 1)

  // 焦点可能位于宿主组件的 Shadow DOM 内。
  function active() {
    let el = doc.activeElement
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement
    return el
  }

  function resolveTriggers() {
    const found = typeof trigger === 'string' ? queryAll(doc, trigger)
      : isElement(trigger) ? [trigger]
        : typeof trigger?.[Symbol.iterator] === 'function' ? [...trigger] : []
    return new Set(found.filter(el => isElement(el) && !panel.contains(el) && !el.contains(panel)))
  }

  function bind(el) {
    const restore = snapshot(el, TRIGGER_ATTRS)
    const click = () => {
      if (!disabled(el)) set(!expanded, { opener: el })
    }
    // 原生按钮由浏览器把按键转成 click，这里只补齐非原生触发器。
    const activate = event => {
      if (event.target !== el || event.defaultPrevented || composing(event)
        || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      const native = event.key === 'Enter' ? 'button, input, summary, a[href]'
        : event.key === ' ' ? 'button, input, summary' : null
      if (!native || el.matches(native)) return
      event.preventDefault()
      if (!event.repeat) el.click()
    }
    el.addEventListener('click', click)
    el.addEventListener('keydown', activate)
    bound.set(el, () => {
      el.removeEventListener('click', click)
      el.removeEventListener('keydown', activate)
      restore()
      bound.delete(el)
    })
  }

  // 按当前状态重写全部属性，可重复执行。
  function render() {
    const state = expanded ? 'open' : 'closed'
    const triggers = resolveTriggers()
    for (const [el, unbind] of [...bound]) if (!triggers.has(el)) unbind()
    for (const el of triggers) if (!bound.has(el)) bind(el)
    const id = ensureId(panel)
    for (const el of triggers) {
      write(el, 'aria-haspopup', 'dialog')
      write(el, 'aria-controls', id)
      write(el, 'aria-expanded', String(expanded))
      write(el, 'data-craft-dialog-trigger', '')
    }
    // 紧邻面板之前：层级相同，靠 DOM 顺序保证面板在遮罩之上、嵌套面板的遮罩在外层面板之上。
    if (backdrop && ownBackdrop && panel.parentNode && panel.previousElementSibling !== backdrop) panel.before(backdrop)
    for (const el of backdrop ? [backdrop, panel] : [panel]) {
      write(el, 'data-state', state)
      write(el, 'hidden', expanded ? null : '')
    }
    if (backdrop) write(backdrop, 'data-craft-dialog-backdrop', '')
    write(panel, 'role', role)
    write(panel, 'aria-modal', String(Boolean(modal)))
    write(panel, 'aria-hidden', null)
    write(panel, 'data-placement', PLACEMENTS.has(placement) ? placement : 'center')
    write(panel, 'data-craft-dialog-sheet', '')
    // 点击面板空白处时焦点留在面板，不掉到 body。
    if (panel.getAttribute('tabindex') === null) write(panel, 'tabindex', '-1')
  }

  function capture() {
    trap?.detach()
    trap = null
    const initialFocus = [...panel.querySelectorAll('[data-autofocus]')].find(el => shown(el) && !disabled(el))
    const handle = attachFocusTrap(panel, { initialFocus, returnFocus: false })
    // 移入焦点会执行宿主代码，其中可能已关闭或重新打开。非模态只移入焦点，不限制 Tab。
    if (modal && expanded && !trap) trap = handle
    else handle.detach()
  }

  function remember(...candidates) {
    layer.returns = candidates.filter(el => isElement(el) && el !== doc.body && !panel.contains(el))
  }

  function recapture() {
    remember(...bound.keys(), active(), ...layer.returns)
    capture()
  }

  function enter(opener) {
    const from = active()
    expanded = true
    render()
    // Safari 点击按钮不会使其获得焦点，由触发器打开时以触发器为准。
    if (opener) remember(opener, from)
    else remember(from, ...bound.keys())
    // 内层可能先于外层打开（框架先挂载子组件），外层须插到其下方，并把焦点交还内层。
    const inner = layers.filter(other => panel.contains(other.panel))
    layers.splice(inner.length ? layers.indexOf(inner[0]) : layers.length, 0, layer)
    if (modal) unlock = lockScroll(doc)
    capture()
    for (const other of inner) if (expanded && layers.includes(other)) other.recapture()
  }

  function leave() {
    const upper = above()
    layers.splice(layers.indexOf(layer), 1)
    // 上层的还焦目标随本面板一起隐藏时，改为沿用本层的目标。
    for (const other of upper) {
      if (other.returns.some(el => panel.contains(el))) other.returns.push(...layer.returns)
    }
    trap?.detach()
    trap = null
    unlock?.()
    unlock = null
  }

  function giveBack(always = modal) {
    if (!always && !inside()) return
    if (above().some(other => other.modal && other.doc === doc)) return
    for (const el of layer.returns) {
      if (!el.isConnected || !shown(el)) continue
      el.focus({ preventScroll: true })
      if (active() === el) return
    }
  }

  function set(next, { opener, refocus } = {}) {
    if (destroyed || next === expanded || (next && !panel.isConnected)) return
    const turn = ++revision
    if (next) enter(opener)
    else {
      const nested = above().filter(other => [other.panel, ...other.bound.keys()].some(el => panel.contains(el)))
      for (const other of nested.reverse()) other.close()
      if (turn !== revision) return
      // 先移焦再隐藏，避免焦点掉到 body。
      giveBack(refocus)
      if (turn !== revision) return
      expanded = false
      leave()
      render()
    }
    if (turn === revision) onOpenChange?.(next)
  }

  // 面板先于外层容器（如焦点陷阱）处理，document 兜底焦点在别处的情况。长按不连续关闭多层。
  function escape(event) {
    if (!expanded || !closeOnEscape || event.key !== 'Escape' || event.repeat
      || event.defaultPrevented || composing(event)) return
    // 未销毁就被移除或隐藏的面板不参与，避免吞掉按键。
    if (layers.findLast(other => other.doc === doc && other.panel.isConnected && shown(other.panel)) !== layer) return
    event.preventDefault()
    set(false, { refocus: true })
  }

  // 遮罩包裹面板时，从面板内拖选文字到遮罩上松开，click 的目标也是遮罩。
  function backdropDown(event) {
    pressedInside = event.target !== backdrop
  }

  function backdropClick(event) {
    const dragged = pressedInside
    pressedInside = false
    if (closeOnBackdrop && !dragged && event.target === backdrop) set(false)
  }

  function sync() {
    if (destroyed) return
    render()
    if (!trap || layers.findLast(other => other.doc === doc && other.modal) !== layer) return
    const focused = active()
    if (!focused || focused === doc.body) capture()
  }

  const listeners = [
    [panel, 'keydown', escape], [doc, 'keydown', escape],
    ...(backdrop ? [[backdrop, 'pointerdown', backdropDown], [backdrop, 'click', backdropClick]] : []),
  ]

  function destroy() {
    if (destroyed) return
    destroyed = true
    revision++
    if (expanded) {
      giveBack()
      expanded = false
      leave()
    }
    for (const [el, ...args] of listeners) el.removeEventListener(...args)
    for (const unbind of [...bound.values()]) unbind()
    owners.delete(panel)
    if (backdrop && ownBackdrop) backdrop.remove()
    else restoreBackdrop?.()
    restorePanel()
  }

  owners.set(panel, destroy)
  for (const [el, ...args] of listeners) el.addEventListener(...args)
  if (defaultOpen && panel.isConnected) enter()
  else render()

  return {
    open() { set(true) },
    close() { set(false) },
    toggle() { set(!expanded) },
    isOpen: () => expanded,
    sync,
    destroy,
  }
}
