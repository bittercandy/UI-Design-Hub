import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { auditFiles, auditSource } from '../scripts/taste-audit.mjs'
import contracts from '../registry/taste-contracts.json' with { type: 'json' }

const cli = resolve(import.meta.dirname, '../scripts/taste-audit.mjs')
const clean = `
  <main className="bg-background">
    <h1>待办审批</h1>
    <input className="placeholder:text-muted" placeholder="搜索案号" />
    <Card><button className="btn-primary">办理</button></Card>
    <Card><Button variant="outline">查看详情</Button></Card>
  </main>`

test('干净页面 100 分，空结果可序列化，重复调用不泄漏状态', () => {
  const files = [{ file: 'page.tsx', source: clean }, { file: 'page.css', source: 'input::placeholder { color: gray }' }]
  const expected = { score: 100, preset: null, summary: { filesScanned: 2, errors: 0, warnings: 0 }, issues: [] }
  assert.deepEqual(auditFiles(files), expected)
  assert.deepEqual(auditFiles(files), expected)
})

test('忽略注释、脚本、属性名、变量和 URL，保留 CRLF 原始行号', () => {
  const source = [
    '/* Lorem ipsum', '   @keyframes spin {} */',
    '<!-- <Card><Card /></Card> -->',
    '<script>const text = "TBD"</script>',
    'const placeholder = "姓名"; // TBD',
    '<input placeholder={placeholder} />',
    '<a href="https://example.com">Placeholder</a>',
  ].join('\r\n')
  assert.deepEqual(auditSource(source).map(i => [i.ruleId, i.line]), [['AP-05', 7]])
})

test('AP-01 同一标签的紫蓝色阶、渐变标题、内联样式及 CSS 色值', () => {
  for (const source of [
    '<h1 className="bg-gradient-to-r from-purple-500 via-indigo-500 to-blue-600 bg-clip-text">',
    '<div class="from-violet-400 to-blue-600"></div>',
    '<h2 className={clsx("bg-clip-text", "bg-linear-to-r", "from-pink-500")}>',
    '<div style={{background: "linear-gradient(90deg, purple, blue)"}} />',
    '.hero { background: linear-gradient(135deg,\n #a855f7 0%, #3B82F6 100%); }',
    '.hero { background: linear-gradient(rgb(139, 92, 246), rgb(59, 130, 246)); }',
  ]) {
    const issues = auditSource(source, source.startsWith('.') ? 'a.css' : 'a.tsx')
    assert.deepEqual(issues.map(i => [i.ruleId, i.line]), [['AP-01', 1]], source)
  }
  assert.deepEqual(auditSource('<div class="from-purple-500"/><div class="to-blue-500"/>'), [])
  assert.deepEqual(auditSource('.x{background:linear-gradient(#eee,#fff)}', 'a.css'), [])
})

test('AP-02 只报告内层卡片，跨行、普通包裹层、JSX 箭头与自闭合标签不干扰栈', () => {
  const source = `<section class="card">
    <div><input><article
      onClick={() => save()} className="rounded-xl border shadow-md" /></div>
    <Card />
  </section>
  <Card/><Card></Card>`
  assert.deepEqual(auditSource(source).map(i => [i.ruleId, i.line]), [['AP-02', 2], ['AP-02', 4]])
  assert.equal(auditSource('<div class="card"><div class="card"></div></div>')[0].ruleId, 'AP-02')
  assert.equal(auditSource('.card > .card { padding: 1em }', 'a.css')[0].ruleId, 'AP-02')
  assert.deepEqual(auditSource('<Card><div className="rounded-lg border shadow-none"/></Card>'), [])
})

test('AP-03 按元素计数，每个文件独立，第三个主按钮触发一次', () => {
  const two = '<Button className="btn-primary" variant="primary"/>\n<button class="btn-primary">提交</button>'
  const extra = '\n<Button variant={"primary"} />\n<Button variant="primary" />'
  const result = auditFiles([{ file: 'two.jsx', source: two }, { file: 'four.jsx', source: two + extra }])
  assert.deepEqual(result.summary, { filesScanned: 2, errors: 1, warnings: 0 })
  assert.deepEqual(result.issues.map(i => [i.file, i.line, i.ruleId]), [['four.jsx', 3, 'AP-03']])
})

test('AP-04 循环动画与缺失降级独立检查，注释不能充当降级', () => {
  const motion = `/* @media (prefers-reduced-motion: reduce) {} */
@keyframes spin { to { transform: rotate(360deg) } }
.x { animation: spin 1s infinite }
.y { animation-iteration-count: infinite }`
  const reduce = '@media (prefers-reduced-motion: reduce) { .x, .y { animation: none } }'
  assert.deepEqual(auditSource(motion, 'a.css').map(i => [i.ruleId, i.line]), [
    ['AP-04', 2], ['AP-04', 3], ['AP-04', 4],
  ])
  assert.deepEqual(auditSource(motion + reduce, 'a.css').map(i => i.line), [3, 4])
  assert.deepEqual(auditSource('@keyframes fade {}' + reduce, 'a.css'), [])
  for (const name of ['bounce', 'pulse']) {
    assert.equal(auditSource('<span class="animate-' + name + '"></span>')[0].ruleId, 'AP-04')
  }
})

test('AP-05 占位文案和粗边框分别关联契约，低频描边放行', () => {
  const pair = '<p class="border-2">审批</p><p class="border-4">确认</p>'
  assert.deepEqual(auditSource(pair), [])
  const issues = auditSource(pair + '\n<p class="border-2">Lorem ipsum</p>\n<b>TBD</b>\n<i>Placeholder</i>')
  assert.deepEqual(issues.map(i => [i.ruleId, i.contractId, i.line]), [
    ['AP-05', 'AP-03', 2], ['AP-05', 'AP-07', 2], ['AP-05', 'AP-07', 3], ['AP-05', 'AP-07', 4],
  ])
})

