import test from 'node:test'
import assert from 'node:assert/strict'
import { attachDisclosure, attachAccordion } from '../primitives/craft/index.mjs'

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

function single(options, { tag = 'button', trigger: triggerAttrs, panel: panelAttrs } = {}) {
  const env = page()
  const trigger = env.el(tag, triggerAttrs)
  const inside = env.el('input')
  const panel = env.el('div', panelAttrs, inside)
  const elsewhere = env.el('button')
  env.doc.body.append(trigger, panel, elsewhere)
  const before = env.dump()
  const calls = []
  const api = attachDisclosure(trigger, panel, { onToggle: open => calls.push(open), ...options })
  const check = open => {
    assert.equal(api.isOpen(), open)
    assert.equal(trigger.getAttribute('aria-expanded'), String(open))
    assert.equal(panel.getAttribute('data-disclosure-state'), open ? 'open' : 'closed')
    assert.equal(panel.getAttribute('hidden'), open ? null : '')
  }
  return { ...env, trigger, panel, inside, elsewhere, before, calls, api, check }
}

function accordion(count, options, prepare) {
  const env = page()
  const triggers = [], panels = []
  const container = env.el('div')
  const add = (attrs = {}) => {
    const trigger = env.el('button', { 'data-accordion-trigger': '', ...attrs })
    const panel = env.el('div', { 'data-accordion-panel': '' }, env.el('input'))
    const item = env.el('section', {}, env.el('h3', {}, trigger), panel)
    triggers.push(trigger)
    panels.push(panel)
    container.append(item)
    return { trigger, panel, item }
  }
  for (let i = 0; i < count; i++) add()
  env.doc.body.append(container)
  prepare?.({ ...env, triggers, panels, container })
  const before = env.dump()
  const calls = []
  const api = attachAccordion(container, { onToggle: (open, index) => calls.push([open, index]), ...options })
  const check = (...open) => {
    triggers.forEach((trigger, i) => {
      assert.equal(trigger.getAttribute('aria-expanded'), String(open.includes(i)), 'expanded ' + i)
      assert.equal(panels[i].getAttribute('hidden'), open.includes(i) ? null : '', 'hidden ' + i)
      assert.equal(trigger.getAttribute('aria-controls'), panels[i].getAttribute('id'), 'controls ' + i)
    })
  }
  return { ...env, triggers, panels, container, add, before, calls, api, check }
}

// —— attachDisclosure ——

test('默认收起并建立 ARIA 关联，挂载不触发回调也不移动焦点', () => {
  const { trigger, panel, doc, calls, check } = single()
  check(false)
  assert.ok(panel.getAttribute('id'))
  assert.equal(trigger.getAttribute('aria-controls'), panel.getAttribute('id'))
  assert.deepEqual(calls, [])
  assert.equal(doc.activeElement, doc.body)
})

test('defaultOpen 优先于 aria-expanded，缺省时沿用宿主标记', () => {
  const trigger = { 'aria-expanded': 'true' }
  single({ defaultOpen: true }).check(true)
  single({}, { trigger }).check(true)
  single({ defaultOpen: false }, { trigger }).check(false)
  single({}, { panel: { hidden: '' } }).check(false)
})

test('保留宿主面板 id，自动 id 避开页面已占用的值且互不重复', () => {
  const { trigger, panel } = single({}, { panel: { id: 'faq' } })
  assert.equal(panel.getAttribute('id'), 'faq')
  assert.equal(trigger.getAttribute('aria-controls'), 'faq')

  const { doc, el } = page()
  const nodes = Array.from({ length: 3 }, () => [el('button'), el('div')])
  doc.body.append(...nodes.flat())
  const first = attachDisclosure(...nodes[0])
  const n = Number(nodes[0][1].getAttribute('id').match(/\d+$/)[0])
  const taken = 'craft-disclosure-' + (n + 1)
  doc.body.append(el('div', { id: taken }))
  attachDisclosure(...nodes[1])
  attachDisclosure(...nodes[2])
  const ids = nodes.map(([, panel]) => panel.getAttribute('id'))
  assert.equal(new Set([...ids, taken]).size, 4)
  first.destroy()
})

