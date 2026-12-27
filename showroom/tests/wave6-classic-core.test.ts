import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { Children, createElement, isValidElement, useReducer, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import schema from '../../schemas/components-registry.v1.schema.json'
import registry from '../../registry/token-registry.json'
import { catalog } from '../src/lib/catalog'
import { wave6ClassicCoreComponents as kit, wave6ClassicCoreMetadata as metadata } from '../src/components-kit/wave6-classic-core'
import { copyText, maskSecret } from '../src/components-kit/wave6-classic-core/Access'
import { findIssues, toJson } from '../src/components-kit/wave6-classic-core/KeyValue'
import { phaseOf, spoken, startCountdown } from '../src/components-kit/wave6-classic-core/Progress'
import { highlight, search } from '../src/components-kit/wave6-classic-core/Search'
import { initialTabs, reduceTabs } from '../src/components-kit/wave6-classic-core/Tabs'

const ids = ['copy-field-row', 'confirm-inline-popover', 'pin-tabs-bar', 'search-highlight-list', 'key-value-editor',
  'countdown-timer-pill', 'multi-step-progress-bar', 'shortcuts-cheat-strip'].map(id => 'classic-' + id)
const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave6-classic-core'
const css = readFileSync(resolve(root, dir, 'wave6-classic-core.css'), 'utf8')

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('经典高频交互组件包契约', () => {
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
    expect(html).toContain('class="w6c"')
    // output 自带 status 语义。
    expect(html).toMatch(/role="status"|<output\b/)
    expect(html + kit[id].codeSnippet).not.toMatch(/<main\b/i)
    const targets = Array.from(html.matchAll(/ id="([^"]+)"/g), m => m[1])
    expect(new Set(targets).size).toBe(targets.length)
    for (const [, ref] of html.matchAll(/ (?:for|aria-controls|aria-describedby|aria-labelledby|aria-activedescendant)="([^"]+)"/g)) {
      expect(targets).toContain(ref)
    }
  })

  it('整个目录通过门禁，零裸色，保留焦点轮廓，减少动态效果时禁用过渡', () => {
    const files = readdirSync(resolve(root, dir)).map(name => dir + '/' + name)
    const report = execFileSync(process.execPath, ['scripts/verify-invariants.mjs', '--target', '.', '--files', files.join(','), '--json'],
      { cwd: root, encoding: 'utf8' })
    expect(JSON.parse(report).summary).toMatchObject({ errors: 0, warnings: 0, filesScanned: files.length })
    for (const file of files) expect(readFileSync(resolve(root, file), 'utf8')).not.toMatch(/#[a-f0-9]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(/i)
    expect(css).toContain(':focus-visible')
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*transition: none; animation: none/)
  })
})

// 与 Wave 5 相同的内存探针：逐次调用组件的事件处理器，并读取下一轮渲染结果。
type Control = {
  children?: ReactNode
  role?: string
  value?: string
  disabled?: boolean
  checked?: boolean
  'aria-label'?: string
  'aria-expanded'?: boolean
  'aria-invalid'?: boolean
  'aria-selected'?: boolean
  'aria-valuenow'?: number
  onKeyDown?: (event: object) => void
  onClick?: (event: object) => void
  onChange?: (event: object) => void
}

function flatten(tree: ReactNode): Control[] {
  return Children.toArray(tree).flatMap(node => isValidElement<Control>(node) ? [node.props, ...flatten(node.props.children)] : [])
}
type Step = (get: (label: string) => Control, nodes: Control[]) => void
function run(id: string, ...steps: Step[]) {
  const { Demo } = kit['classic-' + id]
  let ran = 0
  function Probe() {
    const [i, advance] = useReducer((n: number) => n + 1, 0)
    const tree = Demo({}) as ReactNode
    if (steps[i]) {
      const nodes = flatten(tree)
      steps[i](label => {
        const match = nodes.find(n => n['aria-label'] === label || n.role === label)
          ?? nodes.find(n => Children.toArray(n.children).includes(label))
        if (!match) throw new Error(id + ' 缺少 ' + label)
        return match
      }, nodes)
      ran++
      advance()
    }
    return tree
  }
  const html = renderToStaticMarkup(createElement(Probe))
  expect(ran).toBe(steps.length)
  return html
}
const click = (label: string, focus = vi.fn()): Step => get => {
  expect(get(label).disabled).not.toBe(true)
  get(label).onClick!({ currentTarget: { focus } })
}
const change = (label: string, value: string): Step => get => get(label).onChange!({ currentTarget: { value } })
const key = (label: string, value: string, handled = true, isComposing = false): Step => (get, nodes) => {
  const event = { key: value, nativeEvent: { isComposing }, preventDefault: vi.fn(), stopPropagation: vi.fn() }
  const target = label ? get(label) : nodes.find(n => n.onKeyDown && flatten(n.children).some(c => c.role === 'dialog'))!
  target.onKeyDown!(event)
  expect(event.preventDefault).toHaveBeenCalledTimes(handled ? 1 : 0)
}

