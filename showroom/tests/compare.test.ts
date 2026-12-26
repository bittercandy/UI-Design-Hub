import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Children, createElement, isValidElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AXES, AXIS_LABEL, catalog, lookOf, lookTitle, sameDims, type Catalog, type Dims, type Look, type Preset } from '../src/lib/catalog'
import { dimDiff } from '../src/lib/distance'
import { check } from '../src/lib/rules'
import { decodeState, defaultState, encodeState, type AppState } from '../src/lib/url'
import {
  Compare, CopyReportButton, copyReport, diffAxes, formatCompareMarkdown, QUICK_PICKS, quickPick, randomizeCells, type Feedback
} from '../src/shell/Compare'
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

const distances = (look: Look, cat: Catalog = catalog) =>
  cat.presets.map(p => dimDiff(look.dims, p.dims).length).filter(n => n > 0)
const withPresets = (presets: Preset[]): Catalog => ({ ...catalog, presets })
const fakePreset = (id: string, dims: Partial<Dims>): Preset =>
  ({ ...catalog.presets[0], id, name: id, dims: { ...base.dims, ...dims } })

describe('quickPick 快选逻辑', () => {
  it('对每个预设，最近似都取到非零最小距离且不返回基准自身', () => {
    for (const preset of catalog.presets) {
      const look = lookOf(preset)
      const pick = quickPick('nearest', look)!
      expect(pick.look.base).not.toBe(preset.id)
      expect(pick.diff).toEqual(diffAxes(look, pick.look))
      expect(pick.diff).toHaveLength(Math.min(...distances(look)))
    }
  })

  it('对每个预设，反差最大都取到最大距离', () => {
    for (const preset of catalog.presets) {
      const look = lookOf(preset)
      const pick = quickPick('farthest', look)!
      expect(pick.diff).toEqual(diffAxes(look, pick.look))
      expect(pick.diff).toHaveLength(Math.max(...distances(look)))
    }
  })

  it('动态读取目录：新增预设后立即参与最近与最远的挑选', () => {
    const origin = fakePreset('X-00', {})
    const near = fakePreset('X-01', { density: 'spacious' })
    const mid = fakePreset('X-02', { density: 'spacious', surface: 'paper' })
    const far = fakePreset('X-03', allChanged.dims)
    const small = withPresets([origin, mid])
    expect(quickPick('nearest', base, { cat: small })!.look.base).toBe('X-02')
    expect(quickPick('farthest', base, { cat: small })!.look.base).toBe('X-02')
    const grown = withPresets([origin, mid, far, near])
    expect(quickPick('nearest', base, { cat: grown })!.look.base).toBe('X-01')
    expect(quickPick('farthest', base, { cat: grown })!.look.base).toBe('X-03')
  })

  it('距离并列时避开其他格已有的预设，全部占用时仍保持最小距离', () => {
    const cat = withPresets([
      fakePreset('X-01', { density: 'spacious' }), fakePreset('X-02', { surface: 'paper' }), fakePreset('X-03', allChanged.dims)
    ])
    const [first, second] = cat.presets.map(lookOf)
    expect(quickPick('nearest', base, { cat })!.look.base).toBe('X-01')
    expect(quickPick('nearest', base, { cat, taken: [first] })!.look.base).toBe('X-02')
    expect(quickPick('nearest', base, { cat, taken: [first, second] })!.look.base).toBe('X-01')
  })

  it('同色板不同表面：有同色板预设就用预设，没有则只换表面且组合合法', () => {
    const seen = new Set<string>()
    for (const preset of catalog.presets) {
      const look = lookOf(preset)
      const pick = quickPick('same-palette', look, { modes: ['light', 'dark'] })!
      const siblings = catalog.presets.filter(p => p.dims.palette === look.dims.palette && p.dims.surface !== look.dims.surface)
      expect(pick.look.dims.palette).toBe(look.dims.palette)
      expect(pick.look.dims.surface).not.toBe(look.dims.surface)
      if (siblings.length) {
        expect(pick.fallback).toBeUndefined()
        expect(siblings.map(p => p.id)).toContain(pick.look.base)
      } else {
        expect(pick.fallback).toBe('surface-only')
        expect(pick.diff).toEqual(['surface'])
        expect(check(pick.look.dims, ['light', 'dark'])).toBeUndefined()
      }
      seen.add(pick.fallback ?? 'preset')
    }
    expect([...seen].sort()).toEqual(['preset', 'surface-only'])
  })

  it('没有其他表面可换时退到最近似预设，没有任何异于基准的预设时不返回结果', () => {
    const surface = catalog.dimensions.surface.filter(o => o.id === base.dims.surface)
    const cat: Catalog = {
      ...catalog, dimensions: { ...catalog.dimensions, surface }, presets: [fakePreset('X-00', {}), fakePreset('X-01', { density: 'spacious' })]
    }
    expect(quickPick('same-palette', base, { cat })).toMatchObject({ look: { base: 'X-01' }, fallback: 'nearest' })
    const lonely = { ...cat, presets: cat.presets.slice(0, 1) }
    for (const { id } of QUICK_PICKS) expect(quickPick(id, base, { cat: lonely })).toBeUndefined()
  })

  it('自定义基准同样可用，与基准四维相同的预设不会被选中', () => {
    const custom = change({ density: 'spacious' })
    for (const { id } of QUICK_PICKS) {
      const pick = quickPick(id, custom)!
      expect(sameDims(pick.look.dims, custom.dims)).toBe(false)
    }
    expect(quickPick('nearest', custom)!.diff).toHaveLength(Math.min(...distances(custom)))
  })
})

