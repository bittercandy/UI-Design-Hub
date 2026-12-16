import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { TERMS } from '../src/craft/catalog'
import { termPages } from '../src/term-pages'

const ids = [
  'glow',
  'inner-shadow',
  'layered-shadow',
  'ambient-shadow',
  'backdrop-blur',
  'spotlight',
  'gradient-border',
  'specular-highlight',
  'chromatic-aberration',
  'liquid-glass',
  'progressive-blur',
  'dot-grid-pattern',
  'border-beam',
  'kinetic-type',
  'typewriter',
  'text-scramble',
  'gradient-text',
  'text-mask-reveal',
  'marquee',
  'count-up',
  'variable-font',
  'text-stroke',
  'glitch'
]
const pages = import.meta.glob<{ default: ComponentType }>('../src/term-pages/*.tsx')

describe('Wave 1B · 光影与纹理、字体排印', () => {
  it('覆盖全部 13 + 10 个术语，允许其他波次独立合入', () => {
    const expected = TERMS.filter(t => t.cat === 'light' || t.cat === 'type')
    expect(ids).toHaveLength(23)
    expect([...ids].sort()).toEqual(expected.map(t => t.id).sort())
  })

  it.each(ids)('%s 存在、已懒注册、默认导出零参函数且可独立静态渲染', async id => {
    const load = pages[`../src/term-pages/${id}.tsx`]
    expect(load, id).toBeTypeOf('function')
    expect(termPages.get(id)).toBeTruthy()
    const { default: Page } = await load()
    expect(Page).toBeTypeOf('function')
    expect(Page.length).toBe(0)
    const html = renderToStaticMarkup(createElement(Page))
    expect(html).toContain('<main')
    expect(html).toContain('<h1')
    expect(html).toMatch(/<(button|input|select)\b/)
    expect(html).not.toMatch(/NaN|\[object Object\]/)
  })
})
