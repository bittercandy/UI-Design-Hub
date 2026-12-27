import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import registry from '../src/generated/components-catalog.json'
import { MODES, catalog, lookOf } from '../src/lib/catalog'
import {
  COMPOSER_BLOCKS, COMPOSER_PAGE_CSS, COMPOSER_TEMPLATES, COMPOSER_VIEWPORTS, MAX_SECTIONS,
  addSection, applyTemplate, buildComposerCliCommand, clearSections, createComposerState, deserializeComposerUrl, duplicateSection,
  generateComposedStarterHtml, moveSection, parseComposerState, removeSection, serializeComposerState,
  serializeComposerUrl, type ComposerState, type ComposerUrlState
} from '../src/lib/composer'
import { exportFiles } from '../src/lib/exporters'

const root = resolve(import.meta.dirname, '../..')
const [HERO, BENTO, PRICING, SHELL, CHAT] =
  ['block-hero-cta', 'block-feature-bento', 'block-pricing-tiers', 'block-app-shell', 'block-ai-chat-workspace']
const stateOf = (...blockIds: string[]): ComposerState => blockIds.reduce(
  (state, id) => addSection(state, id), createComposerState('PRO-02', 'light'))
const blocks = (state: ComposerState) => state.sections.map(section => section.blockId)
const ids = (state: ComposerState) => state.sections.map(section => section.id)
const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0
const page = (...blockIds: string[]) => generateComposedStarterHtml(stateOf(...blockIds))

// 与仓库门禁同一套扫描规则；直接调用可以检查生成结果，也能检查被 CLI 按路径排除的 design/
async function scan(source: string, name: string) {
  const { BUILTIN_REGISTRY, scanSource } = await import(/* @vite-ignore */ pathToFileURL(join(root, 'scripts/verify-invariants.mjs')).href)
  const issues: unknown[] = []
  const collect = (...issue: unknown[]) => { issues.push(issue) }
  scanSource(source, name, { target: root, registry: BUILTIN_REGISTRY, themeVars: new Set(), surface: null, approved: {} },
    { error: collect, warn: collect, uncover() {}, exempt() {} })
  return issues
}

describe('整页模板', () => {
  it('至少 4 套，ID 唯一，名称与说明齐全', () => {
    expect(COMPOSER_TEMPLATES.length).toBeGreaterThanOrEqual(4)
    expect(new Set(COMPOSER_TEMPLATES.map(item => item.id)).size).toBe(COMPOSER_TEMPLATES.length)
    expect(COMPOSER_TEMPLATES.map(item => item.name)).toEqual(['SaaS 产品官网', 'AI 工作台落地页', '企业后台总览', '开发文档与更新日志'])
    for (const { description } of COMPOSER_TEMPLATES) expect(description).toBeTruthy()
  })

  for (const template of COMPOSER_TEMPLATES) {
    it(`${template.name} · 区块均真实存在于 components-catalog.json 且不重复`, () => {
      expect(template.blockIds.length).toBeGreaterThanOrEqual(4)
      expect(new Set(template.blockIds).size).toBe(template.blockIds.length)
      for (const id of template.blockIds) {
        expect(id).toMatch(/^block-/)
        expect(registry.items.find(item => item.id === id)?.kind, id).toBe('block')
      }
    })
  }
})

