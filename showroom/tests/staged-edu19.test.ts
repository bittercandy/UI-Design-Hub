import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Children, createElement, isValidElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Edu19, { CourseView, initialStudy, progress, studyReducer } from '../src/signatures/EDU-19'

const root = resolve(import.meta.dirname, '../..')
const file = 'showroom/src/signatures/EDU-19.tsx'
const html = renderToStaticMarkup(createElement(Edu19))
const source = readFileSync(resolve(root, file), 'utf8')

// Node 环境无 DOM。取出受控视图实际绑定的事件，逐次派发后重新渲染。
type Control = {
  children?: ReactNode
  type?: string
  checked?: boolean
  value?: string
  'aria-controls'?: string
  'aria-expanded'?: boolean
  onClick?: () => void
  onChange?: (event: { currentTarget: { value: string } }) => void
}

function controls(node: ReactNode, type: string): Control[] {
  const found: Control[] = []
  Children.forEach(node, child => {
    if (!isValidElement<Control>(child)) return
    if (child.type === type || (child.type === 'input' && child.props.type === type)) found.push(child.props)
    found.push(...controls(child.props.children, type))
  })
  return found
}

function session() {
  let state = initialStudy
  const view = () => CourseView({ id: 'edu', state, dispatch: action => { state = studyReducer(state, action) } })
  const all = (type: string) => controls(view(), type)
  const change = (type: string, i: number, value = '') => all(type)[i].onChange!({ currentTarget: { value } })
  const heading = { focus: vi.fn(), scrollIntoView: vi.fn() }
  const getElementById = vi.fn(() => heading)
  vi.stubGlobal('document', { getElementById })
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => callback(0))
  return {
    all, heading, getElementById,
    html: () => renderToStaticMarkup(view()),
    summary: () => progress(state),
    select: (i: number) => all('button').filter(p => p['aria-controls'] === 'edu-lesson')[i + 1].onClick!(),
    resume: () => all('button')[0].onClick!(),
    toggle: (i: number) => change('checkbox', i),
    answer: (i: number) => change('radio', i),
    notes: () => all('button').find(p => p['aria-controls'] === 'edu-notes')!.onClick!(),
    write: (i: number, value: string) => change('textarea', i, value)
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('EDU-19 · 签名页契约与 SSR', () => {
  it('默认导出零参函数，且已转正、暂存目录不再保留 EDU-19', () => {
    expect(Edu19).toBeTypeOf('function')
    expect(Edu19).toHaveLength(0)
    expect(existsSync(resolve(root, file))).toBe(true)
    expect(existsSync(resolve(root, 'showroom/src/signatures/staged/EDU-19.tsx'))).toBe(false)
  })

  it('首屏有唯一的课程标题、书签、讲义与寻星图', () => {
    expect(html.match(/<h1\b/g)).toHaveLength(1)
    expect(html).toContain('北半球观星入门')
    expect(html).toContain('lucide-bookmark')
    expect(html).toContain('北斗寻星图')
    expect(html).toContain('04:30')
    expect(html).not.toMatch(/NaN|undefined|\[object Object\]/)
  })

  it('课纲使用独立的课时按钮和具名复选框，当前课时唯一', () => {
    expect(html).toContain('<nav aria-label="章节大纲"')
    expect(html.match(/aria-current="step"/g)).toHaveLength(1)
    expect(html.match(/type="checkbox"[^>]*aria-label="[^"]+已完成"/g)).toHaveLength(5)
    expect(html.match(/<button type="button"/g)).toHaveLength(7)
  })

  it('进度可读，测验使用原生单选组和独立的即时反馈区', () => {
    expect(html).toContain('aria-valuetext="已完成 2 / 5 课时"')
    expect(html).toMatch(/<fieldset[^>]*><legend/)
    expect(html.match(/type="radio"/g)).toHaveLength(3)
    expect(html.match(/role="status"/g)).toHaveLength(2)
    expect(html).not.toMatch(/回答正确|再试一次/)
  })

  it('并排预览时 ID 与单选分组互不冲突，控件指向存在的元素', () => {
    const pair = renderToStaticMarkup(createElement('div', null, createElement(Edu19), createElement(Edu19)))
    const ids = [...pair.matchAll(/ id="([^"]+)"/g)].map(m => m[1])
    expect(new Set(ids).size).toBe(ids.length)
    for (const [, id] of pair.matchAll(/aria-(?:controls|labelledby)="([^"]+)"/g)) expect(ids).toContain(id)
    expect(new Set(pair.match(/ name="[^"]+"/g)).size).toBe(2)
  })
})

describe('EDU-19 · 大纲与进度', () => {
  it('初始剩余时长只计算未完成课时', () => {
    expect(progress(initialStudy)).toEqual({ count: 2, remaining: 30, percent: 40, next: 2 })
    expect(html).toContain('预计剩余 30 分钟')
  })

  it('切课同步更换讲义、时间和题目，不改变进度', () => {
    const s = session()
    s.select(3)
    expect(s.html()).toContain('第 04 课 · 讲义 · 9 分钟')
    expect(s.html()).toContain('03:45')
    expect(s.html()).toContain('要在地面标出北方')
    expect(s.html()).not.toContain('04:30')
    expect(s.summary().percent).toBe(40)
  })

  it('继续学习保留当前未完成课时，焦点落到可编程聚焦的讲义标题', () => {
    const s = session()
    s.select(4)
    s.resume()
    expect(s.html()).toContain('第 05 课')
    expect(s.html()).toMatch(/<h2[^>]*tabindex="-1"[^>]*id="edu-lesson"/)
    expect(s.getElementById).toHaveBeenLastCalledWith('edu-lesson')
    expect(s.heading.focus).toHaveBeenCalledTimes(2)
    expect(s.heading.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', behavior: 'instant' })
  })

  it('勾选后进度条和分钟数实时重算，继续学习进入首个未完成课时', () => {
    const s = session()
    s.toggle(2)
    expect(s.all('checkbox')[2].checked).toBe(true)
    expect(s.html()).toContain('aria-valuenow="60"')
    expect(s.html()).toContain('预计剩余 20 分钟')
    s.resume()
    expect(s.html()).toContain('第 04 课')
  })

  it('非当前课时可独立取消完成，再勾选可恢复原值', () => {
    const s = session()
    s.toggle(1)
    expect(s.summary()).toEqual({ count: 1, remaining: 42, percent: 20, next: 2 })
    s.toggle(1)
    expect(s.summary()).toEqual(progress(initialStudy))
  })

  it('全部取消显示零进度与完整时长', () => {
    const s = session()
    s.toggle(0)
    s.toggle(1)
    expect(s.summary()).toMatchObject({ percent: 0, remaining: 50 })
    expect(s.html()).toContain('aria-valuenow="0"')
  })

  it('结课后可回顾第一课，保留全部勾选', () => {
    const s = session()
    for (const i of [4, 2, 3]) s.toggle(i)
    expect(s.html()).toContain('回顾课程')
    s.resume()
    expect(s.html()).toContain('第 01 课')
    expect(s.summary()).toEqual({ percent: 100, count: 5, remaining: 0, next: -1 })
  })
})

describe('EDU-19 · 测验与学习笔记', () => {
  it('选择错误答案立即给出解析，可改答且只选中一项', () => {
    const s = session()
    s.answer(0)
    expect(s.html()).toContain('再试一次。')
    expect(s.html()).toContain('定出一格')
    s.answer(1)
    expect(s.html()).toContain('回答正确。')
    expect(s.html()).not.toContain('再试一次。')
    expect(s.all('radio').map(p => p.checked)).toEqual([false, true, false])
  })

  it('跨课保留各自的答案，答题不自动标记完成', () => {
    const s = session()
    s.answer(1)
    s.select(4)
    expect(s.html()).not.toContain('回答正确。')
    s.answer(0)
    s.select(2)
    expect(s.html()).toContain('回答正确。')
    expect(s.summary().count).toBe(2)
  })

  it('笔记开关同步更新展开语义和可编辑区域', () => {
    const s = session()
    expect(s.html()).toContain('aria-expanded="false"')
    expect(s.all('textarea')).toHaveLength(0)
    s.notes()
    expect(s.html()).toContain('aria-expanded="true"')
    expect(s.all('textarea')).toHaveLength(2)
    s.notes()
    expect(s.all('textarea')).toHaveLength(0)
  })

  it('按课时与段落时间分别存放，收起、切课后仍可回读', () => {
    const s = session()
    s.notes()
    s.write(0, '天璇')
    s.write(1, '天枢')
    s.notes()
    s.select(0)
    s.notes()
    expect(s.all('textarea').map(p => p.value)).toEqual(['', ''])
    s.write(0, '斗柄')
    s.select(2)
    expect(s.all('textarea').map(p => p.value)).toEqual(['天璇', '天枢'])
  })

  it('用户笔记按纯文本转义', () => {
    const s = session()
    s.notes()
    s.write(0, '<em>五格</em>')
    expect(s.html()).toContain('&lt;em&gt;五格&lt;/em&gt;')
  })
})

describe('EDU-19 · 视觉约束', () => {
  it('无裸色和内联视觉样式，任意值仅限契约容器宽度，动效可降级', () => {
    expect(source).not.toMatch(/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(|style=/i)
    expect(source.match(/[\w-]+-\[[^\]\s]+\]/g)).toEqual(['max-w-[1680px]'])
    expect(source).toContain('motion-safe:transition-colors')
    expect(source).toContain('motion-reduce:transition-none')
  })

  it('单文件防漂移扫描 0 errors / 0 warnings', () => {
    const result = execFileSync(process.execPath, [
      'scripts/verify-invariants.mjs', '--target', '.', '--files', file
    ], { cwd: root, encoding: 'utf8' })
    expect(result).toContain('PASS · errors=0 warnings=0 files=1')
  })
})
