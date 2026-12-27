import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { BUILTIN_REGISTRY, scanSource, verify } from '../scripts/verify-invariants.mjs'

const root = resolve(import.meta.dirname, '..')
const file = 'design/p2-wave6-components-review.html'
const html = readFileSync(resolve(root, file), 'utf8')
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1]
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
const markup = html.slice(0, html.indexOf('<script>'))

// Each entry pairs the required ID with a control inside that specific demo.
const catalog = {
  'classic-core': {
    'classic-copy-field-row': 'id="copyField"',
    'classic-confirm-inline-popover': 'id="ask"',
    'classic-pin-tabs-bar': 'id="pin"',
    'classic-search-highlight-list': 'id="highlight"',
    'classic-key-value-editor': 'id="addPair"',
    'classic-countdown-timer-pill': 'id="timer"',
    'classic-multi-step-progress-bar': 'id="stepNext"',
    'classic-shortcuts-cheat-strip': 'id="platform"',
  },
  'classic-data': {
    'classic-virtual-list-window': 'id="window"',
    'classic-column-visibility-table': 'id="columns"',
    'classic-split-pane-drawer': 'id="togglePane"',
    'classic-filter-chips-bar': 'id="chips"',
    'classic-stat-sparkline-grid': 'id="period"',
    'classic-step-form-footer': 'id="formNext"',
    'classic-inline-diff-badge': 'id="diff"',
    'classic-empty-filtered-banner': 'id="resetEmpty"',
  },
  'popular-motion': {
    'popular-scroll-velocity-strip': 'id="velocity"',
    'popular-magnetic-dock-tabs': 'id="dock"',
    'popular-glass-prism-card': 'id="angle"',
    'popular-ai-voice-waveform': 'id="voice"',
    'popular-spring-number-counter': 'id="boost"',
    'popular-spotlight-command-hero': 'id="commandInput"',
    'popular-ai-diff-suggestion-card': 'id="accept"',
    'popular-floating-reaction-bar': 'id="reactions"',
  },
  'page-block': {
    'block-incident-status-page': 'id="resolve"',
    'block-marketplace-plugin-grid': 'id="plugins"',
    'block-feature-flags-console': 'id="flag"',
    'block-webhook-events-debugger': 'id="eventType"',
    'block-multi-step-survey-form': 'id="survey"',
    'block-recruitment-ats-pipeline': 'id="hire"',
    'block-invoice-editor-preview': 'id="quantity"',
    'block-ai-knowledge-base-rag': 'id="rag"',
  },
}
const required = Object.values(catalog).flatMap(group => Object.keys(group))
const stars = ['popular-glass-prism-card', 'popular-spotlight-command-hero']
const attributes = (source, name) =>
  Array.from(source.matchAll(new RegExp('\\s' + name + '="([^"]+)"', 'g')), match => match[1])
const cards = Array.from(markup.matchAll(/<article\b([^>]*)>([\s\S]*?)<\/article>/g), ([, tag, body]) => ({
  itemId: attributes(tag, 'data-item-id')[0],
  name: attributes(tag, 'data-name')[0],
  category: attributes(tag, 'data-category')[0],
  showpiece: attributes(tag, 'data-showpiece')[0],
  body,
}))

