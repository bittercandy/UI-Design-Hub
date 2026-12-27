import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { verify } from '../scripts/verify-invariants.mjs'
import { attachCommandPalette, attachDialogSheet } from '../primitives/craft/index.mjs'

const ROOT = join(import.meta.dirname, '..')

// 最小 DOM 替身：树结构、捕获与冒泡、焦点规则、内联样式。隐藏含焦点的子树时焦点掉到 body，与浏览器一致。
const NATIVE = new Set(['button', 'input', 'textarea'])

class Style {
  props = new Map()
  getPropertyValue(name) { return this.props.get(name) ?? '' }
  getPropertyPriority() { return '' }
  setProperty(name, value) { this.props.set(name, value) }
  removeProperty(name) { this.props.delete(name) }
}

class Node {
  nodeType = 1
  attrs = new Map()
  listeners = []
  children = []
  parentElement = null
  style = new Style()
  text = ''
  scrolls = 0
  constructor(doc, tag, attrs = {}, children = []) {
    this.ownerDocument = doc
    this.tag = tag
    if (tag === 'input' || tag === 'textarea') this.value = ''
    for (const [name, value] of Object.entries(attrs)) this.setAttribute(name, value)
    this.append(...children)
  }
  get type() { return this.getAttribute('type') ?? '' }
  get readOnly() { return this.attrs.has('readonly') }
  get disabled() { return NATIVE.has(this.tag) && this.attrs.has('disabled') }
  get isContentEditable() { return this.closest('[contenteditable]') !== null }
  get isConnected() { return this.ownerDocument.body.contains(this) }
  get parentNode() { return this.parentElement }
  get textContent() { return this.text + this.children.map(node => node.textContent).join('') }
  get previousElementSibling() { return this.parentElement?.children[this.parentElement.children.indexOf(this) - 1] ?? null }
  get tabIndex() { return Number.parseInt(this.getAttribute('tabindex') ?? (NATIVE.has(this.tag) ? 0 : -1), 10) }
  getAttribute(name) { return this.attrs.get(name) ?? null }
  setAttribute(name, value) {
    this.attrs.set(name, String(value))
    if (name === 'hidden') this.dropFocus()
  }
  removeAttribute(name) { this.attrs.delete(name) }
  dropFocus() {
    const doc = this.ownerDocument
    if (this.contains(doc.activeElement)) doc.activeElement = doc.body
  }
  getRootNode() { return this.isConnected ? this.ownerDocument : this.path().at(-1) }
  detach() {
    this.parentElement?.children.splice(this.parentElement.children.indexOf(this), 1)
    this.parentElement = null
  }
  append(...nodes) {
    for (const node of nodes) {
      node.detach()
      node.parentElement = this
      this.children.push(node)
    }
  }
  before(node) {
    node.detach()
    node.parentElement = this.parentElement
    this.parentElement.children.splice(this.parentElement.children.indexOf(this), 0, node)
  }
  remove() {
    this.dropFocus()
    this.detach()
  }
  path() {
    const path = []
    for (let node = this; node; node = node.parentElement) path.push(node)
    return path
  }
  flat() { return this.children.flatMap(node => [node, ...node.flat()]) }
  contains(node) { return node?.path?.().includes(this) ?? false }
  matches(selector) {
    if (selector === ':disabled') return this.disabled
    return selector.split(',').some(part => {
      const [, tag, attrs] = part.trim().match(/^([a-z]*)((?:\[[^\]]+\])*)$/)
      return (!tag || tag === this.tag) && [...attrs.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)]
        .every(([, name, value]) => this.attrs.has(name) && (value === undefined || value === this.getAttribute(name)))
    })
  }
  closest(selector) { return this.path().find(node => node.matches(selector)) ?? null }
  querySelectorAll(selector) { return this.flat().filter(node => node.matches(selector)) }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null }
  checkVisibility() { return this.isConnected && !this.path().some(node => node.cssHidden || node.attrs.has('hidden')) }
  compareDocumentPosition(other) {
    const all = this.ownerDocument.body.flat()
    return all.indexOf(other) > all.indexOf(this) ? 4 : 2
  }
  scrollIntoView() { this.scrolls++ }
  focus() {
    if (this.disabled || !this.checkVisibility() || this.ownerDocument.activeElement === this) return
    if (!NATIVE.has(this.tag) && !this.attrs.has('tabindex')) return
    this.ownerDocument.activeElement = this
    this.onfocus?.()
  }
  dispatchEvent(event) { this.fire(event.type) }
  addEventListener(type, handler, capture = false) { this.listeners.push({ type, handler, capture }) }
  removeEventListener(type, handler, capture = false) {
    this.listeners = this.listeners.filter(l => l.type !== type || l.handler !== handler || l.capture !== capture)
  }
  fire(type, props) {
    const path = [...this.path(), this.ownerDocument]
    let stopped = false
    const event = {
      type, target: this, defaultPrevented: false, composedPath: () => path,
      preventDefault() { this.defaultPrevented = true }, stopImmediatePropagation() { stopped = true }, ...props,
    }
    for (const capture of [true, false]) {
      for (const node of capture ? path.toReversed() : path) {
        for (const l of [...node.listeners]) if (!stopped && l.type === type && l.capture === capture) l.handler(event)
      }
    }
    return event
  }
}

