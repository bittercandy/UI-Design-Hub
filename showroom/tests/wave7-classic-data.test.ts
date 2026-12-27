import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { Children, createElement, isValidElement, useReducer, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import schema from '../../schemas/components-registry.v1.schema.json'
import registry from '../../registry/token-registry.json'
import catalog from '../src/generated/catalog.json'
import { wave7ClassicDataComponents as demos, wave7ClassicDataMetadata as metadata } from '../src/components-kit/wave7-classic-data'

const ids = [
  'classic-sortable-kanban-list', 'classic-treemap-summary-grid', 'classic-diff-comparison-table',
  'classic-metric-goal-tracker', 'classic-pivot-filter-drawer', 'classic-activity-heatmap-strip',
  'classic-batch-action-bar', 'classic-saved-views-switcher',
]
const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave7-classic-data'
const registered = new Map(registry.tokens.map(t => [t.css, t.path]))
const spec = schema.properties.items.items

describe('Wave 7 数据与分析契约', () => {
  it('精确导出八项，使用全部二十套预设', () => {
    expect(Object.keys(demos)).toEqual(ids)
    expect(metadata.map(item => item.id)).toEqual(ids)
    expect(new Set(catalog.presets.map(p => p.id)).size).toBe(20)
  })

  it.each(ids)('%s 元数据、代码片段与注册表 v1 对齐', id => {
    const item = metadata.find(m => m.id === id)!
    expect(Object.keys(JSON.parse(JSON.stringify(item))).sort()).toEqual([...spec.required].sort())
    expect(item).toMatchObject({ kind: 'component', category: 'classic-core', tier: 'standard', showpiece: false })
    expect(Object.getOwnPropertyDescriptor(item, 'showpiece')?.enumerable).toBe(false)
    expect(Object.keys(item.a11y).sort()).toEqual(['keyboard', 'reducedMotion'])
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
    expect(html.match(/<section class="w7d"/g)).toHaveLength(2)
    expect(html).not.toMatch(/<main\b/i)
    const targets = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1])
    expect(new Set(targets).size).toBe(targets.length)
    for (const [, target] of html.matchAll(/aria-(?:controls|describedby)="([^"]+)"/g)) expect(targets).toContain(target)
  })

  it('全目录仅使用已登记的语义变量，动效按偏好开启', () => {
    const files = readdirSync(resolve(root, dir)).filter(f => /\.(tsx?|css)$/.test(f)).map(f => dir + '/' + f)
    const result = execFileSync(process.execPath, ['scripts/verify-invariants.mjs', '--target', '.',
      '--files', files.join(','), '--json'], { cwd: root, encoding: 'utf8' })
    expect(JSON.parse(result).summary).toMatchObject({ filesScanned: files.length, errors: 0, warnings: 0 })
    const source = files.map(file => readFileSync(resolve(root, file), 'utf8')).join('\n')
    expect(source).not.toMatch(/#[a-f\d]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(|<main\b/i)
    for (const [, css] of source.matchAll(/var\((--[\w-]+)\)/g)) expect(registered.get(css)).toMatch(/^semantic\./)
    const [base, motion] = readFileSync(resolve(root, dir, 'wave7-classic-data.css'), 'utf8')
      .split('@media (prefers-reduced-motion: no-preference)')
    expect(base).toContain(':focus-visible')
    expect(base).not.toMatch(/(?:transition|animation):/)
    expect(motion).toContain('transition:')
    expect(motion).toMatch(/@media \(prefers-reduced-motion: reduce\)[^@]*transition: none/)
    expect(source).not.toMatch(/\p{Extended_Pictographic}/u)
  })
})

