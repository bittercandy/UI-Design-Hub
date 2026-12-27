import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { verify } from '../scripts/verify-invariants.mjs'
import { attachSortableList } from '../primitives/craft/index.mjs'

const ROOT = join(import.meta.dirname, '..')

// 最小 DOM 替身：文本节点、捕获与冒泡、焦点事件、按 DOM 顺序计算的几何。
// 与浏览器一致：节点被移动或移除时失去焦点，moves 记录每个节点被移动的次数。
class Node {
  attrs = new Map()
  listeners = []
  childNodes = []
  parentNode = null
  text = ''
  size = 40
  moves = 0
  constructor(doc, tag, attrs = {}, children = []) {
    this.ownerDocument = doc
    this.tag = tag
    this.nodeType = tag === '#text' ? 3 : 1
    for (const [name, value] of Object.entries(attrs)) this.setAttribute(name, value)
    this.append(...children)
  }
  get children() { return this.childNodes.filter(node => node.nodeType === 1) }
  get parentElement() { return this.parentNode }
  get nextSibling() { return this.parentNode?.childNodes[this.parentNode.childNodes.indexOf(this) + 1] ?? null }
  get disabled() { return ['button', 'input'].includes(this.tag) && this.attrs.has('disabled') }
  get isConnected() { return this.ownerDocument.body.contains(this) }
  get textContent() { return this.text + this.childNodes.map(node => node.textContent).join('') }
  set textContent(value) {
    this.childNodes = []
    this.text = value
    if (this.attrs.has('aria-live')) this.ownerDocument.spoken.push(value)
  }
  getAttribute(name) { return this.attrs.get(name) ?? null }
  setAttribute(name, value) { this.attrs.set(name, String(value)) }
  removeAttribute(name) { this.attrs.delete(name) }
  getRootNode() { return this.isConnected ? this.ownerDocument : this.path().at(-1) }
  insertBefore(node, ref) {
    assert.ok(ref === null || ref.parentNode === this, 'insertBefore 的参照节点必须是子节点')
    if (node === ref) return
    if (node.parentNode) node.moves++
    node.remove()
    node.parentNode = this
    this.childNodes.splice(ref ? this.childNodes.indexOf(ref) : this.childNodes.length, 0, node)
  }
  append(...nodes) { for (const node of nodes) this.insertBefore(node, null) }
  after(node) { this.parentNode.insertBefore(node, this.nextSibling) }
  remove() {
    if (!this.parentNode) return
    const { ownerDocument: doc } = this
    if (this.contains(doc.activeElement)) {
      const last = doc.activeElement
      doc.activeElement = doc.body
      last.fire('focusout', { relatedTarget: null })
    }
    this.parentNode.childNodes.splice(this.parentNode.childNodes.indexOf(this), 1)
    this.parentNode = null
  }
  path() {
    const path = []
    for (let node = this; node; node = node.parentNode) path.push(node)
    return path
  }
  flat() { return this.children.flatMap(node => [node, ...node.flat()]) }
  contains(node) { return node?.path?.().includes(this) ?? false }
  matches(selector) {
    if (selector === ':disabled') return this.disabled
    return selector.split(',').some(part => {
      const match = part.trim().match(/^([a-z]*)((?:\[[^\]]+\]|:not\(\[[^\]]+\]\))*)$/)
      if (!match || !part.trim()) throw new SyntaxError('无效选择器: ' + selector)
      const [, tag, tests] = match
      return (!tag || tag === this.tag) && [...tests.matchAll(/(:not\()?\[([\w-]+)(?:="([^"]*)")?\]/g)]
        .every(([, not, name, value]) => !not === (this.attrs.has(name) && (value === undefined || value === this.getAttribute(name))))
    })
  }
  closest(selector) { return this.path().find(node => node.matches(selector)) ?? null }
  querySelectorAll(selector) {
    this.matches(selector)
    return this.flat().filter(node => node.matches(selector))
  }
  checkVisibility() { return this.isConnected && !this.path().some(node => node.cssHidden || node.attrs.has('hidden')) }
  // 同级元素沿主轴首尾相接，reversed 模拟 RTL 与反向布局。
  getBoundingClientRect() {
    const { children, reversed } = this.parentNode
    const before = children.slice(0, children.indexOf(this)).reduce((sum, node) => sum + node.size, 0)
    const start = reversed ? 1000 - before - this.size : before
    return { top: start, left: start, width: this.size, height: this.size }
  }
  focus() {
    const doc = this.ownerDocument
    const last = doc.activeElement
    if (last === this || !this.isConnected || this.getAttribute('tabindex') === null) return
    doc.activeElement = doc.body
    last.fire('focusout', { relatedTarget: this })
    doc.activeElement = this
    this.fire('focusin', { relatedTarget: last })
  }
  addEventListener(type, handler, capture = false) { this.listeners.push({ type, handler, capture }) }
  removeEventListener(type, handler, capture = false) {
    this.listeners = this.listeners.filter(l => l.type !== type || l.handler !== handler || l.capture !== capture)
  }
  fire(type, props = {}) {
    const path = [...this.path(), this.ownerDocument]
    let stopped = false
    const event = {
      type, target: this, defaultPrevented: false, composedPath: () => path,
      preventDefault() { this.defaultPrevented = true }, stopPropagation() { stopped = true }, ...props,
    }
    for (const capture of [true, false]) {
      for (const node of capture ? path.toReversed() : path) {
        if (stopped) return event
        for (const l of [...node.listeners]) if (l.type === type && l.capture === capture) l.handler(event)
      }
    }
    return event
  }
}

function page() {
  const doc = new Node(null, '#document')
  doc.path = () => []
  doc.nodeType = 9
  doc.spoken = []
  doc.createElement = tag => new Node(doc, tag)
  const el = (tag, attrs, ...children) => new Node(doc, tag, attrs, children)
  const text = value => Object.assign(new Node(doc, '#text'), { text: value })
  doc.body = new Node(doc, 'body')
  doc.activeElement = doc.body
  const li = (label, attrs) => Object.assign(el('li', { 'data-sortable-item': '', ...attrs }), { text: label })
  const all = () => [doc, doc.body, ...doc.body.flat()]
  const listenerCount = () => all().reduce((n, node) => n + node.listeners.length, 0)
  const dump = () => doc.body.flat().map(node => [node.tag, node.text, Object.fromEntries(node.attrs)])
  return { doc, el, li, text, listenerCount, dump }
}

const OFF = { 'aria-disabled': 'true' }

// items 为名称或 [名称, 属性]，默认四项甲乙丙丁。
function setup({ items: list = ['甲', '乙', '丙', '丁'], container: attrs, prepare, ...options } = {}) {
  const env = page()
  const items = list.map(item => env.li(...[item].flat()))
  const container = env.el('ul', attrs, ...items)
  const elsewhere = env.el('button', { tabindex: '0' })
  env.doc.body.append(env.el('div', {}, container), elsewhere)
  prepare?.({ ...env, container, items })
  const before = env.dump()
  const calls = []
  const attach = extra => attachSortableList(container, {
    onReorder: ({ from, to, item, order }) => calls.push([from, to, item.text, order.map(node => node.text).join('')]),
    ...options, ...extra,
  })
  const api = attach()
  const press = (key, props) => env.doc.activeElement.fire('keydown', { key, ...props })
  const keys = (...names) => names.forEach(key => press(key))
  const order = () => container.querySelectorAll('[data-sortable-item]').map(item => item.text).join('')
  const grabbed = () => container.querySelectorAll('[data-sortable-grabbed="true"]').map(item => item.text).join('')
  const stops = () => container.querySelectorAll('[tabindex="0"]').map(item => item.text).join('')
  const last = () => env.doc.spoken.at(-1)
  const pointer = (target, type, at, props) => target.fire(type, {
    button: 0, pointerId: 1, isPrimary: true, clientX: at, clientY: at, ...props,
  })
  return { ...env, items, container, elsewhere, before, calls, attach, api, press, keys, order, grabbed, stops, last, pointer }
}

// —— 挂载与漫游焦点 ——

test('挂载写入属性契约，仅首个可用项可 Tab，不移焦、不播报、不触发回调', () => {
  const { doc, items, container, stops, calls } = setup({ items: [['甲', OFF], '乙', '丙'] })
  assert.equal(container.getAttribute('data-craft-sortable'), 'vertical')
  assert.equal(stops(), '乙')
  for (const item of items) {
    assert.equal(item.getAttribute('aria-roledescription'), 'sortable')
    assert.equal(item.getAttribute('data-sortable-grabbed'), 'false')
  }
  const region = container.nextSibling
  assert.equal(region.getAttribute('aria-live'), 'assertive')
  assert.equal(region.textContent, '')
  assert.deepEqual([doc.activeElement, doc.spoken, calls], [doc.body, [], []])
})

test('未抓起时方向键与 Home / End 只移动焦点，首尾钳制，不改变顺序', () => {
  const { doc, items, keys, press, order, stops, calls } = setup()
  items[0].focus()
  for (const [key, expected] of [
    ['ArrowUp', 0], ['ArrowDown', 1], ['ArrowDown', 2], ['Home', 0], ['End', 3], ['ArrowDown', 3], ['ArrowUp', 2],
  ]) {
    assert.ok(press(key).defaultPrevented)
    assert.equal(doc.activeElement, items[expected])
    assert.equal(stops(), items[expected].text)
  }
  keys('Escape')
  assert.equal(press('Escape').defaultPrevented, false)
  assert.equal(order(), '甲乙丙丁')
  assert.deepEqual(calls, [])
})

test('漫游焦点跳过 aria-disabled、原生 disabled、hidden、隐藏分组与 CSS 隐藏项', () => {
  const { doc, items, press } = setup({
    items: ['甲', ['乙', OFF], ['丙', { hidden: '' }], ['丁', { disabled: '' }], '戊', '己', '庚'],
    prepare: ({ container, el, items }) => {
      items[4].cssHidden = true
      container.insertBefore(el('div', { 'aria-hidden': 'true' }, items[5]), items[6])
    },
  })
  items[0].focus()
  press('ArrowDown')
  assert.equal(doc.activeElement, items[6])
  press('ArrowUp')
  assert.equal(doc.activeElement, items[0])
})

test('在尚未展开的面板内挂载时仍保留 Tab 停靠点', () => {
  for (const hide of [panel => { panel.cssHidden = true }, panel => panel.setAttribute('hidden', '')]) {
    const { stops } = setup({ items: [['甲', OFF], '乙'], prepare: ({ container }) => hide(container.parentNode) })
    assert.equal(stops(), '乙')
  }
})

// —— 键盘排序 ——

test('Space / Enter 抓起，方向键实时换位，焦点始终在原项，落位触发一次 onReorder', () => {
  for (const key of [' ', 'Enter']) {
    const { doc, items, press, keys, order, grabbed, stops, calls } = setup()
    items[0].focus()
    assert.ok(press(key).defaultPrevented)
    assert.equal(grabbed(), '甲')
    for (const [arrow, expected] of [['ArrowDown', '乙甲丙丁'], ['ArrowDown', '乙丙甲丁'], ['ArrowUp', '乙甲丙丁'], ['End', '乙丙丁甲'], ['Home', '甲乙丙丁'], ['ArrowDown', '乙甲丙丁']]) {
      assert.ok(press(arrow).defaultPrevented)
      assert.equal(order(), expected)
      assert.equal(doc.activeElement, items[0])
      assert.equal(stops(), '甲')
    }
    assert.deepEqual(calls, [])
    keys(key)
    assert.equal(grabbed(), '')
    assert.deepEqual(calls, [[0, 1, '甲', '乙甲丙丁']])
  }
})

test('被抓起的节点自身从不移动，焦点无需补回', () => {
  const { items, keys } = setup()
  items[1].focus()
  items[1].moves = 0
  keys(' ', 'ArrowDown', 'ArrowDown', 'Home', 'End', 'Escape')
  assert.equal(items[1].moves, 0)
})

test('Escape 精确还原至抓起前，不触发 onReorder；再次抓起以还原后的位置为准', () => {
  const { doc, items, press, keys, order, grabbed, calls } = setup()
  items[2].focus()
  keys(' ', 'ArrowUp', 'ArrowUp')
  assert.equal(order(), '丙甲乙丁')
  assert.ok(press('Escape').defaultPrevented)
  assert.equal(order(), '甲乙丙丁')
  assert.equal(grabbed(), '')
  assert.equal(doc.activeElement, items[2])
  assert.deepEqual(calls, [])
  keys('Enter', 'ArrowDown', 'Enter')
  assert.deepEqual(calls, [[2, 3, '丙', '甲乙丁丙']])
})

test('原位放下与移动后又移回均不触发 onReorder', () => {
  const { items, keys, calls, last } = setup()
  items[1].focus()
  keys(' ', ' ')
  keys(' ', 'ArrowDown', 'ArrowUp', ' ')
  assert.deepEqual(calls, [])
  assert.match(last(), /已放下“乙”，最终第 2 位/)
})

test('抓起态在首尾钳制，不循环，并说明无法继续移动', () => {
  const { items, keys, order, last } = setup()
  items[3].focus()
  keys(' ', 'ArrowDown', 'End')
  assert.equal(order(), '甲乙丙丁')
  assert.equal(last(), '“丁”无法继续移动，仍在第 4 位，共 4 位。')
  keys('Home', 'ArrowUp')
  assert.equal(order(), '丁甲乙丙')
  assert.equal(last(), '“丁”无法继续移动，仍在第 1 位，共 4 位。')
})

test('禁用与隐藏项固定在原索引，其余项跨过它们换位，且往返对称', () => {
  const { items, keys, order, calls } = setup({ items: ['甲', ['乙', OFF], ['丙', { hidden: '' }], '丁', ['戊', OFF]] })
  items[0].focus()
  keys(' ', 'ArrowDown')
  assert.equal(order(), '丁乙丙甲戊')
  keys('ArrowDown')
  assert.equal(order(), '丁乙丙甲戊')
  keys('ArrowUp')
  assert.equal(order(), '甲乙丙丁戊')
  keys('ArrowDown', ' ')
  assert.deepEqual(calls, [[0, 3, '甲', '丁乙丙甲戊']])
})

test('禁用项自身聚焦时不能抓起，也不拦截按键', () => {
  const { items, press, grabbed } = setup({ items: [['甲', OFF], '乙'] })
  items[0].focus()
  for (const key of [' ', 'Enter', 'ArrowDown']) assert.equal(press(key).defaultPrevented, false)
  assert.equal(grabbed(), '')
})

test('水平模式只响应左右方向键，RTL 与反向布局按屏幕方向移动', () => {
  const { container, items, press, keys, order } = setup({ orientation: 'horizontal' })
  assert.equal(container.getAttribute('data-craft-sortable'), 'horizontal')
  items[0].focus()
  keys(' ', 'ArrowRight')
  assert.equal(order(), '乙甲丙丁')
  assert.equal(press('ArrowDown').defaultPrevented, false)
  assert.equal(order(), '乙甲丙丁')
  keys('ArrowLeft', ' ')
  container.reversed = true
  keys(' ', 'ArrowRight')
  assert.equal(order(), '甲乙丙丁')
  keys('ArrowLeft')
  assert.equal(order(), '乙甲丙丁')
})

test('长按重复、修饰键、输入法组合、已处理事件与子控件按键均不误触', () => {
  const { doc, el, items, press, grabbed, order } = setup()
  items[0].focus()
  for (const props of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { shiftKey: true },
    { isComposing: true }, { keyCode: 229 }, { defaultPrevented: true }]) {
    press(' ', props)
    assert.equal(grabbed(), '')
  }
  press(' ')
  assert.ok(press(' ', { repeat: true }).defaultPrevented)
  assert.equal(grabbed(), '甲')
  press('ArrowDown', { repeat: true })
  assert.equal(order(), '乙甲丙丁')
  press(' ')
  const button = el('button', { tabindex: '0' })
  items[1].append(button)
  button.focus()
  assert.equal(doc.activeElement, button)
  for (const key of [' ', 'Enter', 'ArrowDown']) assert.equal(press(key).defaultPrevented, false)
  assert.equal(grabbed(), '')
})

