import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { attachDialogSheet, attachFocusTrap, attachPopover } from '../primitives/craft/index.mjs'

// 最小 DOM 替身：树结构、捕获与冒泡、焦点规则、内联样式优先级。隐藏含焦点的子树时焦点掉到 body，与浏览器一致。
const NATIVE = new Set(['a', 'button', 'input'])

class Style {
  props = new Map()
  getPropertyValue(name) { return this.props.get(name)?.[0] ?? '' }
  getPropertyPriority(name) { return this.props.get(name)?.[1] ?? '' }
  setProperty(name, value, priority = '') { this.props.set(name, [value, priority]) }
  removeProperty(name) { this.props.delete(name) }
}

class Node {
  nodeType = 1
  attrs = new Map()
  listeners = []
  children = []
  parentNode = null
  style = new Style()
  constructor(doc, tag, attrs = {}, children = []) {
    this.ownerDocument = doc
    this.tag = tag
    for (const [name, value] of Object.entries(attrs)) this.setAttribute(name, value)
    this.append(...children)
  }
  get type() { return this.getAttribute('type') ?? '' }
  get disabled() { return this.tag === 'button' && this.attrs.has('disabled') }
  get isConnected() { return this.ownerDocument.body.contains(this) }
  get previousElementSibling() { return this.parentNode?.children[this.parentNode.children.indexOf(this) - 1] ?? null }
  get tabIndex() {
    const value = Number.parseInt(this.getAttribute('tabindex'), 10)
    return Number.isNaN(value) ? (NATIVE.has(this.tag) ? 0 : -1) : value
  }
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
    this.parentNode?.children.splice(this.parentNode.children.indexOf(this), 1)
    this.parentNode = null
  }
  append(...nodes) {
    for (const node of nodes) {
      node.detach()
      node.parentNode = this
      this.children.push(node)
    }
  }
  before(node) {
    node.detach()
    node.parentNode = this.parentNode
    this.parentNode.children.splice(this.parentNode.children.indexOf(this), 0, node)
  }
  remove() {
    this.dropFocus()
    this.detach()
  }
  path() {
    const path = []
    for (let node = this; node; node = node.parentNode) path.push(node)
    return path
  }
  flat() { return this.children.flatMap(node => [node, ...node.flat()]) }
  contains(node) { return node?.path?.().includes(this) ?? false }
  matches(selector) {
    if (selector === ':disabled') {
      return this.path().some(node => ['button', 'fieldset'].includes(node.tag) && node.attrs.has('disabled'))
    }
    return selector.split(',').some(part => {
      const [, tag, attrs] = part.trim().match(/^([a-z]*)((?:\[[^\]]+\])*)$/)
      return (!tag || tag === this.tag) && [...attrs.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)]
        .every(([, name, value]) => this.attrs.has(name) && (value === undefined || value === this.getAttribute(name)))
    })
  }
  closest(selector) { return this.path().find(node => node.matches(selector)) ?? null }
  querySelectorAll(selector) { return this.flat().filter(node => node.matches(selector)) }
  checkVisibility() { return this.isConnected && !this.path().some(node => node.cssHidden) }
  compareDocumentPosition(other) {
    const all = this.ownerDocument.body.flat()
    return all.indexOf(other) > all.indexOf(this) ? 4 : 2
  }
  focus() {
    if (this.matches(':disabled') || this.closest('[hidden], [inert]') || !this.checkVisibility()) return
    if (!NATIVE.has(this.tag) && !this.attrs.has('tabindex')) return
    if (this.ownerDocument.activeElement === this) return
    this.ownerDocument.activeElement = this
    this.onfocus?.()
  }
  click() { if (!this.disabled) this.fire('click') }
  addEventListener(type, handler, capture = false) { this.listeners.push({ type, handler, capture }) }
  removeEventListener(type, handler, capture = false) {
    this.listeners = this.listeners.filter(l => l.type !== type || l.handler !== handler || l.capture !== capture)
  }
  fire(type, props) {
    const path = [...this.path(), this.ownerDocument]
    const event = {
      type, target: this, defaultPrevented: false, composedPath: () => path,
      preventDefault() { this.defaultPrevented = true }, ...props,
    }
    for (const capture of [true, false]) {
      for (const node of capture ? path.toReversed() : path) {
        for (const l of [...node.listeners]) if (l.type === type && l.capture === capture) l.handler(event)
      }
    }
    return event
  }
}