function page() {
  const doc = new Node(null, '#document')
  doc.nodeType = 9
  doc.path = () => []
  const el = (tag, attrs, ...children) => new Node(doc, tag, attrs, children)
  doc.documentElement = el('html')
  doc.documentElement.clientWidth = 1000
  doc.body = el('body')
  doc.activeElement = doc.body
  doc.createElement = tag => el(tag)
  doc.getElementById = id => doc.body.flat().find(node => node.getAttribute('id') === id) ?? null
  doc.querySelectorAll = selector => doc.body.querySelectorAll(selector)
  doc.defaultView = {
    Event,
    innerWidth: 1000,
    getComputedStyle: node => ({ overflowY: node.style.getPropertyValue('overflow-y') || 'visible', scrollbarGutter: 'auto' }),
  }
  const press = (key, props) => doc.activeElement.fire('keydown', { key, ...props })
  const listenerCount = () => [doc, doc.body, ...doc.body.flat()].reduce((n, node) => n + node.listeners.length, 0)
  const dump = () => doc.body.flat().map(node => [node.tag, Object.fromEntries(node.attrs)])
  return { doc, el, press, listenerCount, dump }
}

// 默认两组：文件（新建文件、打开文件、删除文件[禁用]）与视图（切换主题、Zoom In）。
function setup({ rootAttrs, ...options } = {}) {
  const env = page()
  const { doc, el } = env
  const option = (text, attrs) => Object.assign(el('div', { role: 'option', ...attrs }), { text })
  const create = option('新建文件', { 'data-value': 'new', 'data-keywords': 'create add' })
  const openFile = option('打开文件', { 'data-keywords': 'open,load' })
  const remove = option('删除文件', { 'aria-disabled': 'true', 'data-keywords': 'delete' })
  const theme = option('切换主题', { 'data-keywords': 'theme dark light' })
  const zoom = option('Zoom In')
  const items = [create, openFile, remove, theme, zoom]
  const title = Object.assign(el('div', { role: 'presentation' }), { text: '文件' })
  const files = el('div', { role: 'group' }, title, create, openFile, remove)
  const view = el('div', { role: 'group' }, theme, zoom)
  const input = el('input'), list = el('div', { role: 'listbox' }, files, view)
  const empty = Object.assign(el('p', { 'data-empty': '', hidden: '' }), { text: '无匹配命令' })
  const extra = el('button')
  const root = el('div', { 'aria-label': '命令面板', ...rootAttrs }, input, list, empty, extra)
  const opener = el('button'), field = el('input'), editor = el('div', { contenteditable: '', tabindex: '0' })
  doc.body.append(opener, field, editor, root)
  opener.focus()
  const before = env.dump()
  const calls = [], changes = []
  const attach = more => attachCommandPalette(root, {
    onSelect: (el, value) => calls.push([el.text, value]), onOpenChange: open => changes.push(open), ...options, ...more,
  })
  const api = attach()
  const type = value => {
    input.value = value
    return input.fire('input')
  }
  const hotkey = props => env.press('k', { metaKey: true, ...props })
  const visible = () => items.filter(item => !item.closest('[hidden]') || (!api.isOpen() && !item.attrs.has('hidden')))
  const active = expected => {
    assert.equal(input.getAttribute('aria-activedescendant'), expected && expected.getAttribute('id'))
    for (const item of list.querySelectorAll('[role="option"]')) {
      assert.equal(item.getAttribute('aria-selected'), String(item === expected))
      assert.equal(item.getAttribute('data-command-active'), String(item === expected))
    }
  }
  return {
    ...env, option, create, openFile, remove, theme, zoom, items, files, view, input, list, empty, extra, root,
    opener, field, editor, before, calls, changes, attach, api, type, hotkey, visible, active,
  }
}