test('键盘抓起后焦点离开即还原，不夺回焦点；切换窗口不取消', () => {
  const { doc, items, elsewhere, keys, order, grabbed, calls } = setup()
  items[0].focus()
  keys(' ', 'ArrowDown')
  items[0].fire('focusout', { relatedTarget: null })
  assert.equal(grabbed(), '甲')
  elsewhere.focus()
  assert.deepEqual([order(), grabbed(), doc.activeElement], ['甲乙丙丁', '', elsewhere])
  items[0].focus()
  keys(' ', 'ArrowDown')
  items[1].moves = 0
  items[1].focus()
  assert.deepEqual([order(), grabbed(), doc.activeElement, items[1].moves], ['甲乙丙丁', '', items[1], 0])
  assert.deepEqual(calls, [])
})

// —— 播报 ——

test('抓起、移动、落位、取消依次给出中文播报，隐藏项不计入位次', () => {
  const { doc, items, keys } = setup({ items: ['甲', ['乙', { hidden: '' }], ['丙', { 'aria-label': '第三项' }]] })
  items[0].focus()
  keys(' ', 'ArrowDown', ' ', ' ', 'ArrowUp', 'Escape')
  assert.deepEqual(doc.spoken, [
    '已抓起“甲”，当前第 1 位，共 2 位。按上下方向键移动，空格或回车放下，Esc 取消。',
    '“甲”已移至第 2 位，共 2 位。',
    '已放下“甲”，最终第 2 位，共 2 位。',
    '已抓起“甲”，当前第 2 位，共 2 位。按上下方向键移动，空格或回车放下，Esc 取消。',
    '“甲”已移至第 1 位，共 2 位。',
    '已取消移动，“甲”回到第 2 位，共 2 位。',
  ])
  items[2].focus()
  keys(' ')
  assert.match(doc.spoken.at(-1), /已抓起“第三项”/)
})

