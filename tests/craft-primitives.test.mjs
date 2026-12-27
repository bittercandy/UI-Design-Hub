import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { exportTheme, loadHub } from '../scripts/hub.mjs'
import { verify } from '../scripts/verify-invariants.mjs'
import { attachPress, attachActiveSwitch, attachFocusTrap } from '../primitives/craft/index.mjs'

class MockElement extends EventTarget {
  attributes = new Map()
  focusCount = 0
  constructor(...children) {
    super()
    this.children = children
  }
  getAttribute(name) { return this.attributes.get(name) ?? null }
  setAttribute(name, value) { this.attributes.set(name, String(value)) }
  removeAttribute(name) { this.attributes.delete(name) }
  querySelectorAll(selector) { return selector.includes('button') ? this.children : [] }
  focus() { this.focusCount++ }
  fire(type, props) {
    const event = Object.assign(new Event(type, { cancelable: true }), props)
    this.dispatchEvent(event)
    return event
  }
}

test('按压仅跟随主指针，抬起、取消、移出或失焦均立即释放', () => {
  const el = new MockElement()
  const destroy = attachPress(el)
  const pressed = () => el.getAttribute('data-pressed')
  el.fire('pointerdown', { button: 2 })
  assert.equal(pressed(), null)
  for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) {
    el.fire('pointerdown', { pointerId: 3 })
    assert.equal(pressed(), 'true')
    el.fire('pointerup', { pointerId: 4 })
    assert.equal(pressed(), 'true')
    el.fire(type, { pointerId: 3 })
    assert.equal(pressed(), null)
  }
  el.fire('pointerdown')
  destroy()
  destroy()
  el.fire('pointerdown')
  el.fire('keydown', { key: 'Enter' })
  assert.equal(pressed(), null)
  assert.equal(el.getAttribute('data-craft-press'), null)
})

test('按压支持 Enter / Space，键盘与指针互不误释放，禁用项无反馈', () => {
  const el = new MockElement()
  const destroy = attachPress(el)
  const pressed = () => el.getAttribute('data-pressed')
  el.fire('keydown', { key: 'Escape' })
  assert.equal(pressed(), null)
  for (const key of ['Enter', ' ']) {
    assert.equal(el.fire('keydown', { key }).defaultPrevented, false)
    el.fire('pointerleave')
    assert.equal(pressed(), 'true')
    el.fire('keyup', { key })
    assert.equal(pressed(), null)
  }
  el.fire('keydown', { key: 'Enter' })
  el.fire('pointerdown')
  el.fire('keyup', { key: 'Enter' })
  assert.equal(pressed(), 'true')
  el.fire('pointerup')
  el.setAttribute('aria-disabled', 'true')
  el.fire('keydown', { key: ' ' })
  el.fire('pointerdown')
  assert.equal(pressed(), null)
  destroy()
})

function assertSelection(items, selected) {
  for (const item of items) {
    const active = item === selected
    assert.equal(item.getAttribute('aria-pressed'), String(active))
    assert.equal(item.getAttribute('data-active'), String(active))
    assert.equal(item.getAttribute('tabindex'), active ? '0' : '-1')
  }
}

test('单选 A→B→A 同步反向，重复点击不重发，销毁还原宿主属性与事件', () => {
  const a = new MockElement(), b = new MockElement()
  const items = [a, b]
  a.setAttribute('aria-pressed', 'true')
  b.setAttribute('tabindex', '0')
  const before = items.map(item => new Map(item.attributes))
  const changes = []
  const destroy = attachActiveSwitch(new MockElement(...items), {
    onChange(item, index) {
      assertSelection(items, item)
      changes.push(index)
    },
  })
  assertSelection(items, a)
  b.fire('click')
  assertSelection(items, b)
  a.fire('click')
  a.fire('click')
  assertSelection(items, a)
  destroy()
  destroy()
  b.fire('click')
  a.fire('keydown', { key: 'ArrowRight' })
  assert.deepEqual(changes, [1, 0])
  assert.deepEqual(items.map(item => item.attributes), before)
  assert.equal(b.focusCount, 0)
})