const HOTKEYS = [['k', { metaKey: true }], ['k', { ctrlKey: true }]]

// —— 模态与 ARIA ——

test('挂载写入完整 ARIA 契约，默认收起，不移动焦点也不触发回调', () => {
  const { root, input, list, opener, doc, items, api, calls, changes, active } = setup()
  assert.equal(api.isOpen(), false)
  assert.equal(root.getAttribute('role'), 'dialog')
  assert.equal(root.getAttribute('aria-modal'), 'true')
  assert.equal(root.getAttribute('hidden'), '')
  assert.equal(input.getAttribute('role'), 'combobox')
  assert.equal(input.getAttribute('aria-autocomplete'), 'list')
  assert.equal(input.getAttribute('aria-expanded'), 'false')
  assert.ok(list.getAttribute('id'))
  assert.equal(input.getAttribute('aria-controls'), list.getAttribute('id'))
  assert.equal(new Set(items.map(item => item.getAttribute('id'))).size, 5)
  active(null)
  assert.equal(doc.activeElement, opener)
  assert.deepEqual([calls, changes], [[], []])
})

test('open 聚焦搜索框并高亮首个可用项，close 还焦到打开前的元素', () => {
  const { api, doc, input, opener, root, create, active, changes } = setup()
  api.open()
  api.open()
  assert.equal(doc.activeElement, input)
  assert.equal(root.getAttribute('hidden'), null)
  assert.equal(input.getAttribute('aria-expanded'), 'true')
  active(create)
  api.close()
  api.close()
  assert.equal(doc.activeElement, opener)
  assert.equal(root.getAttribute('hidden'), '')
  assert.equal(input.getAttribute('aria-expanded'), 'false')
  active(null)
  assert.deepEqual(changes, [true, false])
})

test('还焦跟随每次打开前的焦点，而非首次记录的元素', () => {
  const { api, doc, opener, field } = setup()
  for (const from of [opener, field, opener]) {
    from.focus()
    api.toggle()
    assert.equal(api.isOpen(), true)
    api.toggle()
    assert.equal(doc.activeElement, from)
  }
})

test('面板内其他控件带 data-autofocus 或排在搜索框之前，仍聚焦搜索框', () => {
  const { api, doc, el, root, input } = setup()
  const close = el('button', { 'data-autofocus': '' })
  root.append(close, ...root.children.filter(node => node !== close))
  api.open()
  assert.equal(doc.activeElement, input)
})

test('打开时 Tab 在面板内循环，锁定页面滚动并显示遮罩，点击遮罩关闭', () => {
  const { api, doc, press, root, input, extra, opener } = setup()
  const backdrop = root.previousElementSibling
  assert.equal(backdrop.getAttribute('data-craft-dialog-backdrop'), '')
  api.open()
  assert.equal(backdrop.getAttribute('hidden'), null)
  assert.equal(doc.body.style.getPropertyValue('overflow-y'), 'hidden')
  extra.focus()
  assert.ok(press('Tab').defaultPrevented)
  assert.equal(doc.activeElement, input)
  press('Tab', { shiftKey: true })
  assert.equal(doc.activeElement, extra)
  backdrop.fire('pointerdown')
  backdrop.fire('click')
  assert.equal(api.isOpen(), false)
  assert.equal(doc.activeElement, opener)
  assert.equal(doc.body.style.getPropertyValue('overflow-y'), '')
})

// —— 快捷键 ——

test('Meta+K 与 Ctrl+K 均可开关，拦截浏览器默认行为，大写锁定时同样有效', () => {
  for (const [key, props] of HOTKEYS) {
    const { api, press, doc, opener } = setup()
    assert.ok(press(key, props).defaultPrevented)
    assert.equal(api.isOpen(), true)
    assert.ok(press(key.toUpperCase(), props).defaultPrevented)
    assert.equal(api.isOpen(), false)
    assert.equal(doc.activeElement, opener)
  }
})