test('宿主 liveRegion 只改写文本，不自建节点，销毁时清空本实例的播报', () => {
  const { doc, el, container, items, keys, api } = setup()
  const region = el('p', { 'aria-live': 'polite', id: 'live' })
  doc.body.append(region)
  api.destroy()
  const next = attachSortableList(container, { liveRegion: region })
  assert.equal(container.nextSibling, null)
  items[0].focus()
  keys(' ')
  assert.match(region.textContent, /已抓起“甲”/)
  next.destroy()
  assert.equal(region.textContent, '')
  assert.deepEqual(Object.fromEntries(region.attrs), { 'aria-live': 'polite', id: 'live' })
  const other = attachSortableList(container, { liveRegion: region })
  region.textContent = '宿主消息'
  other.destroy()
  assert.equal(region.textContent, '宿主消息')
})

// —— 指针拖拽 ——

test('指针越过相邻项中线才换位，释放落位并触发一次 onReorder', () => {
  const { doc, items, pointer, order, grabbed, calls, last, listenerCount } = setup()
  const idle = listenerCount()
  pointer(items[0], 'pointerdown', 20)
  pointer(doc.body, 'pointermove', 22)
  assert.equal(grabbed(), '')
  pointer(doc.body, 'pointermove', 59)
  assert.equal(grabbed(), '甲')
  assert.equal(order(), '甲乙丙丁')
  pointer(doc.body, 'pointermove', 61)
  assert.equal(order(), '乙甲丙丁')
  pointer(doc.body, 'pointermove', 61)
  assert.equal(order(), '乙甲丙丁')
  pointer(doc.body, 'pointermove', 900)
  assert.equal(order(), '乙丙丁甲')
  pointer(doc.body, 'pointermove', 90)
  assert.equal(order(), '乙丙甲丁')
  pointer(doc.body, 'pointerup', 90)
  assert.equal(grabbed(), '')
  assert.deepEqual(calls, [[0, 2, '甲', '乙丙甲丁']])
  assert.match(last(), /已放下“甲”/)
  assert.equal(items[0].moves, 0)
  assert.equal(listenerCount(), idle)
})