test('方向键循环切换并聚焦，跳过禁用项，Enter / Space 直接选中', () => {
  const items = Array.from({ length: 4 }, () => new MockElement())
  const [a, b, c, d] = items
  b.disabled = true
  c.setAttribute('data-active', 'true')
  const destroy = attachActiveSwitch(new MockElement(...items))
  b.fire('click')
  assertSelection(items, c)
  for (const [from, key, to] of [
    [c, 'ArrowLeft', a], [a, 'ArrowUp', d], [d, 'ArrowRight', a], [a, 'ArrowDown', c],
  ]) {
    const count = to.focusCount
    assert.ok(from.fire('keydown', { key }).defaultPrevented)
    assert.equal(to.focusCount, count + 1)
    assertSelection(items, to)
  }
  a.fire('keydown', { key: 'Enter' })
  assertSelection(items, a)
  d.fire('keydown', { key: ' ' })
  assertSelection(items, d)
  destroy()
})

// —— focus-trap：带树结构、冒泡与焦点规则的最小 DOM 替身 ——
const NATIVE = new Set(['a', 'button', 'input', 'select', 'textarea'])

class MockNode {
  nodeType = 1
  attributes = new Map()
  listeners = new Map()
  children = []
  parent = null
  constructor(doc, tag, attrs = {}, children = []) {
    this.ownerDocument = doc
    this.tag = tag
    for (const [name, value] of Object.entries(attrs)) this.setAttribute(name, value)
    this.append(...children)
  }
  get type() { return this.getAttribute('type') ?? '' }
  get name() { return this.getAttribute('name') ?? '' }
  get checked() { return this.attributes.has('checked') }
  get form() { return this.closest('form') }
  get isConnected() { return this.ownerDocument.body.contains(this) }
  get tabIndex() {
    const value = Number.parseInt(this.getAttribute('tabindex'), 10)
    return Number.isNaN(value) ? (NATIVE.has(this.tag) ? 0 : -1) : value
  }
  getAttribute(name) { return this.attributes.get(name) ?? null }
  setAttribute(name, value) { this.attributes.set(name, String(value)) }
  removeAttribute(name) { this.attributes.delete(name) }
  getRootNode() { return this.isConnected ? this.ownerDocument : this.path().at(-1) }
  append(...nodes) {
    for (const node of nodes) {
      node.parent = this
      this.children.push(node)
    }
  }
  remove() {
    if (this.contains(this.ownerDocument.activeElement)) this.ownerDocument.activeElement = this.ownerDocument.body
    this.parent.children.splice(this.parent.children.indexOf(this), 1)
    this.parent = null
  }
  path() {
    const path = []
    for (let node = this; node; node = node.parent) path.push(node)
    return path
  }
  flat() { return this.children.flatMap(node => [node, ...node.flat()]) }
  contains(node) { return node?.path().includes(this) ?? false }
  matches(selector) {
    if (selector === ':disabled') return this.path().some(node => node.attributes.has('disabled'))
    return selector.split(',').some(part => {
      const [, tag, attrs] = part.trim().match(/^([a-z]*)((?:\[[^\]]+\])*)$/)
      return (!tag || tag === this.tag) && [...attrs.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)]
        .every(([, name, value]) => this.attributes.has(name) && (value === undefined || value === this.getAttribute(name)))
    })
  }
  closest(selector) { return this.path().find(node => node.matches(selector)) ?? null }
  querySelectorAll(selector) { return this.flat().filter(node => node.matches(selector)) }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null }
  checkVisibility() { return this.isConnected && !this.path().some(node => node.cssHidden) }
  compareDocumentPosition(other) {
    const all = this.ownerDocument.body.flat()
    return all.indexOf(other) > all.indexOf(this) ? 4 : 2
  }
  focus() {
    const blocked = this.matches(':disabled') || this.closest('[hidden], [inert]') || !this.checkVisibility()
    if (blocked || (!NATIVE.has(this.tag) && this.getAttribute('tabindex') === null)) return
    this.ownerDocument.activeElement = this
  }
  addEventListener(type, handler) { this.listeners.set(type, [...(this.listeners.get(type) ?? []), handler]) }
  removeEventListener(type, handler) { this.listeners.set(type, (this.listeners.get(type) ?? []).filter(item => item !== handler)) }
  listenerCount() { return [...this.listeners.values()].flat().length }
}

