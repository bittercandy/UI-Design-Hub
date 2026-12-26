import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { Children, createElement, isValidElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AXES, catalog, lookOf, type Catalog, type Dims, type Look, type Preset } from '../src/lib/catalog'
import { kit } from '../src/lib/exporters'
import {
  SEMANTIC_SWATCHES,
  buildThemeSummary,
  formatAnalyticsJson,
  formatCssVariablesSnippet,
  formatTailwindThemeSnippet,
  rankNearestPresets,
  resolveThemeVars
} from '../src/lib/token-analytics'
import { defaultState } from '../src/lib/url'
import { TokenInspectorModal, trapModalFocus } from '../src/shell/TokenInspectorModal'
import { TopBar } from '../src/shell/TopBar'
import type { Actions } from '../src/shell/state'

const root = resolve(import.meta.dirname, '../..')
const TARGET_FILES = [
  'showroom/src/lib/token-analytics.ts',
  'showroom/src/shell/TokenInspectorModal.tsx',
  'showroom/src/shell/TopBar.tsx'
] as const

const basePreset = catalog.presets[0]
const baseLook = lookOf(basePreset)
const noop = () => {}

function makeCustomLook(overrides: Partial<Dims>, base = basePreset.id): Look {
  return { base, dims: { ...basePreset.dims, ...overrides } }
}

function pickDifferent(axis: (typeof AXES)[number], current: string): string {
  return catalog.dimensions[axis].find(item => item.id !== current)!.id
}

function findElementProps<T extends { children?: ReactNode }>(
  tree: ReactNode,
  predicate: (type: unknown, props: T) => boolean
): T | undefined {
  for (const child of Children.toArray(tree)) {
    if (!isValidElement<T>(child)) continue
    if (predicate(child.type, child.props)) return child.props
    const nested = findElementProps(child.props.children, predicate)
    if (nested) return nested
  }
}

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children)
  return ''
}

