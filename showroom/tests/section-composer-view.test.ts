// TASK-118：区块拼装台接入主应用——路由、模板、增删重排、撤销、导出、清单同步与唯一 <main>
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { normalizeSelection, SelectionContext, toggleSelection } from '../src/components/ExportDrawer'
import { Home } from '../src/home/Home'
import { catalog, findPreset } from '../src/lib/catalog'
import {
  buildComposerCliCommand, COMPOSER_BLOCKS, COMPOSER_TEMPLATES, deserializeComposerUrl, generateComposedStarterHtml, MAX_SECTIONS,
  serializeComposerUrl, type ComposerUrlState
} from '../src/lib/composer'
import { decodeState, encodeState } from '../src/lib/url'
import SectionComposerView, {
  COMPOSER_KEY, COMPOSER_SCENES, composerReducer, composerShareLink, filterBlocks, restoreHistory, sceneOf, syncComposerUrl, syncSelection,
  type ComposerAction, type ComposerHistory
} from '../src/shell/SectionComposerView'
import type { Actions } from '../src/shell/state'

const root = resolve(import.meta.dirname, '../..')
const [HERO, BENTO, SHELL] = ['block-hero-cta', 'block-feature-bento', 'block-app-shell']
const noop = () => {}
const actions = new Proxy({}, { get: () => vi.fn() }) as Actions
const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0
const unescape = (text: string) => text.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"')
  .replaceAll('&#x27;', "'").replaceAll('&amp;', '&')

/** 用本地存储里的画布渲染完整双栏壳层；不传 blocks 表示首次打开 */
function render(query = '', blocks?: readonly string[], ids: readonly string[] = []) {
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => (key === COMPOSER_KEY && blocks ? JSON.stringify({ blocks }) : null), setItem: noop, removeItem: noop
  })
  const state = decodeState('?view=composer&' + query)
  const home = createElement(Home, {
    state, actions, recipe: [], setRecipe: noop, mobile: false, violation: undefined, exportOpen: false, setExportOpen: noop,
    composer: shown => createElement(SectionComposerView, { state: shown, actions, onExport: noop, onOpenMenu: noop })
  })
  return renderToStaticMarkup(createElement(SelectionContext, { value: { ids, toggle: noop, clear: noop } }, home))
}
const srcDoc = (html: string) => unescape(/srcDoc="([^"]*)"/i.exec(html)![1])
const command = (html: string) => unescape(/<code[^>]*aria-label="导出命令"[^>]*>([^<]*)</.exec(html)![1])
const queue = (html: string) => [...html.matchAll(/data-section="([^"]+)"/g)].map(match => match[1])

const play = (history: ComposerHistory, ...steps: ComposerAction[]) => steps.reduce(composerReducer, history)
const start = (...blocks: string[]) => restoreHistory({ blocks })
const blocksOf = (history: ComposerHistory) => history.present.sections.map(section => section.blockId)
const idsOf = (history: ComposerHistory) => history.present.sections.map(section => section.id)

afterEach(() => { vi.unstubAllGlobals() })

describe('路由与入口', () => {
  it('?view=composer 可分享，保留换肤并去掉分屏', () => {
    const state = decodeState('?view=composer&preset=READ-04&mode=dark&split=1')
    expect(state).toMatchObject({ view: 'composer', mode: 'dark', split: false })
    expect(encodeState(state)).toBe('preset=READ-04&mode=dark&view=composer')
  })
  it('侧栏常驻入口带区块数角标，仅在拼装台内高亮', () => {
    const entry = (html: string) => /<button[^>]*data-testid="side-composer".*?<\/button>/.exec(html)![0]
    const inside = entry(render())
    expect(inside).toContain('区块拼装台')
    expect(inside).toContain(`>${COMPOSER_BLOCKS.length}</span>`)
    expect(inside).toContain('aria-current="page"')
    const outside = renderToStaticMarkup(createElement(Home, {
      state: decodeState(''), actions, recipe: [], setRecipe: noop, mobile: false, violation: undefined, exportOpen: false, setExportOpen: noop
    }))
    expect(entry(outside)).not.toContain('aria-current')
  })
})

