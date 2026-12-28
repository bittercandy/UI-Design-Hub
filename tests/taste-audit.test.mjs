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

test('AP-06 仅检查标题、按钮与卡片标签中的装饰 Emoji，保留原始行号', () => {
  const source = [
    '<h1>🚀 任务</h1>', '<button><span>✨</span>新建</button>', '<CardTitle>🔥 热门</CardTitle>',
    '<div class="card-label">💡 提示</div>', '<Button label="⚡ 执行" />',
    '<h3>', '  🎯 目标', '</h3>', '<Card>🎉 完成</Card>',
  ].join('\r\n')
  const issues = auditSource(source)
  assert.deepEqual(issues.map(i => i.line), [1, 2, 3, 4, 5, 7, 9])
  assert.ok(issues.every(i => i.ruleId === 'AP-06' && i.severity === 'warning' && i.suggestion.includes('图标')))
  assert.deepEqual(auditSource('<p>🎉 用户留言</p><button aria-label="🚀"><svg /></button><h1>2026 ©</h1>'), [])
})

test('AP-06 只在同一文件第六个居中元素报警，按元素去重', () => {
  const five = '<p class="text-center md:text-center">事项</p>\n'.repeat(5)
  const six = five + '<h2 className={clsx(active, "text-center")}>公告</h2>\n'
  const result = auditFiles([{ file: 'a.html', source: five }, { file: 'b.jsx', source: six + five }])
  assert.deepEqual(result.issues.map(i => [i.file, i.line, i.ruleId, i.contractId]), [['b.jsx', 6, 'AP-06', 'AP-05']])
  assert.match(result.issues[0].message, /text-center/)
  assert.deepEqual(auditSource(five + '<p class="my-text-center" title="text-center">text-center</p>'), [])
})

const gov = { preset: 'GOV-01' }
test('AP-07 在预设与自由模式检查 CSS、HTML、JSX、TSX 的裸色与长阴影，每条声明只扣一次', () => {
  for (const [file, source, lines] of [
    ['a.css', '.a {\n color: #AbC;\n background: #abcdef80;\n border: 1px solid rgb(10 20 30 / 50%);\n box-shadow: 0 6px 24px rgba(0,0,0,.3);\n}', [2, 3, 4, 5]],
    ['a.html', '<style>.a { color:#1234 }</style>\n<p style="background:rgba(1,2,3,.4);box-shadow: 0 1rem 2rem black"></p>', [1, 2, 2]],
    ['a.jsx', '<svg fill="#123456"><path stroke={"#fff"} /></svg>', [1, 1]],
    ['a.tsx', '<div style={{\n backgroundColor: "#abc",\n boxShadow: "0 18px 32px -6px black"\n}} className="text-[#aabbcc]" />', [2, 3, 4]],
  ]) {
    assert.deepEqual(auditSource(source, file), [])
    const free = auditSource(source, file, { freeform: true })
    assert.deepEqual(free.map(i => i.line), lines, file)
    assert.ok(free.every(i => i.ruleId === 'AP-07' && !i.suggestion.includes('预设')))
    const issues = auditFiles([{ file, source }], gov).issues
    assert.deepEqual(issues.map(i => i.line), lines, file)
    assert.ok(issues.every(i => i.ruleId === 'AP-07' && i.severity === 'error' && i.suggestion.includes('预设')))
    if (source.includes('shadow:') || source.includes('boxShadow')) assert.ok(issues.some(i => /box-shadow/.test(i.message)))
  }
})

test('AP-07 放行 Token、关键字、选择器、URL 片段、内容文本与非色值', () => {
  const css = `#abc, #abcdef:hover {
    color: var(--fg, #fff);
    background: url("sprite.svg#fff");
    border-color: currentColor;
    content: "#aabbcc";
    box-shadow: var(--surface-shadow-md);
    outline: transparent;
    fill: inherit;
    box-shadow: none;
  }`
  assert.deepEqual(auditSource(css, 'safe.css', gov), [])
  assert.deepEqual(auditSource(`<a href="#abc" title="#fff">#123456</a>
    <div style={{color: 'var(--fg)', boxShadow: shadow}} className="bg-[var(--bg)]" />
    <svg fill="currentColor"><use href="#fff" /></svg>`, 'safe.tsx', gov), [])
})