interface Control { children?: ReactNode; disabled?: boolean; onClick?: () => unknown; onChange?: (value: number) => void; label?: string }

function findProps(tree: ReactNode, match: (type: unknown, props: Control) => boolean): Control | undefined {
  for (const child of Children.toArray(tree)) {
    if (!isValidElement<Control>(child)) continue
    if (match(child.type, child.props)) return child.props
    const nested = findProps(child.props.children, match)
    if (nested) return nested
  }
}
const textOf = (node: ReactNode): string => Children.toArray(node).map(child =>
  isValidElement<Control>(child) ? textOf(child.props.children) : String(child)).join('')
const button = (label: string) => (tree: ReactNode) =>
  findProps(tree, (type, props) => type === 'button' && textOf(props.children).includes(label))!.onClick!()

// Node 下在同一 SSR 渲染周期依次触发真实处理器，让 React 应用状态更新。
function interact(partial: Partial<AppState>, events: ((tree: ReactNode) => unknown)[], mobile = false) {
  const patch = vi.fn<(p: Partial<AppState>) => void>()
  const state: AppState = { ...defaultState(), view: 'compare', ...partial }
  const queue = [...events]
  function Probe() {
    const tree = Compare({ state, actions: { patch } as unknown as Actions, mobile })
    queue.shift()?.(tree)
    return tree
  }
  const html = renderToStaticMarkup(createElement(Probe))
  expect(queue).toHaveLength(0)
  return { patch, html, state }
}

