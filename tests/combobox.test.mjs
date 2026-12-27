import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { verify } from '../scripts/verify-invariants.mjs'
import { attachCombobox } from '../primitives/craft/index.mjs'

const ROOT = join(import.meta.dirname, '..')

// 最小 DOM 替身：树结构、捕获与冒泡、焦点与失焦、:not([attr]) 选择器。
class Node {
  nodeType = 1
  attrs = new Map()
  listeners = []
  children = []
  parentElement = null
  text = ''
  scrolls = 0
  constructor(doc, tag, attrs = {}, children = []) {
    this.ownerDocument = doc
    this.tag = tag
    for (const [name, value] of Object.entries(attrs)) this.setAttribute(name, value)
    this.append(...children)
  }
  get disabled() { return ['button', 'input'].includes(this.tag) && this.attrs.has('disabled') }
  get isConnected() { return this.ownerDocument.body.contains(this) }
  get textContent() { return this.text + this.children.map(node => node.textContent).join('') }
  getAttribute(name) { return this.attrs.get(name) ?? null }
  setAttribute(name, value) { this.attrs.set(name, String(value)) }
  removeAttribute(name) { this.attrs.delete(name) }
  getRootNode() { return this.isConnected ? this.ownerDocument : this.path().at(-1) }
  append(...nodes) {
    for (const node of nodes) {
      node.remove()
      node.parentElement = this
      this.children.push(node)
    }
  }
  remove() {
    this.parentElement?.children.splice(this.parentElement.children.indexOf(this), 1)
    this.parentElement = null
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
      const [, tag, tests] = part.trim().match(/^([a-z]*)((?:\[[^\]]+\]|:not\(\[[^\]]+\]\))*)$/)
      return (!tag || tag === this.tag) && [...tests.matchAll(/(:not\()?\[([\w-]+)(?:="([^"]*)")?\]/g)]
        .every(([, not, name, value]) => !not === (this.attrs.has(name) && (value === undefined || value === this.getAttribute(name))))
    })
  }
  closest(selector) { return this.path().find(node => node.matches(selector)) ?? null }
  querySelectorAll(selector) { return this.flat().filter(node => node.matches(selector)) }
  checkVisibility() { return this.isConnected && !this.path().some(node => node.cssHidden || node.attrs.has('hidden')) }
  scrollIntoView() { this.scrolls++ }
  focus() {
    const { activeElement: last } = this.ownerDocument
    if (last === this) return
    this.ownerDocument.activeElement = this
    last.fire('blur', { relatedTarget: this, bubbles: false })
  }
  dispatchEvent(event) { this.fire(event.type, { bubbles: event.bubbles }) }
  addEventListener(type, handler, capture = false) { this.listeners.push({ type, handler, capture }) }
  removeEventListener(type, handler, capture = false) {
    this.listeners = this.listeners.filter(l => l.type !== type || l.handler !== handler || l.capture !== capture)
  }
  fire(type, { bubbles = true, ...props } = {}) {
    const path = [...this.path(), this.ownerDocument]
    const event = {
      type, target: this, defaultPrevented: false, composedPath: () => path,
      preventDefault() { this.defaultPrevented = true }, ...props,
    }
    for (const capture of [true, false]) {
      for (const node of capture ? path.toReversed() : bubbles ? path : [this]) {
        for (const l of [...node.listeners]) if (l.type === type && l.capture === capture) l.handler(event)
      }
    }
    return event
  }
}

function page() {
  const doc = new Node(null, '#document')
  doc.nodeType = 9
  doc.path = () => []
  doc.getElementById = id => doc.body.flat().find(node => node.getAttribute('id') === id) ?? null
  const el = (tag, attrs, ...children) => new Node(doc, tag, attrs, children)
  doc.body = new Node(doc, 'body')
  doc.activeElement = doc.body
  const li = (text, attrs) => Object.assign(el('li', attrs), { text })
  const listenerCount = () => [doc, doc.body, ...doc.body.flat()].reduce((n, node) => n + node.listeners.length, 0)
  const dump = () => doc.body.flat().map(node => Object.fromEntries(node.attrs))
  return { doc, el, li, listenerCount, dump }
}