test('AP-08 从预设读取 0/1/2 上限，同一元素的多个标记只计一次，逐页独立', () => {
  const first = '<SpotlightCard data-tier="showpiece" className="spotlight" />'
  const second = '<div class="animate-shimmer"></div>'
  const third = '<FloatingDock />'
  const source = [first, second, third, '<marquee>公告</marquee>'].join('\n')
  assert.deepEqual(auditSource(source), [])
  for (const [preset, limit] of [['GOV-01', 0], ['DESK-08', 1], ['CRE-09', 2]]) {
    const allowed = source.split('\n').slice(0, limit).join('\n')
    const { issues } = auditFiles([{ file: 'a.tsx', source: allowed }, { file: 'b.tsx', source }], { preset })
    assert.deepEqual(issues.map(i => [i.file, i.line, i.ruleId, i.severity]), [['b.tsx', limit + 1, 'AP-08', 'error']])
    assert.ok(issues[0].message.includes('上限 ' + limit))
  }
  for (const mark of ['class="spotlight"', 'className="shimmer"', 'class="marquee"', 'class="floating-dock"', 'data-tier={"showpiece"}']) {
    assert.equal(auditSource('<div ' + mark + ' />', 'a.tsx', gov)[0]?.ruleId, 'AP-08', mark)
  }
})

test('v2 忽略注释、脚本、变量、普通文本和动态属性', () => {
  const source = `const spotlight = "#fff", shimmer = "marquee", textCenter = "text-center"
    const emoji = "🔥";// <button class="spotlight">✨</button>
    {/* <Button style={{ color: '#f00' }}>🎯</Button> */}
    <!-- <h1 class="shimmer">🚀</h1> -->
    <script>const html = '<div data-tier="showpiece"></div>'</script>
    <button className={spotlight}>{emoji}</button>
    <div data-tier={shimmer} className={clsx(shimmer, "marquees")} />
    <p>spotlight shimmer floating-dock marquee #fff</p>`
  assert.deepEqual(auditSource(source, 'page.tsx', gov), [])
  assert.deepEqual(auditSource('/* .shimmer {color:#abc} */ .foo{color:var(--spotlight)}', 'a.css', gov), [])
})