// 每步从当次渲染树重新取得事件处理函数，使用真实 Hook 状态，无浏览器依赖。
type Props = {
  children?: ReactNode, role?: string, type?: string, disabled?: boolean, checked?: boolean,
  tabIndex?: number, hidden?: boolean, value?: string, href?: string, download?: string,
  'aria-label'?: string, 'aria-pressed'?: boolean, 'aria-expanded'?: boolean, 'aria-sort'?: string,
  'aria-live'?: string, 'aria-valuenow'?: number, 'aria-valuetext'?: string, 'data-level'?: number,
  style?: { flexGrow?: number, width?: string },
  onClick?: (event: { currentTarget: object }) => void, onFocus?: () => void,
  onChange?: (event: { currentTarget: { value: string } }) => void,
  onKeyDown?: (event: { key: string, preventDefault: () => void, stopPropagation: () => void }) => void,
  onSubmit?: (event: { preventDefault: () => void }) => void,
  ref?: (el: object) => void,
}
function flatten(tree: ReactNode): Props[] {
  return Children.toArray(tree).flatMap(node => isValidElement<Props>(node)
    ? [node.props, ...flatten(node.props.children)] : [])
}
function text(tree: ReactNode): string {
  return Children.toArray(tree).map(node => isValidElement<Props>(node) ? text(node.props.children) : String(node)).join('')
}
type Step = (nodes: Props[]) => void
function run(id: string, ...steps: Step[]) {
  const { Demo } = demos[id]
  function Probe() {
    const [step, advance] = useReducer((n: number) => n + 1, 0)
    const tree = Demo({}) as ReactNode
    if (step < steps.length) {
      steps[step](flatten(tree))
      advance()
    }
    return tree
  }
  return renderToStaticMarkup(createElement(Probe))
}
function action(nodes: Props[], label: string) {
  const match = nodes.find(n => n.onClick && text(n.children).startsWith(label))
  if (!match) throw new Error('缺少操作 ' + label)
  return match
}
const click = (label: string): Step => nodes => {
  const control = action(nodes, label)
  expect(control.disabled).not.toBe(true)
  control.onClick!({ currentTarget: {} })
}
const change = (index: number, value = ''): Step => nodes =>
  nodes.filter(n => n.onChange)[index].onChange!({ currentTarget: { value } })
function press(control: Props, key: string) {
  const preventDefault = vi.fn(), stopPropagation = vi.fn()
  control.onKeyDown!({ key, preventDefault, stopPropagation })
  expect(preventDefault).toHaveBeenCalledOnce()
  expect(stopPropagation).toHaveBeenCalledOnce()
}
const live = (nodes: Props[]) => text(nodes.find(n => n['aria-live'] === 'polite')!.children)
const submit: Step = nodes => nodes.find(n => n.onSubmit)!.onSubmit!({ preventDefault: vi.fn() })

describe('印前看板与差异表', () => {
  it('上下移位、边界拦截、左右跨列和空列提示与播报同步', () => {
    const key = (name: string): Step => nodes => press(action(nodes, '海岸线'), name)
    const html = run(ids[0],
      nodes => expect(action(nodes, '上移').disabled).toBe(true),
      key('ArrowUp'), key('ArrowDown'),
      nodes => expect(live(nodes)).toBe('海岸线，待排版，第 2 项，共 2 项'),
      key('ArrowUp'), key('ArrowRight'),
      nodes => expect(live(nodes)).toContain('校对中，第 2 项'),
      key('ArrowRight'),
      nodes => {
        expect(action(nodes, '移到右列').disabled).toBe(true)
        expect(live(nodes)).toContain('已付印，第 1 项')
        expect(text(nodes[0].children)).not.toContain('暂无稿件')
      },
      key('ArrowLeft'), click('灯塔志'), click('移到右列'))
    expect(html).toContain('灯塔志，校对中，第 3 项')
    expect(html.match(/暂无稿件/g)).toHaveLength(2)
  })

  it('差异过滤保留新增、删减和变更，数值按列双向排序并将空值置后', () => {
    const html = run(ids[2], change(0), click('终稿'),
      nodes => {
        expect(nodes.filter(n => n['aria-sort']).map(n => [text(n.children), n['aria-sort']])).toEqual([['终稿 ↑', 'ascending']])
        expect(text(nodes[0].children)).toMatch(/港口图.*灯塔志.*海岸线.*旧航道/)
      }, click('终稿'))
    expect(html).toContain('aria-sort="descending"')
    expect(html).toMatch(/海岸线.*灯塔志.*港口图.*旧航道/)
    expect(html).toMatch(/<del>8<\/del>.*<ins>12<\/ins>.*变更.*新增.*删减/)
    expect(html).not.toContain('卷首语')
    expect(html).toContain('显示 4 / 5 篇')
  })
})