test('修饰键须精确匹配，宿主已处理或输入法组合中的按键不响应', () => {
  const { api, press } = setup()
  for (const props of [
    {}, { metaKey: true, ctrlKey: true }, { metaKey: true, shiftKey: true }, { ctrlKey: true, altKey: true },
    { metaKey: true, defaultPrevented: true }, { metaKey: true, isComposing: true }, { metaKey: true, keyCode: 229 },
  ]) press('k', props)
  press('j', { metaKey: true })
  press(undefined, { metaKey: true })
  assert.equal(api.isOpen(), false)
})

test('按住快捷键连发时只切换一次，但持续拦截默认行为', () => {
  const { api, hotkey } = setup()
  hotkey()
  for (let i = 0; i < 3; i++) assert.ok(hotkey({ repeat: true }).defaultPrevented)
  assert.equal(api.isOpen(), true)
})

test('焦点在外部可编辑区域时快捷键让位，非文本与只读控件不受影响', () => {
  const { api, el, doc, field, editor, hotkey } = setup()
  const area = el('textarea'), inner = el('span', { tabindex: '0' })
  editor.append(inner)
  doc.body.append(area)
  for (const node of [field, editor, inner, area]) {
    node.focus()
    assert.equal(hotkey().defaultPrevented, false)
    assert.equal(api.isOpen(), false)
  }
  for (const attrs of [{ type: 'checkbox' }, { readonly: '' }]) {
    const node = el('input', attrs)
    doc.body.append(node)
    node.focus()
    hotkey()
    assert.equal(api.isOpen(), true)
    api.close()
  }
})

test('shortcutInEditable 允许在可编辑区域唤起，并还焦到该区域', () => {
  const { api, doc, field, hotkey } = setup({ shortcutInEditable: true })
  field.focus()
  assert.ok(hotkey().defaultPrevented)
  assert.equal(api.isOpen(), true)
  hotkey()
  assert.equal(doc.activeElement, field)
})

test('shortcut 可自定义、可为数组、可关闭，无效写法被忽略', () => {
  const custom = setup({ shortcut: 'Ctrl+Shift+P' })
  custom.hotkey()
  assert.equal(custom.api.isOpen(), false)
  custom.press('P', { ctrlKey: true, shiftKey: true })
  assert.equal(custom.api.isOpen(), true)

  const several = setup({ shortcut: ['Cmd+J', '/'] })
  several.press('j', { metaKey: true })
  several.press('j', { metaKey: true })
  assert.deepEqual(several.changes, [true, false])
  several.press('/')
  assert.equal(several.api.isOpen(), true)

  for (const shortcut of [false, null, '', [], 'Hyper+k', 'constructor+k', 'Meta+']) {
    const { api, press } = setup({ shortcut })
    for (const hotkey of HOTKEYS) press(...hotkey)
    press('')
    assert.equal(api.isOpen(), false, String(shortcut))
  }
})

test('非拉丁键盘布局按物理键位识别，拉丁布局以字符为准', () => {
  const { api, press } = setup()
  press('л', { ctrlKey: true, code: 'KeyK' })
  assert.equal(api.isOpen(), true)
  api.close()
  press('t', { ctrlKey: true, code: 'KeyK' })
  assert.equal(api.isOpen(), false)
})

test('面板被移出文档后快捷键不再拦截按键', () => {
  const { api, root, hotkey } = setup()
  root.remove()
  assert.equal(hotkey().defaultPrevented, false)
  assert.equal(api.isOpen(), false)
})

// —— 过滤、分组与空态 ——

test('按文本与 data-keywords 过滤，忽略大小写与全角，多个词须全部命中', () => {
  const { api, type, visible, create, openFile, remove, theme, zoom, items } = setup()
  api.open()
  for (const [query, expected] of [
    ['文件', [create, openFile, remove]], ['DARK', [theme]], ['ｚｏｏｍ', [zoom]], ['load', [openFile]],
    ['文件 create', [create]], ['create zoom', []], ['  ', items], ['', items],
  ]) {
    type(query)
    assert.deepEqual(visible(), expected, query)
  }
})

test('跳字也能命中，但不跨关键词拼接，乱序不命中', () => {
  const { api, type, visible, create, theme, zoom } = setup()
  api.open()
  for (const [query, expected] of [['新文', [create]], ['zmi', [zoom]], ['thm', [theme]], ['文新', []], ['darklight', []]]) {
    type(query)
    assert.deepEqual(visible(), expected, query)
  }
})

