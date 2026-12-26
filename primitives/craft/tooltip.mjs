let uid = 0
const placements = new Set(['top', 'bottom', 'left', 'right'])
const delayOf = (ms, fallback) => Number.isFinite(ms) && ms >= 0 ? ms : fallback
const attributes = ['id', 'role', 'hidden', 'aria-hidden', 'data-tooltip-state', 'data-tooltip-placement']

function restore(el, name, value) {
  if (value === null) el.removeAttribute(name)
  else el.setAttribute(name, value)
}

// 保留宿主描述的原始空白；销毁前若有其他组件修改列表，只撤销自己追加的 ID。
function describe(trigger, tip) {
  const name = 'aria-describedby'
  const original = trigger.getAttribute(name)
  const ids = original?.match(/\S+/g) ?? []
  let id = tip.getAttribute('id')
  if (!id || /\s/.test(id)) {
    const root = tip.getRootNode?.() ?? tip.ownerDocument
    do id = 'craft-tooltip-' + ++uid
    while (root?.getElementById?.(id) || ids.includes(id))
    tip.setAttribute('id', id)
  }
  if (ids.includes(id)) return () => {}
  const merged = [...ids, id].join(' ')
  trigger.setAttribute(name, merged)
  return () => {
    const current = trigger.getAttribute(name)
    if (current === merged) restore(trigger, name, original)
    else if (current?.split(/\s+/).includes(id)) {
      const remaining = current.split(/\s+/).filter(token => token && token !== id)
      restore(trigger, name, remaining.join(' ') || null)
    }
  }
}

/**
 * 提示只承载描述文本，不接收焦点。配套 CSS 以包裹触发器的定位容器为基准。
 * 悬停与聚焦共用延时（毫秒），API 和 Escape 立即生效。
 * options.clock 可注入 { setTimeout, clearTimeout }。
 */
export function attachTooltip(trigger, tooltipEl, options = {}) {
  if (trigger?.nodeType !== 1 || tooltipEl?.nodeType !== 1 || trigger === tooltipEl) {
    return { open() {}, close() {}, isOpen: () => false, destroy() {} }
  }
  const { openDelay, closeDelay, placement, interactive = true, clock = globalThis } = options ?? {}
  const original = attributes.map(name => [name, tooltipEl.getAttribute(name)])
  const undescribe = describe(trigger, tooltipEl)
  const listeners = []
  let visible = false
  let focused = false
  let overTrigger = false
  let overTip = false
  let pending = null
  let destroyed = false

  function cancel() {
    if (!pending) return
    const { handle } = pending
    pending = null
    clock.clearTimeout(handle)
  }

  function render(next) {
    visible = next
    tooltipEl.setAttribute('data-tooltip-state', next ? 'open' : 'closed')
    if (next) tooltipEl.removeAttribute('hidden')
    else {
      overTip = false
      tooltipEl.setAttribute('hidden', '')
    }
  }

  function set(next) {
    if (destroyed) return
    cancel()
    if (visible !== next) render(next)
  }

  function schedule(next) {
    // 鼠标兼容事件和多种输入重叠时，不延后已经排好的同向切换。
    if (destroyed || pending?.next === next) return
    cancel()
    if (next === visible) return
    const ms = next ? delayOf(openDelay, 250) : delayOf(closeDelay, 100)
    if (!ms) return render(next)
    const timer = { next }
    pending = timer
    timer.handle = clock.setTimeout(() => {
      if (pending !== timer) return
      pending = null
      render(next)
    }, ms)
  }

  function leave() {
    if (!focused && !overTrigger && !overTip) schedule(false)
  }

  function hover(el, event) {
    if (event.pointerType === 'touch' || (el === tooltipEl && !visible)) return
    const entering = event.type.endsWith('enter')
    if (el === trigger) overTrigger = entering
    else overTip = entering
    if (entering) return schedule(true)
    // 直接跨到另一端时，即使 closeDelay 为零也不闪烁。
    const other = el === trigger ? tooltipEl : trigger
    if (interactive && visible && other.contains(event.relatedTarget)) return
    leave()
  }

  function escape(event) {
    if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return
    if (visible || pending) {
      if (visible) event.preventDefault()
      set(false)
    }
  }

  function listen(el, type, handler) {
    el.addEventListener(type, handler)
    listeners.push([el, type, handler])
  }

  tooltipEl.setAttribute('role', 'tooltip')
  tooltipEl.setAttribute('data-tooltip-placement', placements.has(placement) ? placement : 'top')
  render(false)
  tooltipEl.removeAttribute('aria-hidden')
  for (const el of interactive ? [trigger, tooltipEl] : [trigger]) {
    for (const type of ['pointerenter', 'pointerleave', 'mouseenter', 'mouseleave', 'pointercancel']) {
      listen(el, type, event => hover(el, event))
    }
  }
  listen(trigger, 'focus', () => { focused = true; schedule(true) })
  listen(trigger, 'blur', () => { focused = false; leave() })
  // 纯悬停时键盘焦点可能在文档的其他位置。
  listen(trigger, 'keydown', escape)
  listen(trigger.ownerDocument, 'keydown', escape)

  return {
    open: () => set(true),
    close: () => set(false),
    isOpen: () => visible,
    destroy() {
      if (destroyed) return
      destroyed = true
      cancel()
      visible = false
      for (const [el, type, handler] of listeners) el.removeEventListener(type, handler)
      undescribe()
      for (const [name, value] of original) restore(tooltipEl, name, value)
    },
  }
}