// 默认四项：苹果、香蕉（禁用）、樱桃（隐藏）、榴莲。items 可传入 [文本, 属性] 列表。
const FRUITS = [['苹果', { 'data-value': 'apple' }], ['香蕉', { 'aria-disabled': 'true' }], ['樱桃', { hidden: '' }], ['榴莲']]

function setup({ input: i, listbox: l, items: list = FRUITS, ...options } = {}) {
  const env = page()
  const input = Object.assign(env.el('input', i), { value: '' })
  const items = list.map(([text, attrs]) => env.li(text, attrs))
  const listbox = env.el('ul', l, ...items)
  const elsewhere = env.el('button')
  env.doc.body.append(env.el('div', {}, input, listbox), elsewhere)
  const before = env.dump()
  const calls = []
  const attach = extra => attachCombobox(input, listbox, {
    onSelect: (option, value) => calls.push([option.text, value]), ...options, ...extra,
  })
  const api = attach()
  input.focus()
  const press = (key, props) => input.fire('keydown', { key, ...props })
  const check = (open, option = null) => {
    assert.equal(api.isOpen(), open)
    assert.equal(input.getAttribute('aria-expanded'), String(open))
    assert.equal(listbox.getAttribute('data-combobox-state'), open ? 'open' : 'closed')
    assert.equal(listbox.getAttribute('hidden'), open ? null : '')
    assert.equal(api.getActiveOption(), option)
    assert.equal(input.getAttribute('aria-activedescendant'), option && option.getAttribute('id'))
    for (const item of listbox.querySelectorAll('[role="option"]')) {
      assert.equal(item.getAttribute('aria-selected'), String(item === option))
      assert.equal(item.getAttribute('data-combobox-active'), String(item === option))
    }
  }
  return { ...env, input, items, listbox, elsewhere, before, calls, attach, api, press, check }
}

const letters = (...names) => names.map(name => [name])

// —— ARIA 绑定 ——

test('挂载写入完整 ARIA 契约，默认收起，不触发回调也不移动焦点', () => {
  const { input, listbox, items, calls, check } = setup()
  check(false)
  assert.equal(input.getAttribute('role'), 'combobox')
  assert.equal(input.getAttribute('aria-autocomplete'), 'list')
  assert.equal(input.getAttribute('data-craft-combobox'), '')
  assert.equal(listbox.getAttribute('role'), 'listbox')
  assert.ok(listbox.getAttribute('id'))
  assert.equal(input.getAttribute('aria-controls'), listbox.getAttribute('id'))
  assert.ok(items.every(item => item.getAttribute('role') === 'option'))
  assert.equal(new Set(items.map(item => item.getAttribute('id'))).size, 4)
  assert.deepEqual(calls, [])
})

test('保留宿主有效 id，替换空白、含空格与重复的 id，自动 id 避开已占用的值', () => {
  const { listbox, items, input, doc, el, li, api } = setup({
    listbox: { id: 'fruits' }, items: [['a', { id: 'keep' }], ['b', { id: 'x y' }], ['c', { id: 'keep' }], ['d', { id: '' }]],
  })
  const ids = () => items.map(item => item.getAttribute('id'))
  assert.equal(listbox.getAttribute('id'), 'fruits')
  assert.equal(input.getAttribute('aria-controls'), 'fruits')
  assert.equal(ids()[0], 'keep')
  assert.equal(new Set(ids()).size, 4)
  assert.ok(ids().every(id => id && !/\s/.test(id)))
  const taken = 'craft-combobox-' + (Number(ids()[3].match(/\d+$/)[0]) + 1)
  doc.body.append(el('div', { id: taken }))
  const added = li('e')
  listbox.append(added)
  api.sync()
  assert.notEqual(added.getAttribute('id'), taken)
})

