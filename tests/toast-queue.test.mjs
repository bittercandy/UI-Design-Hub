import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createToastQueue } from '../primitives/craft/index.mjs'

// 句柄从 0 开始。按截止时刻执行，补位项也能在同一次推进内到期。
class Clock {
  time = 0
  next = 0
  jobs = new Map()
  now() { return this.time }
  setTimeout(run, ms) {
    const handle = this.next++
    this.jobs.set(handle, { run, at: this.time + ms })
    return handle
  }
  clearTimeout(handle) { this.jobs.delete(handle) }
  tick(ms) {
    const end = this.time + ms
    while (this.jobs.size) {
      const [id, job] = [...this.jobs].sort((a, b) => a[1].at - b[1].at)[0]
      if (job.at > end) break
      this.jobs.delete(id)
      this.time = job.at
      job.run()
    }
    this.time = end
  }
}

// 最小 DOM 替身，保留已移除的节点以检查监听器是否真正解绑。
class Element {
  nodeType = 1
  children = []
  attrs = new Map()
  listeners = []
  constructor(tag, doc) { this.tag = tag; this.ownerDocument = doc }
  createElement(tag) { return new Element(tag, this) }
  setAttribute(key, value) { this.attrs.set(key, String(value)) }
  getAttribute(key) { return this.attrs.get(key) ?? null }
  appendChild(child) { child.parent = this; this.children.push(child) }
  contains(node) { return node === this || this.children.some(child => child.contains(node)) }
  remove() {
    if (!this.parent) return
    this.parent.children.splice(this.parent.children.indexOf(this), 1)
    this.parent = null
  }
  all() { return [this, ...this.children.flatMap(child => child.all())] }
  addEventListener(type, fn) { this.listeners.push({ type, fn }) }
  removeEventListener(type, fn) {
    this.listeners = this.listeners.filter(entry => entry.type !== type || entry.fn !== fn)
  }
  fire(type, props = {}) {
    const event = {
      type, target: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true },
      ...props,
    }
    for (const entry of [...this.listeners]) if (entry.type === type) entry.fn(event)
    return event
  }
}

function setup(options = {}) {
  const clock = new Clock()
  const doc = new Element('document')
  doc.nodeType = 9
  const host = doc.createElement('aside')
  const queue = createToastQueue(host, { clock, ...options })
  const add = (title, duration) => queue.push({ title, duration })
  const ids = () => host.children.map(el => el.getAttribute('data-craft-toast'))
  const escape = props => doc.fire('keydown', { key: 'Escape', ...props })
  return { clock, doc, host, queue, add, ids, escape }
}

test('默认只展示三项，等待项无节点无计时器，删除中间项按 FIFO 补位', () => {
  const { add, ids, clock, queue } = setup()
  const all = Array.from({ length: 5 }, () => add('相同标题'))
  assert.equal(new Set(all).size, 5)
  assert.deepEqual(ids(), all.slice(0, 3))
  assert.deepEqual(queue.getQueue().map(item => item.visible), [true, true, true, false, false])
  assert.equal(clock.jobs.size, 3)
  queue.dismiss(all[1])
  assert.deepEqual(ids(), [all[0], all[2], all[3]])
  assert.equal(clock.jobs.size, 3)
})

test('默认 4000ms，补位重新获得完整时长，同次推进可连续补位', () => {
  const { add, ids, clock } = setup({ maxVisible: 1 })
  const first = add('甲')
  const second = add('乙', 5)
  const third = add('丙', 8)
  clock.tick(3999)
  assert.deepEqual(ids(), [first])
  clock.tick(1)
  assert.deepEqual(ids(), [second])
  clock.tick(5)
  assert.deepEqual(ids(), [third])
  clock.tick(8)
  assert.deepEqual(ids(), [])
})

test('等待项撤销、重复撤销和未知 id 不重置当前倒计时', () => {
  const { add, ids, queue, clock } = setup({ maxVisible: 1 })
  const first = add('甲', 10)
  const cancel = add('乙')
  const last = add('丙')
  clock.tick(9)
  for (const id of [cancel, cancel, 'unknown']) queue.dismiss(id)
  assert.deepEqual(ids(), [first])
  clock.tick(1)
  assert.deepEqual(ids(), [last])
})

