import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { Children, createElement, isValidElement, useReducer, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import schema from '../../schemas/components-registry.v1.schema.json'
import registry from '../../registry/token-registry.json'
import { catalog } from '../src/lib/catalog'
import { wave4ClassicAppComponents as kit, wave4ClassicAppMetadata as metadata } from '../src/components-kit/wave4-classic-app'
import { copySample } from '../src/components-kit/wave4-classic-app/Tools'

const ids = ['filter-bar', 'carousel-slider', 'collapsible-sidebar', 'status-badge-matrix',
  'copy-code-block', 'currency-input', 'keyboard-shortcut-bar', 'inline-editable-field'].map(id => 'classic-' + id)
const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave4-classic-app'
const css = readFileSync(resolve(root, dir, 'wave4-classic-app.css'), 'utf8')

describe('应用组件包契约', () => {
  it('八项独立导出，覆盖 20 套预设', () => {
    expect(Object.keys(kit)).toEqual(ids)
    expect(metadata.map(item => item.id)).toEqual(ids)
    expect(new Set(catalog.presets.map(p => p.id)).size).toBe(20)
  })

  it.each(ids)('%s 序列化符合 v1 闭合字段，片段与 token 映射一致', id => {
    const item = metadata.find(entry => entry.id === id)!
    const spec = schema.properties.items.items
    expect(Object.keys(JSON.parse(JSON.stringify(item))).sort()).toEqual([...spec.required].sort())
    expect(item.id).toMatch(new RegExp(spec.properties.id.pattern))
    expect(item).toMatchObject({ kind: 'component', category: 'classic-core', tier: 'standard', showpiece: false })
    expect(Object.keys(item.a11y).sort()).toEqual(['keyboard', 'reducedMotion'])
    for (const text of [item.name, item.a11y.keyboard, item.a11y.reducedMotion]) expect(text.trim()).toBeTruthy()
    expect(item.compatiblePresets).toEqual(catalog.presets.map(p => p.id))
    expect(kit[id].id).toBe(id)
    expect(kit[id].codeSnippet).toBe(item.snippet)
    const vars = [...new Set(Array.from(item.snippet.matchAll(/var\((--[\w-]+)\)/g), m => m[1]))]
    expect(vars.length).toBeGreaterThan(0)
    expect(item.tokensUsed.map(path => registry.tokens.find(t => t.path === path)?.css)).toEqual(vars)
    for (const variable of vars) expect(css).toContain('var(' + variable + ')')
  })

  it.each(ids)('%s 多实例 SSR 不含 main、重复 ID 或悬空引用', id => {
    const { Demo } = kit[id]
    const html = renderToStaticMarkup(createElement('div', null, createElement(Demo), createElement(Demo)))
    expect(html).toContain('class="w4a"')
    expect(html + kit[id].codeSnippet).not.toMatch(/<main\b/i)
    const targets = Array.from(html.matchAll(/ id="([^"]+)"/g), m => m[1])
    expect(new Set(targets).size).toBe(targets.length)
    for (const [, ref] of html.matchAll(/ (?:for|aria-controls|aria-describedby)="([^"]+)"/g)) expect(targets).toContain(ref)
  })

  it('整个目录通过门禁，保留焦点轮廓，减少动态效果时禁用滑动和过渡', () => {
    const files = readdirSync(resolve(root, dir)).map(name => dir + '/' + name)
    const report = execFileSync(process.execPath, ['scripts/verify-invariants.mjs', '--target', '.', '--files', files.join(','), '--json'],
      { cwd: root, encoding: 'utf8' })
    expect(JSON.parse(report).summary).toMatchObject({ errors: 0, warnings: 0, filesScanned: files.length })
    for (const file of files) expect(readFileSync(resolve(root, file), 'utf8')).not.toMatch(/#[a-f0-9]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(/i)
    expect(css).toContain(':focus-visible')
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*transition: none; animation: none/)
  })
})

// 沿用 Wave 3 的内存探针，逐次调用组件的事件处理器并读取下一轮渲染结果。
function keyboard(key: string, isComposing = false) {
  return { key, nativeEvent: { isComposing }, preventDefault: vi.fn(), stopPropagation: vi.fn() }
}
type Control = {
  children?: ReactNode
  role?: string
  value?: string
  disabled?: boolean
  hidden?: boolean
  'aria-current'?: string
  'aria-expanded'?: boolean
  'aria-pressed'?: boolean
  'aria-invalid'?: boolean
  'aria-label'?: string
  'data-wrap'?: boolean
  onKeyDown?: (event: ReturnType<typeof keyboard>) => void
  onClick?: () => void
  onChange?: (event: { currentTarget: { value: string } }) => void
}

function flatten(tree: ReactNode): Control[] {
  return Children.toArray(tree).flatMap(node => isValidElement<Control>(node) ? [node.props, ...flatten(node.props.children)] : [])
}
type Step = (get: (label: string) => Control, nodes: Control[]) => void
function run(name: string, ...steps: Step[]) {
  const { Demo } = kit['classic-' + name]
  function Probe() {
    const [i, advance] = useReducer((n: number) => n + 1, 0)
    const tree = Demo({}) as ReactNode
    if (steps[i]) {
      const nodes = flatten(tree)
      steps[i](label => {
        const match = nodes.find(n => n['aria-label'] === label || n.role === label)
          ?? nodes.find(n => Children.toArray(n.children).includes(label))
        if (!match) throw new Error(name + ' 缺少 ' + label)
        return match
      }, nodes)
      advance()
    }
    return tree
  }
  return renderToStaticMarkup(createElement(Probe))
}
const click = (name: string): Step => get => get(name).onClick!()
const change = (name: string, value: string): Step => get => get(name).onChange!({ currentTarget: { value } })
const key = (name: string, value: string): Step => get => {
  const event = keyboard(value)
  get(name).onKeyDown!(event)
  expect(event.preventDefault).toHaveBeenCalledOnce()
}

it('分类和状态取交集，移除条件、反向排序和清空同步更新列表与播报', () => {
  const html = run('filter-bar', change('状态', '待审核'), get => {
    expect(get('status').children).toContain(1)
    expect(get('移除分类筛选 图册')).toBeDefined()
  }, change('分类', '音频'), get => expect(get('status').children).toContain(0),
  click('移除状态筛选 待审核'), change('排序', '最早优先'), click('移除分类筛选 音频'), (_, nodes) => {
    const titles = nodes.map(n => n.children).filter(text => text === '潮汐手册' || text === '海上电台')
    expect(titles).toEqual(['海上电台', '潮汐手册'])
  }, click('清空全部'), get => {
    expect(get('清空全部').disabled).toBe(true)
    expect(get('排序').value).toBe('')
    expect(get('status').children).toContain(5)
  })
  expect(html.indexOf('潮汐手册')).toBeLessThan(html.indexOf('海上电台'))
})

it('轮播首尾循环，圆点、箭头和键盘使用同一索引', () => {
  const html = run('carousel-slider', key('海岸画廊', 'ArrowLeft'),
    get => expect(get('第 3 张 落日山脊')['aria-pressed']).toBe(true),
    click('下一张'), get => expect(get('第 1 张 晨雾入湾')['aria-pressed']).toBe(true),
    click('第 3 张 落日山脊'), key('海岸画廊', 'ArrowRight'), click('上一张'),
    (_, nodes) => expect(nodes.filter(n => n['aria-pressed'])).toHaveLength(1))
  expect(html).toContain('3 / 3 · 落日山脊')
})

it('各导航分组独立开合，迷你模式保留可访问名称和当前项', () => {
  const html = run('collapsible-sidebar', click('资料库'), click('迷你图标模式'), (get, nodes) => {
    expect(get('资料库')['aria-expanded']).toBe(false)
    expect(get('团队空间')['aria-expanded']).toBe(true)
    expect(nodes.filter(n => n.hidden)).toHaveLength(1)
    expect(get('迷你图标模式')['aria-pressed']).toBe(true)
  }, click('归档'), click('资料库'), (get, nodes) => {
    expect(get('归档')['aria-current']).toBe('page')
    expect(nodes.filter(n => n['aria-current'])).toHaveLength(1)
  })
  expect(html).toContain('data-mini="true"')
  expect(html).not.toContain('>最近访问</button>')
})

it('四种状态有独立的文本、语义点和服务详情', () => {
  for (const [name, status, tone, detail] of [
    ['文件同步', '在线', 'success', '同步正常'], ['全文检索', '降级', 'warning', '索引重建'],
    ['归档服务', '维护', 'info', '存储卷'], ['邮件通知', '故障', 'destructive', '邮件网关'],
  ]) {
    const html = run('status-badge-matrix', click(name + ' ' + status))
    expect(html).toContain('data-tone="' + tone + '">' + status)
    expect(html).toContain(name + ' · ' + status)
    expect(html).toContain(detail)
  }
})

it('代码行号可隐藏，自动换行可独立启用', () => {
  const html = run('copy-code-block', click('行号'), click('自动换行'), get => {
    expect(get('行号')['aria-pressed']).toBe(false)
    expect(get('自动换行')['aria-pressed']).toBe(true)
    expect(get('示例代码')['data-wrap']).toBe(true)
  })
  expect(html).toContain('TypeScript')
  expect(html).not.toContain('aria-hidden="true">1</span>')
  expect(html).toContain('role="status"')
})

it('复制只写原始代码，剪贴板拒绝时返回可操作提示', async () => {
  const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('denied'))
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  try {
    expect(await copySample()).toBe('代码已复制')
    expect(writeText.mock.calls[0][0]).toMatch(/^const projects = .+\n\nfunction findProject\(query: string\) \{\n  return .+\n\}$/)
    expect(await copySample()).toContain('手动复制')
    expect(writeText).toHaveBeenCalledTimes(2)
  } finally {
    vi.unstubAllGlobals()
  }
})

