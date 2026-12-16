import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { TERMS } from '../src/craft/catalog'
import { termPages } from '../src/term-pages'

const ids = [
  'command-palette',
  'drag-drop',
  'autocomplete',
  'debounce',
  'inline-edit',
  'progressive-disclosure',
  'undo-pattern',
  'long-press',
  'swipe-actions',
  'rubber-banding',
  'coyote-time',
  'optimistic-ui',
  'perceived-latency',
  'shimmer-skeleton'
]
const modules = import.meta.glob<{ default: ComponentType }>('../src/term-pages/*.tsx')

describe('Wave 2C · UX 模式', () => {
  it('完整覆盖第 8 类全部 14 个 UX 术语', () => {
    const ux = TERMS.filter(t => t.cat === 'ux')
    expect(ux).toHaveLength(14)
    expect([...ids].sort()).toEqual(ux.map(t => t.id).sort())
  })

  it.each(ids)('%s 存在并懒注册，默认零参函数可独立渲染', async id => {
    const load = modules[`../src/term-pages/${id}.tsx`]
    expect(load).toBeTypeOf('function')
    expect(termPages.get(id)).toBeTruthy()
    const { default: Page } = await load()
    expect(Page).toBeTypeOf('function')
    expect(Page.length).toBe(0)
    let html = ''
    expect(() => { html = renderToStaticMarkup(createElement(Page)) }).not.toThrow()
    expect(html).toContain('<main')
    expect(html).toContain('<h1')
    expect(html).toContain('<button')
    expect(html).toContain('type="range"')
    expect(html).not.toMatch(/NaN|\[object Object\]|undefined/)
  })
})
