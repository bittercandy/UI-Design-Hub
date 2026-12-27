import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { BUILTIN_REGISTRY, scanSource, verify } from '../scripts/verify-invariants.mjs'

const root = resolve(import.meta.dirname, '..')
const file = 'design/p2-wave8-components-review.html'
const html = readFileSync(resolve(root, file), 'utf8')
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1]
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
const markup = html.slice(0, html.indexOf('<script>'))

// Each entry pairs the required ID with a control inside that specific demo.
const catalog = {
  'classic-forms': {
    'classic-combobox-async-search': 'id="citySearch"',
    'classic-date-time-tz-picker': 'id="meeting"',
    'classic-slider-dual-bounds': 'id="lower"',
    'classic-segmented-pill-switch': 'id="week"',
    'classic-inline-tag-autocomplete': 'id="tagQuery"',
    'classic-file-upload-queue': 'id="queueToggle"',
    'classic-form-dirty-guard-bar': 'id="draft"',
    'classic-masked-secret-input': 'id="reveal"',
  },
  'classic-data': {
    'classic-expandable-row-table': 'id="orderOne"',
    'classic-kpi-delta-ticker-row': 'id="kpiNext"',
    'classic-log-stream-viewer': 'id="stream"',
    'classic-timeline-milestone-feed': 'id="pending"',
    'classic-funnel-stage-bars': 'id="rates"',
    'classic-resource-quota-meters': 'id="quotaPlan"',
    'classic-comparison-matrix-card': 'id="diffOnly"',
    'classic-tree-checkbox-selector': 'id="treeRoot"',
  },
  'popular-motion': {
    'popular-magnetic-cursor-cards': 'id="pillow"',
    'popular-scroll-story-stepper': 'id="story"',
    'popular-chromatic-border-cta': 'id="ticket"',
    'popular-ai-structured-output-card': 'id="jsonMode"',
    'popular-kinetic-counter-odometer': 'id="ride"',
    'popular-spotlight-feature-matrix': 'id="berth"',
    'popular-ai-source-grounding-bar': 'id="sourceOne"',
    'popular-dock-floating-toolbar': 'id="penTool"',
  },
  'page-block': {
    'block-observability-traces-panel': 'id="traceApi"',
    'block-subscription-upgrade-flow': 'id="seats"',
    'block-release-notes-changelog': 'id="releaseType"',
    'block-help-center-ticket-form': 'id="issue"',
    'block-design-tokens-inspector': 'id="token"',
    'block-org-sso-security-settings': 'id="protocol"',
    'block-data-export-scheduler': 'id="schedule"',
    'block-ai-agent-playground-split': 'id="runAgent"',
  },
}
const required = Object.values(catalog).flatMap(group => Object.keys(group))
const stars = ['popular-chromatic-border-cta', 'popular-spotlight-feature-matrix']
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
  assert.match(html, /<title>[^<]*Wave 8[^<]*32/)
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
      assert.match(demo, /<(?:button|input|select|textarea|form)\b/, itemId)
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
  '\nreturn { matchesFilter, buildCliCommand }')()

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
  assert.deepEqual(filter('popular-motion', ' CHROMATIC ', true), [stars[0]])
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
  scanSource(source, 'wave8-business.html', ctx, {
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
    removeAttribute(key) { delete this.attrs[key] }
    clientHeight = 120
    scrollIntoView() {}
    scrollTo({top, behavior}) { this.scrollTop = top; this.behavior = behavior; this.emit('scroll') }
    getBoundingClientRect() { return { left: 10, top: 20, width: 90, height: 90 } }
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
  const timers = new Map()
  let sequence = 0, copied
  function schedule(handler, repeat) {
    timers.set(++sequence, { handler, repeat })
    return sequence
  }
  function advance(count = 1) {
    for (let i = 0; i < count; i++) {
      for (const [id, {handler, repeat}] of [...timers]) {
        if (!repeat) timers.delete(id)
        handler()
      }
    }
  }
  const cancel = id => timers.delete(id)
  const computed = root => ({
    getPropertyValue: key => [root.dataset.preset, root.classList.contains('dark') ? 'dark' : 'light', key].join('/')
  })
  const run = new Function('document', 'matchMedia', 'navigator', 'setInterval', 'clearInterval',
    'setTimeout', 'clearTimeout', 'getComputedStyle', script)
  run(document, () => motion, { clipboard: { writeText: text => { copied = text } } },
    handler => schedule(handler, true), cancel, handler => schedule(handler, false), cancel, computed)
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
  return { $, all, check, change, input, motion, document, copied: () => copied, advance }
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
  input('#keywordSearch', 'CHROMATIC')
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


test('01–04 · 异步结果防过期、键盘选中、跨日 UTC、双端约束与分段统计', () => {
  const { $, all, input, advance, change } = mount()
  const search = $('#citySearch')
  input('#citySearch', '东京')
  input('#citySearch', 's')
  assert.equal($('#cities').hidden, true)
  advance()
  assert.deepEqual(all('#cities li').map(item => item.textContent), ['新加坡 SIN', '悉尼 SYD'])
  search.emit('keydown', { key: 'ArrowUp' })
  assert.equal(search.getAttribute('aria-activedescendant'), 'node-1')
  search.emit('keydown', { key: 'Enter' })
  assert.equal(search.value, '悉尼 SYD')
  assert.equal(search.getAttribute('aria-expanded'), 'false')
  input('#citySearch', 'nrt')
  search.emit('keydown', { key: 'Escape' })
  advance()
  assert.ok($('#cities').hidden)
  input('#citySearch', '404')
  advance()
  assert.equal($('#cityStatus').textContent, '未找到节点')
  assert.equal($('#utcTime').textContent, '2026-12-27 22:30 UTC')
  input('#meeting', '2026-12-31T23:30')
  change('#zone', 3)
  assert.equal($('#utcTime').textContent, '2027-01-01 04:30 UTC')
  input('#meeting', '')
  assert.match($('#utcTime').textContent, /请选择/)
  input('#lower', '450')
  assert.equal($('#lower').value, '370')
  input('#upper', '10')
  assert.equal($('#latency').textContent, '370 – 370 ms')
  input('#lower', '120')
  assert.equal($('#interval').style.width, '50%')
  $('#week').click()
  assert.equal($('#eventCount').textContent, '758')
  assert.equal(all('#histogram i').length, 7)
})

test('05–08 · 标签去重、队列暂停与移除、保存后撤销和密文复位', () => {
  const { $, all, input, advance } = mount()
  input('#tagQuery', '评')
  $('#tagQuery').emit('keydown', { key: 'Enter', isComposing: true })
  assert.equal(all('#tags button').length, 1)
  $('#tagQuery').emit('keydown', { key: 'Enter' })
  assert.match($('#tags').textContent, /评审/)
  assert.doesNotMatch($('#choices').textContent, /评审/)
  $('#tags button').click()
  assert.match($('#choices').textContent, /研发/)
  $('#files').files = [{name: '<local>.csv'}]
  $('#files').emit('change')
  assert.match($('#jobs').textContent, /<local>.csv/)
  $('#queueToggle').click()
  advance(3)
  $('#queueToggle').click()
  advance(4)
  assert.equal($('#jobs progress').value, 30)
  $('#jobs button').click()
  $('#queueToggle').click()
  advance(21)
  assert.equal($('#queueInfo').textContent, '已完成 2 / 2')
  assert.ok($('#queueToggle').disabled)
  input('#draft', '  ')
  assert.ok($('#saveDraft').disabled)
  input('#draft', '新站点')
  $('#saveDraft').click()
  input('#draft', '试改')
  $('#discard').click()
  assert.equal($('#draft').value, '新站点')
  assert.ok($('#discard').disabled)
  $('#reveal').click()
  assert.equal($('#secret').type, 'text')
  $('#clearSecret').click()
  assert.equal($('#secret').type, 'password')
  assert.equal($('#secret').value, '')
})

test('09–12 · 批次独立展开、KPI 轮换、日志暂停和待办过滤', () => {
  const { $, all, change, check, advance } = mount()
  $('#orderOne').click()
  $('#orderTwo').click()
  $('#orderOne').click()
  assert.ok($('#batch0').hidden && !$('#batch1').hidden)
  assert.equal($('#orderTwo').getAttribute('aria-expanded'), 'true')
  $('#kpiNext').click()
  assert.match($('#station').textContent, /广州/)
  assert.match($('#metrics').textContent, /867-7%/)
  $('#stream').click()
  advance(3)
  assert.match($('#logs').textContent, /0008/)
  $('#stream').click()
  const paused = $('#logs').textContent
  advance()
  assert.equal($('#logs').textContent, paused)
  change('#severity', 2)
  assert.match($('#logs').textContent, /WARN/)
  assert.doesNotMatch($('#logs').textContent, /INFO/)
  check($('#pending'), true)
  check(all('#roadmap input')[1], true)
  assert.deepEqual(all('#roadmap li').map(row => row.hidden), [true,true,false])
  assert.equal($('#milestones').textContent, '完成 2 / 3')
})

test('13–16 · 漏斗基数、资源阈值、差异行和三级勾选联动', () => {
  const { $, all, check, change } = mount()
  $('#rates').click()
  assert.match($('#funnel').textContent, /购买 · 38%/)
  $('#rates').click()
  assert.match($('#funnel').textContent, /购买 · 380/)
  assert.match($('#quotaNote').textContent, /90%/)
  change('#quotaPlan', 1)
  assert.equal($('#meters meter').max, 200)
  assert.equal($('#quotaNote').textContent, '用量正常')
  check($('#diffOnly'), true)
  assert.deepEqual(all('#comparison tr').map(row => row.hidden), [true,false,false,true])
  const root = $('#treeRoot'), nodes = all('#tree input')
  assert.ok(root.indeterminate && nodes[0].indeterminate)
  check(root, true)
  assert.ok(nodes.every(node => node.checked && !node.indeterminate))
  check(nodes[0], false)
  assert.ok(root.indeterminate && !nodes[1].checked && !nodes[2].checked)
  check(nodes[4], false)
  assert.ok(nodes[3].indeterminate)
  assert.equal($('#treeCount').textContent, '已选 1 / 4')
})

test('17–20 · 磁吸多选、滚动与按站跳转、取票重置和 JSON 切换', () => {
  const { $, all } = mount()
  $('#pillow').emit('pointermove', {clientX: 20, clientY: 50})
  assert.match($('#pillow').style.transform, /^translate/)
  $('#pillow').click()
  all('#magnet button')[2].click()
  assert.equal($('#bag').textContent, '合计 ¥ 34')
  all('#stops button')[2].click()
  assert.equal($('#story').behavior, 'smooth')
  assert.equal($('#route').value, 3)
  $('#story').scrollTop = 120
  $('#story').emit('scroll')
  assert.equal(all('#stops button')[1].getAttribute('aria-current'), 'step')
  $('#ticket').click()
  assert.match($('#ticketNote').textContent, /W8-0208/)
  $('#ticket').click()
  assert.match($('#ticketLabel').textContent, /领取电子车票/)
  $('#jsonMode').click()
  assert.ok($('#fields').hidden && !$('#payload').hidden)
  assert.equal(JSON.parse($('#payload').textContent).seat, '08A')
  $('#jsonMode').click()
  assert.ok(!$('#fields').hidden && $('#payload').hidden)
})

test('21–24 · 里程进位、聚光矩阵、独立核验与工具坞，系统和手动减动均可中断位移', () => {
  const { $, all, motion } = mount()
  $('#ride').click()
  assert.equal($('#odometer').textContent, '010000')
  $('#zero').click()
  assert.equal($('#distance').textContent, '0 km')
  const light = $('#spotlight i')
  const move = () => {
    for (const id of ['#spotlight','#pillow']) $(id).emit('pointermove', {clientX: 95, clientY: 75})
  }
  move()
  assert.match(light.style.transform, /85px,55px/)
  assert.ok($('#pillow').style.transform)
  all('#spotlight button')[1].click()
  assert.match($('#feature').textContent, /供应热餐/)
  $('#confirmSource').click()
  all('#sources button')[1].click()
  assert.match($('#citation').textContent, /编组图/)
  assert.equal($('#confirmSource').getAttribute('aria-pressed'), 'false')
  $('#confirmSource').click()
  assert.match($('#verified').textContent, /2 \/ 2/)
  $('#sourceOne').click()
  $('#confirmSource').click()
  assert.match($('#verified').textContent, /1 \/ 2/)
  $('#reducedMotionToggle').click()
  move()
  assert.ok(light.hidden && !$('#dock').classList.contains('lift'))
  assert.equal($('#pillow').style.transform, '')
  $('#penTool').click()
  assert.match($('#activeTool').textContent, /画笔/)
  all('#stops button')[2].click()
  assert.equal($('#story').behavior, 'instant')
  motion.matches = true
  motion.dispatchEvent(new Event('change'))
  $('#reducedMotionToggle').click()
  move()
  assert.ok(light.hidden)
  assert.equal($('#pillow').style.transform, '')
  motion.matches = false
  motion.dispatchEvent(new Event('change'))
  assert.ok(!light.hidden && $('#dock').classList.contains('lift'))
})

test('25–28 · 链路明细、席位计费、版本筛选与工单校验', () => {
  const { $, all, input, change, check, document } = mount()
  all('#traces button')[2].click()
  assert.match($('#spanDetails').textContent, /Search · 144 ms/)
  input('#seats', '0')
  assert.ok($('#upgrade').disabled)
  input('#seats', '3')
  assert.equal($('#cost').textContent, '¥ 150 / 月')
  check($('#annual'), true)
  $('#upgrade').click()
  assert.match($('#bill').textContent, /1440/)
  input('#seats', '2.5')
  assert.ok($('#upgrade').disabled && !$('#bill').textContent)
  change('#releaseType', 2)
  assert.deepEqual(all('#releases details').map(item => item.hidden), [true,false])
  $('#follow').click()
  assert.equal($('#follow').getAttribute('aria-pressed'), 'true')
  input('#issue', '问题')
  $('#help').emit('submit')
  assert.equal(document.activeElement, $('#issue'))
  input('#issue', '导出时记录为空')
  $('#help').emit('submit')
  assert.match($('#caseStatus').textContent, /W8-1/)
  assert.equal($('#issue').value, '')
})

test('29–32 · 令牌随 12 种主题刷新、SSO 前置条件失效、导出脱敏及离线任务切换', () => {
  const { $, all, input, change, check, copied } = mount()
  change('#token', 1)
  for (const preset of all('[data-preset-btn]')) {
    preset.click()
    for (const mode of all('[data-mode-btn]')) {
      mode.click()
      assert.equal($('#resolved').textContent, [preset.dataset.presetBtn,mode.dataset.modeBtn,'--success'].join('/'))
    }
  }
  $('#copyToken').click()
  assert.equal(copied(), 'var(--success)')
  $('#enforce').click()
  assert.match($('#policy').textContent, /多因素/)
  check($('#mfa'), true)
  $('#enforce').click()
  assert.match($('#policy').textContent, /先测试/)
  $('#probe').click()
  $('#enforce').click()
  assert.equal($('#enforce').getAttribute('aria-pressed'), 'true')
  change('#protocol', 1)
  assert.equal($('#enforce').getAttribute('aria-pressed'), 'false')
  $('#enforce').click()
  assert.match($('#policy').textContent, /先测试/)
  change('#format', 1)
  assert.equal(JSON.parse($('#sample').textContent).name, '林*')
  check($('#mask'), false)
  assert.equal(JSON.parse($('#sample').textContent).name, '林舟')
  change('#schedule', 1)
  $('#dryRun').click()
  assert.match($('#runResult').textContent, /每周一 · 09:00 · JSON/)
  input('#runTime', '')
  assert.ok($('#dryRun').disabled)
  assert.equal($('#answer').textContent, '上海站 / 苏州站 / 南京站')
  input('#prompt', '西安站至兰州站')
  $('#runAgent').click()
  assert.equal($('#answer').textContent, '西安站 / 兰州站')
  change('#agentTask', 1)
  assert.equal($('#answer').textContent, '7 个字符')
})
