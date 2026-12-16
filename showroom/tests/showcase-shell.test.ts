import { Children, createElement, isValidElement, type ComponentProps, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { categoryOf, TERM_BY_ID, TERMS } from '../src/craft/catalog'
import { AXES, findPreset } from '../src/lib/catalog'
import { defaultState } from '../src/lib/url'
import { ShowcaseShell, SignaturePage, SignatureView } from '../src/shell/SignatureView'
import { TermShowcasePage, TermShowcaseView } from '../src/shell/TermShowcaseView'
import type { Actions } from '../src/shell/state'

type View = 'term' | 'signature'
const actions = { patch: vi.fn(), stepPreset: vi.fn(), toggleMode: vi.fn() } as unknown as Actions
const propsFor = (view: View) => ({ state: { ...defaultState(), view }, actions, recipe: [], setRecipe: vi.fn() })

function findProps<T extends { children?: ReactNode }>(tree: ReactNode, match: (type: unknown, props: T) => boolean): T | undefined {
  for (const child of Children.toArray(tree)) {
    if (!isValidElement<T>(child)) continue
    if (match(child.type, child.props)) return child.props
    const nested = findProps(child.props.children, match)
    if (nested) return nested
  }
}

interface Control {
  children?: ReactNode
  'aria-label'?: string
  onClick?: () => void
  onChange?: (event: { target: { value: string } }) => void
}

// Node 下在同一 SSR 渲染周期依次触发真实处理器，让 React 应用状态更新。
function interact(view: View, ...events: string[]) {
  const props = propsFor(view)
  function Probe() {
    const root = view === 'term' ? TermShowcaseView(props) : SignatureView(props)
    const shell = findProps<ComponentProps<typeof ShowcaseShell>>(root, type => type === ShowcaseShell)!
    const tree = ShowcaseShell(shell)
    const event = events.shift()
    if (event) {
      const control = findProps<Control>(tree, (_, p) => p['aria-label'] === event)!
      if (event === '预览视口') control.onChange!({ target: { value: '390' } })
      else control.onClick!()
    }
    return tree
  }
  const html = renderToStaticMarkup(createElement(Probe))
  expect(events).toHaveLength(0)
  return html
}

describe.each(['term', 'signature'] as const)('%s 展厅', view => {
  it('悬浮导航保留选择、前后切换与工具，默认收起', () => {
    const props = propsFor(view)
    const html = renderToStaticMarkup(view === 'term' ? createElement(TermShowcaseView, props) : createElement(SignatureView, props))
    expect(html).toContain('fixed top-3 left-1/2')
    expect(html).toContain('aria-expanded="false"')
    expect(html).not.toContain('<aside')
    for (const label of ['返回主页', '上一项', '下一项', '预览视口', '检查器', view === 'term' ? '加入配方' : '导出']) {
      expect(html).toContain(label)
    }
    if (view === 'term') expect(html.match(/<optgroup/g)).toHaveLength(9)
    else expect(html.match(/<option /g)).toHaveLength(15 + 4)
  })

  it('检查器显示当前内容，并可从顶栏或抽屉关闭', () => {
    const html = interact(view, '检查器')
    expect(html).toContain('aria-expanded="true"')
    const panel = html.split('<aside')[1].split('</aside>')[0]
    const state = propsFor(view).state
    if (view === 'term') {
      const t = TERM_BY_ID.get(state.term)!
      for (const value of [t.zh, t.en, categoryOf(t.cat).zh, ...t.scenes, t.principle, t.params, t.avoid, '复制参数', '复制完整 Prompt']) {
        expect(panel).toContain(value)
      }
      for (const other of TERMS.filter(item => item.cat === t.cat && item !== t)) {
        expect(panel).toContain(other.zh)
      }
    } else {
      const p = findPreset(state.look.base)!
      for (const value of ['预设速览', p.id, p.name, ...AXES, ...Object.values(state.look.dims), p.memoryPoint, ...p.scenes, '导出']) {
        expect(panel).toContain(value)
      }
    }
    for (const label of ['关闭检查器', '检查器']) {
      const closed = interact(view, '检查器', label)
      expect(closed).toContain('aria-expanded="false"')
      expect(closed).not.toContain('<aside')
    }
  })

  it('切换到 390 视口传递独立页标记，独立页不嵌套壳层', () => {
    const html = interact(view, '预览视口')
    expect(html).toContain('width="390"')
    expect(html).toContain(view + 'Frame=1')
    const page = renderToStaticMarkup(createElement(view === 'term' ? TermShowcasePage : SignaturePage, propsFor(view)))
    expect(page).toContain('data-palette')
    expect(page).not.toMatch(/检查器|返回主页|预览视口|<iframe/)
  })
})