test('CLI --markdown 按级别分表，与 JSON 同分、同定位、同建议，转义文件名', t => {
  const run = fixture(t, { 'a|b.tsx': '<h1>🚀 审批</h1>\n<div data-tier="showpiece" style={{color:"#fff"}} />' })
  const args = ['--files', 'a|b.tsx', '--preset', 'GOV-01']
  const report = JSON.parse(run(1, ...args, '--json').stdout)
  const { stdout } = run(1, ...args, '--markdown')
  assert.match(stdout, /^## 审美审计报告/)
  assert.ok(stdout.includes('健康分 ' + report.score + '/100'))
  assert.match(stdout, /预设契约.*GOV-01[\s\S]*compact.*tight.*Showpiece 上限 0/)
  assert.match(stdout, /### error \(2\)[\s\S]*AP-08[\s\S]*### warning \(1\)[\s\S]*AP-06/)
  assert.equal(stdout.match(/^\| 位置 \| 规则 \| 问题 \| 修复建议 \|$/gm)?.length, 2)
  for (const issue of report.issues) {
    assert.ok(stdout.includes('a\\|b.tsx:' + issue.line + ' | ' + issue.ruleId + ' | ' + issue.message + ' | ' + issue.suggestion))
  }
})

test('CLI --markdown 支持空报告与 --strict，和 --json 互斥时退出 2', t => {
  const run = fixture(t, { 'clean.tsx': clean, 'warn.html': '<button>🎉 发布</button>' })
  const args = ['--files', 'warn.html', '--markdown']
  assert.equal(run(0, ...args).stdout, run(1, ...args, '--strict').stdout)
  assert.match(run(0, '--files', 'clean.tsx', '--markdown').stdout, /100\/100[\s\S]*未发现违规/)
  for (const flags of [['--json', '--markdown'], ['--markdown', '--json']]) {
    const { stdout } = run(2, '--files', 'clean.tsx', ...flags)
    assert.match(JSON.parse(stdout).error, /--json.*--markdown.*互斥/)
  }
})

test('自由模式沿用 AP-07，默认每页允许一个 Showpiece，API 与 CLI 三种报告一致', t => {
  const files = {
    'page.css': '.x { color:#abc; background:rgb(1,2,3); border-color:rgba(0,0,0,.5); box-shadow:0 4px 20px var(--shade) }',
    'page.tsx': '<SpotlightCard />\n<FloatingDock />',
  }
  const options = { freeform: true }
  const issues = auditSource(files['page.css'], 'page.css', options)
  assert.deepEqual(issues.map(i => i.ruleId), Array(4).fill('AP-07'))
  assert.match(issues[3].message, /box-shadow/)
  assert.deepEqual(auditSource('<div style={{color:"var(--fg)"}} /><SpotlightCard />', 'a.tsx', options), [])
  const run = fixture(t, files)
  const args = ['--freeform', '--files', 'page.css,page.tsx']
  const report = JSON.parse(run(1, ...args, '--json').stdout)
  assert.equal(report.mode, 'freeform')
  assert.equal(report.maxShowpiece, 1)
  assert.equal(report.preset, null)
  assert.deepEqual(report.summary, { filesScanned: 2, errors: 5, warnings: 0 })
  assert.deepEqual(report.issues.slice(0, 4), issues)
  assert.equal(report.issues[4].ruleId, 'AP-08')
  assert.equal(report.issues[4].line, 2)
  for (const flags of [[], ['--markdown']]) {
    const { stdout } = run(1, ...args, ...flags)
    assert.match(stdout, /freeform.*Showpiece 上限 1/)
    assert.match(stdout, /AP-07[\s\S]*AP-08/)
    assert.doesNotMatch(stdout, /预设契约/)
  }
})

test('显式上限支持自由模式零容忍、单独启用以及覆盖预设，契约原值不变', t => {
  const source = '<SpotlightCard />'
  const run = fixture(t, { 'a.tsx': source })
  const args = ['--files', 'a.tsx', '--max-showpiece', '0']
  for (const flags of [[], ['--freeform'], ['--preset', 'CRE-09']]) {
    const mode = flags.includes('--preset') ? 'preset' : 'freeform'
    const report = JSON.parse(run(1, ...args, ...flags, '--json').stdout)
    assert.equal(report.mode, mode)
    assert.equal(report.maxShowpiece, 0)
    assert.equal(report.issues[0].ruleId, 'AP-08')
    if (mode === 'preset') assert.equal(report.preset.maxShowpiecePerPage, 0)
    for (const format of [[], ['--markdown']]) {
      assert.match(run(1, ...args, ...flags, ...format).stdout, new RegExp(mode + '.*Showpiece 上限 0'))
    }
  }
  assert.equal(auditFiles([], { preset: 'CRE-09' }).maxShowpiece, 2)
  assert.deepEqual(auditSource(source.repeat(2), 'a.tsx', { preset: 'GOV-01', maxShowpiece: 2 }), [])
  assert.equal(auditSource(source, 'a.tsx', { freeform: true, maxShowpiece: 0 })[0].ruleId, 'AP-08')
})

test('自由模式与预设互斥，API 与 CLI 拒绝非法上限', t => {
  const run = fixture(t, { 'a.tsx': clean })
  const args = ['--files', 'a.tsx', '--json']
  assert.match(JSON.parse(run(2, ...args, '--freeform', '--preset', 'PRO-02').stdout).error, /互斥/)
  assert.throws(() => auditFiles([], { freeform: true, preset: 'PRO-02' }), /互斥/)
  for (const value of [-1, 3, 1.5, NaN, null, '1', true]) {
    assert.throws(() => auditSource(clean, 'a.tsx', { maxShowpiece: value }), /maxShowpiece/)
  }
  for (const value of ['-1', '3', '1.5', 'abc', '', '1e0']) {
    assert.match(JSON.parse(run(2, ...args, '--max-showpiece=' + value).stdout).error, /--max-showpiece/)
  }
})
