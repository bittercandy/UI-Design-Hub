import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { TERMS } from '../src/craft/catalog'
import { termPages } from '../src/term-pages'

const ids = [
  'magnetic-button',
  'tilt-3d',
  'hover-reveal',
  'hover-lift',
  'cursor-trail',
  'custom-cursor',
  'image-loupe',
  'ripple',
  'particle-trail',
  'cursor-gradient',
  'prompt-bar',
  'streaming-thinking',
  'hitl-approval',
  'tool-chips-plan',
  'inline-citations',
  'recoverable-agency',
  'memory-boundary',
  'graceful-fallback'
]
const modules = import.meta.glob<{ default: ComponentType }>('../src/term-pages/*.tsx')

describe('Wave 2B · 鼠标交互与 AI 原生 UX', () => {
  it('完整覆盖 10 个指针术语和 8 个 AI 术语', () => {
    const pointer = TERMS.filter(t => t.cat === 'pointer')
    const ai = TERMS.filter(t => t.cat === 'ai')
    expect(pointer).toHaveLength(10)
    expect(ai).toHaveLength(8)
    expect([...ids].sort()).toEqual([...pointer, ...ai].map(t => t.id).sort())
  })

  it.each(ids)('%s 存在并懒注册，默认零参函数可独立渲染', async id => {
    const load = modules[`../src/term-pages/${id}.tsx`]
    expect(load).toBeTypeOf('function')
    expect(termPages.get(id)).toBeTruthy()
    const { default: Page } = await load()
    expect(Page).toBeTypeOf('function')
    expect(Page.length).toBe(0)
    const html = renderToStaticMarkup(createElement(Page))
    expect(html).toContain('<main')
    expect(html).toContain('<h1')
    expect(html).toContain('<button')
    if (TERMS.find(t => t.id === id)?.cat === 'pointer') expect(html).toContain('type="range"')
    expect(html).not.toMatch(/NaN|\[object Object\]/)
  })
})
