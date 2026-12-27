const OPTIONS = '[role="option"], [data-value], li:not([role])'
const HIDDEN = '[hidden], [inert], [aria-hidden="true"]'
const LAYOUT = { visibilityProperty: true, checkVisibilityCSS: true }
const INPUT_ATTRS = ['role', 'aria-autocomplete', 'aria-controls', 'aria-expanded', 'aria-activedescendant', 'data-craft-combobox']
const LISTBOX_ATTRS = ['id', 'role', 'hidden', 'aria-hidden', 'tabindex', 'data-combobox-state']
const OPTION_ATTRS = ['id', 'role', 'tabindex', 'aria-selected', 'data-combobox-active']

// 输入框或列表 → 当前实例的 destroy，重复挂载时由后者接管。
const owners = new WeakMap()
let uid = 0

const isElement = value => value?.nodeType === 1
const disabled = el => Boolean(el.disabled) || el.getAttribute('disabled') !== null
  || el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true'
// Safari 确认候选词的 keydown 在 compositionend 之后派发，isComposing 已为 false，只能靠 229 识别。
const composing = event => event.isComposing || event.keyCode === 229
const valueOf = option => option.getAttribute('data-value') ?? option.getAttribute('value') ?? option.textContent.trim()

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

// 列表与选项都靠 id 关联，缺失、含空白或与其他节点重复的 id 均须替换。
function ensureId(el) {
  const root = el.getRootNode()
  const find = id => root.getElementById?.(id)
  const current = el.getAttribute('id')
  if (current && !/\s/.test(current) && (find(current) ?? el) === el) return
  let id
  do id = 'craft-combobox-' + ++uid
  while (find(id) || el.ownerDocument.getElementById(id))
  el.setAttribute('id', id)
}