test('选项识别：分组标题不计入，嵌套匹配只取最外层，selector 可覆盖', () => {
  const { listbox, api, el, li, press } = setup({ items: [] })
  const title = li('水果', { role: 'presentation' })
  const inner = el('span', { 'data-value': 'inner' })
  const a = el('div', { role: 'option', 'data-value': 'a' }, inner), b = el('div', { 'data-value': 'b' })
  listbox.append(title, el('div', { role: 'group' }, a, b))
  api.sync()
  assert.equal(title.getAttribute('role'), 'presentation')
  assert.equal(inner.getAttribute('role'), null)
  for (const expected of [a, b, a]) {
    press('ArrowDown')
    assert.equal(api.getActiveOption(), expected)
  }
  const custom = setup({ items: [['a', { class: 'row' }], ['b']], selector: '[class="row"]' })
  custom.press('ArrowUp')
  custom.check(true, custom.items[0])
  assert.equal(custom.items[1].getAttribute('role'), null)
})

test('组件自身位于匹配选择器的祖先内时，选项仍能识别', () => {
  const { doc, el, li } = page()
  const input = el('input'), option = li('a'), listbox = el('ul', {}, option)
  doc.body.append(el('li', {}, input, listbox))
  const api = attachCombobox(input, listbox)
  input.fire('keydown', { key: 'ArrowDown' })
  assert.equal(api.getActiveOption(), option)
})

// —— 键盘导航 ——

test('ArrowDown 打开并高亮首项，ArrowUp 打开并高亮末项，均阻止光标移动', () => {
  for (const [key, index] of [['ArrowDown', 0], ['ArrowUp', 3]]) {
    const { press, items, check } = setup()
    assert.ok(press(key).defaultPrevented)
    check(true, items[index])
    assert.equal(items[index].scrolls, 1)
  }
})

test('方向键双向循环，跳过 aria-disabled 与 hidden 项', () => {
  const { press, items: [a, , , d], check } = setup()
  for (const [key, option] of [
    ['ArrowDown', a], ['ArrowDown', d], ['ArrowDown', a], ['ArrowUp', d], ['ArrowUp', a],
  ]) {
    press(key)
    check(true, option)
  }
})

test('原生 disabled、非表单元素的 disabled 属性、隐藏分组与 CSS 隐藏项同样跳过', () => {
  const { listbox, api, el, li, press, check } = setup({ items: [] })
  const css = li('css')
  css.cssHidden = true
  const a = li('a'), b = li('b')
  listbox.append(
    el('button', { role: 'option', disabled: '' }), li('x', { disabled: '' }), a,
    el('div', { role: 'group', hidden: '' }, li('y')), li('z', { 'aria-hidden': 'true' }), css, b,
  )
  api.sync()
  for (const option of [a, b, a]) {
    press('ArrowDown')
    check(true, option)
  }
})

test('Home / End 跳至首尾可用项，收起时保留原生光标移动', () => {
  const { press, items, check } = setup({
    items: [['a', { 'aria-disabled': 'true' }], ['b'], ['c'], ['d'], ['e', { hidden: '' }]],
  })
  for (const key of ['Home', 'End']) assert.equal(press(key).defaultPrevented, false)
  check(false)
  press('ArrowDown')
  assert.ok(press('End').defaultPrevented)
  check(true, items[3])
  assert.ok(press('Home').defaultPrevented)
  check(true, items[1])
})

test('没有可用选项时可以打开但无高亮，Enter 与 Home 不拦截', () => {
  for (const items of [[], [['a', { disabled: '' }], ['b', { hidden: '' }]]]) {
    const { press, check, calls } = setup({ items })
    for (const key of ['ArrowDown', 'ArrowUp']) press(key)
    check(true)
    for (const key of ['Home', 'End', 'Enter']) assert.equal(press(key).defaultPrevented, false)
    assert.deepEqual(calls, [])
  }
})