test('同刻到期的多个通知不会跳过等待项或重复挂载', () => {
  const { add, ids, clock } = setup({ maxVisible: 2, defaultDuration: 3 })
  for (let i = 0; i < 6; i++) add('消息')
  const last = add('末项')
  clock.tick(9)
  assert.deepEqual(ids(), [last])
  assert.equal(clock.next, 7)
})

test('duration=0 常驻，其他项独立过期', () => {
  const { add, ids, clock, queue } = setup()
  const pinned = add('常驻', 0)
  add('临时')
  clock.tick(1e6)
  assert.deepEqual(ids(), [pinned])
  assert.equal(clock.jobs.size, 0)
  queue.dismiss(pinned)
  assert.deepEqual(ids(), [])
})

test('defaultDuration=0 允许单项显式设置非零时长', () => {
  const { add, ids, clock } = setup({ defaultDuration: 0 })
  const pinned = add('常驻')
  add('限时', 1)
  clock.tick(1)
  assert.deepEqual(ids(), [pinned])
  assert.equal(clock.next, 1)
})

test('无效容量和时长回退，未知 tone 回退为 info', () => {
  const { add, ids, clock, queue } = setup({ maxVisible: 0, defaultDuration: Infinity })
  queue.push({ title: '未知', tone: 'other', duration: -1 })
  for (let i = 0; i < 3; i++) add('临时', NaN)
  assert.equal(ids().length, 3)
  assert.equal(queue.getQueue()[0].tone, 'info')
  clock.tick(4000)
  assert.equal(ids().length, 1)
})

for (const [tone, role, live] of [
  ['info', 'status', 'polite'], ['success', 'status', 'polite'],
  ['warning', 'alert', 'assertive'], ['error', 'alert', 'assertive'],
]) {
  test(tone + ' 使用独立的 ' + role + ' 播报区，标题和说明仅作文本', () => {
    const { host, queue } = setup()
    queue.push({ title: '<em>标题</em>', description: '<img src=x>', tone })
    const [toast] = host.children
    const [message, close] = toast.children
    assert.equal(toast.getAttribute('data-tone'), tone)
    assert.equal(message.getAttribute('role'), role)
    assert.equal(message.getAttribute('aria-live'), live)
    assert.equal(message.getAttribute('aria-atomic'), 'true')
    assert.deepEqual(message.children.map(el => el.textContent), ['<em>标题</em>', '<img src=x>'])
    assert.equal(close.tag, 'button')
    assert.equal(close.getAttribute('type'), 'button')
    assert.equal(close.textContent, '关闭通知')
  })
}

test('悬停只暂停目标项，离开后精确恢复剩余毫秒', () => {
  const { host, add, clock, ids } = setup()
  const id = add('保留', 100)
  add('过期', 100)
  clock.tick(37)
  const [node] = host.children
  node.fire('mouseenter')
  clock.tick(500)
  assert.deepEqual(ids(), [id])
  node.fire('mouseleave')
  clock.tick(62)
  assert.deepEqual(ids(), [id])
  clock.tick(1)
  assert.deepEqual(ids(), [])
})

test('焦点在操作和关闭按钮间转移不恢复，离开后只走剩余时长', () => {
  const { host, clock, queue, ids } = setup()
  const id = queue.push({ title: '已保存', duration: 50, action: () => {} })
  const [node] = host.children
  clock.tick(31)
  node.fire('focusin')
  node.fire('focusout', { relatedTarget: node.children.at(-1) })
  assert.equal(clock.jobs.size, 0)
  clock.tick(100)
  node.fire('focusout', { relatedTarget: host })
  clock.tick(18)
  assert.deepEqual(ids(), [id])
  clock.tick(1)
  assert.deepEqual(ids(), [])
})

