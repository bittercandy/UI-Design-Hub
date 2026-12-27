import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Children, createElement, isValidElement, useReducer, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import schema from '../../schemas/components-registry.v1.schema.json'
import registry from '../../registry/token-registry.json'
import { catalog } from '../src/lib/catalog'
import { wave8ClassicFormsComponents as kit, wave8ClassicFormsMetadata as metadata } from '../src/components-kit/wave8-classic-forms'

import { advanceUploads } from '../src/components-kit/wave8-classic-forms/Queue'
import { copySecret } from '../src/components-kit/wave8-classic-forms/Editing'

const ids = ['combobox-async-search', 'date-time-tz-picker', 'slider-dual-bounds', 'segmented-pill-switch',
  'inline-tag-autocomplete', 'file-upload-queue', 'form-dirty-guard-bar', 'masked-secret-input']
const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave8-classic-forms'

describe('Wave 8 经典表单与输入契约', () => {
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
    expect(Object.getOwnPropertyDescriptor(item, 'showpiece')?.enumerable).toBe(false)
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
    expect(html.match(/class="w8f"/g)).toHaveLength(2)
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
    expect(source).not.toMatch(/<main\b|\p{Extended_Pictographic}/iu)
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
  id?: string
  value?: string | number
  min?: number
  max?: number
  step?: number
  type?: string
  'aria-activedescendant'?: string
  'aria-valuenow'?: number
  'aria-selected'?: boolean
  onFocus?: () => void
  role?: string
  tabIndex?: number
  'aria-label'?: string
  'aria-expanded'?: boolean
  'aria-pressed'?: boolean
  onClick?: () => void | Promise<void>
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
        const node = nodes.find(n => n['aria-label'] === name || n.role === name || n.type === name)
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
const fill = (value: string, index = 0): Step => (_, all) =>
  all.filter(n => n.onChange)[index].onChange!({ currentTarget: { value } })
const key = (name: string, k: string): Step => get => get(name).onKeyDown!(keyboard(k))
const shows = (value: string): Step => (_, __, text) => expect(text).toContain(value)
const excludes = (value: string): Step => (_, __, text) => expect(text).not.toContain(value)
const wait = (ms: number): Step => () => { vi.advanceTimersByTime(ms) }

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('异步联想与标签输入', () => {
  const press = (k: string) => key('combobox', k)
  it('快速输入取消旧检索，加载和无结果均由 status 播报，Esc 不会被异步结果重新打开', () => {
    vi.useFakeTimers()
    run(ids[0], fill('编辑'), wait(180), fill('不存在'), wait(120),
      get => expect(content(get('status').children)).toContain('正在加载'),
      wait(180), get => expect(content(get('status').children)).toContain('无匹配结果'),
      fill('上海'), press('Escape'), wait(300), excludes('设计部'),
      get => expect(get('combobox')['aria-expanded']).toBe(false))
  })

  it('上下键循环并绑定活动项，Enter 确认，输入法组字期间不提前选择', () => {
    vi.useFakeTimers()
    run(ids[0], fill('上海'), wait(300), shows('找到 2 个工作区'), excludes('杭州'),
      press('ArrowUp'), (get, all) => {
        const selected = all.find(n => n['aria-selected'])
        expect(selected?.id).toBe(get('combobox')['aria-activedescendant'])
        expect(content(selected?.children)).toContain('编辑部')
      }, press('ArrowDown'),
      get => get('combobox').onKeyDown!({ ...keyboard('Enter'), nativeEvent: { isComposing: true } }),
      get => expect(get('combobox')['aria-expanded']).toBe(true), press('Enter'),
      shows('已选择 设计部 · 上海'), get => {
        expect(get('combobox').value).toBe('设计部 · 上海')
        expect(get('combobox')['aria-activedescendant']).toBeUndefined()
      })
  })

  it('标签按建议补全并忽略大小写去重，退格只在输入为空时删除末项', () => {
    run(ids[4], fill('we'), shows('Web'), press('Enter'), shows('已添加 Web'),
      fill('web'), press('Enter'), shows('标签已存在'), press('Backspace'), shows('稿件标签 · 3'),
      fill(''), press('Backspace'), shows('已移除 Web'), fill('印'), click('印刷'), shows('已添加 印刷'),
      click('移除 摄影'), shows('稿件标签 · 2'), fill('自定义'), press('Enter'), shows('已添加 自定义'))
  })
})

describe('时间、范围与分段选择', () => {
  it('日期、时间、半小时时差与跨年换算不依赖机器时区，清空时不抛异常', () => {
    run(ids[1], shows('2026-12-28 01:30'), fill('2028-01-01'), fill('00:15', 1), fill('+05:30', 2),
      shows('2027-12-31 18:45'), fill('-10:00', 2), fill('23:45', 1), shows('2028-01-02 09:45'),
      fill('', 1), shows('请补全日期和时间'))
  })

  it('两端不能交叉，步进按钮和原生范围约束同步', () => {
    run(ids[2], click('提高最小值'), click('降低最大值'), shows('25 至 75 分'),
      fill('95'), shows('75 至 75 分'), get => {
        expect(get('提高最小值').disabled).toBe(true)
        expect(get('降低最大值').disabled).toBe(true)
        expect(get('最小值')).toMatchObject({ max: 75, step: 5 })
        expect(get('最大值')).toMatchObject({ min: 75, step: 5 })
      }, click('降低最小值'), fill('0', 1), shows('70 至 70 分'),
      fill('0'), fill('100', 1), shows('0 至 100 分'))
  })

  it('分段按钮仅一个 Tab 入口与按下状态，支持循环、首尾和点击', () => {
    const selected = (label: string): Step => (_, all) => {
      const active = all.filter(n => n.tabIndex === 0)
      expect(active).toHaveLength(1)
      expect(active).toEqual(all.filter(n => n['aria-pressed']))
      expect(content(active[0].children)).toBe(label)
    }
    run(ids[3], selected('全部 24'), key('全部 24', 'ArrowLeft'), selected('已发布 18'),
      key('已发布 18', 'ArrowRight'), selected('全部 24'), click('待审 6'), shows('待审 · 6 篇'),
      key('待审 6', 'End'), selected('已发布 18'), key('已发布 18', 'Home'), selected('全部 24'))
  })
})

describe('文件、草稿与密钥', () => {
  it('每项都有进度和状态，暂停后继续保留进度，失败重试清零，添加后可移除', () => {
    run(ids[5], click('暂停 封面.pdf'), shows('已暂停'), click('继续 封面.pdf'),
      get => expect(get('封面.pdf上传进度')['aria-valuenow']).toBe(40),
      click('重试 目录.csv'), get => expect(get('目录.csv上传进度')['aria-valuenow']).toBe(0),
      click('添加示例文件'), click('添加示例文件'), click('移除 样稿-1.pdf'),
      (_, all) => {
        const bars = all.filter(n => n.role === 'progressbar')
        expect(bars).toHaveLength(3)
        expect(bars.map(n => n['aria-label'])).toEqual(['封面.pdf上传进度', '目录.csv上传进度', '样稿-2.pdf上传进度'])
        expect(all.filter(n => n.role === 'status')).toHaveLength(4)
      })
  })

  it('只推进活动项，完成时不超过 100%，暂停、失败和已完成项不再推进', () => {
    const files = advanceUploads([
      { name: 'a', state: '上传中', progress: 98 },
      { name: 'b', state: '已暂停', progress: 25 },
      { name: 'c', state: '失败', progress: 15 },
    ])
    expect(files[0]).toEqual({ name: 'a', progress: 100, state: '已完成' })
    expect(files.map(f => f.progress)).toEqual([100, 25, 15])
    expect(advanceUploads(files)).toEqual(files)
  })

  it('还原、手动改回和保存都收起保护条，后续还原以最新保存为准', () => {
    run(ids[6], excludes('还原更改'), fill(''), get => expect(get('保存更改').disabled).toBe(true),
      click('还原更改'), shows('已还原更改'), fill('春季刊'), shows('有未保存的更改'),
      fill('冬季刊'), excludes('保存更改'), fill('春季刊'), fill('全体成员', 1),
      click('保存更改'), shows('已保存更改'), excludes('还原更改'), fill('编辑部', 1),
      click('还原更改'), (_, all) => expect(all.filter(n => n.onChange).map(n => n.value)).toEqual(['春季刊', '全体成员']))
  })

  it('隐藏时静态标记不含原值，短值不泄露前缀，重新生成退出明文', () => {
    const html = run(ids[7])
    expect(html).toContain('demo_••••••••')
    expect(html).not.toContain('7c6e6bd938fa')
    const masked = run(ids[7], click('显示'), fill('abc'), click('隐藏'))
    expect(masked).not.toContain('abc')
    run(ids[7], click('显示'), click('重新生成'), shows('已重新生成密钥'),
      get => expect(get('password').value).toBe(''), click('显示'),
      get => expect(get('text').value).toMatch(/^demo_[a-f0-9]{32}$/))
  })

  it('复制的是完整原值，按实际剪贴板结果反馈成功或拒绝', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    run(ids[7], fill('sample-token'), click('复制密钥'), shows('正在复制'))
    expect(writeText).toHaveBeenCalledWith('sample-token')
    expect(await copySecret('test')).toBe('已复制密钥')
    writeText.mockRejectedValue(new Error('denied'))
    expect(await copySecret('test')).toContain('无法复制')
    vi.stubGlobal('navigator', {})
    expect(await copySecret('test')).toContain('无法复制')
  })
})
