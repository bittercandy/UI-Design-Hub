import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import registry from '../../registry/components-registry.json'
import tokens from '../../registry/token-registry.json'
import { classicComplexComponents as demos } from '../src/components-kit/classic-complex'
import { commandIndex, matchCommands } from '../src/components-kit/classic-complex/Overlays'
import { nextSort, visibleNodes } from '../src/components-kit/classic-complex/DataTable'
import { pageNumber, tabTarget, togglePanel } from '../src/components-kit/classic-complex/Controls'

const ids = [
  'dialog-drawer', 'command-palette', 'tabs-segmented',
  'data-table', 'accordion-collapsible', 'pagination-stepper',
]
const render = (id: string) => renderToStaticMarkup(createElement(demos[id].Demo))
const attributes = (html: string, name: string) =>
  [...html.matchAll(new RegExp(' ' + name + '="([^"]+)"', 'g'))].map(match => match[1])

describe('classic-complex 契约', () => {
  it('映射表精确覆盖六个 classic-core ID，片段与 CLI 一致', () => {
    expect(Object.keys(demos).sort()).toEqual([...ids].sort())
    for (const id of ids) {
      const entries = registry.items.filter(item => item.id === id)
      expect(entries).toHaveLength(1)
      expect(entries[0]).toMatchObject({ kind: 'component', category: 'classic-core' })
      expect(demos[id]).toEqual({ id, Demo: expect.any(Function), codeSnippet: entries[0].snippet })
      expect(demos[id].codeSnippet).toContain('var(--')
    }
  })

  it.each(ids)('%s 同页双实例可渲染，引用不悬空、ID 无冲突', id => {
    const html = renderToStaticMarkup(createElement('div', null, createElement(demos[id].Demo), createElement(demos[id].Demo)))
    expect(html.match(/class="cc-kit"/g)).toHaveLength(2)
    const targets = attributes(html, 'id')
    expect(new Set(targets).size).toBe(targets.length)
    for (const attr of ['aria-controls', 'aria-labelledby', 'aria-activedescendant']) {
      for (const ref of attributes(html, attr)) expect(targets).toContain(ref)
    }
  })

  it('对话框与抽屉初始关闭，两个触发器分别关联原生模态层', () => {
    const html = render('dialog-drawer')
    expect(html.match(/<dialog\b/g)).toHaveLength(2)
    expect(html).not.toMatch(/<dialog[^>]*\sopen\b/)
    expect(attributes(html, 'aria-haspopup')).toEqual(['dialog', 'dialog'])
    expect(attributes(html, 'aria-controls')).toHaveLength(2)
    expect(attributes(html, 'aria-labelledby')).toHaveLength(2)
  })
})

describe('命令面板', () => {
  it('组合框关联列表、当前项和双平台快捷键', () => {
    const html = render('command-palette')
    expect(html).toContain('aria-keyshortcuts="Meta+k Control+k"')
    expect(html).toContain('role="combobox"')
    expect(html).toContain('role="listbox"')
    expect(attributes(html, 'aria-activedescendant')).toHaveLength(1)
    expect(attributes(html, 'aria-selected')).toEqual(['true', 'false', 'false', 'false'])
  })

  it('过滤支持首尾空白、中文子串与英文大小写', () => {
    expect(matchCommands(' 打开 ').map(c => c.title)).toEqual(['打开草稿箱', '打开收藏夹'])
    expect(matchCommands('  drAFtS ')[0].title).toBe('打开草稿箱')
    expect(matchCommands('  ')).toHaveLength(4)
    expect(matchCommands('xxx')).toEqual([])
  })

  it('按过滤后的长度环绕，空列表和非导航键不产生选中项', () => {
    const results = matchCommands('打开')
    const index = commandIndex(0, 'ArrowUp', results.length)
    expect(index).toBe(1)
    expect(results[index!].result).toContain('收藏夹')
    expect(commandIndex(1, 'ArrowDown', results.length)).toBe(0)
    expect(commandIndex(0, 'ArrowDown', 1)).toBe(0)
    expect(commandIndex(0, 'ArrowUp', 0)).toBeUndefined()
    expect(commandIndex(0, 'Tab', 2)).toBeUndefined()
  })
})