// css 为样式表给出的计算值，scrollbar 为经典滚动条宽度。
function page({ css = {}, scrollbar = 0 } = {}) {
  const doc = new Node(null, '#document')
  doc.nodeType = 9
  doc.path = () => []
  const el = (tag, attrs, ...children) => new Node(doc, tag, attrs, children)
  doc.documentElement = el('html')
  doc.documentElement.clientWidth = 1000 - scrollbar
  doc.body = el('body')
  doc.activeElement = doc.body
  doc.createElement = tag => el(tag)
  doc.getElementById = id => doc.body.flat().find(node => node.getAttribute('id') === id) ?? null
  doc.querySelectorAll = selector => {
    if (selector.includes('!')) throw new SyntaxError('invalid selector')
    return doc.body.querySelectorAll(selector)
  }
  doc.defaultView = {
    innerWidth: 1000,
    getComputedStyle: node => ({
      overflowY: node.style.getPropertyValue('overflow-y') || css[node.tag] || 'visible',
      scrollbarGutter: css.gutter ?? 'auto',
    }),
  }
  const elsewhere = el('button')
  doc.body.append(elsewhere)
  const press = (key, props) => doc.activeElement.fire('keydown', { key, ...props })
  const listenerCount = () => [doc, doc.body, ...doc.body.flat()].reduce((n, node) => n + node.listeners.length, 0)
  const dump = () => doc.body.flat().map(node => [node.tag, Object.fromEntries(node.attrs)])
  const locked = () => [doc.documentElement, doc.body].some(node => node.style.getPropertyValue('overflow-y') === 'hidden')
  return { doc, el, elsewhere, press, listenerCount, dump, locked }
}

// 挂载一组触发器与面板。parent 为触发器的父节点，host 为面板的父节点，缺省时面板位于 body。
function mount(env, { parent = env.doc.body, host = env.doc.body, tag = 'button', triggerAttrs, panelAttrs, children, ...options } = {}) {
  const trigger = env.el(tag, triggerAttrs)
  const first = env.el('input'), last = env.el('button')
  const panel = env.el('div', panelAttrs, ...(children ?? [first, last]))
  parent.append(trigger)
  host.append(panel)
  const calls = []
  const before = env.dump()
  const attach = extra => attachDialogSheet(panel, { trigger, onOpenChange: open => calls.push(open), ...options, ...extra })
  const api = attach()
  const backdrop = () => panel.previousElementSibling
  const check = open => {
    assert.equal(api.isOpen(), open)
    assert.equal(trigger.getAttribute('aria-expanded'), String(open))
    assert.equal(panel.getAttribute('data-state'), open ? 'open' : 'closed')
    assert.equal(panel.getAttribute('hidden'), open ? null : '')
  }
  return { trigger, first, last, panel, calls, before, attach, api, backdrop, check }
}

function single(options, setup) {
  const env = page(setup)
  return { ...env, ...mount(env, options) }
}

const opened = (...items) => items.map(item => item.api.isOpen())

// —— 语义与挂载 ——

test('默认收起并写入完整 ARIA 契约，挂载不触发回调、不移焦、不锁滚动', () => {
  const { trigger, panel, backdrop, doc, calls, check, locked } = single()
  check(false)
  assert.equal(panel.getAttribute('role'), 'dialog')
  assert.equal(panel.getAttribute('aria-modal'), 'true')
  assert.equal(panel.getAttribute('data-placement'), 'center')
  assert.equal(trigger.getAttribute('aria-haspopup'), 'dialog')
  assert.equal(trigger.getAttribute('aria-controls'), panel.getAttribute('id'))
  assert.equal(backdrop().getAttribute('data-state'), 'closed')
  assert.equal(backdrop().getAttribute('hidden'), '')
  assert.deepEqual(calls, [])
  assert.equal(doc.activeElement, doc.body)
  assert.equal(locked(), false)
})