describe('凭据复制行', () => {
  it('令牌默认脱敏且不泄漏长度，可切换明文', () => {
    expect(maskSecret('ab-1234')).toHaveLength(maskSecret('a-much-longer-secret-1234').length)
    const masked = run('copy-field-row')
    expect(masked).toContain('••••7f3a')
    expect(masked).not.toContain('demo-token-harbor')
    expect(run('copy-field-row', click('显示访问令牌'))).toContain('value="demo-token-harbor-7f3a"')
    expect(run('copy-field-row', click('显示访问令牌'), click('隐藏访问令牌'))).toBe(masked)
  })

  it('脱敏时仍复制原值，剪贴板拒绝或缺失时返回失败', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    run('copy-field-row', click('复制访问令牌'))
    expect(writeText).toHaveBeenCalledWith('demo-token-harbor-7f3a')
    expect(await copyText('a')).toBe(true)
    writeText.mockRejectedValue(new Error('denied'))
    expect(await copyText('a')).toBe(false)
    vi.stubGlobal('navigator', {})
    expect(await copyText('a')).toBe(false)
  })
})

describe('行内二次确认浮层', () => {
  it('首次点击只打开浮层，Esc 取消并还焦触发按钮', () => {
    const focus = vi.fn()
    const opened = run('confirm-inline-popover', click('停用账单同步密钥', focus))
    expect(opened).toContain('role="dialog"')
    expect(opened).not.toContain('已停用')
    expect(focus).not.toHaveBeenCalled()
    const html = run('confirm-inline-popover', click('停用账单同步密钥', focus), key('', 'Escape'))
    expect(html).not.toContain('role="dialog"')
    expect(html).not.toContain('已停用')
    expect(focus).toHaveBeenCalledOnce()
  })

  it('取消不改数据，确认后停用、播报并还焦，可再启用', () => {
    const focus = vi.fn()
    expect(run('confirm-inline-popover', click('停用账单同步密钥', focus), click('取消'))).not.toContain('已停用')
    const steps = [click('停用账单同步密钥', focus), click('确认停用')]
    const html = run('confirm-inline-popover', ...steps)
    expect(html).toContain('账单同步密钥已停用')
    expect(html).not.toContain('role="dialog"')
    expect(focus).toHaveBeenCalledTimes(2)
    expect(run('confirm-inline-popover', ...steps, click('启用账单同步密钥'))).toContain('账单同步密钥已启用')
  })
})

describe('可固定多页签栏', () => {
  const order = (state: typeof initialTabs) => state.tabs.map(tab => tab.id)

  it('固定项移到固定区末尾，取消后回到普通区开头', () => {
    const pinned = reduceTabs(initialTabs, { type: 'pin', id: '值班日志' })
    expect(order(pinned)).toEqual(['航线总览', '值班日志', '潮汐表', '泊位安排'])
    const back = reduceTabs(pinned, { type: 'pin', id: '航线总览' })
    expect(order(back)).toEqual(['值班日志', '航线总览', '潮汐表', '泊位安排'])
    expect(back.tabs.map(tab => tab.pinned)).toEqual([true, false, false, false])
  })

  it('关闭当前页签激活右侧，末尾则激活左侧，关闭其他页签不切换', () => {
    expect(reduceTabs(initialTabs, { type: 'close', id: '潮汐表' }).active).toBe('泊位安排')
    const last = reduceTabs(initialTabs, { type: 'select', id: '值班日志' })
    expect(reduceTabs(last, { type: 'close', id: '值班日志' }).active).toBe('泊位安排')
    expect(reduceTabs(initialTabs, { type: 'close', id: '值班日志' }).active).toBe('潮汐表')
  })

  it('固定页签不可关闭；连续关闭后按后进先出恢复到原位', () => {
    const blocked = reduceTabs(initialTabs, { type: 'close', id: '航线总览' })
    expect(order(blocked)).toEqual(order(initialTabs))
    expect(blocked.note).toContain('取消固定后才能关闭')
    let state = reduceTabs(initialTabs, { type: 'close', id: '潮汐表' })
    state = reduceTabs(state, { type: 'close', id: '泊位安排' })
    state = reduceTabs(state, { type: 'restore' })
    expect(state.active).toBe('泊位安排')
    state = reduceTabs(state, { type: 'restore' })
    expect(order(state)).toEqual(order(initialTabs))
    expect(state.active).toBe('潮汐表')
    expect(reduceTabs(state, { type: 'restore' })).toBe(state)
  })

  it('恢复时固定区已变长，仍排在固定页签之后', () => {
    let state = reduceTabs(initialTabs, { type: 'close', id: '潮汐表' })
    state = reduceTabs(state, { type: 'pin', id: '泊位安排' })
    state = reduceTabs(state, { type: 'pin', id: '值班日志' })
    expect(order(reduceTabs(state, { type: 'restore' }))).toEqual(['航线总览', '泊位安排', '值班日志', '潮汐表'])
  })

  it('方向键循环、Home/End、Delete，关完后出现空态并可恢复', () => {
    const selected = (name: string): Step => (_, nodes) =>
      expect(Children.toArray(nodes.find(n => n['aria-selected'])!.children)).toContain(name)
    const press = (value: string) => key('打开的页面', value)
    run('pin-tabs-bar', press('End'), selected('值班日志'), press('ArrowRight'), selected('航线总览'),
      press('ArrowLeft'), selected('值班日志'), press('Home'), selected('航线总览'), key('打开的页面', 'a', false))
    const closeAll = [press('Home'), click('取消固定'), press('Delete'), press('Delete'), press('Delete'), press('Delete')]
    expect(run('pin-tabs-bar', ...closeAll)).toContain('页签已全部关闭')
    expect(run('pin-tabs-bar', ...closeAll, click('恢复页签'))).toContain('role="tabpanel"')
  })
})