test('点击往返切换，回调时 DOM 已更新', () => {
  const { trigger, check, calls } = single()
  trigger.click()
  check(true)
  trigger.click()
  check(false)
  assert.deepEqual(calls, [true, false])

  const { el, doc } = page()
  const button = el('button'), panel = el('div')
  doc.body.append(button, panel)
  const seen = []
  attachDisclosure(button, panel, { onToggle: open => seen.push([open, panel.getAttribute('hidden')]) }).open()
  assert.deepEqual(seen, [[true, null]])
})

test('重复 open / close 幂等，只在状态改变时通知一次', () => {
  const { api, check, calls } = single()
  api.close()
  api.open()
  api.open()
  check(true)
  api.close()
  api.close()
  check(false)
  api.toggle()
  api.toggle()
  assert.deepEqual(calls, [true, false, true, false])
})

test('onToggle 内反向调用或销毁不会错乱、不会递归', () => {
  const calls = []
  const a = single({ onToggle(open) { calls.push(open); if (open) a.api.close() } })
  a.api.open()
  a.check(false)
  assert.deepEqual(calls, [true, false])
  const b = single({ closeOnEscape: true, onToggle() { b.api.destroy() } })
  b.trigger.click()
  assert.deepEqual(b.dump(), b.before)
  assert.equal(b.listenerCount(), 0)
})

test('disabled、aria-disabled 与禁用 fieldset 均不能展开，已展开的仍可用 API 收起', () => {
  for (const disable of [
    ({ trigger }) => trigger.setAttribute('disabled', ''),
    ({ trigger }) => trigger.setAttribute('aria-disabled', 'true'),
    ({ trigger, doc, el }) => doc.body.append(el('fieldset', { disabled: '' }, trigger)),
  ]) {
    const env = single()
    disable(env)
    env.trigger.fire('click')
    env.api.open()
    env.api.toggle()
    env.check(false)
    assert.deepEqual(env.calls, [])
  }
  const { trigger, api, check } = single({ defaultOpen: true })
  trigger.setAttribute('aria-disabled', 'true')
  trigger.fire('click')
  check(true)
  api.close()
  check(false)
})

test('原生按钮不重复处理 Enter / Space，非原生触发器补齐且忽略长按与修饰键', () => {
  const native = single()
  native.trigger.focus()
  for (const key of ['Enter', ' ']) assert.equal(native.press(key).defaultPrevented, false)
  native.check(false)

  const { trigger, check, press, calls } = single({}, { tag: 'div', trigger: { role: 'button', tabindex: '0' } })
  trigger.focus()
  assert.ok(press('Enter').defaultPrevented)
  check(true)
  assert.ok(press(' ').defaultPrevented)
  check(false)
  assert.ok(press(' ', { repeat: true }).defaultPrevented)
  for (const props of [{ ctrlKey: true }, { metaKey: true }, { isComposing: true }, { defaultPrevented: true }]) press('Enter', props)
  press('a')
  assert.deepEqual(calls, [true, false])
})

test('链接触发器的 Enter 交给原生，Space 由原语补齐', () => {
  const { trigger, check, press } = single({}, { tag: 'a', trigger: { href: '#', role: 'button' } })
  trigger.focus()
  assert.equal(press('Enter').defaultPrevented, false)
  check(false)
  assert.ok(press(' ').defaultPrevented)
  check(true)
})

test('Escape 与外部点击默认不关闭，也不在 document 上留监听', () => {
  const { inside, elsewhere, doc, check, press } = single({ defaultOpen: true })
  inside.focus()
  assert.equal(press('Escape').defaultPrevented, false)
  elsewhere.fire('pointerdown')
  check(true)
  assert.equal(doc.listeners.length, 0)
})

test('Escape 从面板内关闭并归还焦点，焦点在外部时关闭但不抢焦点', () => {
  const { trigger, inside, elsewhere, doc, api, check, press, calls } = single({ defaultOpen: true, closeOnEscape: true })
  inside.focus()
  assert.ok(press('Escape').defaultPrevented)
  check(false)
  assert.equal(doc.activeElement, trigger)
  assert.equal(press('Escape').defaultPrevented, false)
  api.open()
  elsewhere.focus()
  assert.ok(press('Escape').defaultPrevented)
  check(false)
  assert.equal(doc.activeElement, elsewhere)
  assert.deepEqual(calls, [false, true, false])
})

