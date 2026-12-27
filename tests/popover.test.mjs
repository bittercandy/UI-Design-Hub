import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { attachPopover } from '../primitives/craft/index.mjs'

// 最小 DOM 替身：树结构、捕获与冒泡、焦点规则。隐藏含焦点的子树时焦点掉到 body，与浏览器一致。
const NATIVE = new Set(['a', 'button', 'input'])

class Node {
  nodeType = 1
  attrs = new Map()
  listeners = []
  children = []
  parentElement = null
  constructor(doc, tag, attrs = {}, children = []) {
    this.ownerDocument = doc
    this.tag = tag
    for (const [name, value] of Object.entries(attrs)) this.setAttribute(name, value)
    this.append(...children)
  }
  get disabled() { return this.tag === 'button' && this.attrs.has('disabled') }
  get isConnected() { return this.ownerDocument.body.contains(this) }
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
  append(...nodes) {
    for (const node of nodes) {
      node.parentElement?.children.splice(node.parentElement.children.indexOf(node), 1)
      node.parentElement = this
      this.children.push(node)
    }
  }
  remove() {
    this.dropFocus()
    this.parentElement.children.splice(this.parentElement.children.indexOf(this), 1)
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
  focus() {
    if (this.matches(':disabled') || this.closest('[hidden]') || !this.checkVisibility()) return
    if (!NATIVE.has(this.tag) && !this.attrs.has('tabindex')) return
    this.ownerDocument.activeElement = this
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
        event.currentTarget = node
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
  const press = (key, props) => doc.activeElement.fire('keydown', { key, ...props })
  const listenerCount = () => [doc, doc.body, ...doc.body.flat()].reduce((n, node) => n + node.listeners.length, 0)
  const dump = () => doc.body.flat().map(node => Object.fromEntries(node.attrs))
  return { doc, el, press, listenerCount, dump }
}

// 挂载一组触发器与内容。host 为内容的 DOM 父节点，缺省时紧随触发器。
function mount(env, { parent = env.doc.body, host = parent, tag = 'button', trigger: t, content: c, ...options } = {}) {
  const trigger = env.el(tag, t)
  const inside = env.el('input')
  const content = env.el('div', c, inside)
  parent.append(trigger)
  host.append(content)
  const calls = []
  const attach = extra => attachPopover(trigger, content, { onToggle: open => calls.push(open), ...options, ...extra })
  const before = env.dump()
  const api = attach()
  const check = open => {
    assert.equal(api.isOpen(), open)
    assert.equal(trigger.getAttribute('aria-expanded'), String(open))
    assert.equal(content.getAttribute('data-popover-state'), open ? 'open' : 'closed')
    assert.equal(content.getAttribute('hidden'), open ? null : '')
  }
  return { trigger, inside, content, calls, attach, before, api, check }
}

function single(options) {
  const env = page()
  const elsewhere = env.el('button')
  env.doc.body.append(elsewhere)
  return { ...env, elsewhere, ...mount(env, options) }
}

const opened = (...items) => items.map(item => item.api.isOpen())

// —— 语义与挂载 ——

test('默认收起并同步 aria-expanded / aria-controls / aria-haspopup，挂载不触发回调也不移动焦点', () => {
  const { trigger, content, doc, calls, check } = single()
  check(false)
  assert.ok(content.getAttribute('id'))
  assert.equal(trigger.getAttribute('aria-controls'), content.getAttribute('id'))
  assert.equal(trigger.getAttribute('aria-haspopup'), 'dialog')
  assert.equal(content.getAttribute('role'), 'dialog')
  assert.deepEqual(calls, [])
  assert.equal(doc.activeElement, doc.body)
})

test('aria-haspopup 跟随内容的弹出类 role，其余 role 统一为 dialog', () => {
  for (const [role, expected] of [
    ['menu', 'menu'], ['listbox', 'listbox'], ['tree', 'tree'], ['grid', 'grid'], ['dialog', 'dialog'],
    ['note', 'dialog'], ['', 'dialog'],
  ]) {
    const { trigger, content } = single({ content: { role }, trigger: { 'aria-haspopup': 'true' } })
    assert.equal(trigger.getAttribute('aria-haspopup'), expected)
    assert.equal(content.getAttribute('role'), expected)
  }
})

test('四向 placement 写入内容，缺省或无效值退回 bottom', () => {
  for (const [placement, expected] of [
    ['top', 'top'], ['bottom', 'bottom'], ['left', 'left'], ['right', 'right'],
    [undefined, 'bottom'], [null, 'bottom'], ['TOP', 'bottom'], ['constructor', 'bottom'],
  ]) assert.equal(single({ placement }).content.getAttribute('data-popover-placement'), expected)
})

test('defaultOpen 优先于 aria-expanded，缺省时沿用宿主标记，均不触发自身回调', () => {
  const trigger = { 'aria-expanded': 'true' }
  for (const [options, open] of [
    [{ defaultOpen: true }, true], [{ trigger }, true], [{ trigger, defaultOpen: false }, false],
  ]) {
    const { check, calls } = single(options)
    check(open)
    assert.deepEqual(calls, [])
  }
})

test('保留宿主 id，含空白的 id 被替换，自动 id 避开页面已占用的值', () => {
  assert.equal(single({ content: { id: 'filters' } }).trigger.getAttribute('aria-controls'), 'filters')
  const env = page()
  const spaced = mount(env, { content: { id: 'a b' } })
  const id = spaced.content.getAttribute('id')
  assert.doesNotMatch(id, /\s/)
  const taken = 'craft-popover-' + (Number(id.match(/\d+$/)[0]) + 1)
  env.doc.body.append(env.el('div', { id: taken }))
  const next = mount(env)
  assert.equal(new Set([id, taken, next.content.getAttribute('id')]).size, 3)
  spaced.api.destroy()
  assert.equal(spaced.content.getAttribute('id'), 'a b')
})

test('宿主预置的 aria-hidden 不会遮蔽已打开的内容，销毁后还原', () => {
  const { content, api } = single({ content: { 'aria-hidden': 'true' } })
  api.open()
  assert.equal(content.getAttribute('aria-hidden'), null)
  api.destroy()
  assert.equal(content.getAttribute('aria-hidden'), 'true')
})

// —— 点击与键盘 ——

test('点击往返切换，回调时 DOM 已更新', () => {
  const seen = []
  const env = single({ onToggle: open => seen.push([open, env.content.getAttribute('hidden')]) })
  env.trigger.click()
  env.check(true)
  env.trigger.click()
  env.check(false)
  assert.deepEqual(seen, [[true, null], [false, '']])
})

test('open / close 幂等，只在状态改变时通知', () => {
  const { api, check, calls } = single()
  api.close()
  api.open()
  api.open()
  check(true)
  api.close()
  api.close()
  api.toggle()
  api.toggle()
  check(false)
  assert.deepEqual(calls, [true, false, true, false])
})

test('原生按钮的 Enter / Space 交给浏览器，不会重复切换', () => {
  const { trigger, press, check, calls } = single()
  trigger.focus()
  for (const key of ['Enter', ' ']) assert.equal(press(key).defaultPrevented, false)
  check(false)
  assert.deepEqual(calls, [])
})

test('非原生触发器补齐 Enter / Space，忽略长按、修饰键、输入法与已处理事件', () => {
  const { trigger, press, check, calls } = single({ tag: 'div', trigger: { role: 'button', tabindex: '0' } })
  trigger.focus()
  assert.ok(press('Enter').defaultPrevented)
  check(true)
  assert.ok(press(' ').defaultPrevented)
  check(false)
  assert.ok(press(' ', { repeat: true }).defaultPrevented)
  for (const props of [
    { ctrlKey: true }, { metaKey: true }, { altKey: true }, { shiftKey: true }, { isComposing: true }, { defaultPrevented: true },
  ]) press('Enter', props)
  press('a')
  assert.deepEqual(calls, [true, false])
})

test('链接触发器只补齐 Space，内容内的按键不切换', () => {
  const { trigger, inside, press, check } = single({ tag: 'a', trigger: { href: '#', role: 'button' } })
  trigger.focus()
  assert.equal(press('Enter').defaultPrevented, false)
  check(false)
  assert.ok(press(' ').defaultPrevented)
  check(true)
  inside.focus()
  for (const key of ['Enter', ' ']) assert.equal(press(key).defaultPrevented, false)
  check(true)
})

test('disabled、aria-disabled 与禁用 fieldset 均不能打开，已打开的仍可收起', () => {
  for (const disable of [
    ({ trigger }) => trigger.setAttribute('disabled', ''),
    ({ trigger }) => trigger.setAttribute('aria-disabled', 'true'),
    ({ trigger, doc, el }) => doc.body.append(el('fieldset', { disabled: '' }, trigger)),
  ]) {
    const env = single()
    disable(env)
    env.trigger.fire('click')
    env.api.open()
    env.check(false)
    assert.deepEqual(env.calls, [])
  }
  const { trigger, elsewhere, check } = single({ defaultOpen: true })
  trigger.setAttribute('aria-disabled', 'true')
  trigger.fire('click')
  check(true)
  elsewhere.fire('pointerdown')
  check(false)
})

// —— 点击外部 ——

test('外部按下收起，触发器与内容内部按下不收起，触发器点击不会先关后开', () => {
  const { trigger, inside, content, elsewhere, check, calls } = single({ defaultOpen: true })
  for (const node of [inside, content, trigger]) node.fire('pointerdown')
  check(true)
  trigger.click()
  check(false)
  trigger.click()
  elsewhere.fire('pointerdown')
  elsewhere.fire('pointerdown')
  check(false)
  assert.deepEqual(calls, [false, true, false])
})

test('外部点击在捕获阶段处理，从内容拖选到外部松开不误关', () => {
  const { inside, doc, elsewhere, check } = single({ defaultOpen: true })
  assert.ok(doc.listeners.filter(l => l.type === 'pointerdown').every(l => l.capture))
  inside.fire('pointerdown')
  elsewhere.fire('pointerup')
  doc.body.fire('click')
  check(true)
})

test('外部点击与 close() 仅在焦点位于内容内时还焦，不滚动页面', () => {
  const { trigger, inside, elsewhere, doc, api } = single()
  for (const dismiss of [() => api.close(), () => elsewhere.fire('pointerdown')]) {
    api.open()
    elsewhere.focus()
    dismiss()
    assert.equal(doc.activeElement, elsewhere)
    api.open()
    inside.focus()
    dismiss()
    assert.equal(doc.activeElement, trigger)
  }
  let options
  trigger.focus = value => { options = value }
  api.open()
  inside.focus()
  elsewhere.fire('pointerdown')
  assert.equal(options.preventScroll, true)
})

// —— Escape ——

test('Escape 从触发器、内容、body 或页面其他位置均收起并还焦触发器', () => {
  const { trigger, inside, elsewhere, doc, api, check, press, calls } = single()
  for (const from of [trigger, inside, elsewhere, doc.body]) {
    api.open()
    doc.activeElement = from
    assert.ok(press('Escape').defaultPrevented)
    check(false)
    assert.equal(doc.activeElement, trigger)
  }
  assert.equal(press('Escape').defaultPrevented, false)
  assert.equal(calls.length, 8)
})

test('Escape 在输入法组合中或已被处理时忽略', () => {
  const { inside, check, press } = single({ defaultOpen: true })
  inside.focus()
  press('Escape', { isComposing: true })
  press('Escape', { defaultPrevented: true })
  press('Esc')
  check(true)
})

test('Escape 先于外层容器处理，外层弹窗不会随之关闭', () => {
  const env = page()
  const dialog = env.el('div')
  env.doc.body.append(dialog)
  const { inside, check } = mount(env, { parent: dialog, defaultOpen: true })
  let closed = 0
  dialog.addEventListener('keydown', event => { if (!event.defaultPrevented) closed++ })
  inside.focus()
  env.press('Escape')
  check(false)
  assert.equal(closed, 0)
  env.press('Escape')
  assert.equal(closed, 1)
})

// —— 多实例 ——

test('并列实例互斥：点击、API 与 defaultOpen 打开后只保留一个，被收起的同样通知', () => {
  const env = page()
  const a = mount(env), b = mount(env)
  a.trigger.click()
  b.api.open()
  assert.deepEqual(opened(a, b), [false, true])
  a.trigger.click()
  assert.deepEqual(opened(a, b), [true, false])
  assert.deepEqual([a.calls, b.calls], [[true, false, true], [true, false]])
  const c = mount(env, { defaultOpen: true })
  assert.deepEqual(opened(a, b, c), [false, false, true])
  a.check(false)
})

test('不同文档的实例互不影响', () => {
  const a = single({ defaultOpen: true }), b = single({ defaultOpen: true })
  b.press('Escape')
  assert.deepEqual(opened(a, b), [true, false])
  a.api.destroy()
})

test('嵌套打开保留父层，Escape 逐层收起并逐层还焦', () => {
  const env = page()
  const outer = mount(env)
  const inner = mount(env, { parent: outer.content })
  outer.trigger.click()
  inner.trigger.click()
  assert.deepEqual(opened(outer, inner), [true, true])
  // 焦点在外层内容时，仍先关最内层。
  outer.inside.focus()
  env.press('Escape')
  assert.deepEqual(opened(outer, inner), [true, false])
  assert.equal(env.doc.activeElement, inner.trigger)
  env.press('Escape')
  assert.deepEqual(opened(outer, inner), [false, false])
  assert.equal(env.doc.activeElement, outer.trigger)
})

test('嵌套时点击外层内容只关内层，点击最外部或收起父层则全部收起', () => {
  const env = page()
  const elsewhere = env.el('button')
  env.doc.body.append(elsewhere)
  const outer = mount(env)
  const inner = mount(env, { parent: outer.content })
  const both = () => { outer.api.open(); inner.api.open() }
  both()
  outer.inside.fire('pointerdown')
  assert.deepEqual(opened(outer, inner), [true, false])
  for (const dismiss of [() => elsewhere.fire('pointerdown'), () => outer.api.close(), () => outer.trigger.click()]) {
    both()
    inner.inside.focus()
    dismiss()
    assert.deepEqual(opened(outer, inner), [false, false])
    assert.equal(env.doc.activeElement, outer.trigger)
  }
})

test('内层内容传送到 body 时仍视为父层内部，三层链路保持完整', () => {
  const env = page()
  const a = mount(env)
  const b = mount(env, { parent: a.content, host: env.doc.body })
  const c = mount(env, { parent: b.content, host: env.doc.body })
  for (const item of [a, b, c]) item.trigger.click()
  c.inside.fire('pointerdown')
  assert.deepEqual(opened(a, b, c), [true, true, true])
  b.inside.fire('pointerdown')
  assert.deepEqual(opened(a, b, c), [true, true, false])
  c.api.open()
  // 中间层销毁后，剩余两层仍相连。
  b.api.destroy()
  c.inside.fire('pointerdown')
  assert.deepEqual(opened(a, c), [true, true])
  a.api.close()
  assert.deepEqual(opened(a, c), [false, false])
})

test('内层先于外层打开时收编为子层，Escape 顺序不变', () => {
  const env = page()
  const outer = mount(env)
  const inner = mount(env, { parent: outer.content, defaultOpen: true })
  outer.api.open()
  assert.deepEqual(opened(outer, inner), [true, true])
  env.press('Escape')
  assert.deepEqual(opened(outer, inner), [true, false])
  env.press('Escape')
  assert.deepEqual(opened(outer, inner), [false, false])
})

test('未销毁就被移除或隐藏的浮层不吞掉 Escape', () => {
  const env = page()
  const elsewhere = env.el('button')
  env.doc.body.append(elsewhere)
  const { trigger, content } = mount(env, { defaultOpen: true })
  content.cssHidden = true
  elsewhere.focus()
  assert.equal(env.press('Escape').defaultPrevented, false)
  content.cssHidden = false
  trigger.remove()
  content.remove()
  assert.equal(env.press('Escape').defaultPrevented, false)
  assert.equal(env.doc.activeElement, elsewhere)
})

// —— 回调重入 ——

test('回调内反向调用、销毁或重开其他实例均不会错乱', () => {
  const calls = []
  const a = single({ onToggle(open) { calls.push(open); if (open) a.api.close() } })
  a.api.open()
  a.check(false)
  assert.deepEqual(calls, [true, false])

  const b = single({ onToggle() { b.api.destroy() } })
  b.trigger.click()
  assert.deepEqual(b.dump(), b.before)
  assert.equal(b.listenerCount(), 0)

  const env = page()
  const stubborn = mount(env, { onToggle(open) { if (!open) stubborn.api.open() } })
  const other = mount(env)
  stubborn.api.open()
  other.api.open()
  assert.deepEqual(opened(stubborn, other), [true, false])
  assert.equal(other.calls.at(-1), false)
})

test('还焦时宿主焦点回调同步销毁，不再改写已还原的属性', () => {
  const { trigger, inside, api, press, dump, before, calls } = single({ defaultOpen: true })
  inside.focus()
  trigger.focus = () => api.destroy()
  press('Escape')
  assert.deepEqual(dump(), before)
  assert.deepEqual(calls, [])
})

// —— 重复挂载与销毁 ——

test('重复挂载由后者接管：单次点击只切换一次，旧句柄失效且不影响新实例', () => {
  const { trigger, content, api, attach, calls, dump, before, listenerCount } = single()
  const count = listenerCount()
  api.open()
  const next = attach({ placement: 'left' })
  assert.equal(listenerCount(), count)
  assert.equal(api.isOpen(), false)
  assert.equal(next.isOpen(), false)
  trigger.click()
  assert.equal(next.isOpen(), true)
  assert.deepEqual(calls, [true, true])
  api.open()
  api.destroy()
  assert.equal(next.isOpen(), true)
  assert.equal(content.getAttribute('data-popover-placement'), 'left')
  next.destroy()
  assert.deepEqual(dump(), before)
  assert.equal(listenerCount(), 0)
})

test('同一内容换绑触发器时，旧触发器完整还原', () => {
  const { doc, el, trigger, content, api, listenerCount } = single({ defaultOpen: true })
  const replacement = el('button')
  doc.body.append(replacement)
  const next = attachPopover(replacement, content)
  assert.equal(trigger.attrs.size + trigger.listeners.length, 0)
  replacement.click()
  assert.deepEqual([api.isOpen(), next.isOpen()], [false, true])
  next.destroy()
  assert.equal(listenerCount(), 0)
})

test('反复挂载与销毁 50 次不累积监听或属性', () => {
  const { api, attach, dump, before, listenerCount } = single()
  api.destroy()
  for (let i = 0; i < 50; i++) {
    const next = attach()
    next.open()
    next.destroy()
  }
  assert.deepEqual(dump(), before)
  assert.equal(listenerCount(), 0)
})

test('destroy 还原全部宿主属性与监听，幂等，之后句柄与事件均失效', () => {
  for (const attrs of [
    {},
    {
      trigger: { 'aria-expanded': 'true', 'aria-controls': 'legacy', 'aria-haspopup': 'menu', 'data-craft-popover': 'host' },
      content: {
        id: '', role: 'note', hidden: 'until-found', 'aria-hidden': 'false',
        'data-popover-state': 'host', 'data-popover-placement': 'auto',
      },
    },
  ]) {
    const { trigger, api, before, dump, calls, elsewhere, press, listenerCount } = single({ defaultOpen: false, ...attrs })
    api.open()
    api.destroy()
    api.destroy()
    api.open()
    api.toggle()
    trigger.click()
    elsewhere.fire('pointerdown')
    assert.equal(press('Escape').defaultPrevented, false)
    assert.deepEqual(dump(), before)
    assert.equal(api.isOpen(), false)
    assert.deepEqual(calls, [true])
    assert.equal(listenerCount(), 0)
  }
})

test('无效节点、同一节点或互相包含时返回安全句柄，options 可为 null', () => {
  const { doc, el } = page()
  const child = el('button'), wrapper = el('div', {}, child), button = el('button'), content = el('div')
  doc.body.append(wrapper, button, content)
  for (const args of [
    [null, content], [button, undefined], ['#a', '#b'], [doc, content], [button, button], [wrapper, child], [child, wrapper], [],
  ]) {
    const api = attachPopover(...args)
    for (const name of ['open', 'close', 'toggle', 'destroy']) api[name]()
    assert.equal(api.isOpen(), false)
  }
  assert.equal([wrapper, child, button, content].reduce((n, node) => n + node.attrs.size + node.listeners.length, 0), 0)
  attachPopover(button, content, null).destroy()
})

// —— 样式契约 ——

test('样式覆盖四向定位与收起态，只用语义 Token，并为减弱动态关闭过渡', () => {
  const css = readFileSync(join(import.meta.dirname, '../primitives/craft/popover.css'), 'utf8')
  for (const placement of ['top', 'bottom', 'left', 'right']) assert.ok(css.includes(`[data-popover-placement="${placement}"]`))
  assert.match(css, /\[data-popover-state="closed"\]\[hidden\]\s*\{\s*display:\s*none/)
  assert.match(css, /prefers-reduced-motion: reduce\)\s*\{\s*\[data-popover-state\]\s*\{\s*transition:\s*none/)
  assert.doesNotMatch(css, /#[\da-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\(|\d(?:px|rem|em|ms|s)\b/i)
})