describe('目录筛选', () => {
  it('默认列出全部区块，每个区块恰好属于一个场景', () => {
    expect(filterBlocks('  ')).toEqual(COMPOSER_BLOCKS)
    expect(COMPOSER_SCENES.reduce((sum, item) => sum + item.count, 0)).toBe(COMPOSER_BLOCKS.length)
    for (const { scene, count: size } of COMPOSER_SCENES) expect(filterBlocks('', scene)).toHaveLength(size)
    expect(sceneOf('block-not-registered')).toBe('其他')
  })
  it('按名称、ID、场景与多关键词匹配，可叠加场景', () => {
    expect(filterBlocks('HERO-cta').map(block => block.id)).toEqual([HERO])
    expect(filterBlocks('应用导航').map(block => block.id)).toEqual([SHELL])
    expect(filterBlocks('ai 工作流').map(block => block.id)).toEqual(['block-ai-workflow-builder'])
    expect(filterBlocks('hero', 'AI 应用')).toEqual([])
    expect(filterBlocks('<script>')).toEqual([])
  })
})

describe('画布操作', () => {
  it('首次打开套用第一套模板；主动清空后保持为空；损坏的存储不抛错', () => {
    expect(blocksOf(restoreHistory(null))).toEqual(COMPOSER_TEMPLATES[0].blockIds)
    expect(blocksOf(start())).toEqual([])
    for (const bad of ['x', 7, [], { blocks: 'x', template: {} }]) expect(blocksOf(restoreHistory(bad))).toEqual(COMPOSER_TEMPLATES[0].blockIds)
    expect(blocksOf(start('unknown', HERO))).toEqual([HERO])
  })
  it.each(COMPOSER_TEMPLATES)('一键套用模板 $name，可撤销，重置回到该模板', ({ id, blockIds }) => {
    const applied = play(start(HERO), { type: 'template', id })
    expect(blocksOf(applied)).toEqual(blockIds)
    expect(blocksOf(play(applied, { type: 'undo' }))).toEqual([HERO])
    expect(blocksOf(play(applied, { type: 'add', blockId: HERO }, { type: 'clear' }, { type: 'reset' }))).toEqual(blockIds)
  })
  it('加入、上移、下移、移除、清空逐步生效并能逐步撤销', () => {
    const base = start(HERO, BENTO)
    const [a, b] = idsOf(base)
    const steps: [ComposerAction, string[]][] = [
      [{ type: 'add', blockId: SHELL }, [HERO, BENTO, SHELL]],
      [{ type: 'move', id: b, to: 'up' }, [BENTO, HERO, SHELL]],
      [{ type: 'move', id: a, to: 'down' }, [BENTO, SHELL, HERO]],
      [{ type: 'remove', id: b }, [SHELL, HERO]],
      [{ type: 'clear' }, []]
    ]
    const seen = [base]
    for (const [action, expected] of steps) {
      seen.push(composerReducer(seen.at(-1)!, action))
      expect(blocksOf(seen.at(-1)!)).toEqual(expected)
    }
    let current = seen.at(-1)!
    for (const before of seen.slice(0, -1).reverse()) {
      current = composerReducer(current, { type: 'undo' })
      expect(current.present).toEqual(before.present)
    }
    expect(composerReducer(current, { type: 'undo' })).toBe(current)
  })
  it('无效操作原样返回，不占用撤销步数', () => {
    const base = start(HERO, BENTO)
    const [a, b] = idsOf(base)
    const invalid: ComposerAction[] = [
      { type: 'add', blockId: 'button-group' }, { type: 'move', id: a, to: 'up' }, { type: 'move', id: b, to: 'down' },
      { type: 'remove', id: 'missing' }, { type: 'template', id: 'missing' }
    ]
    for (const action of invalid) expect(composerReducer(base, action)).toBe(base)
    const full = start(...Array<string>(MAX_SECTIONS).fill(HERO))
    expect(composerReducer(full, { type: 'add', blockId: HERO })).toBe(full)
    const pristine = restoreHistory(null)
    expect(composerReducer(pristine, { type: 'reset' })).toBe(pristine)
  })
})