test('四种 placement 写入面板，缺省或无效值退回 center', () => {
  for (const [placement, expected] of [
    ['center', 'center'], ['right', 'right'], ['left', 'left'], ['bottom', 'bottom'],
    [undefined, 'center'], [null, 'center'], ['top', 'center'], ['RIGHT', 'center'], ['constructor', 'center'],
  ]) assert.equal(single({ placement }).panel.getAttribute('data-placement'), expected)
})

test('保留 alertdialog，其余 role 统一为 dialog，预置的 aria-hidden 不遮蔽面板', () => {
  for (const [role, expected] of [['alertdialog', 'alertdialog'], ['region', 'dialog'], ['', 'dialog']]) {
    const { panel, trigger } = single({ panelAttrs: { role, 'aria-hidden': 'true' } })
    assert.equal(panel.getAttribute('role'), expected)
    assert.equal(panel.getAttribute('aria-hidden'), null)
    assert.equal(trigger.getAttribute('aria-haspopup'), 'dialog')
  }
})

test('保留宿主 id，含空白的 id 被替换，自动 id 避开已占用的值', () => {
  assert.equal(single({ panelAttrs: { id: 'settings' } }).trigger.getAttribute('aria-controls'), 'settings')
  const env = page()
  const id = mount(env, { panelAttrs: { id: 'a b' } }).panel.getAttribute('id')
  assert.doesNotMatch(id, /\s/)
  const taken = 'craft-dialog-' + (Number(id.match(/\d+$/)[0]) + 1)
  env.doc.body.append(env.el('div', { id: taken }))
  assert.equal(new Set([id, taken, mount(env).panel.getAttribute('id')]).size, 3)
})

test('defaultOpen 立即打开、移焦并锁滚动，不触发回调', () => {
  const { doc, first, calls, check, locked } = single({ defaultOpen: true })
  check(true)
  assert.equal(doc.activeElement, first)
  assert.equal(locked(), true)
  assert.deepEqual(calls, [])
})

// —— 开合 ——

test('触发器点击与 open / close / toggle 往返，幂等且仅在改变时通知，回调时 DOM 已更新', () => {
  const seen = []
  const env = single({ onOpenChange: open => seen.push([open, env.panel.getAttribute('data-state'), env.locked()]) })
  env.api.close()
  env.trigger.click()
  env.api.open()
  env.check(true)
  assert.equal(env.backdrop().getAttribute('hidden'), null)
  env.api.close()
  env.api.close()
  env.check(false)
  env.api.toggle()
  env.api.toggle()
  assert.deepEqual(seen, [[true, 'open', true], [false, 'closed', false], [true, 'open', true], [false, 'closed', false]])
})

test('非原生触发器补齐 Enter / Space，忽略长按、修饰键与输入法，原生按钮不重复切换', () => {
  const { trigger, press, check, calls } = single({ tag: 'div', triggerAttrs: { role: 'button', tabindex: '0' } })
  trigger.focus()
  for (const props of [{ ctrlKey: true }, { shiftKey: true }, { isComposing: true }, { keyCode: 229 }, { repeat: true }]) press('Enter', props)
  check(false)
  assert.ok(press(' ').defaultPrevented)
  check(true)
  assert.deepEqual(calls, [true])
  const native = single()
  native.trigger.focus()
  assert.equal(native.press('Enter').defaultPrevented, false)
  native.check(false)
})

test('禁用的触发器不响应，句柄仍可打开', () => {
  const { trigger, api, check } = single({ triggerAttrs: { 'aria-disabled': 'true' } })
  trigger.fire('click')
  check(false)
  api.open()
  check(true)
})

test('未接入文档的面板不能打开，不会锁死页面', () => {
  const { doc, el, locked } = page()
  const panel = el('div')
  const api = attachDialogSheet(panel, { defaultOpen: true })
  api.open()
  assert.deepEqual([api.isOpen(), locked()], [false, false])
  doc.body.append(panel)
  api.open()
  assert.deepEqual([api.isOpen(), locked()], [true, true])
  assert.equal(panel.previousElementSibling.getAttribute('data-craft-dialog-backdrop'), '')
  api.destroy()
})

// —— 焦点 ——

