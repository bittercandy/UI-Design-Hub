import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { TERMS_CAT1 } from '../src/craft/terms/cat1-style'
import { TERMS_CAT7 } from '../src/craft/terms/cat7-layout'

// TASK-011B · Wave 1A：第 1 类「视觉风格」11 页 + 第 7 类「布局」11 页
const STYLE = ['bento-grid', 'glassmorphism', 'neumorphism', 'claymorphism', 'neo-brutalism', 'mesh-gradient', 'aurora-gradient', 'film-grain', 'halftone', 'duotone', 'squircle']
const LAYOUT = ['masonry', 'split-screen', 'asymmetric-layout', 'hero-section', 'sticky-nav', 'responsive-grid', 'fab', 'bottom-sheet', 'drawer', 'lightbox', 'floating-dock']
const IDS = [...STYLE, ...LAYOUT]

const modules = import.meta.glob<{ default: unknown }>('../src/term-pages/*.tsx')
const pathOf = (id: string) => `../src/term-pages/${id}.tsx`

describe('Term Pages · Wave 1A（视觉风格 + 布局）', () => {
  it('清单与术语表一一对应：cat1 11 项、cat7 11 项', () => {
    expect(STYLE.slice().sort()).toEqual(TERMS_CAT1.map(t => t.id).sort())
    expect(LAYOUT.slice().sort()).toEqual(TERMS_CAT7.map(t => t.id).sort())
  })

  it.each(IDS)('%s.tsx 文件存在', id => {
    expect(modules[pathOf(id)], `缺少 src/term-pages/${id}.tsx`).toBeTypeOf('function')
  })

  it.each(IDS)('%s 默认导出零参函数组件', async id => {
    const mod = await modules[pathOf(id)]()
    expect(mod.default).toBeTypeOf('function')
    expect((mod.default as (...a: unknown[]) => unknown).length).toBe(0)
  })

  it.each(IDS)('%s renderToStaticMarkup 无异常并输出整页外壳', async id => {
    const mod = await modules[pathOf(id)]()
    const html = renderToStaticMarkup(createElement(mod.default as ComponentType))
    expect(html.length).toBeGreaterThan(1500)
    expect(html).toContain('max-w-[1680px]')
  })
})
