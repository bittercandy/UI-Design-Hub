import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { BUILTIN_REGISTRY, scanSource, verify } from '../scripts/verify-invariants.mjs'

const root = resolve(import.meta.dirname, '..')
const file = 'design/p2-wave7-components-review.html'
const html = readFileSync(resolve(root, file), 'utf8')
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1]
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
const markup = html.slice(0, html.indexOf('<script>'))

// Each entry pairs the required ID with a control inside that specific demo.
const catalog = {
  'classic-ui': {
    'classic-accordion-faq-search': 'id="faqQuery"',
    'classic-dual-month-range': 'id="weekRange"',
    'classic-breadcrumb-overflow-menu': 'id="pathMenu"',
    'classic-toast-stack-preview': 'id="addToast"',
    'classic-rating-distribution-card': 'id="allRatings"',
    'classic-file-preview-card': 'id="fileType"',
    'classic-stepper-vertical-checklist': 'id="stepOne"',
    'classic-kbd-command-hints': 'id="platform"'
  },
  'classic-data': {
    'classic-sortable-kanban-list': 'id="sortTasks"',
    'classic-treemap-summary-grid': 'id="treeMetric"',
    'classic-diff-comparison-table': 'id="onlyChanges"',
    'classic-metric-goal-tracker': 'id="goal"',
    'classic-pivot-filter-drawer': 'id="pivotOpen"',
    'classic-activity-heatmap-strip': 'id="heatPeriod"',
    'classic-batch-action-bar': 'id="batchAll"',
    'classic-saved-views-switcher': 'id="savedView"'
  },
  'popular-motion': {
    'popular-beam-grid-background': 'id="beamPlay"',
    'popular-kinetic-marquee-tags': 'id="pauseTags"',
    'popular-3d-flip-product-card': 'id="flip"',
    'popular-ai-context-pill-bar': 'id="clearContext"',
    'popular-morph-status-pill': 'id="morph"',
    'popular-cursor-spotlight-list': 'id="spotFirst"',
    'popular-ai-multi-agent-status': 'id="advanceAgents"',
    'popular-pull-quote-reveal': 'id="quoteNext"'
  },
  'page-block': {
    'block-analytics-cohort-retention': 'id="cohortPeriod"',
    'block-email-campaign-builder': 'id="subject"',
    'block-order-tracking-timeline': 'id="parcel"',
    'block-saas-usage-quota-panel': 'id="plan"',
    'block-docs-api-reference-split': 'id="runApi"',
    'block-team-activity-audit-feed': 'id="member"',
    'block-feedback-feature-voting': 'id="rankVotes"',
    'block-ai-prompt-library-gallery': 'id="promptTopic"'
  }
}
const required = Object.values(catalog).flatMap(group => Object.keys(group))
const stars = ['popular-3d-flip-product-card', 'popular-cursor-spotlight-list']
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
  assert.match(html, /<title>[^<]*Wave 7[^<]*32/)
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
  const [tokens, business] = css.split('/* === END TOKEN SCOPES === */')
  assert.equal((tokens.match(/:root\[data-preset=/g) ?? []).length, 12)
  assert.doesNotMatch(business, /:root\[data-preset=|--[a-z0-9-]+\s*:/i)
  const used = new Set(Array.from(business.matchAll(/var\((--[\w-]+)/g), match => match[1]))
  // The default selector also sets shared base tokens on :root for every preset.
  const shared = tokens.match(/:root,\s*:root\[data-preset="PRO-02"\] \{([^}]+)\}/)[1]
  for (const preset of presets) {
    for (const suffix of ['', '.dark']) {
      const scope = ':root[data-preset="' + preset + '"]' + suffix + ' {'
      const vars = tokens.split(scope)[1]?.split('}')[0]
      if (!suffix) {
        for (const key of used) {
          const scopeVars = /^--(?:base-|typo-weight-body$)/.test(key) ? shared : vars
          assert.ok(scopeVars.includes(key + ':'), preset + ' ' + key)
        }
      }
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
  '\nreturn { matchesFilter, buildCliCommand, rangeLabel, pivotOrders, quota, issueResponse }')()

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
  assert.deepEqual(filter('popular-motion', ' FLIP ', true), [stars[0]])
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

test('控件有名称，无 HTML 注入接口和 Emoji，响应系统动效变更', () => {
  for (const control of markup.matchAll(/<(?:input|select|textarea)\b[^>]*>/g)) {
    const id = attributes(control[0], 'id')[0]
    const before = markup.slice(0, control.index)
    assert.ok(control[0].includes('aria-label=') || (id && markup.includes('for="' + id + '"')) ||
      before.lastIndexOf('<label') > before.lastIndexOf('</label>'), control[0])
  }
  assert.doesNotMatch(html, /innerHTML|\p{Emoji_Presentation}|\uFE0F/u)
  assert.match(script, /event\.key === 'Escape'/)
  assert.match(script, /systemMotion\.addEventListener\('change', resetMotion\)/)
})

test('直接扫描预设之后的业务 CSS、HTML 与脚本，不受 design/ 路径排除影响', () => {
  const marker = '/* === END TOKEN SCOPES === */'
  assert.equal(html.split(marker).length, 2)
  const source = '<style>\n' + html.split(marker)[1]
  assert.match(source, /<body>/)
  assert.match(source, /<script>/)
  assert.doesNotMatch(source, /#[a-f0-9]{3,8}\b|\b(?:oklch|oklab|lab|lch|rgba?|hsla?|hwb)\s*\(/i)
  const issues = []
  const ctx = { target: root, registry: BUILTIN_REGISTRY, themeVars: new Set(), surface: null, approved: {} }
  scanSource(source, 'wave7-business.html', ctx, {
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

test('跨年、反向与单日的区间包含首尾，未完成选择有明确提示', () => {
  assert.equal(logic.rangeLabel(), '选择开始日期')
  assert.match(logic.rangeLabel('2026-12-01'), /另一端/)
  assert.equal(logic.rangeLabel('2027-01-03', '2026-12-28'), '2026-12-28 至 2027-01-03 · 7 天')
  assert.match(logic.rangeLabel('2027-01-03', '2027-01-03'), /· 1 天/)
})

test('透视交集按行列汇总，配额在临界点只计算超额部分，API 拒绝无效输入', () => {
  assert.deepEqual([0, 1, 2].map(row => [0, 1, 2].map(col => logic.pivotOrders(row, col))),
    [[360, 220, 140], [200, 120, 80], [160, 100, 60]])
  assert.deepEqual(logic.quota(0, 80), { limit: 80, over: 0, fee: 29, percent: 100 })
  assert.deepEqual(logic.quota(0, 88), { limit: 80, over: 8, fee: 45, percent: 110 })
  assert.equal(logic.quota(2, 0).fee, 119)
  for (const invalid of ['0', '-7', '', '7x', '7.1', '1e1']) assert.match(logic.issueResponse(invalid), /^400/)
  assert.match(logic.issueResponse('7'), /^200 OK\n.*冬日/)
  assert.match(logic.issueResponse('9'), /^404/)
})

// A small test double for the selectors, values and events used by this page.
// Parse the actual markup and execute the whole script. No layout or native UI is simulated.
function mount() {
  const camel = key => key.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())
  class Node {
    children = []
    listeners = {}
    dataset = {}
    style = {}
    selectedIndex = 0
    classList = {
      contains: name => this.className.split(' ').includes(name),
      toggle: (name, active) => {
        const names = new Set(this.className.split(' '))
        if (active) names.add(name)
        else names.delete(name)
        this.className = [...names].join(' ')
      },
    }
    constructor(tag, attrs = {}) {
      this.tag = tag
      this.attrs = attrs
      this.className = attrs.class || ''
      for (const key of ['checked', 'hidden', 'open', 'disabled', 'inert']) this[key] = key in attrs
      for (const key of Object.keys(attrs)) if (key.startsWith('data-')) this.dataset[camel(key.slice(5))] = attrs[key]
      this.raw = tag === 'progress' ? Number(attrs.value || 0) : attrs.value
    }
    get textContent() { return this.children.map(child => child.textContent ?? child).join('') }
    set textContent(text) { this.children = [String(text)] }
    get value() {
      if (this.tag === 'select') return this.children[this.selectedIndex].textContent
      return this.raw ?? (this.tag === 'textarea' ? this.textContent : '')
    }
    set value(value) { this.raw = value }
    get lastElementChild() { return this.children.at(-1) }
    setAttribute(key, value) { this.attrs[key] = String(value) }
    getAttribute(key) { return this.attrs[key] }
    toggleAttribute(key, flag) { this[key] = flag }
    append(...nodes) {
      for (const node of nodes) {
        if (node instanceof Node) node.parentElement = this
        this.children.push(node)
      }
    }
    prepend(node) { this.children.unshift(node); node.parentElement = this }
    replaceChildren(...nodes) { this.children = []; this.append(...nodes) }
    remove() { this.parentElement.children = this.parentElement.children.filter(child => child !== this) }
    addEventListener(type, handler) { (this.listeners[type] ??= []).push(handler) }
    emit(type, args = {}) {
      const event = { target: this, currentTarget: this, preventDefault() {}, ...args }
      this['on' + type]?.(event)
      for (const handler of this.listeners[type] ?? []) handler(event)
    }
    focus() { document.activeElement = this; this.emit('focus') }
    click() { if (!this.disabled) this.emit('click') }
    showModal() { this.open = true }
    close() { this.open = false }
    getBoundingClientRect() { return { left: 10, top: 20 } }
    matches(selector) {
      if (selector.startsWith('#')) return this.attrs.id === selector.slice(1)
      if (selector.startsWith('.')) return this.classList.contains(selector.slice(1))
      if (selector.startsWith('[')) {
        const [key, value] = selector.slice(1, -1).split('=')
        return key in this.attrs && (!value || value === '"' + this.attrs[key] + '"')
      }
      return this.tag === selector
    }
    querySelectorAll(selector) {
      const [first, ...rest] = selector.split(' ')
      const found = []
      const visit = node => {
        for (const child of node.children) {
          if (!(child instanceof Node)) continue
          if (child.matches(first)) found.push(child)
          visit(child)
        }
      }
      visit(this)
      return rest.length ? found.flatMap(node => node.querySelectorAll(rest.join(' '))) : found
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] }
  }

  const document = new Node('document')
  document.createElement = tag => new Node(tag)
  const stack = [document]
  const source = markup.replace(/<head>[\s\S]*?<\/head>/, '') + '</body></html>'
  for (const [token] of source.matchAll(/<[^>]+>|[^<]+/g)) {
    if (token.startsWith('<!') || !token.trim()) continue
    if (token.startsWith('</')) {
      assert.equal(stack.pop().tag, token.slice(2, -1), token)
    } else if (token.startsWith('<')) {
      const tag = token.match(/^<([\w-]+)/)[1]
      const attrs = Object.fromEntries(Array.from(token.matchAll(/\s([\w-]+)(?:="([^"]*)")?/g),
        ([, key, value]) => [key, value ?? '']))
      const node = new Node(tag, attrs)
      stack.at(-1).append(node)
      if (!token.endsWith('/>') && !['input', 'br', 'hr'].includes(tag)) stack.push(node)
    } else stack.at(-1).append(token.trim())
  }
  assert.deepEqual(stack, [document])
  const $ = selector => document.querySelector(selector)
  const all = selector => document.querySelectorAll(selector)
  document.documentElement = $('html')
  const motion = new EventTarget()
  motion.matches = false
  let copied, tick
  const run = new Function('document', 'matchMedia', 'navigator', 'setInterval', 'clearInterval', script)
  run(document, () => motion, { clipboard: { writeText: text => { copied = text } } },
    callback => { tick = callback; return 1 }, () => { tick = undefined })
  function change(id, index) {
    $(id).selectedIndex = index
    $(id).emit('change')
  }
  function input(id, value) {
    $(id).value = value
    $(id).emit('input')
  }
  function check(node, value) {
    node.checked = value
    node.emit('change')
  }
  return { $, all, check, change, input, motion, document, copied: () => copied, advance: () => tick?.() }
}

test('整页挂载后 32 个样板均有事件，预设与筛选保留选品，抽屉支持复制、移除和清空', () => {
  const { $, all, check, input, copied } = mount()
  for (const controls of Object.values(catalog)) {
    for (const [id, control] of Object.entries(controls)) {
      const node = $('#' + control.slice(4, -1))
      assert.ok(node.onclick || node.onfocus || Object.keys(node.listeners).length, id)
    }
  }
  const picks = all('[data-pick]')
  for (const i of [18, 21, 31]) check(picks[i], true)
  assert.equal($('#cartCount').textContent, '3')
  assert.match($('#topShowpieceBudget').textContent, /2 \/ 2 · 预算已满/)
  all('[data-preset-btn]')[3].click()
  all('[data-mode-btn]')[1].click()
  assert.equal($('html').dataset.preset, 'FIN-17')
  assert.ok($('html').classList.contains('dark'))
  $('#showpieceOnlyBtn').click()
  input('#keywordSearch', 'FLIP')
  assert.equal($('#matchCounter').textContent, '显示 1 / 32 项')
  all('[data-cat-filter]')[1].click()
  assert.equal($('#empty').hidden, false)
  $('#resetFilters').click()
  assert.equal($('#matchCounter').textContent, '显示 32 / 32 项')
  $('#openCart').click()
  assert.ok($('#selectionCartPanel').open)
  $('#copyCliCommandBtn').click()
  assert.equal(copied(), logic.buildCliCommand('FIN-17', 'dark', [...stars, required.at(-1)]))
  $('#copySelectionSummaryBtn').click()
  assert.ok(copied().includes('FIN-17 · dark') && copied().includes(required.at(-1)))
  $('#picked button').click()
  assert.equal(picks[18].checked, false)
  assert.match($('#cartShowpieceBadge').textContent, /1 \/ 2/)
  $('#clearCart').click()
  assert.ok(picks.every(pick => !pick.checked))
  assert.ok($('#copySelectionSummaryBtn').disabled)
  $('#closeCart').click()
  assert.equal($('#selectionCartPanel').open, false)
})

test('01–08 · 过滤与折叠、跨月选区、路径选择、通知、评分、文件、清单及快捷键', () => {
  const { $, all, input, check, change, document } = mount()
  input('#faqQuery', '邀请')
  assert.equal($('#faqCount').textContent, '1 / 4 个问题')
  $('#faqToggle').click()
  assert.equal($('#faqList details').open, false)
  $('#resetRange').click()
  const days = all('#months button')
  assert.equal(days.length, 62)
  days[31].click()
  days[30].click()
  assert.match($('#rangeText').textContent, /· 2 天/)
  $('#weekRange').click()
  assert.equal(days.filter(day => day.getAttribute('aria-pressed') === 'true').length, 7)
  days[30].emit('keydown', { key: 'ArrowRight' })
  assert.equal(document.activeElement, days[31])
  $('#pathMenu').click()
  assert.equal($('#crumbs').hidden, false)
  all('#crumbs button')[1].click()
  assert.equal($('#pathLeaf').textContent, '冬季刊')
  assert.equal($('#crumbs').hidden, true)
  change('#tone', 2)
  for (let i = 0; i < 4; i++) $('#addToast').click()
  assert.equal(all('#toasts li').length, 3)
  assert.match($('#toasts').textContent, /同步失败/)
  $('#toasts button').click()
  assert.equal(all('#toasts li').length, 2)
  $('#clearToasts').click()
  assert.equal(all('#toasts li').length, 0)
  $('#ratings button').click()
  assert.match($('#ratingText').textContent, /5 星 · 11 条/)
  $('#allRatings').click()
  assert.match($('#ratingText').textContent, /全部/)
  change('#fileType', 2)
  assert.match($('#fileBody').textContent, /杭州/)
  assert.equal($('figure svg').hidden, true)
  const steps = all('#steps input')
  for (const step of steps) {
    assert.equal(step.disabled, false)
    check(step, true)
  }
  assert.equal($('#stepMeter').value, 3)
  check(steps[0], false)
  assert.ok(steps.slice(1).every(step => step.disabled && !step.checked))
  change('#platform', 1)
  change('#keyGroup', 1)
  assert.match($('#keyList').textContent, /Ctrl \+ Z/)
})

test('09–16 · 排序、树图、差异、目标、透视交集、热力带、归档还原和已存视图', () => {
  const { $, all, change, input, check } = mount()
  $('#sortTasks').click()
  assert.match($('#kanban li').textContent, /^P1/)
  all('#kanban button')[1].click()
  assert.match($('#kanban li').textContent, /^P2/)
  change('#treeMetric', 1)
  all('#tree button')[2].click()
  assert.match($('#treeText').textContent, /推荐 45%/)
  check($('#onlyChanges'), true)
  assert.ok($('#unchanged').hidden)
  input('#goal', '600')
  assert.equal($('#goalPct').textContent, '130%')
  $('#pivotOpen').click()
  assert.equal($('#pivotSheet').hidden, false)
  change('#region', 2)
  change('#channel', 1)
  $('#pivotApply').click()
  assert.equal($('#orders').textContent, '100 单')
  assert.ok($('#pivotSheet').hidden)
  change('#heatPeriod', 1)
  all('#heat button').at(-1).click()
  assert.match($('#heatText').textContent, /12 月 31 日/)
  check($('#batchList input'), true)
  assert.ok($('#batchAll').indeterminate)
  check($('#batchAll'), true)
  $('#archiveBatch').click()
  assert.ok(all('#batchList label').every(label => label.hidden))
  $('#undoBatch').click()
  assert.ok(all('#batchList input').every(item => !item.disabled && !item.checked))
  change('#savedView', 1)
  assert.equal($('#viewCount').textContent, '我的待办 · 1 条')
})

test('17–24 · 动效可停、翻转正反面、引用占用、暂停续传、聚光、协作、引文及双路径降级', () => {
  const { $, all, motion, advance } = mount()
  $('#beamPlay').click()
  assert.ok($('#beam').classList.contains('running'))
  $('.ray').emit('animationend')
  assert.ok(!$('#beam').classList.contains('running'))
  $('#pauseTags').click()
  assert.ok($('#ticker').classList.contains('paused'))
  $('#pauseTags').click()
  all('#ticker .track').at(-1).emit('animationend')
  assert.equal($('#pauseTags').textContent, '重新播放')
  $('#pauseTags').click()
  assert.ok(!$('#ticker').classList.contains('finished'))
  $('#ticker button').click()
  assert.match($('#tagText').textContent, /排版/)
  $('#flip').click()
  assert.deepEqual(all('#turn .face').map(face => face.inert), [true, false])
  $('#clearContext').click()
  assert.equal($('#contextMeter').value, 0)
  $('#contexts button').click()
  assert.equal($('#contextMeter').value, 640)
  $('#morph').click()
  advance()
  $('#morph').click()
  advance()
  assert.equal($('#morphProgress').value, 5)
  $('#morph').click()
  for (let i = 0; i < 19; i++) advance()
  assert.equal($('#morphText').textContent, '预览已生成')
  $('#spots').emit('pointermove', { clientX: 66, clientY: 50 })
  assert.equal($('#light').style.left, '56px')
  $('#spotFirst').emit('keydown', { key: 'ArrowDown' })
  assert.match($('#spotDetail').textContent, /图标/)
  $('#spots').emit('keydown', { key: 'Escape' })
  assert.match($('#spotDetail').textContent, /锚点/)
  $('#advanceAgents').click()
  assert.match($('#agentLog').textContent, /撰写.*进行中/)
  $('#quoteNext').click()
  assert.equal($('#quotePos').textContent, '2 / 3')
  $('#reducedMotionToggle').click()
  assert.ok($('#light').hidden && $('#beamPlay').disabled)
  motion.matches = true
  motion.dispatchEvent(new Event('change'))
  $('#reducedMotionToggle').click()
  $('#spots').emit('pointermove', { clientX: 70, clientY: 50 })
  assert.ok($('#light').hidden && $('#ticker').classList.contains('still'))
  $('#flip').click()
  assert.deepEqual(all('#turn .face').map(face => face.inert), [false, true])
  motion.matches = false
  motion.dispatchEvent(new Event('change'))
  assert.equal($('#beamPlay').disabled, false)
})

test('25–32 · 留存、邮件、物流、配额、离线 API、审计、投票与提示词复制', () => {
  const { $, all, change, input, copied } = mount()
  change('#cohortPeriod', 1)
  assert.match($('#cohortText').textContent, /M1 留存 62%/)
  all('#cohorts button')[1].emit('keydown', { key: 'ArrowDown' })
  assert.match($('#cohortText').textContent, /10 月.*53%/)
  input('#subject', '致 {{姓名}}')
  change('#recipient', 1)
  assert.equal($('#mailTitle').textContent, '致 林夏')
  change('#parcel', 1)
  $('#historyBtn').click()
  assert.match($('#parcelStatus').textContent, /已签收/)
  assert.equal(all('#tracking li').length, 4)
  change('#plan', 1)
  input('#usage', '160')
  assert.match($('#quotaText').textContent, /超额 10 GB · ¥89/)
  $('#runApi').click()
  assert.match($('#response').textContent, /^200/)
  input('#issueId', '-1')
  $('#runApi').click()
  assert.match($('#response').textContent, /^400/)
  change('#member', 2)
  change('#action', 1)
  assert.ok($('#events').hidden)
  change('#action', 2)
  assert.equal(all('#events details').length, 1)
  $('#votes button').click()
  assert.equal($('#votes span').textContent, '19')
  $('#rankVotes').click()
  assert.match($('#votes button').textContent, /批注协作/)
  all('#votes button')[1].click()
  assert.match($('#voteCount').textContent, /已投 0 项/)
  all('#templates button')[1].click()
  input('#promptTopic', '纸张')
  $('#copyPrompt').click()
  assert.match(copied(), /校对「纸张」/)
  input('#promptTopic', ' ')
  assert.ok($('#copyPrompt').disabled)
})
