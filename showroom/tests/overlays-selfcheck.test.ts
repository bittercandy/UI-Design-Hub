import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { filterGallery, galleryItems } from '../src/components-kit'
import { CommandPalette, componentCmds, componentSearch, loadKit, searchCmds, type Cmd } from '../src/home/Overlays'
import { catalog, lookOf, type Dims, type Look, type Mode } from '../src/lib/catalog'
import { contrastReport, CORE_PAIRS } from '../src/lib/contrast'
import { check } from '../src/lib/rules'
import { CATEGORY_NAMES, decodeState } from '../src/lib/url'
import { formatSelfCheckMarkdown, SelfCheck } from '../src/shell/SelfCheck'

const root = resolve(import.meta.dirname, '../..')
const FILES = ['showroom/src/home/Overlays.tsx', 'showroom/src/shell/SelfCheck.tsx']
const noop = () => {}
const find = (q: string) => componentCmds({ filterGallery }, q, noop).map(c => c.id)
const palette = (cmds: Cmd[] = []) => renderToStaticMarkup(createElement(CommandPalette, { cmds, onClose: noop, onPreview: noop }))

afterEach(() => vi.unstubAllGlobals())

describe('⌘K 组件与区块检索', () => {
  it('空查询按注册表顺序列出全部 156 项，同属一个分组', () => {
    const cmds = componentCmds({ filterGallery }, '  ', noop)
    expect(cmds.map(c => c.id)).toEqual(galleryItems.map(i => i.id))
    expect(cmds).toHaveLength(156)
    expect(new Set(cmds.map(c => c.group))).toEqual(new Set(['组件与区块']))
  })
  it('156 项都能用中文名、英文 ID（含大写）检索到', () => {
    for (const { id, name } of galleryItems) {
      expect(find(name), name).toContain(id)
      expect(find(id), id).toContain(id)
      expect(find(`  ${id.toUpperCase()} `), id).toContain(id)
    }
  })
  it('分类名与 tokensUsed 可检索', () => {
    for (const category of ['classic-core', 'popular-motion', 'page-block'] as const) {
      const want = galleryItems.filter(i => i.category === category).map(i => i.id)
      expect(find(CATEGORY_NAMES[category])).toEqual(expect.arrayContaining(want))
    }
    for (const item of galleryItems) expect(find(item.tokensUsed[0]), item.id).toContain(item.id)
  })
  it('无匹配与特殊字符返回空', () => {
    for (const q of ['不存在的组件', 'zzz-nope', '<script>', '.*']) expect(find(q), q).toEqual([])
  })
  it('原有命令仍按整串包含匹配并限 60 条', () => {
    const cmds = Array.from({ length: 80 }, (_, i): Cmd => ({ id: 'c' + i, group: '操作', label: '命令' + i, keywords: 'Dark', run: noop }))
    expect(searchCmds(cmds, '')).toHaveLength(60)
    expect(searchCmds(cmds, ' dARK ')).toHaveLength(60)
    expect(searchCmds(cmds, '命令79').map(c => c.id)).toEqual(['c79'])
    expect(searchCmds(cmds, '命令 79')).toEqual([])
  })
})

describe('⌘K 直达组件', () => {
  it('156 项地址都等价于 ?view=components&category=all&component=<id>，并沿用主题与深浅色', () => {
    const theme = 'preset=READ-04&mode=dark&surface=soft'
    for (const { id } of galleryItems) {
      for (const from of [theme, theme + '&view=term&term=spotlight', theme + '&view=components&category=page-block&component=block-app-shell']) {
        expect(decodeState(componentSearch(id, '?' + from)), id).toEqual(decodeState(`?${theme}&view=components&category=all&component=${id}`))
      }
    }
  })
  it('执行时新增一条历史并发出 popstate；已在该组件时不重复入栈', () => {
    const location = { search: '?preset=GOV-01' }
    const pushState = vi.fn((_s: unknown, _t: string, url: string) => { location.search = url })
    const seen: string[] = []
    vi.stubGlobal('location', location)
    vi.stubGlobal('history', { pushState })
    vi.stubGlobal('PopStateEvent', Event)
    vi.stubGlobal('dispatchEvent', (e: Event) => { seen.push(e.type + location.search) })
    const [cmd] = componentCmds({ filterGallery }, 'spotlight-card')
    cmd.run()
    expect(seen).toEqual(['popstate?preset=GOV-01&view=components&component=spotlight-card'])
    cmd.run()
    expect(pushState).toHaveBeenCalledTimes(1)
  })
})

describe('⌘K 面板渲染', () => {
  it('分包未就绪时提示加载中，就绪后 156 项排在原有命令之后', async () => {
    const cmd: Cmd = { id: 'mode', group: '操作', label: '切换到深色', run: noop }
    expect(palette([cmd])).toContain('正在加载组件与区块…')
    await loadKit()
    const html = palette([cmd])
    expect(html).not.toContain('正在加载组件与区块…')
    expect(html.match(/role="option"/g)).toHaveLength(157)
    expect(html.match(/>组件与区块<\/p>/g)).toHaveLength(1)
    expect(html.indexOf('cmd-操作-mode')).toBeLessThan(html.indexOf('cmd-组件与区块-button-group'))
    // 选项不占 Tab 位，焦点始终留在输入框
    expect(html.match(/role="option"[^>]*tabindex="-1"/g)).toHaveLength(157)
  })
})