describe('状态操作', () => {
  it('addSection 默认追加，也可插入指定位置，实例 ID 不重复', () => {
    const state = addSection(stateOf(HERO, BENTO), PRICING, 1)
    expect(blocks(state)).toEqual([HERO, PRICING, BENTO])
    expect(new Set(ids(state)).size).toBe(3)
  })

  it('addSection 越界索引收敛到首尾，非整数索引不生效', () => {
    const state = stateOf(HERO, BENTO)
    expect(blocks(addSection(state, PRICING, -9))).toEqual([PRICING, HERO, BENTO])
    expect(blocks(addSection(state, PRICING, 99))).toEqual([HERO, BENTO, PRICING])
    expect(addSection(state, PRICING, NaN)).toBe(state)
    expect(addSection(state, PRICING, 0.5)).toBe(state)
  })

  it('addSection 拒绝未知 ID、组件 ID 与原型链键名', () => {
    const state = stateOf(HERO)
    for (const id of ['block-nope', 'button-group', '__proto__', 'constructor', '']) expect(addSection(state, id)).toBe(state)
  })

  it('达到上限后不再增加', () => {
    const full = stateOf(...Array<string>(MAX_SECTIONS + 5).fill(HERO))
    expect(full.sections).toHaveLength(MAX_SECTIONS)
    expect(duplicateSection(full, full.sections[0].id)).toBe(full)
  })

  it('removeSection 只移除目标，未知 ID 原样返回', () => {
    const state = stateOf(HERO, BENTO, HERO)
    expect(blocks(removeSection(state, state.sections[0].id))).toEqual([BENTO, HERO])
    expect(removeSection(state, 'missing')).toBe(state)
  })

  it('moveSection 上移、下移与指定索引，实例 ID 跟随移动', () => {
    const state = stateOf(HERO, BENTO, PRICING)
    const [a, b, c] = ids(state)
    expect(ids(moveSection(state, b, 'up'))).toEqual([b, a, c])
    expect(ids(moveSection(state, b, 'down'))).toEqual([a, c, b])
    expect(ids(moveSection(state, a, 2))).toEqual([b, c, a])
    expect(ids(moveSection(state, c, 0))).toEqual([c, a, b])
  })

  it('moveSection 在首尾、原位、未知 ID 与非法索引时原样返回，越界索引收敛', () => {
    const state = stateOf(HERO, BENTO, PRICING)
    const [a, b, c] = ids(state)
    expect(moveSection(state, a, 'up')).toBe(state)
    expect(moveSection(state, c, 'down')).toBe(state)
    expect(moveSection(state, b, 1)).toBe(state)
    expect(moveSection(state, 'missing', 'up')).toBe(state)
    expect(moveSection(state, 'missing', 0)).toBe(state)
    for (const bad of [NaN, Infinity, 1.5]) expect(moveSection(state, a, bad)).toBe(state)
    expect(ids(moveSection(state, a, 99))).toEqual([b, c, a])
    expect(ids(moveSection(state, c, -99))).toEqual([c, a, b])
  })

  it('duplicateSection 副本紧跟原区块并使用新 ID，未知 ID 原样返回', () => {
    const state = stateOf(HERO, BENTO)
    const next = duplicateSection(state, state.sections[0].id)
    expect(blocks(next)).toEqual([HERO, HERO, BENTO])
    expect(new Set(ids(next)).size).toBe(3)
    expect(duplicateSection(state, 'missing')).toBe(state)
  })

  it('applyTemplate 替换全部区块并保留主题，未知模板原样返回', () => {
    const state = { ...stateOf(HERO, HERO), preset: 'FIN-17', mode: 'dark' as const }
    for (const template of COMPOSER_TEMPLATES) {
      const next = applyTemplate(state, template.id)
      expect(blocks(next)).toEqual(template.blockIds)
      expect(next).toMatchObject({ preset: 'FIN-17', mode: 'dark' })
    }
    expect(applyTemplate(state, 'missing')).toBe(state)
  })

  it('clearSections 清空区块并保留主题，空状态原样返回', () => {
    const cleared = clearSections(stateOf(HERO, BENTO))
    expect(cleared).toEqual({ preset: 'PRO-02', mode: 'light', sections: [] })
    expect(clearSections(cleared)).toBe(cleared)
  })

  it('全部操作不修改传入的状态', () => {
    const state = stateOf(HERO, BENTO, PRICING)
    Object.freeze(state)
    Object.freeze(state.sections)
    state.sections.forEach(Object.freeze)
    const before = JSON.stringify(state)
    const id = state.sections[1].id
    addSection(state, HERO, 0); removeSection(state, id); moveSection(state, id, 'up'); duplicateSection(state, id)
    applyTemplate(state, 'ai-landing'); clearSections(state); generateComposedStarterHtml(state)
    expect(JSON.stringify(state)).toBe(before)
  })
})