test('高度不一的项换位后指针不动也不来回跳', () => {
  const { doc, items, pointer, order } = setup()
  items[1].size = 200
  pointer(items[0], 'pointerdown', 20)
  pointer(doc.body, 'pointermove', 141)
  for (let i = 0; i < 4; i++) {
    pointer(doc.body, 'pointermove', 141)
    assert.equal(order(), '乙甲丙丁')
  }
})

test('指针拖拽在水平与反向布局下按横坐标换位，禁用项固定', () => {
  const { doc, container, items, pointer, order } = setup({ orientation: 'horizontal', items: ['甲', ['乙', OFF], '丙'] })
  container.reversed = true
  pointer(items[0], 'pointerdown', 980)
  pointer(doc.body, 'pointermove', 890, { clientY: 0 })
  assert.equal(order(), '丙乙甲')
  pointer(doc.body, 'pointerup', 890)
})

test('Escape、pointercancel 与新的按下均取消拖拽并还原', () => {
  const { doc, items, pointer, order, grabbed, press, calls, listenerCount } = setup()
  const idle = listenerCount()
  for (const cancel of [
    () => assert.ok(press('Escape').defaultPrevented),
    () => pointer(doc.body, 'pointercancel', 0),
    () => { pointer(items[1], 'pointerdown', 0); pointer(doc.body, 'pointerup', 0) },
  ]) {
    pointer(items[0], 'pointerdown', 20)
    pointer(doc.body, 'pointermove', 110)
    assert.equal(order(), '乙丙甲丁')
    cancel()
    assert.deepEqual([order(), grabbed()], ['甲乙丙丁', ''])
    pointer(doc.body, 'pointermove', 150)
    pointer(doc.body, 'pointerup', 150)
    assert.equal(order(), '甲乙丙丁')
    assert.equal(listenerCount(), idle)
  }
  assert.deepEqual(calls, [])
})