test('单文件 HTML5 中文文档，内联脚本可编译，无外链、字体导入和网络请求', () => {
  assert.match(html, /^<!doctype html>\s*<html lang="zh-CN"/)
  assert.match(html, /<title>[^<]*Wave 6[^<]*32/)
  assert.doesNotThrow(() => new Function(script))
  assert.doesNotMatch(html, /(?:https?|wss?|ftp):\/\/|@import\b|@font-face\b|\burl\s*\(|\b(?:src|srcset|poster)\s*=/i)
  assert.doesNotMatch(script, /\b(?:fetch|WebSocket|XMLHttpRequest|import|sendBeacon)\s*\(/)
  for (const link of markup.matchAll(/\bhref\s*=\s*("[^"]*"|[^\s>]+)/gi)) {
    assert.match(link[1], /^"(?:#[\w-]+|data:,)"$/)
  }
})

test('32 张卡片与 32 个选品控件一一对应，无重复或额外 ID', () => {
  assert.equal(cards.length, 32)
  assert.equal(new Set(required).size, 32)
  for (const attr of ['data-item-id', 'data-pick']) {
    assert.deepEqual(attributes(markup, attr).sort(), required.toSorted())
  }
  assert.deepEqual(cards.filter(card => card.showpiece === 'true').map(card => card.itemId).sort(), stars)
  assert.equal(attributes(html, 'data-showpiece').filter(flag => flag === 'true').length, 2)
})

for (const [category, entries] of Object.entries(catalog)) {
  test(category + ' · 8 个独立样板均有对应交互控件', () => {
    const group = cards.filter(card => card.category === category)
    assert.equal(group.length, 8)
    for (const { itemId, body, name, showpiece } of group) {
      assert.ok(name && Object.hasOwn(entries, itemId), itemId)
      assert.deepEqual(attributes(body, 'data-pick'), [itemId])
      assert.ok(body.includes('aria-label="选用' + name + '"'))
      assert.equal(showpiece, String(stars.includes(itemId)))
      assert.equal(body.includes('★'), stars.includes(itemId))
      const demo = body.split('<div class="demo')[1]
      const control = entries[itemId]
      assert.ok(demo.includes(control), itemId)
      const selector = '#' + control.slice(4, -1)
      assert.ok(script.includes(selector), '缺少交互绑定 ' + itemId)
    }
  })
}

test('六套 Hub 预设有独立双模 Token 和可切换控件', () => {
  const presets = ['PRO-02', 'CRE-09', 'EDIT-16', 'FIN-17', 'GOV-01', 'DATA-11']
  assert.deepEqual(attributes(markup, 'data-preset-btn'), presets)
  for (const preset of presets) {
    for (const suffix of ['', '.dark']) {
      const scope = ':root[data-preset="' + preset + '"]' + suffix + ' {'
      const vars = css.split(scope)[1]?.split('}')[0]
      assert.match(vars, /--primary: oklch\(/)
      assert.match(vars, /--background: oklch\(/)
    }
  }
  assert.deepEqual(attributes(markup, 'data-mode-btn'), ['light', 'dark'])
  assert.match(script, /root\.dataset\.preset = button\.dataset\.presetBtn/)
  assert.match(script, /classList\.toggle\('dark', mode === 'dark'\)/)
})

test('键盘可达、ID 引用、原生模态抽屉和双路径减少动态', () => {
  const ids = attributes(markup, 'id')
  assert.equal(ids.length, new Set(ids).size)
  for (const attr of ['aria-controls', 'aria-labelledby', 'for']) {
    for (const ref of attributes(markup, attr)) assert.ok(ids.includes(ref), ref)
  }
  for (const ref of attributes(markup, 'href').filter(ref => ref.startsWith('#'))) {
    assert.ok(ids.includes(ref.slice(1)), ref)
  }
  assert.match(markup, /class="skip-link" href="#gallery"/)
  assert.match(css, /:focus-visible/)
  assert.match(markup, /<dialog id="selectionCartPanel" aria-labelledby="cartTitle">/)
  assert.match(markup, /id="closeCart" autofocus/)
  assert.match(markup, /role="status" aria-live="polite"/)
  assert.match(script, /drawer\.showModal\(\)/)
  assert.match(script, /drawer\.close\(\)/)
  assert.match(markup, /id="reducedMotionToggle" aria-pressed="false"/)
  for (const scope of [':root[data-reduced-motion="true"]', '@media (prefers-reduced-motion: reduce)']) {
    const rule = css.split(scope).at(-1).split('}')[0]
    assert.match(rule, /animation: none !important/)
    assert.match(rule, /transition: none !important/)
  }
  assert.match(script, /matchMedia\('\(prefers-reduced-motion: reduce\)'\)/)
  assert.match(script, /systemMotion\.matches \|\| root\.dataset\.reducedMotion/)
  assert.match(script, /if \(reduce\(\)\) return/)
})

// Run the page's real decision functions without needing a browser or a DOM dependency.
const logic = new Function(script.slice(0, script.indexOf('const $ =')) +
  '\nreturn { matchesFilter, buildCliCommand, visibleWindow, invoiceTotal, searchKnowledge }')()

test('分类、实时关键词与星标取交集，空关键词和无结果处理正确', () => {
  assert.deepEqual(attributes(markup, 'data-cat-filter'), ['all', ...Object.keys(catalog)])
  assert.match(script, /on\('#keywordSearch', 'input', applyFilter\)/)
  assert.match(script, /click\('#showpieceOnlyBtn'/)
  assert.match(script, /card\.hidden = !matchesFilter\(/)
  assert.ok(markup.includes('id="matchCounter"'))
  const filter = (category, query = '', star = false) =>
    cards.filter(card => logic.matchesFilter(card, category, query, star)).map(card => card.itemId)
  assert.equal(filter('all', '  ').length, 32)
  for (const group of Object.keys(catalog)) assert.equal(filter(group).length, 8)
  assert.deepEqual(filter('all', '', true), stars)
  assert.deepEqual(filter('popular-motion', ' PRISM ', true), [stars[0]])
  assert.deepEqual(filter('all', '聚光'), [stars[1]])
  assert.deepEqual(filter('classic-data', '聚光'), [])
  assert.deepEqual(filter('page-block', '', true), [])
})

test('导出命令跟随模式和预设，组件与区块分组，并省略空参数', () => {
  const command = ids => logic.buildCliCommand('FIN-17', 'dark', ids)
  const prefix = 'node scripts/hub.mjs export --preset FIN-17 --mode dark'
  const a = required[0], b = stars[0], c = required.at(-2), d = required.at(-1)
  assert.equal(command([]), prefix + ' --to ./design')
  assert.equal(command([b]), prefix + ' --components ' + b + ' --to ./design')
  assert.equal(command([c]), prefix + ' --blocks ' + c + ' --to ./design')
  assert.equal(command([a, c, b, d]), prefix + ' --components ' + a + ',' + b + ' --blocks ' + c + ',' + d + ' --to ./design')
  assert.match(logic.buildCliCommand('PRO-02', 'light', required), /--preset PRO-02 --mode light --components /)
  for (const id of ['cartCount', 'topShowpieceBudget', 'cartShowpieceBadge', 'cliExportPreview',
    'clearCart', 'copyCliCommandBtn', 'copySelectionSummaryBtn']) {
    assert.ok(markup.includes('id="' + id + '"') && script.includes('#' + id), id)
  }
  assert.match(script, /command\.value = buildCliCommand\(root\.dataset\.preset, mode,/)
  assert.match(script, /copyText\(command\.value\)/)
  assert.match(script, /await navigator\.clipboard\.writeText\(text\)/)
  assert.match(script, /document\.execCommand\('copy'\)/)
})

test('虚拟列表只挂载可见行，含非整行偏移与首尾越界', () => {
  assert.deepEqual(logic.visibleWindow(-8), [0, 4])
  assert.deepEqual(logic.visibleWindow(121), [3, 8])
  assert.deepEqual(logic.visibleWindow(3840), [96, 100])
  assert.deepEqual(logic.visibleWindow(4100), [96, 100])
  assert.match(script, /on\('#window', 'scroll', renderWindow\)/)
  assert.match(script, /setAttribute\('aria-posinset'/)
  assert.match(script, /setAttribute\('aria-setsize', 100\)/)
})

test('发票按分计算，输入不完整、负值和超精度金额不展示有效总计', () => {
  assert.equal(logic.invoiceTotal('2', '480'), '¥960.00')
  assert.equal(logic.invoiceTotal('3', '0.29'), '¥0.87')
  for (const [qty, unit] of [['0','10'],['','2'],['1.5','2'],['3','-1'],['1','1.005'],['1000','3']]) {
    assert.equal(logic.invoiceTotal(qty, unit), '请检查数量或单价')
  }
})

test('离线检索返回匹配来源，未知问题不显示引用', () => {
  assert.equal(logic.searchKnowledge('如何切换预设？')[1], '主题手册 § 1')
  assert.match(logic.searchKnowledge('如何导出？')[0], /CLI/)
  assert.equal(logic.searchKnowledge('未知问题')[0], '暂无匹配内容')
})

test('控件有名称，确认框可取消，开关与进度条均有可读状态', () => {
  for (const control of markup.matchAll(/<(?:input|select|textarea)\b[^>]*>/g)) {
    const id = attributes(control[0], 'id')[0]
    const before = markup.slice(0, control.index)
    assert.ok(control[0].includes('aria-label=') || (id && markup.includes('for="' + id + '"')) ||
      before.lastIndexOf('<label') > before.lastIndexOf('</label>'), control[0])
  }
  assert.match(markup, /aria-controls="confirmBox" aria-expanded="false"/)
  assert.match(script, /event\.key === 'Escape'/)
  assert.match(markup, /role="switch" aria-checked="true"/)
  assert.match(markup, /role="timer"/)
  assert.equal([...markup.matchAll(/<progress [^>]+aria-label=/g)].length, 2)
  assert.doesNotMatch(script, /\.innerHTML\s*=/)
  assert.match(script, /systemMotion\.addEventListener\('change', resetMotion\)/)
  assert.match(script, /cancelAnimationFrame\(frame\)/)
})

test('直接扫描预设之后的业务 CSS、HTML 与脚本，不受 design/ 路径排除影响', () => {
  const marker = '/* === END TOKEN SCOPES === */'
  assert.equal(html.split(marker).length, 2)
  const source = '<style>\n' + html.split(marker)[1]
  assert.match(source, /<body>/)
  assert.match(source, /<script>/)
  const issues = []
  const ctx = { target: root, registry: BUILTIN_REGISTRY, themeVars: new Set(), surface: null, approved: {} }
  scanSource(source, 'wave6-business.html', ctx, {
    error(...issue) { issues.push(issue) },
    warn(...issue) { issues.push(issue) },
    uncover() {}, exempt() {},
  })
  assert.deepEqual(issues, [])
})

test('verify-invariants API 与 CLI 均为 0 errors / 0 warnings', () => {
  const api = verify({ target: root, files: [file] })
  assert.equal(api.exitCode, 0)
  const cli = spawnSync(process.execPath, [
    'scripts/verify-invariants.mjs', '--target', '.', '--files', file, '--json',
  ], { cwd: root, encoding: 'utf8' })
  assert.equal(cli.status, 0, cli.stderr || cli.stdout)
  const report = JSON.parse(cli.stdout)
  assert.equal(report.ok, true)
  for (const { summary } of [api, report]) {
    assert.equal(summary.errors, 0)
    assert.equal(summary.warnings, 0)
  }
})
