import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { Children, createElement, isValidElement, useReducer, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import schema from '../../schemas/components-registry.v1.schema.json'
import tokens from '../../registry/token-registry.json'
import catalog from '../src/generated/catalog.json'
import { wave3ClassicNavComponents as demos, wave3ClassicNavMetadata as metadata } from '../src/components-kit/wave3-classic-nav'
import { clampRatio, resizeKey } from '../src/components-kit/wave3-classic-nav/Panels'
import { days, diffRows, moveDay } from '../src/components-kit/wave3-classic-nav/Views'

const ids = ['classic-empty-state', 'classic-skeleton-pack', 'classic-metric-stat-card',
  'classic-description-list', 'classic-notification-center', 'classic-resizable-split',
  'classic-calendar-heatmap', 'classic-code-diff-viewer']
const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave3-classic-nav'
const attrs = (html: string, key: string) =>
  [...html.matchAll(new RegExp(' ' + key + '="([^"]+)"', 'g'))].map(match => match[1])

describe('Wave 3 经典数据与反馈', () => {
  it('8 个组件按契约导出，预设清单与磁盘逐项一致', () => {
    expect(Object.keys(demos)).toEqual(ids)
    expect(metadata.map(item => item.id)).toEqual(ids)
    const files = readdirSync(join(root, 'presets')).filter(f => f.endsWith('.preset.json'))
    expect(files).toHaveLength(20)
    expect(catalog.presets.map(p => p.id + '.preset.json').sort()).toEqual(files.sort())
  })

  it.each(ids)('%s 满足 v1 字段、Token 与可复制片段契约', id => {
    const entry = metadata.find(item => item.id === id)!
    const spec = schema.properties.items.items
    expect(entry).toMatchObject({ kind: 'component', category: 'classic-core', tier: 'standard', showpiece: false })
    expect(Object.keys(JSON.parse(JSON.stringify(entry))).sort()).toEqual([...spec.required].sort())
    expect(entry.id).toMatch(new RegExp(spec.properties.id.pattern))
    expect(entry.name.trim()).toBeTruthy()
    expect(entry.a11y.keyboard).toContain('Tab')
    expect(entry.a11y.reducedMotion).toContain('减少动态效果')
    expect(entry.compatiblePresets).toEqual(catalog.presets.map(p => p.id))
    expect(new Set(entry.tokensUsed).size).toBe(entry.tokensUsed.length)
    for (const name of entry.tokensUsed) expect(tokens.tokens.some(t => t.path === name)).toBe(true)
    expect(entry.snippet).toMatch(/^<.+var\(--/)
    for (const [, css] of entry.snippet.matchAll(/var\((--[\w-]+)\)/g)) {
      expect(entry.tokensUsed).toContain(tokens.tokens.find(t => t.css === css)?.path)
    }
    expect(demos[id]).toEqual({ id, Demo: expect.any(Function), codeSnippet: entry.snippet })
  })

  it.each(ids)('%s 双实例 SSR 不引入 main 或跨实例 ID', id => {
    const { Demo } = demos[id]
    const html = renderToStaticMarkup(createElement('div', null, createElement(Demo), createElement(Demo)))
    expect(html + demos[id].codeSnippet).not.toMatch(/<main\b/i)
    const parts = html.split('class="w3-nav"').slice(1)
    expect(parts).toHaveLength(2)
    expect(new Set(attrs(html, 'id')).size).toBe(attrs(html, 'id').length)
    for (const part of parts) {
      for (const ref of attrs(part, 'aria-controls')) expect(attrs(part, 'id')).toContain(ref)
    }
  })
})

// 沿用 Wave 2 的 SSR 探针，在同一实例上逐步触发真实事件处理器。
type Control = {
  children?: ReactNode, role?: string, label?: string, 'aria-label'?: string,
  onClick?: () => void | Promise<void>, onChange?: (value: string) => void,
  onKeyDown?: (event: { key: string, preventDefault: () => void, stopPropagation: () => void }) => void,
  onPointerDown?: (event: { button: number, isPrimary: boolean, pointerId: number, clientX: number,
    currentTarget: { parentElement: { clientWidth: number }, offsetWidth: number, setPointerCapture: (id: number) => void } }) => void,
  onPointerMove?: (event: { pointerId: number, clientX: number }) => void,
  onLostPointerCapture?: (event: { pointerId: number }) => void,
  onDoubleClick?: () => void,
}
function controls(tree: ReactNode): Control[] {
  return Children.toArray(tree).flatMap(el => isValidElement<Control>(el)
    ? [el.props, ...controls(el.props.children)] : [])
}
type Step = (find: (name: string) => Control, nodes: Control[]) => void
function interact(name: string, ...steps: Step[]) {
  const { Demo } = demos['classic-' + name]
  function Probe() {
    const [index, advance] = useReducer((i: number) => i + 1, 0)
    const tree = Demo({}) as ReactNode
    if (index < steps.length) {
      const nodes = controls(tree)
      steps[index](label => {
        const hit = nodes.find(n => [n.role, n.label, n['aria-label'], ...Children.toArray(n.children)].includes(label))
        if (!hit) throw new Error(name + ' 缺少 ' + label)
        return hit
      }, nodes)
      advance()
    }
    return tree
  }
  return renderToStaticMarkup(createElement(Probe))
}
const click = (name: string): Step => find => { find(name).onClick!() }
const choose = (label: string, value: string): Step => find => find(label).onChange!(value)

describe('空状态、骨架、指标和详情', () => {
  it('空状态提供语义插画和两个可逆操作', () => {
    expect(interact('empty-state')).toContain('aria-label="空文件夹与放大镜"')
    expect(interact('empty-state', click('新建稿件'))).toContain('新建草稿')
    expect(interact('empty-state', click('重置筛选'))).toContain('全部稿件')
    expect(interact('empty-state', click('重置筛选'), click('恢复筛选'))).toContain('没有找到')
  })
  it.each([['文章', 4], ['表格', 15], ['卡片', 9]] as const)('%s 骨架形态独立，加载状态可读', (shape, bars) => {
    const html = interact('skeleton-pack', choose('骨架形态', shape))
    expect(html).toContain('正在加载' + shape)
    expect(html).toContain('aria-busy="true"')
    expect(html.match(/<i>/g)).toHaveLength(bars)
  })
  it('切换密度保留同比和同期基准', () => {
    for (const density of ['紧凑', '宽松']) {
      const html = interact('metric-stat-card', choose('指标密度', density))
      expect(html).toContain('data-density="' + density + '"')
      expect(html).toContain('同比 +12.5%')
      expect(html.match(/width:/g)).toHaveLength(2)
      expect(html).toContain('11,200')
    }
  })
  it('单列展开、再收起不丢字段', () => {
    const steps = [choose('详情布局', '单列'), click('展开全文')]
    const full = interact('description-list', ...steps)
    expect(full).toContain('data-columns="单列"')
    expect(full).toContain('港湾的变迁')
    expect(full.match(/<dt>/g)).toHaveLength(5)
    expect(interact('description-list', ...steps, click('收起'))).not.toContain('港湾的变迁')
  })
  it('摘要状态复制全文，剪贴板拒绝时不抛出未处理异常', async () => {
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('权限被拒'))
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    try {
      const requests: (void | Promise<void>)[] = []
      interact('description-list', find => {
        requests.push(find('复制编者按').onClick!(), find('复制刊号').onClick!())
      })
      await Promise.all(requests)
      expect(writeText).toHaveBeenNthCalledWith(1, expect.stringContaining('港湾的变迁'))
      expect(writeText).toHaveBeenNthCalledWith(2, 'COAST-026')
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('通知和分隔面板', () => {
  const open = click('通知中心')
  const unread = choose('筛选通知', '未读')
  it('仅未读时单条消失，角标同步，全部已读后可回看', () => {
    const first = click('林一提交了封面终稿，标为已读')
    const one = interact('notification-center', open, unread, first)
    expect(one).toContain('1 未读')
    expect(one).not.toContain('封面终稿')
    expect(one).not.toContain('完成校对')
    const all = [open, unread, first, click('全部已读')]
    const empty = interact('notification-center', ...all)
    expect(empty).toContain('0 未读')
    expect(empty).toContain('暂无未读通知')
    expect(interact('notification-center', ...all, choose('筛选通知', '全部')).match(/<li /g)).toHaveLength(3)
  })
  it('Escape 关闭面板', () => {
    const html = interact('notification-center', open, (_, nodes) => {
      nodes[0].onKeyDown!({ key: 'Escape', preventDefault: vi.fn(), stopPropagation: vi.fn() })
    })
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('hidden=""')
  })
  it('左右键与首末边界、复位和非目标键', () => {
    expect(resizeKey(40, 'ArrowLeft')).toBe(35)
    expect(resizeKey(40, 'ArrowRight')).toBe(45)
    expect(resizeKey(25, 'ArrowLeft')).toBe(resizeKey(50, 'Home'))
    expect(resizeKey(75, 'ArrowRight')).toBe(resizeKey(50, 'End'))
    expect(resizeKey(75, 'Enter')).toBe(40)
    expect(resizeKey(40, 'Tab')).toBeUndefined()
    expect([clampRatio(-1), clampRatio(110)]).toEqual([25, 75])
  })
  it('拖拽扣除手柄宽度，忽略其他指针及丢失捕获后的移动，双击复位', () => {
    const drag: Step = find => {
      const handle = find('separator')
      const capture = vi.fn()
      handle.onPointerDown!({ button: 0, isPrimary: true, pointerId: 1, clientX: 100,
        currentTarget: { parentElement: { clientWidth: 220 }, offsetWidth: 20, setPointerCapture: capture } })
      expect(capture).toHaveBeenCalledWith(1)
      handle.onPointerMove!({ pointerId: 1, clientX: 150 })
      handle.onPointerMove!({ pointerId: 2, clientX: 500 })
      handle.onLostPointerCapture!({ pointerId: 1 })
      handle.onPointerMove!({ pointerId: 1, clientX: 0 })
    }
    expect(interact('resizable-split', drag)).toContain('aria-valuenow="65"')
    expect(interact('resizable-split', drag, find => find('separator').onDoubleClick!())).toContain('aria-valuenow="40"')
  })
})

describe('热力图与对比视图', () => {
  it('四档强度、唯一 Tab 入口和每日播报', () => {
    const html = interact('calendar-heatmap')
    expect(attrs(html, 'role').filter(role => role === 'gridcell')).toHaveLength(84)
    expect(new Set(attrs(html, 'data-level'))).toEqual(new Set(['0', '1', '2', '3']))
    expect(attrs(html, 'tabindex').filter(v => v === '0')).toHaveLength(1)
    expect(html).toContain('aria-live="polite"')
    expect(html).toContain('>' + days.at(-1)!.label + '</output>')
    expect(new Set(days.map(d => d.label)).size).toBe(84)
  })
  it('键盘方向与网格坐标一致，所有边界保持原格', () => {
    for (let i = 0; i < days.length; i++) {
      expect(moveDay(i, 'ArrowUp')).toBe(i % 7 ? i - 1 : i)
      expect(moveDay(i, 'ArrowDown')).toBe(i % 7 < 6 ? i + 1 : i)
      expect(moveDay(i, 'ArrowLeft')).toBe(i >= 7 ? i - 7 : i)
      expect(moveDay(i, 'ArrowRight')).toBe(i < 77 ? i + 7 : i)
    }
    expect(moveDay(19, 'Home')).toBe(5)
    expect(moveDay(19, 'End')).toBe(82)
    expect(moveDay(19, 'Tab')).toBeUndefined()
  })
  it('Unified 与 Split 保留两侧行号和文本，替换行只在统一模式拆开', () => {
    const unified = diffRows('Unified')
    const split = diffRows('Split')
    for (const side of ['left', 'right'] as const) {
      const lines = split.flatMap(row => row[side] ?? [])
      expect(unified.flatMap(row => row[side] ?? [])).toEqual(lines)
      expect(lines.map(line => line.number)).toEqual([1, 2, 3, 4, 5])
    }
    expect(unified).toHaveLength(7)
    expect(split).toHaveLength(6)
    for (const mode of ['Unified', 'Split']) {
      const html = interact('code-diff-viewer', choose('对比方式', mode))
      expect(html).toContain('data-mode="' + mode + '"')
      expect(html).toContain('data-kind="remove"')
      expect(html).toContain('data-kind="add"')
      expect(html).toContain('pages: 64')
      expect(html).toContain('pages: 48')
    }
  })
})

describe('视觉约束', () => {
  it('包内每个源文件均通过不变量检查', () => {
    const files = readdirSync(join(root, dir)).filter(name => /\.(tsx?|css)$/.test(name)).map(name => join(dir, name))
    const result = execFileSync(process.execPath, ['scripts/verify-invariants.mjs', '--target', '.',
      '--files', files.join(','), '--json'], { cwd: root, encoding: 'utf8' })
    expect(JSON.parse(result).summary).toMatchObject({ filesScanned: files.length, errors: 0, warnings: 0 })
  })
  it('静态优先，只有未请求减少动态效果时才启用骨架动画', () => {
    const css = readFileSync(join(root, dir, 'wave3-classic-nav.css'), 'utf8')
    const [base, motion] = css.split('@media (prefers-reduced-motion: no-preference)')
    expect(base).not.toMatch(/animation:|transition:/)
    expect(motion).toContain('animation: w3-nav-pulse')
    expect(base).toContain(':focus-visible')
    expect(css).toContain('var(--success)')
    expect(css).toContain('var(--destructive)')
  })
})
