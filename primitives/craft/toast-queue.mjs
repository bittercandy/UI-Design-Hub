let uid = 0
const tones = new Set(['info', 'success', 'warning', 'error'])
const durationOf = (ms, fallback) => Number.isFinite(ms) && ms >= 0 ? ms : fallback
const systemClock = {
  now: () => performance.now(),
  setTimeout: (callback, ms) => setTimeout(callback, ms),
  clearTimeout: handle => clearTimeout(handle),
}

/**
 * 仅可见项计时。悬停、焦点只暂停所在通知，pause() / resume() 控制整队。
 * options.clock 可注入 { now, setTimeout, clearTimeout }，时间单位为毫秒。
 * action 接受 { label, onClick(id, event) } 或函数，点击后关闭该项。
 * getQueue() 按入队顺序返回快照，visible 区分可见与等待项。
 * 无效容器或销毁后 push() 返回 null，不创建节点或定时器。
 */
export function createToastQueue(container, options = {}) {
  const doc = container?.ownerDocument
  if (container?.nodeType !== 1 || !doc?.createElement || !container.appendChild) {
    return {
      push: () => null, dismiss() {}, dismissAll() {}, pause() {}, resume() {},
      getQueue: () => [], destroy() {},
    }
  }
  const {
    maxVisible = 3, defaultDuration = 4000, pauseOnHover = true, pauseOnFocus = true,
    closeOnEscape = true, clock = systemClock,
  } = options ?? {}
  const limit = Number.isInteger(maxVisible) && maxVisible > 0 ? maxVisible : 3
  const fallback = durationOf(defaultDuration, 4000)
  const queue = []
  let paused = false
  let destroyed = false

  function stop(item) {
    if (item.timer === null) return
    clock.clearTimeout(item.timer.handle)
    item.remaining = Math.max(0, item.timer.deadline - clock.now())
    item.timer = null
  }

  function updateTimer(item) {
    if (paused || item.hover || item.focus) return stop(item)
    if (item.duration === 0 || item.timer !== null) return
    // 用独立对象识别每轮倒计时，忽略已取消但仍到达的旧回调。
    const timer = { deadline: clock.now() + item.remaining }
    item.timer = timer
    timer.handle = clock.setTimeout(() => {
      if (item.timer === timer) dismiss(item.id)
    }, item.remaining)
  }

  function show(item) {
    const node = doc.createElement('div')
    node.setAttribute('data-craft-toast', item.id)
    node.setAttribute('data-tone', item.tone)
    const message = doc.createElement('div')
    const urgent = item.tone === 'warning' || item.tone === 'error'
    message.setAttribute('role', urgent ? 'alert' : 'status')
    message.setAttribute('aria-live', urgent ? 'assertive' : 'polite')
    message.setAttribute('aria-atomic', 'true')
    // 先挂载空播报区，再填入纯文本。原生按钮放在播报区外，保留独立键盘操作。
    node.appendChild(message)
    container.appendChild(node)
    const title = doc.createElement('strong')
    title.textContent = item.title
    message.appendChild(title)
    if (item.description) {
      const description = doc.createElement('div')
      description.textContent = item.description
      message.appendChild(description)
    }

    const listeners = []
    function listen(target, type, handler) {
      target.addEventListener(type, handler)
      listeners.push([target, type, handler])
    }
    function button(kind, label, click) {
      const el = doc.createElement('button')
      el.setAttribute('type', 'button')
      el.setAttribute('data-toast-' + kind, '')
      el.textContent = label
      listen(el, 'click', click)
      node.appendChild(el)
    }
    if (item.onClick) {
      button('action', item.label, event => {
        try {
          item.onClick(item.id, event)
        } finally {
          dismiss(item.id)
        }
      })
    }
    button('close', '关闭通知', () => dismiss(item.id))

    function hover(event) {
      if (event.pointerType === 'touch') return
      item.hover = event.type.endsWith('enter')
      updateTimer(item)
    }
    if (pauseOnHover) {
      for (const type of ['pointerenter', 'pointerleave', 'mouseenter', 'mouseleave']) {
        listen(node, type, hover)
      }
    }
    if (pauseOnFocus) {
      listen(node, 'focusin', () => {
        item.focus = true
        updateTimer(item)
      })
      listen(node, 'focusout', event => {
        if (node.contains(event.relatedTarget)) return
        item.focus = false
        updateTimer(item)
      })
    }
    item.remove = () => {
      stop(item)
      for (const [target, type, handler] of listeners) target.removeEventListener(type, handler)
      node.remove()
    }
    updateTimer(item)
  }

  function escape(event) {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.repeat) return
    const latest = queue[Math.min(limit, queue.length) - 1]
    if (!latest) return
    event.preventDefault()
    dismiss(latest.id)
  }

  function push({ title, description, tone, duration, action } = {}) {
    if (destroyed || !title) return null
    const ms = durationOf(duration, fallback)
    const onClick = typeof action === 'function' ? action : action?.onClick
    const item = {
      id: 'craft-toast-' + ++uid, title: String(title), description: String(description ?? ''),
      tone: tones.has(tone) ? tone : 'info', duration: ms, remaining: ms, timer: null,
      label: String(action?.label || '操作'), onClick: typeof onClick === 'function' ? onClick : null,
    }
    queue.push(item)
    if (queue.length === 1 && closeOnEscape) doc.addEventListener('keydown', escape)
    if (queue.length <= limit) show(item)
    return item.id
  }

  function dismiss(id) {
    const index = queue.findIndex(item => item.id === id)
    if (index < 0) return
    const [item] = queue.splice(index, 1)
    item.remove?.()
    // 可见项始终是队首连续的 limit 项。删除等待项无需触碰在计时的节点。
    if (index < limit && queue.length >= limit) show(queue[limit - 1])
    if (!queue.length && closeOnEscape) doc.removeEventListener('keydown', escape)
  }

  function dismissAll() {
    if (closeOnEscape) doc.removeEventListener('keydown', escape)
    for (const item of queue.splice(0)) item.remove?.()
  }

  function setPaused(value) {
    if (destroyed || value === paused) return
    paused = value
    for (const item of queue.slice(0, limit)) updateTimer(item)
  }

  function getQueue() {
    return queue.map(({ id, title, description, tone, duration }, index) =>
      ({ id, title, description, tone, duration, visible: index < limit }))
  }

  function destroy() {
    if (destroyed) return
    destroyed = true
    dismissAll()
  }

  return { push, dismiss, dismissAll, pause: () => setPaused(true), resume: () => setPaused(false), getQueue, destroy }
}
