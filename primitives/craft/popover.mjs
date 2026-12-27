const HIDDEN = '[hidden], [inert], [aria-hidden="true"]'
const LAYOUT = { visibilityProperty: true, checkVisibilityCSS: true }
const TRIGGER_ATTRS = ['aria-expanded', 'aria-controls', 'aria-haspopup', 'data-craft-popover']
const CONTENT_ATTRS = ['id', 'role', 'hidden', 'aria-hidden', 'data-popover-state', 'data-popover-placement']
const PLACEMENTS = new Set(['top', 'bottom', 'left', 'right'])
// aria-haspopup 的合法取值，须与内容的 role 一致。
const POPUP_ROLES = new Set(['dialog', 'menu', 'listbox', 'tree', 'grid'])

// 同一文档内已打开的浮层始终构成一条父子链，最内层在末尾。
const layers = []
// 触发器或内容 → 当前实例的 destroy，重复挂载时由后者接管。
const owners = new WeakMap()
let uid = 0

const isElement = value => value?.nodeType === 1
const shown = el => !el.closest(HIDDEN) && el.checkVisibility?.(LAYOUT) !== false
const disabled = el => Boolean(el.disabled) || el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true'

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

function ensureId(content) {
  const current = content.getAttribute('id')
  if (current && !/\s/.test(current)) return current
  let id
  do id = 'craft-popover-' + ++uid
  while (content.ownerDocument.getElementById(id))
  content.setAttribute('id', id)
  return id
}

function descends(layer, ancestor) {
  for (let node = layer.parent; node; node = node.parent) if (node === ancestor) return true
  return false
}

// 子浮层的内容可能被传送到 body，按父子链而非 DOM 包含关系判断内外。
function hit(layer, path) {
  return path.includes(layer.trigger) || path.includes(layer.content)
    || layers.some(child => child.parent === layer && hit(child, path))
}

/**
 * 点击或 Enter / Space 切换的非模态浮层。配套 CSS 以包裹触发器的定位容器为基准，不做碰撞翻转。
 * placement 为 top / bottom / left / right，默认 bottom。
 * defaultOpen 缺省时沿用触发器已有的 aria-expanded。挂载不触发自身回调，不移动焦点。
 * onToggle(open) 在状态真正改变后触发，用户操作、互斥收起与 API 调用一致。
 * 同一文档内互斥，触发器位于另一浮层内容中的视为嵌套，父层收起时一并收起。
 * Escape 每次只关最内层并还焦触发器，其他方式收起仅在焦点位于内容内时还焦。
 * 内容缺少弹出类 role 时设为 dialog，可访问名称（aria-label / aria-labelledby）由宿主提供。
 * 对同一触发器或内容重复挂载时，旧实例先行销毁。destroy() 还原宿主属性，不触发回调。
 */