function mockPage() {
  const doc = new MockNode(null, '#document')
  doc.nodeType = 9
  const el = (tag, attrs, ...children) => new MockNode(doc, tag, attrs, children)
  const opener = el('button')
  doc.body = el('body', {}, opener)
  doc.activeElement = opener
  const mount = (...children) => {
    const container = el('div', {}, ...children)
    doc.body.append(container)
    return container
  }
  // 从当前焦点冒泡到 document，返回事件。defaultPrevented 为 false 表示交给浏览器原生移动。
  const press = (key, props) => {
    const event = { key, defaultPrevented: false, preventDefault() { this.defaultPrevented = true }, ...props }
    for (const node of [...doc.activeElement.path(), doc]) {
      for (const handler of node.listeners.get('keydown') ?? []) handler(event)
    }
    return event
  }
  return { doc, el, opener, mount, press }
}

test('焦点陷阱移入首项，Tab / Shift+Tab 首尾回绕，中间项交给原生，销毁还焦', () => {
  const { doc, el, opener, mount, press } = mockPage()
  const [a, b, c] = [el('a', { href: '/' }), el('input'), el('button')]
  const container = mount(a, b, c)
  const before = new Map(container.attributes)
  const trap = attachFocusTrap(container)
  assert.equal(doc.activeElement, a)
  assert.equal(container.getAttribute('data-craft-focus-trap'), '')
  assert.ok(press('Tab', { shiftKey: true }).defaultPrevented)
  assert.equal(doc.activeElement, c)
  assert.ok(press('Tab').defaultPrevented)
  assert.equal(doc.activeElement, a)
  b.focus()
  assert.equal(press('Tab').defaultPrevented, false)
  assert.equal(press('Tab', { shiftKey: true }).defaultPrevented, false)
  c.focus()
  assert.equal(press('Tab', { ctrlKey: true }).defaultPrevented, false)
  assert.equal(press('Tab', { defaultPrevented: true }) && doc.activeElement, c)
  trap.focusFirst()
  assert.equal(doc.activeElement, a)
  trap.detach()
  assert.equal(doc.activeElement, opener)
  assert.deepEqual(container.attributes, before)
  assert.equal(container.listenerCount() + doc.listenerCount(), 0)
})

test('焦点陷阱 initialFocus 支持元素与选择器，无效目标退回首项', () => {
  const { doc, el, opener, mount } = mockPage()
  const a = el('button'), b = el('input', { name: 'q' }), title = el('h2', { tabindex: '-1' })
  const off = el('button', { disabled: '' })
  const container = mount(a, title, b, off)
  for (const [initialFocus, expected] of [
    [b, b], ['[name="q"]', b], [title, title],
    [undefined, a], [null, a], ['[name="none"]', a], [off, a], [opener, a], [{}, a],
  ]) {
    const { detach } = attachFocusTrap(container, { initialFocus })
    assert.equal(doc.activeElement, expected)
    detach()
    assert.equal(doc.activeElement, opener)
  }
})

test('焦点陷阱过滤 disabled / hidden / inert / aria-hidden 祖先 / 负 tabindex / CSS 隐藏项', () => {
  const { doc, el, mount, press } = mockPage()
  const first = el('button'), last = el('button')
  const cssHidden = el('button')
  cssHidden.cssHidden = true
  const skipped = () => [
    el('button', { disabled: '' }), el('fieldset', { disabled: '' }, el('input')), el('input', { type: 'hidden' }),
    el('button', { hidden: '' }), el('div', { hidden: '' }, el('div', {}, el('button'))),
    el('button', { inert: '' }), el('div', { inert: '' }, el('button')),
    el('div', { 'aria-hidden': 'true' }, el('button')), el('button', { tabindex: '-1' }), el('a'),
  ]
  const { detach } = attachFocusTrap(mount(...skipped(), first, last, ...skipped(), cssHidden))
  assert.equal(doc.activeElement, first)
  press('Tab', { shiftKey: true })
  assert.equal(doc.activeElement, last)
  press('Tab')
  assert.equal(doc.activeElement, first)
  // 每次按键重新读取：末项中途禁用后，回绕点随之前移
  last.setAttribute('disabled', '')
  assert.ok(press('Tab').defaultPrevented)
  assert.equal(doc.activeElement, first)
  detach()
})