describe('分析控件', () => {
  it('矩阵面积使用列权重与页数，聚焦和点击高亮，重新筛选时重算分母', () => {
    const html = run(ids[1], nodes => {
      expect(nodes.map(n => n.style?.flexGrow).filter(Boolean)).toEqual([60, 36, 24, 40, 16, 24])
      action(nodes, '访谈').onFocus!()
    }, nodes => {
      expect(action(nodes, '访谈')['aria-pressed']).toBe(true)
      expect(live(nodes)).toContain('访谈24 页，占 24%')
    }, click('图集'), nodes => {
      expect(live(nodes)).toContain('地图16 页，占 40%')
      expect(text(nodes[0].children)).not.toContain('访谈')
    }, click('摄影'))
    expect(html).toContain('摄影</b><span>24 页，占 60%')
  })

  it('完成率封顶但保留实际进度，切换周期同时更新阈值状态', () => {
    const bars = (nodes: Props[]) => nodes.filter(n => n.role === 'progressbar')
    run(ids[3], nodes => {
      expect(bars(nodes).map(n => n['aria-valuenow'])).toEqual([100, 85, 60])
      expect(bars(nodes).map(n => n['aria-valuetext'])).toEqual(['105%，已达标', '85%，接近目标', '60%，需跟进'])
    }, click('本月'), nodes => {
      expect(bars(nodes).map(n => n['aria-valuenow'])).toEqual([80, 100, 67.5])
      expect(bars(nodes)[0]['aria-valuetext']).toBe('80%，接近目标')
      expect(bars(nodes)[1]['aria-valuetext']).toBe('104%，已达标')
      expect(nodes.map(n => n.style?.width).filter(Boolean)).toEqual(['80%', '100%', '67.5%'])
    })
  })

  it('热力条只有一个 Tab 入口，左右逐日、上下逐周，边界保持焦点', () => {
    const focus = vi.fn()
    const cells = (nodes: Props[]) => nodes.filter(n => n['data-level'] !== undefined && n.onKeyDown)
    const arrow = (key: string): Step => nodes => {
      const active = cells(nodes).filter(n => n.tabIndex === 0)
      expect(active).toHaveLength(1)
      cells(nodes).forEach(n => n.ref!({ focus }))
      press(active[0], key)
    }
    const html = run(ids[5], nodes => {
      expect(cells(nodes)).toHaveLength(28)
      expect(new Set(cells(nodes).map(n => n['data-level'])).size).toBe(5)
    }, arrow('ArrowLeft'), arrow('ArrowRight'), arrow('ArrowDown'),
    nodes => expect(live(nodes)).toBe('3 月 9 日 周二 · 4 次'),
    arrow('ArrowUp'), arrow('ArrowLeft'))
    expect(focus).toHaveBeenCalledTimes(4)
    expect(html).toContain('每日次数图例')
    expect(html).toContain('3 月 1 日 周一 · 0 次')
  })
})