test('禁用项、子控件、右键、Ctrl+点按与非主指针不启动拖拽，其他指针不干扰', () => {
  const { doc, el, items, pointer, order } = setup({ items: ['甲', ['乙', OFF], '丙'] })
  const icon = el('span')
  const parts = [el('button', {}, icon), el('input'), el('div', { contenteditable: '' })]
  items[0].append(...parts)
  for (const [target, props] of [
    [items[1]], [icon], ...parts.map(part => [part]),
    [items[0], { button: 2 }], [items[0], { ctrlKey: true }], [items[0], { isPrimary: false }],
  ]) {
    pointer(target, 'pointerdown', 0, props)
    pointer(doc.body, 'pointermove', 500)
    pointer(doc.body, 'pointerup', 500)
    assert.equal(order(), '甲乙丙')
  }
  pointer(items[0], 'pointerdown', 0)
  pointer(doc.body, 'pointermove', 500, { pointerId: 2 })
  pointer(doc.body, 'pointerup', 500, { pointerId: 2 })
  assert.equal(order(), '甲乙丙')
  pointer(doc.body, 'pointermove', 500)
  assert.equal(order(), '丙乙甲')
})

test('普通点击与子按钮点击照常，仅拖拽后的那次 click 被拦下', () => {
  const { doc, el, items, pointer } = setup()
  const button = el('button')
  items[0].append(button)
  let clicks = 0
  items[0].addEventListener('click', () => clicks++)
  const tap = (target, to) => {
    pointer(target, 'pointerdown', 20)
    pointer(doc.body, 'pointermove', to)
    pointer(doc.body, 'pointerup', to)
    return target.fire('click', { detail: 1 })
  }
  assert.equal(tap(items[0], 21).defaultPrevented, false)
  tap(button, 90)
  assert.equal(clicks, 2)
  assert.ok(tap(items[0], 61).defaultPrevented)
  assert.equal(clicks, 2)
  items[0].fire('click', { detail: 1 })
  assert.equal(clicks, 3)
})