test('指针、焦点、全局暂停重叠，最后一个原因解除才恢复', () => {
  const { add, host, clock, queue, ids } = setup()
  const id = add('操作', 20)
  const [node] = host.children
  clock.tick(8)
  node.fire('pointerenter')
  node.fire('focusin')
  queue.pause()
  node.fire('pointerleave')
  queue.resume()
  clock.tick(500)
  assert.equal(clock.jobs.size, 0)
  node.fire('focusout', { relatedTarget: null })
  clock.tick(11)
  assert.deepEqual(ids(), [id])
  clock.tick(1)
  assert.deepEqual(ids(), [])
})

test('重复 pause / resume 幂等，多个暂停区间只扣除实际流逝时间', () => {
  const { add, clock, queue, ids } = setup()
  const id = add('多次暂停', 30)
  for (let i = 0; i < 2; i++) {
    clock.tick(10)
    queue.pause()
    clock.tick(40)
    queue.pause()
    queue.resume()
    queue.resume()
    assert.equal(clock.jobs.size, 1)
  }
  clock.tick(9)
  assert.deepEqual(ids(), [id])
  clock.tick(1)
  assert.deepEqual(ids(), [])
})

test('全局暂停期间新入队和补位均不计时，恢复后各走自己的时长', () => {
  const { add, clock, queue, ids } = setup({ maxVisible: 2 })
  const first = add('被移除')
  queue.pause()
  const second = add('新入队', 5)
  const third = add('等待', 10)
  queue.dismiss(first)
  clock.tick(100)
  assert.deepEqual(ids(), [second, third])
  assert.equal(clock.jobs.size, 0)
  queue.resume()
  clock.tick(5)
  assert.deepEqual(ids(), [third])
  clock.tick(5)
  assert.deepEqual(ids(), [])
})

test('关闭悬停暂停后焦点仍独立生效', () => {
  const { add, host, clock, ids } = setup({ pauseOnHover: false })
  const id = add('仅焦点', 10)
  const [node] = host.children
  node.fire('mouseenter')
  clock.tick(9)
  node.fire('focusin')
  clock.tick(50)
  assert.deepEqual(ids(), [id])
  node.fire('focusout')
  clock.tick(1)
  assert.deepEqual(ids(), [])
})

test('关闭焦点暂停后触屏 pointerenter 不造成永久暂停', () => {
  const { add, host, clock, ids } = setup({ pauseOnFocus: false })
  add('触屏', 10)
  host.children[0].fire('focusin')
  host.children[0].fire('pointerenter', { pointerType: 'touch' })
  clock.tick(10)
  assert.deepEqual(ids(), [])
})

test('暂停前已排入事件队列的旧回调不能提前关闭恢复后的通知', () => {
  const { add, clock, queue, ids } = setup()
  const id = add('保留', 10)
  const old = clock.jobs.get(0).run
  queue.pause()
  queue.resume()
  old()
  assert.deepEqual(ids(), [id])
  clock.tick(10)
  assert.deepEqual(ids(), [])
})

test('Escape 仅关闭最新可见项，不误删等待项，空队列不消费按键', () => {
  const { add, ids, escape } = setup({ maxVisible: 2 })
  const first = add('甲')
  add('乙')
  const last = add('丙')
  assert.ok(escape().defaultPrevented)
  assert.deepEqual(ids(), [first, last])
  escape()
  assert.deepEqual(ids(), [first])
  escape()
  assert.equal(escape().defaultPrevented, false)
})

test('忽略输入法、长按重复、已消费和非 Escape 按键', () => {
  const { add, ids, escape } = setup()
  const id = add('甲')
  for (const props of [{ isComposing: true }, { repeat: true }, { defaultPrevented: true }, { key: 'Tab' }]) {
    escape(props)
    assert.deepEqual(ids(), [id])
  }
})

test('closeOnEscape=false 不绑定全局按键，关闭按钮仍有效', () => {
  const { add, doc, host, ids, escape } = setup({ closeOnEscape: false })
  const id = add('常驻', 0)
  assert.equal(doc.listeners.length, 0)
  escape()
  assert.deepEqual(ids(), [id])
  host.children[0].children.at(-1).fire('click')
  assert.deepEqual(ids(), [])
})

