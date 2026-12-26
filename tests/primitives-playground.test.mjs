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

test('1. 实验室单文件存在且为有效 HTML5 四大原语文档', () => {
  assert.ok(existsSync(PLAYGROUND_PATH), 'design/primitives-playground.html 必须存在')
  assert.match(html, /^<!doctype html>/i)
  assert.match(html, /<html\s+lang="zh-CN">/i)
  assert.match(html, /<title>[^<]*四大跨框架交互原语实验室[^<]*<\/title>/)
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

test('4. 涵盖全部 4 个跨框架交互原语标识与内联函数实现', () => {
  for (const name of ['press', 'active-switch', 'focus-trap', 'roving-tabindex']) {
    assert.ok(html.includes(name), `页面应包含原语标识: ${name}`)
    assert.ok(html.includes(`primitives/craft/${name}.{mjs,css}`), `页面应标明原语源码路径: ${name}`)
  }
  for (const fn of ['function attachPress', 'function attachActiveSwitch', 'function attachFocusTrap', 'function attachRovingTabindex']) {
    assert.ok(scripts.includes(fn), `内联脚本应包含原语实现: ${fn}`)
  }
})

test('5. 涵盖全部 4 个原语样式契约并与 roving-tabindex.css 对齐', () => {
  const selectors = [
    '[data-craft-press]',
    '[data-craft-press][data-pressed="true"]',
    '[data-craft-switch-item]',
    '[data-craft-switch-item][data-active="true"]::after',
    '[data-craft-focus-trap]:focus-visible',
    '[data-roving-active="true"]:focus-visible',
  ]
  for (const sel of selectors) {
    assert.ok(styles.includes(sel), `样式表应包含原语契约选择器: ${sel}`)
  }
  const rovingCss = readFileSync(join(ROOT, 'primitives/craft/roving-tabindex.css'), 'utf8')
  assert.ok(rovingCss.includes('[data-roving-active="true"]:focus-visible'))
  assert.match(styles, /\[data-roving-active="true"\]:focus-visible\s*\{[\s\S]*?outline:\s*calc\(var\(--density-unit\)\s*\/\s*2\)\s+solid\s+var\(--ring\)/)
})

test('6. 涵盖 4 个原语导航锚点、分区卡片与可复制接入代码片段', () => {
  for (const id of ['sec-press', 'sec-switch', 'sec-trap', 'sec-roving']) {
    assert.ok(html.includes(`href="#${id}"`), `顶部导航应包含锚点 #${id}`)
    assert.ok(html.includes(`id="${id}"`), `主体应包含分区 id="${id}"`)
  }
  for (const snippet of ['snippet-press', 'snippet-switch', 'snippet-trap', 'snippet-roving']) {
    assert.ok(html.includes(`id="${snippet}"`), `应包含可复制代码片段 #${snippet}`)
    assert.ok(html.includes(`data-copy-target="${snippet}"`), `应包含对应复制按钮 ${snippet}`)
  }
  assert.ok(html.includes('data-log-filter="roving-tabindex"'), '右侧日志面板应支持 roving-tabindex 筛选')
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
  assert.ok(reducedMatches.length >= 5, `应为 4 个原语与全局滚动提供 prefers-reduced-motion 降级声明，当前仅 ${reducedMatches.length} 处`)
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