test('初始高亮优先连续命中项，避免 Enter 执行跳字命中的命令', () => {
  const { api, files, option, type, press, calls, visible, items } = setup()
  const loose = option('Show report'), exact = option('Sort')
  files.append(loose, exact)
  items.push(loose, exact)
  api.open()
  type('sort')
  assert.deepEqual(visible(), [loose, exact])
  press('Enter')
  assert.deepEqual(calls, [['Sort', 'Sort']])
})

test('无匹配的分组自动隐藏，匹配恢复后重新显示', () => {
  const { api, type, files, view } = setup()
  api.open()
  const hidden = () => [files, view].map(group => group.getAttribute('hidden') !== null)
  for (const [query, expected] of [['zoom', [true, false]], ['新建', [false, true]], ['xyz', [true, true]], ['', [false, false]]]) {
    type(query)
    assert.deepEqual(hidden(), expected, query)
  }
})

test('空态节点随结果切换，无高亮时 Enter 只拦截不执行', () => {
  const { api, type, empty, active, press, calls, create } = setup()
  api.open()
  assert.equal(empty.getAttribute('hidden'), '')
  type('不存在')
  assert.equal(empty.getAttribute('hidden'), null)
  active(null)
  press('ArrowDown')
  active(null)
  assert.ok(press('Enter').defaultPrevented)
  assert.deepEqual(calls, [])
  assert.equal(api.isOpen(), true)
  type('')
  assert.equal(empty.getAttribute('hidden'), '')
  active(create)
})

test('仅剩禁用项时显示该项而非空态，但不可高亮、不可执行', () => {
  const { api, type, empty, visible, remove, press, active, calls } = setup()
  api.open()
  type('delete')
  assert.deepEqual(visible(), [remove])
  assert.equal(empty.getAttribute('hidden'), '')
  for (const key of ['ArrowDown', 'End', 'Enter']) press(key)
  active(null)
  remove.fire('click')
  assert.deepEqual(calls, [])
})

test('宿主自行隐藏的选项与分组不被过滤逻辑显示，也不计入结果', () => {
  const { api, type, zoom, view, theme, empty, press, active, create, openFile } = setup()
  zoom.setAttribute('hidden', '')
  api.open()
  type('zoom')
  assert.equal(empty.getAttribute('hidden'), null)
  type('')
  assert.equal(zoom.getAttribute('hidden'), '')
  press('End')
  active(theme)
  view.setAttribute('hidden', '')
  api.sync()
  active(create)
  press('End')
  active(openFile)
  type('新建')
  type('')
  assert.equal(view.getAttribute('hidden'), '')
})

// —— 键盘导航 ——

test('方向键双向循环，Home / End 跳到首末，跳过禁用项并滚动到可见', () => {
  const { api, press, active, create, openFile, theme, zoom } = setup()
  api.open()
  for (const [key, expected] of [
    ['ArrowDown', openFile], ['ArrowDown', theme], ['ArrowDown', zoom], ['ArrowDown', create],
    ['ArrowUp', zoom], ['ArrowUp', theme], ['ArrowUp', openFile], ['End', zoom], ['Home', create],
  ]) {
    const { scrolls } = expected
    assert.ok(press(key).defaultPrevented)
    active(expected)
    assert.equal(expected.scrolls, scrolls + 1)
  }
})

test('过滤后只在可见项间导航，带修饰键的按键交给浏览器', () => {
  const { api, type, press, active, create, openFile } = setup()
  api.open()
  type('文件')
  for (const expected of [openFile, create, openFile]) {
    press('ArrowDown')
    active(expected)
  }
  for (const props of [{ shiftKey: true }, { altKey: true }, { ctrlKey: true }, { metaKey: true }]) {
    for (const key of ['Home', 'End', 'ArrowUp', 'Enter']) assert.equal(press(key, props).defaultPrevented, false)
  }
  active(openFile)
})

test('Enter 先关闭并还焦，再以选项与取值触发 onSelect，回调内可重新打开', () => {
  const seen = []
  const env = setup({
    onSelect(option, value) {
      seen.push([option, value, env.api.isOpen(), env.doc.activeElement])
      if (seen.length === 1) env.api.open()
    },
  })
  env.api.open()
  assert.ok(env.press('Enter').defaultPrevented)
  assert.equal(env.api.isOpen(), true)
  env.press('ArrowDown')
  env.press('Enter')
  assert.deepEqual(seen, [[env.create, 'new', false, env.opener], [env.openFile, '打开文件', false, env.opener]])
})