test('action 文案与回调，点击后只关闭自身并解绑旧按钮', () => {
  const { queue, add, host, ids } = setup({ maxVisible: 1 })
  const calls = []
  const id = queue.push({ title: '归档', action: { label: '撤销', onClick: (...args) => calls.push(args) } })
  const next = add('下一项')
  const button = host.children[0].children[1]
  assert.equal(button.textContent, '撤销')
  assert.equal(button.getAttribute('type'), 'button')
  const event = button.fire('click')
  button.fire('click')
  assert.deepEqual(calls, [[id, event]])
  assert.deepEqual(ids(), [next])
})

test('函数 action 重入 dismiss 和 push 不误关后继项', () => {
  const { queue, host, ids, add } = setup({ maxVisible: 1 })
  let next
  queue.push({ title: '重试', action(id) { queue.dismiss(id); next = add('完成') } })
  host.children[0].children[1].fire('click')
  assert.deepEqual(ids(), [next])
})

test('getQueue 快照不泄露内部状态，重复标题及跨实例 id 独立', () => {
  const { queue, add } = setup()
  const first = add('重复')
  assert.notEqual(first, setup().add('重复'))
  const snapshot = queue.getQueue()
  snapshot[0].id = '篡改'
  snapshot.pop()
  assert.equal(queue.getQueue()[0].id, first)
  queue.dismiss(first)
  assert.deepEqual(queue.getQueue(), [])
})

test('dismissAll 不触发等待项，清空后可以再次入队和响应 Escape', () => {
  const { queue, clock, doc, add, ids, escape } = setup({ maxVisible: 1 })
  add('甲')
  add('乙')
  queue.dismissAll()
  queue.dismissAll()
  assert.equal(clock.next, 1)
  assert.equal(clock.jobs.size, 0)
  assert.equal(doc.listeners.length, 0)
  assert.deepEqual(queue.getQueue(), [])
  add('丙')
  assert.ok(escape().defaultPrevented)
  assert.deepEqual(ids(), [])
})

test('无容器、非元素、伪元素安全降级，空 options 不影响正常容器', () => {
  const { host, doc } = setup()
  for (const bad of [null, undefined, 0, '#host', {}, [], doc, { nodeType: 1 }]) {
    const q = createToastQueue(bad, null)
    assert.equal(q.push({ title: '无效' }), null)
    q.pause()
    q.resume()
    q.dismiss('missing')
    q.dismissAll()
    q.destroy()
    assert.deepEqual(q.getQueue(), [])
  }
  const q = createToastQueue(host, null)
  assert.ok(q.push({ title: '正常', duration: 0 }))
  q.destroy()
})

test('destroy 释放全部监听、计时和节点，保留宿主内容，旧回调及后续操作无效', () => {
  const { host, queue, doc, clock, add } = setup({ maxVisible: 2 })
  const existing = doc.createElement('p')
  host.appendChild(existing)
  queue.push({ title: '操作', action: () => assert.fail('销毁后不应触发') })
  add('临时')
  add('等待')
  const nodes = host.all()
  const old = clock.jobs.get(0).run
  host.children[1].fire('focusin')
  assert.equal(clock.jobs.size, 1)
  queue.destroy()
  queue.destroy()
  old()
  for (const node of [doc, ...nodes]) {
    assert.equal(node.listeners.length, 0)
    node.fire('click')
  }
  queue.pause()
  queue.resume()
  queue.dismissAll()
  assert.equal(add('不能复活'), null)
  assert.equal(clock.jobs.size, 0)
  assert.deepEqual(queue.getQueue(), [])
  assert.deepEqual(host.children, [existing])
})

test('减弱动态时禁用通知的过渡和动画', () => {
  const css = readFileSync(new URL('../primitives/craft/toast-queue.css', import.meta.url), 'utf8')
  assert.match(css, /@media\s*\(prefers-reduced-motion: reduce\)\s*\{\s*\[data-craft-toast\]\s*\{[^}]*transition: none;[^}]*animation: none;/)
})
