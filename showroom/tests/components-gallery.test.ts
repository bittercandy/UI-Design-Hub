import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import registry from '../../registry/components-registry.json'
import synced from '../src/generated/components-catalog.json'
import { filterGallery, galleryItems } from '../src/components-kit'
import { ExportSelection, normalizeSelection, selectionCommand, selectionFiles, toggleSelection } from '../src/components/ExportDrawer'
import { catalog, lookOf } from '../src/lib/catalog'
import { cliCommand, EXPORT_FILES, sha256 } from '../src/lib/exporters'
import { COMPONENT_FILTERS, decodeState } from '../src/lib/url'
import { Home } from '../src/home/Home'
import ComponentsGalleryView from '../src/shell/ComponentsGalleryView'
import type { Actions } from '../src/shell/state'

const root = resolve(import.meta.dirname, '../..')
const ids = registry.items.map(item => item.id)
const noop = () => {}
const actions = new Proxy({}, { get: () => vi.fn() }) as Actions

describe('工作台注册表与筛选', () => {
  it('28 项按注册表顺序绑定真实 Demo 和可复制代码', () => {
    expect(synced).toEqual(registry)
    expect(new Set(ids).size).toBe(28)
    expect(galleryItems.map(item => item.id)).toEqual(ids)
    for (const item of galleryItems) {
      expect(item.codeSnippet.trim().length).toBeGreaterThan(30)
      expect(typeof item.Demo).toBe('function')
      expect(item.tokensUsed.length).toBeGreaterThan(0)
      if (item.category === 'classic-core') expect(item.codeSnippet).toBe(item.snippet)
      if (item.category === 'popular-motion') expect(item.codeSnippet).toContain(item.id + '.tsx')
    }
    expect(galleryItems.filter(item => item.tier === 'showpiece').map(item => item.id)).toEqual(['spotlight-card', 'shimmer-button'])
  })
  it('分类数量、空白、混合关键词与无匹配', () => {
    expect(COMPONENT_FILTERS.map(filter => filter.count)).toEqual([28, 12, 8, 8])
    for (const { id, count } of COMPONENT_FILTERS) expect(filterGallery(id, '  ')).toHaveLength(count)
    expect(filterGallery('all', '  BUTTON   按钮组 ').map(item => item.id)).toEqual(['button-group'])
    expect(filterGallery('popular-motion', 'SPOTLIGHT')).toHaveLength(1)
    expect(filterGallery('classic-core', 'spotlight')).toHaveLength(0)
    expect(filterGallery('page-block', 'pricing')[0].id).toBe('block-pricing-tiers')
    expect(filterGallery('all', 'semantic.color.input').length).toBeGreaterThan(0)
    expect(filterGallery('all', '<script>')).toHaveLength(0)
  })
})