test('焦点陷阱按 Tab 停靠点判断边界：radio 组、正 tabindex、负 tabindex 起点', () => {
  const { doc, el, mount, press } = mockPage()
  const radio = attrs => el('input', { type: 'radio', name: 'size', ...attrs })
  const title = el('h2', { tabindex: '-1' }), a = el('button')
  const r1 = radio(), r2 = radio({ checked: '' }), r3 = radio()
  const { detach } = attachFocusTrap(mount(title, a, r1, r2, r3), { initialFocus: title })
  assert.equal(press('Tab').defaultPrevented, false)
  press('Tab', { shiftKey: true })
  assert.equal(doc.activeElement, r2)
  press('Tab')
  assert.equal(doc.activeElement, a)
  r2.removeAttribute('checked')
  r1.focus()
  press('Tab')
  assert.equal(doc.activeElement, a)
  detach()

  const x = el('button'), y = el('button', { tabindex: '2' })
  const ordered = attachFocusTrap(mount(x, y))
  assert.equal(doc.activeElement, y)
  press('Tab', { shiftKey: true })
  assert.equal(doc.activeElement, x)
  ordered.detach()
})

test('焦点陷阱在空容器或全禁用时聚焦容器自身，销毁还原 tabindex', () => {
  const { doc, el, opener, mount, press } = mockPage()
  for (const [children, tabindex] of [
    [[], null], [[el('button', { disabled: '' }), el('input', { disabled: '' })], null], [[], '0'],
  ]) {
    const container = mount(...children)
    if (tabindex !== null) container.setAttribute('tabindex', tabindex)
    const trap = attachFocusTrap(container)
    assert.equal(doc.activeElement, container)
    assert.equal(container.getAttribute('tabindex'), tabindex ?? '-1')
    for (const shiftKey of [false, true]) {
      assert.ok(press('Tab', { shiftKey }).defaultPrevented)
      assert.equal(doc.activeElement, container)
    }
    trap.detach()
    assert.equal(container.getAttribute('tabindex'), tabindex)
    assert.equal(doc.activeElement, opener)
    trap.focusFirst()
    assert.equal(container.getAttribute('tabindex'), tabindex)
    assert.equal(doc.activeElement, opener)
  }
})

test('焦点陷阱 detach 幂等，returnFocus 可指定、可关闭，目标已移除时静默跳过', () => {
  const { doc, el, opener, mount } = mockPage()
  const a = el('button'), other = el('button')
  const container = mount(a)
  doc.body.append(other)

  const twice = attachFocusTrap(container)
  twice.detach()
  other.focus()
  twice.detach()
  assert.equal(doc.activeElement, other)

  opener.focus()
  attachFocusTrap(container, { returnFocus: other }).detach()
  assert.equal(doc.activeElement, other)
  for (const returnFocus of [false, null, {}]) {
    attachFocusTrap(container, { returnFocus }).detach()
    assert.equal(doc.activeElement, a)
  }

  opener.focus()
  const orphaned = attachFocusTrap(container)
  opener.remove()
  opener.focus = () => { throw new Error('不应聚焦已移除的元素') }
  assert.doesNotThrow(orphaned.detach)
  assert.equal(doc.activeElement, a)

  // 框架先卸载容器、后执行清理
  other.focus()
  const unmounted = attachFocusTrap(container)
  container.remove()
  assert.doesNotThrow(unmounted.detach)
  assert.equal(doc.activeElement, other)
  assert.equal(doc.listenerCount(), 0)
})

test('焦点陷阱嵌套时 Escape 只关最内层，未处理则冒泡，输入法组合中不触发', () => {
  const { doc, el, opener, mount, press } = mockPage()
  const calls = []
  const b = el('button'), inner = el('div', {}, b), a = el('button')
  const outer = attachFocusTrap(mount(a, inner), { onEscape() { calls.push('outer'); outer.detach() } })
  const silent = attachFocusTrap(inner)
  assert.equal(doc.activeElement, b)
  // 内层先回绕，外层不二次移动
  assert.ok(press('Tab').defaultPrevented)
  assert.equal(doc.activeElement, b)
  silent.detach()
  assert.equal(doc.activeElement, a)
  const nested = attachFocusTrap(inner, { onEscape() { calls.push('inner'); nested.detach() } })
  press('Escape', { isComposing: true })
  press('Escape', { defaultPrevented: true })
  assert.deepEqual(calls, [])
  assert.ok(press('Escape').defaultPrevented)
  assert.deepEqual(calls, ['inner'])
  assert.equal(doc.activeElement, a)
  attachFocusTrap(inner, { returnFocus: false })
  press('Escape')
  assert.deepEqual(calls, ['inner', 'outer'])
  assert.equal(doc.activeElement, opener)
})

