import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { Children, createElement, isValidElement, useReducer, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import schema from '../../schemas/components-registry.v1.schema.json'
import tokens from '../../registry/token-registry.json'
import catalog from '../src/generated/catalog.json'
import { wave5ClassicOpsComponents as demos, wave5ClassicOpsMetadata as metadata } from '../src/components-kit/wave5-classic-ops'
import { describeSchedule } from '../src/components-kit/wave5-classic-ops/Schedule'

const ids = [
  'classic-org-chart-tree', 'classic-gantt-mini-bar', 'classic-cron-schedule-picker', 'classic-permission-matrix',
  'classic-diff-stat-pill', 'classic-keyboard-macro-recorder', 'classic-multi-currency-switcher', 'classic-sla-uptime-strip',
]
const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave5-classic-ops'
const spec = schema.properties.items.items
const registered = new Map(tokens.tokens.map(t => [t.css, t.path]))

describe('运维组件导出与样式契约', () => {
  it('精确导出 8 项，全量覆盖 20 套预设', () => {
    expect(Object.keys(demos)).toEqual(ids)
    expect(metadata.map(m => m.id)).toEqual(ids)
    const presets = readdirSync(join(root, 'presets')).filter(f => f.endsWith('.preset.json')).sort()
    expect(presets).toHaveLength(20)
    expect(catalog.presets.map(p => p.id + '.preset.json').sort()).toEqual(presets)
  })

  it.each(ids)('%s 可序列化为 v1，HTML 片段与令牌对应', id => {
    const item = metadata.find(m => m.id === id)!
    expect(Object.keys(JSON.parse(JSON.stringify(item))).sort()).toEqual([...spec.required].sort())
    expect(item).toMatchObject({ kind: 'component', category: 'classic-core', tier: 'standard', showpiece: false })
    expect(item.name).toMatch(/\S/)
    expect(id).toMatch(new RegExp(spec.properties.id.pattern))
    expect(item.a11y.keyboard).toContain('Tab')
    expect(item.a11y.reducedMotion).toContain('减少动态效果')
    expect(item.compatiblePresets).toEqual(catalog.presets.map(p => p.id))
    expect(new Set(item.tokensUsed).size).toBe(item.tokensUsed.length)
    for (const path of item.tokensUsed) expect(tokens.tokens.some(t => t.path === path)).toBe(true)
    expect(item.snippet).toMatch(/^<.+var\(--/)
    for (const [, css] of item.snippet.matchAll(/var\((--[\w-]+)\)/g)) {
      expect(item.tokensUsed).toContain(registered.get(css))
    }
    expect(demos[id]).toEqual({ id, Demo: expect.any(Function), codeSnippet: item.snippet })
  })

  it.each(ids)('%s 双实例 SSR 无重复 ID 和 main 地标', id => {
    const { Demo, codeSnippet } = demos[id]
    const html = renderToStaticMarkup(createElement('div', null, createElement(Demo), createElement(Demo)))
    expect(html + codeSnippet).not.toMatch(/<main\b/i)
    expect(html.match(/<section class="w5-ops"/g)).toHaveLength(2)
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1])
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('全目录不变量零错误零警告，变量已登记且动态效果按偏好开启', () => {
    const files = readdirSync(join(root, dir)).filter(f => /\.(tsx?|css)$/.test(f)).map(f => join(dir, f))
    const result = execFileSync(process.execPath, ['scripts/verify-invariants.mjs', '--target', '.',
      '--files', files.join(','), '--json'], { cwd: root, encoding: 'utf8' })
    expect(JSON.parse(result).summary).toMatchObject({ filesScanned: files.length, errors: 0, warnings: 0 })
    const source = files.map(file => readFileSync(join(root, file), 'utf8')).join('\n')
    expect(source).not.toMatch(/#[a-f\d]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(|<main\b/i)
    for (const [, css] of source.matchAll(/var\((--[\w-]+)\)/g)) expect(registered.get(css)).toMatch(/^semantic\./)
    const [base, motion] = readFileSync(join(root, dir, 'wave5-classic-ops.css'), 'utf8')
      .split('@media (prefers-reduced-motion: no-preference)')
    expect(base).toContain(':focus-visible')
    expect(base).not.toMatch(/(?:transition|animation):/)
    expect(motion).toContain('transition:')
  })
})

// 在同一次 SSR 中推进事件和重渲染，保持各实例的 Hook 状态。
type Control = {
  children?: ReactNode, 'aria-label'?: string, 'aria-checked'?: string | boolean,
  checked?: boolean, onClick?: (e: { currentTarget: { focus: () => void } }) => void,
  onChange?: (e: { currentTarget: { value: string } }) => void, onBlur?: () => void,
  onKeyDown?: (e: { key: string, preventDefault: () => void, stopPropagation: () => void }) => void,
  ref?: (node: { indeterminate: boolean }) => void,
}
function controls(tree: ReactNode): Control[] {
  return Children.toArray(tree).flatMap(el => isValidElement<Control>(el)
    ? [el.props, ...controls(el.props.children)] : [])
}
function content(tree: ReactNode): string {
  return Children.toArray(tree).map(el => isValidElement<Control>(el)
    ? content(el.props.children) : String(el)).join('')
}
type Step = (find: (label: string) => Control) => void
function run(id: string, ...steps: Step[]) {
  const { Demo } = demos['classic-' + id]
  function Probe() {
    const [index, advance] = useReducer((i: number) => i + 1, 0)
    const tree = Demo({}) as ReactNode
    if (index < steps.length) {
      const nodes = controls(tree)
      steps[index](label => {
        const match = nodes.find(n => n['aria-label'] === label || (n.onClick && content(n.children) === label))
        if (!match) throw new Error('找不到控件 ' + label)
        return match
      })
      advance()
    }
    return tree
  }
  return renderToStaticMarkup(createElement(Probe))
}
const click = (label: string): Step => find => find(label).onClick!({ currentTarget: { focus: vi.fn() } })
const change = (label: string, value = ''): Step => find => find(label).onChange!({ currentTarget: { value } })
const key = (label: string, key: string, modifiers = {}): Step => find => {
  const preventDefault = vi.fn()
  find(label).onKeyDown!({ key, preventDefault, stopPropagation: vi.fn(), ...modifiers })
  expect(preventDefault).toHaveBeenCalledTimes(key === 'Tab' ? 0 : 1)
}

describe('团队与任务', () => {
  it('逐级展开，收起后选中可见上级并保持整棵树的人数', () => {
    const steps = [click('产品部下属团队'), click('体验设计王乔4 人')]
    const opened = run('org-chart-tree', ...steps)
    expect(opened).toContain('体验设计 · 负责人 王乔 · 直属 4 人 · 合计 4 人')
    expect(opened).toContain('共 30 人')
    const closed = run('org-chart-tree', ...steps, click('产品部下属团队'))
    expect(closed).not.toContain('体验设计')
    expect(closed).toContain('产品部 · 负责人 顾言 · 直属 1 人 · 合计 14 人')
    expect(closed.match(/aria-pressed="true"/g)).toHaveLength(1)
    expect(run('org-chart-tree', ...steps, click('技术中心下属团队'))).not.toContain('平台部')
  })

  it('周月切换保留排期和任务，里程碑播报单日', () => {
    const weekly = run('gantt-mini-bar')
    expect(weekly).toContain('W8')
    expect(weekly).toContain('2 月 8 日至3 月 5 日 · 26 天')
    const monthly = run('gantt-mini-bar', click('正式上线'), click('月'))
    expect(monthly).not.toContain('W8')
    expect(monthly).toContain('正式上线 · 林青 · 3 月 27 日 · 里程碑')
    expect(monthly.match(/data-marker=/g)).toHaveLength(5)
    expect(monthly).toContain('grid-column:55 / 56')
  })

  it('Cron 切换四种模式和字段，月末提示跳过', () => {
    const cron = (...steps: Step[]) => run('cron-schedule-picker', ...steps)
    expect(cron()).toContain('30 9 * * *')
    expect(cron(click('每小时'), change('分钟', '5'))).toContain('5 * * * *')
    expect(cron(click('每周'), change('星期', '0'), change('小时', '18'))).toContain('30 18 * * 0')
    const monthly = cron(click('每月'), change('日期', '31'))
    expect(monthly).toContain('30 9 31 * *')
    expect(monthly).toContain('当月没有该日期时跳过')
  })

  it('北京时间严格取下一次，覆盖跨年、闰日、短月和同星期', () => {
    const options = { minute: 30, hour: 9, weekday: 1, day: 31 }
    const at = (mode: Parameters<typeof describeSchedule>[0]['mode'], time: string, day = 31) =>
      describeSchedule({ ...options, mode, day }, Date.parse(time + '+08:00')).next
    expect(at('每小时', '2026-12-31T23:30')).toBe('2027-01-01 00:30')
    expect(at('每天', '2026-01-01T09:29')).toBe('2026-01-01 09:30')
    expect(at('每周', '2026-01-05T09:30')).toBe('2026-01-12 09:30')
    expect(at('每月', '2026-01-31T19:00')).toBe('2026-03-31 09:30')
    expect(at('每月', '2028-02-28T19:00', 29)).toBe('2028-02-29 09:30')
  })

  it('权限行列联动，半选同步原生属性，净变更可归零', () => {
    const matrix = (...steps: Step[]) => run('permission-matrix', ...steps)
    const row = change('全选值班员行')
    const column = change('全选账单列')
    const result = matrix(row, find => {
      expect(find('值班员 · 账单').checked).toBe(true)
      expect(find('全选值班员行').checked).toBe(true)
      const partial = find('全选账单列')
      expect(partial['aria-checked']).toBe('mixed')
      const node = { indeterminate: false }
      partial.ref!(node)
      expect(node.indeterminate).toBe(true)
    }, column)
    expect(result).toContain('变更 3 项 · 新增 3 · 撤销 0')
    expect(matrix(column, column)).toContain('变更 1 项 · 新增 0 · 撤销 1')
    expect(matrix(row, column, click('撤销变更'))).toContain('变更 0 项')
    expect(matrix(change('观察员 · 监控'), change('观察员 · 监控'))).toContain('变更 0 项')
  })
})

describe('变更、录入和指标', () => {
  it('按文件状态重新汇总行数并隐藏空目录', () => {
    expect(run('diff-stat-pill')).toContain('5 个文件 · +124 / −70')
    const removed = run('diff-stat-pill', click('删除'))
    expect(removed).toContain('1 个文件 · +0 / −54')
    expect(removed).toContain('legacy.ts')
    expect(removed).not.toContain('tests/')
    expect(run('diff-stat-pill', click('新增'))).toContain('2 个文件 · +55 / −0')
    expect(run('diff-stat-pill', click('修改'))).toContain('2 个文件 · +69 / −16')
  })

  it('快捷键冲突后可继续录制，恢复默认或取消时不误覆盖', () => {
    const start = click('录制快捷键')
    const combo = (name: string) => key('取消录制', name, { ctrlKey: true })
    const recorder = (...steps: Step[]) => run('keyboard-macro-recorder', start, ...steps)
    expect(recorder(key('取消录制', 'Enter'))).toContain('已取消')
    expect(recorder(combo('k'))).toContain('命令面板」冲突')
    expect(recorder(key('取消录制', 'a'))).toContain('请同时按修饰键')
    expect(recorder(combo('k'), combo('j'))).toContain('已绑定 Ctrl + J')
    expect(recorder(combo('j'), click('恢复默认'))).toContain('已恢复 Ctrl + Shift + R')
    expect(recorder(combo('j'), start, combo('Escape'))).toContain('aria-label="Ctrl + J"')
    expect(recorder(combo('Tab'), find => find('取消录制').onBlur!())).toContain('保留原快捷键')
  })

  it('同一金额按基准交叉换算，调整精度并处理空值和零', () => {
    const fx = (...steps: Step[]) => run('multi-currency-switcher', ...steps)
    expect(fx()).toContain('720.00')
    expect(fx(change('基准币种', 'CNY'), change('金额', '72'), click('4 位'))).toContain('10.0000')
    expect(fx(change('金额', '10'), click('0 位'))).toContain('1,500')
    expect(fx(change('金额', '0'))).toContain('>0.00</td>')
    expect(fx(change('金额', ''))).toContain('请输入')
    expect(fx(change('金额', '-1'))).not.toContain('NaN')
  })

  it('90 日原始分钟汇总、单焦点游标、首末边界和事件播报', () => {
    const strip = (...steps: Step[]) => run('sla-uptime-strip', ...steps)
    const first = '01-01 · 正常 · 100.00%'
    const last = '03-31 · 正常 · 100.00%'
    const html = strip()
    expect(html.match(/<button /g)).toHaveLength(90)
    expect(html.match(/tabindex="0"/g)).toHaveLength(1)
    expect(html).toContain('99.958%')
    expect(html).toContain('55 分钟')
    expect(strip(key(last, 'Home'), key(first, 'ArrowLeft'))).toContain(first + '</output>')
    expect(strip(key(first, 'End'), key(last, 'ArrowRight'), key(last, 'Tab'))).toContain(last + '</output>')
    const event = strip(click('02-07 · 正常 · 100.00%'), key('02-07 · 正常 · 100.00%', 'ArrowRight'))
    expect(event).toContain('02-08 · 中断 · 97.08% · 网关中断，已切换备用节点 · 42 分钟</output>')
    expect(event.match(/tabindex="0"/g)).toHaveLength(1)
  })
})
