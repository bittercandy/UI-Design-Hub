import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { Children, createElement, isValidElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { catalog, lookOf, option, type Look } from '../src/lib/catalog'
import {
  GLOBAL_ANTI_PATTERNS,
  formatPreflightBrief,
  getTasteContract
} from '../src/lib/taste-contracts'
import { TasteContractPanel, type TasteContractPanelProps } from '../src/shell/TasteContractPanel'
import { TokenInspectorModal, type TokenInspectorModalProps } from '../src/shell/TokenInspectorModal'

const root = resolve(import.meta.dirname, '../..')
const TARGET_FILES = [
  'showroom/src/lib/taste-contracts.ts',
  'showroom/src/shell/TasteContractPanel.tsx',
  'showroom/src/shell/TokenInspectorModal.tsx'
] as const
const registry = JSON.parse(readFileSync(join(root, 'registry/taste-contracts.json'), 'utf8')) as {
  globalAntiPatterns: { id: string; rule: string }[]
  preflightPrompt: string[]
  presets: Record<string, unknown>
}
const presetIds = catalog.presets.map(preset => preset.id)
const basePreset = catalog.presets[0]
const noop = () => {}

interface NodeProps {
  children?: ReactNode
  onClick?: () => Promise<void> | void
  onChange?: (value: string) => void
  label?: string
}

function findProps(tree: ReactNode, predicate: (type: unknown, props: NodeProps) => boolean): NodeProps | undefined {
  for (const child of Children.toArray(tree)) {
    if (!isValidElement<NodeProps>(child)) continue
    if (predicate(child.type, child.props)) return child.props
    const nested = findProps(child.props.children, predicate)
    if (nested) return nested
  }
}

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children)
  return ''
}

const escapeHtml = (text: string) => text
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#x27;')

const renderPanel = (props: Partial<TasteContractPanelProps> = {}) => renderToStaticMarkup(
  createElement(TasteContractPanel, { presetId: basePreset.id, onAnnounce: noop, ...props })
)
const renderModal = (props: Partial<TokenInspectorModalProps> = {}) => renderToStaticMarkup(
  createElement(TokenInspectorModal, {
    look: lookOf(basePreset), mode: 'light', onClose: noop, onSelectPreset: noop, ...props
  })
)

