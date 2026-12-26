const HIDDEN = '[hidden], [inert], [aria-hidden="true"]'
const LAYOUT = { visibilityProperty: true, checkVisibilityCSS: true }
const TRIGGER_ATTRS = ['aria-expanded', 'aria-controls', 'data-craft-disclosure']
const PANEL_ATTRS = ['id', 'hidden', 'data-disclosure-state']

// 已展开且允许 Escape 关闭的触发器，后展开的在末尾。焦点不在任何一组内时只关最上层。
const layers = []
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

function ensureId(panel) {
  if (panel.getAttribute('id')) return
  let id
  do id = 'craft-disclosure-' + ++uid
  while (panel.ownerDocument.getElementById(id))
  panel.setAttribute('id', id)
}

/**
 * defaultOpen 缺省时沿用触发器已有的 aria-expanded。挂载不触发回调，不移动焦点。
 * onToggle(open) 在状态真正改变后触发，用户操作与 API 调用一致，重复 open() / close() 不重发。
 * 触发器禁用时忽略点击与 open()，close()、Escape 和外部点击仍可收起。
 * 收起时若焦点在面板内，归还给触发器。destroy() 还原宿主属性，不触发回调。
 * 非原生按钮补齐 Enter / Space 激活，role 与 tabindex 由宿主提供。
 */