describe('序列化与脏数据容错', () => {
  const state = { ...stateOf(HERO, BENTO, HERO), preset: 'EDIT-16', mode: 'dark' as const }

  it('URL 查询串往返一致，可带 ? 或 # 前缀', () => {
    const query = serializeComposerState(state)
    expect(new URLSearchParams(query).get('blocks')).toBe([HERO, BENTO, HERO].join(','))
    for (const text of [query, '?' + query, '#' + query]) {
      const parsed = parseComposerState(text)
      expect(parsed).toMatchObject({ preset: 'EDIT-16', mode: 'dark' })
      expect(blocks(parsed)).toEqual(blocks(state))
      expect(serializeComposerState(parsed)).toBe(query)
    }
  })

  it('JSON 文本与已解析对象往返一致，空页面同样成立', () => {
    for (const current of [state, clearSections(state)]) {
      const json = serializeComposerState(current, 'json')
      expect(serializeComposerState(parseComposerState(json), 'json')).toBe(json)
      expect(serializeComposerState(parseComposerState(JSON.parse(json)), 'json')).toBe(json)
      expect(blocks(parseComposerState(serializeComposerState(current)))).toEqual(blocks(current))
    }
  })

  it('任意脏数据都回退为可用状态，不抛错', () => {
    const dirty: unknown[] = [undefined, null, '', '   ', '{', '[]', '"text"', '"{}"', 'null', 42, true, [], {}, '%E0%A4%A', '?blocks=%', '&&&==',
      { preset: 7, mode: {}, blocks: 'block-hero-cta' }, { blocks: { length: 3 } }, { preset: '__proto__', mode: 'toString' }]
    for (const input of dirty) {
      const parsed = parseComposerState(input)
      expect(parsed, String(input)).toEqual(createComposerState())
      expect(() => generateComposedStarterHtml(parsed)).not.toThrow()
    }
  })

  it('保留有效区块与顺序，丢弃未知、组件和注入值', () => {
    const list = [HERO, 'block-nope', null, 3, 'button-group', '<script>alert(1)</script>', '__proto__', BENTO]
    expect(blocks(parseComposerState({ preset: 'PRO-02', blocks: list }))).toEqual([HERO, BENTO])
    expect(blocks(parseComposerState(`blocks=${HERO},,%3Cscript%3E,${BENTO},`))).toEqual([HERO, BENTO])
  })

  it('非法模式回退到该预设的默认模式，超长列表截断到上限', () => {
    for (const preset of catalog.presets) {
      expect(parseComposerState({ preset: preset.id, mode: 'sepia' }).mode).toBe(preset.defaultMode)
    }
    expect(parseComposerState({ blocks: Array(500).fill(HERO) }).sections).toHaveLength(MAX_SECTIONS)
  })
})

describe('分享链接：预设、区块顺序与预览宽度', () => {
  const shared: ComposerUrlState = { preset: 'EDIT-16', blockIds: [HERO, BENTO, HERO], viewport: '768' }

  it.each(COMPOSER_VIEWPORTS)('%spx 往返一致，顺序与重复区块保留，可带 ? 前缀', viewport => {
    const query = serializeComposerUrl({ ...shared, viewport })
    expect(deserializeComposerUrl(query)).toEqual({ ...shared, viewport })
    expect(deserializeComposerUrl('?' + query)).toEqual({ ...shared, viewport })
  })
  it('全部预设与全部区块都能往返', () => {
    for (const { id } of catalog.presets) expect(deserializeComposerUrl(serializeComposerUrl({ ...shared, preset: id })).preset).toBe(id)
    for (let index = 0; index < COMPOSER_BLOCKS.length; index += MAX_SECTIONS) {
      const blockIds = COMPOSER_BLOCKS.slice(index, index + MAX_SECTIONS).map(block => block.id)
      expect(deserializeComposerUrl(serializeComposerUrl({ ...shared, blockIds })).blockIds).toEqual(blockIds)
    }
  })
  it('输出确定且幂等，保留主应用参数，只改写自己的四项', () => {
    const current = '?preset=PRO-02&mode=dark&density=compact&vp=390&view=composer'
    const query = serializeComposerUrl(shared, current)
    expect(query).toBe(`preset=EDIT-16&mode=dark&density=compact&vp=768&view=composer&blocks=${[HERO, BENTO, HERO].join('%2C')}`)
    expect(serializeComposerUrl(shared, current)).toBe(query)
    expect(serializeComposerUrl(shared, query)).toBe(query)
    expect(new URLSearchParams(serializeComposerUrl(shared)).get('view')).toBe('composer')
  })
  it('空画布与没有给出区块是两回事', () => {
    expect(deserializeComposerUrl(serializeComposerUrl({ ...shared, blockIds: [] })).blockIds).toEqual([])
    expect(deserializeComposerUrl('view=composer').blockIds).toBeNull()
  })
  it('丢弃未知、组件与注入的区块；全部无效时视为没有给出', () => {
    const dirty = `${HERO},button-group,<script>,constructor,,${BENTO}`
    expect(deserializeComposerUrl(new URLSearchParams({ blocks: dirty }).toString()).blockIds).toEqual([HERO, BENTO])
    for (const blocks of ['nope', ',', '__proto__,constructor']) expect(deserializeComposerUrl('blocks=' + blocks).blockIds).toBeNull()
  })
  it('预设与视口严格匹配，近似写法一律无效', () => {
    for (const preset of ['', 'NOPE-99', 'pro-02', 'PRO-02 ', '<img>']) {
      expect(deserializeComposerUrl(new URLSearchParams({ preset }).toString()).preset).toBeNull()
    }
    for (const vp of ['', '1280', '768px', '0390', '1e3', '-1']) expect(deserializeComposerUrl('vp=' + vp).viewport).toBeNull()
  })
  it('任意脏串都不抛错', () => {
    for (const text of ['', '?', '%', '%E0%A4%A', '{"blocks":1}', '&&==', 'blocks']) expect(() => deserializeComposerUrl(text)).not.toThrow()
  })
  it('写入时同样校验：无效预设与视口回退默认值，未知区块不写入，超长截断', () => {
    const query = serializeComposerUrl({
      preset: 'NOPE', blockIds: ['x', ...Array<string>(MAX_SECTIONS + 5).fill(HERO)], viewport: '1280' as ComposerUrlState['viewport']
    })
    expect(deserializeComposerUrl(query)).toEqual({ preset: createComposerState().preset, blockIds: Array(MAX_SECTIONS).fill(HERO), viewport: '1440' })
  })
})