describe('自检摘要 Markdown', () => {
  const preset = catalog.presets[0]
  const report = (look: Look, modes: Mode[]) => formatSelfCheckMarkdown({ look, modes, violation: check(look.dims, modes) })
  const custom = (dims: Partial<Dims>): Look => ({ base: preset.id, dims: { ...preset.dims, ...dims } })

  it('合法预设：标题、四维、合法性、完全一致与浅深双列对比度', () => {
    const md = report(lookOf(preset), ['light'])
    expect(md).toContain(`## 组合自检 · ${preset.id} ${preset.name}\n`)
    for (const id of Object.values(preset.dims)) expect(md).toContain('`' + id + '`')
    expect(md).toContain('- R1–R4 合法性：合法（已检查浅色模式）')
    expect(md).toContain(`- 最近预设：${preset.id} ${preset.name}，完全一致`)
    expect(md).toContain('| 核心对比度 | 浅色 | 深色 |\n| --- | --- | --- |\n')
    expect(md.split('\n').filter(l => /^\| (正文|次要文字|按钮文字|焦点环) \|/.test(l))).toHaveLength(4)
    expect(md).not.toMatch(/undefined|NaN|无数据/)
    expect(md.endsWith('|\n')).toBe(true)
  })
  it('全部预设的对比度数值与等级都和 contrastReport 一致', () => {
    for (const p of catalog.presets) {
      const md = report(lookOf(p), [p.defaultMode])
      for (const pair of CORE_PAIRS) {
        const cells = (['light', 'dark'] as const).map(mode => {
          const row = contrastReport(p.dims.palette, mode).find(r => r.foreground === pair.foreground && r.background === pair.background)!
          return `${row.ratio.toFixed(2)}:1 ${row.ratio < row.required ? '不达标' : row.ratio >= 7 ? 'AAA' : row.required >= 4.5 ? 'AA' : '≥3'}`
        })
        expect(md, p.id).toContain(`| ${pair.label} | ${cells.join(' | ')} |`)
      }
    }
  })
  it('非法组合给出规则编号、原因与触发模式', () => {
    const brutal = report(custom({ surface: 'brutal', typography: 'song-kai' }), ['light'])
    expect(brutal).toContain('- R1–R4 合法性：不合法，R2：')
    expect(brutal).toContain('（浅色模式）')
    expect(brutal).not.toContain('：合法')
  })
  it('只在浅色下违规的组合：结论跟随所检查的模式', () => {
    const glass = custom({ palette: catalog.presets.find(p => !['ink-night', 'ocean-data', 'signal'].includes(p.dims.palette))!.dims.palette, surface: 'glass' })
    expect(report(glass, ['light', 'dark'])).toMatch(/不合法，R1：.*（浅色模式）/)
    expect(report(glass, ['dark'])).toContain('合法性：合法（已检查深色模式）')
    expect(report(lookOf(preset), ['light', 'dark'])).toContain('已检查浅色、深色模式')
  })
  it('自定义一维：列出差异维度并标明未达区分度门槛', () => {
    const density = catalog.dimensions.density.find(d => d.id !== preset.dims.density)!.id
    const md = report(custom({ density }), ['light'])
    expect(md).toMatch(/- 最近预设：.+，相差 1 维（[A-Z][a-z]+），未达区分度门槛/)
  })
  it('面板提供复制按钮，非法时仍可复制', () => {
    for (const look of [lookOf(preset), custom({ surface: 'brutal', typography: 'song-kai' })]) {
      const html = renderToStaticMarkup(createElement(SelfCheck, {
        look, modes: ['light'], violation: check(look.dims, ['light']), appliedMs: null, drafts: [], onSaveDraft: noop, onApplyDraft: noop, onDeleteDraft: noop
      }))
      const button = html.match(/<button(?:(?!<button).)*复制自检摘要/s)![0]
      expect(button).not.toContain('disabled=""')
    }
  })
})

describe('语义 Token 门禁', () => {
  it.each(FILES)('%s 无硬编码裸色与任意字号', path => {
    const source = readFileSync(join(root, path), 'utf8')
    expect(source.length).toBeGreaterThan(1000)
    expect(source).not.toMatch(/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(|:\s*['"]?(?:white|black|red|blue|green)\b/i)
    expect(source).not.toMatch(/\btext-\[/)
  })
  it('verify-invariants 对两个文件退出码为 0', () => {
    const out = execFileSync(process.execPath, ['scripts/verify-invariants.mjs', '--target', '.', '--files', FILES.join(',')], { cwd: root, encoding: 'utf8' })
    expect(out).toContain('errors=0')
  })
})