describe('稿件工作区', () => {
  it('同维取并集，跨维取交集，收起不丢条件，一键重置全部维度', () => {
    const html = run(ids[4], change(0), change(1), nodes => {
      expect(live(nodes)).toContain('匹配 3 篇')
    }, click('栏目'), change(3), click('进度'), nodes => {
      expect(action(nodes, '进度')['aria-expanded']).toBe(false)
      expect(action(nodes, '栏目')['aria-expanded']).toBe(true)
      expect(live(nodes)).toBe('匹配 1 篇 · 海岸线')
      expect(text(nodes[0].children)).toContain('已选 3 项')
    }, click('刊期'), change(7), nodes => {
      expect(live(nodes)).toContain('请放宽筛选条件')
    }, click('重置'))
    expect(html).toContain('匹配 4 篇')
    expect(html).toContain('已选 0 项')
    expect(html).not.toContain('checked=""')
  })

  it('单选、半选、反选与全选联动，CSV 仅包含勾选稿件', () => {
    const box = { indeterminate: false, focus: vi.fn() }
    const html = run(ids[6], change(1), nodes => {
      nodes.find(n => n.type === 'checkbox')!.ref!(box)
      expect(box.indeterminate).toBe(true)
      expect(live(nodes)).toBe('已选 1 / 4 篇')
    }, click('反选'), nodes => {
      const link = action(nodes, '导出')
      expect(link.download).toBe('稿件.csv')
      const csv = decodeURIComponent(link.href!.split(',')[1])
      expect(csv.split('\r\n')).toHaveLength(4)
      expect(csv).toContain('灯塔志,访谈,待排版,夏季刊')
      expect(csv).not.toContain('海岸线')
    }, click('导出'), nodes => expect(live(nodes)).toContain('已请求导出 3 篇'),
    change(0), nodes => expect(nodes.filter(n => n.checked)).toHaveLength(5), click('取消选择'))
    expect(box.focus).toHaveBeenCalledOnce()
    expect(html).toContain('已取消选择 · 已选 0 / 4 篇')
    expect(html).not.toContain('download=')
  })

  it('归档只移除选中行，全部归档后进入空态', () => {
    const html = run(ids[6], change(2), click('归档'), nodes => {
      expect(live(nodes)).toContain('已归档 1 篇 · 已选 0 / 3 篇')
      expect(text(nodes[0].children)).not.toContain('灯塔志')
    }, change(0), click('归档'))
    expect(html).toContain('所有稿件均已归档')
    expect(html).toContain('已归档 3 篇 · 已选 0 / 0 篇')
  })

  it('另存双维筛选、切换还原、改名、取消删除并二次确认', () => {
    const html = run(ids[7], click('春季校样'), change(1, '夏季刊'), click('另存为'),
      change(2, '  夏季校样  '), submit, click('全部稿件'), nodes => {
        expect(live(nodes)).toContain('共 4 篇')
      }, click('夏季校样'), nodes => {
        expect(live(nodes)).toBe('共 1 篇港口图')
        expect(nodes.filter(n => n.onChange).map(n => n.value)).toEqual(['校对中', '夏季刊'])
      }, click('重命名'), change(2, '地图校样'), submit, click('删除'),
      nodes => expect(text(nodes.find(n => n.role === 'alert')?.children)).toContain('地图校样'),
      click('取消'), nodes => expect(action(nodes, '地图校样')['aria-pressed']).toBe(true),
      click('删除'), submit)
    expect(html).toContain('已删除「地图校样」')
    expect(html).not.toContain('>地图校样</button>')
    expect(html).toContain('共 4 篇')
  })

  it('拒绝空名称及重复名称，Esc 取消，至少保留一个可用视图', () => {
    const html = run(ids[7], click('另存为'), change(2, '  '),
      nodes => expect(nodes.find(n => n.type === 'submit')?.disabled).toBe(true),
      change(2, ' 待排版 '), nodes => {
        expect(text(nodes[0].children)).toContain('视图名称已存在')
        expect(nodes.find(n => n.type === 'submit')?.disabled).toBe(true)
        press(nodes.find(n => n.onSubmit)!, 'Escape')
      }, click('删除'), submit, click('删除'), submit,
      nodes => expect(action(nodes, '删除').disabled).toBe(true))
    expect(html).toContain('待排版</button>')
    expect(html).not.toContain('<form')
  })
})