export function attachDisclosure(trigger, panel, options = {}) {
  if (!isElement(trigger) || !isElement(panel)) {
    return { open() {}, close() {}, toggle() {}, isOpen: () => false, destroy() {} }
  }

  const {
    defaultOpen = trigger.getAttribute('aria-expanded') === 'true',
    closeOnEscape = false, closeOnOutsideClick = false, onToggle,
  } = options ?? {}
  const doc = trigger.ownerDocument
  const restoreTrigger = snapshot(trigger, TRIGGER_ATTRS)
  const restorePanel = snapshot(panel, PANEL_ATTRS)
  let expanded = false
  let destroyed = false

  function unlayer() {
    const index = layers.lastIndexOf(trigger)
    if (index >= 0) layers.splice(index, 1)
  }

  function render(next) {
    expanded = next
    trigger.setAttribute('aria-expanded', String(next))
    panel.setAttribute('data-disclosure-state', next ? 'open' : 'closed')
    if (next) panel.removeAttribute('hidden')
    else panel.setAttribute('hidden', '')
    if (!closeOnEscape) return
    if (next) layers.push(trigger)
    else unlayer()
  }

  function set(next, focusOptions) {
    if (destroyed || next === expanded || (next && disabled(trigger))) return
    // 先移焦再隐藏，避免焦点掉到 body。
    if (!next && panel.contains(panel.getRootNode().activeElement)) trigger.focus(focusOptions)
    // 移焦会同步触发宿主的 focus / blur 回调，其中可能已经收起或销毁。
    if (destroyed || next === expanded) return
    render(next)
    onToggle?.(next)
  }

  function click() {
    if (!disabled(trigger)) set(!expanded)
  }

  function activate(event) {
    if (event.target !== trigger || event.defaultPrevented || event.isComposing
      || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const native = event.key === 'Enter' ? 'button, input, summary, a[href]'
      : event.key === ' ' ? 'button, input, summary' : null
    if (!native || trigger.matches(native)) return
    event.preventDefault()
    if (!event.repeat) trigger.click()
  }

  // 触发器与面板先于外层容器处理，document 兜底焦点在别处的情况。
  function escape(event) {
    if (!expanded || event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
    if (event.currentTarget === doc) {
      if (layers.findLast(el => el.ownerDocument === doc && el.isConnected && shown(el)) !== trigger) return
    } else if (layers.some(el => el !== trigger && panel.contains(el) && shown(el))) return
    event.preventDefault()
    set(false)
  }

  // 用 pointerdown 而非 click，从面板内拖选文字到外部松开时不会误关。
  function outside(event) {
    const path = event.composedPath()
    if (expanded && !path.includes(trigger) && !path.includes(panel)) set(false, { preventScroll: true })
  }

  const listeners = [[trigger, 'click', click], [trigger, 'keydown', activate]]
  if (closeOnEscape) for (const el of [trigger, panel, doc]) listeners.push([el, 'keydown', escape])
  if (closeOnOutsideClick) listeners.push([doc, 'pointerdown', outside, true])

  ensureId(panel)
  trigger.setAttribute('aria-controls', panel.getAttribute('id'))
  trigger.setAttribute('data-craft-disclosure', '')
  render(Boolean(defaultOpen))
  for (const [el, ...args] of listeners) el.addEventListener(...args)

  function destroy() {
    if (destroyed) return
    destroyed = true
    expanded = false
    unlayer()
    for (const [el, ...args] of listeners) el.removeEventListener(...args)
    restoreTrigger()
    restorePanel()
  }

  return {
    open() { set(true) },
    close() { set(false) },
    toggle() { set(!expanded) },
    isOpen: () => expanded,
    destroy,
  }
}

/**
 * 触发器优先按 aria-controls 配对，否则取 DOM 中紧随其后的面板，未配对的忽略。
 * 初始展开沿用 aria-expanded="true"。single 只保留一项展开，再次点击可收起，传 false 允许多项同时展开。
 * index 为从零开始的 DOM 顺序，禁用项保留索引。onToggle(open, index) 对被互斥收起的项同样触发。
 * 方向键只移动焦点，所有触发器保留在 Tab 顺序内。增删、重排后调用 sync()，已有项的展开状态不变。
 * 面板内可嵌套另一个手风琴，内外各自挂载，互不接管。
 */
export function attachAccordion(container, options = {}) {
  if (!isElement(container)) return { open() {}, close() {}, closeAll() {}, sync() {}, destroy() {} }

  const {
    triggerSelector = '[data-accordion-trigger]', panelSelector = '[data-accordion-panel]',
    single = true, onToggle,
  } = options ?? {}
  let items = []
  let destroyed = false

  // 位于本容器某个面板之内的节点属于嵌套手风琴。
  function own(node) {
    const outer = node.parentElement?.closest(panelSelector)
    return !outer || outer.contains(container)
  }

  function pairs() {
    const nodes = [...container.querySelectorAll(triggerSelector + ', ' + panelSelector)].filter(own)
    const triggers = nodes.filter(node => node.matches(triggerSelector))
    const free = new Set(nodes.filter(node => !node.matches(triggerSelector)))
    const matched = new Map()
    const claim = (trigger, panel) => {
      if (panel && free.delete(panel)) matched.set(trigger, panel)
    }
    for (const trigger of triggers) {
      const ids = (trigger.getAttribute('aria-controls') ?? '').split(/\s+/).filter(Boolean)
      claim(trigger, [...free].find(panel => ids.includes(panel.getAttribute('id'))))
    }
    for (const trigger of triggers) {
      if (!matched.has(trigger)) claim(trigger, nodes[nodes.indexOf(trigger) + 1])
    }
    return triggers.filter(trigger => matched.has(trigger)).map(trigger => [trigger, matched.get(trigger)])
  }

  function toggled(item, open) {
    if (open && single) {
      for (const other of [...items]) if (other !== item) other.api.close()
    }
    // 上面的回调可能已销毁手风琴或再次改变本项，过期状态不通知。
    const index = items.indexOf(item)
    if (index >= 0 && item.api.isOpen() === open) onToggle?.(open, index)
  }

  function keydown(event) {
    if (event.defaultPrevented || event.isComposing || event.shiftKey || event.altKey
      || event.ctrlKey || event.metaKey) return
    const triggers = items.map(item => item.trigger)
    const from = triggers.indexOf(event.currentTarget)
    const after = [...triggers.slice(from + 1), ...triggers.slice(0, from)]
    const order = {
      ArrowDown: after, ArrowUp: after.toReversed(), Home: triggers, End: triggers.toReversed(),
    }[event.key]
    if (!order) return
    event.preventDefault()
    order.find(trigger => !disabled(trigger) && shown(trigger))?.focus()
  }

  function mount(trigger, panel, defaultOpen) {
    const item = { trigger, panel }
    item.api = attachDisclosure(trigger, panel, { defaultOpen, onToggle: open => toggled(item, open) })
    trigger.addEventListener('keydown', keydown)
    return item
  }

  function release(item) {
    item.trigger.removeEventListener('keydown', keydown)
    item.api.destroy()
  }

  function sync() {
    if (destroyed) return
    const next = pairs()
    const kept = new Map()
    const reopen = new Set()
    // 先全部释放再挂载，面板换绑触发器时不会被旧快照覆盖。
    for (const item of items) {
      if (next.some(([trigger, panel]) => trigger === item.trigger && panel === item.panel)) kept.set(item.trigger, item)
      else {
        if (item.api.isOpen()) reopen.add(item.trigger)
        release(item)
      }
    }
    // 面板被替换的触发器延续展开状态，且优先于新增项的预置状态。
    let occupied = [...kept.values()].some(item => item.api.isOpen())
      || next.some(([trigger]) => reopen.has(trigger))
    items = next.map(([trigger, panel]) => {
      if (kept.has(trigger)) return kept.get(trigger)
      const preset = trigger.getAttribute('aria-expanded') === 'true'
      const open = reopen.has(trigger) || (preset && !(single && occupied))
      occupied ||= open
      return mount(trigger, panel, open)
    })
  }

  function destroy() {
    if (destroyed) return
    destroyed = true
    for (const item of items) release(item)
    items = []
  }

  sync()
  return {
    open(index) { items[index]?.api?.open() },
    close(index) { items[index]?.api?.close() },
    closeAll() { for (const item of [...items]) item.api.close() },
    sync,
    destroy,
  }
}