it('金额按币种分组和校验，换币不截断原值，快捷金额恢复有效预览', () => {
  const html = run('currency-input', change('金额', '12345.67'), change('币种', 'JPY'), get => {
    expect(get('金额')['aria-invalid']).toBe(true)
    expect(get('金额').value).toBe('12345.67')
    expect(get('alert').children).toContain('日元')
  }, click('10000'), get => expect(get('金额')['aria-invalid']).toBe(false))
  expect(html).toContain('10,000')
  expect(html).not.toContain('10,000.00')
  expect(run('currency-input', change('币种', 'USD'), change('金额', '12345.67'))).toContain('12,345.67')
})

it.each(['', '-1', '1.234', '5e4', '1,000', '1234567890123'])('金额拒绝非法输入 "%s"', raw => {
  expect(run('currency-input', change('金额', raw))).toContain('role="alert"')
})

it('快捷键支持分组、按键和操作名过滤，点击只播报模拟结果', () => {
  const html = run('keyboard-shortcut-bar', change('过滤快捷键', '导航'), (_, nodes) => {
    expect(nodes.filter(n => n.role === 'group')).toHaveLength(1)
  }, change('过滤快捷键', '不存在'), get => expect(get('status').children).toContain('没有匹配'),
  change('过滤快捷键', ' shift '), click('另存为'))
  expect(html).toContain('<kbd>Shift</kbd>')
  expect(html).toContain('已模拟触发：另存为')
  expect(html).not.toContain('快速查找')
  expect(run('keyboard-shortcut-bar', change('过滤快捷键', '保存'))).toContain('保存文稿')
})

it('空值不能保存，输入法回车不提交，保存后 Esc 还原最新值', () => {
  const html = run('inline-editable-field', click('编辑项目名称 沿岸漫步'), change('项目名称', '  '), click('保存'),
    get => expect(get('alert').children).toContain('不能为空'), change('项目名称', '  海岸图册 '), get => {
      const event = keyboard('Enter', true)
      get('项目名称').onKeyDown!(event)
      expect(event.preventDefault).not.toHaveBeenCalled()
    }, key('项目名称', 'Enter'), click('编辑项目名称 海岸图册'), change('项目名称', '临时修改'), (_, nodes) => {
      const event = keyboard('Escape')
      nodes.find(n => n.onKeyDown && !n['aria-label'])!.onKeyDown!(event)
      expect(event.stopPropagation).toHaveBeenCalledOnce()
    }, click('编辑项目名称 海岸图册'), get => expect(get('项目名称').value).toBe('海岸图册'), click('取消'))
  expect(html).toContain('编辑项目名称 海岸图册')
  expect(html).not.toContain('临时修改')
})
