import test from 'node:test'
import assert from 'node:assert/strict'
import { attachRovingTabindex } from '../primitives/craft/index.mjs'

// 使用真实 EventTarget；focus() 同步派发事件，模拟键盘以外的移焦。
class Item extends EventTarget {
  attrs = new Map()
  focusCount = 0
  getAttribute(name) { return this.attrs.get(name) ?? null }
  setAttribute(name, value) { this.attrs.set(name, String(value)) }
  removeAttribute(name) { this.attrs.delete(name) }
  matches(selector) { return selector === ':disabled' && this.inDisabledFieldset }
  closest(selector) { return selector.includes('[hidden]') && this.hiddenParent ? this.hiddenParent : null }
  checkVisibility() { return !this.cssHidden }
  focus() {
    this.focusCount++
    this.dispatchEvent(new Event('focus'))
  }
  key(key, props = {}) {
    const event = Object.assign(new Event('keydown', { cancelable: true }), { key, ...props })
    this.dispatchEvent(event)
    return event.defaultPrevented
  }
}

function group(count, options, prepare) {
  const items = Array.from({ length: count }, () => new Item())
  const root = { activeElement: null }
  prepare?.(items, root)
  const container = {
    getRootNode: () => root,
    querySelectorAll: selector => items.filter(item =>
      selector.includes('button') || (selector === '[data-cell]' && item.attrs.has('data-cell'))),
  }
  const api = attachRovingTabindex(container, options)
  function check(index) {
    items.forEach((item, i) => {
      assert.equal(item.getAttribute('tabindex'), i === index ? '0' : '-1', 'tabindex ' + i)
      assert.equal(item.getAttribute('data-roving-active'), i === index ? 'true' : null, 'active ' + i)
    })
  }
  function move(from, key, to) {
    const count = items[to].focusCount
    assert.ok(items[from].key(key))
    assert.equal(items[to].focusCount, count + 1)
    check(to)
  }
  return { items, check, move, ...api }
}

test('挂载只设置一个 Tab 入口，不抢焦点或改变选中语义', () => {
  const { items, check } = group(3, {}, ([a]) => a.setAttribute('aria-selected', 'false'))
  check(0)
  assert.ok(items.every(item => item.focusCount === 0))
  assert.equal(items[0].getAttribute('aria-selected'), 'false')
})

test('多个预置入口归一到首个可用项', () => {
  const { check } = group(4, {}, ([a, b, c, d]) => {
    a.disabled = true
    for (const item of [a, c, d]) item.setAttribute('tabindex', '0')
  })
  check(2)
})

test('挂载时已有焦点优先于预置 tabindex', () => {
  const { check } = group(3, {}, ([a, b], root) => {
    a.setAttribute('tabindex', '0')
    root.activeElement = b
  })
  check(1)
})

test('默认水平，左右键双向循环，上下键透传', () => {
  const { items, move } = group(3)
  move(0, 'ArrowRight', 1)
  move(1, 'ArrowLeft', 0)
  move(0, 'ArrowLeft', 2)
  move(2, 'ArrowRight', 0)
  for (const key of ['ArrowUp', 'ArrowDown']) assert.equal(items[0].key(key), false)
})

test('垂直方向上下循环，左右键透传', () => {
  const { items, move } = group(3, { orientation: 'vertical' })
  move(0, 'ArrowUp', 2)
  move(2, 'ArrowDown', 0)
  move(0, 'ArrowDown', 1)
  for (const key of ['ArrowLeft', 'ArrowRight']) assert.equal(items[1].key(key), false)
})

for (const [orientation, back, forward] of [
  ['horizontal', 'ArrowLeft', 'ArrowRight'],
  ['vertical', 'ArrowUp', 'ArrowDown'],
]) {
  test(orientation + ' 关闭循环后首尾不越界，跳过中间禁用项', () => {
    const { items, check, move } = group(3, { orientation, loop: false })
    items[1].disabled = true
    items[0].key(back)
    check(0)
    move(0, forward, 2)
    items[2].key(forward)
    check(2)
    assert.equal(items[2].focusCount, 1)
    move(2, back, 0)
  })
}

