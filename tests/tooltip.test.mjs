import test from 'node:test'
import assert from 'node:assert/strict'
import { attachTooltip } from '../primitives/craft/index.mjs'

// 从句柄 0 开始，允许保留已撤销的回调模拟任务晚到。
class Clock {
  time = 0
  next = 0
  jobs = new Map()
  setTimeout(run, ms) {
    const id = this.next++
    this.jobs.set(id, { run, at: this.time + ms })
    return id
  }
  clearTimeout(id) { this.jobs.delete(id) }
  tick(ms) {
    this.time += ms
    for (const [id, job] of this.jobs) {
      if (job.at > this.time) continue
      this.jobs.delete(id)
      job.run()
    }
  }
}

class Element {
  nodeType = 1
  listeners = []
  constructor(doc, attrs = {}) {
    this.ownerDocument = doc
    this.attrs = new Map(Object.entries(attrs))
  }
  getAttribute(key) { return this.attrs.get(key) ?? null }
  setAttribute(key, value) { this.attrs.set(key, String(value)) }
  removeAttribute(key) { this.attrs.delete(key) }
  contains(node) { return node === this || node?.parent === this }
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
  focus() { this.ownerDocument.activeElement = this; this.fire('focus') }
  blur() { this.ownerDocument.activeElement = null; this.fire('blur') }
}

function setup(options = {}, triggerAttrs, tipAttrs) {
  const doc = new Element()
  doc.nodeType = 9
  const trigger = new Element(doc, triggerAttrs)
  const tip = new Element(doc, tipAttrs)
  const clock = new Clock()
  const api = attachTooltip(trigger, tip, { clock, ...options })
  function check(open) {
    assert.equal(api.isOpen(), open)
    assert.equal(tip.getAttribute('data-tooltip-state'), open ? 'open' : 'closed')
    assert.equal(tip.attrs.has('hidden'), !open)
  }
  return { doc, trigger, tip, clock, api, check }
}

test('入口挂载即建立描述关系，默认向上且隐藏，不创建焦点停靠点', () => {
  const { trigger, tip, check } = setup()
  check(false)
  assert.equal(tip.getAttribute('role'), 'tooltip')
  assert.equal(tip.getAttribute('data-tooltip-placement'), 'top')
  assert.equal(tip.getAttribute('tabindex'), null)
  assert.ok(tip.getAttribute('id'))
  assert.equal(trigger.getAttribute('aria-describedby'), tip.getAttribute('id'))
})

test('四种位置在开关后保持，未知值回退为 top', () => {
  for (const placement of ['top', 'bottom', 'left', 'right', 'center']) {
    const { api, tip } = setup({ placement })
    api.open()
    api.close()
    assert.equal(tip.getAttribute('data-tooltip-placement'), placement === 'center' ? 'top' : placement)
  }
})

test('默认悬停在第 250ms 打开，移出后第 100ms 关闭', () => {
  const { trigger, check, clock } = setup()
  trigger.fire('pointerenter')
  clock.tick(249)
  check(false)
  clock.tick(1)
  check(true)
  trigger.fire('pointerleave')
  clock.tick(99)
  check(true)
  clock.tick(1)
  check(false)
})

test('快速掠过撤销句柄 0，不产生关闭计时器', () => {
  const { trigger, clock, check } = setup()
  trigger.fire('pointerenter')
  clock.tick(249)
  trigger.fire('pointerleave')
  assert.equal(clock.jobs.size, 0)
  clock.tick(500)
  check(false)
})

test('移出后重新进入获得完整等待期，取消的旧回调不能提前打开', () => {
  const { trigger, clock, check } = setup({ openDelay: 10 })
  trigger.fire('pointerenter')
  const stale = clock.jobs.get(0).run
  clock.tick(9)
  trigger.fire('pointerleave')
  trigger.fire('pointerenter')
  stale()
  clock.tick(9)
  check(false)
  clock.tick(1)
  check(true)
})

test('关闭前重入撤销关闭，旧回调晚到也不关', () => {
  const { trigger, clock, check } = setup({ openDelay: 0, closeDelay: 20 })
  trigger.fire('pointerenter')
  trigger.fire('pointerleave')
  const stale = clock.jobs.get(0).run
  clock.tick(19)
  trigger.fire('pointerenter')
  assert.equal(clock.jobs.size, 0)
  stale()
  clock.tick(50)
  check(true)
})

test('兼容鼠标事件不会重置同方向的开关截止时间', () => {
  const { trigger, clock, check } = setup()
  trigger.fire('pointerenter')
  clock.tick(200)
  trigger.fire('mouseenter')
  clock.tick(50)
  check(true)
  trigger.fire('pointerleave')
  clock.tick(80)
  trigger.fire('mouseleave')
  clock.tick(20)
  check(false)
})