test('按住 Enter 打开面板后的连发不会执行命令', () => {
  const { api, press, calls } = setup()
  api.open()
  assert.ok(press('Enter', { repeat: true }).defaultPrevented)
  assert.deepEqual(calls, [])
  assert.equal(api.isOpen(), true)
})

test('焦点在面板内其他控件上时，Enter 与方向键保留原生行为', () => {
  const { api, extra, press, active, create, calls } = setup()
  api.open()
  extra.focus()
  for (const key of ['Enter', 'ArrowDown', 'Home']) assert.equal(press(key).defaultPrevented, false)
  active(create)
  assert.deepEqual(calls, [])
})

test('Escape 先清空检索词并恢复列表，再按才关闭，长按不连续触发', () => {
  const { api, type, press, visible, input, items, doc, opener, active, create, extra } = setup()
  api.open()
  type('zoom')
  extra.focus()
  assert.ok(press('Escape').defaultPrevented)
  assert.equal(input.value, '')
  assert.equal(api.isOpen(), true)
  assert.deepEqual(visible(), items)
  active(create)
  press('Escape', { repeat: true })
  assert.equal(api.isOpen(), true)
  assert.ok(press('Escape').defaultPrevented)
  assert.equal(api.isOpen(), false)
  assert.equal(doc.activeElement, opener)
})

test('叠在对话框之上时 Escape 只关闭面板，焦点回到对话框内', () => {
  const { api, el, doc, root, press } = setup()
  const inner = el('button'), panel = el('div', {}, inner)
  root.before(panel)
  const sheet = attachDialogSheet(panel)
  sheet.open()
  api.open()
  press('Escape')
  assert.deepEqual([api.isOpen(), sheet.isOpen(), doc.activeElement], [false, true, inner])
  press('Escape')
  assert.equal(sheet.isOpen(), false)
})

// —— 输入法 ——

test('组合期间 Enter / Escape / 方向键均不触发，也不过滤，结束后立即过滤', () => {
  const { api, input, type, press, visible, items, create, active, calls } = setup()
  api.open()
  input.fire('compositionstart')
  type('xin')
  assert.deepEqual(visible(), items)
  for (const key of ['Enter', 'Escape', 'ArrowDown', 'End']) {
    assert.equal(press(key, { isComposing: true }).defaultPrevented, false)
    assert.equal(press(key).defaultPrevented, false)
  }
  assert.equal(input.value, 'xin')
  active(create)
  input.value = '新建'
  input.fire('compositionend')
  assert.deepEqual(visible(), [create])
  assert.equal(api.isOpen(), true)
  assert.deepEqual(calls, [])
})

test('Safari 在 compositionend 之后派发的 229 按键不误触', () => {
  const { api, input, type, press, calls } = setup()
  api.open()
  input.fire('compositionstart')
  input.fire('compositionend')
  for (const key of ['Enter', 'Escape']) press(key, { keyCode: 229 })
  type('zoom')
  press('Escape', { keyCode: 229 })
  assert.equal(input.value, 'zoom')
  assert.equal(api.isOpen(), true)
  press('Enter', { keyCode: 13 })
  assert.deepEqual(calls, [['Zoom In', 'Zoom In']])
})

test('组合未结束就关闭，再次打开后键盘与过滤恢复正常', () => {
  const { api, input, type, press, active, openFile, zoom } = setup()
  api.open()
  input.fire('compositionstart')
  api.close()
  api.open()
  press('ArrowDown')
  active(openFile)
  type('zoom')
  active(zoom)
})

// —— 指针 ——

test('点击选项内部元素即执行，按下不失焦，禁用项、标题与关闭后的点击无效', () => {
  const { api, el, theme, remove, files, list, calls } = setup()
  const icon = el('span')
  theme.append(icon)
  theme.fire('click')
  api.open()
  assert.ok(list.fire('mousedown').defaultPrevented)
  for (const node of [remove, files.children[0], list]) node.fire('click')
  assert.deepEqual(calls, [])
  icon.fire('click')
  icon.fire('click')
  assert.deepEqual(calls, [['切换主题', '切换主题']])
  assert.equal(api.isOpen(), false)
})