function modalFocusFixture() {
  const doc = Object.assign(new EventTarget(), { activeElement: null as FakeControl | null })
  class FakeControl {
    tabIndex = 0
    isConnected = true
    disabled = false
    visible = true
    matches() { return this.disabled }
    closest() { return null }
    getClientRects() { return this.visible ? [1] : [] }
    focus() {
      doc.activeElement = this
      doc.dispatchEvent(new Event('focusin'))
    }
  }
  vi.stubGlobal('HTMLElement', FakeControl)
  const trigger = new FakeControl()
  const closeBtn = new FakeControl()
  const tabBtn = new FakeControl()
  const presetBtn = new FakeControl()
  const controls = [closeBtn, tabBtn, presetBtn]
  const dialog = Object.assign(new FakeControl(), {
    ownerDocument: doc,
    querySelectorAll: () => controls,
    contains: (node: FakeControl) => node === dialog || controls.includes(node)
  })
  trigger.focus()
  const close = vi.fn(() => cleanup())
  const cleanup = trapModalFocus(dialog as unknown as HTMLElement, close)
  const press = (key: string, shiftKey = false) => {
    const event = Object.assign(new Event('keydown', { cancelable: true }), { key, shiftKey })
    doc.dispatchEvent(event)
    return event.defaultPrevented
  }
  return { doc, dialog, trigger, closeBtn, tabBtn, presetBtn, close, cleanup, press }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('rankNearestPresets — 4D Hamming 距离排序', () => {
  it('原厂预设精确匹配排第 1，距离为 0 且 4 轴全同', () => {
    const ranked = rankNearestPresets(baseLook)
    expect(ranked[0].preset.id).toBe(basePreset.id)
    expect(ranked[0].distance).toBe(0)
    expect(ranked[0].diffAxes).toEqual([])
    expect(ranked[0].sameAxes).toEqual([...AXES])
  })

  it('动态遍历 cat.presets 全库而非写死预设数量（验证缩减与扩展目录）', () => {
    expect(rankNearestPresets(baseLook)).toHaveLength(catalog.presets.length)

    const smallCat: Catalog = { ...catalog, presets: catalog.presets.slice(0, 3) }
    expect(rankNearestPresets(baseLook, smallCat)).toHaveLength(3)

    const extraPresets: Preset[] = Array.from({ length: 4 }, (_, index) => ({
      ...basePreset,
      id: `EXT-${index + 1}`,
      name: `扩展预设 ${index + 1}`
    }))
    const expandedCat: Catalog = { ...catalog, presets: [...catalog.presets, ...extraPresets] }
    expect(rankNearestPresets(baseLook, expandedCat)).toHaveLength(catalog.presets.length + 4)
  })

  it('距离单调非递减，diffAxes 与 sameAxes 互斥且并集覆盖全部四轴', () => {
    const ranked = rankNearestPresets(baseLook)
    for (let i = 0; i < ranked.length; i++) {
      const item = ranked[i]
      expect(item.distance).toBe(item.diffAxes.length)
      expect(item.diffAxes.length + item.sameAxes.length).toBe(4)
      expect(new Set([...item.diffAxes, ...item.sameAxes])).toEqual(new Set(AXES))
      if (i > 0) expect(item.distance).toBeGreaterThanOrEqual(ranked[i - 1].distance)
    }
  })

  it('自定义组合 1/2/3/4 维偏移计算精确 Hamming 距离', () => {
    const altDims: Dims = {
      palette: pickDifferent('palette', basePreset.dims.palette),
      surface: pickDifferent('surface', basePreset.dims.surface),
      density: pickDifferent('density', basePreset.dims.density),
      typography: pickDifferent('typography', basePreset.dims.typography)
    }
    const singleCat: Catalog = { ...catalog, presets: [basePreset] }

    const oneDiff = rankNearestPresets(makeCustomLook({ palette: altDims.palette }), singleCat)[0]
    expect(oneDiff.distance).toBe(1)
    expect(oneDiff.diffAxes).toEqual(['palette'])
    expect(oneDiff.sameAxes).toEqual(['surface', 'density', 'typography'])

    const twoDiff = rankNearestPresets(makeCustomLook({ palette: altDims.palette, surface: altDims.surface }), singleCat)[0]
    expect(twoDiff.distance).toBe(2)
    expect(twoDiff.diffAxes).toEqual(['palette', 'surface'])

    const threeDiff = rankNearestPresets(
      makeCustomLook({ palette: altDims.palette, surface: altDims.surface, density: altDims.density }),
      singleCat
    )[0]
    expect(threeDiff.distance).toBe(3)
    expect(threeDiff.diffAxes).toEqual(['palette', 'surface', 'density'])

    const fourDiff = rankNearestPresets({ base: basePreset.id, dims: altDims }, singleCat)[0]
    expect(fourDiff.distance).toBe(4)
    expect(fourDiff.diffAxes).toEqual([...AXES])
    expect(fourDiff.sameAxes).toEqual([])
  })

  it('相同距离时保持 cat.presets 原始顺序稳定排序', () => {
    const pA: Preset = { ...basePreset, id: 'TIE-A', dims: { ...basePreset.dims, palette: pickDifferent('palette', basePreset.dims.palette) } }
    const pB: Preset = { ...basePreset, id: 'TIE-B', dims: { ...basePreset.dims, surface: pickDifferent('surface', basePreset.dims.surface) } }
    const pC: Preset = { ...basePreset, id: 'TIE-C', dims: { ...basePreset.dims, density: pickDifferent('density', basePreset.dims.density) } }
    const tieCat: Catalog = { ...catalog, presets: [pC, pA, pB] }
    const ranked = rankNearestPresets(baseLook, tieCat)
    expect(ranked.map(item => item.preset.id)).toEqual(['TIE-C', 'TIE-A', 'TIE-B'])
    expect(ranked.every(item => item.distance === 1)).toBe(true)
  })

  it('limit 参数边界：正数截断、小数下取整、0/负数空数组、超大值返回全量', () => {
    expect(rankNearestPresets(baseLook, catalog, 5)).toHaveLength(5)
    expect(rankNearestPresets(baseLook, catalog, 2.9)).toHaveLength(2)
    expect(rankNearestPresets(baseLook, catalog, 0)).toEqual([])
    expect(rankNearestPresets(baseLook, catalog, -3)).toEqual([])
    expect(rankNearestPresets(baseLook, catalog, 999)).toHaveLength(catalog.presets.length)
  })

  it('空预设目录安全返回空数组且不抛错', () => {
    const emptyCat: Catalog = { ...catalog, presets: [] }
    expect(rankNearestPresets(baseLook, emptyCat)).toEqual([])
  })
})

describe('buildThemeSummary — 主题四维摘要', () => {
  it('原厂预设摘要：isCustom 为 false，差异轴为 0，四维均未改', () => {
    const summary = buildThemeSummary(baseLook, 'light')
    expect(summary.isCustom).toBe(false)
    expect(summary.diffFromBaseCount).toBe(0)
    expect(summary.diffFromBaseAxes).toEqual([])
    expect(summary.basePreset?.id).toBe(basePreset.id)
    expect(summary.dimensions.every(dim => !dim.changedFromBase)).toBe(true)
  })

  it('自定义组合摘要：精确统计偏离基准轴数并标记改动维度', () => {
    const customLook = makeCustomLook({
      surface: pickDifferent('surface', basePreset.dims.surface),
      typography: pickDifferent('typography', basePreset.dims.typography)
    })
    const summary = buildThemeSummary(customLook, 'dark')
    expect(summary.isCustom).toBe(true)
    expect(summary.diffFromBaseCount).toBe(2)
    expect(summary.diffFromBaseAxes).toEqual(['surface', 'typography'])
    expect(summary.dimensions.filter(d => d.changedFromBase).map(d => d.axis)).toEqual(['surface', 'typography'])
  })

  it('四维中文标签、英文标签、选项名与描述全部映射自 catalog.dimensions', () => {
    const summary = buildThemeSummary(baseLook, 'light')
    expect(summary.dimensions).toHaveLength(4)
    for (const dim of summary.dimensions) {
      const meta = catalog.dimensions[dim.axis].find(item => item.id === dim.value)!
      expect(dim.name).toBe(meta.name)
      expect(dim.description).toBe(meta.description)
      expect(dim.cnLabel.length).toBeGreaterThan(0)
      expect(dim.label.length).toBeGreaterThan(0)
    }
  })

  it('正确映射深浅色模式标签、全库预设总数与最近预设', () => {
    const light = buildThemeSummary(baseLook, 'light')
    const dark = buildThemeSummary(baseLook, 'dark')
    expect(light.modeLabel).toBe('浅色')
    expect(dark.modeLabel).toBe('深色')
    expect(light.totalPresets).toBe(catalog.presets.length)
    expect(light.nearest?.preset.id).toBe(basePreset.id)
  })

  it('未知基准 ID 与未知维值时优雅降级不抛错', () => {
    const unknownLook: Look = {
      base: 'NON-EXISTENT-99',
      dims: { palette: 'unknown-p', surface: 'unknown-s', density: 'unknown-d', typography: 'unknown-t' }
    }
    const summary = buildThemeSummary(unknownLook, 'light')
    expect(summary.basePreset).toBeNull()
    expect(summary.isCustom).toBe(true)
    expect(summary.diffFromBaseCount).toBe(4)
    expect(summary.dimensions.map(d => d.name)).toEqual(['unknown-p', 'unknown-s', 'unknown-d', 'unknown-t'])
  })
})

describe('三类代码片段与结构化 JSON 格式化', () => {
  it('formatCssVariablesSnippet 浅色模式生成 :root 块且变量值与 export-kit 一致', () => {
    const css = formatCssVariablesSnippet(baseLook, 'light')
    const vars = resolveThemeVars(baseLook, 'light')
    expect(css).toContain(':root {')
    expect(css).toContain(`--background: ${vars['--background']};`)
    expect(css).toContain(`--primary: ${vars['--primary']};`)
    expect(css).toContain(`--radius: ${vars['--radius']};`)
    expect(css).toContain(`--density-control-md: ${vars['--density-control-md']};`)
    expect(css).toContain(`--typo-body: ${vars['--typo-body']};`)
    expect(css.endsWith('\n')).toBe(true)
  })

  it('formatCssVariablesSnippet 深色模式生成 .dark 块且背景色不同于浅色模式', () => {
    const lightCss = formatCssVariablesSnippet(baseLook, 'light')
    const darkCss = formatCssVariablesSnippet(baseLook, 'dark')
    expect(darkCss).toContain('.dark {')
    expect(darkCss).not.toContain(':root {')
    expect(darkCss).not.toBe(lightCss)
    expect(darkCss).toContain(`--background: ${kit.sets.palette[baseLook.dims.palette].dark.vars['--background']};`)
  })

  it('formatCssVariablesSnippet 自定义组合准确反映替换后的表面与密度变量', () => {
    const altSurface = pickDifferent('surface', basePreset.dims.surface)
    const altDensity = pickDifferent('density', basePreset.dims.density)
    const customLook = makeCustomLook({ surface: altSurface, density: altDensity })
    const css = formatCssVariablesSnippet(customLook, 'light')
    expect(css).toContain(`--radius: ${kit.sets.surface[altSurface].vars['--radius']};`)
    expect(css).toContain(`--density-unit: ${kit.sets.density[altDensity].vars['--density-unit']};`)
  })

  it('formatTailwindThemeSnippet 输出合法的 Tailwind v4 @theme inline 映射', () => {
    const tw = formatTailwindThemeSnippet(baseLook, 'light')
    expect(tw).toContain('@theme inline {')
    expect(tw).toContain('--color-background: var(--background);')
    expect(tw).toContain('--color-primary: var(--primary);')
    expect(tw).toContain('--color-destructive: var(--destructive);')
    expect(tw).toContain('--radius-lg: var(--radius);')
    expect(tw).toContain('--spacing: var(--density-unit);')
    expect(tw).toContain('--font-sans: var(--typo-body);')
    expect(tw.trimEnd().endsWith('}')).toBe(true)
  })

  it('formatTailwindThemeSnippet 注释头反映当前模式与四维组合', () => {
    const tw = formatTailwindThemeSnippet(baseLook, 'dark')
    expect(tw).toContain('深色')
    for (const axis of AXES) expect(tw).toContain(baseLook.dims[axis])
  })

  it('formatAnalyticsJson 输出严格合法 JSON 且元数据、排行、令牌自洽', () => {
    const raw = formatAnalyticsJson(baseLook, 'dark')
    const parsed = JSON.parse(raw) as {
      meta: { basePreset: string; mode: string; isCustom: boolean; totalPresets: number }
      dims: Dims
      dimensions: Array<{ axis: string }>
      nearestPresets: Array<{ id: string; distance: number }>
      tokens: { palette: Record<string, string>; surface: Record<string, string> }
    }
    expect(parsed.meta.basePreset).toBe(basePreset.id)
    expect(parsed.meta.mode).toBe('dark')
    expect(parsed.meta.isCustom).toBe(false)
    expect(parsed.meta.totalPresets).toBe(catalog.presets.length)
    expect(parsed.dims).toEqual(baseLook.dims)
    expect(parsed.dimensions).toHaveLength(4)
    expect(parsed.nearestPresets[0]).toMatchObject({ id: basePreset.id, distance: 0 })
    expect(parsed.tokens.palette['--primary']).toBe(kit.sets.palette[baseLook.dims.palette].dark.vars['--primary'])
    expect(parsed.tokens.surface['--radius']).toBe(kit.sets.surface[baseLook.dims.surface].vars['--radius'])
  })

  it('全库所有预设的三类格式化输出均无 undefined/NaN 且 JSON 严格合法', () => {
    for (const preset of catalog.presets) {
      const look = lookOf(preset)
      for (const mode of ['light', 'dark'] as const) {
        const css = formatCssVariablesSnippet(look, mode)
        const tw = formatTailwindThemeSnippet(look, mode)
        const json = formatAnalyticsJson(look, mode)
        expect(css, `${preset.id}:${mode}:css`).not.toMatch(/undefined|NaN/)
        expect(tw, `${preset.id}:${mode}:tw`).not.toMatch(/undefined|NaN/)
        expect(json, `${preset.id}:${mode}:json`).not.toMatch(/undefined|NaN/)
        expect(() => JSON.parse(json), `${preset.id}:${mode}:parse`).not.toThrow()
      }
    }
  })
})

describe('TokenInspectorModal 渲染、交互与无障碍属性', () => {
  it('SSR 渲染完整无障碍弹窗属性与 aria-live 状态反馈区', () => {
    const html = renderToStaticMarkup(createElement(TokenInspectorModal, {
      look: baseLook,
      mode: 'light',
      onClose: noop,
      onSelectPreset: noop
    }))
    expect(html).toContain('role="dialog"')
    expect(html).toContain('aria-modal="true"')
    expect(html).toMatch(/aria-labelledby="[^"]+"/)
    expect(html).toMatch(/aria-describedby="[^"]+"/)
    expect(html).toContain('aria-label="关闭令牌分析（Esc）"')
    expect(html).toContain('role="status" aria-live="polite"')
  })

  it('实时语义色卡区挂载当前主题 data-* 属性，深色模式附带 dark 类且涵盖全部语义色卡', () => {
    const html = renderToStaticMarkup(createElement(TokenInspectorModal, {
      look: baseLook,
      mode: 'dark',
      onClose: noop,
      onSelectPreset: noop
    }))
    expect(html).toContain(`data-palette="${baseLook.dims.palette}"`)
    expect(html).toContain(`data-surface="${baseLook.dims.surface}"`)
    expect(html).toContain(`data-density="${baseLook.dims.density}"`)
    expect(html).toContain(`data-typography="${baseLook.dims.typography}"`)
    expect(html).toMatch(/data-palette="[^"]+"[^>]*class="[^"]*\bdark\b/)
    for (const swatch of SEMANTIC_SWATCHES) {
      expect(html, swatch.token).toContain(swatch.token)
      expect(html, swatch.label).toContain(swatch.label)
    }
  })

  it('最近似预设 4D 距离排行动态渲染 cat.presets 全量卡片（含自定义缩减目录）', () => {
    const fullHtml = renderToStaticMarkup(createElement(TokenInspectorModal, {
      look: baseLook,
      mode: 'light',
      onClose: noop,
      onSelectPreset: noop
    }))
    expect(fullHtml).toContain(`共 ${catalog.presets.length} 套`)
    for (const preset of catalog.presets) {
      expect(fullHtml, preset.id).toContain(preset.id)
    }

    const smallCat: Catalog = { ...catalog, presets: catalog.presets.slice(0, 4) }
    const smallHtml = renderToStaticMarkup(createElement(TokenInspectorModal, {
      look: baseLook,
      mode: 'light',
      cat: smallCat,
      onClose: noop,
      onSelectPreset: noop
    }))
    expect(smallHtml).toContain('共 4 套')
    expect(smallHtml).not.toContain(catalog.presets[5].id)
  })

  it('点击最近似预设卡片触发 onSelectPreset 回调并更新 aria-live 状态提示', () => {
    const onSelectPreset = vi.fn()
    const targetPreset = catalog.presets[1]
    let clicked = false
    function Probe() {
      const tree = TokenInspectorModal({
        look: baseLook,
        mode: 'light',
        onClose: noop,
        onSelectPreset
      })
      if (!clicked) {
        clicked = true
        const btn = findElementProps<{ onClick?: () => void; children?: ReactNode }>(
          tree,
          (type, props) => type === 'button' && textOf(props.children).includes(targetPreset.id)
        )
        expect(btn).toBeDefined()
        btn!.onClick!()
      }
      return tree
    }
    const html = renderToStaticMarkup(createElement(Probe))
    expect(onSelectPreset).toHaveBeenCalledTimes(1)
    expect(onSelectPreset).toHaveBeenCalledWith(targetPreset.id)
    expect(html).toContain(`已切换至预设 ${targetPreset.id} ${targetPreset.name}`)
  })

  it('三页签符合 WAI-ARIA tablist/tab/tabpanel 规范，切换 initialTab 渲染对应代码格式', () => {
    const cssHtml = renderToStaticMarkup(createElement(TokenInspectorModal, {
      look: baseLook, mode: 'light', onClose: noop, onSelectPreset: noop, initialTab: 'css'
    }))
    expect(cssHtml).toContain('role="tablist"')
    expect(cssHtml.match(/role="tab"/g)).toHaveLength(3)
    expect(cssHtml).toContain('role="tabpanel"')
    expect(cssHtml).toContain(':root {')
    expect(cssHtml).toContain('复制 CSS 变量')

    const twHtml = renderToStaticMarkup(createElement(TokenInspectorModal, {
      look: baseLook, mode: 'light', onClose: noop, onSelectPreset: noop, initialTab: 'tailwind'
    }))
    expect(twHtml).toContain('@theme inline {')
    expect(twHtml).toContain('复制 Tailwind @theme')

    const jsonHtml = renderToStaticMarkup(createElement(TokenInspectorModal, {
      look: baseLook, mode: 'light', onClose: noop, onSelectPreset: noop, initialTab: 'json'
    }))
    expect(jsonHtml).toContain('&quot;nearestPresets&quot;')
    expect(jsonHtml).toContain('复制 JSON')
  })

  it('点击复制按钮调用 clipboard 写入当前代码片段', async () => {
    const writeText = vi.fn(async () => {})
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    let copyHandler: (() => Promise<void> | void) | undefined
    function Probe() {
      const tree = TokenInspectorModal({
        look: baseLook,
        mode: 'light',
        onClose: noop,
        onSelectPreset: noop,
        initialTab: 'tailwind'
      })
      const btn = findElementProps<{ onClick?: () => Promise<void> | void; children?: ReactNode }>(
        tree,
        (type, props) => type === 'button' && textOf(props.children).includes('复制 Tailwind @theme')
      )
      copyHandler = btn?.onClick
      return tree
    }
    renderToStaticMarkup(createElement(Probe))
    expect(copyHandler).toBeDefined()
    await copyHandler!()
    expect(writeText).toHaveBeenCalledTimes(1)
    expect(writeText).toHaveBeenCalledWith(formatTailwindThemeSnippet(baseLook, 'light'))
  })

  it('trapModalFocus 打开自动聚焦，Tab/Shift+Tab 双向闭环并拦截外部抢焦', () => {
    const { doc, closeBtn, tabBtn, presetBtn, trigger, press, cleanup } = modalFocusFixture()
    expect(doc.activeElement).toBe(closeBtn)
    expect(press('Tab')).toBe(true)
    expect(doc.activeElement).toBe(tabBtn)
    expect(press('Tab')).toBe(true)
    expect(doc.activeElement).toBe(presetBtn)
    expect(press('Tab')).toBe(true)
    expect(doc.activeElement).toBe(closeBtn)
    expect(press('Tab', true)).toBe(true)
    expect(doc.activeElement).toBe(presetBtn)
    trigger.focus()
    expect(doc.activeElement).toBe(closeBtn)
    cleanup()
  })

  it('trapModalFocus 按 Escape 关闭并还焦至触发按钮，卸载后解除监听', () => {
    const { doc, trigger, close, press } = modalFocusFixture()
    expect(press('Enter')).toBe(false)
    expect(press('Escape')).toBe(true)
    expect(close).toHaveBeenCalledTimes(1)
    expect(doc.activeElement).toBe(trigger)
    expect(press('Escape')).toBe(false)
    expect(press('Tab')).toBe(false)
  })
})

describe('TopBar 接线与静态门禁验收', () => {
  it('TopBar 保留既有导航按钮并新增「令牌分析」触发按钮，点击后挂载 TokenInspectorModal', () => {
    const state = defaultState()
    const actions = {
      patch: vi.fn(),
      selectPreset: vi.fn(),
      stepPreset: vi.fn(),
      setDim: vi.fn(),
      setLook: vi.fn(),
      random: vi.fn(),
      toggleMode: vi.fn(),
      cycleViewport: vi.fn(),
      toggleView: vi.fn()
    } as unknown as Actions

    const closedHtml = renderToStaticMarkup(createElement(TopBar, {
      state,
      actions,
      panelOpen: true,
      onTogglePanel: noop
    }))
    for (const label of ['主页', '样板', '对比', '盲选', '实验室', '令牌分析', '导出']) {
      expect(closedHtml, label).toContain(label)
    }
    expect(closedHtml).toContain('aria-haspopup="dialog"')
    expect(closedHtml).not.toContain('role="dialog"')

    let clicked = false
    function OpenProbe() {
      const tree = TopBar({ state, actions, panelOpen: true, onTogglePanel: noop })
      if (!clicked) {
        clicked = true
        const trigger = findElementProps<{ onClick?: () => void; title?: string; children?: ReactNode }>(
          tree,
          (_, props) => typeof props.onClick === 'function' && props.title === '实时令牌分析'
        )
        expect(trigger).toBeDefined()
        trigger!.onClick!()
      }
      return tree
    }
    const openHtml = renderToStaticMarkup(createElement(OpenProbe))
    expect(openHtml).toContain('role="dialog"')
    expect(openHtml).toContain('aria-modal="true"')
    expect(openHtml).toContain('实时令牌分析')
  })

  it('token-analytics 零 DOM 依赖、弹窗尊重 prefers-reduced-motion 且 verify-invariants 0 errors / 0 warnings', () => {
    const analyticsSrc = readFileSync(join(root, 'showroom/src/lib/token-analytics.ts'), 'utf8')
    expect(analyticsSrc).not.toMatch(/\b(?:window|document|localStorage|sessionStorage|HTMLElement)\b/)

    const modalSrc = readFileSync(join(root, 'showroom/src/shell/TokenInspectorModal.tsx'), 'utf8')
    expect(modalSrc).toContain('motion-reduce:transition-none')
    expect(modalSrc).not.toMatch(/\banimate-(?!none\b)/)

    const out = execFileSync(
      process.execPath,
      ['scripts/verify-invariants.mjs', '--target', '.', '--files', TARGET_FILES.join(',')],
      { cwd: root, encoding: 'utf8' }
    )
    expect(out).toContain('errors=0 warnings=0')
  })
})
