import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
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

test('1. 实验室单文件存在且为有效 HTML5 五大原语文档', () => {
  assert.ok(existsSync(PLAYGROUND_PATH), 'design/primitives-playground.html 必须存在')
  assert.match(html, /^<!doctype html>/i)
  assert.match(html, /<html\s+lang="zh-CN">/i)
  assert.match(html, /<title>[^<]*五大跨框架交互原语实验室[^<]*<\/title>/)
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

test('4. 涵盖全部 5 个跨框架交互原语标识与内联函数实现', () => {
  for (const name of ['press', 'active-switch', 'focus-trap', 'roving-tabindex', 'disclosure']) {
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
  ]) {
    assert.ok(scripts.includes(fn), `内联脚本应包含原语实现: ${fn}`)
  }
})

test('5. 涵盖全部 5 个原语样式契约并与 roving-tabindex.css / disclosure.css 对齐', () => {
  const selectors = [
    '[data-craft-press]',
    '[data-craft-press][data-pressed="true"]',
    '[data-craft-switch-item]',
    '[data-craft-switch-item][data-active="true"]::after',
    '[data-craft-focus-trap]:focus-visible',
    '[data-roving-active="true"]:focus-visible',
    '[data-disclosure-state="closed"][hidden]',
    '[data-craft-disclosure]:focus-visible',
  ]
  for (const sel of selectors) {
    assert.ok(styles.includes(sel), `样式表应包含原语契约选择器: ${sel}`)
  }
  const rovingCss = readFileSync(join(ROOT, 'primitives/craft/roving-tabindex.css'), 'utf8')
  assert.ok(rovingCss.includes('[data-roving-active="true"]:focus-visible'))
  assert.match(styles, /\[data-roving-active="true"\]:focus-visible\s*\{[\s\S]*?outline:\s*calc\(var\(--density-unit\)\s*\/\s*2\)\s+solid\s+var\(--ring\)/)
})

test('6. 涵盖 5 个原语导航锚点、分区卡片与可复制接入代码片段', () => {
  for (const id of ['sec-press', 'sec-switch', 'sec-trap', 'sec-roving', 'sec-disclosure']) {
    assert.ok(html.includes(`href="#${id}"`), `顶部导航应包含锚点 #${id}`)
    assert.ok(html.includes(`id="${id}"`), `主体应包含分区 id="${id}"`)
  }
  for (const snippet of ['snippet-press', 'snippet-switch', 'snippet-trap', 'snippet-roving', 'snippet-disclosure']) {
    assert.ok(html.includes(`id="${snippet}"`), `应包含可复制代码片段 #${snippet}`)
    assert.ok(html.includes(`data-copy-target="${snippet}"`), `应包含对应复制按钮 ${snippet}`)
  }
  assert.ok(html.includes('data-log-filter="roving-tabindex"'), '右侧日志面板应支持 roving-tabindex 筛选')
  assert.ok(html.includes('data-log-filter="disclosure"'), '右侧日志面板应支持 disclosure 筛选')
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
  assert.ok(reducedMatches.length >= 6, `应为 5 个原语与全局滚动提供 prefers-reduced-motion 降级声明，当前仅 ${reducedMatches.length} 处`)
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