test('评分按 error 15、warning 5 扣减且不低于 0，建议来自注册表', () => {
  const source = '<Card><Card className="animate-pulse">TBD</Card></Card>'
  const audit = n => auditFiles([{ file: 'a.jsx', source: source.repeat(n) }])
  const { issues, summary, score } = audit(1)
  assert.deepEqual(summary, { filesScanned: 1, errors: 1, warnings: 2 })
  assert.equal(score, 75)
  assert.equal(audit(20).score, 0)
  for (const issue of issues) {
    assert.ok(issue.message && issue.suggestion)
    assert.equal(issue.suggestion, contracts.globalAntiPatterns.find(p => p.id === issue.contractId).rule)
  }
})

test('所有预设均按注册表提取，返回对象不共享可变数据', () => {
  for (const [id, entry] of Object.entries(contracts.presets)) {
    const { preset } = auditFiles([], { preset: id })
    assert.deepEqual(preset, {
      id, densityRhythm: entry.densityRhythm, maxShowpiecePerPage: entry.typeAndContrastAnchors.maxShowpiecePerPage,
      antiPatterns: entry.antiPatterns,
    })
    assert.notEqual(preset.densityRhythm, entry.densityRhythm)
    assert.notEqual(preset.antiPatterns, entry.antiPatterns)
  }
})

function fixture(t, files) {
  const cwd = mkdtempSync(join(import.meta.dirname, '.taste-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  for (const [file, source] of Object.entries(files)) {
    const path = join(cwd, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, source)
  }
  return (status, ...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8', timeout: 10000 })
    assert.ifError(result.error)
    assert.equal(result.status, status, args.join(' ') + '\n' + result.stderr + result.stdout)
    if (status !== 2) assert.equal(result.stderr, '')
    return result
  }
}

test('CLI --files 逗号列表去重，--json 精确输出，--strict 仅改变退出码', t => {
  const run = fixture(t, { 'page.tsx': clean, 'extra.css': '@keyframes fade {}' })
  const args = ['--files', 'page.tsx,extra.css,./extra.css', '--preset', 'GOV-01', '--json']
  const report = JSON.parse(run(0, ...args).stdout)
  assert.deepEqual(report.summary, { filesScanned: 2, errors: 0, warnings: 1 })
  assert.equal(report.score, 95)
  assert.equal(report.preset.id, 'GOV-01')
  assert.equal(report.preset.maxShowpiecePerPage, 0)
  assert.deepEqual(JSON.parse(run(1, ...args, '--strict').stdout), report)
  assert.equal(JSON.parse(run(0, '--strict', '--files', 'page.tsx', '--json').stdout).score, 100)
})

test('CLI --dir 递归、排序、过滤目录和非目标扩展，error 默认返回 1', t => {
  const bad = '<Card><Card /></Card>'
  const run = fixture(t, {
    'src/app.tsx': clean, 'src/deep/view.jsx': bad, 'src/deep/a.css': 'body {}', 'src/index.html': '<p>TBD</p>',
    'src/demo.js': bad, 'src/node_modules/pkg/a.tsx': bad, 'src/deep/dist/a.jsx': bad, 'src/.git/a.html': bad,
  })
  const result = JSON.parse(run(1, '--dir', 'src', '--json').stdout)
  assert.deepEqual(result.summary, { filesScanned: 4, errors: 1, warnings: 1 })
  assert.deepEqual(result.issues.map(i => i.file), [join('src', 'deep', 'view.jsx'), join('src', 'index.html')])
  assert.equal(result.preset, null)
})

test('CLI 默认文本含健康分、定位、级别、建议及完整预设提示', t => {
  const run = fixture(t, { 'a.html': '<article class="card">\n<div class="card"></div></article>' })
  const { stdout } = run(1, '--files', 'a.html', '--preset', 'PRO-02')
  assert.match(stdout, /审美健康分 85\/100/)
  assert.match(stdout, /a\.html:2 AP-02 error/)
  assert.ok(stdout.includes(contracts.globalAntiPatterns.find(p => p.id === 'AP-02').rule))
  const { densityRhythm, typeAndContrastAnchors, antiPatterns } = contracts.presets['PRO-02']
  for (const part of ['PRO-02', ...Object.values(densityRhythm), 'Showpiece 上限 ' + typeAndContrastAnchors.maxShowpiecePerPage, ...antiPatterns]) {
    assert.ok(stdout.includes(part), part)
  }
})

test('CLI 参数或文件无效返回 2，坏输入不产生部分审计报告', t => {
  const run = fixture(t, { 'a.tsx': clean, 'docs/note.txt': 'TBD' })
  for (const args of [
    [], ['--unknown'], ['--files'], ['--dir', 'missing'], ['--dir', 'a.tsx'], ['--dir', 'docs'],
    ['--files', 'docs/note.txt'], ['--files', 'a.tsx,'], ['--files', 'a.tsx,missing.css'],
    ['--files', 'a.tsx', '--dir', '.'], ['--files', 'a.tsx', '--files', 'a.tsx'],
    ['--files', 'a.tsx', '--preset', 'UNKNOWN'], ['--files', 'a.tsx', '--preset', 'constructor'],
  ]) {
    const result = run(2, ...args)
    assert.equal(result.stdout, '')
    assert.match(result.stderr, /taste-audit: .+/)
  }
  assert.match(JSON.parse(run(2, '--files', 'missing.css', '--json').stdout).error, /missing\.css/)
})