/** 渲染一次面板并取出指定按钮的 onClick */
function panelButton(label: string, onAnnounce: (message: string) => void = noop) {
  let handler: NodeProps['onClick']
  function Probe() {
    const tree = TasteContractPanel({ presetId: basePreset.id, onAnnounce })
    handler = findProps(tree, (type, props) => type === 'button' && textOf(props.children).includes(label))?.onClick
    return tree
  }
  renderToStaticMarkup(createElement(Probe))
  expect(handler, label).toBeDefined()
  return handler!
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('taste-contracts 数据层', () => {
  it('契约与目录的 20 套预设一一对应', () => {
    expect(presetIds).toHaveLength(20)
    expect(Object.keys(registry.presets).sort()).toEqual([...presetIds].sort())
  })

  it.each(presetIds)('%s 查到的契约与注册表一致且密度取值可在目录中解析', id => {
    const contract = getTasteContract(id)
    expect(contract).toEqual(registry.presets[id])
    expect(option('density', contract!.densityRhythm.level)).toBeDefined()
  })

  it('未登记的 ID 与原型链属性名都返回 null', () => {
    for (const id of ['', 'NOPE-99', 'gov-01', 'constructor', '__proto__', 'toString']) {
      expect(getTasteContract(id), id).toBeNull()
      expect(formatPreflightBrief(id), id).toBeNull()
    }
  })
})

describe('formatPreflightBrief 四行定调', () => {
  it.each(catalog.presets)('$id 恰好 4 行，标签与注册表模板一致，内容取自自身契约', preset => {
    const brief = formatPreflightBrief(preset.id)!
    const contract = getTasteContract(preset.id)!
    const lines = brief.split('\n')
    expect(lines).toHaveLength(4)
    lines.forEach((line, index) => {
      expect(line.startsWith(`${registry.preflightPrompt[index].split('：')[0]}：`)).toBe(true)
    })

    expect(lines[0]).toContain('bg-background')
    expect(lines[0]).toContain(`${preset.id} ${preset.name}`)
    expect(lines[0]).toContain(preset.dims.palette)
    expect(lines[1]).toContain(String(contract.typeAndContrastAnchors.l1Scale))
    expect(lines[1]).toContain(String(contract.typeAndContrastAnchors.bodyScale))
    expect(lines[1]).toContain(`${contract.typeAndContrastAnchors.minContrastAA}:1`)
    expect(lines[2]).toContain(contract.densityRhythm.singleScreenFocus)
    for (const rule of contract.antiPatterns) expect(lines[3]).toContain(rule)

    const max = contract.typeAndContrastAnchors.maxShowpiecePerPage
    expect(lines[3]).toContain(max === 0 ? '不使用 Showpiece 特效' : `最多 ${max} 项`)
    expect(brief).not.toMatch(/undefined|null|NaN|\[object|。。/)
  })

  it('20 套预设的定调互不相同', () => {
    expect(new Set(presetIds.map(formatPreflightBrief)).size).toBe(presetIds.length)
  })
})

describe('TasteContractPanel 渲染', () => {
  it.each(catalog.presets)('$id 展示场景、节奏、字号对比度锚点与禁忌', preset => {
    const contract = getTasteContract(preset.id)!
    const html = renderPanel({ presetId: preset.id })
    const texts = [
      preset.name,
      contract.densityRhythm.singleScreenFocus,
      option('density', contract.densityRhythm.level)!.name,
      String(contract.typeAndContrastAnchors.l1Scale),
      String(contract.typeAndContrastAnchors.bodyScale),
      ...contract.suitableScenes,
      ...contract.unsuitableScenes,
      ...contract.antiPatterns
    ]
    for (const text of texts) expect(html, text).toContain(escapeHtml(text))
    expect(html).toContain(`不低于 ${contract.typeAndContrastAnchors.minContrastAA}:1`)
    // 枚举值必须译成中文，不把注册表原始值漏到界面
    expect(html).not.toMatch(/>(?:ops|editor|showcase|tight|balanced|generous|compact|comfortable|spacious)</)
  })

  it('适合与不适合除颜色外还有文字标题和不同图标', () => {
    const html = renderPanel()
    const contract = getTasteContract(basePreset.id)!
    const [, suitable, unsuitable] = html.match(/>适合<\/h4>(.*?)<\/section>.*?>不适合<\/h4>(.*?)<\/section>/s)!
    expect(suitable.match(/lucide-check[^>]*text-success/g)).toHaveLength(contract.suitableScenes.length)
    expect(unsuitable.match(/lucide-x[^>]*text-destructive/g)).toHaveLength(contract.unsuitableScenes.length)
    expect(suitable).not.toContain('text-destructive')
    expect(unsuitable).not.toContain('text-success')
  })

  it('全局禁忌默认收起，展开后完整显示', () => {
    expect(GLOBAL_ANTI_PATTERNS).toEqual(registry.globalAntiPatterns)
    const closed = renderPanel()
    const controls = closed.match(/aria-expanded="false" aria-controls="([^"]+)"/)
    expect(controls).not.toBeNull()
    expect(closed).toMatch(new RegExp(`<ul id="${controls![1]}" hidden=""`))
    // 弹窗焦点陷阱不识别 summary，折叠必须用 button
    expect(closed).not.toContain('<summary')

    let toggled = false
    function Probe() {
      const tree = TasteContractPanel({ presetId: basePreset.id, onAnnounce: noop })
      if (!toggled) {
        toggled = true
        findProps(tree, (type, props) => type === 'button' && textOf(props.children).includes('条禁忌'))!.onClick!()
      }
      return tree
    }
    const open = renderToStaticMarkup(createElement(Probe))
    expect(open).toContain('aria-expanded="true"')
    expect(open).not.toContain('hidden=""')
    for (const item of registry.globalAntiPatterns) expect(open).toContain(escapeHtml(item.rule))
  })

  it('自定义组合注明契约以基准预设为准，原厂预设不显示', () => {
    expect(renderPanel({ diffFromBase: 2 })).toContain('当前组合改了 2 个维度')
    expect(renderPanel()).not.toContain('当前组合改了')
  })

  it('没有契约的预设给出空状态，不显示复制按钮', () => {
    const html = renderPanel({ presetId: 'NOPE-99' })
    expect(html).toContain('NOPE-99 还没有审美契约')
    expect(html).not.toContain('<button')
  })
})

describe('复制 4 行定调', () => {
  it('写入剪贴板的内容与 formatPreflightBrief 完全一致并播报成功', async () => {
    const writeText = vi.fn(async (_text: string) => {})
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const onAnnounce = vi.fn()
    await panelButton('复制 4 行定调', onAnnounce)()
    expect(writeText).toHaveBeenCalledExactlyOnceWith(formatPreflightBrief(basePreset.id))
    expect(onAnnounce).toHaveBeenCalledExactlyOnceWith(`已复制 ${basePreset.id} 的 4 行定调`)
  })

  it('剪贴板与降级方案都失败时播报失败，不误报成功', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: async () => { throw new Error('denied') } } })
    vi.stubGlobal('document', {
      createElement: () => ({ style: {}, select: noop, remove: noop }),
      body: { append: noop },
      execCommand: () => false
    })
    const onAnnounce = vi.fn()
    await panelButton('复制 4 行定调', onAnnounce)()
    expect(onAnnounce).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('复制失败'))
  })
})