test('打开时优先聚焦可用的 [data-autofocus]，跳过隐藏与禁用者，其次首个可聚焦项', () => {
  const env = page()
  const { el, doc } = env
  const plain = el('input')
  const hidden = el('div', { hidden: '' }, el('input', { 'data-autofocus': '' }))
  const off = el('button', { 'data-autofocus': '', disabled: '' })
  const wanted = el('button', { 'data-autofocus': '' })
  const { api } = mount(env, { children: [plain, hidden, off, wanted] })
  api.open()
  assert.equal(doc.activeElement, wanted)
  api.close()
  wanted.removeAttribute('data-autofocus')
  api.open()
  assert.equal(doc.activeElement, plain)
})

test('无可聚焦项时聚焦面板自身，Tab 不逃逸，宿主 tabindex 不被改写', () => {
  for (const [panelAttrs, expected] of [[{}, '-1'], [{ tabindex: '0' }, '0']]) {
    const { api, panel, doc, press } = single({ children: [], panelAttrs })
    api.open()
    assert.equal(doc.activeElement, panel)
    for (const shiftKey of [false, true]) assert.ok(press('Tab', { shiftKey }).defaultPrevented)
    assert.equal(doc.activeElement, panel)
    assert.equal(panel.getAttribute('tabindex'), expected)
  }
})

test('Tab / Shift+Tab 首尾回绕，中间项交给浏览器，增删内容后仍闭环', () => {
  const { api, panel, first, last, doc, el, press } = single()
  api.open()
  assert.equal(press('Tab').defaultPrevented, false)
  assert.ok(press('Tab', { shiftKey: true }).defaultPrevented)
  assert.equal(doc.activeElement, last)
  assert.ok(press('Tab').defaultPrevented)
  assert.equal(doc.activeElement, first)
  const added = el('button')
  panel.append(added)
  press('Tab', { shiftKey: true })
  assert.equal(doc.activeElement, added)
})

test('焦点掉到 body 后 Tab 拉回面板，关闭后不再干预页面', () => {
  const { api, first, doc, press } = single()
  api.open()
  doc.activeElement = doc.body
  assert.ok(press('Tab').defaultPrevented)
  assert.equal(doc.activeElement, first)
  api.close()
  doc.activeElement = doc.body
  assert.equal(press('Tab').defaultPrevented, false)
})

test('还焦至实际打开它的触发器，Safari 点击不聚焦按钮时同样有效', () => {
  const env = page()
  const other = env.el('button')
  env.doc.body.append(other)
  const { trigger, panel } = mount(env)
  const api = attachDialogSheet(panel, { trigger: [trigger, other] })
  env.elsewhere.focus()
  other.click()
  api.close()
  assert.equal(env.doc.activeElement, other)
  trigger.click()
  env.press('Escape')
  assert.equal(env.doc.activeElement, trigger)
})

test('句柄打开时还焦原焦点元素，该元素失效则退回触发器', () => {
  const { api, trigger, elsewhere, doc } = single()
  for (const [invalidate, expected] of [
    [() => {}, elsewhere],
    [() => { elsewhere.cssHidden = true }, trigger],
    [() => { elsewhere.cssHidden = false; elsewhere.setAttribute('disabled', '') }, trigger],
    [() => { elsewhere.removeAttribute('disabled'); elsewhere.remove() }, trigger],
  ]) {
    if (elsewhere.isConnected) {
      elsewhere.cssHidden = false
      elsewhere.removeAttribute('disabled')
      elsewhere.focus()
    }
    api.open()
    invalidate()
    api.close()
    assert.equal(doc.activeElement, expected)
  }
})

test('原焦点位于开放的 Shadow DOM 内时，还焦至内部元素', () => {
  const { api, el, doc, elsewhere } = single()
  const inner = el('button')
  let focused = 0
  inner.focus = () => { focused++; doc.activeElement = elsewhere }
  Object.defineProperty(inner, 'isConnected', { value: true })
  inner.checkVisibility = () => true
  elsewhere.shadowRoot = { activeElement: inner }
  elsewhere.focus()
  api.open()
  api.close()
  assert.equal(focused, 1)
  assert.equal(doc.activeElement, elsewhere)
})

// —— Escape ——

test('Escape 从面板内、body 或页面其他位置均关闭并还焦', () => {
  const { api, trigger, first, elsewhere, doc, check, press } = single()
  for (const from of [first, doc.body, elsewhere]) {
    trigger.click()
    doc.activeElement = from
    assert.ok(press('Escape').defaultPrevented)
    check(false)
    assert.equal(doc.activeElement, trigger)
  }
  assert.equal(press('Escape').defaultPrevented, false)
  assert.equal(api.isOpen(), false)
})

