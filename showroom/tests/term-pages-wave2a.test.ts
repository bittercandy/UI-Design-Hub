import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { TERMS } from '../src/craft/catalog'
import { termPages } from '../src/term-pages'

const motion = [
  'stagger',
  'spring',
  'easing',
  'fade-in',
  'slide-in',
  'scale',
  'morphing',
  'shared-element',
  'flip',
  'overshoot',
  'hitstop',
  'impact-frame',
  'clip-path-reveal'
]
const scroll = [
  'parallax',
  'scroll-reveal',
  'scroll-snap',
  'scroll-driven',
  'sticky-scroll',
  'horizontal-scroll',
  'scroll-progress',
  'scroll-scrubbing',
  'scrollytelling',
  'infinite-scroll'
]
const ids = [...motion, ...scroll]
const pages = import.meta.glob<{ default: ComponentType }>('../src/term-pages/*.tsx')

describe('Wave 2A · 动画、滚动', () => {
  it('覆盖全部 13 + 10 个术语，允许其他波次独立合入', () => {
    expect(motion).toHaveLength(13)
    expect(scroll).toHaveLength(10)
    expect([...motion].sort()).toEqual(TERMS.filter(t => t.cat === 'motion').map(t => t.id).sort())
    expect([...scroll].sort()).toEqual(TERMS.filter(t => t.cat === 'scroll').map(t => t.id).sort())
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
    expect(html).not.toMatch(/NaN|\[object Object\]|undefined/)
  })
})
