import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { exportTheme, loadHub } from '../scripts/hub.mjs'
import { verify } from '../scripts/verify-invariants.mjs'
import { attachPress, attachActiveSwitch } from '../primitives/craft/index.mjs'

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
  assert.equal(files.length, 5)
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