export function attachPopover(trigger, content, options = {}) {
  if (!isElement(trigger) || !isElement(content) || trigger.contains(content) || content.contains(trigger)) {
    return { open() {}, close() {}, toggle() {}, isOpen: () => false, destroy() {} }
  }
  for (const el of [trigger, content]) owners.get(el)?.()

  const {
    placement, defaultOpen = trigger.getAttribute('aria-expanded') === 'true', onToggle,
  } = options ?? {}
  const doc = trigger.ownerDocument
  const restoreTrigger = snapshot(trigger, TRIGGER_ATTRS)
  const restoreContent = snapshot(content, CONTENT_ATTRS)
  const layer = { trigger, content, parent: null, close: refocus => set(false, refocus) }
  let expanded = false
  let destroyed = false

  function render(next) {
    expanded = next
    trigger.setAttribute('aria-expanded', String(next))
    content.setAttribute('data-popover-state', next ? 'open' : 'closed')
    if (next) content.removeAttribute('hidden')
    else content.setAttribute('hidden', '')
  }

  function enter() {
    const peers = layers.filter(other => other.trigger.ownerDocument === doc)
    layer.parent = peers.findLast(other => other.content.contains(trigger)) ?? null
    const rest = peers.filter(other => other !== layer.parent && !descends(layer, other))
    // 内层可能先于外层打开（框架先挂载子组件），此时收编而不是收起。
    for (const other of rest) if (content.contains(other.trigger)) other.parent = layer
    const child = layers.findIndex(other => descends(other, layer))
    layers.splice(child < 0 ? layers.length : child, 0, layer)
    render(true)
    for (const other of rest.toReversed()) if (!descends(other, layer)) other.close()
  }

  function leave() {
    const index = layers.indexOf(layer)
    if (index >= 0) layers.splice(index, 1)
    for (const other of layers) if (other.parent === layer) other.parent = layer.parent
  }

  function set(next, refocus = false) {
    if (destroyed || next === expanded || (next && disabled(trigger))) return
    if (next) enter()
    else {
      for (const other of layers.filter(item => item.parent === layer)) other.close()
      // 先移焦再隐藏，避免焦点掉到 body。
      const focused = content.contains(content.getRootNode().activeElement)
      if (expanded && (refocus || focused)) trigger.focus({ preventScroll: !refocus })
      // 上面的回调与移焦会执行宿主代码，其中可能已经收起或销毁。
      if (destroyed || !expanded) return
      leave()
      render(false)
    }
    // 互斥收起其他浮层时，宿主回调可能已再次改变本层，过期状态不通知。
    if (!destroyed && expanded === next) onToggle?.(next)
  }

  function click() {
    if (!disabled(trigger)) set(!expanded)
  }

  // 原生按钮由浏览器把按键转成 click，这里只补齐非原生触发器。
  function activate(event) {
    if (event.target !== trigger || event.defaultPrevented || event.isComposing
      || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const native = event.key === 'Enter' ? 'button, input, summary, a[href]'
      : event.key === ' ' ? 'button, input, summary' : null
    if (!native || trigger.matches(native)) return
    event.preventDefault()
    if (!event.repeat) trigger.click()
  }

  // 触发器与内容先于外层容器（如焦点陷阱）处理，document 兜底焦点在别处的情况。
  function escape(event) {
    if (!expanded || event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
    const top = layers.findLast(other => other.trigger.ownerDocument === doc
      && other.content.isConnected && shown(other.content))
    if (!top) return
    event.preventDefault()
    top.close(true)
  }

  // 用 pointerdown 而非 click，从内容内拖选文字到外部松开时不会误关。
  function outside(event) {
    if (expanded && !hit(layer, event.composedPath())) set(false)
  }

  const listeners = [
    [trigger, 'click', click], [trigger, 'keydown', activate],
    ...[trigger, content, doc].map(el => [el, 'keydown', escape]),
    [doc, 'pointerdown', outside, true],
  ]

  function destroy() {
    if (destroyed) return
    destroyed = true
    expanded = false
    leave()
    for (const [el, ...args] of listeners) el.removeEventListener(...args)
    for (const el of [trigger, content]) owners.delete(el)
    restoreTrigger()
    restoreContent()
  }

  const role = content.getAttribute('role')
  const popup = POPUP_ROLES.has(role) ? role : 'dialog'
  content.setAttribute('role', popup)
  content.removeAttribute('aria-hidden')
  content.setAttribute('data-popover-placement', PLACEMENTS.has(placement) ? placement : 'bottom')
  trigger.setAttribute('aria-haspopup', popup)
  trigger.setAttribute('aria-controls', ensureId(content))
  trigger.setAttribute('data-craft-popover', '')
  for (const el of [trigger, content]) owners.set(el, destroy)
  for (const [el, ...args] of listeners) el.addEventListener(...args)
  if (defaultOpen) enter()
  else render(false)

  return {
    open() { set(true) },
    close() { set(false) },
    toggle() { set(!expanded) },
    isOpen: () => expanded,
    destroy,
  }
}