describe('智能挑选工具条', () => {
  it.each(QUICK_PICKS)('点击「$label」填入第 2 格，其余格不变并播报结果', ({ id, label }) => {
    const cells = [base, base, base, allChanged]
    const { patch, html, state } = interact({ grid: 2, cells }, [button(label)])
    const expected = quickPick(id, base, { modes: ['light'] })!
    expect(patch).toHaveBeenCalledTimes(1)
    const next = patch.mock.calls[0][0].cells!
    expect(next[1]).toEqual(expected.look)
    expect([next[0], next[2], next[3]]).toEqual([state.cells[0], state.cells[2], state.cells[3]])
    const status = html.match(/<p role="status" aria-live="polite"[^>]*>(.*?)<\/p>/)![1]
    expect(status).toContain('第 2 格已填入')
    expect(status).toContain(`相差 ${expected.diff.length} 维`)
  })

  it('四宫格可改填第 4 格，并避开其他可见格已有的并列预设', () => {
    const first = quickPick('farthest', base)!.look
    const { patch } = interact({ grid: 4, cells: [base, first, base, base] }, [
      tree => findProps(tree, (_, p) => p.label === '填入哪一格')!.onChange!(3),
      button('反差最大预设')
    ])
    const next = patch.mock.calls[0][0].cells!
    expect(next[1]).toBe(first)
    expect(next[3]).toEqual(quickPick('farthest', base, { taken: [first] })!.look)
    expect(next[3].base).not.toBe(first.base)
  })

  it('移动端只填第 2 格，不显示选格控件；已在格内的推荐带勾选状态', () => {
    const nearest = quickPick('nearest', base)!.look
    const html = render({ grid: 4, cells: [base, nearest, base, base] }, true)
    expect(html).not.toContain('aria-label="填入哪一格"')
    expect(html).toContain('role="group" aria-label="智能挑选对比项"')
    expect(html).toContain(`已在第 2 格：${lookTitle(nearest)}`)
    const { patch } = interact({ grid: 4, cells: [base, base, base, base] }, [button('最近似预设')], true)
    expect(patch.mock.calls[0][0].cells![1]).toEqual(nearest)
  })

  it('没有同色板预设时，按钮直接写明只换表面', () => {
    const lonely = catalog.presets.find(p => quickPick('same-palette', lookOf(p))!.fallback === 'surface-only')!
    const html = render({ grid: 2, cells: [lookOf(lonely), base] })
    expect(html).toContain('预设库没有同色板的其他表面')
    const surface = quickPick('same-palette', lookOf(lonely))!.look.dims.surface
    expect(html).toContain(`>仅换${catalog.dimensions.surface.find(o => o.id === surface)!.name}<`)
  })
})

const rowsOf = (md: string) => md.split('\n').filter(line => line.startsWith('|'))
  .map(line => line.slice(1, -1).split(/(?<!\\)\|/).map(cell => cell.trim()))

describe('Markdown 对比报告', () => {
  it('表头、分隔行与每格一行，列数一致并写明四维与模式', () => {
    const looks = catalog.presets.slice(0, 4).map(lookOf)
    const [head, rule, ...body] = rowsOf(formatCompareMarkdown(looks, 'dark'))
    expect(head).toEqual(['槽位', 'Preset', 'Palette', 'Surface', 'Density', 'Typography', 'Mode', '与基准的差异'])
    expect(rule.every(cell => cell === '---')).toBe(true)
    expect(body).toHaveLength(looks.length)
    body.forEach((row, i) => {
      expect(row).toHaveLength(head.length)
      expect(row[0]).toBe(`第 ${i + 1} 格`)
      expect(row[1]).toBe(lookTitle(looks[i]))
      AXES.forEach((axis, j) => expect(row[2 + j]).toContain('`' + looks[i].dims[axis] + '`'))
      expect(row[6]).toBe('深色')
    })
  })

  it('差异列与汇总都相对第 1 格，列出每一维的前后取值', () => {
    const md = formatCompareMarkdown([base, change({ palette: 'paper', density: 'spacious' }), allChanged, base], 'light')
    expect(rowsOf(md).slice(2).map(row => row.at(-1))).toEqual([
      '基准', '2/4：Palette、Density', '4/4：Palette、Surface、Density、Typography', '同基准'
    ])
    const summary = md.split('### 差异维度汇总')[1].split('\n').filter(line => line.startsWith('- '))
    expect(summary).toHaveLength(3)
    expect(summary[0]).toContain('相差 2 维')
    expect(summary[0]).toMatch(new RegExp('Palette `' + base.dims.palette + '`[^→]* → `paper`'))
    expect(summary[0]).toMatch(new RegExp('Density `' + base.dims.density + '`[^→]* → `spacious`'))
    expect(summary[0]).not.toContain('Surface `')
    expect(summary[2]).toContain('四维与基准一致')
  })

  it('标出自定义组合，并转义名称里的竖线与换行以免撑破表格', () => {
    expect(rowsOf(formatCompareMarkdown([base, change({ density: 'spacious' })], 'light'))[3][1]).toMatch(/^自定义：/)
    const odd = { ...fakePreset('X-01', {}), name: 'A|B\nC' }
    const rows = rowsOf(formatCompareMarkdown([lookOf(odd)], 'light', withPresets([odd])))
    expect(rows).toHaveLength(3)
    expect(rows[2]).toHaveLength(8)
    expect(rows[2][1]).toBe('X-01 A\\|B C')
  })

  it('没有任何格时返回空文本', () => {
    expect(formatCompareMarkdown([], 'light')).toBe('')
  })
})