test('Enter 选中高亮项并收起，回调时 DOM 已收起；无高亮或已收起时放行表单提交', () => {
  const seen = []
  const env = setup({ onSelect: (option, value) => seen.push([option, value, env.api.isOpen()]) })
  assert.equal(env.press('Enter').defaultPrevented, false)
  env.api.open()
  assert.equal(env.press('Enter').defaultPrevented, false)
  env.check(true)
  env.press('ArrowDown')
  assert.ok(env.press('Enter').defaultPrevented)
  env.check(false)
  assert.deepEqual(seen, [[env.items[0], 'apple', false]])
})

test('value 依次取 data-value、value 属性与去空白文本，空 data-value 有效', () => {
  const { press, calls } = setup({
    items: [['a', { 'data-value': '', value: 'x' }], ['b', { value: '7' }], ['  c  ']],
  })
  for (const steps of [1, 2, 3]) {
    for (let n = 0; n < steps; n++) press('ArrowDown')
    press('Enter')
  }
  assert.deepEqual(calls.map(([, value]) => value), ['', '7', 'c'])
})

test('高亮项在按 Enter 前被禁用时不会选中，也不会误提交表单', () => {
  const { press, items, calls } = setup()
  press('ArrowDown')
  items[0].setAttribute('aria-disabled', 'true')
  assert.ok(press('Enter').defaultPrevented)
  assert.deepEqual(calls, [])
})

test('Escape 收起并清除高亮，已收起时放行给外层弹窗，默认不清空输入', () => {
  const { input, press, check, calls } = setup()
  input.value = 'ap'
  press('ArrowDown')
  assert.ok(press('Escape').defaultPrevented)
  check(false)
  assert.equal(press('Escape').defaultPrevented, false)
  assert.equal(input.value, 'ap')
  assert.deepEqual(calls, [])
})

test('clearOnEscape 先收起后清空并派发 input，空值与只读时放行', () => {
  const { input, press, check } = setup({ clearOnEscape: true })
  const seen = []
  input.addEventListener('input', () => seen.push(input.value))
  input.value = 'ap'
  press('ArrowDown')
  press('Escape')
  check(false)
  assert.equal(input.value, 'ap')
  assert.ok(press('Escape').defaultPrevented)
  assert.equal(input.value, '')
  assert.deepEqual(seen, [''])
  assert.equal(press('Escape').defaultPrevented, false)
  Object.assign(input, { value: 'x', readOnly: true })
  assert.equal(press('Escape').defaultPrevented, false)
  assert.equal(input.value, 'x')
})

test('clearOnEscape 走原型上的 value setter，受控框架能感知变化', () => {
  const env = page()
  class Input extends Node {
    raw = 'ap'
    get value() { return this.raw }
    set value(next) { this.raw = next }
  }
  const input = new Input(env.doc, 'input'), listbox = env.el('ul')
  env.doc.body.append(input, listbox)
  // 模拟 React 在实例上劫持 value，经由它写入的变化会被当作已知而忽略。
  let tracked = 0
  Object.defineProperty(input, 'value', { get: () => input.raw, set(next) { tracked++; input.raw = next } })
  attachCombobox(input, listbox, { clearOnEscape: true })
  input.fire('keydown', { key: 'Escape' })
  assert.deepEqual([input.raw, tracked], ['', 0])
})