describe('搜索高亮列表', () => {
  const marked = (text: string, query: string) => renderToStaticMarkup(createElement('p', null, highlight(text, query.split(' '))))

  it('忽略大小写并保留原文，正则字符按字面匹配，长词优先，不注入 HTML', () => {
    expect(marked('轮换 API 密钥', 'api')).toBe('<p>轮换 <mark>API</mark> 密钥</p>')
    expect(marked('a.b (c) axb', 'a.b (c)')).toBe('<p><mark>a.b</mark> <mark>(c)</mark> axb</p>')
    expect(marked('密钥', '密 密钥')).toBe('<p><mark>密钥</mark></p>')
    expect(marked('<img>', 'img')).toBe('<p>&lt;<mark>img</mark>&gt;</p>')
    expect(highlight('原文', [])).toBe('原文')
  })

  it('多个关键词可分别命中标题和正文', () => {
    expect(search('api 429').map(item => item.title)).toEqual(['限制 API 请求频率'])
    expect(search('  ')).toHaveLength(4)
  })

  it('方向键循环选中，输入法组合期间不响应，改词后回到首项', () => {
    const at = (n: number): Step => (_, nodes) =>
      expect(nodes.filter(x => x.role === 'option').findIndex(x => x['aria-selected'])).toBe(n)
    const press = (value: string, handled = true, composing = false) => key('搜索帮助文档', value, handled, composing)
    const html = run('search-highlight-list', at(0), press('ArrowUp'), at(1), press('ArrowDown'), at(0),
      press('ArrowDown', false, true), at(0), press('ArrowDown'), at(1), change('搜索帮助文档', '导出'), at(0))
    expect(html).toContain('<mark>导出</mark>审计日志')
    expect(html).toContain('1 篇文档，已选中导出审计日志')
  })

  it('空态说明关键词并可重置，Esc 清空搜索', () => {
    const empty = run('search-highlight-list', change('搜索帮助文档', '不存在'), get =>
      expect(get('搜索帮助文档')['aria-expanded']).toBe(false))
    expect(empty).toContain('没有同时包含“不存在”的文档')
    expect(empty).not.toContain('role="listbox"')
    expect(run('search-highlight-list', change('搜索帮助文档', '不存在'), click('清空搜索'))).toContain('4 篇文档')
    expect(run('search-highlight-list', key('搜索帮助文档', 'Escape'))).toContain('4 篇文档')
  })
})