// 绕过框架在实例上改写的 value，受控输入框才能从随后的 input 事件感知变化。
function clear(input) {
  const native = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')?.set
  if (native) native.call(input, '')
  else input.value = ''
  const { Event } = input.ownerDocument.defaultView ?? globalThis
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

/**
 * 可输入的联想下拉框。焦点始终留在输入框，高亮由 aria-activedescendant 表达，aria-selected 跟随高亮。
 * 配套 CSS 以包裹输入框的定位容器为基准。可访问名称由宿主提供。
 * 过滤由宿主负责：输入后隐藏或增删选项，再调用 open() 或 sync()。高亮项仍可用则保留，否则清除。
 * selector 缺省时识别 role="option"、带 data-value 的元素与无 role 的 li，分组标题等非选项须自带 role。
 * onSelect(option, value) 在列表收起后触发，value 依次取 data-value、value 属性与文本。
 * 不改写输入框文字，由宿主在 onSelect 中填入。
 * clearOnEscape 开启时，列表已收起后再按 Escape 清空输入框并派发 input 事件。
 * 对同一输入框或列表重复挂载时，旧实例先行销毁。destroy() 还原宿主属性，不触发回调。
 */
export function attachCombobox(input, listbox, options = {}) {
  if (!isElement(input) || !isElement(listbox) || input.contains(listbox) || listbox.contains(input)) {
    return { open() {}, close() {}, isOpen: () => false, getActiveOption: () => null, sync() {}, destroy() {} }
  }
  for (const el of [input, listbox]) owners.get(el)?.()

  const { selector = OPTIONS, clearOnEscape = false, onSelect } = options ?? {}
  const doc = input.ownerDocument
  const restoreInput = snapshot(input, INPUT_ATTRS)
  const restoreListbox = snapshot(listbox, LISTBOX_ATTRS)
  // 选项 → 还原函数，仅含当前已绑定的选项。
  const bound = new Map()
  let items = []
  let active = null
  let expanded = false
  let pressed = false
  let destroyed = false

  // 收起时列表自身带 hidden，只看列表内部的隐藏标记；CSS 隐藏仅在列表可见时才能判断。
  function available(option) {
    if (!listbox.contains(option) || disabled(option)) return false
    const hidden = option.closest(HIDDEN)
    if (hidden && hidden !== listbox && listbox.contains(hidden)) return false
    return option.checkVisibility?.(LAYOUT) !== false || listbox.checkVisibility(LAYOUT) === false
  }

  function mark(option, on) {
    option.setAttribute('aria-selected', String(on))
    option.setAttribute('data-combobox-active', String(on))
  }

  function activate(next) {
    if (active) mark(active, false)
    active = next
    if (!next) return input.removeAttribute('aria-activedescendant')
    mark(next, true)
    input.setAttribute('aria-activedescendant', next.getAttribute('id'))
  }

  function sync() {
    if (destroyed) return
    // 选项内部可能另有匹配节点，只取最外层。
    items = [...listbox.querySelectorAll(selector)].filter(item => {
      const outer = item.parentElement.closest(selector)
      return !outer || outer === listbox || !listbox.contains(outer)
    })
    const present = new Set(items)
    for (const [item, restore] of bound) {
      if (present.has(item)) continue
      if (item === active) activate(null)
      restore()
      bound.delete(item)
    }
    for (const item of items) {
      if (!bound.has(item)) bound.set(item, snapshot(item, OPTION_ATTRS))
      ensureId(item)
      item.setAttribute('role', 'option')
      item.setAttribute('tabindex', '-1')
      mark(item, false)
    }
    activate(active && available(active) ? active : null)
  }

  // from 为起点索引，沿 step 方向循环查找，最多一圈。
  function seek(from, step) {
    const { length } = items
    for (let n = 1; n <= length; n++) {
      const option = items[(from + step * n + length * 2) % length]
      if (!available(option)) continue
      activate(option)
      option.scrollIntoView?.({ block: 'nearest' })
      return true
    }
    activate(null)
    return false
  }

  function render(next) {
    expanded = next
    input.setAttribute('aria-expanded', String(next))
    listbox.setAttribute('data-combobox-state', next ? 'open' : 'closed')
    if (next) listbox.removeAttribute('hidden')
    else listbox.setAttribute('hidden', '')
  }

  function open() {
    if (destroyed || disabled(input)) return
    if (!expanded) render(true)
    sync()
  }

  function close() {
    if (destroyed || !expanded) return
    // 辅助技术可能把焦点移到选项上，先移焦再隐藏，避免焦点掉到 body。
    if (listbox.contains(listbox.getRootNode().activeElement)) input.focus({ preventScroll: true })
    // 移焦会执行宿主代码，其中可能已经收起或销毁。
    if (destroyed || !expanded) return
    activate(null)
    render(false)
  }

  // 先收起再通知，宿主可在回调内重新打开或销毁。
  function choose(option) {
    const value = valueOf(option)
    close()
    onSelect?.(option, value)
  }

  function keydown(event) {
    if (event.defaultPrevented || composing(event) || event.altKey || event.ctrlKey || event.metaKey
      || event.shiftKey || disabled(input)) return
    const { key } = event
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault()
      if (!expanded) open()
      const step = key === 'ArrowDown' ? 1 : -1
      const from = items.indexOf(active)
      seek(from < 0 && step < 0 ? items.length : from, step)
    } else if (key === 'Escape') {
      if (expanded) {
        event.preventDefault()
        close()
      } else if (clearOnEscape && input.value && !input.readOnly) {
        event.preventDefault()
        clear(input)
      }
    } else if (!expanded) {
      // 收起时 Home / End / Enter 保留移动光标与提交表单的原生行为。
    } else if (key === 'Home' || key === 'End') {
      if (key === 'Home' ? seek(-1, 1) : seek(items.length, -1)) event.preventDefault()
    } else if (key === 'Enter' && active) {
      event.preventDefault()
      if (available(active)) choose(active)
    }
  }

  function pick(event) {
    const option = event.composedPath().find(node => bound.has(node))
    if (!expanded || !option || !available(option)) return false
    choose(option)
    return true
  }

  // 鼠标按下即选中。触摸须等 click，否则手指按住选项滚动列表会误选。
  function pointerdown(event) {
    pressed = !event.button && event.pointerType !== 'touch' && pick(event)
  }

  // 同时承接辅助技术直接派发的 click。回调内重新打开列表时，同一次按压不重复选中。
  function click(event) {
    if (!pressed || !event.detail) pick(event)
    pressed = false
  }

  // 按在选项、标题或留白上都不让输入框失焦。
  function hold(event) {
    event.preventDefault()
  }

  function blur(event) {
    if (!listbox.contains(event.relatedTarget)) close()
  }

  function outside(event) {
    const path = event.composedPath()
    if (!path.includes(input) && !path.includes(listbox)) close()
  }

  const listeners = [
    [input, 'keydown', keydown], [input, 'blur', blur],
    [listbox, 'pointerdown', pointerdown], [listbox, 'mousedown', hold], [listbox, 'click', click],
    [doc, 'pointerdown', outside, true],
  ]

  function destroy() {
    if (destroyed) return
    destroyed = true
    expanded = false
    active = null
    items = []
    for (const [el, ...args] of listeners) el.removeEventListener(...args)
    for (const el of [input, listbox]) owners.delete(el)
    for (const restore of bound.values()) restore()
    bound.clear()
    restoreInput()
    restoreListbox()
  }

  ensureId(listbox)
  listbox.setAttribute('role', 'listbox')
  // 可滚动容器默认会成为 Tab 停靠点，焦点应直接离开组件。
  listbox.setAttribute('tabindex', '-1')
  listbox.removeAttribute('aria-hidden')
  input.setAttribute('role', 'combobox')
  input.setAttribute('aria-autocomplete', 'list')
  input.setAttribute('aria-controls', listbox.getAttribute('id'))
  input.setAttribute('data-craft-combobox', '')
  render(false)
  sync()
  for (const el of [input, listbox]) owners.set(el, destroy)
  for (const [el, ...args] of listeners) el.addEventListener(...args)

  return { open, close, isOpen: () => expanded, getActiveOption: () => active, sync, destroy }
}