test('修饰键、已处理事件与无关按键均不拦截', () => {
  const { press, check, calls } = setup()
  for (const props of [{ shiftKey: true }, { ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
    assert.equal(press('ArrowDown', props).defaultPrevented, false)
  }
  press('ArrowDown', { defaultPrevented: true })
  for (const key of ['a', ' ', 'Tab', 'ArrowLeft']) assert.equal(press(key).defaultPrevented, false)
  check(false)
  assert.deepEqual(calls, [])
})

// —— IME ——

test('输入法组合期间绝不拦截方向键、Home / End、Enter 与 Escape', () => {
  const { input, press, items, check, calls } = setup({ clearOnEscape: true })
  const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', 'Escape']
  input.value = 'ping'
  for (const key of keys) assert.equal(press(key, { isComposing: true }).defaultPrevented, false)
  check(false)
  assert.equal(input.value, 'ping')
  press('ArrowDown')
  for (const key of keys) assert.equal(press(key, { isComposing: true }).defaultPrevented, false)
  check(true, items[0])
  assert.deepEqual(calls, [])
})

test('Safari 确认候选词的 Enter（keyCode 229）不误选，随后的 Enter 正常选中', () => {
  const { press, items, check, calls } = setup()
  press('ArrowDown')
  assert.equal(press('Enter', { isComposing: false, keyCode: 229 }).defaultPrevented, false)
  check(true, items[0])
  press('Enter', { keyCode: 13 })
  assert.equal(calls.length, 1)
})

// —— 指针与失焦 ——

test('鼠标 pointerdown 先于失焦直接选中，后续 click 不重复触发', () => {
  const { el, items, input, press, check, calls, elsewhere } = setup()
  const icon = el('span')
  items[3].append(icon)
  press('ArrowDown')
  icon.fire('pointerdown', { button: 0, pointerType: 'mouse' })
  check(false)
  assert.deepEqual(calls, [['榴莲', '榴莲']])
  input.focus()
  elsewhere.focus()
  items[3].fire('click', { detail: 1 })
  assert.equal(calls.length, 1)
})

test('onSelect 内重新打开（多选场景）时，同一次按压只选中一次', () => {
  const env = setup({ onSelect(option) { env.calls.push(option.text); env.api.open() } })
  env.api.open()
  for (let n = 1; n <= 2; n++) {
    env.items[0].fire('pointerdown', { button: 0 })
    env.items[0].fire('click', { detail: 1 })
    assert.equal(env.calls.length, n)
  }
  env.check(true)
})

test('触摸按下不选中以便滚动，抬起后的 click 选中；辅助技术的 click 同样有效', () => {
  const { api, items, check, calls } = setup()
  api.open()
  items[0].fire('pointerdown', { button: 0, pointerType: 'touch' })
  check(true)
  assert.deepEqual(calls, [])
  items[0].fire('click', { detail: 1 })
  check(false)
  api.open()
  items[3].fire('click', { detail: 0 })
  assert.deepEqual(calls.map(([text]) => text), ['苹果', '榴莲'])
})

test('右键、禁用项、分组标题与留白不选中也不收起，且不夺走输入框焦点', () => {
  const { api, li, listbox, items, check, calls } = setup()
  const title = li('标题', { role: 'presentation' })
  listbox.append(title)
  api.open()
  items[0].fire('pointerdown', { button: 2 })
  for (const node of [items[1], title, listbox]) {
    node.fire('pointerdown', { button: 0 })
    assert.ok(node.fire('mousedown').defaultPrevented)
    node.fire('click', { detail: 1 })
  }
  check(true)
  assert.deepEqual(calls, [])
})

test('外部按下在捕获阶段收起，输入框内按下不收起', () => {
  const { api, doc, input, elsewhere, check, calls } = setup()
  api.open()
  input.fire('pointerdown')
  check(true)
  elsewhere.addEventListener('pointerdown', () => check(false))
  elsewhere.fire('pointerdown')
  check(false)
  assert.ok(doc.listeners.every(l => l.capture))
  assert.deepEqual(calls, [])
})

test('Tab 离开收起；焦点移入列表时保持打开，收起时还焦输入框', () => {
  const { api, doc, input, items, listbox, elsewhere, check } = setup()
  api.open()
  assert.ok([listbox, ...items].every(node => node.getAttribute('tabindex') === '-1'))
  elsewhere.focus()
  check(false)
  assert.equal(doc.activeElement, elsewhere)
  input.focus()
  api.open()
  items[0].focus()
  check(true)
  api.close()
  check(false)
  assert.equal(doc.activeElement, input)
})

// —— 动态过滤 ——

test('sync() 保留仍可用的高亮，被过滤后清除且不误选，再按方向键从首项开始', () => {
  const { api, press, items: [a, b, c], check, calls } = setup({ items: letters('a', 'b', 'c') })
  press('ArrowDown')
  press('ArrowDown')
  a.setAttribute('hidden', '')
  api.sync()
  check(true, b)
  b.setAttribute('hidden', '')
  api.sync()
  check(true)
  assert.equal(press('Enter').defaultPrevented, false)
  press('ArrowDown')
  check(true, c)
  a.removeAttribute('hidden')
  api.sync()
  press('ArrowDown')
  check(true, a)
  assert.deepEqual(calls, [])
})

test('sync() 绑定新增选项、还原移除选项，重排后按新顺序导航', () => {
  const { api, press, li, listbox, items: [a, b], check } = setup({ items: [['a', { id: 'a', 'aria-selected': 'true' }], ['b']] })
  press('ArrowDown')
  a.remove()
  const c = li('c')
  listbox.append(c, b)
  api.sync()
  check(true)
  assert.deepEqual(Object.fromEntries(a.attrs), { id: 'a', 'aria-selected': 'true' })
  for (const option of [c, b, c]) {
    press('ArrowDown')
    check(true, option)
  }
})

test('未调用 sync() 就移除的选项不会被高亮，open() 自带一次同步', () => {
  const { api, press, li, listbox, items: [a, b, c], check } = setup({ items: letters('a', 'b', 'c') })
  press('ArrowDown')
  b.remove()
  press('ArrowDown')
  check(true, c)
  const d = li('d')
  listbox.append(d)
  api.open()
  check(true, c)
  press('ArrowDown')
  check(true, d)
  press('ArrowDown')
  check(true, a)
})

// —— API、重入与卫生 ——

test('open / close 幂等，禁用的输入框不能打开', () => {
  const { api, input, press, check } = setup()
  api.close()
  api.open()
  api.open()
  check(true)
  api.close()
  api.close()
  check(false)
  for (const name of ['disabled', 'aria-disabled']) {
    input.setAttribute(name, 'true')
    api.open()
    assert.equal(press('ArrowDown').defaultPrevented, false)
    check(false)
    input.removeAttribute(name)
  }
})

test('onSelect 内销毁不再改写已还原的属性', () => {
  const env = setup({ onSelect() { env.api.destroy() } })
  env.press('ArrowDown')
  env.press('Enter')
  assert.deepEqual(env.dump(), env.before)
  assert.equal(env.listenerCount(), 0)
})

test('重复挂载由后者接管，旧句柄失效且不影响新实例', () => {
  const { api, attach, press, items, calls, dump, before, listenerCount } = setup()
  const count = listenerCount()
  api.open()
  const next = attach()
  assert.equal(listenerCount(), count)
  assert.deepEqual([api.isOpen(), next.isOpen()], [false, false])
  press('ArrowDown')
  api.close()
  api.sync()
  api.destroy()
  assert.equal(next.getActiveOption(), items[0])
  press('Enter')
  assert.equal(calls.length, 1)
  next.destroy()
  assert.deepEqual(dump(), before)
  assert.equal(listenerCount(), 0)
})

test('仅输入框或仅列表相同时同样接管，旧的另一端完整还原', () => {
  const { doc, el, li, input, listbox, items } = setup()
  const replacement = el('input'), other = el('ul', {}, li('z'))
  doc.body.append(replacement, other)
  attachCombobox(replacement, listbox)
  assert.equal(input.attrs.size + input.listeners.length, 0)
  const last = attachCombobox(replacement, other)
  assert.equal(listbox.attrs.size + listbox.listeners.length, 0)
  assert.deepEqual(Object.fromEntries(items[0].attrs), { 'data-value': 'apple' })
  last.destroy()
})

test('destroy 还原宿主属性快照，幂等、不触发回调，之后句柄与事件均失效', () => {
  for (const attrs of [{}, {
    input: { role: 'searchbox', 'aria-autocomplete': 'both', 'aria-controls': 'old', 'aria-expanded': 'true', 'aria-activedescendant': 'x', 'data-craft-combobox': 'host' },
    listbox: { id: '', role: 'menu', hidden: 'until-found', 'aria-hidden': 'true', tabindex: '0', 'data-combobox-state': 'host' },
    items: [['a', { id: 'a b', role: 'option', tabindex: '0', 'aria-selected': 'true', 'data-combobox-active': 'host' }]],
  }]) {
    const { input, api, before, dump, calls, items, elsewhere, press, listbox, listenerCount } = setup(attrs)
    press('ArrowDown')
    assert.equal(listbox.getAttribute('aria-hidden'), null)
    api.destroy()
    api.destroy()
    api.open()
    api.sync()
    api.close()
    items[0].fire('pointerdown', { button: 0 })
    elsewhere.fire('pointerdown')
    assert.equal(press('ArrowDown').defaultPrevented, false)
    assert.deepEqual(dump(), before)
    assert.deepEqual([api.isOpen(), api.getActiveOption(), input.listeners.length], [false, null, 0])
    assert.deepEqual(calls, [])
    assert.equal(listenerCount(), 0)
  }
})

test('反复挂载与销毁 50 次不累积监听或属性', () => {
  const { api, attach, dump, before, listenerCount } = setup()
  api.destroy()
  for (let i = 0; i < 50; i++) {
    const next = attach()
    next.open()
    next.destroy()
  }
  assert.deepEqual(dump(), before)
  assert.equal(listenerCount(), 0)
})

test('非法入参返回安全空句柄且不留痕迹，options 可为 null', () => {
  const { doc, el } = page()
  const child = el('input'), wrapper = el('div', {}, child), input = el('input'), listbox = el('ul')
  doc.body.append(wrapper, input, listbox)
  for (const args of [
    [], [null, listbox], [input, undefined], ['#a', '#b'], [{}, listbox], [doc, listbox],
    [input, input], [child, wrapper], [wrapper, child],
  ]) {
    const api = attachCombobox(...args)
    for (const name of ['open', 'close', 'sync', 'destroy']) api[name]()
    assert.deepEqual([api.isOpen(), api.getActiveOption()], [false, null])
  }
  assert.equal([wrapper, child, input, listbox].reduce((n, node) => n + node.attrs.size + node.listeners.length, 0), 0)
  attachCombobox(input, listbox, null).destroy()
})

// —— 样式与护栏 ——

test('样式只用语义 Token，收起态隐藏，进场与减弱动态完整', () => {
  const css = readFileSync(join(ROOT, 'primitives/craft/combobox.css'), 'utf8')
  for (const token of ['popover', 'popover-foreground', 'accent', 'border', 'ring', 'radius', 'density-unit']) {
    assert.ok(css.includes(`var(--${token})`), token)
  }
  assert.match(css, /\[data-combobox-state="closed"\]\[hidden\]\s*\{\s*display:\s*none/)
  assert.match(css, /@starting-style\s*\{\s*\[data-combobox-state="open"\]\s*\{\s*opacity:\s*0/)
  assert.match(css, /prefers-reduced-motion: reduce\)\s*\{\s*\[data-combobox-state\]\s*\{\s*transition:\s*none/)
  assert.doesNotMatch(css, /#[\da-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\(|\d(?:px|rem|em|ms|s)\b/i)
})

test('verify-invariants 对本原语报告 0 errors / 0 warnings，模块零外部依赖', () => {
  const files = ['combobox.mjs', 'combobox.css', 'index.mjs'].map(name => 'primitives/craft/' + name)
  const { summary, violations } = verify({ target: ROOT, files })
  assert.deepEqual([summary.filesScanned, summary.errors, summary.warnings], [3, 0, 0], JSON.stringify(violations))
  assert.doesNotMatch(readFileSync(join(ROOT, files[0]), 'utf8'), /^\s*import\b|\bimport\(|\brequire\(/m)
})
