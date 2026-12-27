import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { BUILTIN_REGISTRY, scanSource, verify } from '../scripts/verify-invariants.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const REVIEW_REL = 'design/p2-wave4-components-review.html'
const REVIEW_PATH = join(ROOT, REVIEW_REL)
const html = readFileSync(REVIEW_PATH, 'utf8')

function extractBlocks(source, tag) {
  const re = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'gi')
  const blocks = []
  let m
  while ((m = re.exec(source))) blocks.push(m[1])
  return blocks
}

const styles = extractBlocks(html, 'style').join('\n')
const scripts = extractBlocks(html, 'script').join('\n')

const CLASSIC_APP_IDS = [
  'classic-filter-bar',
  'classic-carousel-slider',
  'classic-collapsible-sidebar',
  'classic-status-badge-matrix',
  'classic-copy-code-block',
  'classic-currency-input',
  'classic-keyboard-shortcut-bar',
  'classic-inline-editable-field',
]

const CLASSIC_CHART_IDS = [
  'classic-sparkline-bar',
  'classic-segmented-progress',
  'classic-comparison-meter',
  'classic-audit-log-list',
  'classic-pivot-summary-table',
  'classic-step-timeline-horizontal',
  'classic-tag-cloud-filter',
  'classic-json-tree-inspector',
]

const POPULAR_MOTION_IDS = [
  'popular-aurora-banner',
  'popular-flip-words-hero',
  'popular-spotlight-pricing-card',
  'popular-elastic-tabs',
  'popular-ai-prompt-enhancer',
  'popular-expandable-bento-tile',
  'popular-live-pulse-feed',
  'popular-ai-model-selector',
]

const PAGE_BLOCK_IDS = [
  'block-saas-integrations-hub',
  'block-analytics-funnel-report',
  'block-project-roadmap-board',
  'block-customer-support-inbox',
  'block-file-manager-browser',
  'block-calendar-schedule-week',
  'block-profile-account-security',
  'block-ai-workflow-builder',
]

const ALL_32_IDS = [
  ...CLASSIC_APP_IDS,
  ...CLASSIC_CHART_IDS,
  ...POPULAR_MOTION_IDS,
  ...PAGE_BLOCK_IDS,
]

const SHOWPIECE_IDS = ['popular-spotlight-pricing-card', 'popular-expandable-bento-tile']

test('1. 审查页单文件存在且为合法 HTML5 中文文档', () => {
  assert.ok(existsSync(REVIEW_PATH), `${REVIEW_REL} 必须存在`)
  assert.match(html, /^<!doctype html>/i)
  assert.match(html, /<html\b[^>]*\blang="zh-CN"/i)
  assert.match(html, /<title>[^<]*32[^<]*<\/title>/)
  assert.ok(html.includes('<link rel="icon" href="data:,">'))
})

