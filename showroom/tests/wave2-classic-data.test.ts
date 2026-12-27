import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import schema from '../../schemas/components-registry.v1.schema.json'
import tokens from '../../registry/token-registry.json'
import catalog from '../src/generated/catalog.json'
import { wave2ClassicDataComponents as demos, wave2ClassicDataMetadata as metadata } from '../src/components-kit/wave2-classic-data'
import { avatarStack, filterEvents, initialTree, treeAction } from '../src/components-kit/wave2-classic-data/Activity'
import { changeRange, ratingText, segments } from '../src/components-kit/wave2-classic-data/Meters'
import { alerts, alertState, examples, updateQueue } from '../src/components-kit/wave2-classic-data/Feedback'

const ids = [
  'classic-timeline', 'classic-tree-view', 'classic-progress-ring', 'classic-avatar-group',
  'classic-slider-range', 'classic-file-dropzone', 'classic-rating-stars', 'classic-alert-banner',
]
const render = (id: string) => renderToStaticMarkup(createElement(demos['classic-' + id].Demo))
const attrs = (html: string, name: string) =>
  [...html.matchAll(new RegExp(' ' + name + '="([^"]+)"', 'g'))].map(match => match[1])

describe('二期经典组件包', () => {
  it('映射与元数据一一对应，无重名或多余项', () => {
    expect(Object.keys(demos).sort()).toEqual([...ids].sort())
    expect(metadata.map(item => item.id).sort()).toEqual([...ids].sort())
    expect(new Set(metadata.map(item => item.name)).size).toBe(ids.length)
  })
  it.each(ids)('%s 暴露 Demo、片段与 v1 完整字段', id => {
    const item = metadata.find(row => row.id === id)!
    expect(item).toMatchObject({ kind: 'component', category: 'classic-core', tier: 'standard', showpiece: false })
    expect(Object.keys(JSON.parse(JSON.stringify(item))).sort()).toEqual([...schema.properties.items.items.required].sort())
    expect(item.name.trim()).not.toBe('')
    expect(item.a11y.keyboard).toMatch(/方向键|Tab|上下/)
    expect(item.a11y.reducedMotion).toContain('减少动态效果')
    expect(item.compatiblePresets).toEqual(catalog.presets.map(p => p.id))
    expect(item.snippet).toMatch(/^<.+var\(--/)
    expect(demos[id]).toEqual({ id, Demo: expect.any(Function), codeSnippet: item.snippet })
    const paths = new Set(tokens.tokens.map(token => token.path))
    expect(new Set(item.tokensUsed).size).toBe(item.tokensUsed.length)
    for (const path of item.tokensUsed) expect(paths.has(path)).toBe(true)
    for (const [, name] of item.snippet.matchAll(/var\((--[\w-]+)\)/g)) {
      expect(item.tokensUsed).toContain(tokens.tokens.find(t => t.css === name)?.path)
    }
  })
  it.each(ids)('%s 双实例 SSR 无冲突，关联指向本实例', id => {
    const demo = demos[id].Demo
    const html = renderToStaticMarkup(createElement('div', null, createElement(demo), createElement(demo)))
    const parts = html.split('class="w2-data"').slice(1)
    expect(parts).toHaveLength(2)
    const targets = attrs(html, 'id')
    expect(new Set(targets).size).toBe(targets.length)
    for (const part of parts) {
      for (const key of ['aria-controls', 'aria-describedby', 'aria-labelledby']) {
        for (const ref of attrs(part, key)) expect(attrs(part, 'id')).toContain(ref)
      }
    }
    if (id === 'classic-rating-stars') expect(new Set(attrs(html, 'name')).size).toBe(2)
  })
})

describe('活动、文件和成员', () => {
  it('时间轴含双筛选、动态计数和时间语义', () => {
    const html = render('timeline')
    expect(attrs(html, 'aria-label')).toEqual(['活动状态', '活动类型', '今日动态'])
    expect(html.match(/<time /g)).toHaveLength(4)
    expect(html).toContain('<output>4 条动态</output>')
  })
  it('筛选取交集，支持空结果和清除', () => {
    expect(filterEvents('待处理', '文件')).toEqual([])
    expect(filterEvents('已完成', '审阅').map(e => e.time)).toEqual(['13:05'])
    expect(filterEvents('', '文件')).toHaveLength(2)
    expect(filterEvents('', '')).toHaveLength(4)
  })
  it('树只有一个 Tab 入口，叶子无展开属性', () => {
    const html = render('tree-view')
    expect(html).toContain('role="tree"')
    expect(html).toContain('role="group"')
    expect(attrs(html, 'role').filter(role => role === 'treeitem')).toHaveLength(5)
    expect(attrs(html, 'tabindex')).toEqual(['0', '-1', '-1', '-1', '-1'])
    expect(attrs(html, 'aria-expanded')).toEqual(['true', 'false', 'false'])
    expect(attrs(html, 'aria-selected').filter(v => v === 'true')).toHaveLength(1)
  })
  const walk = (...keys: string[]) => keys.reduce((s, key) => treeAction(s, key)!, initialTree)
  it('左右展开进出子节点，回到父级后可折叠', () => {
    const path = ['ArrowRight', 'ArrowRight', 'ArrowRight']
    expect(walk(...path).current).toBe('晨雾.jpg')
    expect(walk(...path, 'ArrowLeft').current).toBe('海岸组图')
    expect(walk(...path, 'ArrowLeft', 'ArrowLeft', 'ArrowDown').current).toBe('目录.md')
  })
  it('跳过折叠子树，首尾不越界，不拦截 Tab', () => {
    expect(walk('ArrowLeft', 'ArrowDown', 'ArrowDown').current).toBe('往期存档')
    expect(walk('End', 'ArrowUp').current).toBe('封面.pdf')
    expect(walk('End', 'Home', 'ArrowUp')).toEqual(initialTree)
    expect(treeAction(initialTree, 'Tab')).toBeUndefined()
  })
  it('收起已选节点的祖先后，树仍有可见选中项', () => {
    const state = walk('ArrowDown', ' ', 'ArrowLeft', 'ArrowLeft')
    expect(state).toEqual({ selected: '春季特刊', current: '春季特刊', open: [] })
  })
  it('空格独立选中，Enter 同时激活目录', () => {
    expect(walk('ArrowDown', ' ')).toMatchObject({ selected: '海岸组图', open: ['春季特刊'] })
    expect(walk('ArrowDown', 'Enter').open).toContain('海岸组图')
  })
  it('头像栈的忙碌与在线信息可朗读，溢出按钮显示余量', () => {
    const html = render('avatar-group')
    for (const text of ['林一，在线', '周言，忙碌', 'aria-expanded="false"', '>+3</button>']) expect(html).toContain(text)
  })
  it('展开无溢出，收起保持前缀与总人数', () => {
    const small = avatarStack(false)
    const all = avatarStack(true)
    expect(all.overflow).toBe(0)
    expect(all.visible.slice(0, small.visible.length)).toEqual(small.visible)
    expect(small.visible.length + small.overflow).toBe(all.visible.length)
  })
})

describe('进度、区间与评分', () => {
  it('三种进度表明确命名，初始值、上下界与环形偏移一致', () => {
    const html = render('progress-ring')
    expect(attrs(html, 'role')).toEqual(Array(3).fill('progressbar'))
    expect(attrs(html, 'aria-label')).toEqual(['环形进度', '线性进度', '分段进度'])
    expect(attrs(html, 'aria-valuenow')).toEqual(Array(3).fill('68'))
    expect(attrs(html, 'aria-valuemin')).toEqual(Array(3).fill('0'))
    expect(attrs(html, 'aria-valuemax')).toEqual(Array(3).fill('100'))
    expect(html).toContain('stroke-dashoffset="32"')
  })
  it('每个整数百分比与十段总填充一致', () => {
    for (let p = 0; p <= 100; p++) {
      const parts = segments(p)
      expect(parts).toHaveLength(10)
      expect(parts.reduce((a, b) => a + b)).toBe(p * 10)
      expect(parts.every(v => v >= 0 && v <= 100)).toBe(true)
    }
    expect(segments(68)[6]).toBe(80)
  })
  const base = { low: 20, high: 80, step: 5 }
  it('双滑块按上下限排序，可访问范围与步长一致', () => {
    const html = render('slider-range')
    expect(attrs(html, 'aria-label')).toEqual(['选取范围', '下限', '上限'])
    expect(attrs(html, 'step')).toEqual(['5', '5'])
    expect(attrs(html, 'aria-valuemax')).toEqual(['75'])
    expect(attrs(html, 'aria-valuemin')).toEqual(['25'])
  })
  it('任一端越界时不推动另一端', () => {
    expect(changeRange(base, 'low', 95)).toEqual({ ...base, low: 75 })
    expect(changeRange(base, 'high', 0)).toEqual({ ...base, high: 25 })
    expect(changeRange(base, 'high', 103).high).toBe(100)
  })
  it('增大步长时重新对齐，靠近两端也至少保留一步', () => {
    for (let low = 0; low < 100; low++) {
      const range = changeRange({ low, high: low + 1, step: 1 }, 'step', 10)
      expect(range.low >= 0 && range.high <= 100 && range.high - range.low >= 10).toBe(true)
      expect(range.low % 10 + range.high % 10).toBe(0)
    }
  })
  it('半星用同名单选组，键盘可选十档', () => {
    const html = render('rating-stars')
    expect(attrs(html, 'type')).toEqual(Array(10).fill('radio'))
    expect(new Set(attrs(html, 'name')).size).toBe(1)
    expect(attrs(html, 'aria-label')).toEqual(Array.from({ length: 10 }, (_, i) => (i + 1) / 2 + ' 星'))
    expect(html.match(/ checked=/g)).toHaveLength(1)
    expect(html).toContain(ratingText(3.5))
  })
  it('评分文案区分最低、半星和最高反馈', () => {
    expect(ratingText(0.5)).toBe('0.5 星 · 很不满意')
    expect(ratingText(3.5)).toBe('3.5 星 · 满意')
    expect(ratingText(5)).toBe('5 星 · 非常满意')
  })
})

describe('上传反馈与公告', () => {
  it('拖放存在原生多选替代，提供模拟、重试和移除', () => {
    const html = render('file-dropzone')
    expect(html).toMatch(/<input type="file"[^>]+multiple/)
    for (const label of ['选择文件', '模拟添加', '重试 封面.pdf', '移除 目录.md']) expect(html).toContain(label)
    expect(attrs(html, 'role')).toEqual(['status', 'status'])
  })
  it('重试仅影响失败项，完成后不可再次重试', () => {
    const retry = updateQueue(examples, 2, 'retry')
    expect(retry.map(item => item.status)).toEqual(['已完成', '上传中'])
    const done = updateQueue(retry, 2, 'finish')
    expect(done[1].status).toBe('已完成')
    expect(updateQueue(done, 2, 'retry')).toEqual(done)
    expect(examples[1].status).toBe('失败')
  })
  it('移除后迟到的回调不会复活同名文件或影响新项', () => {
    const queue = [...examples, { ...examples[1], id: 3 }]
    const removed = updateQueue(queue, 2, 'remove')
    expect(removed.map(item => item.id)).toEqual([1, 3])
    expect(updateQueue(removed, 2, 'finish')).toEqual(removed)
  })
  it('公告具备四态、关闭与重置入口，默认礼貌播报', () => {
    const html = render('alert-banner')
    expect(attrs(html, 'aria-pressed')).toEqual(['true', 'false', 'false', 'false'])
    for (const { label } of Object.values(alerts)) expect(html).toContain(label)
    expect(html).toContain('关闭公告')
    expect(html).toContain('重置')
    expect(html).toContain('role="status"')
  })
  it('只有错误使用 alert，关闭可恢复默认公告', () => {
    for (const tone of ['info', 'success', 'warning', 'error'] as const) {
      expect(alertState(tone)).toEqual({ tone, open: true, role: tone === 'error' ? 'alert' : 'status' })
    }
    expect(alertState('close').open).toBe(false)
    expect(alertState('reset')).toEqual(alertState('info'))
  })
})

describe('视觉门禁', () => {
  const root = resolve(import.meta.dirname, '../..')
  const dir = 'showroom/src/components-kit/wave2-classic-data'
  const files = readdirSync(join(root, dir)).map(file => join(dir, file))
  it('全部文件实际进入门禁，零错误零警告', () => {
    const report = execFileSync(process.execPath, ['scripts/verify-invariants.mjs', '--target', '.',
      '--files', files.join(','), '--json'], { cwd: root, encoding: 'utf8' })
    expect(JSON.parse(report).summary).toMatchObject({ errors: 0, warnings: 0, filesScanned: files.length })
  })
  it('样式限于包内，仅在用户允许动效时声明过渡', () => {
    const css = readFileSync(join(root, dir, 'wave2-classic-data.css'), 'utf8')
    const parts = css.split('@media (prefers-reduced-motion: no-preference)')
    expect(parts).toHaveLength(2)
    expect(parts[0]).not.toMatch(/transition:|animation:/)
    expect(css).toContain(':focus-visible')
    for (const line of css.split('\n').filter(line => line.endsWith('{') && !line.startsWith('@'))) {
      expect(line.trimStart()).toMatch(/^\.w2-data /)
    }
  })
})