test('Escape 在输入法组合中或已被处理时忽略', () => {
  const { inside, check, press } = single({ defaultOpen: true, closeOnEscape: true })
  inside.focus()
  press('Escape', { isComposing: true })
  press('Escape', { defaultPrevented: true })
  press('Esc')
  check(true)
})

test('嵌套与并列弹出层每次 Escape 只关最上层，隐藏或移除的层不拦截', () => {
  const { doc, el, press } = page()
  const field = el('input'), innerTrigger = el('button'), innerPanel = el('div', {}, el('input'))
  const outerPanel = el('div', {}, field, innerTrigger, innerPanel)
  const outerTrigger = el('button'), peerTrigger = el('button'), peerPanel = el('div')
  doc.body.append(outerTrigger, outerPanel, peerTrigger, peerPanel)
  const options = { closeOnEscape: true, defaultOpen: true }
  const outer = attachDisclosure(outerTrigger, outerPanel, options)
  const inner = attachDisclosure(innerTrigger, innerPanel, options)
  const state = () => [outer.isOpen(), inner.isOpen()]
  field.focus()
  press('Escape')
  assert.deepEqual(state(), [true, false])
  press('Escape')
  assert.deepEqual(state(), [false, false])

  outer.open()
  inner.open()
  outer.close()
  const peer = attachDisclosure(peerTrigger, peerPanel, options)
  doc.activeElement = doc.body
  peerTrigger.remove()
  outer.open()
  inner.close()
  press('Escape')
  assert.deepEqual(state(), [false, false])
  assert.equal(peer.isOpen(), true)
  for (const api of [outer, inner, peer]) api.destroy()
  assert.equal(doc.listeners.length, 0)
})

test('外层已收起时，仍展开的内层不吞掉其他层的 Escape', () => {
  const { doc, el, press } = page()
  const innerTrigger = el('button'), innerPanel = el('div')
  const outerPanel = el('div', {}, innerTrigger, innerPanel)
  const outerTrigger = el('button'), peerTrigger = el('button'), peerPanel = el('div')
  doc.body.append(peerTrigger, peerPanel, outerTrigger, outerPanel)
  const options = { closeOnEscape: true, defaultOpen: true }
  const peer = attachDisclosure(peerTrigger, peerPanel, options)
  const outer = attachDisclosure(outerTrigger, outerPanel, options)
  const inner = attachDisclosure(innerTrigger, innerPanel, options)
  outer.close()
  press('Escape')
  assert.equal(peer.isOpen(), false)
  assert.equal(inner.isOpen(), true)
  for (const api of [peer, outer, inner]) api.destroy()
})

test('外部按下关闭，触发器与面板内部按下不关闭，触发器点击不会先关后开', () => {
  const { trigger, inside, panel, elsewhere, check, calls } = single({ defaultOpen: true, closeOnOutsideClick: true })
  for (const node of [inside, panel, trigger]) node.fire('pointerdown')
  check(true)
  trigger.click()
  check(false)
  trigger.click()
  elsewhere.fire('pointerdown')
  elsewhere.fire('pointerdown')
  check(false)
  assert.deepEqual(calls, [false, true, false])
})

test('外部点击在捕获阶段处理，宿主阻止冒泡也能关闭；面板内拖选到外部松开不误关', () => {
  const { inside, elsewhere, doc, check } = single({ defaultOpen: true, closeOnOutsideClick: true })
  assert.ok(doc.listeners.every(l => l.capture))
  inside.fire('pointerdown')
  elsewhere.fire('pointerup')
  doc.body.fire('click')
  check(true)
  elsewhere.fire('pointerdown')
  check(false)
})

