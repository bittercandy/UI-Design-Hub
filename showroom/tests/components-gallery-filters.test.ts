import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { Children, createElement, isValidElement, useReducer, type ComponentProps, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { galleryItems } from '../src/components-kit'
import { SelectionContext, type Selection } from '../src/components/ExportDrawer'
import { defaultState, type AppState } from '../src/lib/url'
import ComponentsGalleryView, { EmptyState } from '../src/shell/ComponentsGalleryView'

type Control = {
  children?: ReactNode
  'aria-label'?: string
  'aria-live'?: string
  'aria-pressed'?: boolean
  'data-item-id'?: string
  role?: string
  value?: string
  disabled?: boolean
  onClick?: () => void
  onChange?: (event: { target: { value: string } }) => void
}

function content(tree: ReactNode): string {
  return Children.toArray(tree).map(node => isValidElement<Control>(node) ? content(node.props.children) : String(node)).join('')
}

function controls(tree: ReactNode): Control[] {
  return Children.toArray(tree).flatMap(node => {
    if (!isValidElement<Control>(node)) return []
    if (node.type === EmptyState) return controls(EmptyState(node.props as ComponentProps<typeof EmptyState>))
    return [node.props, ...controls(node.props.children)]
  })
}

type Step = (view: {
  get: (label: string) => Control
  ids: string[]
  live: string[]
  state: AppState
}) => void

// 同一 SSR 探针逐次触发真实工具条事件，用共享清单和路由补丁驱动下一帧。
function run(ids: string[], ...steps: Step[]) {
  const selection: Selection = { ids, toggle: vi.fn(), clear: vi.fn(() => { selection.ids = [] }) }
  const state = defaultState()
  const actions = {
    patch: (patch: Partial<AppState>) => Object.assign(state, patch),
    selectPreset: vi.fn(), toggleMode: vi.fn(), setDim: vi.fn()
  }
  function Probe() {
    const [i, advance] = useReducer((n: number) => n + 1, 0)
    const tree = ComponentsGalleryView({ state, actions, onOpenMenu: vi.fn(), onExport: vi.fn() })
    const nodes = controls(tree)
    const cards = nodes.flatMap(n => n['data-item-id'] ? [n['data-item-id']] : [])
    const status = nodes.find(n => n.role === 'status' && n['aria-live'] === 'polite')
    expect(content(status?.children)).toBe('匹配 ' + cards.length + ' 项')
    steps[i]({
      ids: cards, state,
      live: nodes.filter(n => n['aria-live'] === 'polite').map(n => content(n.children)),
      get(label) {
        const found = nodes.find(n => n['aria-label'] === label ||
          Children.toArray(n.children).some(child => typeof child === 'string' && child.trim() === label))
        if (!found) throw new Error('缺少控件 ' + label)
        return found
      }
    })
    if (i + 1 < steps.length) advance()
    return null
  }
  renderToStaticMarkup(createElement(SelectionContext.Provider, { value: selection }, createElement(Probe)))
  return selection
}

const click = (label: string): Step => ({ get }) => get(label).onClick!()
const change = (label: string, value: string): Step => ({ get }) => get(label).onChange!({ target: { value } })
const all = galleryItems.map(item => item.id)
const stars = galleryItems.filter(item => item.tier === 'showpiece').map(item => item.id)

describe('组件画廊 · 组合筛选与排序', () => {
  it('精选 ★ 仅保留 Showpiece，关闭后恢复全部', () => {
    run([], click('仅看精选 ★'), ({ ids, get }) => {
      expect(stars.length).toBeGreaterThan(0)
      expect(ids).toEqual(stars)
      expect(get('仅看精选 ★')['aria-pressed']).toBe(true)
    }, click('仅看精选 ★'), ({ ids }) => expect(ids).toEqual(all))
  })

  it('仅看已选跨分类计数，清空共享清单后保留筛选、禁用清空并播报', () => {
    const chosen = ['spotlight-card', 'block-auth-card', 'button-group']
    const selection = run(chosen, click('仅看已选'), ({ ids, get }) => {
      expect(ids).toEqual(all.filter(id => chosen.includes(id)))
      expect(get('清空已选').disabled).toBe(false)
    }, click('热门动效'), ({ ids, get }) => {
      expect(ids).toEqual(['spotlight-card'])
      expect(content(get('仅看已选').children)).toBe('仅看已选 3')
    }, click('清空已选'), ({ ids, get, live }) => {
      expect(ids).toEqual([])
      expect(get('仅看已选')['aria-pressed']).toBe(true)
      expect(content(get('仅看已选').children)).toBe('仅看已选 0')
      expect(get('清空已选').disabled).toBe(true)
      expect(live).toContain('已清空导出清单')
    })
    expect(selection.clear).toHaveBeenCalledOnce()
  })

  it('默认沿用注册顺序，已选优先组内稳定，中文名称排序不改写源列表', () => {
    const chosen = [all.at(-1)!, all[2]]
    run(chosen, ({ get, ids }) => {
      expect(get('排序方式').value).toBe('default')
      expect(ids).toEqual(all)
    }, change('排序方式', 'selected'), ({ ids }) => {
      expect(ids).toEqual([...all.filter(id => chosen.includes(id)), ...all.filter(id => !chosen.includes(id))])
    }, change('排序方式', 'name'), ({ ids }) => {
      const ordered = [...galleryItems].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
      expect(ids).toEqual(ordered.map(item => item.id))
    }, change('排序方式', 'default'), ({ ids }) => expect(ids).toEqual(all))
    expect(galleryItems.map(item => item.id)).toEqual(all)
  })

  it('分类、搜索、推荐、精选、已选取交集，空态重置筛选与顺序并保留清单', () => {
    const chosen = ['spotlight-card', 'shimmer-button', 'bento-card', 'button-group']
    const selection = run(chosen, click('热门动效'), change('搜索组件与区块', 'card'),
      click('仅看当前预设推荐'), click('仅看精选 ★'), click('仅看已选'), change('排序方式', 'name'),
      ({ ids, state }) => {
        expect(ids).toEqual(['spotlight-card'])
        // 现有条目均兼容全部预设，模拟切换至未列入兼容清单的预设。
        state.look = { ...state.look, base: 'unlisted' }
      }, ({ ids, get }) => {
        expect(ids).toEqual([])
        const summary = content(get('当前条件：').children)
        for (const part of ['card', '热门动效', 'unlisted', '仅看精选 ★', '仅看已选']) expect(summary).toContain(part)
        expect(get('未找到匹配的组件或区块')).toBeDefined()
        vi.stubGlobal('document', { activeElement: null })
        try { get('重置全部筛选').onClick!() } finally { vi.unstubAllGlobals() }
      }, ({ ids, state, get }) => {
        expect(ids).toEqual(all)
        expect(state.category).toBe('all')
        expect(get('搜索组件与区块').value).toBe('')
        expect(get('排序方式').value).toBe('default')
        for (const label of ['仅看当前预设推荐', '仅看精选 ★', '仅看已选']) expect(get(label)['aria-pressed']).toBe(false)
      })
    expect(selection.ids).toEqual(chosen)
    expect(selection.clear).not.toHaveBeenCalled()
  })

  it('verify-invariants 扫描画廊视图，0 errors / 0 warnings', () => {
    const file = 'showroom/src/shell/ComponentsGalleryView.tsx'
    const report = execFileSync(process.execPath, ['scripts/verify-invariants.mjs', '--target', '.', '--files', file, '--json'],
      { cwd: resolve(import.meta.dirname, '../..'), encoding: 'utf8' })
    expect(JSON.parse(report).summary).toMatchObject({ filesScanned: 1, errors: 0, warnings: 0 })
  })
})