const grid = { orientation: 'grid', columns: 3 }

test('网格左右按 DOM 顺序，上下按列数跨行', () => {
  const { move } = group(9, grid)
  move(0, 'ArrowRight', 1)
  move(1, 'ArrowDown', 4)
  move(4, 'ArrowLeft', 3)
  move(3, 'ArrowUp', 0)
})

test('末行不满时上下回绕仍在同列', () => {
  const { move, focusIndex } = group(8, grid)
  focusIndex(2)
  move(2, 'ArrowUp', 5)
  move(5, 'ArrowDown', 2)
  move(2, 'ArrowLeft', 1)
  move(1, 'ArrowUp', 7)
  move(7, 'ArrowDown', 1)
})

test('同列禁用与隐藏槽位不压缩索引，双向跳过', () => {
  const { items, move } = group(10, grid)
  items[3].setAttribute('aria-disabled', 'true')
  items[6].hidden = true
  move(0, 'ArrowDown', 9)
  move(9, 'ArrowUp', 0)
})

test('网格关闭循环时遇到残行空位停止', () => {
  const { items, check, focusIndex } = group(7, { ...grid, loop: false })
  focusIndex(4)
  items[4].key('ArrowDown')
  check(4)
  assert.equal(items[4].focusCount, 1)
})

test('同列仅自己可用时不会绕到其他列或重复聚焦', () => {
  const { items, check } = group(5, grid)
  items[3].disabled = true
  items[0].key('ArrowUp')
  items[0].key('ArrowDown')
  check(0)
  assert.equal(items[0].focusCount, 0)
})

test('非法列数按单列处理', () => {
  for (const columns of [0, -2, 1.5, NaN, Infinity]) {
    const { move } = group(4, { ...grid, columns })
    move(0, 'ArrowDown', 1)
  }
})

test('Home / End 跳到全组可用首尾，忽略两端不可用项', () => {
  const { move } = group(8, grid, items => {
    items[0].setAttribute('hidden', '')
    items[7].setAttribute('disabled', '')
    items[6].setAttribute('aria-disabled', 'true')
  })
  move(1, 'End', 5)
  move(5, 'Home', 1)
})

test('按键实时跳过 disabled、aria-disabled 与 hidden，false 仍可用', () => {
  const { items, move } = group(7)
  items[1].disabled = true
  items[2].setAttribute('disabled', '')
  items[3].setAttribute('aria-disabled', 'true')
  items[4].hidden = true
  items[5].setAttribute('hidden', '')
  items[6].setAttribute('aria-disabled', 'false')
  move(0, 'ArrowRight', 6)
  move(6, 'ArrowLeft', 0)
})

test('跳过隐藏祖先、CSS 不可见项和禁用 fieldset 内的项', () => {
  const { move } = group(5, {}, ([a, b, c, d]) => {
    b.hiddenParent = {}
    c.cssHidden = true
    d.inDisabledFieldset = true
  })
  move(0, 'ArrowRight', 4)
})

test('修饰键组合不拦截、不改焦点', () => {
  const { items, check } = group(4, grid)
  for (const flag of ['shiftKey', 'altKey', 'ctrlKey', 'metaKey']) {
    for (const key of ['ArrowRight', 'ArrowDown', 'Home', 'End']) {
      assert.equal(items[0].key(key, { [flag]: true }), false)
    }
  }
  check(0)
  assert.ok(items.every(item => !item.focusCount))
})

test('透传 Tab、激活键、输入法组合和已被处理的事件', () => {
  const { items, check } = group(2)
  for (const key of ['Tab', 'Enter', ' ', 'Escape', 'a']) assert.equal(items[0].key(key), false)
  assert.equal(items[0].key('ArrowRight', { isComposing: true }), false)
  const event = Object.assign(new Event('keydown', { cancelable: true }), { key: 'End' })
  event.preventDefault()
  items[0].dispatchEvent(event)
  check(0)
})