test('close() 仅在焦点位于面板内时归还焦点', () => {
  const { trigger, inside, elsewhere, doc, api } = single({ defaultOpen: true })
  elsewhere.focus()
  api.close()
  assert.equal(doc.activeElement, elsewhere)
  api.open()
  assert.equal(doc.activeElement, elsewhere)
  inside.focus()
  api.close()
  assert.equal(doc.activeElement, trigger)
})

test('destroy 还原全部宿主属性与监听，幂等，之后句柄与事件均失效', () => {
  for (const attrs of [
    {},
    {
      trigger: { 'aria-expanded': 'true', 'aria-controls': 'legacy', 'data-craft-disclosure': 'host' },
      panel: { id: 'p', hidden: 'until-found', 'data-disclosure-state': 'host' },
    },
  ]) {
    const { trigger, api, before, dump, calls, elsewhere, press, listenerCount } = single(
      { closeOnEscape: true, closeOnOutsideClick: true, defaultOpen: false }, attrs)
    api.open()
    api.destroy()
    api.destroy()
    api.open()
    api.toggle()
    trigger.click()
    elsewhere.fire('pointerdown')
    press('Escape')
    assert.deepEqual(dump(), before)
    assert.equal(api.isOpen(), false)
    assert.deepEqual(calls, [true])
    assert.equal(listenerCount(), 0)
  }
})

test('无效触发器、面板或容器返回可安全调用的句柄，options 可为 null', () => {
  const { doc, el } = page()
  const button = el('button'), panel = el('div')
  doc.body.append(button, panel)
  for (const args of [[null, panel], [button, undefined], ['#a', '#b'], [doc, panel], []]) {
    const api = attachDisclosure(...args)
    for (const name of ['open', 'close', 'toggle', 'destroy']) api[name]()
    assert.equal(api.isOpen(), false)
  }
  assert.equal(button.attrs.size + panel.attrs.size, 0)
  for (const container of [null, undefined, '', {}, doc]) {
    const api = attachAccordion(container)
    for (const name of ['open', 'close', 'closeAll', 'sync', 'destroy']) api[name](0)
  }
  attachDisclosure(button, panel, null).destroy()
  attachAccordion(panel, null).destroy()
})

// —— attachAccordion ——

test('single 默认互斥，先收起旧项再通知新项，再次点击可全部收起', () => {
  const { triggers, check, calls } = accordion(3)
  check()
  triggers[0].click()
  check(0)
  triggers[2].click()
  check(2)
  triggers[2].click()
  check()
  assert.deepEqual(calls, [[true, 0], [false, 0], [true, 2], [false, 2]])
})

test('single: false 允许多项展开，closeAll 只通知已展开项', () => {
  const { triggers, api, check, calls } = accordion(3, { single: false })
  triggers[0].click()
  triggers[2].click()
  check(0, 2)
  calls.length = 0
  api.closeAll()
  api.closeAll()
  check()
  assert.deepEqual(calls, [[false, 0], [false, 2]])
})

test('多个预置展开项在 single 下只保留首个，multiple 下全部保留', () => {
  const preset = ({ triggers }) => { for (const i of [1, 2]) triggers[i].setAttribute('aria-expanded', 'true') }
  const one = accordion(3, {}, preset)
  one.check(1)
  assert.deepEqual(one.calls, [])
  accordion(3, { single: false }, preset).check(1, 2)
})

test('open / close 按索引操作且幂等，越界与非法索引忽略', () => {
  const { api, check, calls } = accordion(2)
  for (const index of [-1, 2, 0.5, NaN, null, undefined, 'length', 'at']) {
    api.open(index)
    api.close(index)
  }
  check()
  api.open(1)
  api.open(1)
  check(1)
  api.close(0)
  check(1)
  api.close(1)
  api.close(1)
  assert.deepEqual(calls, [[true, 1], [false, 1]])
})

test('上下键循环移动焦点，Home / End 到首尾，不改变展开状态与 tabindex', () => {
  const { triggers, doc, press, check } = accordion(3)
  triggers[0].focus()
  for (const [key, to] of [
    ['ArrowDown', 1], ['ArrowDown', 2], ['ArrowDown', 0], ['ArrowUp', 2], ['ArrowUp', 1], ['Home', 0], ['Home', 0], ['End', 2],
  ]) {
    assert.ok(press(key).defaultPrevented)
    assert.equal(doc.activeElement, triggers[to], key)
  }
  check()
  assert.ok(triggers.every(trigger => trigger.getAttribute('tabindex') === null))
})

