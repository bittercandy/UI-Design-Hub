/** 只提供反馈，保留原生按钮的键盘激活和 click 行为。 */
export function attachPress(el, { keyboard = true } = {}) {
  const original = el.getAttribute('data-pressed')
  const marker = el.getAttribute('data-craft-press')
  let pointer = null
  let key = null
  let destroyed = false

  function render() {
    if (pointer !== null || key !== null) el.setAttribute('data-pressed', 'true')
    else el.removeAttribute('data-pressed')
  }

  function disabled() {
    return el.disabled || el.getAttribute('aria-disabled') === 'true'
  }

  function down(event) {
    if (disabled() || event.isPrimary === false || (event.button ?? 0) !== 0) return
    if (pointer !== null) return
    pointer = event.pointerId ?? 0
    render()
  }

  function release(event) {
    if (pointer !== (event.pointerId ?? 0)) return
    pointer = null
    render()
  }

  function keydown(event) {
    if (disabled() || event.repeat || key !== null) return
    if (!['Enter', ' ', 'Space'].includes(event.key)) return
    key = event.key
    render()
  }

  function keyup(event) {
    if (key !== event.key) return
    key = null
    render()
  }

  function reset() {
    pointer = key = null
    render()
  }

  const handlers = { pointerdown: down, pointerup: release, pointercancel: release, pointerleave: release, blur: reset }
  if (keyboard) Object.assign(handlers, { keydown, keyup })
  el.setAttribute('data-craft-press', '')
  render()
  for (const [type, handler] of Object.entries(handlers)) el.addEventListener(type, handler)

  return function destroy() {
    if (destroyed) return
    destroyed = true
    for (const [type, handler] of Object.entries(handlers)) el.removeEventListener(type, handler)
    if (original === null) el.removeAttribute('data-pressed')
    else el.setAttribute('data-pressed', original)
    if (marker === null) el.removeAttribute('data-craft-press')
    else el.setAttribute('data-craft-press', marker)
  }
}