test('2. 严格零 http/https 外部链接依赖', () => {
  const urls = html.match(/https?:\/\/[^\s"'<>)]+/gi) ?? []
  assert.deepEqual(urls, [], `不应存在任何 http/https 外链，发现: ${urls.join(', ')}`)
  assert.doesNotMatch(html, /(?:href|src)\s*=\s*["']https?:\/\//i)
  assert.doesNotMatch(html, /url\(\s*["']?https?:\/\//i)
})

test('3. 零外部 CDN 样式表、脚本、@import 与 @font-face 引入', () => {
  assert.doesNotMatch(html, /<link\b[^>]*rel=["']stylesheet["']/i)
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc=/i)
  assert.doesNotMatch(styles, /@import\b/i)
  assert.doesNotMatch(styles, /@font-face\b/i)
})

test('4. 完整包含经典应用效率 8 款组件 ID 与交互样板', () => {
  assert.equal(CLASSIC_APP_IDS.length, 8)
  for (const id of CLASSIC_APP_IDS) {
    assert.ok(html.includes(`data-item-id="${id}"`), `缺少样板卡片 data-item-id="${id}"`)
    assert.ok(html.includes(`data-pick="${id}"`), `缺少选品复选框 data-pick="${id}"`)
  }
})

test('5. 完整包含经典数据图表 8 款组件 ID 与交互样板', () => {
  assert.equal(CLASSIC_CHART_IDS.length, 8)
  for (const id of CLASSIC_CHART_IDS) {
    assert.ok(html.includes(`data-item-id="${id}"`), `缺少样板卡片 data-item-id="${id}"`)
    assert.ok(html.includes(`data-pick="${id}"`), `缺少选品复选框 data-pick="${id}"`)
  }
})

test('6. 完整包含热门动效与 AI 8 款组件 ID，且精准标注 2 款 Showpiece ★', () => {
  assert.equal(POPULAR_MOTION_IDS.length, 8)
  for (const id of POPULAR_MOTION_IDS) {
    assert.ok(html.includes(`data-item-id="${id}"`), `缺少样板卡片 data-item-id="${id}"`)
    assert.ok(html.includes(`data-pick="${id}"`), `缺少选品复选框 data-pick="${id}"`)
  }
  for (const spId of SHOWPIECE_IDS) {
    const re = new RegExp(`data-item-id="${spId}"[^>]*data-showpiece="true"`)
    assert.match(html, re, `${spId} 必须标记 data-showpiece="true"`)
  }
  const allShowpieceMatches = html.match(/data-showpiece="true"/g) ?? []
  assert.equal(allShowpieceMatches.length, 2, `单页 Showpiece ★ 必须严格为 2 款，实际 ${allShowpieceMatches.length}`)
})

test('7. 完整包含高频业务区块 8 款 ID 与交互样板', () => {
  assert.equal(PAGE_BLOCK_IDS.length, 8)
  for (const id of PAGE_BLOCK_IDS) {
    assert.ok(html.includes(`data-item-id="${id}"`), `缺少样板卡片 data-item-id="${id}"`)
    assert.ok(html.includes(`data-pick="${id}"`), `缺少选品复选框 data-pick="${id}"`)
  }
})

test('8. 全页精确覆盖 Wave 4 全部 32 款唯一组件/区块 ID（无重复、无遗漏）', () => {
  const cardIds = [...html.matchAll(/data-item-id="([^"]+)"/g)].map((m) => m[1])
  assert.equal(cardIds.length, 32, `样板卡片总数应为 32，实际 ${cardIds.length}`)
  assert.deepEqual([...new Set(cardIds)].sort(), [...ALL_32_IDS].sort())
})

test('9. 提供分类筛选、关键字实时搜索与仅看 Showpiece ★ 过滤', () => {
  for (const cat of ['all', 'classic-app', 'classic-chart', 'popular-motion', 'page-block']) {
    assert.ok(html.includes(`data-cat-filter="${cat}"`), `缺少分类筛选按钮 ${cat}`)
  }
  assert.ok(html.includes('id="showpieceOnlyBtn"'), '缺少仅看 Showpiece ★ 过滤开关')
  assert.ok(html.includes('id="keywordSearch"'), '缺少关键字实时搜索输入框')
  assert.ok(html.includes('id="matchCounter"'), '缺少筛选结果计数徽标')
  assert.match(scripts, /function applyFilter/)
})

test('10. 支持 Light / Dark 切换、6 套代表预设双模换肤与 prefers-reduced-motion 模拟开关', () => {
  assert.ok(html.includes('data-mode-btn="light"') && html.includes('data-mode-btn="dark"'), '应提供浅色/深色切换按钮')
  assert.ok(styles.includes('html.dark { color-scheme: dark; }'), '应声明 html.dark 深色配色方案')
  assert.match(scripts, /document\.documentElement\.classList\.toggle\('dark'/)
  assert.ok(html.includes('id="reducedMotionToggle"'), '应提供 prefers-reduced-motion 模拟开关')
  assert.ok(styles.includes(':root[data-reduced-motion="true"]'), '应支持模拟减少动态的 CSS 降级作用域')

  for (const preset of ['PRO-02', 'CRE-09', 'EDIT-16', 'FIN-17', 'GOV-01', 'DATA-11']) {
    assert.ok(html.includes(`data-preset-btn="${preset}"`), `应包含预设切换按钮 ${preset}`)
    assert.ok(styles.includes(`:root[data-preset="${preset}"]`), `样式应含 ${preset} 浅色 Token 作用域`)
    assert.ok(styles.includes(`:root[data-preset="${preset}"].dark`), `样式应含 ${preset} 深色 Token 作用域`)
  }
})

test('11. 包含选品清单抽屉、Showpiece ★ 预算指示器与 CLI 导出自动拼装复制能力', () => {
  assert.ok(html.includes('id="topShowpieceBudget"'), '顶部应包含 Showpiece ★ 预算指示器')
  assert.ok(html.includes('id="cartShowpieceBadge"'), '清单面板应包含 Showpiece ★ 预算指示器')
  assert.ok(html.includes('id="selectionCartPanel"'), '应包含选品清单侧栏面板')
  assert.ok(html.includes('id="cliExportPreview"'), '应包含 CLI 导出命令预览区')
  assert.ok(html.includes('id="copyCliCommandBtn"'), '应包含一键复制 CLI 按钮')
  assert.ok(html.includes('id="copySelectionSummaryBtn"'), '应包含一键复制清单摘要按钮')
  assert.match(scripts, /function buildCliCommand/)
  assert.match(scripts, /hub\.mjs export/)
  assert.match(scripts, /--components/)
  assert.match(scripts, /--blocks/)
  assert.match(scripts, /async function copyText/)
})

test('12. 完整键盘可达性、无障碍语义属性与 prefers-reduced-motion 降级声明', () => {
  assert.ok(html.includes('class="skip-link"'), '应提供跳过导航直达主画布链接')
  assert.ok(styles.includes(':focus-visible'), '应定义清晰可见的键盘焦点样式')
  assert.ok(html.includes('aria-live="polite"'), '应为动态反馈提供 aria-live 播报')
  assert.ok(html.includes('role="tablist"') && html.includes('role="tabpanel"'), '弹性选项卡应声明标准 tablist/tabpanel 语义')
  assert.ok(html.includes('role="tree"'), 'JSON 树形检视器应声明 role="tree"')
  assert.ok(html.includes('role="progressbar"'), '进度条与安全评分应声明 role="progressbar"')
  assert.match(styles, /@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)/, '必须包含 prefers-reduced-motion: reduce 媒体查询')
  assert.match(styles, /animation:\s*none\s*!important/)
  assert.match(styles, /transition:\s*none\s*!important/)
  assert.match(scripts, /prefers-reduced-motion:\s*reduce/, '脚本动效循环亦须尊重 prefers-reduced-motion')
})

test('13. 业务 CSS 与页面标记 100% 遵循语义 CSS Token（scanSource 0 errors / 0 warnings）', () => {
  const marker = '/* === END TOKEN SCOPES === */'
  const idx = styles.indexOf(marker)
  assert.ok(idx > 0, '样式表应包含 Token 作用域分隔标记')
  const businessCss = styles.slice(idx + marker.length)
  const bodyHtml = html.slice(html.indexOf('<body'))
  const synthetic = `<style>\n${businessCss}\n</style>\n${bodyHtml}`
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
  scanSource(synthetic, 'p2-wave4-business-check.html', ctx, report)
  assert.deepEqual(report.errors, [], `业务样式/标记存在 Token 漂移违规: ${JSON.stringify(report.errors)}`)
  assert.deepEqual(report.warnings, [], `业务样式/标记存在告警: ${JSON.stringify(report.warnings)}`)
})

test('14. 内联脚本语法合法，可直接编译且无语法错误', () => {
  assert.ok(scripts.trim().length > 0, '应包含内联交互脚本')
  assert.doesNotThrow(() => new Function(scripts), '内联脚本必须无语法错误')
})

test('15. 通过 verify-invariants.mjs 确定性门禁（API 与 CLI 均 0 errors / 0 warnings）', () => {
  const apiResult = verify({ target: ROOT, files: [REVIEW_REL] })
  assert.equal(apiResult.exitCode, 0, `API exitCode 应为 0，实际 ${apiResult.exitCode}`)
  assert.equal(apiResult.summary.errors, 0, `API errors 应为 0: ${JSON.stringify(apiResult.violations)}`)
  assert.equal(apiResult.summary.warnings, 0, `API warnings 应为 0: ${JSON.stringify(apiResult.warnings)}`)

  const cli = spawnSync(
    process.execPath,
    ['scripts/verify-invariants.mjs', '--target', '.', '--files', REVIEW_REL, '--json'],
    { cwd: ROOT, encoding: 'utf8' }
  )
  assert.equal(cli.status, 0, cli.stderr || cli.stdout)
  const report = JSON.parse(cli.stdout)
  assert.equal(report.ok, true)
  assert.equal(report.summary.errors, 0)
  assert.equal(report.summary.warnings, 0)
})