test('按住期间阻止原生拖放与选字，平时及子控件内放行', () => {
  const { doc, el, items, pointer } = setup()
  const input = el('input')
  items[0].append(input)
  const blocked = () => ['dragstart', 'selectstart'].map(type => items[0].fire(type).defaultPrevented)
  assert.deepEqual(blocked(), [false, false])
  pointer(input, 'pointerdown', 20)
  assert.deepEqual(blocked(), [false, false])
  pointer(items[0], 'pointerdown', 20)
  assert.deepEqual(blocked(), [true, true])
  pointer(doc.body, 'pointerup', 20)
  assert.deepEqual(blocked(), [false, false])
})

// —— 编程接口 ——

test('move() 按索引移动并触发 onReorder，越界钳制，避开固定项，无效参数返回 false', () => {
  const { doc, api, items, order, calls, last } = setup({ items: ['甲', '乙', '丙', ['丁', OFF]] })
  items[1].focus()
  assert.equal(api.move(0, 1), true)
  assert.equal(order(), '乙甲丙丁')
  assert.equal(doc.activeElement, items[1])
  assert.match(last(), /“甲”已移至第 2 位/)
  assert.equal(api.move(0, 99), true)
  assert.equal(order(), '甲丙乙丁')
  assert.equal(api.move(2, -5), true)
  assert.equal(order(), '乙甲丙丁')
  assert.deepEqual(calls.map(([from, to]) => [from, to]), [[0, 1], [0, 2], [2, 0]])
  for (const args of [[0, 0], [3, 0], [2, 3], [9, 0], [-1, 0], [0.5, 1], ['0', 1], [0], []]) {
    assert.equal(api.move(...args), false, JSON.stringify(args))
  }
  items[1].focus()
  items[1].fire('keydown', { key: ' ' })
  assert.equal(api.move(0, 1), false)
  assert.equal(calls.length, 3)
  assert.equal(order(), '乙甲丙丁')
})

test('getOrder() 返回当前 DOM 顺序的元素副本', () => {
  const { api, items, li, container } = setup()
  assert.deepEqual(api.getOrder(), items)
  api.getOrder().length = 0
  assert.equal(api.getOrder().length, 4)
  const added = li('戊')
  container.append(added)
  assert.equal(api.getOrder().at(-1), added)
})

test('sync() 接管新增项、还原移除项，当前项移除后重新指定停靠点', () => {
  const { api, items, li, container, stops, keys, order } = setup({ items: [['甲', { tabindex: '5' }], '乙'] })
  const added = li('丙')
  container.append(added)
  api.sync()
  assert.equal(added.getAttribute('tabindex'), '-1')
  items[0].remove()
  api.sync()
  assert.deepEqual(Object.fromEntries(items[0].attrs), { 'data-sortable-item': '', tabindex: '5' })
  assert.equal(stops(), '乙')
  items[1].focus()
  keys(' ', 'ArrowDown', ' ')
  assert.equal(order(), '丙乙')
})

test('抓起期间增删其他项，取消仍按原次序还原，落位的 from 以当前列表计', () => {
  const { api, items, li, container, keys, order, calls } = setup()
  items[0].focus()
  keys(' ', 'ArrowDown', 'ArrowDown')
  container.insertBefore(li('新'), items[1])
  items[3].remove()
  api.sync()
  assert.equal(order(), '新乙丙甲')
  keys('Escape')
  assert.equal(order(), '新甲乙丙')
  keys(' ', 'ArrowDown', ' ')
  assert.deepEqual(calls, [[1, 2, '甲', '新乙甲丙']])
})