test('Escape 在输入法组合、长按或已被处理时忽略', () => {
  const { api, check, press } = single()
  api.open()
  for (const props of [{ isComposing: true }, { keyCode: 229 }, { repeat: true }, { defaultPrevented: true }]) press('Escape', props)
  check(true)
})

test('closeOnEscape: false 时不关闭也不拦截按键，且不会改关下层', () => {
  const env = page()
  const outer = mount(env)
  const inner = mount(env, { parent: outer.panel, host: outer.panel, closeOnEscape: false })
  outer.trigger.click()
  inner.trigger.click()
  assert.equal(env.press('Escape').defaultPrevented, false)
  assert.deepEqual(opened(outer, inner), [true, true])
  inner.api.close()
  env.press('Escape')
  assert.deepEqual(opened(outer, inner), [false, false])
})

test('面板内的浮层先响应 Escape，外层焦点陷阱不会随之关闭', () => {
  const env = page()
  const { api, panel, check } = mount(env)
  api.open()
  const button = env.el('button'), content = env.el('div', {}, env.el('input'))
  panel.append(button, content)
  const popover = attachPopover(button, content)
  button.focus()
  button.click()
  env.press('Escape')
  assert.equal(popover.isOpen(), false)
  check(true)
  api.close()

  const host = env.el('div')
  env.doc.body.append(host)
  let escaped = 0
  const nested = mount(env, { parent: host, host })
  const trap = attachFocusTrap(host, { onEscape: () => escaped++ })
  nested.api.open()
  env.press('Escape')
  assert.deepEqual([nested.api.isOpen(), escaped], [false, 0])
  trap.detach()
})

// —— 遮罩 ——

test('点击遮罩关闭并还焦，面板内点击不关闭，closeOnBackdrop: false 时禁用', () => {
  const { trigger, first, panel, backdrop, doc, check } = single()
  trigger.click()
  for (const node of [first, panel]) node.fire('click')
  check(true)
  backdrop().click()
  check(false)
  assert.equal(doc.activeElement, trigger)
  const locked = single({ closeOnBackdrop: false })
  locked.api.open()
  locked.backdrop().click()
  locked.check(true)
})

test('宿主遮罩包裹面板时，内部点击与拖选到遮罩松开均不误关，销毁后还原而不移除', () => {
  const env = page()
  const overlay = env.el('div', { 'data-state': 'host' })
  env.doc.body.append(overlay)
  const { api, first, panel, check } = mount(env, { host: overlay, backdrop: overlay })
  api.open()
  assert.equal(panel.previousElementSibling, null)
  assert.equal(overlay.getAttribute('hidden'), null)
  first.fire('click')
  first.fire('pointerdown')
  overlay.fire('click')
  check(true)
  overlay.fire('pointerdown')
  overlay.fire('click')
  check(false)
  api.destroy()
  assert.deepEqual([...overlay.attrs], [['data-state', 'host']])
  assert.equal(overlay.isConnected, true)
})

// —— 滚动锁 ——

test('滚动锁按层计数：乱序关闭、销毁均须全部关闭后才恢复', () => {
  const env = page()
  const [a, b, c] = Array.from({ length: 3 }, () => mount(env))
  for (const item of [a, b, c]) item.api.open()
  for (const release of [() => a.api.close(), () => c.api.destroy()]) {
    release()
    assert.equal(env.locked(), true)
  }
  a.api.close()
  c.api.destroy()
  assert.equal(env.locked(), true)
  b.api.close()
  assert.equal(env.locked(), false)
  a.api.open()
  assert.equal(env.locked(), true)
  a.api.destroy()
  assert.equal(env.locked(), false)
})

test('锁定实际控制视口滚动的元素，body 原本不滚动时不改动它', () => {
  for (const [css, root, body] of [
    [{}, '', 'hidden'], [{ body: 'auto' }, '', 'hidden'],
    [{ html: 'auto' }, 'hidden', ''], [{ html: 'hidden', body: 'auto' }, 'hidden', 'hidden'],
  ]) {
    const { api, doc } = single({}, { css })
    api.open()
    assert.deepEqual([doc.documentElement, doc.body].map(node => node.style.getPropertyValue('overflow-y')), [root, body])
    api.close()
    assert.equal(doc.documentElement.style.props.size + doc.body.style.props.size, 0)
  }
})