test('零延时同步切换且不入队', () => {
  const { trigger, clock, check } = setup({ openDelay: 0, closeDelay: 0 })
  trigger.fire('mouseenter')
  check(true)
  trigger.fire('mouseleave')
  check(false)
  assert.equal(clock.next, 0)
})

test('非法延时使用默认值', () => {
  const { trigger, clock, check } = setup({ openDelay: -1, closeDelay: Infinity })
  trigger.focus()
  clock.tick(249)
  check(false)
  clock.tick(1)
  check(true)
  trigger.blur()
  clock.tick(99)
  check(true)
  clock.tick(1)
  check(false)
})

test('默认允许指针跨空隙停留在提示上，离开本体才计时关闭', () => {
  const { trigger, tip, clock, check } = setup({ openDelay: 0 })
  trigger.fire('pointerenter')
  trigger.fire('pointerleave')
  clock.tick(99)
  tip.fire('pointerenter')
  clock.tick(500)
  check(true)
  tip.fire('pointerleave')
  clock.tick(100)
  check(false)
})

test('零关闭延时下直接跨到提示子节点再返回触发器，全程保持', () => {
  const { trigger, tip, clock, check } = setup({ closeDelay: 0 })
  trigger.fire('pointerenter')
  clock.tick(250)
  trigger.fire('pointerleave', { relatedTarget: { parent: tip } })
  check(true)
  tip.fire('pointerenter')
  tip.fire('pointerleave', { relatedTarget: trigger })
  trigger.fire('pointerenter')
  check(true)
  trigger.fire('pointerleave')
  check(false)
})

test('interactive=false 时经过提示不会取消关闭', () => {
  const { trigger, tip, clock, check } = setup({ interactive: false, openDelay: 0 })
  trigger.fire('pointerenter')
  trigger.fire('pointerleave', { relatedTarget: tip })
  tip.fire('pointerenter')
  clock.tick(100)
  check(false)
})

test('隐藏提示本体不能自行打开，触摸指针也不触发悬停', () => {
  const { trigger, tip, clock, check } = setup()
  tip.fire('pointerenter')
  trigger.fire('pointerenter', { pointerType: 'touch' })
  clock.tick(500)
  check(false)
})

test('指针取消后清除等待中的打开', () => {
  const { trigger, clock, check } = setup()
  trigger.fire('pointerenter')
  trigger.fire('pointercancel')
  clock.tick(500)
  check(false)
})

test('键盘聚焦与失焦使用注入时钟并保留焦点', () => {
  const { doc, trigger, clock, check } = setup({ openDelay: 25, closeDelay: 12 })
  trigger.focus()
  clock.tick(24)
  check(false)
  clock.tick(1)
  check(true)
  assert.equal(doc.activeElement, trigger)
  trigger.blur()
  clock.tick(11)
  check(true)
  clock.tick(1)
  check(false)
})

test('提前失焦取消打开，重新聚焦可取消关闭', () => {
  const { trigger, clock, check } = setup()
  trigger.focus()
  trigger.blur()
  clock.tick(500)
  check(false)
  trigger.focus()
  clock.tick(250)
  trigger.blur()
  clock.tick(99)
  trigger.focus()
  clock.tick(500)
  check(true)
})

test('焦点和悬停重叠时，任意一方仍在即可保持', () => {
  for (const blurFirst of [true, false]) {
    const { trigger, clock, check } = setup()
    trigger.focus()
    clock.tick(100)
    trigger.fire('pointerenter')
    if (blurFirst) trigger.blur()
    else trigger.fire('pointerleave')
    clock.tick(150)
    check(true)
    if (blurFirst) trigger.fire('pointerleave')
    else trigger.blur()
    clock.tick(100)
    check(false)
  }
})

test('Escape 同步关闭且不移焦，后续移出不会因焦点仍在而重开', () => {
  const { trigger, doc, clock, check } = setup({ openDelay: 0 })
  trigger.focus()
  trigger.fire('pointerenter')
  check(true)
  trigger.fire('keydown', { key: 'Escape' })
  check(false)
  assert.equal(doc.activeElement, trigger)
  trigger.fire('pointerleave')
  clock.tick(500)
  check(false)
})

test('悬停时可从文档按 Escape 关闭，不影响别处焦点', () => {
  const { trigger, doc, check } = setup({ openDelay: 0 })
  const other = new Element(doc)
  other.focus()
  trigger.fire('pointerenter')
  doc.fire('keydown', { key: 'Escape' })
  check(false)
  assert.equal(doc.activeElement, other)
})

test('Escape 在打开之前也可撤销倒计时', () => {
  const { trigger, clock, check } = setup()
  trigger.focus()
  clock.tick(249)
  trigger.fire('keydown', { key: 'Escape' })
  assert.equal(clock.jobs.size, 0)
  clock.tick(500)
  check(false)
})

