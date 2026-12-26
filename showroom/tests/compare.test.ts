import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AXIS_LABEL, type Dims, type Look } from '../src/lib/catalog'
import { check } from '../src/lib/rules'
import { decodeState, defaultState, encodeState, type AppState } from '../src/lib/url'
import { Compare, diffAxes, randomizeCells } from '../src/shell/Compare'
import type { Actions } from '../src/shell/state'

const base = defaultState().look
const change = (dims: Partial<Dims>): Look => ({ ...base, dims: { ...base.dims, ...dims } })
const allChanged = change({ palette: 'paper', surface: 'paper', density: 'spacious', typography: 'song-kai' })

function render(state: Partial<AppState>, mobile = false) {
  return renderToStaticMarkup(createElement(Compare, {
    state: { ...defaultState(), view: 'compare', ...state }, actions: {} as Actions, mobile
  }))
}

describe('diffAxes', () => {
  it('仅比较四维，忽略同一组合的预设来源', () => {
    expect(diffAxes(base, base)).toEqual([])
    expect(diffAxes(base, { ...base, base: allChanged.base + '-custom' })).toEqual([])
  })

  it('单维变化', () => {
    expect(diffAxes(base, change({ density: 'spacious' }))).toEqual(['density'])
  })

  it('按配色、表面、密度、排版的顺序列出四维变化', () => {
    expect(diffAxes(base, allChanged)).toEqual(['palette', 'surface', 'density', 'typography'])
  })
})

describe('对比宫格 SSR', () => {
  it('桌面两格显示基准和同基准，提供批量操作', () => {
    const html = render({ grid: 2, cells: [base, change({})] })
    expect(html).toContain('grid-cols-2')
    expect(html.match(/<iframe\b/g)).toHaveLength(2)
    expect(html.match(/>(?:同)?基准</g)).toEqual(['>基准<', '>同基准<'])
    expect(html).toContain('>全部随机</button>')
    expect(html).toContain('>对齐基准</button>')
  })

  it('桌面四格均以第 1 格为参照，即使当前浏览的是另一组合', () => {
    const html = render({
      grid: 4, look: allChanged,
      cells: [base, change({ palette: 'paper', surface: 'paper' }), allChanged, base]
    })
    expect(html).toContain('grid-cols-2 grid-rows-2')
    const sections = html.match(/<section\b.*?<\/section>/g)!
    expect(sections).toHaveLength(4)
    expect(sections[0]).toContain('>基准<')
    expect(sections[1]).toContain('>差异：配色 · 表面<')
    expect(sections[1]).toContain('title="' + AXIS_LABEL.palette + ' · ' + AXIS_LABEL.surface + '"')
    expect(sections[2]).toContain('>差异：配色 · 表面 · 密度 · 排版<')
    expect(sections[3]).toContain('>同基准<')
  })

  it('移动端始终纵排两格，隐藏宫格切换并保留触控高度', () => {
    const html = render({ grid: 4 }, true)
    expect(html).toContain('grid-rows-2')
    expect(html).not.toContain('aria-label="宫格"')
    expect(html.match(/<iframe\b/g)).toHaveLength(2)
    for (const tag of html.match(/<(?:button|select)\b[^>]*>/g)!) expect(tag).toContain('max-md:h-11')
  })

  it('非法组合同时显示差异与命中的规则及原因', () => {
    const html = render({ mode: 'light', cells: [base, change({ surface: 'brutal', typography: 'song-kai' })] })
    expect(html).toContain('>差异：表面 · 排版<')
    expect(html).toContain('该组合在浅色下违反 R2：硬边材质与书卷字体冲突。')
  })
})

describe('全部随机', () => {
  it('保留自选基准，分屏时同时满足两种模式，格间有区分且 URL 可还原', () => {
    const state: AppState = { ...defaultState(), view: 'compare', grid: 4, split: true }
    state.cells[0] = allChanged
    for (const seed of [0, 29, 1024]) {
      const cells = randomizeCells(state, 4, seed)
      expect(cells[0]).toBe(allChanged)
      cells.forEach((cell, i) => {
        if (!i) return
        expect(check(cell.dims, ['light', 'dark'])).toBeUndefined()
        expect(cell.dims).not.toEqual(state.cells[i].dims)
        for (const other of cells.slice(0, i)) expect(diffAxes(other, cell).length).toBeGreaterThanOrEqual(2)
      })
      const restored = decodeState(encodeState({ ...state, cells }))
      expect(restored.cells.map(c => c.dims)).toEqual(cells.map(c => c.dims))
    }
  })

  it('两格模式只换第 2 格，保留隐藏格', () => {
    const state = defaultState()
    const cells = randomizeCells(state, 2, 29)
    expect(cells[0]).toBe(state.cells[0])
    expect(cells[1].dims).not.toEqual(state.cells[1].dims)
    expect(cells.slice(2)).toEqual(state.cells.slice(2))
  })
})

it('Compare 源码无硬编码裸色', () => {
  const source = readFileSync(new URL('../src/shell/Compare.tsx', import.meta.url), 'utf8')
  expect(source).not.toMatch(/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch))\(/i)
  expect(source).not.toMatch(/\b(?:bg|text|border|ring|fill|stroke|outline|from|via|to)-(?:white|black|[a-z]+-\d{2,3})\b/i)
})
