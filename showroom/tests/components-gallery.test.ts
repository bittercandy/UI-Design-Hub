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
import ComponentsGalleryView, { CopyCommand, EmptyState, fitsPreset, galleryShortcut, itemCommand } from '../src/shell/ComponentsGalleryView'
import type { Actions } from '../src/shell/state'

const root = resolve(import.meta.dirname, '../..')
const ids = registry.items.map(item => item.id)
const noop = () => {}
const actions = new Proxy({}, { get: () => vi.fn() }) as Actions

describe('工作台注册表与筛选', () => {
  it('252 项按注册表顺序绑定真实 Demo 和可复制代码', () => {
    expect(synced).toEqual(registry)
    expect(new Set(ids).size).toBe(252)
    expect(galleryItems.map(item => item.id)).toEqual(ids)
    for (const item of galleryItems) {
      expect(item.codeSnippet.trim().length).toBeGreaterThan(30)
      expect(typeof item.Demo).toBe('function')
      expect(item.tokensUsed.length).toBeGreaterThan(0)
      if (item.category === 'classic-core') expect(item.codeSnippet).toBe(item.snippet)
      if (item.category === 'popular-motion') expect(item.codeSnippet).toContain(item.id + '.tsx')
    }
    expect(galleryItems.filter(item => item.tier === 'showpiece').map(item => item.id))
      .toEqual(['spotlight-card', 'shimmer-button', 'popular-border-beam', 'popular-dynamic-island', 'popular-glow-bento-grid', 'popular-dock-command-bar',
        'popular-spotlight-pricing-card', 'popular-expandable-bento-tile', 'popular-holographic-id-card', 'popular-liquid-glass-pill-nav',
        'popular-glass-prism-card', 'popular-spotlight-command-hero', 'popular-3d-flip-product-card', 'popular-cursor-spotlight-list', 'popular-chromatic-border-cta', 'popular-spotlight-feature-matrix'])
  })
  it('分类数量、空白、混合关键词与无匹配', () => {
    expect(COMPONENT_FILTERS.map(filter => filter.count)).toEqual([252, 124, 64, 64])
    for (const { id, count } of COMPONENT_FILTERS) expect(filterGallery(id, '  ')).toHaveLength(count)
    expect(filterGallery('all', '  BUTTON   按钮组 ').map(item => item.id)).toEqual(['button-group'])
    expect(filterGallery('popular-motion', 'SPOTLIGHT').map(item => item.id)).toEqual(['spotlight-card', 'popular-spotlight-pricing-card', 'popular-command-spotlight-chip', 'popular-spotlight-command-hero', 'popular-cursor-spotlight-list', 'popular-spotlight-feature-matrix'])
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
  // DESIGN.md 上限 250 行，两组同选最多容纳 99 项；首、中、尾三段合起来覆盖全部 252 项。
  const LIMIT = 99
  for (const picked of [[], ['button-group'], ['block-app-shell'], ['block-app-shell', 'spotlight-card', 'button-group'], ids.slice(0, LIMIT), ids.slice(LIMIT, LIMIT * 2), ids.slice(-LIMIT)]) {
    it('真实 CLI 与浏览器五文件逐字节一致 · ' + (picked.length === LIMIT ? `满额 ${LIMIT} 项（${picked[0]} 起）` : picked.join(',') || '空选'), async () => {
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
  it.each([LIMIT + 1, ids.length])('选 %i 项自动紧凑排版仍严守 250 行上限且 CLI 与浏览器逐字节一致', async count => {
    const dir = mkdtempSync(join(tmpdir(), 'gallery-packed-' + count + '-'))
    try {
      const picked = ids.slice(0, count)
      const args = selectionCommand(look, mode, dir, picked).split(' ').slice(1)
      execFileSync(process.execPath, args, { cwd: root, stdio: 'pipe' })
      const files = await selectionFiles(look, mode, [], picked)
      for (const file of EXPORT_FILES) expect(files[file], file).toBe(readFileSync(join(dir, file), 'utf8'))
      expect(files['DESIGN.md'].trimEnd().split('\n').length).toBeLessThanOrEqual(250)
      for (const id of picked) expect(files['DESIGN.md']).toContain('`' + id + '`')
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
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
  it('常驻双栏同步主题四维，252 项均渲染', () => {
    const html = render('preset=READ-04&mode=dark&surface=soft&density=compact&typo=humanist')
    expect(html).toContain('组件与区块（252）')
    expect(html).toContain('class="lv dark"')
    for (const attr of ['data-surface="soft"', 'data-density="compact"', 'data-typo="humanist"', 'aria-label="实时交互预览区"']) expect(html).toContain(attr)
    expect(html.match(/data-item-id="/g)).toHaveLength(252)
    expect(html.match(/★ Showpiece/g)).toHaveLength(16)
  })
  it('深链打开对应检查器并展示两类无障碍说明', () => {
    const html = render('category=popular-motion&component=spotlight-card')
    const item = galleryItems.find(entry => entry.id === 'spotlight-card')!
    expect(html.match(/data-item-id="/g)).toHaveLength(64)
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

describe('画廊交互：预设筛选、命令复制与快捷键', () => {
  const [preset] = catalog.presets
  const look = lookOf(preset)
  const mode = preset.defaultMode
  const component = galleryItems.find(item => item.kind === 'component')!
  const block = galleryItems.find(item => item.kind === 'block')!

  function render(query = '') {
    const state = decodeState('?view=components&' + query)
    return renderToStaticMarkup(createElement(ComponentsGalleryView, { state, actions, onExport: noop, onOpenMenu: noop }))
  }
  const fitButton = (html: string) => html.match(/<button[^>]*>(?:(?!<\/button>).)*仅看当前预设推荐.*?<\/button>/)![0]
  const copyButton = (html: string, name: string) => html.match(new RegExp(`<button[^>]*aria-label="[^"]*：${name}"[^>]*>`))![0]

  /** 临时把条目标记为与指定预设不兼容，验证数量来自数据而非写死的总数 */
  function withoutPreset(item: (typeof galleryItems)[number], presetId: string, run: () => void) {
    const original = item.compatiblePresets
    item.compatiblePresets = original.filter(id => id !== presetId)
    try { run() } finally { item.compatiblePresets = original }
  }

  describe('当前预设兼容筛选', () => {
    it('只认条目的 compatiblePresets', () => {
      expect(fitsPreset({ compatiblePresets: ['GOV-01'] }, 'GOV-01')).toBe(true)
      expect(fitsPreset({ compatiblePresets: ['GOV-01'] }, 'PRO-02')).toBe(false)
      expect(fitsPreset({ compatiblePresets: [] }, 'GOV-01')).toBe(false)
    })
    it.each(catalog.presets.map(p => p.id))('%s 的匹配数与注册表一致，默认不启用', id => {
      const button = fitButton(render('preset=' + id))
      const expected = registry.items.filter(item => item.compatiblePresets.includes(id)).length
      expect(button).toContain('aria-pressed="false"')
      expect(button).toContain(`<span class="sr-num">${expected}</span>`)
      expect(button).toContain(id)
    })
    it('匹配数随条目兼容性、预设与分类变化', () => {
      withoutPreset(component, preset.id, () => {
        const count = (query: string) => Number(fitButton(render(query)).match(/sr-num">(\d+)</)![1])
        expect(count('preset=' + preset.id)).toBe(galleryItems.length - 1)
        expect(count('preset=' + catalog.presets[1].id)).toBe(galleryItems.length)
        expect(count('preset=' + preset.id + '&category=' + component.category))
          .toBe(filterGallery(component.category, '').length - 1)
        expect(count('preset=' + preset.id + '&category=page-block')).toBe(filterGallery('page-block', '').length)
      })
    })
    it('不兼容条目禁用复制，避免交付必然失败的命令', () => {
      withoutPreset(component, preset.id, () => {
        const html = render('preset=' + preset.id + '&component=' + component.id)
        expect(copyButton(html, component.name)).toContain('disabled=""')
        expect(copyButton(html, component.name)).toContain('预设不兼容')
        expect(copyButton(html, block.name)).not.toContain('disabled=""')
        expect(html).not.toContain('复制导出命令')
      })
    })
  })

  describe('分类与搜索', () => {
    it.each(COMPONENT_FILTERS)('$id 分类只有自身处于按下态，且只渲染该类条目', ({ id, label }) => {
      const html = render('category=' + id)
      const group = html.match(/aria-label="按分类筛选">(.*?)<\/div>/)![1]
      expect(group.match(/aria-pressed="true"/g)).toHaveLength(1)
      expect(group).toMatch(new RegExp(`aria-pressed="true"[^>]*>${label}`))
      expect([...html.matchAll(/data-item-id="([^"]+)"/g)].map(match => match[1]))
        .toEqual(filterGallery(id, '').map(item => item.id))
    })
    it('关键字与分类取交集，清空关键字后恢复该分类全部条目', () => {
      expect(filterGallery('page-block', block.id).map(item => item.id)).toEqual([block.id])
      expect(filterGallery(component.category, block.id)).toEqual([])
      expect(filterGallery('page-block', '')).toHaveLength(COMPONENT_FILTERS.find(filter => filter.id === 'page-block')!.count)
    })
  })

  describe('空状态', () => {
    const empty = (props: Partial<Parameters<typeof EmptyState>[0]> = {}) =>
      EmptyState({ query: '', category: 'all', preset: '', onReset: noop, ...props })
    it('逐条说明生效的筛选条件并转义关键字', () => {
      const html = renderToStaticMarkup(empty({ query: ' <b>没有</b> ', category: 'popular-motion', preset: preset.id }))
      expect(html).toContain('未找到匹配的组件或区块')
      expect(html).toContain(`当前条件：关键词「&lt;b&gt;没有&lt;/b&gt;」，分类「热门动效」，仅看 ${preset.id} 推荐`)
    })
    it('不提及未启用的条件', () => {
      const html = renderToStaticMarkup(empty({ query: 'zzz' }))
      expect(html).toContain('当前条件：关键词「zzz」<')
      expect(html).not.toContain('分类「')
      expect(html).not.toContain('仅看')
    })
    it('重置按钮触发回调并标注 Esc', () => {
      const onReset = vi.fn()
      const children = empty({ query: 'zzz', onReset }).props.children as { type: string; props: Record<string, unknown> }[]
      const button = children.find(child => child && child.type === 'button')!
      expect(button.props['aria-keyshortcuts']).toBe('Escape')
      ;(button.props.onClick as () => void)()
      expect(onReset).toHaveBeenCalledTimes(1)
    })
    it('有结果时不渲染空状态', () => expect(render()).not.toContain('重置全部筛选'))
  })

  describe('复制 CLI 导出命令', () => {
    it('组件只用 --components，区块只用 --blocks', () => {
      const base = `node scripts/hub.mjs export --preset ${preset.id} --mode ${mode} --to ./design`
      expect(itemCommand(look, mode, component.id)).toBe(`${base} --components ${component.id}`)
      expect(itemCommand(look, mode, block.id)).toBe(`${base} --blocks ${block.id}`)
    })
    it('全部条目按 kind 选择参数，并跟随预设、深浅色与维度微调', () => {
      const other = catalog.presets[1]
      const density = catalog.dimensions.density.find(option => option.id !== other.dims.density)!.id
      const custom = { base: other.id, dims: { ...other.dims, density } }
      for (const item of galleryItems) {
        const command = itemCommand(custom, 'dark', item.id)
        expect(command).toContain(`--preset ${other.id} --density ${density} --mode dark`)
        expect(command.endsWith((item.kind === 'block' ? ' --blocks ' : ' --components ') + item.id)).toBe(true)
      }
    })
    it.each([['组件', component], ['区块', block]] as const)('%s命令可被真实 CLI 执行', (_, item) => {
      const dir = mkdtempSync(join(tmpdir(), 'gallery-command-'))
      try {
        const [, script, ...args] = itemCommand(look, mode, item.id).split(' ')
        execFileSync(process.execPath, [join(root, script), ...args], { cwd: dir })
        const lock = JSON.parse(readFileSync(join(dir, 'design/hub-lock.json'), 'utf8'))
        expect(lock[item.kind === 'block' ? 'blocks' : 'components']).toEqual([item.id])
      } finally { rmSync(dir, { recursive: true, force: true }) }
    })
    it('按钮区分待复制、已复制与失败，且只影响被点击的条目', () => {
      const show = (copied: { id: string; ok: boolean } | null) =>
        renderToStaticMarkup(createElement(CopyCommand, { item: component, look, mode, copied, onCopy: noop }))
      expect(show(null)).toContain(`aria-label="复制命令：${component.name}"`)
      expect(show({ id: component.id, ok: true })).toContain(`aria-label="已复制：${component.name}"`)
      expect(show({ id: component.id, ok: true })).toContain('data-copied="true"')
      expect(show({ id: component.id, ok: false })).toContain(`aria-label="复制失败：${component.name}"`)
      expect(show({ id: component.id, ok: false })).not.toContain('data-copied')
      expect(show({ id: block.id, ok: true })).toBe(show(null))
    })
    it('点击时回传当前条目', () => {
      const onCopy = vi.fn()
      CopyCommand({ item: block, look, mode, copied: null, onCopy }).props.onClick()
      expect(onCopy).toHaveBeenCalledWith(block)
    })
    it('每张卡片都有复制入口，全页共用一个初始为空的 aria-live 播报区', () => {
      const html = render()
      expect(html.match(/aria-label="复制命令：/g)).toHaveLength(galleryItems.length)
      expect(html.match(/<header class="gallery-tools">.*?<\/header>/)![0]).toContain('<p class="sr-only" aria-live="polite"></p>')
    })
    it('检查器展示可手动选取的完整命令', () => {
      const html = render('component=' + block.id)
      expect(html).toContain('复制导出命令')
      expect(html).toContain(`<code>${itemCommand(look, mode, block.id)}</code>`)
    })
  })

  describe('快捷键', () => {
    // Node 环境没有 DOM：只模拟目标元素与浮层查询，真实绑定由浏览器验收
    function press(key: string, target: object | 'search' = { tagName: 'BODY' }, options: object = {}, overlay = false) {
      const search = { tagName: 'INPUT', type: 'search', ownerDocument: { querySelector: () => (overlay ? {} : null) } }
      const event = { key, target: target === 'search' ? search : target, ...options }
      return galleryShortcut(event as unknown as KeyboardEvent, search as unknown as HTMLInputElement)
    }
    it('非输入状态下 / 聚焦搜索，Esc 重置筛选', () => {
      expect(press('/')).toBe('focus')
      expect(press('Escape')).toBe('reset')
      expect(press('/', { tagName: 'BUTTON' })).toBe('focus')
      expect(press('/', { tagName: 'INPUT', type: 'checkbox' })).toBe('focus')
    })
    it('搜索框内 / 正常输入，Esc 仍可清空', () => {
      expect(press('/', 'search')).toBeNull()
      expect(press('Escape', 'search')).toBe('reset')
    })
    it.each([
      ['文本框', { tagName: 'INPUT', type: 'text' }], ['邮箱框', { tagName: 'INPUT', type: 'email' }],
      ['多行文本', { tagName: 'TEXTAREA' }], ['下拉框', { tagName: 'SELECT' }],
      ['富文本', { tagName: 'DIV', isContentEditable: true }]
    ])('%s 内不触发', (_, target) => {
      expect(press('/', target)).toBeNull()
      expect(press('Escape', target)).toBeNull()
    })
    it.each(['ctrlKey', 'metaKey', 'altKey', 'isComposing', 'defaultPrevented'])('%s 时忽略', flag => {
      expect(press('/', undefined, { [flag]: true })).toBeNull()
      expect(press('Escape', 'search', { [flag]: true })).toBeNull()
    })
    it('浮层打开时把按键让给浮层', () => {
      expect(press('/', undefined, {}, true)).toBeNull()
      expect(press('Escape', undefined, {}, true)).toBeNull()
    })
    it('组件 Demo 内的 Esc 不重置画廊', () => {
      const inDemo = { tagName: 'BUTTON', closest: (css: string) => (css === '.gallery-preview' ? {} : null) }
      expect(press('Escape', inDemo)).toBeNull()
      expect(press('/', inDemo)).toBe('focus')
    })
    it('无关按键与未挂载时不处理', () => {
      for (const key of ['?', 'a', 'Enter', 'Esc']) expect(press(key)).toBeNull()
      expect(galleryShortcut({ key: '/' } as KeyboardEvent, null)).toBeNull()
    })
    it('搜索框向辅助技术声明快捷键', () => {
      expect(render()).toMatch(/<input[^>]*type="search"[^>]*aria-keyshortcuts="\/"/)
    })
  })

  it.each(['', 'category=page-block', 'component=' + component.id, 'category=page-block&component=' + block.id])(
    '唯一 main 地标在检查器开合时不变（%s）', query => {
      const html = render(query)
      expect(html.match(/<main\b/g)).toHaveLength(1)
      expect(html).not.toContain('role="main"')
      expect(html.indexOf('</header>')).toBeLessThan(html.indexOf('<main'))
    })
})