test('外部移焦同步入口，后续键盘从实际焦点继续', () => {
  const { items, check, move } = group(4)
  items[2].focus()
  check(2)
  move(2, 'ArrowRight', 3)
})

test('focusIndex 按原始槽位聚焦，无效索引和不可用项保持原状', () => {
  const { items, focusIndex, check } = group(4)
  items[1].disabled = true
  items[2].hidden = true
  focusIndex(3)
  for (const i of [-1, 1, 2, 4, 1.5, '0', NaN, Infinity]) focusIndex(i)
  check(3)
  assert.deepEqual(items.map(item => item.focusCount), [0, 0, 0, 1])
})

test('空容器可后续填充，也允许无容器时安全降级', () => {
  const { items, sync, focusIndex, check } = group(0)
  focusIndex(0)
  sync()
  items.push(new Item())
  sync()
  check(0)
  items[0].key('ArrowLeft')
  assert.equal(items[0].focusCount, 0)
  const empty = attachRovingTabindex(null)
  empty.sync()
  empty.focusIndex(0)
  empty.destroy()
})

test('全不可用时无 Tab 入口，重新启用后 sync 恢复', () => {
  const { items, sync, check } = group(2, {}, ([a, b]) => {
    a.disabled = true
    b.hidden = true
  })
  check(-1)
  assert.equal(items[0].key('ArrowRight'), false)
  items[1].hidden = false
  sync()
  check(1)
})

test('前插并重排后保留活跃节点，重复 sync 不叠加监听', () => {
  const { items, sync, focusIndex, check, move } = group(3)
  focusIndex(1)
  items.reverse()
  items.unshift(new Item())
  sync()
  sync()
  check(2)
  move(2, 'ArrowRight', 3)
  move(3, 'ArrowRight', 0)
})

test('移除活跃项后恢复原属性、解除监听并选出新入口', () => {
  const { items, sync, check, focusIndex } = group(3)
  focusIndex(1)
  const [removed] = items.splice(1, 1)
  sync()
  assert.equal(removed.attrs.size, 0)
  assert.equal(removed.key('ArrowLeft'), false)
  removed.focus()
  check(0)
})

test('活跃项被隐藏后 sync 选择可用项，列表清空时释放所有属性', () => {
  const { items, sync, check } = group(3)
  items[0].hidden = true
  sync()
  check(1)
  const old = items.splice(0)
  sync()
  assert.ok(old.every(item => !item.attrs.size))
})

test('自定义 selector 只管理指定项，失去匹配后恢复', () => {
  const { items, sync } = group(3, { selector: '[data-cell]' }, ([a, b, c]) => {
    a.setAttribute('data-cell', '')
    c.setAttribute('data-cell', '')
  })
  assert.equal(items[1].attrs.size, 0)
  items[0].key('ArrowRight')
  assert.equal(items[2].focusCount, 1)
  items[2].removeAttribute('data-cell')
  sync()
  assert.equal(items[2].attrs.size, 0)
  assert.equal(items[0].getAttribute('tabindex'), '0')
})

test('destroy 精确恢复宿主属性，重复销毁、按键、聚焦和 API 调用均不再生效', () => {
  const { items, sync, destroy, focusIndex } = group(2, {}, ([a, b]) => {
    a.setAttribute('tabindex', '7')
    b.setAttribute('data-roving-active', 'host')
  })
  items.push(new Item())
  sync()
  focusIndex(2)
  destroy()
  destroy()
  sync()
  focusIndex(0)
  for (const item of items) {
    assert.equal(item.key('ArrowRight'), false)
    item.focus()
  }
  assert.deepEqual(items.map(item => Object.fromEntries(item.attrs)),
    [{ tabindex: '7' }, { 'data-roving-active': 'host' }, {}])
  assert.deepEqual(items.map(item => item.focusCount), [1, 1, 2])
})