describe('CLI 命令', () => {
  it('格式固定，重复区块去重，没有区块时省略 --blocks', () => {
    expect(buildComposerCliCommand('FIN-17', 'dark', [HERO, BENTO, HERO]))
      .toBe(`node scripts/hub.mjs export --preset FIN-17 --mode dark --blocks ${HERO},${BENTO} --to ./design`)
    expect(buildComposerCliCommand('PRO-02', 'light', [])).toBe('node scripts/hub.mjs export --preset PRO-02 --mode light --to ./design')
  })

  it('未知区块与 Shell 注入不会进入命令，伪造的预设和模式直接报错', () => {
    expect(buildComposerCliCommand('PRO-02', 'light', ['$(id)', `${HERO};rm -rf /`, '`id`', 'button-group', HERO]))
      .toBe(`node scripts/hub.mjs export --preset PRO-02 --mode light --blocks ${HERO} --to ./design`)
    expect(() => buildComposerCliCommand('PRO-02; id', 'light', [])).toThrow('无效预设或模式')
    expect(() => buildComposerCliCommand('PRO-02', 'dark && id' as 'dark', [])).toThrow('无效预设或模式')
  })

  it('四套模板的命令都能由真实的 hub.mjs 执行并写入锁文件', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'composer-'))
    try {
      for (const { blockIds } of COMPOSER_TEMPLATES) {
        const args = buildComposerCliCommand('EDIT-16', 'light', blockIds).split(' ').slice(2)
        execFileSync(process.execPath, [join(root, 'scripts/hub.mjs'), ...args], { cwd, stdio: 'pipe' })
        const lock = JSON.parse(readFileSync(join(cwd, 'design/hub-lock.json'), 'utf8'))
        expect(lock).toMatchObject({ preset: 'EDIT-16', defaultMode: 'light', blocks: blockIds })
      }
    } finally {
      rmSync(cwd, { recursive: true, force: true })
    }
  })
})