// —— 句柄 ——

test('setQuery 写入检索词、通知宿主并过滤，打开前设置的值得以保留', () => {
  const { api, input, visible, zoom, active, items } = setup()
  const heard = []
  input.addEventListener('input', () => heard.push(input.value))
  api.setQuery('zoom')
  active(null)
  api.open()
  assert.deepEqual(visible(), [zoom])
  active(zoom)
  api.setQuery('zoom')
  api.setQuery(null)
  assert.deepEqual(visible(), items)
  api.setQuery(404)
  assert.deepEqual(heard, ['zoom', '', '404'])
})

test('关闭后再次打开时检索词与高亮重置', () => {
  const { api, input, type, press, visible, items, active, create } = setup()
  api.open()
  type('文件')
  press('End')
  api.close()
  api.open()
  assert.equal(input.value, '')
  assert.deepEqual(visible(), items)
  active(create)
  api.close()
  api.setQuery('dark')
  api.open()
  assert.equal(input.value, 'dark')
})

test('绕过框架改写的 value setter 写入，受控输入框可感知变化', () => {
  const { api, input } = setup()
  let stored = '', tracked = 0
  Object.defineProperty(Object.getPrototypeOf(input), 'value', {
    configurable: true, get() { return stored }, set(value) { stored = value },
  })
  Object.defineProperty(input, 'value', { configurable: true, get: () => stored, set() { tracked++ } })
  try {
    api.setQuery('zoom')
    assert.deepEqual([stored, tracked], ['zoom', 0])
  } finally {
    delete Object.getPrototypeOf(input).value
  }
})

test('sync 纳入新增选项与分组，保留仍可用的高亮，移除的选项还原属性', () => {
  const { api, el, option, list, view, theme, zoom, type, press, active, visible, items } = setup()
  api.open()
  type('zoom')
  const added = option('Zoom Out'), group = el('div', { role: 'group' }, added)
  list.append(group)
  items.push(added)
  api.sync()
  active(zoom)
  press('ArrowDown')
  active(added)
  assert.deepEqual(visible(), [zoom, added])
  theme.remove()
  zoom.remove()
  api.sync()
  assert.deepEqual(Object.fromEntries(theme.attrs), { role: 'option', 'data-keywords': 'theme dark light' })
  assert.equal(view.getAttribute('hidden'), '')
  active(added)
  added.setAttribute('aria-disabled', 'true')
  press('Enter')
  assert.equal(api.isOpen(), true)
  api.sync()
  active(null)
})

test('替换空白与重复的选项 id，保留有效 id', () => {
  const { api, option, files } = setup()
  const [a, b, c] = [option('a', { id: 'keep' }), option('b', { id: 'keep' }), option('c', { id: 'x y' })]
  files.append(a, b, c)
  api.sync()
  const ids = [a, b, c].map(item => item.getAttribute('id'))
  assert.equal(ids[0], 'keep')
  assert.equal(new Set(ids).size, 3)
  assert.ok(ids.every(id => !/\s/.test(id)))
})

test('trigger 点击切换面板并同步 aria-expanded，还焦到触发器', () => {
  const env = setup({ shortcut: false })
  const trigger = env.el('button')
  env.doc.body.append(trigger)
  const api = env.attach({ trigger })
  trigger.fire('click')
  assert.equal(api.isOpen(), true)
  assert.equal(trigger.getAttribute('aria-expanded'), 'true')
  api.close()
  assert.equal(env.doc.activeElement, trigger)
  api.destroy()
  assert.equal(trigger.attrs.size, 0)
})

test('打开过程中宿主在焦点回调内关闭或销毁，不残留打开状态', () => {
  for (const name of ['close', 'destroy']) {
    // 宿主以 hidden 标记收起态，销毁还原后面板仍不可聚焦。
    const { api, input, doc, root, changes } = setup({ rootAttrs: { hidden: '' } })
    input.onfocus = () => api[name]()
    api.open()
    assert.equal(api.isOpen(), false)
    assert.ok(!root.contains(doc.activeElement))
    assert.equal(doc.body.style.getPropertyValue('overflow-y'), '')
    assert.ok(!changes.includes(true))
  }
})

// —— 销毁 ——