test('焦点移动跳过 disabled、aria-disabled、隐藏与 CSS 隐藏项，禁用项保留索引', () => {
  const { triggers, doc, press, api, check } = accordion(7, {}, ({ triggers }) => {
    triggers[0].setAttribute('disabled', '')
    triggers[2].setAttribute('aria-disabled', 'true')
    triggers[3].parentElement.setAttribute('hidden', '')
    triggers[4].cssHidden = true
    triggers[6].setAttribute('disabled', '')
  })
  triggers[1].focus()
  for (const [key, to] of [['ArrowDown', 5], ['ArrowDown', 1], ['ArrowUp', 5], ['Home', 1], ['End', 5]]) {
    press(key)
    assert.equal(doc.activeElement, triggers[to], key)
  }
  api.open(2)
  triggers[2].fire('click')
  check()
  api.open(5)
  check(5)
})

test('修饰键、左右键、输入法与面板内输入框的方向键全部透传', () => {
  const { triggers, panels, doc, press, api } = accordion(2)
  api.open(0)
  triggers[0].focus()
  for (const props of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { shiftKey: true }, { isComposing: true }]) {
    assert.equal(press('ArrowDown', props).defaultPrevented, false)
  }
  for (const key of ['ArrowLeft', 'ArrowRight', 'Tab', 'a']) assert.equal(press(key).defaultPrevented, false)
  assert.equal(doc.activeElement, triggers[0])
  const input = panels[0].children[0]
  input.focus()
  for (const key of ['ArrowDown', 'Home']) assert.equal(press(key).defaultPrevented, false)
  assert.equal(doc.activeElement, input)
})

test('互斥收起含焦点的面板时，焦点归还给该面板的触发器', () => {
  const { triggers, panels, doc, api, check } = accordion(2)
  api.open(0)
  panels[0].children[0].focus()
  api.open(1)
  check(1)
  assert.equal(doc.activeElement, triggers[0])
})

test('sync 接管新增项并保持已有展开状态，重排后索引随 DOM 顺序', () => {
  const { container, triggers, panels, add, api, check, calls, doc, press } = accordion(2)
  api.open(1)
  const added = add({ 'aria-expanded': 'true' })
  added.trigger.click()
  assert.equal(added.trigger.getAttribute('aria-controls'), null)
  api.sync()
  api.sync()
  check(1)
  added.trigger.click()
  check(2)
  // 把首项移到末尾
  container.append(container.children[0])
  triggers.push(triggers.shift())
  panels.push(panels.shift())
  api.sync()
  check(1)
  calls.length = 0
  api.open(2)
  assert.deepEqual(calls, [[false, 1], [true, 2]])
  triggers[2].focus()
  press('ArrowDown')
  assert.equal(doc.activeElement, triggers[0])
})

test('sync 释放被移除的项并还原属性，移除的展开项不再参与互斥', () => {
  const { container, triggers, panels, api, check, calls } = accordion(3)
  api.open(0)
  const gone = container.children[0]
  gone.remove()
  api.sync()
  assert.deepEqual(gone.flat().map(node => [...node.attrs.keys()]), [[], ['data-accordion-trigger'], ['data-accordion-panel'], []])
  assert.equal(gone.flat().reduce((n, node) => n + node.listeners.length, 0), 0)
  triggers.shift()
  panels.shift()
  calls.length = 0
  api.open(1)
  check(1)
  assert.deepEqual(calls, [[true, 1]])
})

test('sync 在面板被替换后重新配对，延续该项的展开状态', () => {
  const { container, el, panels, api, check, calls } = accordion(2)
  api.open(0)
  calls.length = 0
  const old = panels[0]
  old.remove()
  panels[0] = el('div', { 'data-accordion-panel': '' })
  container.children[0].append(panels[0])
  api.sync()
  check(0)
  assert.deepEqual([...old.attrs.keys()], ['data-accordion-panel'])
  assert.deepEqual(calls, [])
})