describe('键值对编辑器', () => {
  it('请求头不区分大小写判重，环境变量区分，空键名仅在有值时报错', () => {
    const rows = [{ id: 1, key: 'Accept', value: 'a' }, { id: 2, key: ' accept ', value: 'b' }, { id: 3, key: '', value: '' }]
    expect([...findIssues(rows, 'header').keys()]).toEqual([1, 2])
    expect(findIssues(rows, 'env').size).toBe(0)
    expect(findIssues([{ id: 1, key: ' ', value: 'x' }], 'env').get(1)).toBe('请填写键名')
  })

  it('JSON 去除键名首尾空格，跳过空行，正确转义', () => {
    expect(JSON.parse(toJson([{ id: 1, key: ' A ', value: '"引号"\n' }, { id: 2, key: '', value: '' }, { id: 3, key: '__proto__', value: 'x' }])))
      .toEqual(JSON.parse('{"A":"\\"引号\\"\\n","__proto__":"x"}'))
  })

  it('新增、修改、判重、删除与预览联动', () => {
    const add = [click('添加一项'), change('键名 3', 'TZ'), change('值 3', 'UTC')]
    const invalid = run('key-value-editor', ...add)
    expect(invalid.match(/aria-invalid="true"/g)).toHaveLength(2)
    expect(invalid).toContain('2 项需要修改')
    expect(invalid).not.toContain('<pre')
    const html = run('key-value-editor', ...add, click('删除第 1 项'))
    expect(html).toContain('2 项有效')
    expect(html).toContain('&quot;TZ&quot;: &quot;UTC&quot;')
  })

  it('两类数据互不影响，可删到空', () => {
    const html = run('key-value-editor', click('删除第 1 项'), click('删除第 1 项'), get => expect(get('添加一项')).toBeTruthy(),
      click('请求头'), get => expect(get('键名 2').value).toBe('X-Region'), click('环境变量'))
    expect(html).toContain('0 项有效')
    expect(html).toContain('{}')
  })
})

describe('倒计时提醒胶囊', () => {
  it('临期分级与播报文本覆盖边界', () => {
    expect([61, 60, 16, 15, 1, 0].map(phaseOf)).toEqual(['normal', 'soon', 'soon', 'urgent', 'urgent', 'ended'])
    expect([90, 60, 15, 0].map(spoken)).toEqual(['1 分 30 秒', '1 分', '15 秒', '0 秒'])
  })

  it('按实际经过时间倒数，可从剩余时间继续，到零后停止', () => {
    vi.useFakeTimers()
    const update = vi.fn()
    const pause = startCountdown(90_000, update)
    vi.advanceTimersByTime(30_000)
    expect(update).toHaveBeenLastCalledWith(60_000)
    pause()
    vi.advanceTimersByTime(60_000)
    expect(update).toHaveBeenLastCalledWith(60_000)
    startCountdown(60_000, update)
    vi.advanceTimersByTime(60_000)
    expect(update).toHaveBeenLastCalledWith(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('开始、暂停、重置切换按钮与状态', () => {
    const idle = run('countdown-timer-pill', get => expect(get('重置').disabled).toBe(true))
    expect(idle).toContain('尚未开始，共 1 分 30 秒')
    expect(run('countdown-timer-pill', click('开始'), get => expect(get('暂停')).toBeTruthy())).toContain('正在为你保留座位')
    expect(run('countdown-timer-pill', click('开始'), click('重置'))).toBe(idle)
  })
})

describe('子任务阶段进度条', () => {
  it('勾选与取消实时联动总进度，全部完成为 100%', () => {
    const now = (n: number): Step => get => expect(get('progressbar')['aria-valuenow']).toBe(n)
    const toggle = (label: string) => change(label, '')
    run('multi-step-progress-bar', now(44), toggle('安装吧台'), now(56), toggle('安装吧台'), now(44))
    const html = run('multi-step-progress-bar', ...['安装吧台', '调试咖啡机', '挂上招牌', '培训店员', '试营业一天'].map(toggle), now(100))
    expect(html).toContain('已完成 9 / 9 项')
    expect(html.match(/w6c-done/g)).toHaveLength(3)
  })

  it('一次展开一个阶段，再次点击收起', () => {
    const open = (label: string, value: boolean): Step => get => expect(get(label)['aria-expanded']).toBe(value)
    const fit = '装修阶段，1 / 4 项完成'
    const launch = '开业阶段，0 / 2 项完成'
    run('multi-step-progress-bar', open(fit, true), click(launch), open(launch, true), open(fit, false), click(launch), open(launch, false))
  })
})

describe('快捷键速查条', () => {
  it('按视图筛选键帽，切换视图时清除说明', () => {
    const list = run('shortcuts-cheat-strip', click('命令面板，Ctrl 加 K'), click('列表'))
    expect(list.match(/<kbd>/g)).toHaveLength(2)
    expect(list).not.toContain('命令面板')
    expect(list).toContain('2 个快捷键')
    expect(run('shortcuts-cheat-strip', click('列表'), click('全部')).match(/<kbd>/g)).toHaveLength(11)
  })

  it('点击播报功能说明，再次点击收起', () => {
    const pick = click('归档，E')
    expect(run('shortcuts-cheat-strip', pick)).toContain('归档：归档选中的记录，可在 30 天内恢复。')
    expect(run('shortcuts-cheat-strip', pick, pick)).toBe(run('shortcuts-cheat-strip'))
  })
})