test('打开且过滤中销毁：归还焦点，还原全部属性与监听，不触发回调，可重复调用', () => {
  const { api, type, doc, opener, dump, before, listenerCount, changes, calls, hotkey, input } = setup()
  api.open()
  type('zoom')
  api.destroy()
  assert.equal(doc.activeElement, opener)
  assert.equal(doc.body.style.getPropertyValue('overflow-y'), '')
  for (let i = 0; i < 3; i++) {
    api.destroy()
    api.open()
    api.toggle()
    api.sync()
    api.close()
    api.setQuery('x')
    assert.equal(hotkey().defaultPrevented, false)
    assert.equal(api.isOpen(), false)
    assert.equal(input.value, 'zoom')
    assert.deepEqual(dump(), before)
    assert.equal(listenerCount(), 0)
  }
  assert.deepEqual([changes, calls], [[true], []])
})

test('重复挂载由新实例接管，旧句柄失效，反复 50 次不累积监听', () => {
  const { api, attach, hotkey, dump, before, listenerCount } = setup()
  const next = attach()
  api.open()
  assert.equal(next.isOpen(), false)
  hotkey()
  assert.deepEqual([api.isOpen(), next.isOpen()], [false, true])
  api.destroy()
  assert.equal(next.isOpen(), true)
  next.destroy()
  for (let i = 0; i < 50; i++) {
    const again = attach()
    again.open()
    again.destroy()
  }
  assert.deepEqual(dump(), before)
  assert.equal(listenerCount(), 0)
})

test('非法入参或缺少搜索框、列表时返回安全空句柄且不留痕迹，options 可为 null', () => {
  const { doc, el, dump, listenerCount } = page()
  const bare = el('div'), noList = el('div', {}, el('input')), noInput = el('div', {}, el('div', { role: 'listbox' }))
  const nested = el('div', {}, el('div', { role: 'listbox' }, el('input')))
  const valid = el('div', {}, el('input'), el('div', { role: 'listbox' })), outside = el('input')
  doc.body.append(bare, noList, noInput, nested, valid, outside)
  const before = dump()
  for (const args of [
    [], [null], ['#palette'], [{}], [doc], [bare], [noList], [noInput], [nested],
    [valid, { input: outside }], [valid, { list: null }], [valid, { input: valid }],
  ]) {
    const api = attachCommandPalette(...args)
    for (const name of ['open', 'close', 'toggle', 'setQuery', 'sync', 'destroy']) api[name]()
    assert.equal(api.isOpen(), false)
  }
  assert.deepEqual(dump(), before)
  assert.equal(listenerCount(), 0)
  const api = attachCommandPalette(valid, null)
  api.open()
  assert.equal(api.isOpen(), true)
  api.destroy()
  assert.deepEqual(dump(), before)
})

// —— 样式与护栏 ——

test('样式只用语义 Token，隐藏态、进场与减弱动态完整', () => {
  const css = readFileSync(join(ROOT, 'primitives/craft/command-palette.css'), 'utf8')
  for (const token of ['popover', 'popover-foreground', 'border', 'accent', 'muted-foreground', 'overlay', 'ring', 'radius']) {
    assert.ok(css.includes(`var(--${token})`), token)
  }
  assert.match(css, /\[data-state="closed"\]\[hidden\][^{}]*\[data-empty\]\)\[hidden\]\s*\{\s*display:\s*none/)
  assert.match(css, /@starting-style\s*\{[\s\S]*?opacity:\s*0/)
  assert.match(css, /prefers-reduced-motion: reduce\)\s*\{[^}]*transition:\s*none;[^}]*translate:\s*none/)
  assert.doesNotMatch(css, /#[\da-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\(|\d(?:px|rem|em|ms|s)\b/i)
})

test('verify-invariants 对本原语报告 0 errors / 0 warnings，仅引用仓内模块', () => {
  const files = ['command-palette.mjs', 'command-palette.css', 'index.mjs'].map(name => 'primitives/craft/' + name)
  const { summary, violations } = verify({ target: ROOT, files })
  assert.deepEqual([summary.filesScanned, summary.errors, summary.warnings], [3, 0, 0], JSON.stringify(violations))
  const source = readFileSync(join(ROOT, files[0]), 'utf8')
  assert.deepEqual([...source.matchAll(/^import .* from '(.*)'$/gm)].map(match => match[1]), ['./dialog-sheet.mjs'])
  assert.doesNotMatch(source, /\bimport\(|\brequire\(/)
})
