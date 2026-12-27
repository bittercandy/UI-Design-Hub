import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { Children, createElement, isValidElement, useReducer, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import schema from '../../schemas/components-registry.v1.schema.json'
import registry from '../../registry/token-registry.json'
import catalog from '../src/generated/catalog.json'
import { wave6ClassicDataComponents as demos, wave6ClassicDataMetadata as metadata } from '../src/components-kit/wave6-classic-data'

const ids = [
  'classic-virtual-list-window', 'classic-column-visibility-table', 'classic-split-pane-drawer',
  'classic-filter-chips-bar', 'classic-stat-sparkline-grid', 'classic-step-form-footer',
  'classic-inline-diff-badge', 'classic-empty-filtered-banner',
]
const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave6-classic-data'
const registered = new Map(registry.tokens.map(t => [t.css, t.path]))
const spec = schema.properties.items.items

describe('Wave 6 数据与布局契约', () => {
  it('精确导出八项，使用全部二十套预设', () => {
    expect(Object.keys(demos)).toEqual(ids)
    expect(metadata.map(item => item.id)).toEqual(ids)
    expect(new Set(catalog.presets.map(p => p.id)).size).toBe(20)
  })

  it.each(ids)('%s 元数据、代码片段与注册表 v1 对齐', id => {
    const item = metadata.find(m => m.id === id)!
    expect(Object.keys(JSON.parse(JSON.stringify(item))).sort()).toEqual([...spec.required].sort())
    expect(item).toMatchObject({ kind: 'component', category: 'classic-core', tier: 'standard', showpiece: false })
    expect(item.id).toMatch(new RegExp(spec.properties.id.pattern))
    expect(item.name).toMatch(/\S/)
    expect(item.a11y.keyboard).toContain('Tab')
    expect(item.a11y.reducedMotion).toContain('减少动态效果')
    expect(item.compatiblePresets).toEqual(catalog.presets.map(p => p.id))
    expect(new Set(item.tokensUsed).size).toBe(item.tokensUsed.length)
    for (const path of item.tokensUsed) expect(registry.tokens.some(t => t.path === path)).toBe(true)
    expect(demos[id]).toEqual({ id, Demo: expect.any(Function), codeSnippet: item.snippet })
    expect(item.snippet).toMatch(/^<.+var\(--/)
    for (const [, css] of item.snippet.matchAll(/var\((--[\w-]+)\)/g)) {
      expect(item.tokensUsed).toContain(registered.get(css))
    }
  })

  it.each(ids)('%s 双实例独立 SSR，无 main，所有控制目标存在', id => {
    const { Demo } = demos[id]
    const html = renderToStaticMarkup(createElement('div', null, createElement(Demo), createElement(Demo)))
    expect(html.match(/<section class="w6-data"/g)).toHaveLength(2)
    expect(html).not.toMatch(/<main\b/i)
    const targets = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1])
    expect(new Set(targets).size).toBe(targets.length)
    for (const [, target] of html.matchAll(/aria-controls="([^"]+)"/g)) expect(targets).toContain(target)
  })

  it('全目录仅使用已登记的语义变量，动效按偏好开启', () => {
    const files = readdirSync(resolve(root, dir)).filter(f => /\.(tsx?|css)$/.test(f)).map(f => dir + '/' + f)
    const result = execFileSync(process.execPath, ['scripts/verify-invariants.mjs', '--target', '.',
      '--files', files.join(','), '--json'], { cwd: root, encoding: 'utf8' })
    expect(JSON.parse(result).summary).toMatchObject({ filesScanned: files.length, errors: 0, warnings: 0 })
    const source = files.map(file => readFileSync(resolve(root, file), 'utf8')).join('\n')
    expect(source).not.toMatch(/#[a-f\d]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(|<main\b/i)
    for (const [, css] of source.matchAll(/var\((--[\w-]+)\)/g)) expect(registered.get(css)).toMatch(/^semantic\./)
    const [base, motion] = readFileSync(resolve(root, dir, 'wave6-classic-data.css'), 'utf8')
      .split('@media (prefers-reduced-motion: no-preference)')
    expect(base).toContain(':focus-visible')
    expect(base).not.toMatch(/(?:transition|animation):/)
    expect(motion).toContain('animation:')
  })
})

// 沿用 Wave 5 的 SSR 探针。每次重渲染从当前树取回真实处理函数，避免沿用旧闭包。
type NodeProps = {
  children?: ReactNode, 'aria-label'?: string, type?: string, disabled?: boolean, checked?: boolean,
  onClick?: () => void,
  onChange?: (e: { currentTarget: { value: string } }) => void,
  onScroll?: (e: { currentTarget: { scrollTop: number, clientHeight: number } }) => void,
  onKeyDown?: (e: { key: string, target?: unknown, preventDefault: () => void, stopPropagation: () => void }) => void,
  ref?: { current: unknown } | ((node: unknown) => void),
}
function nodes(tree: ReactNode): NodeProps[] {
  return Children.toArray(tree).flatMap(el => isValidElement<NodeProps>(el)
    ? [el.props, ...nodes(el.props.children)] : [])
}
function text(tree: ReactNode): string {
  return Children.toArray(tree).map(el => isValidElement<NodeProps>(el) ? text(el.props.children) : String(el)).join('')
}
type Step = (controls: NodeProps[]) => void
function run(id: string, ...steps: Step[]) {
  const { Demo } = demos['classic-' + id]
  function Probe() {
    const [step, advance] = useReducer((n: number) => n + 1, 0)
    const tree = Demo({}) as ReactNode
    if (step < steps.length) {
      steps[step](nodes(tree))
      advance()
    }
    return tree
  }
  return renderToStaticMarkup(createElement(Probe))
}
function button(controls: NodeProps[], label: string) {
  const match = controls.find(n => n.onClick && (n['aria-label'] === label || text(n.children).includes(label)))
  if (!match) throw new Error('找不到按钮 ' + label)
  return match
}
const click = (label: string): Step => controls => {
  const control = button(controls, label)
  expect(control.disabled).not.toBe(true)
  control.onClick!()
}
const input = (value: string): Step => controls => controls.find(n => n.onChange)!.onChange!({ currentTarget: { value } })
const key = (key: string) => ({ key, preventDefault: vi.fn(), stopPropagation: vi.fn() })

describe('窗口、列和详情', () => {
  it('百行只挂载窗口内条目，部分行计入播报', () => {
    const start = run('virtual-list-window')
    expect(start.match(/<li /g)).toHaveLength(5)
    expect(start).toContain('可见 1–5 / 100')
    const html = run('virtual-list-window', controls => {
      controls.find(n => n.onScroll)!.onScroll!({ currentTarget: { scrollTop: 330, clientHeight: 200 } })
    })
    expect(html.match(/<li /g)).toHaveLength(6)
    expect(html).toContain('可见 9–14 / 100')
    expect(html).not.toContain('YD-008')
  })

  it('跳到末行时填满窗口，阻止小数和越界输入', () => {
    const viewport = { scrollTop: 0, clientHeight: 160 }
    const html = run('virtual-list-window', input('100'), controls => {
      const ref = controls.find(n => n.onScroll)!.ref
      if (ref && typeof ref !== 'function') ref.current = viewport
      click('跳转')(controls)
    })
    expect(viewport.scrollTop).toBe(95 * 32)
    expect(html).toContain('可见 96–100 / 100')
    expect(html).toContain('YD-100')
    for (const value of ['0', '1.5', '101', '']) {
      run('virtual-list-window', input(value), controls => expect(button(controls, '跳转').disabled).toBe(true))
    }
  })

  const toggle = (index: number): Step => controls =>
    controls.filter(n => n.type === 'checkbox')[index].onChange!({ currentTarget: { value: '' } })

  it('数值列双向排序与三档密度独立', () => {
    const asc = run('column-visibility-table', click('按班次排序'), click('紧凑'))
    expect(asc).toContain('data-density="紧凑"')
    expect(asc).toMatch(/<tbody>.*<td>9<\/td>.*<td>12<\/td>.*<td>24<\/td>/)
    const desc = run('column-visibility-table', click('按班次排序'), click('按班次排序'), click('宽松'))
    expect(desc).toContain('data-density="宽松"')
    expect(desc).toMatch(/<tbody><tr><td>南湖线<\/td><td>24<\/td>/)
    expect(run('column-visibility-table')).toContain('data-density="标准"')
  })

  it('隐藏排序列后重置排序、至少留一列，Esc 收起浮层', () => {
    const html = run('column-visibility-table', click('显示列'), toggle(2), toggle(3), toggle(1), controls => {
      expect(controls.find(n => n.type === 'checkbox')?.disabled).toBe(true)
      controls.find(n => n.onKeyDown)!.onKeyDown!(key('Escape'))
    })
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('aria-sort="ascending"')
    expect(html).not.toContain('按件数排序')
    expect(html.match(/<td>/g)).toHaveLength(4)
    expect(run('column-visibility-table', toggle(2), toggle(2))).toContain('按件数排序')
  })

  it('详情点击、上下键切换、边界、Esc 还焦', () => {
    const move = (name: string): Step => controls => controls.find(n => n.onKeyDown)!.onKeyDown!(key(name))
    const open = click('东港线')
    expect(run('split-pane-drawer', open, move('ArrowUp'))).toContain('东港码头')
    expect(run('split-pane-drawer', open, move('ArrowDown'))).toContain('北岸仓')
    const focus = vi.fn()
    const closed = run('split-pane-drawer', open, move('ArrowDown'), controls => {
      const ref = button(controls, '北岸线').ref
      if (typeof ref === 'function') ref({ focus })
      move('Escape')(controls)
    })
    expect(focus).toHaveBeenCalledOnce()
    expect(closed).not.toContain('北岸仓')
    expect(closed).not.toContain('aria-expanded="true"')
  })
})

describe('快捷筛选、趋势和编辑', () => {
  it('周期互斥、主题取并集、跨组取交集，一键复位', () => {
    const filters = [click('本月'), click('今天'), click('运量'), click('时效')]
    const html = run('filter-chips-bar', ...filters)
    expect(html).toContain('已选 3 项')
    expect(html).toContain('2 份报告 · 东港运量日报、北岸时效日报')
    expect(run('filter-chips-bar', ...filters, click('运量'))).toContain('1 份报告 · 北岸时效日报')
    const cleared = run('filter-chips-bar', ...filters, click('清空筛选'))
    expect(cleared).toContain('已选 0 项')
    expect(cleared).toContain('4 份报告')
  })

  it('四条折线均有语义描述，仅一张卡聚焦', () => {
    const html = run('stat-sparkline-grid', click('单票成本'))
    expect(html.match(/role="img" aria-label="[^"]+近七日/g)).toHaveLength(4)
    expect(html.match(/<polyline/g)).toHaveLength(4)
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1)
    expect(html).toContain('同比 −8.0%')
    expect(html).toContain('单票成本 · 去年同期 5元')
  })

  it('向导拒绝空白，保存、恢复草稿并保留跨步字段', () => {
    const saved = [input('月报'), click('保存草稿')]
    expect(run('step-form-footer', ...saved)).toContain('草稿已保存')
    expect(run('step-form-footer', ...saved, input('改稿'))).not.toContain('草稿已保存')
    const next = [...saved, input('改稿'), click('恢复草稿'), click('下一步')]
    run('step-form-footer', ...next, input('  '), controls => expect(button(controls, '下一步').disabled).toBe(true))
    expect(run('step-form-footer', ...next, click('上一步'))).toContain('value="月报"')
    const done = run('step-form-footer', ...next, input('林清'), click('下一步'), click('确认完成'))
    expect(done).toContain('月报 · 林清')
    expect(done).toContain('报告已确认')
  })

  it('单条接受、撤销仅影响本行', () => {
    const changes = [click('接受每日限额变更'), click('接受配送方式变更'), click('撤销每日限额变更')]
    const html = run('inline-diff-badge', ...changes)
    expect(html).toContain('已接受 1 / 3')
    expect(html).toContain('<del>800 件</del>')
    expect(html).toContain('<ins>960 件</ins>')
    expect(html).not.toContain('自提')
    expect(html).toContain('撤销配送方式变更')
  })

  it('无结果时每个关键词均能直接恢复结果，清空恢复全部', () => {
    for (const topic of ['运量', '时效', '成本']) {
      const html = run('empty-filtered-banner', input('不存在'), click(topic))
      expect(html).toContain('value="' + topic + '"')
      expect(html).toMatch(/找到 [12] 份报告/)
      expect(html).not.toContain('没有匹配')
    }
    expect(run('empty-filtered-banner', input(''))).toContain('找到 4 份报告')
  })
})