describe('清单与导出', () => {
  const look = lookOf(catalog.presets[0])
  const mode = catalog.presets[0].defaultMode
  it('去重并丢弃损坏的存储值、过期 ID 和非注册命令参数', () => {
    expect(normalizeSelection({})).toEqual([])
    expect(normalizeSelection(null)).toEqual([])
    const initial = [ids[0], 3, ids[0], 'deleted', '__proto__', ids[1]]
    expect(normalizeSelection(initial)).toEqual(ids.slice(0, 2))
    expect(toggleSelection(initial, ids[0])).toEqual([ids[1]])
    expect(toggleSelection([], ids[0])).toEqual([ids[0]])
    expect(selectionCommand(look, mode, './design', ['bad --to dir'])).toBe(cliCommand(look, mode))
    expect(selectionCommand(look, mode, './project files', [ids[0]])).toContain("--to './project files'")
  })
  it('抽屉 SSR 提供单项移除与清空入口', () => {
    const html = renderToStaticMarkup(createElement(ExportSelection, {
      selection: { ids: ['button-group', 'block-app-shell'], toggle: noop, clear: noop }
    }))
    expect(html).toContain('清空清单')
    expect(html).toContain('aria-label="移除按钮组"')
    expect(html.match(/aria-label="移除/g)).toHaveLength(2)
  })
  for (const picked of [[], ['button-group'], ['block-app-shell'], ['block-app-shell', 'spotlight-card', 'button-group'], ids]) {
    it('真实 CLI 与浏览器五文件逐字节一致 · ' + (picked.length === 28 ? '全部' : picked.join(',') || '空选'), async () => {
      const dir = mkdtempSync(join(tmpdir(), 'gallery-export-'))
      try {
        const cmd = selectionCommand(look, mode, dir, picked)
        expect(cmd.startsWith('node scripts/hub.mjs export --preset ' + look.base)).toBe(true)
        expect(cmd.includes('--components ')).toBe(picked.some(id => !id.startsWith('block-')))
        expect(cmd.includes('--blocks ')).toBe(picked.some(id => id.startsWith('block-')))
        execFileSync(process.execPath, cmd.split(' ').slice(1), { cwd: root })
        const files = await selectionFiles(look, mode, [], picked)
        for (const file of EXPORT_FILES) expect(files[file], file).toBe(readFileSync(join(dir, file), 'utf8'))
        for (const id of picked) expect(files['DESIGN.md']).toContain('`' + id + '`')
      } finally { rmSync(dir, { recursive: true, force: true }) }
    })
  }
  it('保留配方并按最终 DESIGN.md 重算锁摘要', async () => {
    const files = await selectionFiles(look, mode, ['bento-grid'], ['spotlight-card'])
    const lock = JSON.parse(files['hub-lock.json'])
    expect(files['DESIGN.md']).toContain('## 11.')
    expect(files['DESIGN.md']).toContain('★')
    expect(lock.components).toEqual(['spotlight-card'])
    expect(lock.sha256['DESIGN.md']).toBe(await sha256(files['DESIGN.md']))
  })
})

describe('工作台 SSR 与语义 Token', () => {
  function render(query: string) {
    const state = decodeState('?view=components&' + query)
    return renderToStaticMarkup(createElement(Home, {
      state, actions, recipe: [], setRecipe: noop, mobile: false, violation: undefined, exportOpen: false, setExportOpen: noop,
      gallery: shown => createElement(ComponentsGalleryView, { state: shown, actions, onExport: noop, onOpenMenu: noop })
    }))
  }
  it.each(COMPONENT_FILTERS)('$id 分类的唯一 main 是画廊主舞台', ({ id, count }) => {
    const html = render('category=' + id)
    expect(html.match(/data-item-id="/g)).toHaveLength(count)
    expect(html.match(/<main\b/g)).toHaveLength(1)
    expect(html).toContain('<main class="gallery-stage">')
    expect(html).not.toContain('role="main"')
    expect(html.includes('aria-label="示例主内容区"')).toBe(id === 'all' || id === 'page-block')
  })
  it('常驻双栏同步主题四维，28 项均渲染', () => {
    const html = render('preset=READ-04&mode=dark&surface=soft&density=compact&typo=humanist')
    expect(html).toContain('组件与区块（28）')
    expect(html).toContain('class="lv dark"')
    for (const attr of ['data-surface="soft"', 'data-density="compact"', 'data-typo="humanist"', 'aria-label="实时交互预览区"']) expect(html).toContain(attr)
    expect(html.match(/data-item-id="/g)).toHaveLength(28)
    expect(html.match(/★ Showpiece/g)).toHaveLength(2)
  })
  it('深链打开对应检查器并展示两类无障碍说明', () => {
    const html = render('category=popular-motion&component=spotlight-card')
    const item = galleryItems.find(entry => entry.id === 'spotlight-card')!
    expect(html.match(/data-item-id="/g)).toHaveLength(8)
    for (const text of [item.tokensUsed[0], item.a11y.keyboard, item.a11y.reducedMotion, '复制代码', '复制语义 Token', '复制无障碍说明', 'spotlight-card.tsx']) {
      expect(html).toContain(text)
    }
  })
  it('新增组件与工作台样式无硬编码裸色', () => {
    for (const path of ['shell/ComponentsGalleryView.tsx', 'components-kit/index.ts', 'components/ExportDrawer.tsx', 'styles/living.css']) {
      const source = readFileSync(join(root, 'showroom/src', path), 'utf8')
      const section = path.endsWith('.css') ? source.slice(source.indexOf('/* P2 工作台')) : source
      expect(section.length).toBeGreaterThan(100)
      expect(section, path).not.toMatch(/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(|:\s*(?:white|black|red|blue|green)\b/i)
    }
  })
  it('.gallery-stage 建立定位上下文，防止区块内 .sr-only 逃逸撑高外层 .lv 导致窄屏工具栏滚出视口', () => {
    const css = readFileSync(join(root, 'showroom/src/styles/living.css'), 'utf8')
    const match = css.match(/\.gallery-stage\s*\{([^}]*)\}/)
    expect(match).not.toBeNull()
    expect(match![1]).toMatch(/position\s*:\s*relative\b/)
  })
})