test('其他按键、组合输入和已被处理的 Escape 不关闭', () => {
  const { trigger, api, check } = setup()
  api.open()
  trigger.fire('keydown', { key: 'Tab' })
  trigger.fire('keydown', { key: 'Escape', isComposing: true })
  trigger.fire('keydown', { key: 'Escape', defaultPrevented: true })
  check(true)
})

test('复用提示 id，合并描述并按原始空白精确还原', () => {
  const value = '  first\tsecond  '
  const { trigger, tip, api } = setup({}, { 'aria-describedby': value }, { id: 'help' })
  assert.equal(tip.getAttribute('id'), 'help')
  assert.equal(trigger.getAttribute('aria-describedby'), 'first second help')
  api.open()
  api.close()
  api.destroy()
  assert.equal(trigger.getAttribute('aria-describedby'), value)
  assert.equal(tip.getAttribute('id'), 'help')
})

test('已有精确 ID 不重复追加也不误删，前缀相同的 ID 保留', () => {
  const attrs = { 'aria-describedby': 'help-2  help help-3' }
  const { trigger, api } = setup({}, attrs, { id: 'help' })
  assert.equal(trigger.getAttribute('aria-describedby'), attrs['aria-describedby'])
  api.destroy()
  assert.equal(trigger.getAttribute('aria-describedby'), attrs['aria-describedby'])
})

test('生成 id 避开文档占用，多实例描述互不覆盖且可乱序撤销', () => {
  const { doc, trigger, tip, api } = setup()
  let collision
  doc.getElementById = id => {
    if (!collision) collision = id
    return id === collision ? trigger : null
  }
  const second = new Element(doc)
  const other = attachTooltip(trigger, second)
  assert.notEqual(second.getAttribute('id'), collision)
  assert.notEqual(second.getAttribute('id'), tip.getAttribute('id'))
  api.destroy()
  assert.equal(trigger.getAttribute('aria-describedby'), second.getAttribute('id'))
  other.destroy()
  assert.equal(trigger.getAttribute('aria-describedby'), null)
})

test('运行中宿主新增描述 ID，销毁只移除自身引用', () => {
  const { trigger, api } = setup({}, { 'aria-describedby': 'a' }, { id: 'help' })
  trigger.setAttribute('aria-describedby', 'a help help-extra')
  api.destroy()
  assert.equal(trigger.getAttribute('aria-describedby'), 'a help-extra')
})

test('销毁恢复原有 role、显隐、空属性及两个 data 属性', () => {
  const attrs = {
    id: '', hidden: 'until-found', role: 'note', 'aria-hidden': 'true',
    'data-tooltip-state': 'initial', 'data-tooltip-placement': 'auto',
  }
  const { tip, api, trigger } = setup({}, { 'aria-describedby': '' }, attrs)
  api.open()
  assert.equal(tip.getAttribute('aria-hidden'), null)
  api.destroy()
  assert.deepEqual(Object.fromEntries(tip.attrs), attrs)
  assert.equal(trigger.getAttribute('aria-describedby'), '')
})

test('手动开关幂等且立即覆盖反向计时器', () => {
  const { api, clock, trigger, check } = setup()
  trigger.focus()
  api.close()
  api.close()
  assert.equal(clock.jobs.size, 0)
  check(false)
  api.open()
  trigger.blur()
  assert.equal(clock.jobs.size, 1)
  api.open()
  api.open()
  assert.equal(clock.jobs.size, 0)
  clock.tick(500)
  check(true)
})

test('空节点、非元素和误用同一节点均返回安全句柄', () => {
  const el = new Element()
  for (const args of [[null, el], [el, undefined], [{}, el], [el, el], []]) {
    const api = attachTooltip(...args)
    api.open()
    assert.equal(api.isOpen(), false)
    api.close()
    api.destroy()
    api.destroy()
  }
  assert.equal(el.attrs.size, 0)
  assert.equal(el.listeners.length, 0)
})

test('销毁在打开或关闭途中均清空监听、计时器和属性，旧回调无效', () => {
  for (const closing of [true, false]) {
    const { api, trigger, tip, clock, doc } = setup()
    trigger.focus()
    if (closing) {
      clock.tick(250)
      trigger.blur()
    }
    const stale = [...clock.jobs.values()][0].run
    api.destroy()
    assert.equal(clock.jobs.size, 0)
    for (const el of [trigger, tip, doc]) assert.equal(el.listeners.length, 0)
    stale()
    trigger.fire('pointerenter')
    api.open()
    api.close()
    api.destroy()
    clock.tick(500)
    assert.equal(api.isOpen(), false)
    assert.equal(trigger.attrs.size, 0)
    assert.equal(tip.attrs.size, 0)
  }
})