test('恢复滚动时还原宿主内联值与优先级，期间被宿主改写的值不覆盖', () => {
  const { api, doc } = single()
  const { style } = doc.body
  style.setProperty('overflow-y', 'scroll', 'important')
  api.open()
  assert.deepEqual(style.props.get('overflow-y'), ['hidden', 'important'])
  api.close()
  assert.deepEqual([...style.props], [['overflow-y', ['scroll', 'important']]])
  api.open()
  style.setProperty('overflow-y', 'clip')
  api.close()
  assert.deepEqual([...style.props], [['overflow-y', ['clip', '']]])
})

test('存在经典滚动条时保留占位，宿主已声明 scrollbar-gutter 时不覆盖', () => {
  for (const [setup, expected] of [
    [{ scrollbar: 15 }, 'stable'], [{ scrollbar: 0 }, ''], [{ scrollbar: 15, css: { gutter: 'stable both-edges' } }, ''],
  ]) {
    const { api, doc } = single({}, setup)
    api.open()
    assert.equal(doc.documentElement.style.getPropertyValue('scrollbar-gutter'), expected)
    api.close()
    assert.equal(doc.documentElement.style.props.size, 0)
  }
})

// —— 非模态 ——

test('modal: false 不建遮罩、不锁滚动、不限制 Tab，仍移入焦点并响应 Escape', () => {
  const { trigger, panel, first, last, doc, elsewhere, check, press, locked, api } = single({ modal: false, placement: 'right' })
  assert.equal(panel.getAttribute('aria-modal'), 'false')
  assert.equal(panel.previousElementSibling, trigger)
  trigger.click()
  assert.equal(doc.activeElement, first)
  assert.equal(locked(), false)
  last.focus()
  assert.equal(press('Tab').defaultPrevented, false)
  // 页面上的焦点不被抢走，触发器可再次点击收起。
  elsewhere.focus()
  api.close()
  assert.equal(doc.activeElement, elsewhere)
  trigger.click()
  trigger.click()
  check(false)
  trigger.click()
  press('Escape')
  assert.equal(doc.activeElement, trigger)
})

// —— 嵌套 ——

test('嵌套时 Escape 逐层关闭并逐层还焦，关闭外层则内层一并关闭并通知', () => {
  const env = page()
  const outer = mount(env)
  // 内层面板传送到 body，按触发器归属判断嵌套。
  const inner = mount(env, { parent: outer.panel })
  outer.trigger.click()
  inner.trigger.click()
  env.press('Escape')
  assert.deepEqual(opened(outer, inner), [true, false])
  assert.equal(env.doc.activeElement, inner.trigger)
  env.press('Escape')
  assert.equal(env.doc.activeElement, outer.trigger)
  outer.trigger.click()
  inner.trigger.click()
  outer.api.close()
  assert.deepEqual(opened(outer, inner), [false, false])
  assert.deepEqual(inner.calls, [true, false, true, false])
  assert.equal(env.locked(), false)
  assert.equal(env.doc.activeElement, outer.trigger)
})

test('内层先于外层打开时仍位于上层，焦点与 Escape 顺序正确', () => {
  const env = page()
  const outer = mount(env)
  const inner = mount(env, { parent: outer.panel, host: outer.panel, defaultOpen: true })
  outer.trigger.click()
  assert.deepEqual(opened(outer, inner), [true, true])
  assert.equal(env.doc.activeElement, inner.first)
  env.press('Escape')
  assert.deepEqual(opened(outer, inner), [true, false])
  assert.equal(env.doc.activeElement, inner.trigger)
  env.press('Escape')
  assert.deepEqual(opened(outer, inner), [false, false])
  assert.equal(env.doc.activeElement, outer.trigger)
})