describe('整页 HTML', () => {
  for (const template of COMPOSER_TEMPLATES) {
    it(`${template.name} · 区块按序拼装，恰好 1 个 <main> 与 1 个 <h1>`, () => {
      const html = page(...template.blockIds)
      expect(html).toMatch(/^<!doctype html>\n<html lang="zh-CN" class="light" data-mode="light" data-preset="PRO-02">/)
      expect([...html.matchAll(/ data-block="([^"]+)"/g)].map(match => match[1])).toEqual(template.blockIds)
      expect(count(html, /<main\b/g)).toBe(1)
      expect(count(html, /<\/main>/g)).toBe(1)
      expect(count(html, /<h1\b/g)).toBe(1)
    })
  }

  it('自带 <main> 的应用框架重复出现时仍只有 1 个 <main>，标签保持配对', () => {
    const html = page(SHELL, HERO, SHELL)
    for (const tag of ['main', 'h1']) {
      expect(count(html, new RegExp(`<${tag}\\b`, 'g'))).toBe(1)
      expect(count(html, new RegExp(`</${tag}>`, 'g'))).toBe(1)
    }
    expect(count(html, /<div\b/g)).toBe(count(html, /<\/div>/g))
    expect(count(html, /<h2\b/g)).toBe(count(html, /<\/h2>/g))
  })

  it('全部 56 个区块分批拼装后 ID 不重复，页内引用不悬空，单选组按实例隔离', () => {
    const all = COMPOSER_BLOCKS.map(block => block.id)
    expect(all).toHaveLength(registry.items.filter(item => item.kind === 'block').length)
    for (const list of [all.slice(0, 30), all.slice(30), [CHAT, CHAT, SHELL, 'block-saas-usage-quota-panel', PRICING, PRICING]]) {
      const html = page(...list)
      const found = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1])
      expect(new Set(found).size).toBe(found.length)
      for (const [, ref] of html.matchAll(/\saria-labelledby="([^"]+)"/g)) expect(found).toContain(ref)
      expect(count(html, /<main\b/g)).toBe(1)
    }
    const twice = page(CHAT, CHAT, PRICING, PRICING)
    expect(twice).toContain('href="#source-2--section-1"')
    expect(twice).toContain('href="#source-2--section-2"')
    expect(new Set([...twice.matchAll(/type="radio" name="([^"]+)"/g)].map(match => match[1])).size).toBe(2)
  })

  it('XSS：伪造的实例 ID、区块 ID 不进入输出，伪造的预设与模式直接报错', () => {
    const evil = '"><script>alert(1)</script><img src=x onerror=alert(1)>'
    const html = generateComposedStarterHtml({
      preset: 'PRO-02', mode: 'light', sections: [{ id: evil, blockId: HERO }, { id: 's2', blockId: evil }, { id: 's3', blockId: '__proto__' }]
    })
    expect(html).toBe(page(HERO))
    expect(html).not.toMatch(/<script|<img|alert\(1\)|\son\w+\s*=/i)
    expect(() => generateComposedStarterHtml({ preset: evil, mode: 'light', sections: [] })).toThrow('无效预设或模式')
    expect(() => generateComposedStarterHtml({ preset: 'PRO-02', mode: evil as 'light', sections: [] })).toThrow('无效预设或模式')
  })

  it('XSS：预设名称中的标签与引号被转义', () => {
    const preset = catalog.presets.find(item => item.id === 'PRO-02')!
    const name = preset.name
    try {
      preset.name = `</title><script>alert("1")</script>'&`
      const html = page(CHAT)
      expect(html).not.toContain('<script')
      expect(count(html, /&lt;\/title&gt;&lt;script&gt;alert\(&quot;1&quot;\)&lt;\/script&gt;&#39;&amp;/g)).toBe(2)
    } finally {
      preset.name = name
    }
  })

  it('空页面给出引导，仍是合法的单 <main> 文档', () => {
    const html = page()
    expect(html).toContain('页面还是空的')
    expect(count(html, /<main\b/g)).toBe(1)
    expect(count(html, /<h1\b/g)).toBe(1)
  })

  it('全部预设与双模内联的 Token 与 tokens.css 逐字节一致，变量均有定义，零外链', async () => {
    for (const preset of catalog.presets) {
      for (const mode of MODES) {
        const html = generateComposedStarterHtml({ ...stateOf(HERO, SHELL), preset: preset.id, mode })
        const css = (await exportFiles(lookOf(preset), mode))['tokens.css']
        expect(html.match(/<style>(.*?)<\/style>/s)![1]).toBe(css)
        const defined = new Set([...css.matchAll(/(--[\w-]+):/g)].map(match => match[1]))
        for (const [, name] of html.matchAll(/var\((--[\w-]+)\)/g)) expect(defined.has(name), name).toBe(true)
        expect(html).not.toMatch(/<(?:script|link|iframe)\b|@import\b|\bsrc\s*=|url\(\s*["']?(?!data:)[a-z]+:/i)
      }
    }
  })

  it('样式与全部区块只用语义 Token：门禁扫描 0 errors / 0 warnings，含双路径减少动态', async () => {
    const html = COMPOSER_BLOCKS.map(block => block.snippet).join('\n')
    expect(await scan(`<style>${COMPOSER_PAGE_CSS}</style>${html}`, 'starter-page.html')).toEqual([])
    expect(COMPOSER_PAGE_CSS).toContain('@media (prefers-reduced-motion: reduce)')
    expect(COMPOSER_PAGE_CSS).toContain(':root[data-reduced-motion="true"]')
  })
})

describe('Preview-First 原型 design/section-composer-review.html', () => {
  const html = readFileSync(join(root, 'design/section-composer-review.html'), 'utf8')
  const marker = '/* === END TOKEN SCOPES === */'
  const [tokens, business] = html.split(marker)
  const logic = new Function(html.slice(html.indexOf('/* === PURE LOGIC'), html.indexOf('/* === END PURE LOGIC')) +
    '\nreturn { MAX_SECTIONS, PRESETS, TEMPLATES, buildCliCommand, moveItem, matchesQuery, serializeState, parseState, themeCss }')()
  const known = COMPOSER_BLOCKS.map(block => block.id)

  it('Token 作用域之后 0 裸色、0 警告、0 外链、0 Emoji', async () => {
    expect(html.split(marker)).toHaveLength(2)
    expect(await scan('<style>' + business, 'composer-business.html')).toEqual([])
    expect(business).not.toMatch(/\b(?:oklch|oklab|rgba?|hsla?|hwb)\s*\(/i)
    expect(html).not.toMatch(/(?:https?|wss?):\/\/|@import\b|@font-face\b|\burl\s*\(|\p{Emoji_Presentation}|\uFE0F/iu)
    expect(html).not.toMatch(/\b(?:innerHTML|insertAdjacentHTML|fetch|XMLHttpRequest)\b/)
    expect(business).toContain('@media (prefers-reduced-motion: reduce)')
    expect(business).toContain(':root[data-reduced-motion="true"]')
  })

  it('6 套预设双模、三视口、搜索与导出控件齐全', () => {
    const presets = ['PRO-02', 'CRE-09', 'EDIT-16', 'FIN-17', 'GOV-01', 'DATA-11']
    expect([...html.matchAll(/data-preset-btn="([^"]+)"/g)].map(match => match[1])).toEqual(presets)
    expect(logic.PRESETS).toEqual(presets.map(id => {
      const { name, defaultMode } = catalog.presets.find(preset => preset.id === id)!
      return { id, name, defaultMode }
    }))
    for (const id of presets) {
      expect(tokens).toContain(`\n[data-preset="${id}"] {`)
      expect(tokens).toContain(`.dark [data-preset="${id}"] {`)
    }
    expect([...html.matchAll(/data-viewport="(\d+)"/g)].map(match => match[1])).toEqual(['1280', '768', '390'])
    for (const id of ['blockSearch', 'rows', 'undo', 'clearAll', 'command', 'copyCommand', 'downloadHtml', 'copyHtml']) expect(html).toContain(`id="${id}"`)
  })

  it('区块目录、模板、命令、排序、序列化与页面样式和引擎一致', () => {
    expect([...html.matchAll(/<template data-block="([^"]+)"/g)].map(match => match[1])).toEqual(known)
    expect(logic.TEMPLATES).toEqual(COMPOSER_TEMPLATES)
    expect(logic.MAX_SECTIONS).toBe(MAX_SECTIONS)
    expect(html).toContain(`<style id="pageCss" media="not all">${COMPOSER_PAGE_CSS}</style>`)
    const state = stateOf(HERO, BENTO, HERO, PRICING)
    expect(logic.buildCliCommand('PRO-02', 'dark', blocks(state))).toBe(buildComposerCliCommand('PRO-02', 'dark', blocks(state)))
    expect(logic.moveItem(blocks(state), 3, -5)).toEqual(blocks(moveSection(state, state.sections[3].id, -5)))
    const query = serializeComposerState(state)
    expect(logic.serializeState('PRO-02', 'light', blocks(state))).toBe(query)
    expect(logic.parseState('#' + query + ',nope', known)).toEqual({ preset: 'PRO-02', mode: 'light', blocks: blocks(state) })
  })

  it('导出 Token 只含所选预设的双模取值，搜索同时匹配名称与 ID', () => {
    const css: string = logic.themeCss(tokens, 'FIN-17', 'dark')
    expect(css).toMatch(/^:root \{.*\}\n\n:root:where\(:not\(\.light\)\),\n\.dark \{.*\}\n$/s)
    expect(css).not.toContain('data-preset')
    expect(count(css, /--background:/g)).toBe(2)
    expect(logic.matchesQuery('首屏行动区', HERO, ' HERO 首屏 ')).toBe(true)
    expect(logic.matchesQuery('首屏行动区', HERO, 'pricing')).toBe(false)
  })
})
