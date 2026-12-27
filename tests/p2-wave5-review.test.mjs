import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { BUILTIN_REGISTRY, scanSource, verify } from '../scripts/verify-invariants.mjs'

const root = resolve(import.meta.dirname, '..')
const file = 'design/p2-wave5-components-review.html'
const html = readFileSync(resolve(root, file), 'utf8')
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1]
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
const markup = html.slice(0, html.indexOf('<script>'))

// Each entry pairs the required ID with a control inside that specific demo.
const catalog = {
  'classic-inputs': {
    'classic-image-compare-slider': 'id="split"',
    'classic-audio-mini-player': 'id="play"',
    'classic-credit-card-input': 'id="cardNumber"',
    'classic-password-strength-meter': 'id="password"',
    'classic-phone-country-input': 'id="region"',
    'classic-rich-text-toolbar': 'data-format="bold"',
    'classic-mention-textarea': 'id="mention"',
    'classic-verification-banner': 'id="verifyEmail"',
  },
  'classic-ops': {
    'classic-org-chart-tree': '<summary>',
    'classic-gantt-mini-bar': 'id="startDay"',
    'classic-cron-schedule-picker': 'id="weekday"',
    'classic-permission-matrix': 'id="permissions"',
    'classic-diff-stat-pill': 'id="diff"',
    'classic-keyboard-macro-recorder': 'id="record"',
    'classic-multi-currency-switcher': 'id="currency"',
    'classic-sla-uptime-strip': 'class="uptime"',
  },
  'popular-motion': {
    'popular-parallax-tilt-gallery': 'id="tilt"',
    'popular-command-spotlight-chip': 'id="spot"',
    'popular-holographic-id-card': 'id="holo"',
    'popular-text-reveal-mask': 'id="replay"',
    'popular-ai-reasoning-accordion': '<summary>',
    'popular-liquid-glass-pill-nav': 'class="glass"',
    'popular-confetti-milestone-badge': 'id="celebrate"',
    'popular-ai-canvas-toolbar': 'id="recolor"',
  },
  'page-block': {
    'block-developer-docs-hub': 'id="docs"',
    'block-ecommerce-cart-drawer-page': 'id="bagOpen"',
    'block-social-community-feed': 'id="like"',
    'block-course-learning-player': 'id="coursePlay"',
    'block-deployment-pipeline-console': 'id="deploy"',
    'block-crm-deal-detail-panel': 'id="stage"',
    'block-data-import-mapper': 'class="mapping"',
    'block-ai-eval-benchmark-board': 'id="metric"',
  },
}
const required = Object.values(catalog).flatMap(group => Object.keys(group))
const stars = ['popular-holographic-id-card', 'popular-liquid-glass-pill-nav']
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
  assert.match(html, /<title>[^<]*Wave 5[^<]*32/)
  assert.doesNotThrow(() => new Function(script))
  // EDIT-16 embeds its paper texture as an SVG data URI. Check decoded content too.
  const external = html.replace(/url\("data:image\/svg\+xml,([^"]+)"\)/gi, (_, data) => {
    const texture = decodeURIComponent(data).replace('xmlns="http://www.w3.org/2000/svg"', '')
    assert.match(texture, /^<svg\b/)
    assert.doesNotMatch(texture, /\/\/|href\s*=|<script|@import|url\((?!#)/i)
    return ''
  })
  assert.doesNotMatch(external, /(?:https?|wss?|ftp):\/\/|@import\b|@font-face\b|\burl\s*\(|\b(?:src|srcset|poster)\s*=/i)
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
      if (control === '<summary>') assert.match(demo, /<details\b/)
      else {
        const [attr, value] = control.slice(0, -1).split('="')
        const selector = attr === 'data-format' ? '[data-format]' : (attr === 'class' ? '.' : '#') + value
        assert.ok(script.includes(selector), '缺少交互绑定 ' + itemId)
      }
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
  '\nreturn { matchesFilter, buildCliCommand, formatCron, passwordScore }')()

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
  assert.deepEqual(filter('popular-motion', ' HOLO ', true), [stars[0]])
  assert.deepEqual(filter('all', '液态'), [stars[1]])
  assert.deepEqual(filter('classic-ops', '液态'), [])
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

test('示例状态边界 · 强度评分和定时表达式', () => {
  assert.equal(logic.passwordScore(''), 0)
  assert.equal(logic.passwordScore('123'), 1)
  assert.equal(logic.passwordScore('Demo#835'), 4)
  assert.equal(logic.formatCron('1-5', '09:05'), '5 9 * * 1-5')
  assert.equal(logic.formatCron('*', '00:00'), '0 0 * * *')
  assert.equal(logic.formatCron('1', ''), '请选择执行时间')
})

test('直接扫描预设之后的业务 CSS、HTML 与脚本，不受 design/ 路径排除影响', () => {
  const marker = '/* === END TOKEN SCOPES === */'
  assert.equal(html.split(marker).length, 2)
  const source = '<style>\n' + html.split(marker)[1]
  assert.match(source, /<body>/)
  assert.match(source, /<script>/)
  const issues = []
  const ctx = { target: root, registry: BUILTIN_REGISTRY, themeVars: new Set(), surface: null, approved: {} }
  scanSource(source, 'wave5-business.html', ctx, {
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
