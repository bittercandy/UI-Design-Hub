import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { Children, createElement, isValidElement, useReducer, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import schema from '../../schemas/components-registry.v1.schema.json'
import tokens from '../../registry/token-registry.json'
import { catalog } from '../src/lib/catalog'
import { contrast, kitPalettes, parseOklch } from '../src/lib/contrast'
import { wave3ClassicFormsComponents as kit, wave3ClassicFormsMetadata as metadata } from '../src/components-kit/wave3-classic-forms'
import { swatchContrast } from '../src/components-kit/wave3-classic-forms/Choices'

const ids = ['otp-input', 'tag-input', 'color-swatch-picker', 'number-stepper', 'split-button',
  'toggle-group', 'transfer-list', 'context-menu'].map(name => 'classic-' + name)
const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave3-classic-forms'
const files = readdirSync(resolve(root, dir)).map(name => dir + '/' + name)
const css = readFileSync(resolve(root, dir, 'wave3-classic-forms.css'), 'utf8')

describe('Wave 3 表单包', () => {
  it('八项导出与元数据一一对应', () => {
    expect(Object.keys(kit)).toEqual(ids)
    expect(metadata.map(m => m.id)).toEqual(ids)
    expect(new Set(catalog.presets.map(p => p.id)).size).toBe(20)
  })

  it.each(ids)('%s 遵守 v1 闭合字段、语义 token 和全预设契约', id => {
    const entry = metadata.find(m => m.id === id)!
    expect(Object.keys(entry).sort()).toEqual([...schema.properties.items.items.required].sort())
    expect(entry).toMatchObject({ category: 'classic-core', tier: 'standard', kind: 'component' })
    expect(entry.showpiece).toBe(false)
    expect(Object.keys(entry.a11y).sort()).toEqual(['keyboard', 'reducedMotion'])
    for (const value of [entry.name, entry.a11y.keyboard, entry.a11y.reducedMotion]) expect(value.trim()).toBeTruthy()
    expect(entry.compatiblePresets).toEqual(catalog.presets.map(p => p.id))
    expect(kit[id].id).toBe(id)
    expect(kit[id].codeSnippet).toBe(entry.snippet)
    expect(entry.snippet).not.toMatch(/<main\b/i)
    const vars = [...new Set(Array.from(entry.snippet.matchAll(/var\((--[\w-]+)\)/g), m => m[1]))]
    expect(vars.length).toBeGreaterThan(0)
    expect(entry.tokensUsed.map(path => tokens.tokens.find(t => t.path === path)?.css)).toEqual(vars)
    for (const name of vars) expect(css).toContain('var(' + name + ')')
  })

  it.each(ids)('%s 重复 SSR 无 main、无重复 id 和悬空引用', id => {
    const { Demo } = kit[id]
    const html = renderToStaticMarkup(createElement('div', null, createElement(Demo), createElement(Demo)))
    expect(html).toContain('class="w3f"')
    expect(html).not.toMatch(/<main\b/i)
    const targets = Array.from(html.matchAll(/ id="([^"]+)"/g), m => m[1])
    expect(new Set(targets).size).toBe(targets.length)
    for (const [, ref] of html.matchAll(/ (?:for|aria-controls|aria-describedby)="([^"]+)"/g)) expect(targets).toContain(ref)
  })

  it('每个实现文件均通过门禁，禁裸色，保留键盘焦点和减少动态效果', () => {
    const report = execFileSync(process.execPath, ['scripts/verify-invariants.mjs', '--target', '.', '--files', files.join(','), '--json'],
      { cwd: root, encoding: 'utf8' })
    expect(JSON.parse(report).summary).toMatchObject({ errors: 0, warnings: 0, filesScanned: files.length })
    for (const file of files) expect(readFileSync(resolve(root, file), 'utf8')).not.toMatch(/#[a-f0-9]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(/i)
    expect(css).toContain(':focus-visible')
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*transition: none/)
  })
})

// 沿用 Wave 2 的 SSR 探针。逐轮调用真实事件处理器，下一轮断言公开状态。
function event(key: string, shiftKey = false, isComposing = false) {
  return { key, shiftKey, nativeEvent: { isComposing }, preventDefault: vi.fn(), stopPropagation: vi.fn(),
    currentTarget: { querySelectorAll: () => [] as unknown[] }, target: {} }
}
type Control = {
  children?: ReactNode
  role?: string
  value?: string
  disabled?: boolean
  checked?: boolean
  hidden?: boolean
  tabIndex?: number
  'aria-label'?: string
  'aria-expanded'?: boolean
  'aria-pressed'?: boolean
  'aria-selected'?: boolean
  'data-tone'?: string
  ref?: { current: unknown } | ((node: unknown) => void)
  onClick?: () => void
  onChange?: (e: { currentTarget: { value: string } }) => void
  onPaste?: (e: { preventDefault: () => void; clipboardData: { getData: () => string } }) => void
  onContextMenu?: (e: { preventDefault: () => void; clientX: number; clientY: number }) => void
  onKeyDown?: (e: ReturnType<typeof event>) => void
  onBlur?: () => void
}
function flatten(tree: ReactNode): Control[] {
  return Children.toArray(tree).flatMap(node => isValidElement<Control>(node) ? [node.props, ...flatten(node.props.children)] : [])
}
type Step = (get: (label: string) => Control, nodes: Control[]) => void
function run(name: string, ...steps: Step[]) {
  const { Demo } = kit['classic-' + name]
  function Probe() {
    const [index, advance] = useReducer((n: number) => n + 1, 0)
    const tree = Demo({}) as ReactNode
    if (steps[index]) {
      const nodes = flatten(tree)
      steps[index](label => {
        const node = nodes.find(n => n.role === label || n['aria-label'] === label) ?? nodes.find(n => Children.toArray(n.children).includes(label))
        if (!node) throw new Error(name + ' 缺少 ' + label)
        return node
      }, nodes)
      advance()
    }
    return tree
  }
  return renderToStaticMarkup(createElement(Probe))
}
const click = (label: string): Step => get => get(label).onClick!()
const change = (label: string, value = ''): Step => get => get(label).onChange!({ currentTarget: { value } })
const press = (label: string, key: string, shift = false): Step => get => {
  const e = event(key, shift)
  get(label).onKeyDown!(e)
  expect(e.preventDefault).toHaveBeenCalledOnce()
}
const bind = (label: string, focus: () => void): Step => get => {
  const ref = get(label).ref!
  const node = { focus, select: vi.fn() }
  if (typeof ref === 'function') ref(node)
  else ref.current = node
}

it('OTP 自动跳格、左右边界、空格退回并从任意位置整串粘贴', () => {
  const first = vi.fn(), second = vi.fn()
  const html = run('otp-input', bind('第 1 位', first), bind('第 2 位', second),
    change('第 1 位', '8'), get => {
      expect(second).toHaveBeenCalledOnce()
      expect(get('第 1 位').value).toBe('8')
    }, press('第 2 位', 'ArrowLeft'), press('第 1 位', 'ArrowRight'), press('第 2 位', 'Backspace'),
    get => {
      expect(first).toHaveBeenCalledTimes(2)
      expect(second).toHaveBeenCalledTimes(2)
      expect(get('第 1 位').value).toBe('')
      const preventDefault = vi.fn()
      get('第 3 位').onPaste!({ preventDefault, clipboardData: { getData: () => '01 2-3456' } })
      expect(preventDefault).toHaveBeenCalledOnce()
    }, (_, nodes) => expect(nodes.filter(n => n.onPaste).map(n => n.value).join('')).toBe('012345'))
  expect(html).toContain('已填满 6 位')
})

it('标签支持组词、逗号和回车、去重、限制数量、退格和原位编辑', () => {
  const field = '新增标签'
  const html = run('tag-input', change(field, 'Art'), get => {
    const e = event('Enter', false, true)
    get(field).onKeyDown!(e)
    expect(e.preventDefault).not.toHaveBeenCalled()
  }, press(field, ','), change(field, ' art '), press(field, 'Enter'),
  get => expect(get('status').children).toBe('标签已存在'),
  change(field, '摄影'), press(field, '，'), change(field, '车站'), press(field, 'Enter'),
  change(field, '河岸'), press(field, 'Enter'), get => expect(get('status').children).toContain('已达上限'),
  change(field), press(field, 'Backspace'), click('编辑 城市'), change('编辑标签', '夜景'), press('编辑标签', 'Enter'))
  expect(html).toContain('编辑 夜景')
  expect(html).not.toMatch(/编辑 (城市|河岸|车站)/)
})

it('数字步长 ±1 和 ±10，钳制两端并禁用对应按钮', () => {
  const field = '印刷份数'
  run('number-stepper', click('减少一份'), press(field, 'PageUp'), press(field, 'ArrowUp'),
    get => expect(get(field).value).toBe('15'), press(field, 'ArrowDown'), press(field, 'PageDown'),
    get => expect(get(field).value).toBe('4'), press(field, 'PageDown'),
    get => expect(get('减少一份').disabled).toBe(true), change(field, '99'), get => get(field).onBlur!(),
    get => {
      expect(get(field).value).toBe('50')
      expect(get('增加一份').disabled).toBe(true)
    })
})

it('色板方向键同步选择、预览与唯一 Tab 入口', () => {
  const focus = vi.fn()
  run('color-swatch-picker', bind('警告', focus), press('主色', 'ArrowDown'), press('成功', 'ArrowRight'),
    (get, nodes) => {
      expect(focus).toHaveBeenCalledOnce()
      expect(get('警告').tabIndex).toBe(0)
      expect(nodes.filter(n => n.tabIndex === 0)).toHaveLength(1)
      expect(nodes.filter(n => n['aria-selected'])).toHaveLength(1)
      expect(nodes.at(-1)?.['data-tone']).toBe('warning')
    }, press('警告', 'End'), press('危险', 'ArrowUp'), press('信息', 'ArrowLeft'),
    get => expect(get('辅助').tabIndex).toBe(0), click('主色'), get => expect(get('主色').tabIndex).toBe(0))
})

it('所有预设的明暗模式都按本地变量计算六对前景和背景的对比度', () => {
  for (const preset of catalog.presets) {
    for (const { vars } of Object.values(kitPalettes[preset.dims.palette])) {
      const style = { getPropertyValue: (key: string) => vars[key] ?? '' }
      for (const name of ['primary', 'secondary', 'info', 'warning', 'success', 'destructive']) {
        const ratio = contrast(parseOklch(vars['--' + name])!, parseOklch(vars['--' + name + '-foreground'])!)
        expect(swatchContrast(style, name)).toBe(ratio.toFixed(2) + '∶1')
      }
    }
  }
  expect(swatchContrast({ getPropertyValue: () => '' }, 'primary')).toBe('—')
})

it('工具栏样式独立多选，对齐强制单选，方向键只移动焦点', () => {
  run('toggle-group', click('斜体'), click('居中'), click('居中'), press('居中', 'ArrowRight'),
    (get, nodes) => {
      expect(nodes.filter(n => n['aria-pressed']).map(n => n['aria-label'])).toEqual(['粗体', '斜体', '居中'])
      expect(get('右对齐').tabIndex).toBe(0)
    }, click('粗体'), click('右对齐'), get => {
      expect(get('居中')['aria-pressed']).toBe(false)
      expect(get('斜体')['aria-pressed']).toBe(true)
      expect(get('粗体')['aria-pressed']).toBe(false)
    })
})

it('双栏过滤全选仅穿梭可见项，隐藏勾选保留，反向单选和计数同步', () => {
  const html = run('transfer-list', change('市集'), change('搜索待选', '车站'), change('全选待选'),
    get => expect(get('加入已选').disabled).toBe(false), click('加入已选'),
    get => {
      expect(get('加入已选').disabled).toBe(true)
      expect(get('旧车站').checked).toBe(false)
    }, change('搜索待选'), get => expect(get('市集').checked).toBe(true),
    change('搜索已选', '后记'), change('后记'), click('移出已选'))
  expect(html).toContain('已移出 1 篇')
  expect(html).toContain('待选 5 篇 · 已选 2 篇，共勾选 1 篇')
})

it('分隔按钮主操作独立，键盘展开副菜单，确认或 Esc 还焦', () => {
  const focus = vi.fn()
  const trigger = '更多发送方式'
  const html = run('split-button', bind(trigger, focus), click('发送定稿'),
    get => expect(get('status').children).toContain('发送定稿'), press(trigger, 'ArrowDown'),
    get => expect(get('menu').hidden).toBe(false), press('menu', 'Escape'),
    get => expect(get(trigger)['aria-expanded']).toBe(false), press(trigger, 'ArrowUp'), click('发送校样'))
  expect(focus).toHaveBeenCalledTimes(2)
  expect(html).toContain('已模拟执行「发送校样」')
})

it('右键和 Shift+F10 展开，分隔、禁用、循环导航与 Esc 还焦', () => {
  const focus = vi.fn(), last = vi.fn()
  const trigger = '城市漫步 · 校样稿'
  const html = run('context-menu', bind(trigger, focus), get => {
    const preventDefault = vi.fn()
    get(trigger).onContextMenu!({ preventDefault, clientX: 56, clientY: 21 })
    expect(preventDefault).toHaveBeenCalledOnce()
  }, get => {
    expect(get('menu').hidden).toBe(false)
    expect(get('separator')).toBeDefined()
    expect(get('移至废纸篓').disabled).toBe(true)
    const e = event('ArrowUp')
    e.currentTarget.querySelectorAll = () => [e.target, { focus: last }]
    get('menu').onKeyDown!(e)
    expect(last).toHaveBeenCalledOnce()
  }, press('menu', 'Escape'), press(trigger, 'F10', true),
  get => expect(get(trigger)['aria-expanded']).toBe(true), click('打开预览'))
  expect(focus).toHaveBeenCalledTimes(2)
  expect(html).toContain('已选择「打开预览」')
  expect(html).toContain('<kbd>')
})
