import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Children, createElement, isValidElement, useReducer, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import schema from '../../schemas/components-registry.v1.schema.json'
import tokens from '../../registry/token-registry.json'
import { catalog } from '../src/lib/catalog'
import { wave2ClassicBaseComponents as kit, wave2ClassicBaseMetadata as metadata } from '../src/components-kit/wave2-classic-base'

const ids = ['drawer', 'popover', 'combobox', 'date-picker', 'dropdown-menu', 'breadcrumb', 'stepper', 'segmented-control']
  .map(name => 'classic-' + name)
const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave2-classic-base'
const css = readFileSync(resolve(root, dir, 'wave2-classic-base.css'), 'utf8')

describe('二期基础组件契约', () => {
  it('实现与元数据一一对应，无重复项', () => {
    expect(Object.keys(kit).sort()).toEqual([...ids].sort())
    expect(metadata.map(item => item.id).sort()).toEqual([...ids].sort())
  })

  it.each(ids)('%s 满足 v1 闭合字段与预览契约', id => {
    const item = metadata.find(entry => entry.id === id)!
    expect(item.showpiece).toBe(false)
    expect(Object.keys(JSON.parse(JSON.stringify(item))).sort()).toEqual([...schema.properties.items.items.required].sort())
    expect(item).toMatchObject({ id, tier: 'standard', kind: 'component', category: 'classic-core' })
    expect(item.name.trim()).toBeTruthy()
    expect(item.a11y.keyboard.trim()).toBeTruthy()
    expect(item.a11y.reducedMotion.trim()).toBeTruthy()
    expect(item.compatiblePresets).toEqual(catalog.presets.map(p => p.id))
    expect(kit[id].id).toBe(id)
    expect(kit[id].codeSnippet).toBe(item.snippet)
    expect(item.snippet).toContain('var(--')
    expect(item.tokensUsed.length).toBeGreaterThan(0)
    expect(new Set(item.tokensUsed).size).toBe(item.tokensUsed.length)
    for (const path of item.tokensUsed) {
      const variable = tokens.tokens.find(token => token.path === path)?.css
      expect(variable).toBeDefined()
      expect(item.snippet).toContain('var(' + variable + ')')
      expect(css).toContain('var(' + variable + ')')
    }
  })

  it.each(ids)('%s 可重复 SSR，ARIA 引用均指向唯一节点', id => {
    const { Demo } = kit[id]
    const html = renderToStaticMarkup(createElement('div', null, createElement(Demo), createElement(Demo)))
    expect(html).toContain('class="w2c')
    expect(html).toMatch(/<(button|input)\b/)
    const targets = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1])
    expect(new Set(targets).size).toBe(targets.length)
    for (const [, ref] of html.matchAll(/ (?:for|aria-controls|aria-labelledby)="([^"]+)"/g)) {
      expect(targets).toContain(ref)
    }
  })

  it('作用域样式尊重减少动态效果与键盘焦点', () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*transition: none/)
    expect(css).toContain(':focus-visible')
    expect(css).not.toMatch(/#[a-f0-9]{3,8}\b|\b(?:rgba?|hsla?|oklch)\(/i)
  })

  it('逐个扫描全部实现文件，视觉门禁 0 错误、0 警告', () => {
    const files = readdirSync(resolve(root, dir)).map(name => dir + '/' + name)
    const report = execFileSync(process.execPath,
      ['scripts/verify-invariants.mjs', '--target', '.', '--files', files.join(','), '--json'], { cwd: root, encoding: 'utf8' })
    expect(JSON.parse(report).summary).toMatchObject({ errors: 0, warnings: 0, filesScanned: files.length })
  })
})

// 沿用 classic-base 的 SSR 探针。每次渲染调用一轮真实处理器，检查下一轮的状态与 ARIA。
function keyEvent(key: string, shiftKey = false, isComposing = false) {
  return { key, shiftKey, nativeEvent: { isComposing }, preventDefault: vi.fn(), stopPropagation: vi.fn() }
}