test('焦点陷阱在焦点丢失到 body 后由最上层恢复，未清理的隐藏容器不锁死页面', () => {
  const { doc, el, mount, press } = mockPage()
  const calls = []
  const a = el('button'), b = el('button'), c = el('button'), d = el('button')
  const lower = attachFocusTrap(mount(a, b), { onEscape: () => calls.push('lower') })
  const top = mount(c, d)
  const upper = attachFocusTrap(top, { onEscape: () => calls.push('upper') })
  const lose = () => { doc.activeElement = doc.body }
  lose()
  assert.ok(press('Tab').defaultPrevented)
  assert.equal(doc.activeElement, c)
  lose()
  press('Tab', { shiftKey: true })
  assert.equal(doc.activeElement, d)
  d.remove()
  press('Escape')
  assert.deepEqual(calls, ['upper'])
  top.cssHidden = true
  press('Tab')
  assert.equal(doc.activeElement, a)
  lower.detach()
  lose()
  assert.equal(press('Tab').defaultPrevented, false)
  upper.detach()
  assert.equal(doc.listenerCount(), 0)
})

test('焦点陷阱对 null、非元素容器与空 options 返回可安全调用的句柄', () => {
  const { doc, el, opener, mount } = mockPage()
  for (const container of [null, undefined, 0, '', '#dialog', {}, [], doc]) {
    const { detach, focusFirst } = attachFocusTrap(container, { onEscape() {} })
    focusFirst()
    detach()
    detach()
    assert.equal(doc.activeElement, opener)
    assert.equal(doc.listenerCount(), 0)
  }
  const a = el('button')
  const { detach } = attachFocusTrap(mount(a), null)
  assert.equal(doc.activeElement, a)
  detach()
})

test('带锁样板实际扫描全部 craft CSS / ESM，减弱动态时禁用过渡', t => {
  const target = mkdtempSync(join(import.meta.dirname, '.craft-'))
  t.after(() => rmSync(target, { recursive: true, force: true }))
  const design = join(target, 'design')
  mkdirSync(design)
  const bundle = exportTheme(loadHub(), { preset: 'GOV-01', mode: 'light' })
  for (const [name, content] of Object.entries(bundle)) writeFileSync(join(design, name), content)
  const dir = 'primitives/craft'
  cpSync(join(import.meta.dirname, '..', dir), join(target, dir), { recursive: true })
  const files = readdirSync(join(target, dir)).filter(name => /\.(css|mjs)$/.test(name)).map(name => dir + '/' + name)
  const modules = ['active-switch', 'combobox', 'command-palette', 'dialog-sheet', 'disclosure', 'focus-trap', 'popover', 'press', 'roving-tabindex', 'sortable-list', 'toast-queue', 'tooltip']
  assert.equal(modules.length, 12)
  assert.deepEqual(files.toSorted(), [...modules.flatMap(name => [name + '.css', name + '.mjs']), 'index.mjs']
    .map(name => dir + '/' + name).toSorted())
  for (const file of files.filter(name => name.endsWith('.css'))) {
    const css = readFileSync(join(target, file), 'utf8')
    assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[^}]*transition:\s*none/)
    if (file.endsWith('/press.css')) assert.match(css, /prefers-reduced-motion: reduce[\s\S]*translate:\s*none/)
  }
  const result = verify({ target, files })
  assert.equal(result.context.lock, 'design/hub-lock.json')
  assert.equal(result.summary.filesScanned, files.length)
  assert.equal(result.summary.errors, 0, JSON.stringify(result.violations))
  assert.equal(result.summary.uncovered, 0, JSON.stringify(result.uncovered))
})