test('互不嵌套的下层先关闭时不抢焦点，上层关闭后沿用下层的还焦目标', () => {
  const env = page()
  const a = mount(env), b = mount(env)
  a.trigger.click()
  b.api.open()
  a.api.close()
  assert.deepEqual(opened(a, b), [false, true])
  assert.equal(env.doc.activeElement, b.first)
  b.trigger.remove()
  b.api.close()
  assert.equal(env.doc.activeElement, a.trigger)
})

test('未销毁就被移除或隐藏的面板不吞掉 Escape，不同文档互不影响', () => {
  const env = page()
  const lower = mount(env), upper = mount(env)
  lower.api.open()
  upper.api.open()
  upper.panel.remove()
  const other = single({ defaultOpen: true })
  env.press('Escape')
  assert.deepEqual(opened(lower, upper, other), [false, true, true])
  upper.api.destroy()
  assert.equal(env.locked(), false)
  assert.equal(other.locked(), true)
  other.api.destroy()
})

// —— 重入 ——

test('回调内反向操作或销毁不会错乱，不残留锁与监听', () => {
  const calls = []
  const a = single({ onOpenChange(open) { calls.push(open); if (open) a.api.close() } })
  a.api.open()
  a.check(false)
  assert.deepEqual(calls, [true, false])
  assert.equal(a.locked(), false)

  const b = single({ onOpenChange() { b.api.destroy() } })
  b.trigger.click()
  assert.deepEqual(b.dump(), b.before)
  assert.deepEqual([b.listenerCount(), b.locked()], [0, false])
})

test('移入焦点时宿主同步关闭，不残留焦点陷阱与滚动锁，不发出过期通知', () => {
  const { api, first, doc, calls, check, press, locked } = single()
  first.onfocus = () => api.close()
  api.open()
  check(false)
  assert.equal(locked(), false)
  assert.deepEqual(calls, [false])
  doc.activeElement = doc.body
  assert.equal(press('Tab').defaultPrevented, false)
})

test('还焦时宿主同步销毁，不再改写已还原的属性', () => {
  const { api, trigger, press, dump, before, calls, listenerCount, locked } = single()
  trigger.click()
  trigger.onfocus = () => api.destroy()
  press('Escape')
  assert.deepEqual(dump(), before)
  assert.deepEqual(calls, [true])
  assert.deepEqual([listenerCount(), locked()], [0, false])
})

// —— sync ——

test('sync 重新解析选择器触发器：新增的绑定，移除的完整还原，重复调用不累积', () => {
  const env = page()
  const { doc, el } = env
  const a = el('button', { 'data-open': '' }), b = el('button'), panel = el('div')
  doc.body.append(a, b, panel)
  const api = attachDialogSheet(panel, { trigger: '[data-open]' })
  const count = env.listenerCount()
  a.removeAttribute('data-open')
  b.setAttribute('data-open', '')
  for (let i = 0; i < 3; i++) api.sync()
  assert.equal(env.listenerCount(), count)
  assert.equal(a.attrs.size + a.listeners.length, 0)
  b.click()
  assert.deepEqual([api.isOpen(), b.getAttribute('aria-expanded')], [true, 'true'])
  api.destroy()
  api.sync()
  assert.deepEqual([...b.attrs], [['data-open', '']])
})

test('sync 修复被宿主重写的属性，焦点所在内容被移除时重新移入，焦点仍在时不动', () => {
  const { api, panel, first, last, doc, check, backdrop } = single()
  api.open()
  last.focus()
  panel.removeAttribute('data-state')
  panel.setAttribute('hidden', '')
  doc.activeElement = last
  api.sync()
  check(true)
  assert.equal(doc.activeElement, last)
  last.remove()
  assert.equal(doc.activeElement, doc.body)
  api.sync()
  assert.equal(doc.activeElement, first)
  backdrop().remove()
  api.sync()
  assert.equal(backdrop().getAttribute('data-state'), 'open')
})

// —— 重复挂载与销毁 ——

test('重复挂载由后者接管：单次点击只切换一次，旧句柄失效', () => {
  const { trigger, panel, api, attach, calls, dump, before, listenerCount, locked } = single()
  const count = listenerCount()
  api.open()
  const next = attach({ placement: 'left' })
  assert.equal(listenerCount(), count)
  assert.deepEqual([api.isOpen(), next.isOpen(), locked()], [false, false, false])
  trigger.click()
  assert.deepEqual(calls, [true, true])
  api.open()
  api.destroy()
  assert.equal(next.isOpen(), true)
  assert.equal(panel.getAttribute('data-placement'), 'left')
  next.destroy()
  assert.deepEqual(dump(), before)
  assert.equal(listenerCount(), 0)
})