type Control = {
  children?: ReactNode
  role?: string
  id?: string
  tabIndex?: number
  hidden?: boolean
  disabled?: boolean
  'data-active'?: boolean
  'data-side'?: string
  'aria-selected'?: boolean
  'aria-checked'?: boolean
  'aria-current'?: string
  'aria-label'?: string
  'aria-expanded'?: boolean
  'aria-activedescendant'?: string
  onClick?: (e: { currentTarget: { focus: () => void } }) => void
  onChange?: (e: { currentTarget: { value: string } }) => void
  onFocus?: () => void
  onBlur?: () => void
  onKeyDown?: (e: ReturnType<typeof keyEvent>) => void
  onContextMenu?: (e: { clientX: number; clientY: number; preventDefault: () => void
    currentTarget: { getBoundingClientRect: () => { top: number; left: number } } }) => void
}
function controls(tree: ReactNode): Control[] {
  return Children.toArray(tree).flatMap(node => isValidElement<Control>(node)
    ? [node.props, ...controls(node.props.children)] : [])
}
type Step = (find: (name: string) => Control, nodes: Control[]) => void
function interact(name: string, ...steps: Step[]) {
  const { Demo } = kit['classic-' + name]
  function Probe() {
    const [index, advance] = useReducer((n: number) => n + 1, 0)
    const tree = Demo({}) as ReactNode
    if (steps[index]) {
      const nodes = controls(tree)
      steps[index](label => {
        const node = nodes.find(p => p.role === label || p['aria-label'] === label || Children.toArray(p.children).includes(label))
        if (!node) throw new Error(name + ' 缺少 ' + label)
        return node
      }, nodes)
      advance()
    }
    return tree
  }
  return renderToStaticMarkup(createElement(Probe))
}
const click = (label: string, focus = vi.fn()): Step => find => find(label).onClick!({ currentTarget: { focus } })
const key = (label: string, value: string, shift = false): Step => (find, nodes) => {
  const event = keyEvent(value, shift)
  const target = label ? find(label) : nodes.find(node => node.onKeyDown)!
  target.onKeyDown!(event)
  expect(event.preventDefault).toHaveBeenCalledOnce()
}
const input = (value: string): Step => find => find('combobox').onChange!({ currentTarget: { value } })

describe('浮层交互', () => {
  it.each([['从左侧打开', 'left'], ['从右侧打开', 'right']])('%s，Esc 恢复原入口焦点', (button, side) => {
    const focus = vi.fn()
    const html = interact('drawer', click(button, focus), find => {
      expect(find('dialog')['data-side']).toBe(side)
      expect(find(button)['aria-expanded']).toBe(true)
    }, key('dialog', 'Escape'))
    expect(focus).toHaveBeenCalledOnce()
    expect(html).not.toContain('aria-modal="true"')
  })

  it('浮层可重复切换，Esc 关闭', () => {
    interact('popover', click('校对说明'), f => expect(f('dialog').hidden).toBe(false),
      click('校对说明'), f => expect(f('dialog').hidden).toBe(true),
      click('校对说明'), key('', 'Escape'), f => expect(f('校对说明')['aria-expanded']).toBe(false))
  })

  it('菜单箭头跨分组循环，首尾跳转与取消', () => {
    interact('dropdown-menu', key('', 'ArrowUp'), f => expect(f('归档')['data-active']).toBe(true),
      key('', 'ArrowDown'), f => expect(f('打开预览')['data-active']).toBe(true),
      key('', 'End'), key('', 'Home'), key('', 'Escape'), f => expect(f('menu').hidden).toBe(true))
  })

  it('Shift+F10 展开分组菜单并执行选项', () => {
    const html = interact('dropdown-menu', key('', 'F10', true), (f, nodes) => {
      expect(f('menu').hidden).toBe(false)
      expect(nodes.filter(n => n.role === 'group')).toHaveLength(2)
      expect(f('separator')).toBeDefined()
    }, click('复制副本'))
    expect(html).toContain('已选择：复制副本')
  })

  it('右键菜单以局部指针坐标展开', () => {
    const preventDefault = vi.fn()
    const html = interact('dropdown-menu', (_, nodes) => nodes[0].onContextMenu!({
      preventDefault, clientX: 60, clientY: 45, currentTarget: { getBoundingClientRect: () => ({ left: 20, top: 15 }) },
    }))
    expect(preventDefault).toHaveBeenCalledOnce()
    expect(html).toContain('top:30px')
    expect(html).toContain('aria-expanded="true"')
  })
})

describe('多选标签搜索框', () => {
  it('实时过滤，Enter 添加再取消，不产生重复项', () => {
    interact('combobox', input('建筑'), (f, nodes) => {
      expect(nodes.filter(n => n.role === 'option')).toHaveLength(1)
      expect(f('combobox')['aria-activedescendant']).toBe(f('建筑').id)
    }, key('combobox', 'Enter'), (_, nodes) => expect(nodes.filter(n => n.role === 'option' && n['aria-selected'])).toHaveLength(2),
    key('combobox', 'Enter'), f => expect(f('建筑')['aria-selected']).toBe(false))
  })

  it('鼠标勾选、移除标签和空输入退格', () => {
    const html = interact('combobox', f => f('combobox').onFocus!(), click('摄影'),
      click('移除城市'), key('combobox', 'Backspace'))
    expect(html).toContain('尚未选择标签')
  })

  it('方向键循环，Esc 与失焦都收起列表', () => {
    interact('combobox', key('combobox', 'ArrowUp'), f => expect(f('旅行')['data-active']).toBe(true),
      key('combobox', 'ArrowDown'), key('combobox', 'Escape'), f => {
        expect(f('combobox')['aria-expanded']).toBe(false)
        expect(f('combobox')['aria-activedescendant']).toBeUndefined()
      }, input('人'), f => f('combobox').onBlur!(), f => expect(f('combobox')['aria-expanded']).toBe(false))
  })

  it('输入法确认不提交，空结果不引用缺失选项', () => {
    const html = interact('combobox', input('人'), f => {
      const event = keyEvent('Enter', false, true)
      f('combobox').onKeyDown!(event)
      expect(event.preventDefault).not.toHaveBeenCalled()
    }, input('无匹配'), f => expect(f('combobox')['aria-activedescendant']).toBeUndefined())
    expect(html).toContain('没有匹配的标签')
    expect(html).not.toContain('移除人文')
  })
})

