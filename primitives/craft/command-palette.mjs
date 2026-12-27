import { attachDialogSheet } from './dialog-sheet.mjs'

const HIDDEN = '[hidden], [inert], [aria-hidden="true"]'
const LAYOUT = { visibilityProperty: true, checkVisibilityCSS: true }
const SHORTCUTS = ['Meta+k', 'Ctrl+k']
const MODIFIERS = {
  meta: 'metaKey', cmd: 'metaKey', command: 'metaKey', ctrl: 'ctrlKey', control: 'ctrlKey',
  alt: 'altKey', option: 'altKey', shift: 'shiftKey',
}
// 这些类型的 input 不接收文字，快捷键无须避让。
const TEXTLESS = new Set(['button', 'checkbox', 'color', 'file', 'image', 'radio', 'range', 'reset', 'submit'])
const ROOT_ATTRS = ['data-craft-command-palette']
const INPUT_ATTRS = [
  'role', 'autocomplete', 'aria-autocomplete', 'aria-controls', 'aria-expanded', 'aria-activedescendant',
  'data-autofocus', 'data-command-input',
]
const LIST_ATTRS = ['id', 'role', 'tabindex', 'data-command-list']
const OPTION_ATTRS = ['id', 'tabindex', 'aria-selected', 'data-command-active']

// 面板 → 当前实例的 destroy，重复挂载时由后者接管。
const owners = new WeakMap()
let uid = 0

const isElement = value => value?.nodeType === 1
const disabled = el => Boolean(el.disabled) || el.getAttribute('disabled') !== null
  || el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true'
// Safari 确认候选词的 keydown 在 compositionend 之后派发，isComposing 已为 false，只能靠 229 识别。
const composing = event => event.isComposing || event.keyCode === 229
const valueOf = option => option.getAttribute('data-value') ?? option.getAttribute('value') ?? option.textContent.trim()
const normalize = text => text.normalize('NFKC').toLowerCase()

// value 为 null 时移除属性。值未变时不写入，避免无谓的 MutationObserver 通知。
function write(el, name, value) {
  if (el.getAttribute(name) === value) return
  if (value === null) el.removeAttribute(name)
  else el.setAttribute(name, value)
}

/** 记录宿主属性，返回还原函数。 */
function snapshot(el, names) {
  const values = names.map(name => [name, el.getAttribute(name)])
  return () => {
    for (const [name, value] of values) write(el, name, value)
  }
}

// 列表与选项都靠 id 关联，缺失、含空白或与其他节点重复的 id 均须替换。
function ensureId(el) {
  const root = el.getRootNode()
  const find = id => root.getElementById?.(id)
  const current = el.getAttribute('id')
  if (current && !/\s/.test(current) && (find(current) ?? el) === el) return
  let id
  do id = 'craft-command-' + ++uid
  while (find(id) || el.ownerDocument.getElementById(id))
  el.setAttribute('id', id)
}

