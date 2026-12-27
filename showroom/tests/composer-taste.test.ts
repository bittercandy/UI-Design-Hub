import { Children, createElement, isValidElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SelectionContext } from '../src/components/ExportDrawer'
import { catalog } from '../src/lib/catalog'
import { COMPOSER_TEMPLATES, evaluateComposerTaste } from '../src/lib/composer'
import { kit } from '../src/lib/exporters'
import { getTasteContract } from '../src/lib/taste-contracts'
import { decodeState } from '../src/lib/url'
import SectionComposerView, { COMPOSER_KEY } from '../src/shell/SectionComposerView'
import type { Actions } from '../src/shell/state'

const hero = 'block-hero-cta'
const feature = 'block-feature-bento'
const landing = [hero, feature, 'block-testimonial-wall']
const effects = ['spotlight-card', 'shimmer-button']

describe('拼装审美评估', () => {
  it('完整官网模板与创意预设契合，未知 ID 不参与计分', () => {
    const blocks = COMPOSER_TEMPLATES[0].blockIds
    const result = evaluateComposerTaste('CRE-09', blocks)
    expect(result).toMatchObject({ score: 100, warnings: [], densityStatus: '适中', showpieceCount: 0, maxShowpiecePerPage: 2 })
    expect(evaluateComposerTaste('CRE-09', [...blocks, 'unknown', 'button-group'])).toEqual(result)
  })

  it('按注册表 tier 计数，恰好达上限不扣分，超配不改变密度', () => {
    const atLimit = evaluateComposerTaste('CRE-10', [...landing, effects[0]])
    const over = evaluateComposerTaste('CRE-10', [...landing, ...effects])
    expect(atLimit).toMatchObject({ score: 100, showpieceCount: 1, maxShowpiecePerPage: 1, warnings: [] })
    expect(over.showpieceCount).toBe(2)
    expect(over.score).toBeLessThan(atLimit.score)
    expect(over.warnings.join()).toContain('Showpiece 超限（2/1）')
    expect(over.densityStatus).toBe('适中')
    expect(evaluateComposerTaste('GOV-01', ['block-dashboard-kpi', effects[0]]).warnings.join()).toContain('1/0')
  })

  it('合并不同 Hero 变体，重复 Auth 单独提醒，重度重复分数不为负', () => {
    const auth = 'block-auth-card'
    const result = evaluateComposerTaste('CRE-09', [hero, 'block-bento-hero-showcase', auth, auth])
    expect(result.warnings).toEqual([expect.stringContaining('Hero 区块重复'), expect.stringContaining('Auth 区块重复')])
    expect(result.score).toBeLessThan(100)
    expect(evaluateComposerTaste('CRE-09', Array(40).fill(hero)).score).toBe(0)
  })

  it('密度随预设改变，空画布及只有导航与空态时提示补充重心', () => {
    expect(evaluateComposerTaste('DESK-07', [])).toMatchObject({ score: 0, densityStatus: '过稀' })
    const shell = evaluateComposerTaste('PRO-02', ['block-app-shell', 'block-empty-error'])
    expect(shell.warnings.join()).toContain('缺少核心内容重心')
    expect(shell.densityStatus).toBe('过稀')
    const dashboard = COMPOSER_TEMPLATES[2].blockIds
    expect(evaluateComposerTaste('GOV-01', dashboard).densityStatus).toBe('适中')
    const mismatch = evaluateComposerTaste('CRE-10', dashboard)
    expect(mismatch.densityStatus).toBe('过密')
    expect(mismatch.warnings.join()).toContain(getTasteContract('CRE-10')!.unsuitableScenes[0])
    expect(evaluateComposerTaste('PRO-02', landing).warnings.join()).toContain('产品官网')
  })

  it('全部预设的两种模式都生成四行 Markdown，色值、节奏与契约一致', () => {
    for (const preset of catalog.presets) {
      const contract = getTasteContract(preset.id)!
      for (const mode of catalog.modes) {
        const colors = kit.sets.palette[preset.dims.palette][mode].vars
        const result = evaluateComposerTaste(preset.id, landing, mode)
        const lines = result.preflightBrief.split('\n')
        expect(lines).toHaveLength(4)
        lines.forEach((line, i) => expect(line.startsWith(`${i + 1}. `)).toBe(true))
        expect(lines[0]).toContain(colors['--background'])
        expect(lines[0]).toContain(colors['--brand'])
        expect(lines[1]).toContain(contract.densityRhythm.level)
        expect(lines[1]).toContain(contract.densityRhythm.whitespace)
        expect(lines[2]).toContain('首屏行动区')
        expect(lines[3]).toContain('砍掉的装饰')
        expect(result.maxShowpiecePerPage).toBe(contract.typeAndContrastAnchors.maxShowpiecePerPage)
      }
    }
  })

  it('首屏焦点跳过导航，跟随区块顺序', () => {
    const result = evaluateComposerTaste('CRE-09', ['block-app-shell', feature, hero])
    expect(result.preflightBrief.split('\n')[2]).toContain('Bento 特性矩阵')
  })
})

const noop = () => {}
type Button = { children?: ReactNode; onClick?: () => void | Promise<void> }

function findButton(tree: ReactNode, label: string): Button['onClick'] {
  for (const child of Children.toArray(tree)) {
    if (!isValidElement<Button>(child)) continue
    if (child.type === 'button' && Children.toArray(child.props.children).includes(label)) return child.props.onClick
    const match = findButton(child.props.children, label)
    if (match) return match
  }
}

// 与契约面板测试相同，在 SSR 中取出真实按钮的处理器，不引入 DOM 模拟依赖。
function renderGuard(expand = false) {
  vi.stubGlobal('localStorage', { getItem: (key: string) => key === COMPOSER_KEY ? JSON.stringify({ blocks: landing }) : null })
  const state = decodeState('?view=composer&preset=CRE-10&mode=dark')
  let copy: Button['onClick']
  function Probe() {
    const tree = SectionComposerView({ state, actions: new Proxy({}, { get: () => noop }) as Actions, onExport: noop, onOpenMenu: noop })
    copy = findButton(tree, '复制 4 行定调')
    if (expand) {
      expand = false
      findButton(tree, ' 条提醒')!()
    }
    return tree
  }
  const value = { ids: [hero, ...effects], toggle: noop, clear: noop }
  const html = renderToStaticMarkup(createElement(SelectionContext, { value }, createElement(Probe)))
  return { html, copy: copy! }
}

afterEach(() => vi.unstubAllGlobals())

describe('SectionComposerView 审美护栏', () => {
  it('渲染计分与清单组件超配，不重复计算已同步的 Hero，点击后展开告警', () => {
    const { html } = renderGuard()
    expect(html).toContain('aria-label="审美护栏"')
    expect(html).toContain('契合度 75 分')
    expect(html).toContain('Showpiece 2/1 超限')
    expect(html).toContain('1 条提醒')
    expect(html).toContain('id="composer-warnings" hidden=""')
    const open = renderGuard(true).html
    expect(open).toContain('aria-expanded="true" aria-controls="composer-warnings"')
    expect(open).toContain('id="composer-warnings"><li>Showpiece 超限')
  })

  it('点击复制写入当前深色预设、画布顺序和已选特效的四行定调', async () => {
    const writeText = vi.fn(async (_text: string) => {})
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    await renderGuard().copy()
    expect(writeText).toHaveBeenCalledExactlyOnceWith(evaluateComposerTaste('CRE-10', [...landing, ...effects], 'dark').preflightBrief)
  })
})