describe('刊期日历', () => {
  it('单日选择，翻年后返回保留选择', () => {
    const html = interact('date-picker', click('2026-12-25'), click('下个月'),
      f => expect(f('2027-01-25').tabIndex).toBe(0), click('上个月'))
    expect(html).toContain('role="status">2026-12-25')
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1)
  })

  it('反向跨月选区自动排序，第三次选择重开区间', () => {
    const html = interact('date-picker', click('区间'), click('2026-12-02'), click('上个月'),
      click('2026-11-29'), (f, nodes) => {
        expect(f('status').children).toBe('2026-11-29 至 2026-12-02')
        expect(nodes.filter(n => n['aria-selected'])).toHaveLength(2)
      }, click('2026-11-15'))
    expect(html).toContain('2026-11-15 至 请选择结束日期')
  })

  it('日期网格保留一个 Tab 停靠点，方向键跨年并按周跳转', () => {
    interact('date-picker', click('2026-12-31'), key('2026-12-31', 'ArrowRight'),
      key('2027-01-01', 'ArrowDown'), key('2027-01-08', 'Home'), (f, nodes) => {
        expect(f('2027-01-04').tabIndex).toBe(0)
        expect(nodes.filter(n => n.tabIndex === 0)).toHaveLength(1)
      })
  })

  it('月末翻页钳制到闰日，Shift 翻年钳制到平年二月末', () => {
    interact('date-picker', click('2026-12-31'), key('2026-12-31', 'PageDown', true),
      key('2027-12-31', 'PageDown'), key('2028-01-31', 'PageDown'),
      f => expect(f('2028-02-29').tabIndex).toBe(0), key('2028-02-29', 'PageUp', true),
      f => expect(f('2027-02-28').tabIndex).toBe(0))
  })
})

describe('导航与视图', () => {
  it('中间路径展开与 Esc 折叠，当前页唯一', () => {
    const html = interact('breadcrumb', click('展开中间路径'), f => {
      expect(f('冬季刊')).toBeDefined()
      expect(f('折叠中间路径')['aria-expanded']).toBe(true)
    }, key('', 'Escape'))
    expect(html).not.toContain('冬季刊')
    expect(html.match(/aria-current="page"/g)).toHaveLength(1)
  })

  it('导航至上级后可恢复原路径', () => {
    const html = interact('breadcrumb', click('展开中间路径'), click('期刊'),
      f => expect(f('期刊')['aria-current']).toBe('page'), click('返回《城市漫步》'))
    expect(html).toContain('aria-current="page">城市漫步')
  })

  it('步骤前进、回退与边界禁用', () => {
    interact('stepper', f => expect(f('上一步').disabled).toBe(true), click('下一步'),
      f => expect(f('校对')['aria-current']).toBe('step'), click('上一步'),
      f => expect(f('选稿')['aria-current']).toBe('step'))
  })

  it('完成全部步骤并重新开始', () => {
    const html = interact('stepper', click('下一步'), click('下一步'), click('完成'), (_, nodes) => {
      expect(nodes.filter(n => n['aria-label'] === '已完成')).toHaveLength(3)
      expect(nodes.some(n => n['aria-current'] === 'step')).toBe(false)
    }, click('重新开始'))
    expect(html).toContain('aria-current="step"')
    expect(html).not.toContain('已完成')
  })

  it('分段按键循环，选中项和 Tab 停靠点一致', () => {
    interact('segmented-control', key('列表', 'ArrowLeft'), f => {
      expect(f('时间线')['aria-checked']).toBe(true)
      expect(f('时间线').tabIndex).toBe(0)
    }, key('时间线', 'ArrowRight'), (_, nodes) => {
      expect(nodes.filter(n => n.role === 'radio' && n.tabIndex === 0)).toHaveLength(1)
    })
  })

  it('视图与封面开关互相独立，播报组合状态', () => {
    const html = interact('segmented-control', click('网格'), click('switch'), f => {
      expect(f('switch')['aria-checked']).toBe(false)
      expect(f('网格')['aria-checked']).toBe(true)
    })
    expect(html).toContain('网格视图 · 仅文字')
  })
})