describe('分享链接', () => {
  const shared: ComposerUrlState = { preset: 'READ-04', blockIds: [SHELL, HERO], viewport: '768' }
  /** 用链接打开页面：location 与主应用状态来自同一个地址 */
  const open = (search: string, draft?: readonly string[]) => {
    vi.stubGlobal('location', { search, href: 'https://hub.test/' + search, origin: 'https://hub.test', pathname: '/' })
    return render(search.replace(/^\?/, ''), draft)
  }
  const pressed = (html: string) => [...html.matchAll(/<button[^>]*class="composer-viewport"[^>]*aria-pressed="true"[^>]*aria-label="([^"]+)"/g)].map(m => m[1])

  it('链接里的预设、区块顺序与宽度优先于本地草稿，并提示可撤销', () => {
    const html = open('?' + serializeComposerUrl(shared), [BENTO])
    expect(queue(html)).toEqual([SHELL, HERO])
    expect(command(html)).toContain('--preset READ-04')
    expect(pressed(html)).toEqual(['平板 768px'])
    expect(html).toContain('撤销可找回你的草稿')
  })
  it('链接写明空画布时显示空画布', () => {
    expect(open('?view=composer&blocks=', [BENTO])).toContain('画布是空的')
  })
  it('没有区块、区块全部无效或不是拼装台链接时沿用本地草稿', () => {
    for (const search of ['?view=composer', '?view=composer&blocks=nope&preset=NOPE&vp=1', `?view=browse&blocks=${HERO}`]) {
      const html = open(search, [BENTO])
      expect(queue(html)).toEqual([BENTO])
      expect(pressed(html)).toEqual(['桌面 1440px'])
      expect(html).not.toContain('撤销可找回你的草稿')
    }
  })
  it('打开链接后撤销回到自己的草稿；没有草稿或内容相同则不留撤销步骤', () => {
    const history = restoreHistory({ blocks: [BENTO] }, [SHELL, HERO])
    expect(blocksOf(history)).toEqual([SHELL, HERO])
    expect(blocksOf(play(history, { type: 'undo' }))).toEqual([BENTO])
    expect(restoreHistory(null, [HERO]).past).toEqual([])
    expect(restoreHistory({ blocks: [HERO] }, [HERO]).past).toEqual([])
  })
  it('链接内容恰好是某套模板时，重置回到该模板', () => {
    const target = COMPOSER_TEMPLATES[2]
    expect(restoreHistory(null, target.blockIds).present.template).toBe(target.id)
  })
  it('同步地址用 replaceState，保留主应用参数；没有变化时不重复写入', () => {
    const location = { search: '?preset=READ-04&mode=dark&view=composer', origin: 'https://hub.test', pathname: '/hub/' }
    const replaceState = vi.fn((_state: unknown, _title: string, url: string) => { location.search = url })
    const pushState = vi.fn()
    vi.stubGlobal('location', location)
    vi.stubGlobal('history', { replaceState, pushState })
    syncComposerUrl(shared)
    syncComposerUrl(shared)
    expect(replaceState).toHaveBeenCalledTimes(1)
    expect(pushState).not.toHaveBeenCalled()
    expect(decodeState(location.search)).toMatchObject({ view: 'composer', mode: 'dark', vp: 768, look: { base: 'READ-04' } })
    expect(deserializeComposerUrl(location.search)).toEqual(shared)
    // 悬停预览临时换掉的预设不进入地址，也不进入分享链接
    syncComposerUrl({ ...shared, preset: 'PRO-02' })
    expect(replaceState).toHaveBeenCalledTimes(1)
    const link = new URL(composerShareLink({ ...shared, preset: 'PRO-02' }))
    expect(link.origin + link.pathname).toBe('https://hub.test/hub/')
    expect(link.search).toBe(location.search)
  })
})