test('打开状态下重复 destroy：解锁一次、还焦、还原宿主属性、移除自建遮罩，之后全部失效', () => {
  for (const attrs of [
    {},
    {
      triggerAttrs: { 'aria-expanded': 'true', 'aria-controls': 'legacy', 'aria-haspopup': 'menu', 'data-craft-dialog-trigger': 'host' },
      panelAttrs: {
        id: '', role: 'note', 'aria-modal': 'false', 'aria-hidden': 'false', hidden: 'until-found', tabindex: '3',
        'data-state': 'host', 'data-placement': 'top', 'data-craft-dialog-sheet': 'host',
      },
    },
  ]) {
    const env = page()
    const keeper = mount(env)
    const { api, trigger, before, calls } = mount(env, attrs)
    keeper.api.destroy()
    const count = env.listenerCount()
    trigger.click()
    api.destroy()
    assert.equal(env.doc.activeElement, trigger)
    api.destroy()
    for (const name of ['open', 'toggle', 'sync']) api[name]()
    trigger.click()
    assert.equal(env.press('Escape').defaultPrevented, false)
    assert.ok(count > 0)
    assert.deepEqual([api.isOpen(), env.locked(), env.listenerCount()], [false, false, 0])
    assert.deepEqual(calls, [true])
    // before 记录于 keeper 销毁前，只比较本实例的节点。
    assert.deepEqual(env.dump().slice(-2), before.slice(-2))
  }
})

test('重复 destroy 不会多扣滚动锁计数，反复挂载 50 次不累积', () => {
  const env = page()
  const a = mount(env), b = mount(env)
  a.api.open()
  b.api.open()
  for (let i = 0; i < 3; i++) b.api.destroy()
  assert.equal(env.locked(), true)
  a.api.destroy()
  assert.equal(env.locked(), false)
  const before = env.dump()
  for (let i = 0; i < 50; i++) {
    const next = a.attach()
    next.open()
    next.destroy()
  }
  assert.deepEqual(env.dump(), before)
  assert.deepEqual([env.listenerCount(), env.locked()], [0, false])
})

test('无效面板返回安全句柄，无效触发器被忽略，options 可为 null', () => {
  const { doc, el } = page()
  for (const panel of [null, undefined, '#panel', {}, doc]) {
    const api = attachDialogSheet(panel)
    for (const name of ['open', 'close', 'toggle', 'sync', 'destroy']) api[name]()
    assert.equal(api.isOpen(), false)
  }
  const child = el('button'), panel = el('div', {}, child), wrapper = el('div', {}, panel)
  doc.body.append(wrapper)
  for (const trigger of [null, 0, '!bad', child, wrapper, panel, [null, child], {}]) {
    const api = attachDialogSheet(panel, { trigger })
    assert.equal(child.attrs.size + wrapper.attrs.size, 0)
    api.destroy()
  }
  attachDialogSheet(panel, null).destroy()
  assert.equal(panel.attrs.size + panel.listeners.length, 0)
})

// —— 样式契约 ——

test('样式覆盖四种定位与收起态，只用语义 Token，并为减弱动态移除过渡与位移', () => {
  const css = readFileSync(join(import.meta.dirname, '../primitives/craft/dialog-sheet.css'), 'utf8')
  for (const placement of ['center', 'right', 'left', 'bottom']) {
    for (const state of ['open', 'closed']) assert.ok(css.includes(`[data-placement="${placement}"][data-state="${state}"]`))
  }
  for (const token of ['background', 'foreground', 'border', 'overlay', 'ring', 'radius']) assert.ok(css.includes(`var(--${token})`))
  assert.match(css, /\[data-state="closed"\]\[hidden\]\s*\{\s*display:\s*none/)
  assert.match(css, /prefers-reduced-motion: reduce\)[^}]*transition:\s*none;\s*animation:\s*none;\s*translate:\s*none/)
  assert.doesNotMatch(css, /#[\da-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\(|\d(?:px|rem|em|ms|s)\b/i)
})
