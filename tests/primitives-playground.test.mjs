import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { verify, scanSource, BUILTIN_REGISTRY } from '../scripts/verify-invariants.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const PLAYGROUND_REL = 'design/primitives-playground.html'
const PLAYGROUND_PATH = join(ROOT, PLAYGROUND_REL)
const html = readFileSync(PLAYGROUND_PATH, 'utf8')

function extractBlocks(source, tag) {
  const re = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'gi')
  const blocks = []
  let m
  while ((m = re.exec(source))) blocks.push(m[1])
  return blocks
}

const styles = extractBlocks(html, 'style').join('\n')
const scripts = extractBlocks(html, 'script').join('\n')

test('1. 实验室单文件存在且为有效 HTML5 十二大原语文档', () => {
  assert.ok(existsSync(PLAYGROUND_PATH), 'design/primitives-playground.html 必须存在')
  assert.match(html, /^<!doctype html>/i)
  assert.match(html, /<html\s+lang="zh-CN">/i)
  assert.match(html, /<title>[^<]*十二大跨框架交互原语实验室[^<]*<\/title>/)
})

test('2. 零外部 http/https 链接依赖', () => {
  // 允许内联 data:image/svg+xml favicon 的标准 XML 命名空间标识，禁止任何外部 http/https 链接
  const externalUrls = (html.match(/https?:\/\/[^\s"'<>)]+/gi) ?? [])
    .filter((url) => url !== 'http://www.w3.org/2000/svg')
  assert.deepEqual(externalUrls, [], `不应包含任何外部 http/https 链接，发现: ${externalUrls.join(', ')}`)
  assert.doesNotMatch(html, /(?:href|src)\s*=\s*["']https?:\/\//i)
  assert.doesNotMatch(html, /url\(\s*["']?https?:\/\//i)
})

test('3. 零外部 CDN 样式表、脚本或字体引入', () => {
  assert.doesNotMatch(html, /<link\b[^>]*rel=["']stylesheet["']/i)
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc=/i)
  assert.doesNotMatch(styles, /@import\b/i)
  assert.doesNotMatch(styles, /@font-face\b/i)
})

test('4. 涵盖全部 12 个跨框架交互原语标识与内联函数实现', () => {
  for (const name of ['press', 'active-switch', 'focus-trap', 'roving-tabindex', 'disclosure', 'toast-queue', 'tooltip', 'popover', 'combobox', 'sortable-list', 'dialog-sheet', 'command-palette']) {
    assert.ok(html.includes(name), `页面应包含原语标识: ${name}`)
    assert.ok(html.includes(`primitives/craft/${name}.{mjs,css}`), `页面应标明原语源码路径: ${name}`)
  }
  for (const fn of [
    'function attachPress',
    'function attachActiveSwitch',
    'function attachFocusTrap',
    'function attachRovingTabindex',
    'function attachDisclosure',
    'function attachAccordion',
    'function createToastQueue',
    'function attachTooltip',
    'function attachPopover',
    'function attachCombobox',
    'function attachSortableList',
    'function attachDialogSheet',
    'function attachCommandPalette',
  ]) {
    assert.ok(scripts.includes(fn), `内联脚本应包含原语实现: ${fn}`)
  }
})

test('5. 涵盖全部 12 个原语样式契约并与 roving-tabindex / disclosure / toast-queue / tooltip / popover / combobox / sortable-list / dialog-sheet / command-palette 对齐', () => {
  const selectors = [
    '[data-craft-press]',
    '[data-craft-press][data-pressed="true"]',
    '[data-craft-switch-item]',
    '[data-craft-switch-item][data-active="true"]::after',
    '[data-craft-focus-trap]:focus-visible',
    '[data-roving-active="true"]:focus-visible',
    '[data-disclosure-state="closed"][hidden]',
    '[data-craft-disclosure]:focus-visible',
    '[data-craft-toast]',
    '[data-craft-toast][data-tone="success"]',
    '[data-craft-toast][data-tone="warning"]',
    '[data-craft-toast][data-tone="error"]',
    '[data-craft-toast] > [data-toast-action]',
    '[role="tooltip"][data-tooltip-state]',
    '[data-tooltip-state="closed"]',
    '[data-tooltip-placement="top"]',
    '[data-tooltip-placement="bottom"]',
    '[data-tooltip-placement="left"]',
    '[data-tooltip-placement="right"]',
    '[data-craft-popover]:focus-visible',
    '[data-popover-state]',
    '[data-popover-state="closed"][hidden]',
    '[data-popover-placement="top"]',
    '[data-popover-placement="bottom"]',
    '[data-popover-placement="left"]',
    '[data-popover-placement="right"]',
    '[data-craft-combobox]:focus-visible',
    '[data-combobox-state]',
    '[data-combobox-state="closed"][hidden]',
    '[data-combobox-active="true"]',
    '[data-craft-sortable="horizontal"]',
    '[data-sortable-grabbed="true"]',
    '[data-sortable-grabbed]:focus-visible',
    '[data-sortable-live]',
    '[data-craft-dialog-backdrop]',
    '[data-craft-dialog-sheet][data-state="closed"][hidden]',
    '[data-craft-dialog-trigger]:focus-visible',
    '[data-craft-command-palette][data-placement][data-state]',
    '[data-command-input]', '[data-command-list]', '[data-command-active="true"]',
    ...['center', 'right', 'left', 'bottom'].map(value => '[data-craft-dialog-sheet][data-placement="' + value + '"]'),
  ]
  for (const sel of selectors) {
    assert.ok(styles.includes(sel), `样式表应包含原语契约选择器: ${sel}`)
  }
  const rovingCss = readFileSync(join(ROOT, 'primitives/craft/roving-tabindex.css'), 'utf8')
  assert.ok(rovingCss.includes('[data-roving-active="true"]:focus-visible'))
  assert.match(styles, /\[data-roving-active="true"\]:focus-visible\s*\{[\s\S]*?outline:\s*calc\(var\(--density-unit\)\s*\/\s*2\)\s+solid\s+var\(--ring\)/)
})

test('6. 涵盖 12 个原语导航锚点、分区卡片与可复制接入代码片段', () => {
  assert.match(html, />12 大交互原语<\/span>/)
  assert.match(html, /href="#sec-sortable-list">10 sortable-list<\/a>/)
  assert.match(html, /href="#sec-dialog-sheet">11 dialog-sheet<\/a>/)
  assert.ok(html.includes('data-log-filter="dialog-sheet"'))
  assert.match(html, /href="#sec-command-palette">12 command-palette<\/a>/)
  assert.ok(html.includes('data-log-filter="command-palette"'))
  assert.equal(html.match(/class="nav-anchor"/g).length, 12)
  assert.equal(html.match(/class="module-card"/g).length, 12)
  assert.equal(html.match(/data-copy-target="snippet-/g).length, 12)
  assert.ok(html.includes('data-log-filter="sortable-list"'))
  for (const id of ['sec-press', 'sec-switch', 'sec-trap', 'sec-roving', 'sec-disclosure', 'sec-toast', 'sec-tooltip', 'sec-popover', 'sec-combobox', 'sec-sortable-list', 'sec-dialog-sheet', 'sec-command-palette']) {
    assert.ok(html.includes(`href="#${id}"`), `顶部导航应包含锚点 #${id}`)
    assert.ok(html.includes(`id="${id}"`), `主体应包含分区 id="${id}"`)
  }
  for (const snippet of ['snippet-press', 'snippet-switch', 'snippet-trap', 'snippet-roving', 'snippet-disclosure', 'snippet-toast', 'snippet-tooltip', 'snippet-popover', 'snippet-combobox', 'snippet-sortable-list', 'snippet-dialog-sheet', 'snippet-command-palette']) {
    assert.ok(html.includes(`id="${snippet}"`), `应包含可复制代码片段 #${snippet}`)
    assert.ok(html.includes(`data-copy-target="${snippet}"`), `应包含对应复制按钮 ${snippet}`)
  }
  assert.ok(html.includes('data-log-filter="roving-tabindex"'), '右侧日志面板应支持 roving-tabindex 筛选')
  assert.ok(html.includes('data-log-filter="disclosure"'), '右侧日志面板应支持 disclosure 筛选')
  assert.ok(html.includes('data-log-filter="toast-queue"'), '右侧日志面板应支持 toast-queue 筛选')
  assert.ok(html.includes('data-log-filter="combobox"'), '右侧日志面板应支持 combobox 筛选')
  assert.ok(html.includes('data-log-filter="popover"'), '右侧日志面板应支持 popover 筛选')
  assert.ok(html.includes('data-log-filter="tooltip"'), '右侧日志面板应支持 tooltip 筛选')
})

test('7. 涵盖 roving-tabindex 全部 3 种模式舞台（horizontal / vertical / grid）', () => {
  assert.ok(html.includes('data-roving-mode="horizontal"'), '应包含 Horizontal Toolbar 舞台')
  assert.ok(html.includes('role="toolbar"'), 'Horizontal 舞台应具备 role="toolbar"')
  assert.ok(html.includes('data-roving-mode="vertical"'), '应包含 Vertical Menu 舞台')
  assert.ok(html.includes('role="menu"'), 'Vertical 舞台应具备 role="menu"')
  assert.ok(html.includes('data-roving-mode="grid"'), '应包含 3×4 Grid Matrix 舞台')
  assert.ok(html.includes('role="grid"'), 'Grid 舞台应具备 role="grid"')

  assert.match(scripts, /orientation:\s*['"]horizontal['"]/)
  assert.match(scripts, /orientation:\s*['"]vertical['"]/)
  assert.match(scripts, /orientation:\s*['"]grid['"]/)
  assert.match(scripts, /columns:\s*GRID_COLUMNS/)
  assert.match(scripts, /GRID_COLUMNS\s*=\s*4/)
})

test('8. 涵盖 Vertical Menu 动态切换禁用/隐藏项开关及 sync() 联动', () => {
  assert.ok(html.includes('id="rovingMenuToggleDisabledBtn"'), '应提供动态切换禁用项开关')
  assert.ok(html.includes('id="rovingMenuToggleHiddenBtn"'), '应提供动态切换隐藏项开关')
  assert.ok(html.includes('id="rovingMenuDisableTarget"'), '应提供可切换禁用的菜单目标项')
  assert.ok(html.includes('id="rovingMenuHideTarget"'), '应提供可切换隐藏的菜单目标项')
  assert.match(scripts, /verticalRoving\.sync\(\)/)
})

test('9. 涵盖 3×4 Grid Matrix 的 loop 开关、动态增删节点与 sync() 按钮', () => {
  for (const id of [
    'rovingGridLoopToggle',
    'rovingGridAddBtn',
    'rovingGridRemoveBtn',
    'rovingGridSyncBtn',
    'rovingGridMatrix',
  ]) {
    assert.ok(html.includes(`id="${id}"`), `Grid 舞台应包含交互控件 #${id}`)
  }
  assert.match(scripts, /loop:\s*gridLoopEnabled/)
  assert.match(scripts, /gridRoving\.sync\(\)/)
  assert.match(scripts, /gridRoving\.destroy\(\)/)
  assert.match(scripts, /populateGridCells\(10\)/, '默认 10 格（3×4 残行）以直观演练残行同列回绕')
})

test('10. 涵盖实时 DOM 焦点与键盘事件追踪条（最近 12 条 Key / Prev → Next / Orientation）', () => {
  assert.ok(html.includes('id="rovingTrackerBar"'), '应包含 DOM 焦点与键盘事件追踪条容器')
  assert.ok(html.includes('id="rovingKeyLogList"'), '应包含键盘事件日志列表')
  assert.ok(html.includes('tabindex="0"'), '追踪条应实时标注 tabindex="0" 状态')
  assert.ok(html.includes('data-roving-active'), '追踪条应实时标注 data-roving-active 状态')
  assert.ok(html.includes('<span>Key</span>'), '追踪条应展示 Key 列')
  assert.ok(html.includes('<span>Prev → Next</span>'), '追踪条应展示 Prev → Next 列')
  assert.ok(html.includes('<span>Orientation</span>'), '追踪条应展示 Orientation 列')
  assert.match(scripts, /const\s+MAX_ROVING_EVENTS\s*=\s*12\b/, '追踪条事件上限应严格为 12 条')
  assert.match(scripts, /rovingNavEvents\.length\s*>\s*MAX_ROVING_EVENTS/)
})

test('11. 包含 prefers-reduced-motion 降级声明与深浅色主题切换支持', () => {
  const reducedMatches = styles.match(/@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)/g) ?? []
  assert.ok(reducedMatches.length >= 13, `应为 12 个原语与全局滚动提供 prefers-reduced-motion 降级声明，当前仅 ${reducedMatches.length} 处`)
  assert.ok(styles.includes(':root.dark'), '应支持 :root.dark 深色语义 Token 切换')
  assert.ok(html.includes('id="themeToggleBtn"'), '应保留深浅色切换按钮')
  assert.ok(html.includes('id="motionToggleBtn"'), '应保留模拟减弱动态切换按钮')
})

test('12. 保留既有三大原语核心体验不回退', () => {
  assert.ok(html.includes('id="pressButtonStage"'), '保留 press 多形态按钮舞台')
  assert.ok(html.includes('id="pressCardStage"'), '保留 press 卡片级触感舞台')
  assert.ok(html.includes('data-sim-reduced="true"'), '保留 press 减弱动态并排对照槽')
  assert.ok(html.includes('id="demoTabsContainer"'), '保留 active-switch 水平 Tabs 舞台')
  assert.ok(html.includes('id="demoCapsuleContainer"'), '保留 active-switch 胶囊分段控制器')
  assert.ok(html.includes('id="trapModalDialog"') && html.includes('role="dialog"') && html.includes('aria-modal="true"'), '保留 focus-trap 模态对话框')
  assert.ok(html.includes('id="returnFocusBanner"'), '保留 focus-trap 安全还焦状态横幅')
})

test('13. 业务 CSS 遵循 100% 语义 Token 规范且无 Emoji / 硬编码色值', () => {
  // 剔除顶部 :root / :root.dark Token 定义块后再扫描业务区段
  const businessCss = styles
    .replace(/:root\s*\{[\s\S]*?\n\s*\}/, '')
    .replace(/:root\.dark\s*\{[\s\S]*?\n\s*\}/, '')
  const fakeHtml = `<style>\n${businessCss}\n</style>\n${html.slice(html.indexOf('<body>'))}`
  const report = {
    errors: [],
    warnings: [],
    uncovered: [],
    exemptions: [],
    error(rule, path, line, column, message) { this.errors.push({ rule, line, column, message }) },
    warn(rule, path, line, column, message) { this.warnings.push({ rule, line, column, message }) },
    uncover() {},
    exempt() {},
  }
  const ctx = { target: ROOT, registry: BUILTIN_REGISTRY, themeVars: new Set(), surface: null, approved: {} }
  scanSource(fakeHtml, 'playground-business-check.html', ctx, report)
  assert.doesNotMatch(businessCss, /#[\da-f]{3,8}\b|\b(?:rgba?|oklch)\s*\(/i)
  assert.doesNotMatch(html, /\sstyle\s*=/i)
  assert.deepEqual(report.errors, [], `业务样式/标记存在 Token 漂移违规: ${JSON.stringify(report.errors)}`)
  assert.deepEqual(report.warnings, [], `业务样式/标记存在告警: ${JSON.stringify(report.warnings)}`)
})

test('14. 内联脚本语法合法，可直接编译无语法错误', () => {
  assert.ok(scripts.trim().length > 0, '应包含内联脚本')
  assert.doesNotThrow(() => new Function(scripts), '内联脚本必须通过 JS 语法解析')
})

test('15. 通过 verify-invariants.mjs 确定性门禁（0 errors / 0 warnings）', () => {
  const result = verify({ target: ROOT, files: [PLAYGROUND_REL] })
  assert.equal(result.exitCode, 0, `verify-invariants 退出码应为 0，实际 ${result.exitCode}`)
  assert.equal(result.summary.errors, 0, `errors 应为 0: ${JSON.stringify(result.violations)}`)
  assert.equal(result.summary.warnings, 0, `warnings 应为 0: ${JSON.stringify(result.warnings)}`)
})

test('16. 内联 attachRovingTabindex 在 3×4 残行与动态 sync() 场景行为精确', () => {
  const start = scripts.indexOf('/** primitives/craft/roving-tabindex.mjs */')
  const end = scripts.indexOf('/* ========================================================================\n         2. Laboratory Event Logger')
  assert.ok(start > 0 && end > start, '应能定位内联 roving-tabindex 源码段')
  const rovingSnippet = scripts.slice(start, end)
  const attachRovingTabindex = new Function(`${rovingSnippet}\nreturn attachRovingTabindex;`)()

  class MockItem extends EventTarget {
    attrs = new Map()
    focusCount = 0
    getAttribute(name) { return this.attrs.get(name) ?? null }
    setAttribute(name, value) { this.attrs.set(name, String(value)) }
    removeAttribute(name) { this.attrs.delete(name) }
    matches() { return false }
    closest() { return null }
    checkVisibility() { return true }
    focus() { this.focusCount += 1; this.dispatchEvent(new Event('focus')) }
    key(key) {
      const ev = Object.assign(new Event('keydown', { cancelable: true }), { key })
      this.dispatchEvent(ev)
      return ev.defaultPrevented
    }
  }

  // 10 格 3×4 残行矩阵：第 3 列 (#2, #6) 同列回绕
  const items = Array.from({ length: 10 }, () => new MockItem())
  const container = { getRootNode: () => ({ activeElement: null }), querySelectorAll: () => items }
  const api = attachRovingTabindex(container, { orientation: 'grid', columns: 4, loop: true })
  api.focusIndex(2)
  assert.equal(items[2].getAttribute('tabindex'), '0')
  assert.ok(items[2].key('ArrowDown'))
  assert.equal(items[6].getAttribute('tabindex'), '0')
  assert.ok(items[6].key('ArrowDown'))
  assert.equal(items[2].getAttribute('tabindex'), '0', '3×4 残行第 3 列应同列回绕至 #2')

  // 动态新增节点 + sync() 后第 3 列延伸至 #10
  items.push(new MockItem())
  api.sync()
  assert.ok(items[2].key('ArrowUp'))
  assert.equal(items[10].getAttribute('tabindex'), '0', '新增节点并 sync() 后 #2 向上应回绕至 #10')
  api.destroy()
})

// ==========================================================================
// 第 5 原语 disclosure 专项测试（新增 10 个用例）
// ==========================================================================

function loadInlinedDisclosure() {
  const start = scripts.indexOf('/** primitives/craft/disclosure.mjs */')
  const end = scripts.indexOf('/* ========================================================================\n         2. Laboratory Event Logger')
  assert.ok(start > 0 && end > start, '应能定位内联 disclosure.mjs 源码段')
  const disclosureSnippet = scripts.slice(start, end)
  return new Function(`${disclosureSnippet}\nreturn { attachDisclosure, attachAccordion };`)()
}

function createMockDisclosureEnv() {
  const nodesById = new Map()
  const doc = {
    activeElement: null,
    listeners: [],
    getElementById: (id) => nodesById.get(id) ?? null,
    addEventListener(type, handler, capture = false) {
      this.listeners.push({ type, handler, capture: Boolean(capture) })
    },
    removeEventListener(type, handler, capture = false) {
      this.listeners = this.listeners.filter((l) => l.type !== type || l.handler !== handler || l.capture !== Boolean(capture))
    },
    dispatchEvent(event) {
      event.target ??= doc
      event.currentTarget = doc
      for (const l of [...this.listeners]) {
        if (l.type === event.type) l.handler(event)
      }
      return !event.defaultPrevented
    },
  }

  class MockEl {
    nodeType = 1
    isConnected = true
    disabled = false
    parentElement = null
    children = []
    listeners = []
    attrs = new Map()
    focusCount = 0
    constructor(tag = 'div', selectorTags = []) {
      this.tag = tag
      this.selectorTags = new Set([tag, ...selectorTags])
      this.ownerDocument = doc
    }
    append(...els) {
      for (const el of els) {
        el.parentElement = this
        this.children.push(el)
      }
    }
    addEventListener(type, handler, capture = false) {
      this.listeners.push({ type, handler, capture: Boolean(capture) })
    }
    removeEventListener(type, handler, capture = false) {
      this.listeners = this.listeners.filter((l) => l.type !== type || l.handler !== handler || l.capture !== Boolean(capture))
    }
    dispatchEvent(event) {
      event.target ??= this
      event.currentTarget = this
      for (const l of [...this.listeners]) {
        if (event.stopped) break
        if (l.type === event.type) l.handler(event)
      }
      return !event.defaultPrevented
    }
    getAttribute(name) { return this.attrs.has(name) ? this.attrs.get(name) : null }
    setAttribute(name, value) {
      if (name === 'id') {
        const prev = this.attrs.get('id')
        if (prev) nodesById.delete(prev)
        nodesById.set(String(value), this)
      }
      this.attrs.set(name, String(value))
    }
    removeAttribute(name) {
      if (name === 'id') {
        const prev = this.attrs.get('id')
        if (prev) nodesById.delete(prev)
      }
      this.attrs.delete(name)
    }
    hasAttribute(name) { return this.attrs.has(name) }
    matches(sel) {
      if (sel === ':disabled') return Boolean(this.disabled)
      return sel.split(',').map((s) => s.trim()).some((part) => {
        if (part.startsWith('[') && part.endsWith(']')) {
          const inner = part.slice(1, -1)
          if (inner.includes('=')) {
            const [k, v] = inner.split('=')
            return this.getAttribute(k) === v.replace(/^["']|["']$/g, '')
          }
          return this.hasAttribute(inner)
        }
        return this.selectorTags.has(part)
      })
    }
    closest(sel) {
      let cur = this
      while (cur) {
        if (cur.matches(sel)) return cur
        cur = cur.parentElement
      }
      return null
    }
    contains(other) {
      let cur = other
      while (cur) {
        if (cur === this) return true
        cur = cur.parentElement
      }
      return false
    }
    getRootNode() { return doc }
    checkVisibility() { return !this.hasAttribute('hidden') }
    focus() {
      this.focusCount += 1
      doc.activeElement = this
    }
    click() {
      this.dispatchEvent({ type: 'click', defaultPrevented: false, preventDefault() { this.defaultPrevented = true } })
    }
    querySelectorAll(sel) {
      const out = []
      const visit = (node) => {
        for (const child of node.children) {
          if (child.matches(sel)) out.push(child)
          visit(child)
        }
      }
      visit(this)
      return out
    }
  }

  return { doc, MockEl }
}

test('17. 涵盖第 5 原语 disclosure 完整样式契约（与 primitives/craft/disclosure.css 严格对齐）', () => {
  const disclosureCss = readFileSync(join(ROOT, 'primitives/craft/disclosure.css'), 'utf8')
  assert.ok(disclosureCss.includes('[data-disclosure-state="closed"][hidden]'))
  assert.ok(styles.includes('[data-disclosure-state="closed"][hidden]'))
  assert.ok(styles.includes(':where([data-disclosure-state="open"])'))
  assert.ok(styles.includes('@starting-style'))
  assert.match(styles, /\[data-craft-disclosure\]:focus-visible\s*\{[\s\S]*?outline:\s*calc\(var\(--density-unit\)\s*\/\s*2\)\s+solid\s+var\(--ring\)/)
  assert.match(styles, /:root\[data-reduced-motion="true"\]\s*:where\(\[data-disclosure-state="open"\]\)\s*\{[\s\S]*?transition:\s*none/)
})

test('18. 涵盖独立披露浮层（Disclosure Popover）与 closeOnEscape / closeOnOutsideClick 实时开关', () => {
  for (const id of [
    'disclosureStagePopover',
    'disclosureEscapeToggle',
    'disclosureOutsideToggle',
    'disclosurePopoverOpenBtn',
    'disclosurePopoverCloseBtn',
    'disclosurePopoverToggleBtn',
    'disclosurePopoverTrigger',
    'disclosurePopoverPanel',
    'disclosurePopoverInput',
  ]) {
    assert.ok(html.includes(`id="${id}"`), `独立披露浮层应包含元素 #${id}`)
  }
  assert.match(scripts, /closeOnEscape:\s*popoverCloseOnEscape/)
  assert.match(scripts, /closeOnOutsideClick:\s*popoverCloseOnOutsideClick/)
})

test('19. 涵盖独立披露浮层触发器与面板焦点 / 状态联动展示区', () => {
  for (const id of [
    'disclosurePopoverFocusCard',
    'popoverKvExpanded',
    'popoverKvControls',
    'popoverKvState',
    'popoverKvHidden',
    'popoverKvFocus',
  ]) {
    assert.ok(html.includes(`id="${id}"`), `浮层焦点联动面板应包含 #${id}`)
  }
  assert.ok(html.includes('aria-controls="disclosurePopoverPanel"'), '浮层触发器应声明 aria-controls')
})

test('20. 涵盖多项手风琴（Accordion）single / multiple 实时切换、动态禁用、增删项 + sync() 与 closeAll()', () => {
  for (const id of [
    'disclosureStageAccordion',
    'accordionModeSingleBtn',
    'accordionModeMultipleBtn',
    'accordionToggleDisabledBtn',
    'accordionDisableTarget',
    'accordionAddItemBtn',
    'accordionRemoveItemBtn',
    'accordionSyncBtn',
    'accordionCloseAllBtn',
    'demoAccordionContainer',
  ]) {
    assert.ok(html.includes(`id="${id}"`), `手风琴舞台应包含交互控件 #${id}`)
  }
  assert.ok(html.includes('data-accordion-mode="single"'), '手风琴容器应标注当前模式')
  assert.ok(html.includes('data-accordion-trigger'), '手风琴应使用标准 data-accordion-trigger 属性')
  assert.ok(html.includes('data-accordion-panel'), '手风琴应使用标准 data-accordion-panel 属性')
  assert.match(scripts, /single:\s*accordionSingleMode/)
  assert.match(scripts, /accordionApi\.sync\(\)/)
  assert.match(scripts, /accordionApi\.closeAll\(\)/)
})

test('21. 涵盖实时 ARIA 与切换事件监视器（aria-expanded / aria-controls / data-disclosure-state）', () => {
  for (const id of [
    'disclosureInspector',
    'disclosureEventCountPill',
    'disclosureClearLogBtn',
    'disclosureAriaTable',
    'disclosureAriaRows',
    'disclosureEventLogList',
  ]) {
    assert.ok(html.includes(`id="${id}"`), `实时监视器应包含元素 #${id}`)
  }
  assert.ok(html.includes('<th>aria-expanded</th>'), '监视器表头应包含 aria-expanded 列')
  assert.ok(html.includes('<th>aria-controls</th>'), '监视器表头应包含 aria-controls 列')
  assert.ok(html.includes('<th>data-disclosure-state</th>'), '监视器表头应包含 data-disclosure-state 列')
  assert.match(scripts, /const\s+MAX_DISCLOSURE_EVENTS\s*=\s*12\b/, 'disclosure 事件流上限应为 12 条')
})

test('22. 内联 attachDisclosure 运行时：同步 aria-expanded / aria-controls / data-disclosure-state 与还焦保护', () => {
  const { attachDisclosure } = loadInlinedDisclosure()
  const { doc, MockEl } = createMockDisclosureEnv()

  const trigger = new MockEl('button')
  const panel = new MockEl('div')
  const innerInput = new MockEl('input')
  panel.append(innerInput)

  const events = []
  const api = attachDisclosure(trigger, panel, { onToggle: (open) => events.push(open) })

  assert.equal(trigger.getAttribute('aria-expanded'), 'false')
  assert.ok(trigger.getAttribute('aria-controls'), '挂载时应自动分配面板 ID 并写入 aria-controls')
  assert.equal(trigger.getAttribute('aria-controls'), panel.getAttribute('id'))
  assert.equal(panel.getAttribute('data-disclosure-state'), 'closed')
  assert.equal(panel.hasAttribute('hidden'), true)

  api.open()
  assert.equal(api.isOpen(), true)
  assert.equal(trigger.getAttribute('aria-expanded'), 'true')
  assert.equal(panel.getAttribute('data-disclosure-state'), 'open')
  assert.equal(panel.hasAttribute('hidden'), false)

  // 面板内聚焦后收起，焦点必须自动安全归还至触发器
  innerInput.focus()
  assert.equal(doc.activeElement, innerInput)
  api.close()
  assert.equal(api.isOpen(), false)
  assert.equal(doc.activeElement, trigger, '面板收起时焦点应归还给触发器')
  assert.equal(panel.getAttribute('data-disclosure-state'), 'closed')
  assert.equal(panel.hasAttribute('hidden'), true)
  assert.deepEqual(events, [true, false])

  // 禁用态忽略 open()
  trigger.disabled = true
  api.open()
  assert.equal(api.isOpen(), false, '触发器禁用时应忽略 open()')
  api.destroy()
})

test('23. 内联 attachDisclosure 运行时：closeOnEscape 与 closeOnOutsideClick 及 destroy() 快照还原', () => {
  const { attachDisclosure } = loadInlinedDisclosure()
  const { doc, MockEl } = createMockDisclosureEnv()

  const trigger = new MockEl('button')
  const panel = new MockEl('div')
  const outsideNode = new MockEl('div')
  const api = attachDisclosure(trigger, panel, {
    defaultOpen: true,
    closeOnEscape: true,
    closeOnOutsideClick: true,
  })

  assert.equal(api.isOpen(), true)
  assert.equal(panel.getAttribute('data-disclosure-state'), 'open')

  // Escape 收起
  const escEv = { type: 'keydown', key: 'Escape', defaultPrevented: false, preventDefault() { this.defaultPrevented = true } }
  doc.dispatchEvent(escEv)
  assert.equal(escEv.defaultPrevented, true)
  assert.equal(api.isOpen(), false, 'closeOnEscape=true 时按 Escape 应收起')

  // 重新展开后点击外部收起
  api.open()
  assert.equal(api.isOpen(), true)
  const outEv = {
    type: 'pointerdown',
    defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true },
    composedPath: () => [outsideNode, doc],
  }
  doc.dispatchEvent(outEv)
  assert.equal(api.isOpen(), false, 'closeOnOutsideClick=true 时点击外部应收起')

  // destroy() 还原宿主属性
  api.destroy()
  assert.equal(trigger.getAttribute('aria-expanded'), null)
  assert.equal(trigger.getAttribute('aria-controls'), null)
  assert.equal(panel.getAttribute('data-disclosure-state'), null)
})

test('24. 内联 attachAccordion 运行时：single 互斥单开与 multiple 多开模式精确切换', () => {
  const { attachAccordion } = loadInlinedDisclosure()
  const { MockEl } = createMockDisclosureEnv()

  function buildAccordionDOM() {
    const container = new MockEl('div')
    const triggers = []
    const panels = []
    for (let i = 0; i < 3; i += 1) {
      const t = new MockEl('button')
      t.setAttribute('data-accordion-trigger', '')
      t.setAttribute('aria-controls', `p-${i}`)
      if (i === 0) t.setAttribute('aria-expanded', 'true')
      const p = new MockEl('div')
      p.setAttribute('data-accordion-panel', '')
      p.setAttribute('id', `p-${i}`)
      container.append(t, p)
      triggers.push(t)
      panels.push(p)
    }
    return { container, triggers, panels }
  }

  // single 模式：展开 #1 自动收起 #0
  const s = buildAccordionDOM()
  const singleLog = []
  const singleAcc = attachAccordion(s.container, {
    single: true,
    onToggle: (open, index) => singleLog.push([open, index]),
  })
  assert.equal(s.triggers[0].getAttribute('aria-expanded'), 'true')
  assert.equal(s.panels[0].getAttribute('data-disclosure-state'), 'open')
  singleAcc.open(1)
  assert.equal(s.triggers[0].getAttribute('aria-expanded'), 'false', 'single 模式下展开 #1 应互斥收起 #0')
  assert.equal(s.panels[0].getAttribute('data-disclosure-state'), 'closed')
  assert.equal(s.triggers[1].getAttribute('aria-expanded'), 'true')
  assert.equal(s.panels[1].getAttribute('data-disclosure-state'), 'open')
  assert.deepEqual(singleLog, [[false, 0], [true, 1]])
  singleAcc.destroy()

  // multiple 模式：同时展开 #0 与 #2
  const m = buildAccordionDOM()
  const multiAcc = attachAccordion(m.container, { single: false })
  multiAcc.open(2)
  assert.equal(m.triggers[0].getAttribute('aria-expanded'), 'true', 'multiple 模式应保留 #0 展开')
  assert.equal(m.triggers[2].getAttribute('aria-expanded'), 'true', 'multiple 模式应同时展开 #2')
  assert.equal(m.panels[0].getAttribute('data-disclosure-state'), 'open')
  assert.equal(m.panels[2].getAttribute('data-disclosure-state'), 'open')
  multiAcc.destroy()
})

test('25. 内联 attachAccordion 运行时：ArrowUp/ArrowDown/Home/End 键盘导航跳过禁用项与 closeAll()', () => {
  const { attachAccordion } = loadInlinedDisclosure()
  const { doc, MockEl } = createMockDisclosureEnv()

  const container = new MockEl('div')
  const triggers = []
  for (let i = 0; i < 4; i += 1) {
    const t = new MockEl('button')
    t.setAttribute('data-accordion-trigger', '')
    const p = new MockEl('div')
    p.setAttribute('data-accordion-panel', '')
    container.append(t, p)
    triggers.push(t)
  }
  triggers[1].disabled = true

  const acc = attachAccordion(container, { single: false })
  acc.open(0)
  acc.open(2)

  const keyEv = (key) => ({ type: 'keydown', key, defaultPrevented: false, preventDefault() { this.defaultPrevented = true } })

  // 从 #0 按 ArrowDown 应跳过禁用的 #1 直达 #2
  triggers[0].focus()
  triggers[0].dispatchEvent(keyEv('ArrowDown'))
  assert.equal(doc.activeElement, triggers[2], 'ArrowDown 应自动跳过禁用项 #1')

  // End 跳至末项 #3，Home 跳回首项 #0，ArrowUp 回绕至 #3
  triggers[2].dispatchEvent(keyEv('End'))
  assert.equal(doc.activeElement, triggers[3])
  triggers[3].dispatchEvent(keyEv('Home'))
  assert.equal(doc.activeElement, triggers[0])
  triggers[0].dispatchEvent(keyEv('ArrowUp'))
  assert.equal(doc.activeElement, triggers[3])

  // closeAll() 收起全部展开项
  acc.closeAll()
  assert.equal(triggers[0].getAttribute('aria-expanded'), 'false')
  assert.equal(triggers[2].getAttribute('aria-expanded'), 'false')
  acc.destroy()
})

test('26. 内联 attachAccordion 运行时：动态增删项后调用 sync() 保持已有展开状态并自动配对新面板', () => {
  const { attachAccordion } = loadInlinedDisclosure()
  const { MockEl } = createMockDisclosureEnv()

  const container = new MockEl('div')
  const t0 = new MockEl('button')
  t0.setAttribute('data-accordion-trigger', '')
  t0.setAttribute('aria-expanded', 'true')
  const p0 = new MockEl('div')
  p0.setAttribute('data-accordion-panel', '')
  container.append(t0, p0)

  const acc = attachAccordion(container, { single: false })
  assert.equal(t0.getAttribute('aria-expanded'), 'true')

  // 动态新增不带 id / aria-controls 的第 2 项并 sync()
  const t1 = new MockEl('button')
  t1.setAttribute('data-accordion-trigger', '')
  const p1 = new MockEl('div')
  p1.setAttribute('data-accordion-panel', '')
  container.append(t1, p1)
  acc.sync()

  assert.equal(t0.getAttribute('aria-expanded'), 'true', 'sync() 不应重置已有项的展开状态')
  assert.ok(p1.getAttribute('id'), 'sync() 应为新增面板自动分配唯一 ID')
  assert.equal(t1.getAttribute('aria-controls'), p1.getAttribute('id'), 'sync() 应自动绑定新触发器 aria-controls')
  assert.equal(p1.getAttribute('data-disclosure-state'), 'closed')

  acc.open(1)
  assert.equal(t1.getAttribute('aria-expanded'), 'true')
  assert.equal(p1.getAttribute('data-disclosure-state'), 'open')

  // 动态删除末项后 sync() 不报错且首项完好
  container.children.splice(2, 2)
  acc.sync()
  assert.equal(t0.getAttribute('aria-expanded'), 'true')
  assert.equal(p0.getAttribute('data-disclosure-state'), 'open')
  acc.destroy()
})

// ==========================================================================
// 第 6 原语 toast-queue 专项测试（新增 12 个用例）
// ==========================================================================

function loadInlinedToastQueue() {
  const start = scripts.indexOf('/** primitives/craft/toast-queue.mjs */')
  const end = scripts.indexOf('/* ========================================================================\n         2. Laboratory Event Logger')
  assert.ok(start > 0 && end > start, '应能定位内联 toast-queue.mjs 源码段')
  const toastSnippet = scripts.slice(start, end)
  return new Function(`${toastSnippet}\nreturn createToastQueue;`)()
}

function createFakeClock() {
  let now = 0
  let nextHandle = 1
  const timers = new Map()
  return {
    clock: {
      now: () => now,
      setTimeout(callback, ms) {
        const handle = nextHandle++
        timers.set(handle, { callback, due: now + Math.max(0, ms) })
        return handle
      },
      clearTimeout(handle) {
        timers.delete(handle)
      },
    },
    advance(ms) {
      const target = now + ms
      while (true) {
        let earliestHandle = null
        let earliestDue = Infinity
        for (const [handle, entry] of timers.entries()) {
          if (entry.due <= target && entry.due < earliestDue) {
            earliestDue = entry.due
            earliestHandle = handle
          }
        }
        if (earliestHandle === null) break
        const entry = timers.get(earliestHandle)
        timers.delete(earliestHandle)
        now = entry.due
        entry.callback()
      }
      now = target
    },
    pendingCount: () => timers.size,
  }
}

function createMockToastEnv() {
  const docListeners = []
  const doc = {
    createElement(tag) {
      return new MockToastEl(tag)
    },
    addEventListener(type, handler) {
      docListeners.push({ type, handler })
    },
    removeEventListener(type, handler) {
      for (let i = docListeners.length - 1; i >= 0; i -= 1) {
        if (docListeners[i].type === type && docListeners[i].handler === handler) {
          docListeners.splice(i, 1)
        }
      }
    },
    dispatchEvent(event) {
      for (const l of [...docListeners]) {
        if (l.type === event.type) l.handler(event)
      }
      return !event.defaultPrevented
    },
    listenerCount(type) {
      return docListeners.filter((l) => !type || l.type === type).length
    },
  }

  class MockToastEl {
    nodeType = 1
    parentElement = null
    children = []
    attrs = new Map()
    listeners = []
    textContent = ''
    constructor(tag = 'div') {
      this.tagName = tag.toUpperCase()
      this.ownerDocument = doc
    }
    appendChild(child) {
      child.parentElement = this
      this.children.push(child)
      return child
    }
    remove() {
      if (!this.parentElement) return
      const idx = this.parentElement.children.indexOf(this)
      if (idx >= 0) this.parentElement.children.splice(idx, 1)
      this.parentElement = null
    }
    setAttribute(name, value) { this.attrs.set(name, String(value)) }
    getAttribute(name) { return this.attrs.has(name) ? this.attrs.get(name) : null }
    hasAttribute(name) { return this.attrs.has(name) }
    addEventListener(type, handler) { this.listeners.push({ type, handler }) }
    removeEventListener(type, handler) {
      this.listeners = this.listeners.filter((l) => l.type !== type || l.handler !== handler)
    }
    dispatchEvent(event) {
      event.target ??= this
      for (const l of [...this.listeners]) {
        if (l.type === event.type) l.handler(event)
      }
      return !event.defaultPrevented
    }
    contains(other) {
      let cur = other
      while (cur) {
        if (cur === this) return true
        cur = cur.parentElement
      }
      return false
    }
    find(pred) {
      for (const child of this.children) {
        if (pred(child)) return child
        const nested = child.find(pred)
        if (nested) return nested
      }
      return null
    }
  }

  return { doc, container: new MockToastEl('div'), MockToastEl }
}

test('27. 涵盖第 6 原语 toast-queue 完整样式契约（与 primitives/craft/toast-queue.css 严格对齐）', () => {
  const toastCss = readFileSync(join(ROOT, 'primitives/craft/toast-queue.css'), 'utf8')
  for (const token of [
    '[data-craft-toast]',
    'border-inline-start: var(--density-unit) solid var(--info)',
    '[data-craft-toast][data-tone="success"]',
    '[data-craft-toast][data-tone="warning"]',
    '[data-craft-toast][data-tone="error"]',
    '[data-craft-toast] > [aria-live]',
    '[data-craft-toast] > [data-toast-action]',
    '[data-craft-toast] > button:focus-visible',
  ]) {
    assert.ok(toastCss.includes(token), `源样式 toast-queue.css 应包含 ${token}`)
    assert.ok(styles.includes(token), `实验室样式表应完整内联 ${token}`)
  }
  assert.match(styles, /@starting-style\s*\{\s*\[data-craft-toast\]\s*\{\s*opacity:\s*0;\s*\}\s*\}/)
  assert.match(styles, /:root\[data-reduced-motion="true"\]\s*\[data-craft-toast\]\s*\{[\s\S]*?transition:\s*none/)
})

test('28. 涵盖 toast-queue 触发面板：四类 tone、批量推送 5 条、常驻通知与 Undo Action', () => {
  for (const id of [
    'toastTriggerPanel',
    'toastPushInfoBtn',
    'toastPushSuccessBtn',
    'toastPushWarningBtn',
    'toastPushErrorBtn',
    'toastBatchPushBtn',
    'toastStickyPushBtn',
    'toastUndoPushBtn',
  ]) {
    assert.ok(html.includes(`id="${id}"`), `触发面板应包含控件 #${id}`)
  }
  for (const tone of ['info', 'success', 'warning', 'error']) {
    assert.ok(html.includes(`data-toast-trigger="${tone}"`), `触发面板应包含 tone="${tone}" 触发按钮`)
  }
  assert.ok(html.includes('批量推送 5 条'), '应包含批量推送 5 条排队补位测试按钮')
  assert.ok(html.includes('duration=0'), '应包含常驻通知（duration=0）测试按钮')
  assert.ok(html.includes('Undo Action'), '应包含带 Undo Action 按钮的通知触发项')
})

test('29. 涵盖 toast-queue 参数配置与全局队列控制条（maxVisible 1–5 / defaultDuration / 开关 / pause / resume / dismissAll）', () => {
  for (const id of [
    'toastControlPanel',
    'toastMaxVisibleInput',
    'toastDurationSelect',
    'toastPauseHoverToggle',
    'toastPauseFocusToggle',
    'toastEscapeToggle',
    'toastGlobalPauseBtn',
    'toastGlobalResumeBtn',
    'toastDismissAllBtn',
    'toastQueueViewport',
  ]) {
    assert.ok(html.includes(`id="${id}"`), `参数与全局控制区应包含控件 #${id}`)
  }
  assert.match(html, /id="toastMaxVisibleInput"[\s\S]*?min="1"[\s\S]*?max="5"/, 'maxVisible 调节范围应为 1–5')
  assert.ok(html.includes('pauseOnHover'), '应提供 pauseOnHover 开关')
  assert.ok(html.includes('pauseOnFocus'), '应提供 pauseOnFocus 开关')
  assert.ok(html.includes('closeOnEscape'), '应提供 closeOnEscape 开关')
  assert.match(scripts, /toastQueueApi\.pause\(\)/)
  assert.match(scripts, /toastQueueApi\.resume\(\)/)
  assert.match(scripts, /toastQueueApi\.dismissAll\(\)/)
})

test('30. 涵盖实时队列与无障碍双播报区监视器（visible vs waiting / role="status" / role="alert" / aria-live / 事件时间线）', () => {
  for (const id of [
    'toastMonitor',
    'toastLivePoliteCard',
    'toastLiveAssertiveCard',
    'toastPoliteCount',
    'toastAssertiveCount',
    'toastVisibleList',
    'toastWaitingList',
    'toastEventLogList',
    'toastClearLogBtn',
  ]) {
    assert.ok(html.includes(`id="${id}"`), `监视器应包含元素 #${id}`)
  }
  assert.ok(html.includes('role="status"'), '监视器应展示 role="status" 播报区状态')
  assert.ok(html.includes('aria-live="polite"'), '监视器应展示 aria-live="polite" 播报区状态')
  assert.ok(html.includes('role="alert"'), '监视器应展示 role="alert" 播报区状态')
  assert.ok(html.includes('aria-live="assertive"'), '监视器应展示 aria-live="assertive" 播报区状态')
  assert.match(scripts, /const\s+MAX_TOAST_EVENTS\s*=\s*12\b/, '事件时间线上限应为 12 条')
  assert.match(scripts, /new MutationObserver/, '应通过 MutationObserver 实时捕获自动到期与排队补位')
})

test('31. 内联 createToastQueue 运行时：四类 tone 精确映射 role="status"/polite 与 role="alert"/assertive', () => {
  const createToastQueue = loadInlinedToastQueue()
  const { container } = createMockToastEnv()
  const { clock } = createFakeClock()
  const queue = createToastQueue(container, { maxVisible: 4, defaultDuration: 0, clock })

  const cases = [
    { tone: 'info', role: 'status', live: 'polite' },
    { tone: 'success', role: 'status', live: 'polite' },
    { tone: 'warning', role: 'alert', live: 'assertive' },
    { tone: 'error', role: 'alert', live: 'assertive' },
  ]
  for (const c of cases) {
    queue.push({ title: `标题-${c.tone}`, description: `说明-${c.tone}`, tone: c.tone })
  }

  assert.equal(container.children.length, 4)
  cases.forEach((c, idx) => {
    const toastNode = container.children[idx]
    assert.equal(toastNode.getAttribute('data-tone'), c.tone)
    const liveRegion = toastNode.children[0]
    assert.equal(liveRegion.getAttribute('role'), c.role, `${c.tone} 应映射 role="${c.role}"`)
    assert.equal(liveRegion.getAttribute('aria-live'), c.live, `${c.tone} 应映射 aria-live="${c.live}"`)
    assert.equal(liveRegion.getAttribute('aria-atomic'), 'true')
    const closeBtn = toastNode.find((el) => el.hasAttribute('data-toast-close'))
    assert.ok(closeBtn, '应挂载原生关闭按钮')
    assert.equal(liveRegion.contains(closeBtn), false, '交互按钮须置于播报区之外')
  })
  queue.destroy()
})

test('32. 内联 createToastQueue 运行时：maxVisible 限制可见数，排队项在可见项关闭后自动补位并开始计时', () => {
  const createToastQueue = loadInlinedToastQueue()
  const { container } = createMockToastEnv()
  const { clock, advance } = createFakeClock()
  const queue = createToastQueue(container, { maxVisible: 2, defaultDuration: 2000, clock })

  const ids = []
  for (let i = 1; i <= 5; i += 1) {
    ids.push(queue.push({ title: `批次 #${i}`, tone: 'info' }))
  }

  let snap = queue.getQueue()
  assert.equal(snap.length, 5)
  assert.deepEqual(snap.map((x) => x.visible), [true, true, false, false, false])
  assert.equal(container.children.length, 2)

  // 推进 1000ms，前 2 条仍存活，等待项尚未开始计时
  advance(1000)
  assert.equal(container.children.length, 2)

  // 手动关闭第 1 条后，第 3 条立即补位成为可见项
  queue.dismiss(ids[0])
  snap = queue.getQueue()
  assert.equal(snap.length, 4)
  assert.deepEqual(snap.map((x) => x.id), ids.slice(1))
  assert.deepEqual(snap.map((x) => x.visible), [true, true, false, false])
  assert.equal(container.children.length, 2)

  // 再推进 1000ms：第 2 条到期关闭并触发第 4 条补位，而第 3 条仅消耗了 1000ms 仍在展示
  advance(1000)
  snap = queue.getQueue()
  assert.deepEqual(snap.map((x) => x.id), ids.slice(2))
  assert.deepEqual(snap.map((x) => x.visible), [true, true, false])
  queue.destroy()
})

test('33. 内联 createToastQueue 运行时：duration=0 常驻通知不启动定时器且永不自动关闭', () => {
  const createToastQueue = loadInlinedToastQueue()
  const { container } = createMockToastEnv()
  const { clock, advance, pendingCount } = createFakeClock()
  const queue = createToastQueue(container, { maxVisible: 3, defaultDuration: 2000, clock })

  const stickyId = queue.push({ title: '常驻提醒', tone: 'warning', duration: 0 })
  assert.equal(pendingCount(), 0, 'duration=0 不应创建定时器')
  advance(60_000)
  assert.equal(queue.getQueue().length, 1, '经过 60 秒常驻通知仍须保留')
  assert.equal(queue.getQueue()[0].id, stickyId)

  queue.dismiss(stickyId)
  assert.equal(queue.getQueue().length, 0)
  queue.destroy()
})

test('34. 内联 createToastQueue 运行时：Undo Action 点击触发回调并自动关闭（含异常安全 finally）', () => {
  const createToastQueue = loadInlinedToastQueue()
  const { container } = createMockToastEnv()
  const { clock } = createFakeClock()
  const queue = createToastQueue(container, { maxVisible: 3, defaultDuration: 5000, clock })

  const called = []
  const id = queue.push({
    title: '草稿已归档',
    tone: 'info',
    action: {
      label: '撤销 Undo',
      onClick(toastId) { called.push(toastId) },
    },
  })

  const actionBtn = container.children[0].find((el) => el.hasAttribute('data-toast-action'))
  assert.ok(actionBtn, '应渲染 data-toast-action 按钮')
  assert.equal(actionBtn.textContent, '撤销 Undo')
  actionBtn.dispatchEvent({ type: 'click' })
  assert.deepEqual(called, [id])
  assert.equal(queue.getQueue().length, 0, '点击 Action 后应立即关闭该通知')

  // 回调抛错时仍须可靠关闭通知
  queue.push({
    title: '异常动作',
    action: { label: '重试', onClick() { throw new Error('boom') } },
  })
  const errBtn = container.children[0].find((el) => el.hasAttribute('data-toast-action'))
  assert.throws(() => errBtn.dispatchEvent({ type: 'click' }), /boom/)
  assert.equal(queue.getQueue().length, 0, 'Action 回调抛错后仍须关闭通知')
  queue.destroy()
})

test('35. 内联 createToastQueue 运行时：pauseOnHover 单条悬停暂停计时并忽略 touch 指针', () => {
  const createToastQueue = loadInlinedToastQueue()
  const { container } = createMockToastEnv()
  const { clock, advance } = createFakeClock()
  const queue = createToastQueue(container, { maxVisible: 2, defaultDuration: 2000, pauseOnHover: true, clock })

  queue.push({ title: '第一条', tone: 'info' })
  queue.push({ title: '第二条', tone: 'success' })
  const firstNode = container.children[0]

  // 推进 800ms 后悬停第一条：第一条冻结剩余 1200ms，第二条继续倒计时
  advance(800)
  firstNode.dispatchEvent({ type: 'pointerenter', pointerType: 'mouse' })
  advance(1500)
  assert.equal(queue.getQueue().length, 1, '第二条应到期关闭，第一条因悬停继续保留')
  assert.equal(queue.getQueue()[0].title, '第一条')

  // 触控事件 pointerleave 不应误触发恢复
  firstNode.dispatchEvent({ type: 'pointerleave', pointerType: 'touch' })
  advance(2000)
  assert.equal(queue.getQueue().length, 1, 'touch 指针事件应被忽略')

  // 鼠标离开后按剩余 1200ms 续计时
  firstNode.dispatchEvent({ type: 'pointerleave', pointerType: 'mouse' })
  advance(1199)
  assert.equal(queue.getQueue().length, 1)
  advance(1)
  assert.equal(queue.getQueue().length, 0)
  queue.destroy()
})

test('36. 内联 createToastQueue 运行时：pauseOnFocus 焦点进出暂停与恢复剩余倒计时', () => {
  const createToastQueue = loadInlinedToastQueue()
  const { container } = createMockToastEnv()
  const { clock, advance } = createFakeClock()
  const queue = createToastQueue(container, { maxVisible: 2, defaultDuration: 2000, pauseOnFocus: true, clock })

  queue.push({ title: '可聚焦通知', tone: 'info' })
  const node = container.children[0]
  const closeBtn = node.find((el) => el.hasAttribute('data-toast-close'))

  advance(500)
  node.dispatchEvent({ type: 'focusin' })
  advance(5000)
  assert.equal(queue.getQueue().length, 1, '聚焦期间应暂停倒计时')

  // 焦点仍在通知内部切换不应恢复计时
  node.dispatchEvent({ type: 'focusout', relatedTarget: closeBtn })
  advance(2000)
  assert.equal(queue.getQueue().length, 1)

  // 焦点移出通知后按剩余 1500ms 续计时
  node.dispatchEvent({ type: 'focusout', relatedTarget: null })
  advance(1499)
  assert.equal(queue.getQueue().length, 1)
  advance(1)
  assert.equal(queue.getQueue().length, 0)
  queue.destroy()
})

test('37. 内联 createToastQueue 运行时：全局 pause() / resume() 与 dismissAll() 行为精确', () => {
  const createToastQueue = loadInlinedToastQueue()
  const { container } = createMockToastEnv()
  const { clock, advance, pendingCount } = createFakeClock()
  const queue = createToastQueue(container, { maxVisible: 2, defaultDuration: 2000, clock })

  queue.push({ title: 'A' })
  queue.push({ title: 'B' })
  queue.push({ title: 'C' })

  advance(1200)
  queue.pause()
  assert.equal(pendingCount(), 0, 'pause() 后所有可见项定时器应停止')
  advance(10_000)
  assert.equal(queue.getQueue().length, 3, '全局暂停期间不应有通知过期')

  queue.resume()
  advance(799)
  assert.equal(queue.getQueue().length, 3, 'resume() 后应从剩余 800ms 续计时')

  queue.dismissAll()
  assert.equal(queue.getQueue().length, 0, 'dismissAll() 应清空全部可见与等待项')
  assert.equal(container.children.length, 0)
  assert.equal(pendingCount(), 0)
  queue.destroy()
})

test('38. 内联 createToastQueue 运行时：closeOnEscape 关闭最晚可见项、自动补位并清理监听，destroy() 后拒绝新推入', () => {
  const createToastQueue = loadInlinedToastQueue()
  const { doc, container } = createMockToastEnv()
  const { clock } = createFakeClock()
  const queue = createToastQueue(container, { maxVisible: 2, defaultDuration: 0, closeOnEscape: true, clock })

  const id1 = queue.push({ title: '最早可见' })
  const id2 = queue.push({ title: '最晚可见' })
  const id3 = queue.push({ title: '等待排队' })
  assert.equal(doc.listenerCount('keydown'), 1)

  const esc = { type: 'keydown', key: 'Escape', defaultPrevented: false, preventDefault() { this.defaultPrevented = true } }
  doc.dispatchEvent(esc)
  assert.equal(esc.defaultPrevented, true)
  // 应关闭最晚一条可见项 id2，且 id3 自动补位
  assert.deepEqual(queue.getQueue().map((x) => x.id), [id1, id3])
  assert.deepEqual(queue.getQueue().map((x) => x.visible), [true, true])

  // 连续按 Escape 清空后应移除 document 监听
  doc.dispatchEvent({ type: 'keydown', key: 'Escape', defaultPrevented: false, preventDefault() { this.defaultPrevented = true } })
  doc.dispatchEvent({ type: 'keydown', key: 'Escape', defaultPrevented: false, preventDefault() { this.defaultPrevented = true } })
  assert.equal(queue.getQueue().length, 0)
  assert.equal(doc.listenerCount('keydown'), 0, '队列为空后应移除 keydown 监听')

  queue.destroy()
  assert.equal(queue.push({ title: '销毁后推入' }), null, 'destroy() 后 push() 应返回 null')
})

// ==========================================================================
// 第 7 原语 tooltip 专项测试（新增 12 个用例）
// ==========================================================================

function loadInlinedTooltip() {
  const start = scripts.indexOf('/** primitives/craft/tooltip.mjs */')
  const end = scripts.indexOf('/* ========================================================================\n         2. Laboratory Event Logger')
  assert.ok(start > 0 && end > start, '应能定位内联 tooltip.mjs 源码段')
  const tooltipSnippet = scripts.slice(start, end)
  return new Function(`${tooltipSnippet}\nreturn attachTooltip;`)()
}

function createMockTooltipEnv(options = {}, triggerAttrs = {}, tipAttrs = {}) {
  const attachTooltip = loadInlinedTooltip()
  const { clock, advance, pendingCount } = createFakeClock()

  class MockTipEl {
    nodeType = 1
    listeners = []
    constructor(doc, attrs = {}) {
      this.ownerDocument = doc
      this.attrs = new Map(Object.entries(attrs))
    }
    getAttribute(key) { return this.attrs.has(key) ? this.attrs.get(key) : null }
    setAttribute(key, value) { this.attrs.set(key, String(value)) }
    removeAttribute(key) { this.attrs.delete(key) }
    hasAttribute(key) { return this.attrs.has(key) }
    contains(node) { return node === this || node?.parent === this }
    addEventListener(type, fn) { this.listeners.push({ type, fn }) }
    removeEventListener(type, fn) {
      this.listeners = this.listeners.filter((entry) => entry.type !== type || entry.fn !== fn)
    }
    fire(type, props = {}) {
      const event = {
        type,
        target: this,
        defaultPrevented: false,
        preventDefault() { this.defaultPrevented = true },
        ...props,
      }
      for (const entry of [...this.listeners]) {
        if (entry.type === type) entry.fn(event)
      }
      return event
    }
    focus() {
      this.ownerDocument.activeElement = this
      this.fire('focus')
    }
    blur() {
      this.ownerDocument.activeElement = null
      this.fire('blur')
    }
  }

  const doc = new MockTipEl(null)
  doc.nodeType = 9
  doc.activeElement = null
  const trigger = new MockTipEl(doc, triggerAttrs)
  const tip = new MockTipEl(doc, tipAttrs)
  const api = attachTooltip(trigger, tip, { clock, ...options })

  function assertState(open) {
    assert.equal(api.isOpen(), open)
    assert.equal(tip.getAttribute('data-tooltip-state'), open ? 'open' : 'closed')
    assert.equal(tip.hasAttribute('hidden'), !open)
  }

  return { doc, trigger, tip, api, clock, advance, pendingCount, assertState, MockTipEl, attachTooltip }
}

test('39. 涵盖第 7 原语 tooltip 完整样式契约（与 primitives/craft/tooltip.css 严格对齐）', () => {
  const tooltipCss = readFileSync(join(ROOT, 'primitives/craft/tooltip.css'), 'utf8')
  for (const token of [
    '[role="tooltip"][data-tooltip-state]',
    '[data-tooltip-state="closed"]',
    '[data-tooltip-state="open"]::before',
    '[data-tooltip-placement="top"]',
    '[data-tooltip-placement="bottom"]',
    '[data-tooltip-placement="left"]',
    '[data-tooltip-placement="right"]',
  ]) {
    assert.ok(tooltipCss.includes(token), `源样式 tooltip.css 应包含 ${token}`)
    assert.ok(styles.includes(token), `实验室样式表应完整内联 ${token}`)
  }
  assert.match(styles, /@starting-style\s*\{\s*\[data-tooltip-state="open"\]\s*\{\s*opacity:\s*0;\s*\}\s*\}/)
  assert.match(styles, /:root\[data-reduced-motion="true"\]\s*\[role="tooltip"\]\[data-tooltip-state\]\s*\{[\s\S]*?transition:\s*none/)
})

test('40. 涵盖 tooltip 四方向定位舞台（top / bottom / left / right）与 role="tooltip" 静态结构', () => {
  assert.ok(html.includes('id="tooltipPlacementStage"'), '应包含四方向定位演示舞台')
  for (const dir of ['top', 'bottom', 'left', 'right']) {
    const cap = dir[0].toUpperCase() + dir.slice(1)
    assert.ok(html.includes(`data-tooltip-demo="${dir}"`), `应包含 ${dir} 方向演示槽`)
    assert.ok(html.includes(`id="tooltipTrigger${cap}"`), `应包含 ${dir} 触发按钮`)
    assert.ok(html.includes(`id="tooltipTip${cap}"`), `应包含 ${dir} 提示本体节点`)
    assert.ok(html.includes(`data-tooltip-placement="${dir}"`), `应标注 data-tooltip-placement="${dir}"`)
  }
  const roleMatches = html.match(/role="tooltip"/g) ?? []
  assert.ok(roleMatches.length >= 4, `四方向舞台应至少包含 4 个 role="tooltip" 节点，实际 ${roleMatches.length}`)
})

test('41. 涵盖 tooltip 实时参数控制（openDelay 0–600 / closeDelay 0–400 / interactive）与 Escape 焦保留提示', () => {
  for (const id of [
    'tooltipControlPanel',
    'tooltipOpenDelayInput',
    'tooltipOpenDelayVal',
    'tooltipCloseDelayInput',
    'tooltipCloseDelayVal',
    'tooltipInteractiveToggle',
    'tooltipInteractiveLabel',
    'tooltipOpenAllBtn',
    'tooltipCloseAllBtn',
    'tooltipResetParamsBtn',
    'tooltipEscapeBanner',
    'tooltipEscapeStatus',
  ]) {
    assert.ok(html.includes(`id="${id}"`), `Tooltip 参数与 Escape 区应包含 #${id}`)
  }
  assert.match(html, /id="tooltipOpenDelayInput"[\s\S]*?min="0"[\s\S]*?max="600"/, 'openDelay 滑块范围应为 0–600ms')
  assert.match(html, /id="tooltipCloseDelayInput"[\s\S]*?min="0"[\s\S]*?max="400"/, 'closeDelay 滑块范围应为 0–400ms')
  assert.ok(html.includes('aria-describedby'), '页面应显式展示并追踪 aria-describedby 关联')
  assert.match(scripts, /openDelay:\s*tooltipConfig\.openDelay/)
  assert.match(scripts, /closeDelay:\s*tooltipConfig\.closeDelay/)
  assert.match(scripts, /interactive:\s*tooltipConfig\.interactive/)
})

test('42. 涵盖 tooltip 实时 ARIA 与状态监视器（aria-describedby / role / data-tooltip-state / placement / 事件流）', () => {
  for (const id of [
    'tooltipInspector',
    'tooltipAriaTable',
    'tooltipAriaRows',
    'tooltipEventCountPill',
    'tooltipClearLogBtn',
    'tooltipEventLogList',
  ]) {
    assert.ok(html.includes(`id="${id}"`), `ARIA 监视器应包含元素 #${id}`)
  }
  assert.ok(html.includes('<th>aria-describedby</th>'), '监视器表头应包含 aria-describedby 列')
  assert.ok(html.includes('<th>data-tooltip-state</th>'), '监视器表头应包含 data-tooltip-state 列')
  assert.ok(html.includes('<th>data-tooltip-placement</th>'), '监视器表头应包含 data-tooltip-placement 列')
  assert.match(scripts, /const\s+MAX_TOOLTIP_EVENTS\s*=\s*12\b/, 'tooltip 事件流上限应为 12 条')
})

test('43. 内联 attachTooltip 运行时：挂载建立 role="tooltip" 与 aria-describedby，支持四方向与未知方向回退 top', () => {
  const { trigger, tip, assertState } = createMockTooltipEnv()
  assertState(false)
  assert.equal(tip.getAttribute('role'), 'tooltip')
  assert.equal(tip.getAttribute('data-tooltip-placement'), 'top')
  assert.equal(tip.getAttribute('tabindex'), null, 'tooltip 不应建立焦点停靠点')
  assert.ok(tip.getAttribute('id'), '未提供 id 时应自动生成唯一 id')
  assert.equal(trigger.getAttribute('aria-describedby'), tip.getAttribute('id'))

  for (const placement of ['top', 'bottom', 'left', 'right', 'invalid']) {
    const env = createMockTooltipEnv({ placement })
    assert.equal(env.tip.getAttribute('data-tooltip-placement'), placement === 'invalid' ? 'top' : placement)
    env.api.destroy()
  }
})

test('44. 内联 attachTooltip 运行时：openDelay / closeDelay 延时调度、快速掠过取消与零延时同步切换', () => {
  const { trigger, advance, pendingCount, assertState } = createMockTooltipEnv({ openDelay: 300, closeDelay: 150 })
  trigger.fire('pointerenter')
  advance(299)
  assertState(false)
  advance(1)
  assertState(true)

  trigger.fire('pointerleave')
  advance(149)
  assertState(true)
  advance(1)
  assertState(false)

  // 快速掠过应取消待展开计时且不产生关闭计时器
  trigger.fire('pointerenter')
  advance(200)
  trigger.fire('pointerleave')
  assert.equal(pendingCount(), 0)
  advance(500)
  assertState(false)

  // 零延时同步切换不入队
  const instant = createMockTooltipEnv({ openDelay: 0, closeDelay: 0 })
  instant.trigger.fire('mouseenter')
  instant.assertState(true)
  instant.trigger.fire('mouseleave')
  instant.assertState(false)
  assert.equal(instant.pendingCount(), 0)
  instant.api.destroy()
})

test('45. 内联 attachTooltip 运行时：键盘 Tab 聚焦触发、失焦关闭且不抢夺焦点', () => {
  const { doc, trigger, advance, assertState } = createMockTooltipEnv({ openDelay: 50, closeDelay: 40 })
  trigger.focus()
  advance(49)
  assertState(false)
  advance(1)
  assertState(true)
  assert.equal(doc.activeElement, trigger, 'tooltip 展开时焦点必须保留在触发器上')

  trigger.blur()
  advance(39)
  assertState(true)
  advance(1)
  assertState(false)
})

test('46. 内联 attachTooltip 运行时：interactive=true 移入提示本体保活与 interactive=false 不阻断关闭', () => {
  const keep = createMockTooltipEnv({ openDelay: 0, closeDelay: 100, interactive: true })
  keep.trigger.fire('pointerenter')
  keep.assertState(true)
  keep.trigger.fire('pointerleave')
  keep.advance(90)
  keep.tip.fire('pointerenter')
  keep.advance(500)
  keep.assertState(true, 'interactive=true 时指针移入 tooltip 本体应保持开启')
  keep.tip.fire('pointerleave')
  keep.advance(100)
  keep.assertState(false)
  keep.api.destroy()

  const nonInteractive = createMockTooltipEnv({ openDelay: 0, closeDelay: 100, interactive: false })
  nonInteractive.trigger.fire('pointerenter')
  nonInteractive.assertState(true)
  nonInteractive.trigger.fire('pointerleave', { relatedTarget: nonInteractive.tip })
  nonInteractive.tip.fire('pointerenter')
  nonInteractive.advance(100)
  nonInteractive.assertState(false, 'interactive=false 时移入 tooltip 本体不得阻断关闭')
  nonInteractive.api.destroy()
})

test('47. 内联 attachTooltip 运行时：Escape 立即关闭且焦点严格留在触发器上，后续移出不重开', () => {
  const { doc, trigger, advance, assertState } = createMockTooltipEnv({ openDelay: 0, closeDelay: 100 })
  trigger.focus()
  trigger.fire('pointerenter')
  assertState(true)
  assert.equal(doc.activeElement, trigger)

  const esc = trigger.fire('keydown', { key: 'Escape' })
  assert.equal(esc.defaultPrevented, true)
  assertState(false)
  assert.equal(doc.activeElement, trigger, 'Escape 关闭后焦点必须仍留在触发器上')

  trigger.fire('pointerleave')
  advance(500)
  assertState(false)

  // 忽略 isComposing 与已拦截事件
  trigger.fire('pointerenter')
  assertState(true)
  trigger.fire('keydown', { key: 'Escape', isComposing: true })
  trigger.fire('keydown', { key: 'Escape', defaultPrevented: true })
  assertState(true)
})

test('48. 内联 attachTooltip 运行时：忽略 touch 指针与隐藏本体悬停，pointercancel 取消等待打开', () => {
  const { trigger, tip, advance, assertState } = createMockTooltipEnv({ openDelay: 100 })
  tip.fire('pointerenter')
  trigger.fire('pointerenter', { pointerType: 'touch' })
  advance(500)
  assertState(false)

  trigger.fire('pointerenter')
  advance(50)
  trigger.fire('pointercancel')
  advance(500)
  assertState(false)
})

test('49. 内联 attachTooltip 运行时：保留宿主 aria-describedby 原始空白，多实例乱序 destroy() 精确撤销', () => {
  const origDesc = '  host-a\thost-b  '
  const { doc, trigger, tip, api, MockTipEl, attachTooltip } = createMockTooltipEnv(
    {},
    { 'aria-describedby': origDesc },
    { id: 'tip-primary' }
  )
  assert.equal(trigger.getAttribute('aria-describedby'), 'host-a host-b tip-primary')

  const secondTip = new MockTipEl(doc, { id: 'tip-secondary' })
  const secondApi = attachTooltip(trigger, secondTip)
  assert.equal(trigger.getAttribute('aria-describedby'), 'host-a host-b tip-primary tip-secondary')

  api.destroy()
  assert.equal(trigger.getAttribute('aria-describedby'), 'host-a host-b tip-secondary', '销毁首个实例应仅移除自身 ID')
  secondApi.destroy()
  assert.equal(trigger.getAttribute('aria-describedby'), 'host-a host-b')
  assert.equal(tip.getAttribute('id'), 'tip-primary')
})

test('50. 内联 attachTooltip 运行时：手动 open()/close() 覆盖计时器、非法入参安全返回与 destroy() 全量清理', () => {
  const { doc, trigger, tip, api, advance, pendingCount, assertState, attachTooltip } = createMockTooltipEnv({ openDelay: 250, closeDelay: 100 })
  trigger.focus()
  assert.equal(pendingCount(), 1)
  api.close()
  assert.equal(pendingCount(), 0)
  assertState(false)

  api.open()
  assertState(true)
  api.destroy()
  assert.equal(pendingCount(), 0)
  assert.equal(trigger.listeners.length, 0)
  assert.equal(tip.listeners.length, 0)
  assert.equal(doc.listeners.length, 0)
  assert.equal(trigger.getAttribute('aria-describedby'), null)
  advance(500)
  assert.equal(api.isOpen(), false)

  // 非法参数与同节点误用安全返回空句柄
  for (const args of [[null, tip], [trigger, null], [trigger, trigger]]) {
    const noop = attachTooltip(...args)
    noop.open()
    assert.equal(noop.isOpen(), false)
    noop.close()
    noop.destroy()
  }
})

// 第 8 原语 popover：直接运行单文件中的实现，复用 disclosure 的最小 DOM。
const popoverSection = html.match(/<section\b[^>]*id="sec-popover"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? ''

function inlinedPopover() {
  const start = scripts.indexOf('/** primitives/craft/popover.mjs */')
  const end = scripts.indexOf('/* ========================================================================\n         2. Laboratory Event Logger')
  assert.ok(start > 0 && end > start, '应能定位内联 popover.mjs 源码段')
  return scripts.slice(start, end)
}

function popoverEnv() {
  const { doc, MockEl } = createMockDisclosureEnv()
  const attach = new Function(inlinedPopover() + '\nreturn attachPopover;')()
  const changes = []
  function mount(name, parent, options = {}) {
    const trigger = new MockEl('button')
    const panel = new MockEl()
    parent?.panel.append(trigger, panel)
    const api = attach(trigger, panel, {
      onToggle: open => changes.push([name, open]), ...options,
    })
    function check(open) {
      assert.equal(api.isOpen(), open, name)
      assert.equal(trigger.getAttribute('aria-expanded'), String(open))
      assert.equal(panel.getAttribute('data-popover-state'), open ? 'open' : 'closed')
      assert.equal(panel.hasAttribute('hidden'), !open)
    }
    return { trigger, panel, api, check }
  }

  function dispatch(target, type, key) {
    const path = []
    for (let node = target; node; node = node.parentElement) path.push(node)
    path.push(doc)
    const event = {
      target, type, key, defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true },
      composedPath: () => path,
    }
    // 同一事件逐级冒泡，验证 preventDefault 阻止一键连续关闭多层。
    for (const node of path) node.dispatchEvent(event)
    return event
  }
  return { doc, MockEl, attach, mount, changes, dispatch }
}

test('51. popover 内联 CSS 和 JS 与源文件逐行对齐，含系统和手动减弱动态', () => {
  const css = readFileSync(join(ROOT, 'primitives/craft/popover.css'), 'utf8')
  const js = readFileSync(join(ROOT, 'primitives/craft/popover.mjs'), 'utf8')
  assert.ok(styles.replace(/^ {4}/gm, '').includes(css.trimEnd()))
  assert.ok(inlinedPopover().replace(/^ {8}/gm, '').includes(js.replace('export function', 'function').trimEnd()))
  assert.match(styles, /:root\[data-reduced-motion="true"\]\s*\[data-popover-state\]\s*\{\s*transition:\s*none;/)
})

test('52. popover 四方向及父子舞台的按钮、对话框、属性监视器与接入片段完整', () => {
  for (const id of ['popoverPlacementStage', 'popoverNestedStage', 'popoverInspector', 'popoverStack',
    'popoverAriaTable', 'popoverAriaRows', 'popoverEventLogList', 'popoverEventCountPill', 'popoverClearLogBtn']) {
    assert.ok(popoverSection.includes('id="' + id + '"'), id)
  }
  for (const key of ['aria-expanded', 'aria-haspopup', 'aria-controls', 'data-popover-state', 'data-popover-placement']) {
    assert.ok(popoverSection.includes('<th>' + key + '</th>'), key)
  }
  for (const name of ['Top', 'Bottom', 'Left', 'Right', 'Parent', 'Child']) {
    const placement = ['Parent', 'Child'].includes(name) ? 'bottom' : name.toLowerCase()
    const button = popoverSection.match(new RegExp('<button [^>]*id="popoverTrigger' + name + '"[^>]*>'))?.[0]
    const panel = popoverSection.match(new RegExp('<div id="popoverPanel' + name + '"[^>]*>'))?.[0]
    assert.ok(button?.includes('aria-controls="popoverPanel' + name + '"'), name)
    assert.match(button, /aria-haspopup="dialog"/)
    assert.match(button, /aria-expanded="false"/)
    assert.ok(panel?.includes('data-popover-placement="' + placement + '"'), placement)
    assert.match(panel, /role="dialog" aria-label="[^"]+"/)
    assert.match(panel, /data-popover-state="closed" hidden/)
  }
  assert.match(popoverSection, /id="popoverPanelParent"(?:(?!<\/div>)[\s\S])*id="popoverTriggerChild"/)
  assert.match(popoverSection, /id="snippet-popover"[\s\S]*?import \{ attachPopover \}[\s\S]*?attachPopover\(settingsButton/)
})

test('53. 内联 attachPopover 挂载同步 ARIA、唯一 ID、四方向与无效方向回退', () => {
  const { mount, doc, changes } = popoverEnv()
  const ids = new Set()
  for (const placement of ['top', 'bottom', 'left', 'right', 'bad']) {
    const { trigger, panel, check } = mount(placement, null, { placement })
    check(false)
    const id = trigger.getAttribute('aria-controls')
    assert.ok(id && !ids.has(id))
    ids.add(id)
    assert.equal(doc.getElementById(id), panel)
    assert.equal(trigger.getAttribute('aria-haspopup'), 'dialog')
    assert.equal(panel.getAttribute('role'), 'dialog')
    assert.equal(panel.getAttribute('data-popover-placement'), placement === 'bad' ? 'bottom' : placement)
  }
  assert.deepEqual(changes, [])
})

test('54. 内联 attachPopover 同级互斥，重复打开不重复发出切换回调', () => {
  const { mount, changes } = popoverEnv()
  const a = mount('A')
  const b = mount('B')
  a.trigger.click()
  a.check(true)
  b.trigger.click()
  b.api.open()
  a.check(false)
  b.check(true)
  assert.deepEqual(changes, [['A', true], ['A', false], ['B', true]])
})

test('55. 内联 attachPopover 嵌套 Escape 逐层关闭并还焦，事件冒泡不会误关父层', () => {
  const { mount, doc, dispatch, MockEl } = popoverEnv()
  const parent = mount('父')
  const child = mount('子', parent)
  const confirm = new MockEl('button')
  child.panel.append(confirm)
  parent.trigger.click()
  child.trigger.click()
  confirm.focus()
  assert.ok(dispatch(confirm, 'keydown', 'Escape').defaultPrevented)
  child.check(false)
  parent.check(true)
  assert.equal(doc.activeElement, child.trigger)
  assert.ok(dispatch(child.trigger, 'keydown', 'Escape').defaultPrevented)
  parent.check(false)
  assert.equal(doc.activeElement, parent.trigger)
  assert.equal(dispatch(parent.trigger, 'keydown', 'Escape').defaultPrevented, false)
})

test('56. 内联 attachPopover 父层 close() 联动关闭子层，按子到父顺序通知并回焦', () => {
  const { mount, changes, doc } = popoverEnv()
  const parent = mount('父')
  const child = mount('子', parent)
  parent.api.open()
  child.api.open()
  child.panel.focus()
  parent.api.close()
  child.check(false)
  parent.check(false)
  assert.equal(doc.activeElement, parent.trigger)
  assert.deepEqual(changes, [['父', true], ['子', true], ['子', false], ['父', false]])
})

test('57. 内联 attachPopover 外部 pointerdown 同时收起两层，内部拖选至外部松开不误关', () => {
  const { mount, MockEl, dispatch, doc } = popoverEnv()
  const parent = mount('父')
  const child = mount('子', parent)
  const outside = new MockEl()
  parent.api.open()
  child.api.open()
  assert.ok(doc.listeners.some(l => l.type === 'pointerdown' && l.capture))
  dispatch(child.panel, 'pointerdown')
  dispatch(outside, 'pointerup')
  dispatch(outside, 'click')
  parent.check(true)
  child.check(true)
  dispatch(outside, 'pointerdown')
  child.check(false)
  parent.check(false)
})

test('58. 内联 attachPopover 原生禁用与 aria-disabled 同时约束点击和 API', () => {
  const { mount, changes } = popoverEnv()
  const { trigger, api, check } = mount('菜单')
  trigger.disabled = true
  trigger.click()
  api.open()
  check(false)
  trigger.disabled = false
  trigger.setAttribute('aria-disabled', 'true')
  trigger.click()
  api.toggle()
  check(false)
  assert.deepEqual(changes, [])
  trigger.removeAttribute('aria-disabled')
  trigger.click()
  check(true)
})

test('59. 内联 attachPopover destroy() 精确还原宿主快照、移除监听，销毁后操作静默', () => {
  const { attach, MockEl, doc } = popoverEnv()
  const trigger = new MockEl('button')
  const panel = new MockEl()
  const before = [
    { 'aria-controls': 'old', 'aria-expanded': 'false', 'aria-haspopup': 'menu', 'data-craft-popover': 'host' },
    { id: 'old panel', role: 'group', hidden: 'until-found', 'aria-hidden': 'true',
      'data-popover-state': 'initial', 'data-popover-placement': 'auto' },
  ]
  const nodes = [trigger, panel]
  nodes.forEach((node, i) => {
    for (const [key, value] of Object.entries(before[i])) node.setAttribute(key, value)
  })
  const changes = []
  const api = attach(trigger, panel, { onToggle: open => changes.push(open) })
  api.open()
  assert.equal(api.isOpen(), true)
  api.destroy()
  api.destroy()
  api.toggle()
  trigger.click()
  assert.equal(api.isOpen(), false)
  assert.deepEqual(changes, [true])
  assert.deepEqual(nodes.map(node => Object.fromEntries(node.attrs)), before)
  for (const node of [...nodes, doc]) assert.equal(node.listeners.length, 0)
})

test('60. 实际挂载 popover 舞台，六行属性、栈深、确认与取消、最近 12 条和侧栏日志同步', () => {
  const { doc, MockEl } = createMockDisclosureEnv()
  class LabElement extends MockEl {
    dataset = {}
    appendChild(node) { this.append(node) }
    replaceChildren(...nodes) { this.children = []; this.append(...nodes) }
    prepend(node) { node.parentElement = this; this.children.unshift(node) }
    get childElementCount() { return this.children.length }
    get lastElementChild() { return this.children.at(-1) }
    remove() { this.parentElement.children = this.parentElement.children.filter(el => el !== this) }
  }

  doc.createElement = tag => new LabElement(tag)
  const byId = doc.getElementById
  // 读取舞台的实际 ID 和初始属性。只需复现与层级和还焦有关的包含关系。
  for (const [, tag, attrs] of popoverSection.matchAll(/<(\w+)\b([^>]*\bid="popover[^"]+"[^>]*)>/g)) {
    const el = doc.createElement(tag)
    for (const [, key, value] of attrs.matchAll(/([\w-]+)="([^"]*)"/g)) el.setAttribute(key, value)
    if (attrs.includes(' hidden')) el.setAttribute('hidden', '')
  }
  byId('popoverPanelParent').append(byId('popoverTriggerChild'), byId('popoverPanelChild'))
  byId('popoverPanelChild').append(byId('popoverConfirmBtn'), byId('popoverCancelBtn'))
  const lab = scripts.match(/function mountPopoverLab\(\) \{[\s\S]*?\n      mountPopoverLab\(\);/)?.[0]
  assert.ok(lab)
  const log = []
  new Function('document', 'describeElement', 'formatTime', 'pushLog', inlinedPopover() + '\n' + lab)(
    doc, el => el?.getAttribute('id') ?? 'body', () => '12:00:00', (source, message) => log.push({ source, message })
  )

  const rows = byId('popoverAriaRows').children
  const stack = byId('popoverStack')
  const events = byId('popoverEventLogList')
  const cells = row => row.children.map(cell => cell.textContent)
  assert.equal(rows.length, 6)
  assert.ok(rows.every(row => cells(row)[1] === 'false' && cells(row)[4] === 'closed'))
  assert.equal(events.childElementCount, 0)
  byId('popoverTriggerParent').click()
  byId('popoverTriggerChild').click()
  assert.equal(stack.textContent, '栈深 2 · 设置 → 二次确认')
  assert.deepEqual(cells(rows[5]), ['二次确认', 'true', 'dialog', 'popoverPanelChild', 'open', 'bottom'])
  byId('popoverCancelBtn').click()
  assert.equal(stack.textContent, '栈深 1 · 设置')
  byId('popoverTriggerChild').click()
  byId('popoverConfirmBtn').focus()
  byId('popoverConfirmBtn').click()
  assert.equal(stack.textContent, '浮层栈为空')
  assert.equal(doc.activeElement, byId('popoverTriggerParent'))
  assert.match(byId('popoverFocusStatus').textContent, /popoverTriggerParent/)
  for (let i = 0; i < 9; i++) byId('popoverTriggerTop').click()
  assert.equal(log.length, 15)
  assert.ok(log.every(entry => entry.source === 'popover'))
  assert.equal(events.childElementCount, 12)
  assert.equal(byId('popoverEventCountPill').textContent, '最近事件 12 / 12')
  assert.deepEqual(events.children.map(li => li.children[0].textContent), log.slice(-12).reverse().map(entry => entry.message))
  byId('popoverClearLogBtn').click()
  assert.equal(events.childElementCount, 0)
  assert.equal(byId('popoverEventCountPill').textContent, '最近事件 0 / 12')
})

// 第 9 原语 combobox：对内联实现和页面实际接线分别施加事件。
const comboboxSection = html.match(/<section\b[^>]*id="sec-combobox"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? ''
const comboboxSource = scripts.match(/\/\*\* primitives\/craft\/combobox\.mjs \*\/[\s\S]*?return attachCombobox;\s*\}\)\(\);/)?.[0]
const presetRows = [...comboboxSection.matchAll(/<li id="preset-([^"]+)" data-value="([^"]+)">([^<]+)<\/li>/g)]

function comboboxEnv() {
  const { doc, MockEl } = createMockDisclosureEnv()
  class LabEvent {
    defaultPrevented = false
    constructor(type, options) { this.type = type; Object.assign(this, options) }
    stopImmediatePropagation() { this.stopped = true }
    preventDefault() { this.defaultPrevented = true }
  }
  class Element extends MockEl {
    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null }
    get parentNode() { return this.parentElement }
    get previousElementSibling() {
      const siblings = this.parentElement?.children ?? []
      return siblings[siblings.indexOf(this) - 1] ?? null
    }
    before(node) {
      if (node.parentElement) node.remove()
      node.parentElement = this.parentElement
      const siblings = this.parentElement.children
      siblings.splice(siblings.indexOf(this), 0, node)
    }
    value = ''
    textContent = ''
    dataset = {}
    get hidden() { return this.hasAttribute('hidden') }
    set hidden(hide) { if (hide) this.setAttribute('hidden', ''); else this.removeAttribute('hidden') }
    get childElementCount() { return this.children.length }
    get lastElementChild() { return this.children.at(-1) }
    replaceChildren(...nodes) { this.children = []; this.append(...nodes) }
    prepend(node) { node.parentElement = this; this.children.unshift(node) }
    remove() {
      this.parentElement.children = this.parentElement.children.filter(el => el !== this)
      this.parentElement = null
    }
    scrollIntoView(options) { this.scrolled = options.block }
    fire(type, props = {}) {
      const event = new LabEvent(type, props)
      this.dispatchEvent(event)
      return event
    }
    focus() {
      const last = doc.activeElement
      if (last === this) return
      super.focus()
      last?.fire('blur', { relatedTarget: this })
      this.fire('focus')
    }
  }
  doc.defaultView = { Event: LabEvent }
  doc.createElement = tag => new Element(tag)
  // 列表使用委托监听，外部关闭在 document 捕获阶段先执行。
  function pointer(target, type = 'pointerdown', props = {}) {
    const path = []
    for (let el = target; el; el = el.parentElement) path.push(el)
    const event = new LabEvent(type, { target, composedPath: () => [...path, doc], ...props })
    for (const capture of [true, false]) {
      if (!capture) for (const el of path) {
        el.dispatchEvent(event)
        if (event.stopped) return event
      }
      for (const listener of doc.listeners) {
        if (listener.type === type && listener.capture === capture) listener.handler(event)
      }
    }
    return event
  }
  return { doc, pointer, LabEvent, el: doc.createElement }
}

function comboFixture(clearOnEscape = false) {
  const { doc, el, pointer } = comboboxEnv()
  const attach = new Function(comboboxSource + '\nreturn attachCombobox;')()
  const input = el('input')
  const list = el('ul')
  input.setAttribute('role', 'searchbox')
  input.setAttribute('aria-controls', 'old')
  input.setAttribute('aria-activedescendant', 'previous')
  list.setAttribute('aria-hidden', 'true')
  const items = ['one', 'two', 'three', 'four'].map(value => {
    const option = el('li')
    option.setAttribute('data-value', value)
    return option
  })
  items[0].setAttribute('tabindex', '0')
  items[1].setAttribute('aria-disabled', 'true')
  items[2].hidden = true
  list.append(...items)
  const snapshot = () => [input, list, ...items].map(item => Object.fromEntries(item.attrs))
  const before = snapshot()
  const choices = []
  const api = attach(input, list, {
    clearOnEscape,
    onSelect: (option, value) => choices.push([option, value, api.isOpen()]),
  })
  input.focus()
  const key = (key, props) => input.fire('keydown', { key, ...props })
  function check(open, active = null) {
    assert.equal(api.isOpen(), open)
    assert.equal(input.getAttribute('aria-expanded'), String(open))
    assert.equal(list.hidden, !open)
    assert.equal(list.getAttribute('data-combobox-state'), open ? 'open' : 'closed')
    assert.equal(api.getActiveOption(), active)
    assert.equal(input.getAttribute('aria-activedescendant'), active?.getAttribute('id') ?? null)
    for (const option of list.children) {
      assert.equal(option.getAttribute('aria-selected'), String(option === active))
      assert.equal(option.getAttribute('data-combobox-active'), String(option === active))
    }
  }
  return { doc, el, pointer, input, list, items, api, choices, key, check, before, snapshot }
}

test('61. combobox CSS 与内联 JS 对齐真实源码，同时支持系统和手动减弱动态', () => {
  const css = readFileSync(join(ROOT, 'primitives/craft/combobox.css'), 'utf8')
  const js = readFileSync(join(ROOT, 'primitives/craft/combobox.mjs'), 'utf8')
  assert.ok(styles.replace(/^ {4}/gm, '').includes(css.trimEnd()))
  assert.ok(comboboxSource.replace(/^ {8}/gm, '').includes(js.replace('export function', 'function').trimEnd()))
  assert.match(styles, /:root\[data-reduced-motion="true"\]\s*\[data-combobox-state\]\s*\{\s*transition:\s*none;/)
})

test('62. combobox 舞台具备名称、动态控件、IME 校验、监视器、接入示例与 20 套正式预设', () => {
  assert.match(html, /<h1>十二大跨框架交互原语实验室<\/h1>/)
  assert.match(comboboxSection, /<label for="comboboxInput">/)
  assert.match(comboboxSection, /<ul id="comboboxListbox" aria-label="[^"]+" hidden>/)
  for (const id of ['Stage', 'Input', 'SyncStage', 'AddBtn', 'RemoveBtn', 'ClearOnEscape', 'Disabled',
    'ImeStage', 'ImeBtn', 'ImeStatus', 'Inspector', 'Expanded', 'Controls', 'ActiveDescendant',
    'State', 'Selected', 'EventCountPill', 'EventLogList', 'ClearLogBtn']) {
    assert.ok(comboboxSection.includes('id="combobox' + id + '"'), id)
  }
  assert.match(comboboxSection, /id="snippet-combobox"[\s\S]*?import \{ attachCombobox \}[\s\S]*?attachCombobox\(input, listbox,/)
  const dir = join(ROOT, 'presets')
  const presets = readdirSync(dir).filter(file => file.endsWith('.preset.json'))
    .map(file => JSON.parse(readFileSync(join(dir, file), 'utf8')))
    .filter(preset => preset.status === 'approved')
  assert.equal(presetRows.length, 20)
  assert.deepEqual(presetRows.map(([, id, value, text]) => [id, value, text]).sort(),
    presets.map(({ id, name }) => [id, id, id + ' ' + name]).sort())
})

test('63. 内联 attachCombobox 建立 ARIA 关联与唯一 ID，方向键循环并跳过禁用和隐藏项', () => {
  const { input, list, items, key, check, doc } = comboFixture()
  check(false)
  assert.equal(input.getAttribute('role'), 'combobox')
  assert.equal(input.getAttribute('aria-autocomplete'), 'list')
  assert.equal(list.getAttribute('role'), 'listbox')
  assert.ok(list.getAttribute('id'))
  assert.equal(input.getAttribute('aria-controls'), list.getAttribute('id'))
  assert.equal(new Set(items.map(el => el.getAttribute('id'))).size, 4)
  for (const [name, index] of [['ArrowUp', 3], ['ArrowDown', 0], ['ArrowDown', 3],
    ['ArrowUp', 0], ['Home', 0], ['End', 3], ['Home', 0]]) {
    assert.equal(key(name).defaultPrevented, true)
    check(true, items[index])
    assert.equal(items[index].scrolled, 'nearest')
    assert.equal(doc.activeElement, input)
  }
})

test('64. 内联 attachCombobox 的 isComposing 和 229 均保护候选导航、回车与取消', () => {
  const { key, check, items, choices } = comboFixture(true)
  key('ArrowDown')
  for (const flags of [{ isComposing: true }, { isComposing: false, keyCode: 229 }]) {
    for (const name of ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', 'Escape']) {
      assert.equal(key(name, flags).defaultPrevented, false)
      check(true, items[0])
    }
  }
  assert.deepEqual(choices, [])
})

test('65. 内联 attachCombobox Enter 先收起再回调，收起时不拦截原生编辑与提交', () => {
  const { key, check, items, choices, input } = comboFixture()
  input.value = '保留编辑值'
  key('ArrowUp')
  assert.equal(key('Enter').defaultPrevented, true)
  check(false)
  assert.deepEqual(choices, [[items[3], 'four', false]])
  for (const name of ['Home', 'End', 'Enter', 'Escape']) assert.equal(key(name).defaultPrevented, false)
  assert.equal(input.value, '保留编辑值')
})

test('66. 内联 attachCombobox 开启 clearOnEscape 后首次收起、二次清空且只派发一次 input', () => {
  const { input, key, check } = comboFixture(true)
  input.value = '清单'
  const edits = []
  input.addEventListener('input', event => edits.push([event.bubbles, input.value]))
  key('ArrowDown')
  assert.equal(key('Escape').defaultPrevented, true)
  check(false)
  assert.equal(input.value, '清单')
  assert.equal(key('Escape').defaultPrevented, true)
  assert.equal(key('Escape').defaultPrevented, false)
  assert.deepEqual(edits, [[true, '']])
  check(false)
})

test('67. 内联 attachCombobox 鼠标 pointerdown 点选保焦，触摸等待 click，禁用项和外部按下不误选', () => {
  const { doc, el, pointer, api, check, choices, input, items } = comboFixture()
  api.open()
  pointer(items[1])
  pointer(items[2])
  check(true)
  assert.equal(pointer(items[0], 'mousedown').defaultPrevented, true)
  pointer(items[0])
  check(false)
  assert.equal(doc.activeElement, input)
  api.open()
  pointer(items[0], 'click', { detail: 1 })
  pointer(items[3], 'pointerdown', { pointerType: 'touch' })
  check(true)
  pointer(items[3], 'click', { detail: 1 })
  check(false)
  api.open()
  pointer(el('button'))
  check(false)
  assert.deepEqual(choices, [[items[0], 'one', false], [items[3], 'four', false]])
})

test('68. 内联 attachCombobox sync() 保留可用高亮，移除时恢复快照，空结果不拦截 Enter', () => {
  const { key, check, api, list, el, items } = comboFixture()
  key('ArrowDown')
  const extra = el('li')
  extra.setAttribute('data-value', 'new')
  list.append(extra)
  api.sync()
  check(true, items[0])
  key('End')
  check(true, extra)
  extra.remove()
  api.sync()
  check(true)
  assert.deepEqual(Object.fromEntries(extra.attrs), { 'data-value': 'new' })
  key('Home')
  items[0].setAttribute('disabled', '')
  items[3].hidden = true
  api.sync()
  key('ArrowDown')
  check(true)
  assert.equal(key('Enter').defaultPrevented, false)
})

test('69. 内联 attachCombobox destroy() 幂等还原全部属性，清理监听并拒绝后续操作', () => {
  const { api, key, input, list, doc, before, snapshot, choices } = comboFixture()
  key('ArrowDown')
  api.destroy()
  api.destroy()
  api.open()
  api.sync()
  key('ArrowUp')
  assert.equal(api.isOpen(), false)
  assert.equal(api.getActiveOption(), null)
  assert.deepEqual(snapshot(), before)
  assert.deepEqual(choices, [])
  for (const target of [input, list, doc]) assert.equal(target.listeners.length, 0)
})

function mountComboStage() {
  const { doc, el, pointer, LabEvent } = comboboxEnv()
  for (const [, tag, attrs] of comboboxSection.matchAll(/<(\w+)\b([^>]*\bid="(?:combobox|preset-)[^"]+"[^>]*)>/g)) {
    const node = el(tag)
    for (const [, key, value] of attrs.matchAll(/([\w-]+)="([^"]*)"/g)) node.setAttribute(key, value)
    node.hidden = attrs.includes(' hidden')
    node.disabled = attrs.includes(' disabled')
    node.checked = attrs.includes(' checked')
  }
  const get = name => doc.getElementById('combobox' + name)
  const input = get('Input')
  const list = get('Listbox')
  for (const [, id, , label] of presetRows) {
    const option = doc.getElementById('preset-' + id)
    option.textContent = label
    list.append(option)
  }
  list.append(get('Empty'))
  const log = []
  const lab = scripts.match(/function mountComboboxLab\(\) \{[\s\S]*?\n      mountComboboxLab\(\);/)?.[0]
  assert.ok(lab)
  new Function('document', 'KeyboardEvent', 'formatTime', 'pushLog', comboboxSource + '\n' + lab)(
    doc, LabEvent, () => '12:00:00', (source, message) => log.push({ source, message })
  )
  const key = (key, props) => input.fire('keydown', { key, ...props })
  const type = (value, props) => {
    input.focus()
    input.value = value
    input.fire('input', props)
  }
  const use = name => {
    const control = get(name)
    assert.equal(control.disabled, false)
    pointer(control)
    control.focus()
    if (control.tag === 'input') {
      control.checked = !control.checked
      control.fire('change')
    } else control.click()
  }
  return { doc, pointer, get, input, list, key, type, use, log }
}

test('70. combobox 舞台按编号过滤、禁用切换、指针选中、重挂与双 Escape 实时同步监视器', () => {
  const { doc, pointer, get, input, key, type, use } = mountComboStage()
  assert.equal(get('Controls').textContent, 'comboboxListbox')
  assert.equal(get('State').textContent, 'closed')
  type('pro')
  assert.equal(get('Count').textContent, '3 / 20 匹配 · 3 可选')
  use('Disabled')
  assert.equal(get('Count').textContent, '3 / 20 匹配 · 2 可选')
  assert.equal(get('Expanded').textContent, 'true')
  for (const id of ['PRO-03', 'PRO-15', 'PRO-03']) {
    key('ArrowDown')
    assert.equal(get('ActiveDescendant').textContent, 'preset-' + id)
    assert.equal(get('Selected').textContent, '未选择')
  }
  pointer(doc.getElementById('preset-PRO-15'))
  assert.equal(get('ActiveDescendant').textContent, '—')
  assert.equal(get('State').textContent, 'closed')
  assert.equal(get('Selected').textContent, 'PRO-15')
  assert.equal(get('Focus').textContent, '焦点在输入框')
  assert.equal(doc.activeElement, input)
  assert.equal(input.value, 'PRO-15 分析报表')
  use('ClearOnEscape')
  key('Escape')
  assert.equal(input.value, 'PRO-15 分析报表')
  key('Escape')
  assert.equal(input.value, '')
  assert.equal(get('Selected').textContent, '未选择')
  assert.equal(get('Expanded').textContent, 'false')
  assert.equal(get('State').textContent, 'closed')
  key('ArrowUp')
  assert.equal(get('ActiveDescendant').textContent, 'preset-MED-20')
  pointer(get('Inspector'))
  assert.equal(get('State').textContent, 'closed')
})

test('71. combobox 舞台无匹配、动态增删与 sync() 更新选项、选中值和可用计数', () => {
  const { input, get, list, key, type, use } = mountComboStage()
  type('纸上草稿')
  assert.equal(get('Empty').hidden, false)
  assert.equal(key('Enter').defaultPrevented, false)
  use('AddBtn')
  const extra = list.lastElementChild
  assert.equal(get('Empty').hidden, true)
  assert.equal(get('Count').textContent, '1 / 21 匹配 · 1 可选')
  key('Home')
  assert.ok(extra.getAttribute('id'))
  assert.equal(get('ActiveDescendant').textContent, extra.getAttribute('id'))
  key('Enter')
  assert.equal(get('Selected').textContent, 'CUSTOM-1')
  assert.equal(input.value, 'CUSTOM-1 纸上草稿')
  use('RemoveBtn')
  assert.equal(extra.getAttribute('id'), null)
  assert.equal(get('Selected').textContent, '未选择')
  assert.equal(get('RemoveBtn').disabled, true)
  assert.equal(get('Count').textContent, '20 / 20 匹配 · 20 可选')
  assert.equal(input.value, '')
})

test('72. combobox 舞台真实组合事件暂停过滤，模拟回车不提交，侧栏与最近 12 条事件一致', () => {
  const { input, get, key, type, use, log } = mountComboStage()
  type('READ')
  key('ArrowDown')
  input.fire('compositionstart')
  type('ye', { isComposing: true })
  assert.equal(get('Count').textContent, '3 / 20 匹配 · 3 可选')
  assert.equal(key('Enter', { isComposing: true }).defaultPrevented, false)
  assert.equal(get('ActiveDescendant').textContent, 'preset-READ-04')
  input.value = '夜'
  input.fire('compositionend')
  assert.equal(get('Count').textContent, '2 / 20 匹配 · 2 可选')
  assert.equal(get('ActiveDescendant').textContent, '—')
  use('ImeBtn')
  assert.match(get('ImeStatus').textContent, /校验通过/)
  assert.equal(get('ActiveDescendant').textContent, 'preset-READ-05')
  assert.equal(get('Selected').textContent, '未选择')
  for (let i = 0; i < 13; i++) key('ArrowDown')
  key('Enter')
  assert.equal(get('Selected').textContent, 'EDU-19')
  const events = get('EventLogList')
  assert.ok(log.length > 12 && log.every(entry => entry.source === 'combobox'))
  assert.equal(get('EventCountPill').textContent, '最近事件 12 / 12')
  assert.deepEqual(events.children.map(row => row.children[0].textContent), log.slice(-12).reverse().map(entry => entry.message))
  use('ClearLogBtn')
  assert.equal(events.childElementCount, 0)
  assert.equal(get('EventCountPill').textContent, '最近事件 0 / 12')
})

// 第 10 原语 sortable-list：同时验证源码镜像和舞台实际接线。
const sortableSection = html.match(/<section\b[^>]*id="sec-sortable-list"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? ''
const sortableSource = scripts.match(/\/\*\* primitives\/craft\/sortable-list\.mjs \*\/[\s\S]*?return attachSortableList;\s*\}\)\(\);/)?.[0] ?? ''
const sortableLab = scripts.match(/function mountSortableLab\(\) \{[\s\S]*?\n      mountSortableLab\(\);/)?.[0] ?? ''

test('73. sortable-list 内联源码与 CSS 逐行对齐，系统和手动减弱动态均取消过渡与缩放', () => {
  const css = readFileSync(join(ROOT, 'primitives/craft/sortable-list.css'), 'utf8').trimEnd()
  const js = readFileSync(join(ROOT, 'primitives/craft/sortable-list.mjs'), 'utf8').trimEnd()
  assert.ok(styles.replace(/^ {4}/gm, '').includes(css))
  assert.ok(sortableSource.replace(/^ {8}/gm, '').includes(js.replace('export function', 'function')))
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?transition: none;[\s\S]*?scale: none;/)
  assert.match(styles, /:root\[data-reduced-motion="true"\] \[data-sortable-grabbed\]\s*\{\s*transition: none;\s*scale: none;/)
  const stage = styles.match(/\/\* 8\.11\. Primitive 10: sortable-list \*\/([\s\S]*?)\/\* ===/)?.[1]
  assert.ok(stage)
  const rules = css + stage
  assert.doesNotMatch(rules, /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch)|color)\(/i)
  for (const [, value] of rules.matchAll(/(?:^|[;{])\s*(?:color|background(?:-color)?|border(?:-color|-inline)?|outline):([^;]+)/gm)) {
    assert.match(value, /(?:var\(--[\w-]+\)|currentColor)\s*$/)
  }
  for (const [, token] of rules.matchAll(/var\((--[\w-]+)\)/g)) {
    assert.ok(styles.includes(token + ':'), token)
  }
  assert.doesNotMatch(sortableSection + sortableLab + rules, /\p{Emoji_Presentation}|\uFE0F/u)
})

test('74. 排序列表具名、手柄不抢焦点、可见播报区与操作说明齐全', () => {
  assert.match(sortableSection, /<ol id="sortableList" role="list" aria-labelledby="sortableTitle" aria-describedby="sortableHelp">/)
  assert.match(sortableSection, /id="sortableFixed" aria-disabled="true"/)
  assert.equal(sortableSection.match(/data-sortable-item role="listitem" aria-label="[^"]+" aria-describedby="sortableHelp"/g).length, 4)
  assert.equal(sortableSection.match(/<span class="sortable-handle" aria-hidden="true"><\/span>/g).length, 4)
  assert.match(sortableSection, /id="sortableLiveRegion" aria-live="assertive" aria-atomic="true"/)
  assert.doesNotMatch(sortableSection, /aria-grabbed|aria-dropeffect|data-sortable-live/)
  for (const key of ['Space', 'Enter', 'Escape', 'Home', 'End', '↑', '↓', '←', '→']) {
    assert.ok(sortableSection.includes(key), key)
  }
  assert.match(sortableSection, /id="snippet-sortable-list"[\s\S]*?import \{ attachSortableList \}[\s\S]*?onReorder\(\{ from, to, item, order \}\)/)
})

// 为已有 DOM 替身补齐单轴几何、原地换位与文档捕获。每次派发后交付合并的播报区变更。
function mountSortableStage() {
  const { doc, MockEl } = createMockDisclosureEnv()
  const log = []
  const pending = new Set()
  class Observer {
    constructor(callback) { this.callback = callback }
    observe(node, options) {
      assert.equal(options.childList, true)
      node.onWrite = this.callback
    }
  }
  class Element extends MockEl {
    dataset = {}
    get textContent() { return this.text ?? '' }
    set textContent(value) {
      this.text = value
      if (this.onWrite) pending.add(this.onWrite)
    }
    get childElementCount() { return this.children.length }
    get lastElementChild() { return this.children.at(-1) }
    get childNodes() { return this.children }
    get parentNode() { return this.parentElement }
    get nextSibling() { return this.parentNode.children[this.parentNode.children.indexOf(this) + 1] ?? null }
    matches(selector) {
      if (selector === '.sortable-handle') return this.className === 'sortable-handle'
      return super.matches(selector)
    }
    insertBefore(node, ref) {
      if (node === ref) return
      node.remove()
      assert.ok(ref === null || ref.parentNode === this)
      this.children.splice(ref ? this.children.indexOf(ref) : this.children.length, 0, node)
      node.parentElement = this
    }
    remove() {
      if (!this.parentNode) return
      this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1)
      this.parentElement = null
    }
    prepend(node) { this.insertBefore(node, this.children[0] ?? null) }
    replaceChildren() { this.children = [] }
    getBoundingClientRect() {
      const start = this.parentNode.children.indexOf(this) * 40
      return { left: start, top: start, width: 40, height: 40 }
    }
    focus() {
      const last = doc.activeElement
      if (last === this) return
      super.focus()
      if (last) dispatch(last, 'focusout', { relatedTarget: this })
      dispatch(this, 'focusin')
    }
  }
  function dispatch(target, type, props = {}) {
    const path = []
    for (let node = target; node; node = node.parentElement) path.push(node)
    path.push(doc)
    let stopped = false
    const event = {
      type, target, defaultPrevented: false, composedPath: () => path,
      preventDefault() { this.defaultPrevented = true },
      stopPropagation() { stopped = true },
      ...props,
    }
    for (const capture of [true, false]) {
      for (const node of capture ? path.toReversed() : path) {
        if (stopped) break
        for (const listener of [...node.listeners]) {
          if (listener.type === type && listener.capture === capture) listener.handler(event)
        }
      }
    }
    for (const callback of pending) callback()
    pending.clear()
    return event.defaultPrevented
  }
  doc.createElement = tag => new Element(tag)
  const get = name => doc.getElementById('sortable' + name)
  for (const [, tag, attrs] of sortableSection.matchAll(/<(\w+)\b([^>]*(?:\bid="sortable[^"]+"|data-sortable-item)[^>]*)>/g)) {
    const node = doc.createElement(tag)
    for (const [, key, value] of attrs.matchAll(/([\w-]+)="([^"]*)"/g)) node.setAttribute(key, value)
    node.disabled = attrs.includes(' disabled')
    node.checked = attrs.includes(' checked')
    if (attrs.includes('data-sortable-item')) {
      node.setAttribute('data-sortable-item', '')
      const handle = doc.createElement('span')
      handle.className = 'sortable-handle'
      node.append(handle)
      get('List').append(node)
    }
  }
  assert.ok(sortableLab)
  new Function('document', 'MutationObserver', 'formatTime', 'pushLog', sortableSource + '\n' + sortableLab)(
    doc, Observer, () => '12:00:00', (source, message) => log.push({ source, message })
  )
  const list = get('List')
  const order = () => list.children.map(item => item.getAttribute('aria-label')).join(' → ')
  const key = key => dispatch(doc.activeElement, 'keydown', { key })
  const pointer = (target, type, x, y, pointerId = 1) => dispatch(target, type, {
    button: 0, pointerId, isPrimary: true, clientX: x, clientY: y,
  })
  function change(name, checked = true) {
    if (name === 'Horizontal' || name === 'Vertical') {
      get('Horizontal').checked = name === 'Horizontal'
      get('Vertical').checked = name === 'Vertical'
    }
    get(name).checked = checked
    dispatch(get(name), 'change')
  }
  return { doc, get, log, list, order, key, change, pointer, click: name => dispatch(get(name), 'click') }
}

test('75. 纵向按键跳过固定项，抓起预览、Escape 与失焦还原均不提交，落位只提交一次', () => {
  const { doc, get, log, list, order, key } = mountSortableStage()
  const [color, type, space, motion] = list.children
  const original = order()
  assert.equal(list.getAttribute('data-craft-sortable'), 'vertical')
  assert.deepEqual(list.children.map(item => item.getAttribute('tabindex')), ['0', '-1', '-1', '-1'])
  assert.ok(list.children.every(item => item.getAttribute('aria-roledescription') === 'sortable'))
  color.focus()
  assert.equal(key('ArrowDown'), true)
  assert.equal(doc.activeElement, space)
  key('ArrowUp')
  assert.equal(doc.activeElement, color)
  key(' ')
  assert.equal(get('LiveMeter').dataset.live, 'true')
  assert.match(get('LiveRegion').textContent, /已抓起“色彩”.*上下/)
  key('ArrowDown')
  assert.equal(order(), '间距 → 排版 → 色彩 → 动效')
  assert.equal(get('Order').textContent, order())
  assert.equal(list.children[1], type)
  assert.match(get('LiveRegion').textContent, /已移至第 3 位/)
  assert.equal(key('Escape'), true)
  assert.equal(order(), original)
  assert.match(get('LiveRegion').textContent, /已取消移动/)
  assert.equal(get('LiveMeter').dataset.live, 'false')
  key('Enter')
  key('End')
  motion.focus()
  assert.equal(order(), original)
  key('Home')
  key(' ')
  key('Enter')
  assert.deepEqual(log, [])
  key('Enter')
  key('ArrowDown')
  key(' ')
  assert.equal(doc.activeElement, color)
  assert.match(get('LiveRegion').textContent, /已放下.*第 3 位/)
  assert.deepEqual(log, [{ source: 'sortable-list', message: 'onReorder · 色彩 · from 0 → to 2 · 间距 → 排版 → 色彩 → 动效' }])
  assert.equal(get('EventLogList').children[0].children[0].textContent, log[0].message)
})

test('76. 横向切换保持顺序，仅左右键生效，解除与恢复固定后重挂不重复监听', () => {
  const { get, list, change, log, key, order } = mountSortableStage()
  const [color, type] = list.children
  change('Horizontal')
  assert.equal(list.getAttribute('data-craft-sortable'), 'horizontal')
  change('Disabled', false)
  assert.equal(type.getAttribute('aria-disabled'), 'false')
  color.focus()
  key('Enter')
  assert.match(get('LiveRegion').textContent, /左右/)
  assert.equal(key('ArrowDown'), false)
  key('ArrowRight')
  assert.equal(list.children[0], type)
  key('ArrowLeft')
  assert.equal(list.children[0], color)
  key('ArrowRight')
  key('Enter')
  change('Disabled')
  change('Vertical')
  assert.equal(list.getAttribute('data-craft-sortable'), 'vertical')
  assert.equal(order(), '排版 → 色彩 → 间距 → 动效')
  assert.equal(get('Order').textContent, order())
  color.focus()
  key(' ')
  key('End')
  key('Enter')
  assert.equal(order(), '排版 → 间距 → 动效 → 色彩')
  assert.equal(log.filter(entry => entry.message.startsWith('onReorder')).length, 2)
})

test('77. 手柄指针越过相邻中线才换位，正文、禁用项、未达阈值与其他指针都不触发重排', () => {
  const { doc, list, log, get, pointer, order } = mountSortableStage()
  const [color, type] = list.children
  const handle = color.children[0]
  const outside = get('Title')
  for (const target of [color, type.children[0]]) {
    pointer(target, 'pointerdown', 10, 20)
    assert.equal(doc.listeners.length, 0)
  }
  pointer(handle, 'pointerdown', 10, 20)
  pointer(outside, 'pointermove', 10, 23)
  assert.equal(color.getAttribute('data-sortable-grabbed'), 'false')
  pointer(outside, 'pointermove', 10, 99)
  assert.equal(color.getAttribute('data-sortable-grabbed'), 'true')
  assert.equal(list.children[0], color)
  pointer(outside, 'pointermove', 10, 160, 2)
  assert.equal(list.children[0], color)
  pointer(outside, 'pointermove', 10, 101)
  assert.equal(list.children[2], color)
  assert.equal(get('Order').textContent, order())
  assert.deepEqual(log, [])
  pointer(outside, 'pointerup', 10, 101)
  assert.equal(doc.listeners.length, 0)
  assert.equal(log.length, 1)
  assert.match(log[0].message, /onReorder · 色彩 · from 0 → to 2/)
})

test('78. 横向指针按 X 轴重排，pointercancel 和文档 Escape 均复位并释放捕获监听', () => {
  const { doc, list, log, get, change, pointer, order, key } = mountSortableStage()
  change('Horizontal')
  const original = order()
  const item = list.children[0]
  item.focus()
  for (const end of ['pointercancel', 'Escape', 'pointerup']) {
    pointer(item.children[0], 'pointerdown', 20, 10)
    pointer(list, 'pointermove', 20, 160)
    assert.equal(order(), original)
    pointer(list, 'pointermove', 160, 10)
    assert.equal(list.children.at(-1), item)
    if (end === 'Escape') assert.ok(key('Escape'))
    else pointer(list, end, 160, 10)
    assert.equal(doc.listeners.length, 0)
    assert.equal(item.getAttribute('data-sortable-grabbed'), 'false')
    if (end !== 'pointerup') {
      assert.equal(order(), original)
      assert.match(get('LiveRegion').textContent, /已取消/)
    }
    assert.equal(get('Order').textContent, order())
  }
  assert.equal(order(), '间距 → 排版 → 动效 → 色彩')
  assert.equal(log.filter(entry => entry.message.startsWith('onReorder')).length, 1)
})

test('79. 增删后 sync() 立即接入，移动后按身份移除新增项，最近 12 条与侧栏一致且可清空', () => {
  const { get, list, key, click, log, order } = mountSortableStage()
  const original = order()
  assert.equal(get('RemoveBtn').disabled, true)
  click('AddBtn')
  const added = list.lastElementChild
  assert.equal(get('RemoveBtn').disabled, false)
  assert.equal(added.getAttribute('aria-roledescription'), 'sortable')
  assert.equal(added.getAttribute('aria-describedby'), 'sortableHelp')
  assert.equal(added.children[0].className, 'sortable-handle')
  added.focus()
  key(' ')
  key('Home')
  key('Enter')
  assert.equal(list.children[0], added)
  click('RemoveBtn')
  assert.equal(order(), original)
  assert.equal(get('Order').textContent, original)
  assert.equal(added.getAttribute('tabindex'), null)
  assert.equal(added.getAttribute('aria-roledescription'), null)
  assert.equal(get('RemoveBtn').disabled, true)
  assert.ok(list.children.some(item => item.getAttribute('tabindex') === '0'))
  for (let i = 0; i < 6; i++) {
    click('AddBtn')
    click('RemoveBtn')
  }
  assert.equal(log.length, 15)
  assert.ok(log.every(entry => entry.source === 'sortable-list'))
  assert.match(log.at(-1).message, /sync\(\) · 已移除附录 1/)
  assert.equal(get('EventCountPill').textContent, '最近事件 12 / 12')
  assert.deepEqual(get('EventLogList').children.map(row => row.children[0].textContent),
    log.slice(-12).reverse().map(entry => entry.message))
  click('ClearLogBtn')
  assert.equal(get('EventLogList').childElementCount, 0)
  assert.equal(get('EventCountPill').textContent, '最近事件 0 / 12')
  assert.equal(log.length, 15)
})

// 第 11 原语。直接运行页面内的焦点陷阱、dialog-sheet 源码和舞台接线。
const dialogSection = html.match(/<section\b[^>]*id="sec-dialog-sheet"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? ''
const dialogPanels = html.match(/<div id="dialogBackdrop"[\s\S]*?(?=  <!-- command-palette：)/)?.[0] ?? ''
const dialogSource = scripts.match(/\/\*\* primitives\/craft\/dialog-sheet\.mjs \*\/[\s\S]*?return attachDialogSheet;\s*\}\)\(\);/)?.[0] ?? ''
const dialogLab = scripts.match(/function mountDialogSheetLab\(\) \{[\s\S]*?\n      mountDialogSheetLab\(\);/)?.[0] ?? ''
const focusSource = scripts.slice(scripts.indexOf('const FOCUSABLE ='), scripts.indexOf('/** primitives/craft/roving-tabindex.mjs */'))

test('80. dialog-sheet 原样内联 JS 与 CSS，系统与模拟减弱动态均取消动画、过渡和位移', () => {
  const js = readFileSync(join(ROOT, 'primitives/craft/dialog-sheet.mjs'), 'utf8')
    .replace("import { attachFocusTrap } from './focus-trap.mjs'", '').trim().replace('export function', 'function')
  const css = readFileSync(join(ROOT, 'primitives/craft/dialog-sheet.css'), 'utf8').trimEnd()
  assert.ok(dialogSource.replace(/^ {8}/gm, '').includes(js))
  assert.ok(styles.replace(/^ {4}/gm, '').includes(css))
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?transition: none;\s*animation: none;\s*translate: none;/)
  assert.match(styles, /:root\[data-reduced-motion="true"\] \[data-craft-dialog-backdrop\]\[data-state\],\s*:root\[data-reduced-motion="true"\] \[data-craft-dialog-sheet\]\[data-placement\]\[data-state\]\s*\{\s*transition: none;\s*animation: none;\s*translate: none;/)
  const stage = styles.match(/\/\* 8\.12\. Primitive 11: dialog-sheet \*\/([\s\S]*?)\/\* ===/)?.[1]
  assert.ok(stage)
  const rules = css + stage
  assert.doesNotMatch(rules, /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch)|color)\(/i)
  for (const [, value] of rules.matchAll(/(?:^|[;{])\s*(?:color|accent-color|background(?:-color)?|border(?:-color|-inline-start)?|outline):([^;]+)/gm)) {
    assert.match(value, /var\(--[\w-]+\)\s*$/)
  }
  for (const [, token] of rules.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(styles.includes(token + ':'), token)
  assert.doesNotMatch(html, /\p{Emoji_Presentation}|\uFE0F/u)
  assert.doesNotMatch(dialogSection + dialogPanels, /\sstyle=|<dialog\b/i)
})

test('81. 十二项锚点切换标记唯一当前位置，沙盒具备具名双层面板与可复制的接入示例', () => {
  const { el } = comboboxEnv()
  const anchors = [...html.matchAll(/class="nav-anchor" href="(#[^"]+)"/g)].map(([, hash]) => Object.assign(el('a'), { hash }))
  const nav = scripts.match(/function syncNavigation\(\) \{[\s\S]*?\n      \}/)?.[0]
  const location = { hash: '' }
  const sync = new Function('anchors', 'location', nav + '\nreturn syncNavigation;')(anchors, location)
  for (const anchor of anchors) {
    location.hash = anchor.hash
    sync()
    assert.deepEqual(anchors.filter(item => item.getAttribute('aria-current') === 'location').map(item => item.hash), [anchor.hash])
  }
  assert.match(scripts, /addEventListener\('hashchange', syncNavigation\)/)
  assert.match(dialogSection, /role="radiogroup" aria-labelledby="dialogPlacementTitle"/)
  assert.match(dialogSection, /id="snippet-dialog-sheet"[\s\S]*?import \{ attachDialogSheet \}[\s\S]*?outer = attachDialogSheet[\s\S]*?inner = attachDialogSheet/)
  assert.match(dialogPanels, /id="dialogBackdrop"[\s\S]*?id="dialogPanel"[\s\S]*?id="dialogNestedBtn"[\s\S]*?id="dialogNestedBackdrop"[\s\S]*?id="dialogNestedPanel"/)
  assert.match(dialogSection, /id="dialogReturn" role="status"/)
})

function mountModalStage(markup, lab) {
  const { doc, pointer, el } = comboboxEnv()
  const byId = doc.getElementById
  const log = []
  doc.body = el('body')
  doc.documentElement = el('html')
  doc.activeElement = doc.body
  // 模拟视口滚动由 body 负责、存在经典滚动条，验证最后一层关闭才还原原始优先级。
  for (const node of [doc.documentElement, doc.body]) {
    const props = new Map()
    node.style = {
      getPropertyValue: name => props.get(name)?.[0] ?? '',
      getPropertyPriority: name => props.get(name)?.[1] ?? '',
      setProperty: (name, value, priority = '') => props.set(name, [value, priority]),
      removeProperty: name => props.delete(name),
    }
  }
  doc.body.style.setProperty('overflow-x', 'clip', 'important')
  doc.documentElement.clientWidth = 980
  doc.defaultView.innerWidth = 1000
  doc.defaultView.getComputedStyle = node => ({
    overflowY: node.style.getPropertyValue('overflow-y') || 'visible',
    scrollbarGutter: node.style.getPropertyValue('scrollbar-gutter') || 'auto',
  })

  // 仅解析舞台中用到的标签，保留实际嵌套、按钮顺序、属性与默认选项。
  const stack = [doc.body]
  for (const [, end, tag, attrs, label] of markup.matchAll(/<(\/?)(\w+)\b([^>]*)>([^<]*)/g)) {
    if (end) {
      assert.equal(stack.pop().tag, tag)
      continue
    }
    const node = el(tag)
    for (const [, name, value] of attrs.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) node.setAttribute(name, value ?? '')
    node.checked = node.hasAttribute('checked')
    node.value = node.getAttribute('value') ?? ''
    node.textContent = label.trim()
    node.tabIndex = tag === 'button' || tag === 'input' ? 0 : -1
    node.focus = () => {
      if (node.closest('[hidden], [inert]') || node === doc.activeElement) return
      const previous = doc.activeElement
      doc.activeElement = node
      pointer(previous, 'focusout')
      pointer(node, 'focusin')
    }
    stack.at(-1).append(node)
    if (tag !== 'input') stack.push(node)
  }
  assert.equal(stack.length, 1)
  const readCount = new Function('document', 'pushLog', 'formatTime',
    [focusSource, dialogSource, lab, 'return readDialogLockCount;'].join('\n'))(
    doc, (source, message) => log.push({ source, message }), () => '12:00:00')
  function click(id) {
    const node = byId(id)
    pointer(node, 'pointerdown')
    pointer(node, 'click')
  }
  function key(key, props = {}) { return pointer(doc.activeElement, 'keydown', { key, ...props }) }
  return { doc, byId, log, click, key, readCount, pointer }
}

function mountDialogStage() {
  const { doc, byId, log, click, key, readCount, pointer } = mountModalStage(dialogSection + dialogPanels, dialogLab)
  const radios = byId('dialogConfig').querySelectorAll('[name="dialogPlacement"]')
  function choose(value) {
    for (const radio of radios) radio.checked = radio.value === value
    pointer(radios.find(item => item.checked), 'change')
  }
  function toggle(id) {
    const node = byId(id)
    node.checked = !node.checked
    pointer(node, 'change')
  }
  function checkLock(count) {
    assert.equal(readCount(doc), count)
    assert.equal(doc.body.style.getPropertyValue('overflow-y'), count ? 'hidden' : '')
    assert.equal(doc.body.style.getPropertyValue('overflow-x'), count ? 'hidden' : 'clip')
    assert.equal(doc.body.style.getPropertyPriority('overflow-x'), 'important')
    assert.equal(doc.documentElement.style.getPropertyValue('scrollbar-gutter'), count ? 'stable' : '')
    const reading = '滚动锁 ' + count + ' · overflow-y · html visible / body ' + (count ? 'hidden' : 'visible')
    assert.equal(byId('dialogLocks').textContent, reading)
    if (count) assert.ok(byId(count === 2 ? 'dialogInnerStatus' : 'dialogOuterStatus').textContent.startsWith(reading))
  }
  return { doc, byId, log, radios, choose, toggle, click, key, checkLock }
}

test('82. dialog-sheet 四方向重挂，面板、遮罩、触发器与实时 ARIA 表逐列一致', () => {
  const { byId, radios, choose, click, log, checkLock } = mountDialogStage()
  assert.deepEqual(radios.map(item => item.value), ['center', 'right', 'left', 'bottom'])
  assert.deepEqual(radios.filter(item => item.checked).map(item => item.value), ['center'])
  function check(index, open, placement) {
    const prefix = index ? 'dialogNested' : 'dialog'
    const trigger = byId(index ? 'dialogNestedBtn' : 'dialogOpenBtn')
    const panel = byId(prefix + 'Panel')
    const backdrop = byId(prefix + 'Backdrop')
    assert.ok(panel.contains(byId(panel.getAttribute('aria-labelledby'))))
    assert.ok(panel.contains(byId(panel.getAttribute('aria-describedby'))))
    assert.equal(trigger.getAttribute('aria-controls'), prefix + 'Panel')
    assert.equal(trigger.getAttribute('aria-expanded'), String(open))
    assert.equal(trigger.getAttribute('aria-haspopup'), 'dialog')
    assert.equal(panel.getAttribute('role'), 'dialog')
    assert.equal(panel.getAttribute('aria-modal'), 'true')
    assert.equal(panel.hasAttribute('data-craft-focus-trap'), open)
    assert.equal(panel.getAttribute('data-placement'), placement)
    assert.ok(backdrop.hasAttribute('data-craft-dialog-backdrop'))
    for (const node of [panel, backdrop]) {
      assert.equal(node.hidden, !open)
      assert.equal(node.getAttribute('data-state'), open ? 'open' : 'closed')
    }
    assert.deepEqual(byId('dialogAriaRows').children[index].children.map(cell => cell.textContent), [
      index ? '内层' : '外层', String(open), prefix + 'Panel', 'dialog', 'dialog', 'true', placement, open ? 'open' : 'closed',
    ])
  }
  for (const { value } of radios) {
    choose(value)
    check(0, false, value)
    click('dialogOpenBtn')
    check(0, true, value)
    click('dialogNestedBtn')
    check(1, true, 'center')
    check(0, true, value)
    click('dialogBackBtn')
    check(1, false, 'center')
    click('dialogCloseBtn')
    check(0, false, value)
    checkLock(0)
  }
  assert.equal(log.length, 16)
})

test('83. 嵌套滚动锁 0 → 1 → 2 → 1 → 0，双向 Tab 回绕，Escape 一次只关一层且先还焦', () => {
  const { doc, byId, click, key, checkLock, log } = mountDialogStage()
  const focus = id => assert.equal(doc.activeElement.getAttribute('id'), id)
  checkLock(0)
  click('dialogOpenBtn')
  checkLock(1)
  focus('dialogNestedBtn')
  assert.equal(key('Tab').defaultPrevented, false, '非边界交给浏览器')
  assert.ok(key('Tab', { shiftKey: true }).defaultPrevented)
  focus('dialogCloseBtn')
  assert.ok(key('Tab').defaultPrevented)
  focus('dialogNestedBtn')
  assert.match(byId('dialogOuterFocus').textContent, /打开二次弹窗 · Tab 回绕 2 次/)
  click('dialogNestedBtn')
  checkLock(2)
  focus('dialogBackBtn')
  key('Tab', { shiftKey: true })
  focus('dialogCloseAllBtn')
  key('Tab')
  focus('dialogBackBtn')
  assert.match(byId('dialogInnerFocus').textContent, /返回外层 · Tab 回绕 4 次/)
  for (const props of [{ repeat: true }, { isComposing: true }, { keyCode: 229 }]) {
    assert.equal(key('Escape', props).defaultPrevented, false)
    checkLock(2)
  }
  assert.ok(key('Escape').defaultPrevented)
  focus('dialogNestedBtn')
  checkLock(1)
  assert.match(byId('dialogOuterReturn').textContent, /内层已还焦 · 打开二次弹窗/)
  assert.ok(key('Escape').defaultPrevented)
  focus('dialogOpenBtn')
  checkLock(0)
  assert.match(byId('dialogReturn').textContent, /外层已还焦 · 打开面板/)
  assert.match(byId('dialogFocus').textContent, /未打开 · Tab 回绕 4 次/)
  assert.deepEqual(log.map(entry => entry.message.match(/滚动锁 (\d)/)[1]), ['1', '2', '1', '0'])
})

test('84. 两层独立响应 Escape 与遮罩开关，禁用时仍可用显式按钮逐层退出', () => {
  const { click, key, toggle, checkLock, log } = mountDialogStage()
  for (const [escape, backdrop] of [[true, true], [false, true], [false, false], [true, false]]) {
    click('dialogOpenBtn')
    click('dialogNestedBtn')
    for (const depth of [2, 1]) {
      checkLock(depth)
      const mask = depth === 2 ? 'dialogNestedBackdrop' : 'dialogBackdrop'
      if (!escape) assert.equal(key('Escape').defaultPrevented, false)
      if (!backdrop) click(mask)
      checkLock(depth)
      if (backdrop) click(mask)
      else if (escape) assert.ok(key('Escape').defaultPrevented)
      else click(depth === 2 ? 'dialogBackBtn' : 'dialogCloseBtn')
      checkLock(depth - 1)
    }
    toggle(escape === backdrop ? 'dialogCloseOnEscape' : 'dialogCloseOnBackdrop')
  }
  assert.equal(log.length, 16)
})

test('85. 全部关闭按内到外回调，事件仅保留最近 12 条，清空不影响侧栏或下次挂载', () => {
  const { doc, byId, click, choose, checkLock, log } = mountDialogStage()
  choose('left')
  for (let i = 0; i < 4; i++) {
    click('dialogOpenBtn')
    click('dialogNestedBtn')
    click('dialogCloseAllBtn')
    assert.equal(doc.activeElement.getAttribute('id'), 'dialogOpenBtn')
    checkLock(0)
  }
  assert.equal(log.length, 16)
  assert.ok(log.every(entry => entry.source === 'dialog-sheet'))
  assert.match(log.at(-2).message, /内层 · center · onOpenChange\(false\) · 滚动锁 1 · 内层已还焦/)
  assert.match(log.at(-1).message, /外层 · left · onOpenChange\(false\) · 滚动锁 0 · 外层已还焦/)
  const events = byId('dialogEventLogList')
  assert.deepEqual(events.children.map(row => row.children[0].textContent), log.slice(-12).reverse().map(entry => entry.message))
  assert.equal(byId('dialogEventCountPill').textContent, '最近事件 12 / 12')
  click('dialogClearLogBtn')
  assert.equal(events.childElementCount, 0)
  assert.equal(byId('dialogEventCountPill').textContent, '最近事件 0 / 12')
  assert.equal(log.length, 16)
  choose('bottom')
  click('dialogOpenBtn')
  assert.equal(events.childElementCount, 1)
  click('dialogCloseBtn')
  checkLock(0)
})

// 第 12 原语。复用双层面板测试的 DOM，运行内联 focus-trap、dialog-sheet、command-palette 和页面接线。
const commandSection = html.match(/<section\b[^>]*id="sec-command-palette"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? ''
const commandPanel = html.match(/<div id="commandPanel"[\s\S]*?(?=  <!-- Toast Live Region -->)/)?.[0] ?? ''
const commandSource = scripts.match(/\/\*\* primitives\/craft\/command-palette\.mjs \*\/[\s\S]*?return attachCommandPalette;\s*\}\)\(\);/)?.[0] ?? ''
const commandLab = scripts.match(/function mountCommandPaletteLab\(\) \{[\s\S]*?\n      mountCommandPaletteLab\(\);/)?.[0] ?? ''

test('86. command-palette 与原始 JS、CSS 一致，遮罩和面板均支持系统与模拟减弱动态', () => {
  const js = readFileSync(join(ROOT, 'primitives/craft/command-palette.mjs'), 'utf8')
    .replace("import { attachDialogSheet } from './dialog-sheet.mjs'", '').trim().replace('export function', 'function')
  const css = readFileSync(join(ROOT, 'primitives/craft/command-palette.css'), 'utf8').trimEnd()
  assert.ok(commandSource.replace(/^ {8}/gm, '').includes(js))
  assert.ok(styles.replace(/^ {4}/gm, '').includes(css))
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?transition: none;\s*animation: none;\s*translate: none;/)
  assert.match(styles, /:root\[data-reduced-motion="true"\] \[data-craft-dialog-backdrop\]\[data-state\]:has\(\+ \[data-craft-command-palette\]\),\s*:root\[data-reduced-motion="true"\] \[data-craft-command-palette\]\[data-placement\]\[data-state\]\s*\{\s*transition: none;\s*animation: none;\s*translate: none;/)
  const stage = styles.match(/\/\* 8\.13\. Primitive 12: command-palette \*\/([\s\S]*?)\/\* ===/)?.[1]
  assert.ok(stage)
  for (const [, token] of (css + stage).matchAll(/var\((--[\w-]+)\)/g)) assert.ok(styles.includes(token + ':'), token)
  assert.doesNotMatch(html, /十一大|十一个跨框架|>11 大交互原语/)
})

test('87. 命令面板具名、分组、空态和接入示例齐全，12 对源码与实验室逐一对应', () => {
  const craft = readdirSync(join(ROOT, 'primitives/craft'))
  const pairs = craft.filter(file => file.endsWith('.mjs') && craft.includes(file.replace(/\.mjs$/, '.css')))
  const sources = [...html.matchAll(/class="module-file">primitives\/craft\/([\w-]+)\.\{mjs,css\}/g)].map(([, name]) => name + '.mjs')
  assert.equal(pairs.length, 12)
  assert.deepEqual(sources.sort(), pairs.sort())
  assert.match(commandSection, /<h2 id="heading-command-palette">原语 12：command-palette/)
  assert.match(commandSection, /aria-keyshortcuts="Meta\+K Control\+K"/)
  assert.match(commandSection, /id="snippet-command-palette"[\s\S]*?command-palette\.css'[\s\S]*?import \{ attachCommandPalette \}[\s\S]*?palette = attachCommandPalette[\s\S]*?palette\.sync\(\)/)
  assert.match(commandPanel, /id="commandPanel" aria-label="[^"]+" hidden/)
  assert.match(commandPanel, /<input [^>]*aria-label="[^"]+"/)
  assert.match(commandPanel, /role="listbox" aria-label="[^"]+"/)
  assert.equal(commandPanel.match(/role="group" aria-label="[^"]+"/g).length, 2)
  assert.match(commandPanel, /data-keywords="[^"]+" aria-disabled="true"/)
  assert.match(commandPanel, /data-empty hidden/)
})

function mountCommandStage() {
  const filters = html.match(/<div class="log-filters"[\s\S]*?<\/div>/)[0]
  const toolbar = '<button id="themeToggleBtn"></button><button id="motionToggleBtn"></button>'
  const stage = mountModalStage(toolbar + commandSection + filters + commandPanel, commandSource + '\n' + commandLab)
  const { byId, pointer } = stage
  const actions = []
  for (const button of [byId('themeToggleBtn'), byId('motionToggleBtn'), ...byId('logFilterBar').children]) {
    button.addEventListener('click', () => actions.push(button.getAttribute('data-log-filter') || button.getAttribute('id')))
  }
  const input = byId('commandInput')
  const panel = byId('commandPanel')
  const list = byId('commandList')
  const trigger = byId('commandOpenBtn')
  const empty = byId('commandEmpty')
  const query = (text, props) => {
    input.value = text
    pointer(input, 'input', props)
  }
  function check(open, activeId = null) {
    assert.equal(panel.hidden, !open)
    assert.equal(panel.previousElementSibling.hidden, !open)
    assert.equal(panel.getAttribute('role'), 'dialog')
    assert.equal(panel.getAttribute('aria-modal'), 'true')
    assert.equal(trigger.getAttribute('aria-expanded'), String(open))
    assert.equal(trigger.getAttribute('aria-controls'), 'commandPanel')
    assert.equal(input.getAttribute('role'), 'combobox')
    assert.equal(input.getAttribute('aria-expanded'), String(open))
    assert.equal(input.getAttribute('aria-controls'), 'commandList')
    assert.equal(input.getAttribute('aria-activedescendant'), activeId)
    assert.equal(byId('commandExpanded').textContent, String(open))
    assert.equal(byId('commandActive').textContent, activeId || '—')
    assert.equal(byId('commandSelected').textContent, activeId ? 'true' : '—')
    const selected = list.querySelectorAll('[aria-selected="true"]')
    assert.deepEqual(selected.map(item => item.getAttribute('id')), activeId ? [activeId] : [])
    if (activeId) assert.equal(selected[0].getAttribute('data-command-active'), 'true')
    assert.equal(stage.readCount(stage.doc), Number(open))
  }
  return { ...stage, actions, input, panel, list, trigger, empty, query, check }
}

test('88. 按钮与 Meta+K / Ctrl+K 开关、连发保护、可编辑区域避让和原焦点恢复', () => {
  const { doc, byId, trigger, input, key, pointer, click, check, panel } = mountCommandStage()
  check(false)
  click('commandOpenBtn')
  check(true, 'cmdTheme')
  assert.equal(doc.activeElement, input)
  assert.equal(key('k', { metaKey: true, repeat: true }).defaultPrevented, true)
  check(true, 'cmdTheme')
  key('K', { metaKey: true })
  check(false)
  assert.equal(doc.activeElement, trigger)
  assert.match(byId('commandReturn').textContent, /commandOpenBtn/)
  assert.equal(pointer(input, 'keydown', { key: 'k', ctrlKey: true }).defaultPrevented, false)
  const origin = byId('themeToggleBtn')
  origin.focus()
  for (const modifier of ['metaKey', 'ctrlKey']) {
    assert.equal(key('k', { [modifier]: true }).defaultPrevented, true)
    check(true, 'cmdTheme')
    assert.equal(doc.activeElement, input)
    key('k', { [modifier]: true })
    check(false)
    assert.equal(doc.activeElement, origin)
  }
  click('commandOpenBtn')
  pointer(panel.previousElementSibling, 'click')
  check(false)
  assert.equal(doc.activeElement, trigger)
})

test('89. 跳字、全角归一化与多词命中，隐藏空组，空态下 Escape 先清空再关闭', () => {
  const { doc, byId, click, key, list, empty, query, input, trigger, check } = mountCommandStage()
  const [view, logs] = list.querySelectorAll('[role="group"]')
  assert.equal(list.contains(empty), false)
  click('commandOpenBtn')
  query('ＴＨＭ 深浅')
  check(true, 'cmdTheme')
  assert.equal(view.hidden, false)
  assert.equal(logs.hidden, true)
  assert.equal(byId('commandCount').textContent, '1 / 5')
  query('日志')
  check(true, 'cmdPalette')
  assert.equal(view.hidden, true)
  assert.equal(logs.hidden, false)
  query('无结果')
  check(true)
  assert.ok(view.hidden && logs.hidden && !empty.hidden)
  key('Enter')
  check(true)
  assert.equal(key('Escape').defaultPrevented, true)
  check(true, 'cmdTheme')
  assert.equal(input.value, '')
  assert.ok(!view.hidden && !logs.hidden && empty.hidden)
  assert.equal(doc.activeElement, input)
  key('Escape')
  check(false)
  assert.equal(doc.activeElement, trigger)
})

test('90. 循环导航跳过禁用项，拒绝禁用点击和重复 Enter，关闭还焦后执行真实控件动作', () => {
  const { doc, click, key, query, check, actions, trigger, input, log, empty } = mountCommandStage()
  click('commandOpenBtn')
  for (const [press, id] of [['ArrowUp', 'cmdAll'], ['ArrowDown', 'cmdTheme'], ['End', 'cmdAll'],
    ['Home', 'cmdTheme'], ['ArrowDown', 'cmdMotion'], ['ArrowDown', 'cmdPalette']]) {
    key(press)
    check(true, id)
  }
  query('export')
  assert.ok(empty.hidden)
  click('cmdExport')
  key('Enter')
  check(true)
  assert.deepEqual(actions, [])
  query('thm')
  key('Enter', { repeat: true })
  check(true, 'cmdTheme')
  key('Enter')
  check(false)
  assert.deepEqual(actions, ['themeToggleBtn'])
  assert.equal(doc.activeElement, trigger)
  assert.match(log.at(-2).message, /onOpenChange\(false\).*commandOpenBtn/)
  assert.match(log.at(-1).message, /onSelect\(theme\)/)
  click('commandOpenBtn')
  assert.equal(input.value, '')
  click('cmdPalette')
  assert.deepEqual(actions, ['themeToggleBtn', 'command-palette'])
  check(false)
})

test('91. 输入法组词期间不执行、关闭或过滤，提交后按新词过滤并防护 229', () => {
  const { byId, click, input, key, query, check, actions, pointer } = mountCommandStage()
  click('commandOpenBtn')
  pointer(input, 'compositionstart')
  query('日志', { isComposing: true })
  assert.match(byId('commandSummary').textContent, /5 \/ 5 · 组词中/)
  for (const press of ['ArrowDown', 'Escape', 'Enter']) key(press)
  key('k', { ctrlKey: true })
  check(true, 'cmdTheme')
  assert.equal(input.value, '日志')
  pointer(input, 'compositionend')
  check(true, 'cmdPalette')
  assert.equal(byId('commandCount').textContent, '3 / 5')
  for (const props of [{ isComposing: true }, { keyCode: 229 }]) {
    key('Enter', props)
    key('Escape', props)
    key('k', { ...props, metaKey: true })
    check(true, 'cmdPalette')
  }
  assert.deepEqual(actions, [])
})

test('92. 在空结果中动态添加、移除与重新添加，sync() 恢复分组、关联 ID 和搜索焦点', () => {
  const { doc, byId, list, input, empty, click, query, key, check, actions } = mountCommandStage()
  click('commandOpenBtn')
  query('对话框')
  assert.ok(!empty.hidden && byId('commandLogGroup').hidden)
  for (let i = 0; i < 2; i++) {
    byId('commandToggleBtn').focus()
    click('commandToggleBtn')
    const option = list.querySelector('[data-value="dialog-sheet"]')
    const id = option.getAttribute('id')
    assert.ok(id)
    check(true, id)
    assert.equal(doc.activeElement, input)
    assert.equal(input.value, '对话框')
    assert.equal(byId('commandCount').textContent, '1 / 6')
    assert.ok(empty.hidden && !byId('commandLogGroup').hidden)
    if (i === 0) {
      click('commandToggleBtn')
      check(true)
      assert.equal(byId('commandCount').textContent, '0 / 5')
      assert.ok(!empty.hidden && byId('commandLogGroup').hidden)
      assert.ok(!list.contains(option))
      assert.equal(option.getAttribute('aria-selected'), null)
    }
  }
  key('Enter')
  check(false)
  assert.deepEqual(actions, ['dialog-sheet'])
})

test('93. 命令事件与侧栏同源、逆序保留最近 12 条，清空不影响侧栏与后续操作', () => {
  const { byId, click, key, log, check } = mountCommandStage()
  click('commandOpenBtn')
  for (let i = 0; i < 15; i++) key('ArrowDown')
  click('commandCloseBtn')
  check(false)
  const events = byId('commandEventLogList')
  const pill = byId('commandEventCountPill')
  assert.equal(log.length, 17)
  assert.ok(log.every(item => item.source === 'command-palette'))
  assert.deepEqual(events.children.map(row => row.textContent), log.slice(-12).reverse().map(item => item.message))
  assert.equal(pill.textContent, '最近事件 12 / 12')
  click('commandClearLogBtn')
  assert.equal(log.length, 17)
  assert.equal(events.childElementCount, 0)
  assert.equal(pill.textContent, '最近事件 0 / 12')
  click('commandOpenBtn')
  assert.equal(events.childElementCount, 1)
  assert.equal(events.children[0].textContent, log.at(-1).message)
})