test('按 aria-controls 配对优先于相邻顺序，缺少面板的触发器忽略', () => {
  const { doc, el } = page()
  const mark = { 'data-accordion-trigger': '' }
  const [a, b, orphan] = [el('button', { ...mark, 'aria-controls': 'pa' }), el('button', { ...mark, 'aria-controls': 'pb' }), el('button', mark)]
  const pb = el('div', { 'data-accordion-panel': '', id: 'pb' }), pa = el('div', { 'data-accordion-panel': '', id: 'pa' })
  const container = el('div', {}, a, b, pb, pa, orphan)
  doc.body.append(container)
  const api = attachAccordion(container)
  api.open(0)
  assert.equal(pa.getAttribute('hidden'), null)
  assert.equal(pb.getAttribute('hidden'), '')
  api.open(2)
  assert.equal(orphan.getAttribute('aria-expanded'), null)
  assert.equal(api.close(0), undefined)
  assert.equal(pa.getAttribute('hidden'), '')
})

test('嵌套手风琴无论挂载先后都互不接管，内层切换不影响外层', () => {
  for (const innerFirst of [true, false]) {
    const { doc, el, press, dump, listenerCount } = page()
    const pair = (...children) => [
      el('button', { 'data-accordion-trigger': '' }), el('div', { 'data-accordion-panel': '' }, ...children),
    ]
    const inner = el('div', {}, ...pair(), ...pair())
    const outer = el('div', {}, ...pair(inner), ...pair())
    doc.body.append(outer)
    const before = dump()
    const calls = []
    const mount = { inner: () => attachAccordion(inner), outer: () => attachAccordion(outer, { onToggle: (...args) => calls.push(args) }) }
    const apis = (innerFirst ? ['inner', 'outer'] : ['outer', 'inner']).map(name => mount[name]())
    const [first, , last] = outer.children
    first.click()
    inner.children[0].click()
    inner.children[2].click()
    assert.deepEqual(calls, [[true, 0]])
    assert.equal(first.getAttribute('aria-expanded'), 'true')
    assert.equal(inner.children[0].getAttribute('aria-expanded'), 'false')
    inner.children[2].focus()
    press('ArrowDown')
    assert.equal(doc.activeElement, inner.children[0])
    last.focus()
    press('ArrowUp')
    assert.equal(doc.activeElement, first)
    for (const api of apis) api.destroy()
    assert.deepEqual(dump(), before)
    assert.equal(listenerCount(), 0)
  }
})

test('互斥收起的回调中销毁手风琴时，不再发出过期通知', () => {
  const calls = []
  const env = accordion(2, { onToggle(open, index) { calls.push([open, index]); if (!open) env.api.destroy() } })
  env.api.open(0)
  env.api.open(1)
  assert.deepEqual(calls, [[true, 0], [false, 0]])
  assert.deepEqual(env.dump(), env.before)
  assert.equal(env.listenerCount(), 0)
})

test('手风琴 destroy 彻底还原并幂等，之后 API、点击、方向键与 sync 均无效', () => {
  const { triggers, api, before, dump, calls, doc, press, listenerCount } = accordion(3, {}, ({ triggers, panels }) => {
    triggers[1].setAttribute('aria-expanded', 'true')
    panels[2].setAttribute('id', 'host')
    panels[2].setAttribute('hidden', '')
  })
  api.open(2)
  api.destroy()
  api.destroy()
  calls.length = 0
  api.sync()
  api.open(0)
  api.closeAll()
  triggers[0].click()
  triggers[0].focus()
  assert.equal(press('ArrowDown').defaultPrevented, false)
  assert.equal(doc.activeElement, triggers[0])
  assert.deepEqual(dump(), before)
  assert.deepEqual(calls, [])
  assert.equal(listenerCount(), 0)
  const again = attachAccordion(triggers[0].closest('div'))
  assert.equal(triggers[1].getAttribute('aria-expanded'), 'true')
  again.destroy()
  assert.deepEqual(dump(), before)
})