describe('TokenInspectorModal 集成', () => {
  it('默认仍为令牌视图，切换器同时提供审美契约', () => {
    const html = renderModal()
    expect(html).toContain('aria-label="分析视图"')
    expect(html).toMatch(/aria-checked="true"[^>]*>令牌</)
    expect(html).toMatch(/aria-checked="false"[^>]*>审美契约</)
    expect(html).toContain('当前主题语义色板')
    expect(html).not.toContain('复制 4 行定调')
  })

  it('契约视图替换令牌内容，且整屏只有 1 个 primary 按钮和 1 个播报区', () => {
    const html = renderModal({ initialView: 'contract' })
    expect(html).toContain(escapeHtml(getTasteContract(basePreset.id)!.densityRhythm.singleScreenFocus))
    expect(html).not.toContain('当前主题语义色板')
    expect(html.match(/<button[^>]*\bbg-primary\b/g)).toHaveLength(1)
    expect(html.match(/role="status"/g)).toHaveLength(1)
  })

  it('操作切换器后进入契约视图', () => {
    let switched = false
    function Probe() {
      const tree = TokenInspectorModal({
        look: lookOf(basePreset), mode: 'light', onClose: noop, onSelectPreset: noop
      })
      if (!switched) {
        switched = true
        findProps(tree, (_, props) => props.label === '分析视图')!.onChange!('contract')
      }
      return tree
    }
    expect(renderToStaticMarkup(createElement(Probe))).toContain('复制 4 行定调')
  })

  it('契约跟随当前基准预设，自定义组合传入偏离维数', () => {
    const target = catalog.presets[4]
    const palette = catalog.dimensions.palette.find(item => item.id !== target.dims.palette)!.id
    const look: Look = { base: target.id, dims: { ...target.dims, palette } }
    const html = renderModal({ look, initialView: 'contract' })
    expect(html).toContain(escapeHtml(getTasteContract(target.id)!.densityRhythm.singleScreenFocus))
    expect(html).toContain('当前组合改了 1 个维度')
  })
})

describe('静态门禁', () => {
  it('新文件无裸色、dark: 颜色类、内联样式与 Emoji，图标只来自 lucide-react', () => {
    for (const file of TARGET_FILES.slice(0, 2)) {
      const src = readFileSync(join(root, file), 'utf8')
      expect(src, file).not.toMatch(/\bdark:|style=|#[0-9a-f]{6}\b|\b(?:rgb|hsl|oklch)a?\(/i)
      expect(src, file).not.toMatch(/\p{Extended_Pictographic}/u)
      expect(src, file).not.toContain('<svg')
    }
  })

  it('verify-invariants 0 errors / 0 warnings', () => {
    const out = execFileSync(
      process.execPath,
      ['scripts/verify-invariants.mjs', '--target', '.', '--files', TARGET_FILES.join(',')],
      { cwd: root, encoding: 'utf8' }
    )
    expect(out).toContain('errors=0 warnings=0')
  })
})
