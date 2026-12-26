import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { loadHub } from '../scripts/hub.mjs'
import { BUILTIN_REGISTRY, scanSource, verify } from '../scripts/verify-invariants.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const REVIEW_REL = 'design/m3-batch2-review.html'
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
const eduPreset = JSON.parse(readFileSync(join(ROOT, 'presets/EDU-19.preset.json'), 'utf8'))
const medPreset = JSON.parse(readFileSync(join(ROOT, 'presets/MED-20.preset.json'), 'utf8'))
const { catalog, contrasts } = loadHub()

test('1. 审查页单文件存在且为合法 HTML5 中文文档', () => {
  assert.ok(existsSync(REVIEW_PATH), `${REVIEW_REL} 必须存在`)
  assert.match(html, /^<!doctype html>/i)
  assert.match(html, /<html\b[^>]*\blang="zh-CN"/i)
  assert.match(html, /<title>[^<]*EDU-19[^<]*MED-20[^<]*<\/title>/)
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

test('4. 完整覆盖 EDU-19 标识、中文名与四维信息（与候选 JSON 对齐）', () => {
  assert.ok(html.includes(eduPreset.id), '应包含 EDU-19 编号')
  assert.ok(html.includes(eduPreset.name), `应包含 EDU-19 名称 ${eduPreset.name}`)
  for (const val of Object.values(eduPreset.dims)) {
    assert.ok(html.includes(val), `应包含 EDU-19 维度值 ${val}`)
  }
  assert.ok(styles.includes(`[data-palette="${eduPreset.dims.palette}"]`), '样式应含 ink-night 浅色作用域')
  assert.ok(styles.includes(`.dark [data-palette="${eduPreset.dims.palette}"]`), '样式应含 ink-night 深色作用域')
  assert.ok(styles.includes(`[data-surface="${eduPreset.dims.surface}"]`), '样式应含 inset 表面作用域')
  assert.ok(styles.includes(`[data-density="${eduPreset.dims.density}"]`), '样式应含 spacious 密度作用域')
  assert.ok(styles.includes(`[data-typo="${eduPreset.dims.typography}"]`), '样式应含 humanist 字体作用域')
})

test('5. 完整覆盖 MED-20 标识、中文名与四维信息（与候选 JSON 对齐）', () => {
  assert.ok(html.includes(medPreset.id), '应包含 MED-20 编号')
  assert.ok(html.includes(medPreset.name), `应包含 MED-20 名称 ${medPreset.name}`)
  for (const val of Object.values(medPreset.dims)) {
    assert.ok(html.includes(val), `应包含 MED-20 维度值 ${val}`)
  }
  assert.ok(styles.includes(`[data-palette="${medPreset.dims.palette}"]`), '样式应含 graphite 浅色作用域')
  assert.ok(styles.includes(`.dark [data-palette="${medPreset.dims.palette}"]`), '样式应含 graphite 深色作用域')
  assert.ok(styles.includes(`[data-surface="${medPreset.dims.surface}"]`), '样式应含 flat 表面作用域')
  assert.ok(styles.includes(`[data-density="${medPreset.dims.density}"]`), '样式应含 comfortable 密度作用域')
  assert.ok(styles.includes(`[data-typo="${medPreset.dims.typography}"]`), '样式应含 neutral-sans 字体作用域')
})

test('6. 与 18 套正式预设中距离最近预设并排对比（EDU-19→DESK-08/DATA-12，MED-20→GOV-01/PRO-02）', () => {
  // 审查页制作时的正式库为 18 套；两套候选转正后，对照基线仍固定为这 18 套。
  const frozen = catalog.presets.filter((p) => Number(p.id.split('-')[1]) <= 18)
  assert.equal(frozen.length, 18)
  for (const neighbor of ['DESK-08', 'DATA-12', 'MOB-14', 'GOV-01', 'PRO-02', 'PRO-15', 'A11Y-13', 'DESK-07', 'READ-05']) {
    const formal = frozen.find((p) => p.id === neighbor)
    assert.ok(formal, `正式库应存在 ${neighbor}`)
    assert.ok(scripts.includes(`'${neighbor}'`), `对照数据应覆盖正式近邻 ${neighbor}`)
  }
  assert.ok(html.includes('id="toggle-compare"'), '应提供并排对比开关')
  assert.ok(html.includes('id="pick-EDU-19"') && html.includes('id="pick-MED-20"'), '应提供两套候选的对照预设选择器槽位')
  assert.ok(html.includes('class="is-compare"'), '默认应处于并排对比视图')
})

test('7. 包含四维差异对比表（palette / surface / density / typography）与总览矩阵', () => {
  for (const axis of ['palette', 'surface', 'density', 'typography']) {
    assert.ok(html.includes(axis), `页面应显式展示四维键名 ${axis}`)
  }
  assert.ok(html.includes('id="diff-EDU-19"'), '应包含 EDU-19 四维差异对比表容器')
  assert.ok(html.includes('id="diff-MED-20"'), '应包含 MED-20 四维差异对比表容器')
  assert.ok(html.includes('id="matrix"') && html.includes('id="matrix-body"'), '应包含四维差异总览表')
  assert.match(scripts, /function renderDiffTable/)
})

test('8. 支持实时 Light / Dark 双模式切换与各自默认模式预览', () => {
  assert.ok(html.includes('id="mode-light"') && html.includes('data-mode-btn="light"'), '应包含浅色 Light 切换按钮')
  assert.ok(html.includes('id="mode-dark"') && html.includes('data-mode-btn="dark"'), '应包含深色 Dark 切换按钮')
  assert.ok(html.includes('id="mode-default"') && html.includes('data-mode-btn="default"'), '应包含各自默认模式按钮')
  assert.ok(styles.includes('html.dark { color-scheme: dark; }'), '应声明 html.dark 深色配色方案')
  assert.match(scripts, /document\.documentElement\.classList\.toggle\('dark'/)
})

test('9. 内置 EDU-19 高保真领域业务切片（课程大纲进度卡、测验反馈、讲师笔记区）', () => {
  assert.ok(html.includes('id="scene-EDU-19"'), '应包含 EDU-19 模板')
  assert.ok(html.includes('课程大纲进度卡'), '应包含课程大纲进度卡')
  assert.ok(html.includes('讲师笔记'), '应包含讲师笔记区')
  assert.ok(html.includes('随堂测验反馈') && html.includes('data-edu-act="submit-quiz"'), '应包含随堂测验反馈交互')
  assert.ok(html.includes('data-edu-act="add-note"'), '应包含页边记录笔记交互')
  assert.match(scripts, /function wireEdu/)
})

test('10. 内置 MED-20 高保真领域业务切片（体征概览卡、分诊队列、SOAP 临床记录摘要与虚构声明）', () => {
  assert.ok(html.includes('id="scene-MED-20"'), '应包含 MED-20 模板')
  assert.ok(html.includes('体征概览卡'), '应包含体征概览卡')
  assert.ok(html.includes('门诊分诊队列'), '应包含分诊队列')
  assert.ok(html.includes('SOAP 临床记录摘要'), '应包含 SOAP 临床记录摘要')
  assert.ok(html.includes('虚构演示病历'), '应明确标注临床数据纯属虚构演示')
  assert.match(scripts, /function wireMed/)
})

test('11. 内置 Anti-slop 人工审核清单、WCAG 对比度徽标与一键复制拍板签收摘要按钮', () => {
  assert.ok(html.includes('Anti-slop'), '应包含 Anti-slop 人工审核清单')
  assert.ok(html.includes('id="checks"'), '应包含人工审核勾选矩阵')
  assert.ok(html.includes('id="gate-copy"') && html.includes('复制拍板签收摘要'), '应包含一键复制拍板签收摘要按钮')
  assert.ok(html.includes('WCAG AA'), '应包含 WCAG 对比度徽标')
  const minRatio = (palette, mode) =>
    contrasts
      .filter((row) => row.id === palette && row.mode === mode)
      .reduce((acc, row) => Math.min(acc, row.ratio), Infinity)
      .toFixed(2)
  assert.ok(html.includes(`${minRatio('ink-night', 'light')}:1`), 'EDU-19 浅色最低对比度应与 Hub 实时计算一致')
  assert.ok(html.includes(`${minRatio('ink-night', 'dark')}:1`), 'EDU-19 深色最低对比度应与 Hub 实时计算一致')
  assert.ok(html.includes(`${minRatio('graphite', 'light')}:1`), 'MED-20 浅色最低对比度应与 Hub 实时计算一致')
  assert.ok(html.includes(`${minRatio('graphite', 'dark')}:1`), 'MED-20 深色最低对比度应与 Hub 实时计算一致')
})

test('12. 完整键盘可达性与 prefers-reduced-motion 降级声明', () => {
  assert.ok(html.includes('class="skip-link"'), '应提供跳过导航直达主体链接')
  assert.ok(styles.includes(':focus-visible'), '应定义清晰可见的键盘焦点样式')
  assert.ok(html.includes('aria-live="polite"'), '应为动态反馈区域提供 aria-live 播报')
  assert.match(styles, /@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)/, '必须包含 prefers-reduced-motion: reduce 降级媒体查询')
  assert.match(styles, /animation:\s*none\s*!important/)
  assert.match(styles, /transition:\s*none\s*!important/)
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
  scanSource(synthetic, 'm3-batch2-business-check.html', ctx, report)
  assert.deepEqual(report.errors, [], `业务样式/标记存在 Token 漂移违规: ${JSON.stringify(report.errors)}`)
  assert.deepEqual(report.warnings, [], `业务样式/标记存在告警: ${JSON.stringify(report.warnings)}`)
})

test('14. 内联脚本语法合法，可直接编译且无语法错误', () => {
  assert.ok(scripts.trim().length > 0, '应包含内联脚本')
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