describe('预览宽度切换', () => {
  it.each([[1440, '桌面'], [768, '平板'], [390, '手机']] as const)('%ipx：仅对应按钮按下，画框与 iframe 使用该宽度', (width, label) => {
    const html = render('vp=' + width)
    const group = /<div role="group" aria-label="预览宽度".*?<\/div>/.exec(html)![0]
    expect(count(group, /<button/g)).toBe(3)
    expect(count(group, /aria-pressed="true"/g)).toBe(1)
    expect(group).toMatch(new RegExp(`aria-pressed="true" aria-label="${label} ${width}px"`))
    expect(html).toMatch(new RegExp(`class="composer-page" data-viewport="${width}"`))
    expect(html).toMatch(new RegExp(`<iframe[^>]*style="width:${width}px`))
  })
  it('分享按钮与状态播报区常驻', () => {
    const html = render()
    expect(html).toMatch(/<button[^>]*composer-share[^>]*><svg.*?<\/svg>复制分享链接<\/button>/)
    expect(html).toMatch(/<p role="status" class="composer-status/)
  })
})

describe('同步导出清单', () => {
  const sync = (ids: string[], blocks: string[]) => {
    let current = ids
    const toggle = vi.fn((id: string) => { current = toggleSelection(current, id) })
    syncSelection({ ids: normalizeSelection(ids), toggle }, blocks)
    return { current, calls: toggle.mock.calls.length }
  }
  it('区块按画布顺序去重写入，保留已选组件，移除画布外的区块', () => {
    expect(sync(['button-group', SHELL, HERO], [HERO, BENTO, HERO]).current).toEqual(['button-group', HERO, BENTO])
  })
  it('已一致时不重复写入', () => {
    expect(sync(['button-group', HERO], [HERO, HERO]).calls).toBe(0)
  })
})

describe('SSR 渲染与导出内容', () => {
  it('首次打开展示第一套模板的队列、全部区块与四套模板', () => {
    const html = render()
    expect(queue(html)).toEqual(COMPOSER_TEMPLATES[0].blockIds)
    expect(count(html, /data-block-id="/g)).toBe(COMPOSER_BLOCKS.length)
    expect(count(html, /data-template="/g)).toBe(COMPOSER_TEMPLATES.length)
    expect(html).toMatch(new RegExp(`data-testid="composer-count">${COMPOSER_TEMPLATES[0].blockIds.length}<`))
  })
  it.each(catalog.presets.flatMap(preset => (['light', 'dark'] as const).map(mode => [preset.id, mode] as const)))(
    '%s %s：命令与预览同引擎输出逐字一致', (preset, mode) => {
      const blocks = [HERO, SHELL, HERO]
      const html = render(`preset=${preset}&mode=${mode}`, blocks)
      expect(command(html)).toBe(buildComposerCliCommand(preset, mode, blocks))
      const sections = blocks.map((blockId, index) => ({ id: `s${index + 1}`, blockId }))
      expect(srcDoc(html)).toBe(generateComposedStarterHtml({ preset, mode, sections }))
    })
  it('64 个区块分批上画布，外层与预览文档都只有一个 <main>', () => {
    for (let index = 0; index < COMPOSER_BLOCKS.length; index += 32) {
      const html = render('', COMPOSER_BLOCKS.slice(index, index + 32).map(block => block.id))
      expect(count(html, /<main\b/g)).toBe(1)
      expect(html).not.toContain('role="main"')
      expect(count(srcDoc(html), /<main\b/g)).toBe(1)
    }
  })
  it('预览 iframe 禁用脚本', () => {
    const sandbox = /<iframe[^>]*sandbox="([^"]*)"/.exec(render())![1]
    expect(sandbox).toBe('allow-same-origin')
  })
  it('空画布给出下一步，并停用复制、下载与导出', () => {
    const html = render('', [])
    expect(html).toContain('画布是空的')
    for (const label of ['复制命令', '复制 HTML', '下载 HTML', '同步并导出']) {
      expect(html).toMatch(new RegExp(`<button[^>]*disabled=""[^>]*>(?:<svg.*?</svg>)?${label}</button>`))
    }
  })
  it('重复区块与四维微调都会说明导出口径', () => {
    expect(render('', [HERO, HERO])).toContain('重复的区块在命令中只列一次')
    expect(render('', [HERO])).not.toContain('重复的区块在命令中只列一次')
    const base = findPreset('READ-04')!
    const density = base.dims.density === 'compact' ? 'spacious' : 'compact'
    expect(render(`preset=READ-04&density=${density}`)).toContain('还原为 READ-04')
    expect(render('preset=READ-04')).not.toContain('还原为')
  })
  it('首尾行的移动按钮保持可聚焦，仅以 aria-disabled 标记', () => {
    const html = render('', [HERO, BENTO])
    expect(html).toMatch(/<button[^>]*aria-label="上移 首屏行动区"[^>]*aria-disabled="true"/)
    expect(html).toMatch(/<button[^>]*aria-label="下移 Bento 特性矩阵"[^>]*aria-disabled="true"/)
    expect(html).not.toMatch(/<button[^>]*aria-label="下移 首屏行动区"[^>]*aria-disabled/)
  })
})

it('视图、样式与壳层通过防漂移门禁：0 错误 0 警告', () => {
  const files = ['shell/SectionComposerView.tsx', 'shell/SectionComposerView.css', 'home/Sidebar.tsx', 'home/Home.tsx', 'shell/App.tsx']
  const report = JSON.parse(execFileSync(process.execPath, [
    resolve(root, 'scripts/verify-invariants.mjs'), '--target', root, '--files', files.map(file => 'showroom/src/' + file).join(','), '--json'
  ], { encoding: 'utf8' }))
  expect(report.summary).toMatchObject({ errors: 0, warnings: 0, filesScanned: files.length })
  const css = readFileSync(resolve(root, 'showroom/src/shell/SectionComposerView.css'), 'utf8')
  expect(css).toContain('prefers-reduced-motion')
})
