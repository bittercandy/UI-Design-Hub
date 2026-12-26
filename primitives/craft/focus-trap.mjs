const FOCUSABLE = 'a[href], area[href], button, input, select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable], [tabindex]'
const HIDDEN = '[hidden], [inert], [aria-hidden="true"]'
const LAYOUT = { visibilityProperty: true, checkVisibilityCSS: true }

// 已激活的容器，后激活的在末尾。焦点丢失到 body 时只由最上层恢复。
const traps = []

const isElement = value => value?.nodeType === 1
const shown = el => !el.closest(HIDDEN) && el.checkVisibility?.(LAYOUT) !== false
const sameRadioGroup = (a, b) => a.type === 'radio' && b.type === 'radio'
  && Boolean(a.name) && a.name === b.name && a.form === b.form

/** 按 Tab 顺序返回可聚焦项。正 tabindex 优先，radio 组已有选中项时只保留选中项。 */
function tabbable(container) {
  const order = el => el.tabIndex > 0 ? el.tabIndex : Infinity
  const items = [...container.querySelectorAll(FOCUSABLE)]
    .filter(el => el.tabIndex >= 0 && el.type !== 'hidden' && !el.matches(':disabled') && shown(el))
  return items
    .filter(el => el.checked || !items.some(peer => peer.checked && sameRadioGroup(peer, el)))
    .sort((a, b) => order(a) === order(b) ? 0 : order(a) - order(b))
}

/**
 * 挂载即激活并移入焦点，detach() 停用并归还焦点。可聚焦项在每次按键时重新读取，增删内容无需重新挂载。
 * initialFocus 为容器内的元素或选择器，无效时聚焦首项。returnFocus 默认为激活时的焦点元素，传 false 关闭。
 * onEscape(event) 处理后会 preventDefault，外层容器不再响应同一次按键。
 * container 不是元素时返回空操作句柄。只管理键盘焦点，背景的指针交互由宿主用 inert 或 <dialog> 屏蔽。
 */
export function attachFocusTrap(container, options = {}) {
  if (!isElement(container)) return { detach() {}, focusFirst() {} }

  const { initialFocus, returnFocus = true, onEscape } = options ?? {}
  const doc = container.ownerDocument
  const active = () => container.getRootNode().activeElement ?? doc.activeElement
  const requested = typeof initialFocus === 'string' ? container.querySelector(initialFocus) : initialFocus
  const initial = isElement(requested) && container.contains(requested) ? requested : null
  const returnTarget = returnFocus === true ? active() : returnFocus
  const marker = container.getAttribute('data-craft-focus-trap')
  let patched = false
  let detached = false

  function focusEdge(items, last = false) {
    if (items.length) {
      items.at(last ? -1 : 0).focus()
      return
    }
    if (container.getAttribute('tabindex') === null) {
      container.setAttribute('tabindex', '-1')
      patched = true
    }
    container.focus()
  }

  function focusFirst() {
    if (!detached) focusEdge(tabbable(container))
  }

  function escape(event) {
    if (!onEscape) return
    event.preventDefault()
    onEscape(event)
  }

  // 只在前方没有其他停靠点时接管，中间项交给浏览器原生顺序。
  function tab(event) {
    const items = tabbable(container)
    const from = active()
    const index = items.indexOf(from)
    const back = event.shiftKey
    const ahead = index < 0
      ? items.filter(item => from?.compareDocumentPosition(item) & (back ? 2 : 4))
      : back ? items.slice(0, index) : items.slice(index + 1)
    if (ahead.some(item => !sameRadioGroup(item, from))) return
    event.preventDefault()
    focusEdge(items, back)
  }

  function route(event, onTab) {
    if (event.defaultPrevented || event.isComposing) return
    if (event.key === 'Escape') escape(event)
    else if (event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey) onTab(event)
  }

  function keydown(event) {
    route(event, tab)
  }

  // 点击空白处或焦点元素被移除后，焦点落到 body，容器收不到按键。
  function lostKeydown(event) {
    const from = active()
    if (from && from !== doc.body && from !== doc.documentElement) return
    const top = traps.findLast(el => el.ownerDocument === doc && el.isConnected && shown(el))
    if (top !== container) return
    route(event, () => {
      event.preventDefault()
      focusEdge(tabbable(container), event.shiftKey)
    })
  }

  traps.push(container)
  container.setAttribute('data-craft-focus-trap', '')
  container.addEventListener('keydown', keydown)
  doc.addEventListener('keydown', lostKeydown)
  initial?.focus()
  if (!initial || active() !== initial) focusFirst()

  function detach() {
    if (detached) return
    detached = true
    traps.splice(traps.lastIndexOf(container), 1)
    container.removeEventListener('keydown', keydown)
    doc.removeEventListener('keydown', lostKeydown)
    if (patched) container.removeAttribute('tabindex')
    if (marker === null) container.removeAttribute('data-craft-focus-trap')
    else container.setAttribute('data-craft-focus-trap', marker)
    if (returnTarget?.isConnected) returnTarget.focus?.()
  }

  return { detach, focusFirst }
}
