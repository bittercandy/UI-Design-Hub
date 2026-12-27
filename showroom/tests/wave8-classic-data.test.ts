import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { Children, createElement, isValidElement, useEffect, useReducer, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import schema from '../../schemas/components-registry.v1.schema.json'
import registry from '../../registry/token-registry.json'
import catalog from '../src/generated/catalog.json'
import { wave8ClassicDataComponents as demos, wave8ClassicDataMetadata as metadata } from '../src/components-kit/wave8-classic-data'

const ids = [
  'classic-expandable-row-table', 'classic-kpi-delta-ticker-row', 'classic-log-stream-viewer',
  'classic-timeline-milestone-feed', 'classic-funnel-stage-bars', 'classic-resource-quota-meters',
  'classic-comparison-matrix-card', 'classic-tree-checkbox-selector',
]
const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave8-classic-data'
const registered = new Map(registry.tokens.map(t => [t.css, t.path]))

// SSR 不执行副作用。保留原钩子，记录回调以便单独推进日志时钟。
vi.mock('react', async importOriginal => {
  const react = await importOriginal<typeof import('react')>()
  return { ...react, useEffect: vi.fn(react.useEffect) }
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('Wave 8 经典数据与布局契约', () => {
  it('八项一一对应，覆盖全部正式预设', () => {
    expect(Object.keys(demos)).toEqual(ids)
    expect(metadata.map(m => m.id)).toEqual(ids)
    expect(new Set(catalog.presets.map(p => p.id)).size).toBe(20)
  })

  it.each(ids)('%s 元数据遵循闭合 v1 schema，片段和语义色均可追溯', id => {
    const item = metadata.find(m => m.id === id)!
    const spec = schema.properties.items.items
    expect(Object.keys(JSON.parse(JSON.stringify(item))).sort()).toEqual([...spec.required].sort())
    expect(item).toMatchObject({ kind: 'component', category: 'classic-core', tier: 'standard', showpiece: false })
    expect(Object.getOwnPropertyDescriptor(item, 'showpiece')?.enumerable).toBe(false)
    expect(item.id).toMatch(new RegExp(spec.properties.id.pattern))
    expect(item.name).toMatch(/\S/)
    expect(Object.keys(item.a11y).sort()).toEqual(['keyboard', 'reducedMotion'])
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

  it.each(ids)('%s 双实例 SSR，语义分区、原生键盘控件、唯一 ID 和完整关联', id => {
    const { Demo } = demos[id]
    const html = renderToStaticMarkup(createElement('div', null, createElement(Demo), createElement(Demo)))
    expect(html.match(/<section class="w8d" aria-label="[^"]+"/g)).toHaveLength(2)
    expect(html).not.toMatch(/<main\b|tabindex="-1"/i)
    expect(html).toContain('<button type="button"')
    expect(html).not.toMatch(/<button(?! type="button")/)
    const targets = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1])
    expect(new Set(targets).size).toBe(targets.length)
    for (const [, refs] of html.matchAll(/aria-controls="([^"]+)"/g)) {
      for (const ref of refs.split(' ')) expect(targets).toContain(ref)
    }
  })

  it('全目录 verify-invariants 0/0，无裸色、Emoji、main，焦点可见且支持减少动效', () => {
    const files = readdirSync(resolve(root, dir)).filter(f => /\.(tsx?|css)$/.test(f)).map(f => dir + '/' + f)
    const report = execFileSync(process.execPath, ['scripts/verify-invariants.mjs', '--target', '.',
      '--files', files.join(','), '--json'], { cwd: root, encoding: 'utf8' })
    expect(JSON.parse(report).summary).toMatchObject({ filesScanned: files.length, errors: 0, warnings: 0 })
    const source = files.map(path => readFileSync(resolve(root, path), 'utf8')).join('\n')
    expect(source).not.toMatch(/#[a-f\d]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(|<main\b/i)
    expect(source).not.toMatch(/\p{Extended_Pictographic}/u)
    for (const [, css] of source.matchAll(/var\((--[\w-]+)\)/g)) expect(registered.get(css)).toMatch(/^semantic\./)
    const [base, motion] = readFileSync(resolve(root, dir, 'wave8-classic-data.css'), 'utf8')
      .split('@media (prefers-reduced-motion: no-preference)')
    expect(base).toContain(':focus-visible')
    expect(base).not.toMatch(/(?:transition|animation):/)
    expect(motion).toContain('transition:')
    expect(motion).toMatch(/@media \(prefers-reduced-motion: reduce\)[^@]*transition: none/)
  })
})

type Props = {
  children?: ReactNode, hidden?: boolean, disabled?: boolean, checked?: boolean, type?: string,
  'aria-label'?: string, 'aria-expanded'?: boolean, 'aria-pressed'?: boolean, 'aria-checked'?: boolean | 'mixed',
  'data-key'?: boolean, 'data-tone'?: string, 'data-recommended'?: boolean, role?: string,
  low?: number, high?: number, optimum?: number, value?: string | number, style?: { width?: string },
  onClick?: () => void, onChange?: (event: { currentTarget: { value: string } }) => void,
  ref?: (input: { indeterminate: boolean }) => void,
}
function flatten(tree: ReactNode): Props[] {
  return Children.toArray(tree).flatMap(node => isValidElement<Props>(node)
    ? [node.props, ...flatten(node.props.children)] : [])
}
function text(tree: ReactNode): string {
  return Children.toArray(tree).map(node => isValidElement<Props>(node)
    ? node.props.hidden ? '' : text(node.props.children) : String(node)).join('')
}
type Step = (nodes: Props[]) => void

// 每步拿到最新一次渲染的处理函数，保留实际 React 状态。
function run(index: number, ...steps: Step[]) {
  const { Demo } = demos[ids[index]]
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
function button(nodes: Props[], name: string) {
  const found = nodes.find(n => n.onClick && (n['aria-label'] || text(n.children)).startsWith(name))
  if (!found) throw new Error('缺少按钮 ' + name)
  return found
}
const click = (name: string): Step => nodes => {
  const target = button(nodes, name)
  expect(target.disabled).not.toBe(true)
  target.onClick!()
}
const change = (index: number, value = ''): Step => nodes =>
  nodes.filter(n => n.onChange)[index].onChange!({ currentTarget: { value } })
const content = (nodes: Props[]) => text(nodes[0].children)
const expanded = (nodes: Props[]) => nodes.filter(n => n['aria-expanded'] !== undefined).map(n => n['aria-expanded'])
const tones = (nodes: Props[]) => nodes.map(n => n['data-tone']).filter(Boolean)

describe('表格、里程碑与方案对比', () => {
  it('单行展开、部分展开后全开、单行关闭与全部收起', () => {
    run(0, nodes => expect(expanded(nodes)).toEqual([false, false, false]),
      click('潮汐图谱'), nodes => {
        expect(expanded(nodes)).toEqual([false, true, false])
        expect(content(nodes)).toContain('四色样张')
        expect(content(nodes)).not.toContain('锁线精装')
      }, click('全部展开'), nodes => expect(expanded(nodes)).toEqual([true, true, true]),
      click('灯塔夜航'), nodes => expect(content(nodes)).toContain('已展开 2 / 3 单'),
      click('全部展开'), click('全部收起'), nodes => expect(content(nodes)).toContain('已展开 0 / 3 单'))
  })

  it('时间线筛选保留节点详情，关键节点有可见标记', () => {
    run(3, click('封面定稿'), change(0, '进行中'), nodes => {
      expect(content(nodes)).not.toContain('封面定稿')
      expect(nodes.filter(n => n['data-key'])).toHaveLength(1)
      expect(content(nodes)).toContain('联合校样关键节点')
    }, change(0, '已完成'), nodes => {
      expect(expanded(nodes)).toEqual([false, true])
      expect(content(nodes)).toContain('已确认授权')
    }, click('封面定稿'), nodes => expect(content(nodes)).not.toContain('已确认授权'))
  })

  it('推荐列贯穿矩阵；差异过滤不重置分类折叠', () => {
    run(6, nodes => {
      expect(nodes.filter(n => n['data-recommended'])).toHaveLength(6)
      expect(content(nodes)).toContain('工作室推荐')
    }, click('团队协作'), change(0), nodes => {
      expect(expanded(nodes)).toEqual([false, true])
      expect(content(nodes)).not.toMatch(/编辑席位|全文搜索/)
      expect(content(nodes)).toContain('版本留存')
    }, click('团队协作'), nodes => {
      expect(content(nodes)).toContain('编辑席位')
      expect(content(nodes)).not.toContain('共享批注')
      expect(nodes.filter(n => n['data-recommended'])).toHaveLength(4)
    }, change(0), nodes => expect(content(nodes)).toMatch(/共享批注.*全文搜索/))
  })
})

describe('指标、漏斗与配额', () => {
  it('周期同步切换正负增幅、达标数与缺口', () => {
    run(1, nodes => {
      expect(tones(nodes)).toEqual(['success', 'destructive', 'success'])
      expect(content(nodes)).toMatch(/\+5\.0%.*-10\.0%.*差 20 人.*2 \/ 3 项达标/)
    }, click('本月'), nodes => {
      expect(button(nodes, '本月')['aria-pressed']).toBe(true)
      expect(button(nodes, '本周')['aria-pressed']).toBe(false)
      expect(tones(nodes)).toEqual(['destructive', 'success', 'success'])
      expect(content(nodes)).toMatch(/-5\.0%.*\+12\.0%.*本月对比上月.*1 \/ 3 项达标/)
    })
  })

  it('条宽按入口人数计算，转化与流失相对上一阶段，点击切换细分', () => {
    run(4, nodes => {
      expect(nodes.map(n => n.style?.width).filter(Boolean)).toEqual(['100%', '60%', '30%', '22.5%'])
      expect(text(button(nodes, '试读').children)).toContain('1440 人转化 60.0%流失 40.0%')
      expect(content(nodes)).toContain('未打开样章 720 人')
    }, click('订阅'), nodes => {
      expect(button(nodes, '订阅')['aria-pressed']).toBe(true)
      expect(text(button(nodes, '订阅').children)).toContain('540 人转化 75.0%流失 25.0%')
      expect(content(nodes)).toContain('暂缓订阅 150 人，支付未完成 30 人')
    }, click('访问'), nodes => expect(content(nodes)).toContain('来源分布'))
  })

  it('三个原生 meter 暴露真实阈值，建议可往返切换', () => {
    const html = run(5, nodes => {
      expect(tones(nodes)).toEqual(['success', 'warning', 'destructive'])
      expect(nodes.filter(n => n.optimum === 0).map(n => [n['aria-label'], n.value, n.low, n.high]))
        .toEqual([['CPU', 50, 70, 90], ['存储', 84, 80, 95], ['API 调用', 96, 75, 90]])
    }, click('扩容建议'), nodes => {
      expect(button(nodes, '扩容建议')['aria-pressed']).toBe(true)
      expect(content(nodes)).toMatch(/暂不扩容.*250 GB.*15000 次/)
    }, click('扩容建议'))
    expect(html.match(/<meter /g)).toHaveLength(3)
    expect(html).toContain('预警 80% · 告警 95%')
    expect(html).not.toContain('暂不扩容')
  })
})

describe('日志流', () => {
  it('级别与关键词取交集，复制仅包含匹配行，空结果禁用复制', () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    run(2, change(0, 'INFO'), nodes => expect(content(nodes)).toContain('匹配 3 / 6 条'),
      change(0, 'ERROR'), nodes => expect(tones(nodes)).toEqual(['destructive']),
      change(0, 'WARN'), change(1, ' 封面 '), click('复制结果'), nodes => {
        expect(tones(nodes)).toEqual(['warning'])
        expect(writeText).toHaveBeenCalledWith('0002 WARN 封面图分辨率偏低')
      }, change(1, '无匹配'), nodes => {
        expect(button(nodes, '复制结果').disabled).toBe(true)
        expect(content(nodes)).toContain('没有匹配的日志')
      }, change(0, '全部'), change(1, 'info'), nodes => expect(tones(nodes)).toEqual(['info', 'info', 'info']))
  })

  it('真实定时回调追加，暂停清理、恢复续号，滚动窗口只保留 60 行', () => {
    vi.useFakeTimers()
    const clock = (paused: boolean) => {
      const effect = vi.mocked(useEffect).mock.calls.findLast(([, deps]) => deps?.length === 1)
      expect(effect?.[1]).toEqual([paused])
      return effect![0]()
    }
    let cleanup: ReturnType<typeof clock>
    run(2, () => {
      cleanup = clock(false)
      vi.advanceTimersByTime(2000)
    }, nodes => expect(content(nodes)).toContain('0007 INFO 导入书目完成'),
    click('暂停追加'), () => {
      cleanup?.()
      expect(clock(true)).toBeUndefined()
      expect(vi.getTimerCount()).toBe(0)
      vi.advanceTimersByTime(6000)
    }, nodes => expect(content(nodes)).toContain('匹配 7 / 7 条'),
    click('恢复追加'), () => {
      cleanup = clock(false)
      vi.advanceTimersByTime(120000)
      cleanup?.()
    }, nodes => {
      expect(content(nodes)).toContain('匹配 60 / 60 条')
      expect(content(nodes)).not.toContain('0007 INFO')
      expect(content(nodes)).toMatch(/0008 WARN.*0067 INFO/)
      expect(vi.getTimerCount()).toBe(0)
    })
  })
})

describe('级联复选树', () => {
  function check(nodes: Props[], index: number, state: boolean | 'mixed') {
    const box = nodes.filter(n => n.type === 'checkbox')[index]
    expect(box.checked).toBe(state === true)
    expect(box['aria-checked']).toBe(state)
    const input = { indeterminate: state !== 'mixed' }
    box.ref!(input)
    expect(input.indeterminate).toBe(state === 'mixed')
  }

  it('叶选中联动父级与根的三态，折叠不丢失选择，半选可全选并清空', () => {
    run(7, nodes => check(nodes, 0, false), change(2), nodes => {
      check(nodes, 0, 'mixed')
      check(nodes, 1, 'mixed')
      check(nodes, 2, true)
      check(nodes, 5, false)
    }, click('收起文字稿'), nodes => {
      expect(expanded(nodes)).toEqual([false, true])
      expect(content(nodes)).toContain('已选 1 项 · 序言')
    }, change(1), click('展开文字稿'), nodes => {
      check(nodes, 1, true)
      check(nodes, 0, 'mixed')
      expect(content(nodes)).toContain('已选 3 项 · 序言、港口访谈、后记')
    }, change(0), nodes => {
      for (let i = 0; i < 8; i++) check(nodes, i, true)
      expect(content(nodes)).toContain('已选 5 项')
    }, change(1), nodes => {
      check(nodes, 0, 'mixed')
      check(nodes, 1, false)
      check(nodes, 5, true)
      expect(content(nodes)).toContain('已选 2 项 · 航线图、灯塔照片')
    }, change(0), change(0), nodes => {
      for (let i = 0; i < 8; i++) check(nodes, i, false)
      expect(content(nodes)).toContain('已选 0 项')
    })
  })
})