// 绕过框架在实例上改写的 value，受控输入框才能从随后的 input 事件感知变化。
function type(input, value) {
  const native = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')?.set
  if (native) native.call(input, value)
  else input.value = value
  const { Event } = input.ownerDocument.defaultView ?? globalThis
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function editable(el) {
  if (!isElement(el)) return false
  if (el.isContentEditable) return true
  return el.matches('input, textarea') && !el.readOnly && !TEXTLESS.has(el.type)
}

/** 'Meta+Shift+p' → { key, metaKey, ctrlKey, altKey, shiftKey }，含未知修饰键时返回 null。 */
function parseShortcut(text) {
  const parts = String(text).toLowerCase().split('+').map(part => part.trim())
  const shortcut = { key: parts.pop(), metaKey: false, ctrlKey: false, altKey: false, shiftKey: false }
  if (!shortcut.key || parts.some(part => !Object.hasOwn(MODIFIERS, part))) return null
  for (const part of parts) shortcut[MODIFIERS[part]] = true
  return shortcut
}

// 俄语等布局与 macOS 的 Option 组合会产生非 ASCII 字符，此时按物理键位识别。
function hits({ key, ...modifiers }, event) {
  if (Object.entries(modifiers).some(([name, on]) => Boolean(event[name]) !== on)) return false
  const pressed = event.key?.toLowerCase()
  return pressed === key || (/[^\x00-\x7f]/.test(pressed) && event.code?.toLowerCase() === 'key' + key)
}

// 逐字按序出现即命中，如 gco 命中 git commit、新文 命中 新建文件。
function fuzzy(word, field) {
  let at = 0
  for (const char of word) {
    at = field.indexOf(char, at) + 1
    if (!at) return false
  }
  return true
}

/**
 * 全局命令面板。rootEl 是面板自身，遮罩、滚动锁、焦点循环、层叠与还焦由 attachDialogSheet 承担。
 * 面板内须有搜索框与 role="listbox" 列表，也可用 input / list 传入元素或选择器，缺一即返回空操作句柄。
 * 命令为列表内的 [role="option"]，分组为 [role="group"]，空态节点 [data-empty] 放在列表之外。
 * 检索词按空格拆分且须全部命中，匹配范围为选项文本与 data-keywords（空格或逗号分隔），支持跳字。
 * 默认高亮首个连续命中的可用项，没有则取首个可用项。禁用项参与过滤，但不可高亮与执行。
 * 宿主自行隐藏的选项与分组不会被显示。输入法组合期间不过滤，也不响应按键。
 * shortcut 为 'Meta+k' 形式的字符串或数组，默认 Meta+k 与 Ctrl+k，传 false 关闭。
 * 焦点在面板外的可编辑区域时快捷键让位给宿主，shortcutInEditable 传 true 则照常唤起。
 * trigger 同 attachDialogSheet。Escape 先清空检索词，再按才关闭。关闭后再次打开时检索词重置。
 * onSelect(option, value) 在面板关闭并还焦后触发，value 依次取 data-value、value 属性与文本。
 * onOpenChange(open) 在开合后触发。增删选项或改动禁用、隐藏状态后调用 sync()。
 * 可访问名称（aria-label / aria-labelledby）由宿主提供。
 * 对同一面板重复挂载时，旧实例先行销毁。destroy() 归还焦点并还原宿主属性，不触发回调。
 */
export function attachCommandPalette(rootEl, options = {}) {
  const {
    input: inputRef = 'input', list: listRef = '[role="listbox"]', shortcut = SHORTCUTS,
    shortcutInEditable = false, trigger, onSelect, onOpenChange,
  } = options ?? {}
  const root = rootEl
  const resolve = ref => {
    const el = typeof ref === 'string' ? root.querySelector(ref) : ref
    return isElement(el) && el !== root && root.contains(el) ? el : null
  }
  const input = isElement(root) ? resolve(inputRef) : null
  const list = input && resolve(listRef)
  if (!list || list.contains(input) || input.contains(list)) {
    return { open() {}, close() {}, toggle() {}, isOpen: () => false, setQuery() {}, sync() {}, destroy() {} }
  }
  owners.get(root)?.()

  const doc = root.ownerDocument
  const shortcuts = (shortcut ? [shortcut].flat() : []).map(parseShortcut).filter(Boolean)
  const restores = [snapshot(root, ROOT_ATTRS), snapshot(input, INPUT_ATTRS), snapshot(list, LIST_ATTRS)]
  // 选项与空态节点 → 还原函数，仅含当前已绑定的节点。
  const bound = new Map()
  // 由过滤隐藏的选项与分组，借此与宿主自行隐藏的区分。
  const concealed = new Set()
  let items = []
  let groups = []
  let empties = []
  let active = null
  let composition = false
  // 上次关闭时留下的检索词，下次打开时清除。关闭时立即清除会让列表在退场动画中跳变。
  let stale = false
  let destroyed = false

  function conceal(el, on) {
    if (on && el.getAttribute('hidden') === null) {
      el.setAttribute('hidden', '')
      concealed.add(el)
    } else if (!on && concealed.delete(el)) el.removeAttribute('hidden')
  }

  function hostHidden(option) {
    for (let el = option; el && el !== list; el = el.parentElement) {
      if (!concealed.has(el) && el.matches(HIDDEN)) return true
    }
    return false
  }

  const available = option => list.contains(option) && !disabled(option) && !option.closest(HIDDEN)
    && option.checkVisibility?.(LAYOUT) !== false

  function mark(option, on) {
    write(option, 'aria-selected', String(on))
    write(option, 'data-command-active', String(on))
  }

  function activate(next) {
    if (active && active !== next) mark(active, false)
    active = next
    write(input, 'aria-activedescendant', next && next.getAttribute('id'))
    if (!next) return
    mark(next, true)
    next.scrollIntoView?.({ block: 'nearest' })
  }

  function bind() {
    items = [...list.querySelectorAll('[role="option"]')]
    groups = [...list.querySelectorAll('[role="group"]')]
    empties = [...root.querySelectorAll('[data-empty]')]
    const present = new Set([...items, ...groups, ...empties])
    for (const el of [...concealed]) if (!present.has(el)) conceal(el, false)
    for (const [el, restore] of bound) {
      if (present.has(el)) continue
      if (el === active) activate(null)
      restore()
      bound.delete(el)
    }
    for (const el of empties) if (!bound.has(el)) bound.set(el, snapshot(el, ['hidden']))
    for (const el of items) {
      if (!bound.has(el)) bound.set(el, snapshot(el, OPTION_ATTRS))
      ensureId(el)
      write(el, 'tabindex', '-1')
      mark(el, el === active)
    }
  }

  // keep 为 true 时，仍可用的高亮项保持不变。
  function filter(keep = false) {
    const words = normalize(input.value).split(/\s+/).filter(Boolean)
    const shown = []
    const literal = new Set()
    for (const option of items) {
      const keywords = (option.getAttribute('data-keywords') ?? '').split(/[\s,，]+/)
      const fields = [option.textContent, ...keywords].map(normalize)
      conceal(option, !words.every(word => fields.some(field => fuzzy(word, field))))
      if (concealed.has(option) || hostHidden(option)) continue
      shown.push(option)
      if (words.every(word => fields.some(field => field.includes(word)))) literal.add(option)
    }
    for (const group of groups) conceal(group, !shown.some(option => group.contains(option)))
    for (const el of empties) write(el, 'hidden', shown.length ? '' : null)
    if (!dialog.isOpen()) return activate(null)
    if (keep && active && available(active)) return activate(active)
    const usable = shown.filter(available)
    activate(usable.find(option => literal.has(option)) ?? usable[0] ?? null)
  }

  function sync() {
    if (destroyed) return
    dialog.sync()
    bind()
    filter(true)
  }

  function setQuery(query) {
    if (destroyed) return
    const value = String(query ?? '')
    stale = false
    composition = false
    if (input.value !== value) type(input, value)
  }

  // from 为起点索引，沿 step 方向循环查找，最多一圈。
  function seek(from, step) {
    const { length } = items
    for (let n = 1; n <= length; n++) {
      const option = items[(from + step * n + length * 2) % length]
      if (available(option)) return activate(option)
    }
    activate(null)
  }

  // 先关闭再通知，宿主可在回调内打开其他弹窗、移动焦点或销毁。
  function choose(option) {
    const value = valueOf(option)
    dialog.close()
    onSelect?.(option, value)
  }

  function change(open) {
    composition = false
    write(input, 'aria-expanded', String(open))
    if (open) {
      if (stale) setQuery('')
      // 清空检索词会执行宿主代码，其中可能已经关闭或销毁。
      if (destroyed || !dialog.isOpen()) return
      bind()
      filter()
      // 面板内另有 data-autofocus 时，仍以搜索框为准。
      input.focus({ preventScroll: true })
      if (destroyed || !dialog.isOpen()) return
    } else {
      stale = true
      activate(null)
    }
    onOpenChange?.(open)
  }

  // 先于 attachDialogSheet 注册，清空检索词后 preventDefault，对话框便不再响应同一次 Escape。
  function keydown(event) {
    if (event.defaultPrevented || !dialog.isOpen()) return
    if (composition) return event.stopImmediatePropagation()
    if (composing(event)) return
    const { key } = event
    if (key === 'Escape') {
      if (!input.value) return
      event.preventDefault()
      setQuery('')
      return
    }
    if (event.target !== input || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      const step = key === 'ArrowDown' ? 1 : -1
      const from = items.indexOf(active)
      seek(from < 0 && step < 0 ? items.length : from, step)
    } else if (key === 'Home') seek(-1, 1)
    else if (key === 'End') seek(items.length, -1)
    else if (key !== 'Enter') return
    event.preventDefault()
    // 在触发按钮上按住 Enter 打开面板时，焦点已移入搜索框，后续连发不得执行命令。
    if (key === 'Enter' && !event.repeat && active && available(active)) choose(active)
  }

  function hotkey(event) {
    if (event.defaultPrevented || composing(event) || !root.isConnected
      || !shortcuts.some(item => hits(item, event))) return
    if (!dialog.isOpen() && !shortcutInEditable && editable(event.composedPath()[0])) return
    // 连发时仍须拦截，否则浏览器会聚焦地址栏。
    event.preventDefault()
    if (!event.repeat) dialog.toggle()
  }

  function edit(event) {
    if (!composition && !event.isComposing) filter()
  }

  function compose() {
    composition = true
  }

  function composed() {
    composition = false
    filter()
  }

  // 同时承接触摸与辅助技术直接派发的 click。
  function click(event) {
    const option = event.composedPath().find(node => items.includes(node))
    if (option && dialog.isOpen() && available(option)) choose(option)
  }

  // 按在选项、标题或留白上都不让搜索框失焦。
  function hold(event) {
    event.preventDefault()
  }

  const listeners = [
    [root, 'keydown', keydown], [doc, 'keydown', hotkey], [input, 'input', edit],
    [input, 'compositionstart', compose], [input, 'compositionend', composed],
    [list, 'mousedown', hold], [list, 'click', click],
  ]

  function destroy() {
    if (destroyed) return
    destroyed = true
    owners.delete(root)
    for (const [el, ...args] of listeners) el.removeEventListener(...args)
    dialog.destroy()
    active = null
    for (const el of [...concealed]) conceal(el, false)
    for (const restore of [...bound.values(), ...restores]) restore()
    bound.clear()
    items = groups = empties = []
  }

  ensureId(list)
  write(root, 'data-craft-command-palette', '')
  write(list, 'role', 'listbox')
  // 可滚动容器默认会成为 Tab 停靠点，焦点应只停在搜索框与宿主控件上。
  write(list, 'tabindex', '-1')
  write(list, 'data-command-list', '')
  write(input, 'role', 'combobox')
  write(input, 'autocomplete', 'off')
  write(input, 'aria-autocomplete', 'list')
  write(input, 'aria-controls', list.getAttribute('id'))
  write(input, 'aria-expanded', 'false')
  write(input, 'data-autofocus', '')
  write(input, 'data-command-input', '')
  for (const [el, ...args] of listeners) el.addEventListener(...args)
  const dialog = attachDialogSheet(root, { trigger, onOpenChange: change })
  bind()
  filter()
  owners.set(root, destroy)

  return { open: dialog.open, close: dialog.close, toggle: dialog.toggle, isOpen: dialog.isOpen, setQuery, sync, destroy }
}
