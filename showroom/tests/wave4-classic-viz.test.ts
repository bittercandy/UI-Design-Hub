import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { Children, createElement, isValidElement, useReducer, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import schema from '../../schemas/components-registry.v1.schema.json'
import tokens from '../../registry/token-registry.json'
import catalog from '../src/generated/catalog.json'
import { wave4ClassicVizComponents as demos, wave4ClassicVizMetadata as metadata } from '../src/components-kit/wave4-classic-viz'
import { childPath } from '../src/components-kit/wave4-classic-viz/Inspector'

const ids = [
  'classic-sparkline-bar', 'classic-segmented-progress', 'classic-comparison-meter', 'classic-audit-log-list',
  'classic-pivot-summary-table', 'classic-step-timeline-horizontal', 'classic-tag-cloud-filter', 'classic-json-tree-inspector',
]
const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave4-classic-viz'
const files = readdirSync(join(root, dir)).filter(f => /\.(tsx?|css)$/.test(f)).map(f => join(dir, f))
const spec = schema.properties.items.items
const attrs = (html: string, attr: string) =>
  [...html.matchAll(new RegExp(' ' + attr + '="([^"]+)"', 'g'))].map(m => m[1])

describe('Wave 4 数据可视化包', () => {
  it('8 个 ID 与元数据一一对应，20 套预设来自当前目录', () => {
    expect(Object.keys(demos)).toEqual(ids)
    expect(metadata.map(m => m.id)).toEqual(ids)
    const names = readdirSync(join(root, 'presets')).filter(f => f.endsWith('.preset.json')).sort()
    expect(names).toHaveLength(20)
    expect(catalog.presets.map(p => p.id + '.preset.json').sort()).toEqual(names)
  })

  it.each(ids)('%s 序列化符合 v1，片段引用已登记 Token', id => {
    const item = metadata.find(m => m.id === id)!
    expect(item).toMatchObject({ category: 'classic-core', kind: 'component', tier: 'standard', showpiece: false })
    expect(Object.keys(JSON.parse(JSON.stringify(item))).sort()).toEqual([...spec.required].sort())
    expect(item.id).toMatch(new RegExp(spec.properties.id.pattern))
    expect(item.name.trim()).toBeTruthy()
    expect(item.a11y.keyboard).toContain('Tab')
    expect(item.a11y.reducedMotion).toContain('减少动态效果')
    expect(item.compatiblePresets).toEqual(catalog.presets.map(p => p.id))
    expect(new Set(item.tokensUsed).size).toBe(item.tokensUsed.length)
    for (const path of item.tokensUsed) expect(tokens.tokens.some(t => t.path === path)).toBe(true)
    expect(item.snippet).toMatch(/^<.+var\(--/)
    for (const [, css] of item.snippet.matchAll(/var\((--[\w-]+)\)/g)) {
      expect(item.tokensUsed).toContain(tokens.tokens.find(t => t.css === css)?.path)
    }
    expect(demos[id]).toEqual({ id, Demo: expect.any(Function), codeSnippet: item.snippet })
  })

  it.each(ids)('%s 双实例无 main、重复 ID 或跨实例引用', id => {
    const { Demo, codeSnippet } = demos[id]
    const html = renderToStaticMarkup(createElement('div', null, createElement(Demo), createElement(Demo)))
    expect(html + codeSnippet).not.toMatch(/<main\b/i)
    const instances = html.split('class="w4-viz"').slice(1)
    expect(instances).toHaveLength(2)
    expect(new Set(attrs(html, 'id')).size).toBe(attrs(html, 'id').length)
    for (const instance of instances) {
      for (const ref of attrs(instance, 'aria-controls')) expect(attrs(instance, 'id')).toContain(ref)
    }
  })

  it('全包无裸色、未登记变量与不变量告警，过渡仅在未请求减少动态效果时启用', () => {
    const output = execFileSync(process.execPath, ['scripts/verify-invariants.mjs', '--target', '.',
      '--files', files.join(','), '--json'], { cwd: root, encoding: 'utf8' })
    expect(JSON.parse(output).summary).toMatchObject({ filesScanned: files.length, errors: 0, warnings: 0 })
    const source = files.map(f => readFileSync(join(root, f), 'utf8')).join('\n')
    expect(source).not.toMatch(/#[a-f\d]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/i)
    const css = readFileSync(join(root, dir, 'wave4-classic-viz.css'), 'utf8')
    const [base, motion] = css.split('@media (prefers-reduced-motion: no-preference)')
    expect(base).toContain(':focus-visible')
    expect(base).not.toMatch(/(?:transition|animation):/)
    expect(motion).toContain('transition:')
  })
})

// 和 Wave 3 一样，在一次 SSR 内按顺序调用同一实例的事件处理器。
type Control = {
  children?: ReactNode, 'aria-label'?: string, onClick?: () => void | Promise<void>,
  onFocus?: () => void, onMouseEnter?: () => void,
  onChange?: (e: { currentTarget: { value: string } }) => void,
  onKeyDown?: (e: { key: string, preventDefault: () => void }) => void,
}
function controls(tree: ReactNode): Control[] {
  return Children.toArray(tree).flatMap(el => isValidElement<Control>(el)
    ? [el.props, ...controls(el.props.children)] : [])
}
function hasLabel(tree: ReactNode, label: string): boolean {
  return Children.toArray(tree).some(el => el === label ||
    (isValidElement<Control>(el) && hasLabel(el.props.children, label)))
}
type Step = (find: (label: string) => Control) => void
function run(id: string, ...steps: Step[]) {
  const { Demo } = demos['classic-' + id]
  function Probe() {
    const [index, next] = useReducer((i: number) => i + 1, 0)
    const tree = Demo({}) as ReactNode
    if (index < steps.length) {
      const nodes = controls(tree)
      steps[index](label => {
        const match = nodes.find(n => n['aria-label'] === label ||
          (n.onClick && hasLabel(n.children, label)))
        if (!match) throw new Error(id + ' 找不到控件 ' + label)
        return match
      })
      next()
    }
    return tree
  }
  return renderToStaticMarkup(createElement(Probe))
}
const click = (label: string): Step => find => { find(label).onClick!() }
const choose = (label: string, value: string): Step => find => find(label).onChange!({ currentTarget: { value } })
const key = (label: string, key: string): Step => find => {
  const preventDefault = vi.fn()
  find(label).onKeyDown!({ key, preventDefault })
  expect(preventDefault).toHaveBeenCalledTimes(key === 'Tab' ? 0 : 1)
}

describe('趋势、容量与达成率', () => {
  it('折线悬停和焦点更新播报，切换柱状保留当前点', () => {
    const hover: Step = find => find('周二 · 164 次阅读').onMouseEnter!()
    const line = run('sparkline-bar', hover)
    expect(line).toContain('stroke="var(--chart-1)"')
    expect(line).toContain('周二 · 164 次阅读</output>')
    const bars = run('sparkline-bar', hover, find => find('周五 · 184 次阅读').onFocus!(), click('柱状'))
    expect(bars).not.toContain('<polyline')
    expect(bars.match(/<rect /g)).toHaveLength(7)
    expect(bars).toContain('周五 · 184 次阅读</output>')
    expect(attrs(bars, 'tabindex').filter(t => t === '0')).toHaveLength(1)
  })
  it('方向键、首末、边界和 Tab 行为正确', () => {
    const first = '周一 · 128 次阅读'
    const last = '周日 · 228 次阅读'
    const home = key(last, 'Home')
    expect(run('sparkline-bar', home, key(first, 'ArrowLeft'))).toContain(first + '</output>')
    expect(run('sparkline-bar', home, key(first, 'ArrowRight'))).toContain('周二 · 164 次阅读</output>')
    expect(run('sparkline-bar', key(last, 'ArrowLeft'))).toContain('周六 · 245 次阅读</output>')
    expect(run('sparkline-bar', home, key(first, 'End'), key(last, 'Tab'))).toContain(last + '</output>')
  })
  it('分段宽度守恒，图例与分段双向联动', () => {
    const html = run('segmented-progress', find => find('音频').onMouseEnter!())
    expect(html).toContain('已用 160 GB / 共 200 GB')
    expect(attrs(html, 'style')).toEqual(['width:48%', 'width:24%', 'width:8%', 'width:20%'])
    expect(attrs(html, 'aria-pressed')).toEqual(['false', 'true', 'false', 'false', 'false', 'true', 'false', 'false'])
    const free = run('segmented-progress', click('可用占比 20%'))
    expect(free).toContain('可用 · 40 GB，占总量 20%')
    expect(attrs(free, 'aria-pressed').at(-1)).toBe('true')
  })
  it('双指标刻度保留超额，切周覆盖落后及刚好达标', () => {
    const html = run('comparison-meter')
    expect(attrs(html, 'aria-valuenow')).toEqual(['115', '80'])
    expect(attrs(html, 'aria-valuemax')).toEqual(['125', '125'])
    expect(html).toContain('超额 12 篇')
    expect(html).toContain('落后 12 篇')
    const previous = run('comparison-meter', click('上周'))
    expect(previous).toContain('已达标')
    expect(attrs(previous, 'aria-valuenow')).toEqual(['90', '100'])
  })
})

describe('审计与透视表', () => {
  it('按人和级别取交集，详情可独立展开和收回，空结果可恢复', () => {
    const filters = [choose('操作者', '周宁'), choose('级别', '警告')]
    const row = click('撤回图集')
    const filtered = run('audit-log-list', ...filters, row)
    expect(filtered).toContain('共 1 条记录')
    expect(filtered).toContain('2026-12-16T15:48')
    expect(filtered).toContain('aria-expanded="true"')
    expect(filtered).toContain('图注待核实')
    expect(filtered).not.toContain('hidden=""')
    expect(run('audit-log-list', ...filters, row, row)).toContain('hidden=""')
    expect(run('audit-log-list', ...filters, choose('操作者', '陈可'))).toContain('没有符合条件')
    expect(run('audit-log-list', ...filters, choose('级别', ''))).toContain('共 2 条记录')
  })
  it('行合计、列合计和总计相符，排序双向切换仍按栏目高亮', () => {
    const initial = run('pivot-summary-table')
    expect(initial).toContain('自然 合计 32')
    expect(initial).toContain('人文 合计 36')
    expect(initial).toContain('城市 合计 27')
    expect(initial.match(/<tfoot>.*?<\/tfoot>/)?.[0].replace(/<[^>]+>/g, ' ')).toMatch(/合计\s+54\s+19\s+22\s+95/)
    const select = click('自然 视频 8')
    const desc = run('pivot-summary-table', select, click('视频'))
    expect(desc.indexOf('城市 图文')).toBeLessThan(desc.indexOf('人文 图文'))
    expect(desc).toContain('<tr data-lit="true"><th scope="row">自然')
    expect(attrs(desc, 'data-lit').filter(lit => lit === 'true')).toHaveLength(6)
    expect(desc).toContain('自然 · 视频 8 篇')
    const asc = run('pivot-summary-table', select, click('视频'), click('视频'))
    expect(asc.indexOf('城市 图文')).toBeGreaterThan(asc.indexOf('人文 图文'))
    expect(asc).toContain('aria-sort="ascending"')
    expect(asc).toContain('aria-label="自然 视频 8" aria-pressed="true"')
  })
})

describe('里程碑、标签和结构检视', () => {
  it('浏览未来交付说明不改变当前进度', () => {
    const html = run('step-timeline-horizontal', click('出版'))
    expect(attrs(html, 'data-stage')).toEqual(['已完成', '已完成', '进行中', '待开始'])
    expect(html).toContain('aria-current="step" aria-pressed="false"')
    expect(html).toContain('交付印刷文件与电子刊')
  })
  it('字号权重按频次，交集可增减，空结果可一键清空', () => {
    const selected = [click('海岸'), click('纪实')]
    const html = run('tag-cloud-filter', ...selected)
    expect(attrs(html, 'data-weight')).toEqual(['4', '3', '3', '2', '1', '1'])
    expect(html).toContain('同时匹配 2 个标签 · 2 篇')
    expect(html).not.toContain('灯塔守望者')
    expect(run('tag-cloud-filter', ...selected, click('纪实'))).toContain('灯塔守望者')
    expect(run('tag-cloud-filter', ...selected, click('城市'))).toContain('没有同时包含')
    expect(run('tag-cloud-filter', ...selected, click('清空筛选'))).toContain('0 个标签 · 5 篇')
  })
  it('嵌套数组开合保留子节点，四类叶值有语义标记', () => {
    const open = click('$.stories[0]')
    const close = click('$.stories')
    expect(run('json-tree-inspector', open, close)).not.toContain('cover.url')
    const html = run('json-tree-inspector', open, close, close)
    expect(attrs(html, 'data-kind')).toEqual(['string', 'number', 'boolean', 'string', 'null'])
    expect(run('json-tree-inspector', click('$'))).not.toContain('published')
    expect(childPath('$', 'a"b', false)).toBe('$["a\\"b"]')
  })
  it('复制带数组下标和特殊键名的完整路径，剪贴板拒绝时不抛错', async () => {
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('拒绝'))
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    try {
      const requests: (void | Promise<void>)[] = []
      run('json-tree-inspector', click('$.stories[0]'), find => {
        requests.push(find('复制路径 $.stories[0]["cover.url"]').onClick!(), find('复制路径 $.title').onClick!())
      })
      await Promise.all(requests)
      expect(writeText.mock.calls).toEqual([['$.stories[0]["cover.url"]'], ['$.title']])
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