describe('复制对比报告', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it.each([
    { name: '两宫格只含可见两格', partial: { grid: 2, mode: 'dark' }, mobile: false, count: 2, mode: 'dark' },
    { name: '四宫格含四格', partial: { grid: 4, mode: 'light' }, mobile: false, count: 4, mode: 'light' },
    { name: '移动端只含两格', partial: { grid: 4, mode: 'light' }, mobile: true, count: 2, mode: 'light' },
    { name: '分屏时与预览一致记为浅色', partial: { grid: 2, mode: 'dark', split: true }, mobile: false, count: 2, mode: 'light' }
  ] as const)('$name', async ({ partial, mobile, count, mode }) => {
    const writeText = vi.fn(async (_: string) => {})
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    let copy: (() => unknown) | undefined
    const { state } = interact(partial, [tree => {
      copy = (findProps(tree, type => type === CopyReportButton) as { onCopy?: () => unknown }).onCopy
    }], mobile)
    await copy!()
    expect(writeText).toHaveBeenCalledExactlyOnceWith(formatCompareMarkdown(state.cells.slice(0, count), mode))
  })

  it('成功与失败分别回报，失败不会误报为已复制', async () => {
    const done = vi.fn<(f: Feedback) => void>()
    vi.stubGlobal('navigator', { clipboard: { writeText: async () => {} } })
    await copyReport('报告', done)
    expect(done).toHaveBeenLastCalledWith({ kind: 'copy', ok: true, text: '已复制对比报告' })
    // 剪贴板被拒且没有 document 可用于兜底
    vi.stubGlobal('navigator', { clipboard: { writeText: async () => { throw new Error('denied') } } })
    await copyReport('报告', done)
    expect(done.mock.lastCall![0]).toMatchObject({ kind: 'copy', ok: false })
    expect(done.mock.lastCall![0].text).toContain('复制失败')
  })

  it('按钮随结果切换文案，快选反馈不影响复制按钮', () => {
    const html = (feedback: Feedback | null) =>
      renderToStaticMarkup(createElement(CopyReportButton, { feedback, onCopy: () => {} }))
    const idle = html(null)
    expect(idle.replace(/<[^>]+>/g, '')).toBe('复制对比报告（Markdown）')
    expect(html({ kind: 'copy', ok: true, text: '' })).toContain('>已复制<')
    expect(html({ kind: 'copy', ok: false, text: '' })).toContain('>复制失败<')
    expect(html({ kind: 'pick', ok: true, text: '' })).toBe(idle)
  })
})

it('Compare.tsx 过渡尊重减弱动态效果，且 verify-invariants 为 0 errors / 0 warnings', () => {
  const root = resolve(import.meta.dirname, '../..')
  const file = 'showroom/src/shell/Compare.tsx'
  const source = readFileSync(resolve(root, file), 'utf8')
  for (const line of source.split('\n').filter(l => /\btransition-/.test(l))) expect(line).toContain('motion-reduce:transition-none')
  const out = execFileSync(process.execPath,
    [resolve(root, 'scripts/verify-invariants.mjs'), '--target', root, '--files', file], { encoding: 'utf8' })
  expect(out).toMatch(/PASS · errors=0 warnings=0 files=1\b/)
})
