/**
 * 挂载时读取选项，列表增删后重新挂载。默认沿用已选项，否则选中首个可用项。
 * onChange(item, index) 只在用户改变选择时触发。
 */
export function attachActiveSwitch(container, {
  selector = 'button, [role="button"], [aria-pressed], [data-active]',
  onChange,
} = {}) {
  const items = [...container.querySelectorAll(selector)]
  const attrs = ['data-craft-switch-item', 'aria-pressed', 'data-active', 'tabindex']
  const original = items.map(item => attrs.map(name => item.getAttribute(name)))
  const enabled = item => !item.disabled && item.getAttribute('aria-disabled') !== 'true'
  const marked = item => item.getAttribute('aria-pressed') === 'true' || item.getAttribute('data-active') === 'true'
  let current = items.find(item => enabled(item) && marked(item)) ?? items.find(enabled)
  let destroyed = false

  // 同步更新语义与焦点顺序。CSS 自行反向过渡，无定时器或结束回调。
  function render() {
    for (const item of items) {
      const active = item === current
      item.setAttribute('aria-pressed', String(active))
      item.setAttribute('data-active', String(active))
      item.setAttribute('tabindex', active ? '0' : '-1')
    }
  }

  function select(item) {
    if (!enabled(item) || current === item) return
    current = item
    render()
    onChange?.(item, items.indexOf(item))
  }

  function click(event) {
    select(event.currentTarget)
  }

  function keydown(event) {
    const item = event.currentTarget
    if (!enabled(item) || event.altKey || event.ctrlKey || event.metaKey) return
    if (['Enter', ' ', 'Space'].includes(event.key)) {
      event.preventDefault()
      select(item)
      return
    }
    const step = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1
      : ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : 0
    if (!step) return
    event.preventDefault()
    const available = items.filter(enabled)
    const next = available[(available.indexOf(item) + step + available.length) % available.length]
    next.focus()
    select(next)
  }

  for (const item of items) {
    item.setAttribute('data-craft-switch-item', '')
    item.addEventListener('click', click)
    item.addEventListener('keydown', keydown)
  }
  render()

  return function destroy() {
    if (destroyed) return
    destroyed = true
    items.forEach((item, i) => {
      item.removeEventListener('click', click)
      item.removeEventListener('keydown', keydown)
      attrs.forEach((name, j) => {
        const value = original[i][j]
        if (value === null) item.removeAttribute(name)
        else item.setAttribute(name, value)
      })
    })
  }
}
