import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Children, createElement, isValidElement, useReducer, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import schema from '../../schemas/components-registry.v1.schema.json'
import registry from '../../registry/token-registry.json'
import { catalog } from '../src/lib/catalog'
import { wave7ClassicUiComponents as kit, wave7ClassicUiMetadata as metadata } from '../src/components-kit/wave7-classic-ui'

const ids = ['accordion-faq-search', 'dual-month-range', 'breadcrumb-overflow-menu', 'toast-stack-preview',
  'rating-distribution-card', 'file-preview-card', 'stepper-vertical-checklist', 'kbd-command-hints']
const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave7-classic-ui'

describe('Wave 7 经典交互与排版契约', () => {
  it('独立导出八项，预设完整且不重复', () => {
    const expected = ids.map(id => 'classic-' + id)
    expect(Object.keys(kit)).toEqual(expected)
    expect(metadata.map(item => item.id)).toEqual(expected)
    expect(new Set(catalog.presets.map(p => p.id)).size).toBe(20)
  })

  it.each(metadata)('$id 的 v1 字段、键盘说明、源码与 token 对应', item => {
    const spec = schema.properties.items.items
    expect(Object.keys(JSON.parse(JSON.stringify(item))).sort()).toEqual([...spec.required].sort())
    expect(item.id).toMatch(new RegExp(spec.properties.id.pattern))
    expect(item).toMatchObject({ kind: 'component', category: 'classic-core', tier: 'standard', showpiece: false })
    expect(Object.keys(item.a11y).sort()).toEqual(['keyboard', 'reducedMotion'])
    for (const value of [item.name, item.snippet, ...Object.values(item.a11y)]) expect(value.trim()).toBeTruthy()
    expect(item.compatiblePresets).toEqual(catalog.presets.map(p => p.id))
    expect(item.compatiblePresets).toHaveLength(20)
    expect(kit[item.id]).toMatchObject({ id: item.id, codeSnippet: item.snippet })
    const vars = [...new Set(Array.from(item.snippet.matchAll(/var\((--[\w-]+)\)/g), m => m[1]))]
    expect(vars.length).toBeGreaterThan(0)
    expect(item.tokensUsed.map(path => registry.tokens.find(t => t.path === path)?.css)).toEqual(vars)
  })

  it.each(ids)('%s 双实例 SSR 无 main、重复 ID 或悬空引用', id => {
    const { Demo, codeSnippet } = kit['classic-' + id]
    const html = renderToStaticMarkup(createElement('div', null, createElement(Demo), createElement(Demo)))
    expect(html + codeSnippet).not.toMatch(/<main\b/i)
    expect(html.match(/class="w7u"/g)).toHaveLength(2)
    const targets = Array.from(html.matchAll(/ id="([^"]+)"/g), m => m[1])
    expect(new Set(targets).size).toBe(targets.length)
    for (const [, ref] of html.matchAll(/ (?:for|aria-controls|aria-describedby)="([^"]+)"/g)) expect(targets).toContain(ref)
  })

  it('整个包零裸色，变量已登记，支持焦点与减弱动态效果', () => {
    const files = readdirSync(resolve(root, dir)).filter(name => /\.(tsx?|css)$/.test(name)).map(name => dir + '/' + name)
    const report = execFileSync(process.execPath, ['scripts/verify-invariants.mjs', '--target', '.', '--files', files.join(','), '--json'],
      { cwd: root, encoding: 'utf8' })
    expect(JSON.parse(report).summary).toMatchObject({ errors: 0, warnings: 0, filesScanned: files.length })
    const source = files.map(path => readFileSync(resolve(root, path), 'utf8')).join('\n')
    expect(source).not.toMatch(/#[a-f0-9]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(/i)
    for (const [, name] of source.matchAll(/var\((--[\w-]+)\)/g)) {
      expect(registry.tokens.some(token => token.css === name), name).toBe(true)
    }
    expect(source).toContain(':focus-visible')
    expect(source).toMatch(/prefers-reduced-motion: reduce[\s\S]*transition: none; animation: none/)
  })
})

function keyboard(key: string) {
  return { key, preventDefault: vi.fn(), stopPropagation: vi.fn(), nativeEvent: { isComposing: false } }
}

type Control = {
  children?: ReactNode
  hidden?: boolean
  disabled?: boolean
  value?: string
  role?: string
  tabIndex?: number
  'aria-label'?: string
  'aria-expanded'?: boolean
  'aria-pressed'?: boolean
  onClick?: () => void
  onKeyDown?: (event: ReturnType<typeof keyboard>) => void
  onChange?: (event: { currentTarget: { value: string } }) => void
}

function content(tree: ReactNode): string {
  return Children.toArray(tree).map(node => isValidElement<Control>(node)
    ? node.props.hidden ? '' : content(node.props.children)
    : String(node)).join('')
}

function visible(tree: ReactNode): Control[] {
  return Children.toArray(tree).flatMap(node => isValidElement<Control>(node) && !node.props.hidden
    ? [node.props, ...visible(node.props.children)] : [])
}

type Step = (get: (name: string) => Control, all: Control[], text: string) => void

// 与前几波相同，在 SSR 探针中逐步触发真实处理器，读取每次重绘的可见节点。
function run(id: string, ...steps: Step[]) {
  const { Demo } = kit['classic-' + id]
  function Probe() {
    const [index, next] = useReducer((n: number) => n + 1, 0)
    const tree = Demo({}) as ReactNode
    if (steps[index]) {
      const nodes = visible(tree)
      steps[index](name => {
        const node = nodes.find(n => n['aria-label'] === name || n.role === name)
          ?? nodes.find(n => n.onClick && content(n.children) === name)
        if (!node) throw new Error(id + ' 缺少可见控件 ' + name)
        return node
      }, nodes, content(tree))
      next()
    }
    return tree
  }
  return renderToStaticMarkup(createElement(Probe))
}

const click = (name: string): Step => get => {
  expect(get(name).disabled).not.toBe(true)
  get(name).onClick!()
}
const fill = (value: string): Step => (_, all) => all.find(n => n.onChange)!.onChange!({ currentTarget: { value } })
const shows = (value: string): Step => (_, __, text) => expect(text).toContain(value)
const excludes = (value: string): Step => (_, __, text) => expect(text).not.toContain(value)

afterEach(() => { vi.useRealTimers() })

describe('八个交互示例', () => {
  it('检索问题与答案，批量操作只影响命中项，空结果禁用', () => {
    run(ids[0], click('全部展开'), fill('pdf'), excludes('如何邀请成员？'), shows('图稿支持'),
      click('全部收起'), excludes('图稿支持'), fill('邀请'), shows('团队设置'), fill('无匹配'),
      get => expect(get('全部展开').disabled).toBe(true), fill(''), click('可以导出哪些格式？'),
      get => expect(get('可以导出哪些格式？')['aria-expanded']).toBe(true))
  })

  it('跨年近 7 天与 30 天包含今天，本季度覆盖闰日，翻月保留范围', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2024, 0, 2, 23, 50))
    run(ids[1], shows('2023-12-27 至 2024-01-02 · 7 天'), click('近 30 天'),
      shows('2023-12-04 至 2024-01-02 · 30 天'), click('本季度'), shows('2024-01-01 至 2024-03-31 · 91 天'),
      get => expect(get('2024-02-29')['aria-pressed']).toBe(true), click('下个月'),
      get => expect(get('2024-03-31')['aria-pressed']).toBe(true), click('近 7 天'),
      shows('2023-12-27 至 2024-01-02 · 7 天'))
  })

  it('方向键跨月保持一个焦点，允许倒选和单日范围', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 2, 31))
    run(ids[1], get => get('2026-03-31').onKeyDown!(keyboard('ArrowRight')),
      (get, all) => {
        expect(all.filter(n => n.tabIndex === 0)).toHaveLength(1)
        expect(get('2026-04-01').tabIndex).toBe(0)
      }, click('2026-04-01'), shows('请选择结束日期'), click('2026-03-29'),
      shows('2026-03-29 至 2026-04-01 · 4 天'), click('上个月'), click('2026-03-01'), click('2026-03-01'),
      shows('2026-03-01 至 2026-03-01 · 1 天'))
  })

  it('面包屑按深度折叠，键盘展开、Esc 收起、选择层级与恢复', () => {
    run(ids[2], excludes('设计部'), get => get('中间层级').onKeyDown!(keyboard('ArrowDown')),
      get => expect(get('中间层级')['aria-expanded']).toBe(true), shows('品牌档案'), (_, all) => {
        const e = keyboard('Escape')
        all.find(n => n.onKeyDown && !n.onClick)!.onKeyDown!(e)
        expect(e.stopPropagation).toHaveBeenCalled()
      }, excludes('品牌档案'), click('中间层级'), click('摄影'), shows('4 层 · 摄影'), shows('设计部'),
      (_, all) => expect(all.some(n => n['aria-label'] === '中间层级')).toBe(false), click('恢复完整路径'), shows('7 层 · 定稿'))
  })

  it('四类通知可重复触发，按唯一编号移除并清空', () => {
    run(ids[3], click('全部清空'), click('成功'), click('警告'), click('错误'), click('信息'), click('成功'),
      shows('5 条通知'), shows('上传失败'), shows('容量仅剩'), click('关闭成功通知 2'),
      shows('4 条通知'), shows('修改已保存'), click('全部清空'), shows('暂无通知'),
      get => expect(get('全部清空').disabled).toBe(true))
  })

  it('星级条与实际评价条数对应，筛选及再次点击复位', () => {
    run(ids[4], get => {
      for (const [i, count] of [5, 2, 1, 1, 1].entries()) {
        expect(get((5 - i) + ' 星，' + count + ' 条，占 ' + count * 10 + '%').onClick).toBeDefined()
      }
    }, click('4 星，2 条，占 20%'), shows('点阵清晰'), excludes('钢笔'), click('1 星，1 条，占 10%'),
      shows('封面有折痕'), excludes('点阵清晰'), click('1 星，1 条，占 10%'), shows('全部 · 10 条评价'))
  })

  it('四种附件预览，取消和切换均撤销待确认操作，移空可恢复', () => {
    run(ids[5], shows('12 页'), click('图片'), shows('1920 × 1080'), click('移除'), click('取消'),
      shows('远山.png'), click('表格'), shows('1,500'), click('移除'), click('压缩包'), excludes('确认移除'),
      shows('版权说明.txt'), click('移除'), click('确认移除'), shows('已移除 源稿.zip'),
      click('移除'), click('确认移除'), click('移除'), click('确认移除'), click('移除'), click('确认移除'),
      click('恢复示例附件'), shows('冬季刊.pdf'))
  })

  it('不能跳步，校验空白和邮箱，全部完成后回改会重新锁定后续步骤', () => {
    run(ids[6], get => expect(get('指定负责人待解锁').disabled).toBe(true), fill('  '), click('标记完成'),
      shows('请输入项目名称'), fill('冬季刊'), click('标记完成'), fill('test@'), click('标记完成'),
      shows('请输入有效的邮箱地址'), fill('test@example.com'), click('标记完成'), fill('封面定稿'),
      (_, all) => all.find(n => n.onChange)!.onKeyDown!(keyboard('Enter')), shows('全部完成 · 3 / 3'),
      click('创建项目已完成'), fill('春季刊'), shows('已完成 · 0 / 3'),
      get => expect(get('提交审核待解锁').disabled).toBe(true), click('标记完成'),
      (_, all) => expect(all.find(n => n.onChange)?.value).toBe('test@example.com'))
  })

  it('平台切换保留命令分类，修饰键同步更新', () => {
    run(ids[7], shows('⌘⇧F'), click('编辑'), excludes('全局搜索'), click('Windows'), shows('CtrlShiftC'),
      excludes('⌘'), excludes('切换侧栏'), click('视图'), shows('CtrlB'), click('全部'), shows('CtrlShiftF'),
      click('macOS'), shows('⌘K'))
  })
})