test('抓起项中途被禁用或移除时自动取消，移除的节点不残留属性', () => {
  const disabledCase = setup()
  disabledCase.items[0].focus()
  disabledCase.keys(' ', 'ArrowDown')
  disabledCase.items[0].setAttribute('aria-disabled', 'true')
  assert.ok(disabledCase.press(' ').defaultPrevented)
  assert.deepEqual([disabledCase.order(), disabledCase.grabbed(), disabledCase.calls], ['甲乙丙丁', '', []])

  const { doc, items, pointer, api, order, calls, last, listenerCount } = setup()
  const idle = listenerCount()
  pointer(items[0], 'pointerdown', 20)
  pointer(doc.body, 'pointermove', 110)
  items[0].remove()
  api.sync()
  pointer(doc.body, 'pointermove', 20)
  pointer(doc.body, 'pointerup', 20)
  assert.equal(order(), '乙丙丁')
  assert.deepEqual(Object.fromEntries(items[0].attrs), { 'data-sortable-item': '' })
  assert.equal(last(), '已取消移动“甲”。')
  assert.equal(listenerCount(), idle)
  assert.deepEqual(calls, [])
})

test('分隔元素与文本节点保持原位，取消后子节点序列逐一相同', () => {
  const { container, items, keys } = setup({
    prepare: ({ container, items, el, text }) => {
      container.insertBefore(text('\n'), items[0])
      container.insertBefore(el('hr'), items[1])
      container.append(text('\n'))
    },
  })
  const nodes = [...container.childNodes]
  items[0].focus()
  keys(' ', 'End')
  assert.deepEqual(container.childNodes.map(node => node.text || node.tag), ['\n', '乙', 'hr', '丙', '丁', '甲', '\n'])
  keys('Escape')
  assert.ok(container.childNodes.every((node, i) => node === nodes[i]))
})

test('各项包裹在独立父节点时也能换位，焦点补回且不误取消', () => {
  const { doc, items, keys, order, grabbed } = setup({
    prepare: ({ container, items, el }) => items.forEach(item => container.append(el('div', {}, item))),
  })
  items[0].focus()
  keys(' ', 'ArrowDown')
  assert.deepEqual([order(), grabbed(), doc.activeElement], ['乙甲丙丁', '甲', items[0]])
  keys('Escape')
  assert.deepEqual([order(), doc.activeElement], ['甲乙丙丁', items[0]])
})

test('嵌套列表互不干扰，外层不接管内层项', () => {
  const { doc, el, li, items, container, api, pointer, order } = setup({ items: ['甲', '乙'] })
  const inner = [li('子'), li('丑')]
  const nested = el('ul', {}, ...inner)
  items[0].append(nested)
  const child = attachSortableList(nested)
  assert.deepEqual(api.getOrder(), items)
  inner[0].focus()
  inner[0].fire('keydown', { key: ' ' })
  inner[0].fire('keydown', { key: 'ArrowDown' })
  assert.deepEqual(child.getOrder(), [inner[1], inner[0]])
  inner[0].fire('keydown', { key: 'Escape' })
  pointer(inner[0], 'pointerdown', 20)
  pointer(doc.body, 'pointermove', 61)
  pointer(doc.body, 'pointerup', 61)
  assert.deepEqual(child.getOrder(), [inner[1], inner[0]])
  assert.deepEqual(container.children, items)
  assert.equal(order(), '甲丑子乙')
})

test('itemSelector 可配置', () => {
  const { container, el, api } = setup({ items: [], itemSelector: '[role="listitem"]' })
  const rows = [el('div', { role: 'listitem' }), el('div', { role: 'listitem' })]
  container.append(el('div', { 'data-sortable-item': '' }), ...rows)
  assert.deepEqual(api.getOrder(), rows)
})

// —— 生命周期 ——

test('重复挂载先销毁旧实例：取消其抓起，旧句柄失效且不影响新实例', () => {
  const { doc, api, attach, items, keys, order, grabbed, calls, listenerCount } = setup()
  const count = listenerCount()
  items[0].focus()
  keys(' ', 'ArrowDown')
  const next = attach()
  assert.deepEqual([order(), grabbed()], ['甲乙丙丁', ''])
  assert.equal(listenerCount(), count)
  assert.equal(doc.body.querySelectorAll('[data-sortable-live]').length, 1)
  api.destroy()
  assert.equal(api.move(0, 1), false)
  keys(' ', 'ArrowDown', ' ')
  assert.deepEqual(calls, [[0, 1, '甲', '乙甲丙丁']])
  next.destroy()
})

