import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { catalog } from '../src/lib/catalog'
import { focusKnobShortcut, Knobs } from '../src/shell/Knobs'

// Vitest 使用 Node 环境。只模拟按键、可见性与焦点，实际选项绑定由下方 SSR 校验。
function press(key: string, options = {}, visible = true) {
  const event = { key, preventDefault: vi.fn(), ...options }
  const ownerDocument = { activeElement: null as { shortcut: string } | null }
  const querySelector = vi.fn((selector: string) => {
    const shortcut = /^button\[aria-keyshortcuts="([1-4])"\]$/.exec(selector)?.[1]
    if (!shortcut) return null
    const button = {
      shortcut,
      checkVisibility: () => visible,
      focus: () => { ownerDocument.activeElement = button }
    }
    return button
  })
  focusKnobShortcut(event as unknown as KeyboardEvent, { ownerDocument, querySelector } as unknown as HTMLElement)
  return { focused: ownerDocument.activeElement?.shortcut ?? null, prevented: event.preventDefault, querySelector }
}

describe('四维快捷键', () => {
  it.each(['1', '2', '3', '4'])('%s 聚焦对应活动按钮并消费按键', key => {
    const { focused, prevented } = press(key)
    expect(focused).toBe(key)
    expect(prevented).toHaveBeenCalledTimes(1)
  })

  it.each([false, true])('普通与紧凑布局均只给当前选项绑定标题中的数字键（compact=%s）', compact => {
    for (const { dims, defaultMode } of catalog.presets) {
      const html = renderToStaticMarkup(createElement(Knobs, {
        dims, modes: [defaultMode], preview: defaultMode, compact, onChange: vi.fn()
      }))
      const groups = html.match(/<fieldset\b.*?<\/fieldset>/g)!
      expect(groups).toHaveLength(4)
      const axes = ['palette', 'surface', 'density', 'typography'] as const
      axes.forEach((axis, index) => {
        const group = groups[index]
        const option = catalog.dimensions[axis].find(o => o.id === dims[axis])!
        expect(group).toMatch(new RegExp(`<legend[^>]*>.*?<kbd[^>]*>${index + 1}</kbd>.*?</legend>`))
        const bound = group.match(/<button [^>]*aria-keyshortcuts="[^"]+"[^>]*>.*?<\/button>/g)!
        expect(bound).toHaveLength(1)
        expect(bound[0]).toContain(`aria-keyshortcuts="${index + 1}"`)
        expect(bound[0]).toContain('aria-pressed="true"')
        expect(bound[0]).toContain(`>${option.name}</span>`)
      })
    }
  })

  it.each(['input', 'textarea', 'select', '[contenteditable="true"]'])('%s 内部不抢焦点', selector => {
    const target = { closest: (css: string) => css.split(/,\s*/).includes(selector) ? {} : null }
    const { querySelector, prevented } = press('2', { target })
    expect(querySelector).not.toHaveBeenCalled()
    expect(prevented).not.toHaveBeenCalled()
  })

  it.each(['ctrlKey', 'metaKey', 'altKey', 'isComposing', 'defaultPrevented'])('%s 时静默忽略', flag => {
    const { focused, prevented } = press('3', { [flag]: true })
    expect(focused).toBeNull()
    expect(prevented).not.toHaveBeenCalled()
  })

  it.each(['0', '5', '12', 'F1', 'a', '!', 'Enter'])('无效键 %s 不生效', key => {
    const { querySelector, prevented } = press(key)
    expect(querySelector).not.toHaveBeenCalled()
    expect(prevented).not.toHaveBeenCalled()
  })

  it('隐藏的旋钮不接管按键', () => {
    const { focused, prevented } = press('4', {}, false)
    expect(focused).toBeNull()
    expect(prevented).not.toHaveBeenCalled()
  })

  it('不从其他模态框带走焦点', () => {
    const target = { closest: (css: string) => css.includes('aria-modal') ? { contains: () => false } : null }
    const { focused, prevented } = press('1', { target })
    expect(focused).toBeNull()
    expect(prevented).not.toHaveBeenCalled()
  })
})