describe('标签、分段、折叠与分页', () => {
  it('标签只保留一个键盘入口，分段选项共用同一原生单选组', () => {
    const html = render('tabs-segmented')
    expect(attributes(html, 'aria-selected')).toEqual(['true', 'false', 'false'])
    expect(attributes(html, 'tabindex').slice(0, 3)).toEqual(['0', '-1', '-1'])
    expect(html.match(/role="tabpanel"/g)).toHaveLength(3)
    expect(html.match(/data-craft-switch-item/g)).toHaveLength(3)
    expect(html.match(/type="radio"/g)).toHaveLength(2)
    const names = attributes(html, 'name')
    expect(names).toHaveLength(2)
    expect(names[0]).toBe(names[1])
    expect(html.match(/ checked=/g)).toHaveLength(1)
  })

  it('左右循环、Home/End 首尾定位，不截获垂直滚动及 Tab', () => {
    expect(tabTarget(0, 'ArrowLeft', 3)).toBe(2)
    expect(tabTarget(2, 'ArrowRight', 3)).toBe(0)
    expect(tabTarget(1, 'Home', 3)).toBe(0)
    expect(tabTarget(1, 'End', 3)).toBe(2)
    for (const key of ['Tab', 'ArrowDown', 'Enter']) expect(tabTarget(1, key, 3)).toBeUndefined()
    expect(tabTarget(0, 'End', 0)).toBeUndefined()
  })

  it('展开第二段保留第一段，可独立收起直至全闭', () => {
    const html = render('accordion-collapsible')
    expect(attributes(html, 'aria-expanded')).toEqual(['true', 'false', 'false'])
    expect(html.match(/ hidden=/g)).toHaveLength(2)
    const initial = [0]
    const both = togglePanel(initial, 1)
    expect(initial).toEqual([0])
    expect(both).toEqual([0, 1])
    expect(togglePanel(both, 0)).toEqual([1])
    expect(togglePanel(togglePanel(both, 1), 0)).toEqual([])
  })

  it('分页与步骤各只有一个当前项，前后翻页不越界', () => {
    const html = render('pagination-stepper')
    expect(attributes(html, 'aria-current').sort()).toEqual(['page', 'step'])
    expect(html).toMatch(/<button[^>]*disabled[^>]*aria-label="上一页"/)
    expect([0, 1, 2, 4, 5].map(page => pageNumber(page, 4))).toEqual([1, 1, 2, 4, 4])
    expect(pageNumber(2, 1)).toBe(1)
  })
})

describe('数据表', () => {
  const initial = { column: 'latency', direction: 'ascending' } as const
  it('只有当前排序列带 aria-sort，密度切换初态与表格一致', () => {
    const html = render('data-table')
    expect(attributes(html, 'scope').filter(scope => scope === 'col')).toHaveLength(4)
    expect(attributes(html, 'aria-sort')).toEqual(['ascending'])
    expect(attributes(html, 'aria-pressed')).toEqual(['false'])
    expect(attributes(html, 'data-compact')).toEqual(['false'])
  })

  it('延迟按数值排序，重复点击反向，换列恢复升序', () => {
    const descending = nextSort(initial, 'latency')
    expect(visibleNodes('', descending).map(r => r.latency)).toEqual([132, 56, 24, 8])
    expect(nextSort(descending, 'latency')).toEqual(initial)
    expect(visibleNodes('', initial).map(r => r.latency)).toEqual([8, 24, 56, 132])
    const name = nextSort(descending, 'name')
    expect(name.direction).toBe('ascending')
    expect(visibleNodes('', name).map(r => r.name)).toEqual(['Atlas', 'Beacon', 'Cedar', 'Delta'])
  })

  it('组合筛选与排序，支持名称、区域、状态、数字及无匹配', () => {
    expect(visibleNodes(' 上海 ', nextSort(initial, 'latency')).map(r => r.latency)).toEqual([24, 8])
    expect(visibleNodes('ATLas', initial)).toHaveLength(1)
    expect(visibleNodes('运行中', initial)).toHaveLength(3)
    expect(visibleNodes('132', initial)[0].status).toBe('需关注')
    expect(visibleNodes('无此节点', initial)).toEqual([])
    expect(visibleNodes('  ', initial)).toHaveLength(4)
  })
})

describe('视觉约束', () => {
  const dir = join(import.meta.dirname, '../src/components-kit/classic-complex')
  const source = readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter(path => /\.(css|[jt]sx?)$/.test(path)).map(path => readFileSync(join(dir, path), 'utf8')).join('\n')
  it('所有组件源码和注册表片段均无裸色与 dark: 覆盖，变量全部已注册', () => {
    const text = [source, ...Object.values(demos).map(d => d.codeSnippet)].join('\n')
    expect(text).not.toMatch(/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch|color)\s*\(|\bdark:/i)
    expect(text).not.toMatch(/(?:color|background|fill|stroke)\s*:\s*['"]?(?!var\(|inherit\b)[a-z]+\b/i)
    const registered = new Set(tokens.tokens.map(t => t.css))
    const used = [...text.matchAll(/var\((--[\w-]+)/g)].map(m => m[1])
    expect(used.length).toBeGreaterThan(0)
    expect(used.filter(name => !registered.has(name))).toEqual([])
  })
  it('复用 active-switch 并在减少动态效果时取消过渡和动画', () => {
    expect(source).toContain('primitives/craft/active-switch.css')
    expect(source).toMatch(/prefers-reduced-motion: reduce\)[^{]*\{[^}]*transition: none;[^}]*animation: none;/)
    expect(source).toContain('var(--density-row)')
    expect(source).toContain(':focus-visible')
  })
})