test('destroy 还原宿主属性快照并移除自建播报节点，幂等，之后全部失效', () => {
  for (const options of [{}, {
    container: { 'data-craft-sortable': 'host' },
    items: [['甲', { tabindex: '0', 'aria-roledescription': '卡片', 'data-sortable-grabbed': 'host' }], ['乙', { tabindex: '3' }], '丙'],
  }]) {
    const { doc, api, before, dump, items, press, keys, pointer, calls, listenerCount } = setup(options)
    items[1].focus()
    keys(' ', 'ArrowUp')
    api.destroy()
    api.destroy()
    api.sync()
    assert.equal(api.move(0, 1), false)
    assert.deepEqual(api.getOrder(), [])
    assert.equal(press(' ').defaultPrevented, false)
    pointer(items[0], 'pointerdown', 0)
    pointer(doc.body, 'pointermove', 90)
    assert.deepEqual(dump(), before)
    assert.equal(listenerCount(), 0)
    assert.deepEqual(calls, [])
  }
})

test('拖拽中销毁解除文档监听，onReorder 内销毁不再改写已还原的属性', () => {
  const drag = setup()
  drag.pointer(drag.items[0], 'pointerdown', 20)
  drag.pointer(drag.doc.body, 'pointermove', 110)
  drag.api.destroy()
  drag.pointer(drag.doc.body, 'pointermove', 150)
  assert.deepEqual(drag.dump(), drag.before)
  assert.equal(drag.listenerCount(), 0)

  let api
  const inside = setup({ onReorder: () => api.destroy() })
  api = inside.api
  inside.items[0].focus()
  inside.keys(' ', 'ArrowDown', ' ')
  assert.equal(inside.order(), '乙甲丙丁')
  assert.equal(inside.listenerCount(), 0)
  assert.ok(inside.items.every(item => item.attrs.size === 1))
})

test('反复挂载与销毁 50 次不累积监听、属性或节点', () => {
  const { api, attach, dump, before, listenerCount } = setup()
  api.destroy()
  for (let i = 0; i < 50; i++) attach().destroy()
  assert.deepEqual(dump(), before)
  assert.equal(listenerCount(), 0)
})

test('非法入参返回安全空句柄且不留痕迹，options 可为 null，空列表可用', () => {
  const { doc, el } = page()
  const list = el('ul')
  doc.body.append(list)
  for (const args of [[], [null], ['#list'], [{}], [doc], [list, { itemSelector: '' }], [list, { itemSelector: '!!' }]]) {
    const api = attachSortableList(...args)
    api.sync()
    api.destroy()
    assert.deepEqual([api.move(0, 1), api.getOrder()], [false, []])
  }
  assert.equal(list.attrs.size + list.listeners.length, 0)
  assert.equal(doc.body.children.length, 1)
  const empty = attachSortableList(list, null)
  assert.deepEqual([empty.move(0, 1), empty.getOrder()], [false, []])
  empty.destroy()
  const orphan = attachSortableList(el('ul'), { liveRegion: '#live' })
  orphan.destroy()
  assert.equal(doc.body.children.length, 1)
})

// —— 样式与护栏 ——

test('样式只用语义 Token，含抓起态、焦点轮廓与减弱动态降级', () => {
  const css = readFileSync(join(ROOT, 'primitives/craft/sortable-list.css'), 'utf8')
  for (const token of ['card', 'border', 'ring', 'primary', 'radius', 'density-unit']) {
    assert.ok(css.includes(`var(--${token})`), token)
  }
  assert.match(css, /\[data-sortable-grabbed="true"\]\s*\{[^}]*border-color:\s*var\(--primary\)/)
  assert.match(css, /\[data-sortable-grabbed\]:focus-visible\s*\{\s*outline:[^;]*var\(--ring\)/)
  assert.match(css, /prefers-reduced-motion: reduce\)\s*\{[^}]*transition:\s*none;\s*\}\s*\[data-sortable-grabbed="true"\]\s*\{\s*scale:\s*none/)
  assert.doesNotMatch(css, /#[\da-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\(|\d(?:px|rem|em|ms|s)\b/i)
})

test('verify-invariants 对本原语报告 0 errors / 0 warnings，模块零外部依赖', () => {
  const files = ['sortable-list.mjs', 'sortable-list.css', 'index.mjs'].map(name => 'primitives/craft/' + name)
  const { summary, violations } = verify({ target: ROOT, files })
  assert.deepEqual([summary.filesScanned, summary.errors, summary.warnings], [3, 0, 0], JSON.stringify(violations))
  assert.doesNotMatch(readFileSync(join(ROOT, files[0]), 'utf8'), /^\s*import\b|\bimport\(|\brequire\(/m)
})
