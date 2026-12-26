// verify-invariants.mjs 正反样例测试：node --test tests/verify-invariants.test.mjs
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, writeFileSync, appendFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { verify, contrastRatio, parseColor, collectPathsFromJson, selectorLookup, isTokenDerived, EFFECT_LAYERS, MAX_ITEMS } from '../scripts/verify-invariants.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIX = join(HERE, 'fixtures/verify');
const SCRIPT = join(HERE, '../scripts/verify-invariants.mjs');
const temps = [];
after(() => temps.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** 以 base 为底，叠加 projects/<overlay> 与 cases/<file>（放入 src/），返回临时工程目录 */
function project({ overlay, cases = [] } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'verify-inv-'));
  temps.push(dir);
  cpSync(join(FIX, 'base'), dir, { recursive: true });
  if (overlay) cpSync(join(FIX, 'projects', overlay), dir, { recursive: true });
  for (const c of cases) cpSync(join(FIX, 'cases', c), join(dir, 'src', c));
  return dir;
}
const rulesOf = (r) => r.violations.map((v) => v.rule);
const warnRulesOf = (r) => r.warnings.map((v) => v.rule);
const runCase = (file, overlay) => verify({ target: project({ overlay, cases: [file] }), files: [`src/${file}`] });
const cli = (args, input) => spawnSync(process.execPath, [SCRIPT, ...args], { input, encoding: 'utf8' });

describe('WCAG 对比度计算', () => {
  test('RFC 反例：#6E655B 对 #1C1815 = 3.09:1，对 #FAF6EE = 5.30:1，对 #27211D = 2.78:1', () => {
    assert.equal(contrastRatio('#6E655B', '#1C1815').toFixed(2), '3.09');
    assert.equal(contrastRatio('#6E655B', '#FAF6EE').toFixed(2), '5.30');
    assert.equal(contrastRatio('#6E655B', '#27211D').toFixed(2), '2.78');
  });
  test('oklch 解析：纯白对纯黑 = 21:1，oklch 白与 #fff 等价', () => {
    assert.equal(contrastRatio('oklch(1 0 0)', 'oklch(0 0 0)').toFixed(2), '21.00');
    assert.ok(Math.abs(contrastRatio('oklch(1 0 0)', '#ffffff') - 1) < 1e-3);
    assert.equal(parseColor('oklch(0.5 0.1 200 / 0.5)').alpha, 0.5);
    assert.equal(parseColor('var(--x)'), null);
  });
});

describe('正样例（不得误报）', () => {
  test('base 工程：注释色值、url(#id)、#id 选择器、currentColor/transparent、hover:bg-accent、bg-(--brand)、"Issue #123" 全部放行', () => {
    const r = verify({ target: project() });
    assert.equal(r.exitCode, 0, JSON.stringify(r.violations));
    assert.equal(r.violations.length, 0);
    assert.equal(r.warnings.length, 0);
    assert.equal(r.summary.filesScanned, 2);
  });
  test('glass 表面允许 backdrop-blur', () => {
    const r = verify({ target: project({ overlay: 'glass-surface' }) });
    assert.equal(r.exitCode, 0, JSON.stringify(r.violations));
  });
});

describe('I2 / V01 / V02 原始值拦截', () => {
  test('TSX 中十六进制色值 → I2', () => assert.deepEqual(rulesOf(runCase('hex-in-tsx.tsx')), ['I2']));
  test('TSX 中 oklch()/rgb() 色值 → I2 ×2', () => assert.deepEqual(rulesOf(runCase('color-fn-in-tsx.tsx')), ['I2', 'I2']));
  test('原生调色板类 bg-slate-500 与 hover:text-white → I2 ×2', () => {
    const r = runCase('palette-class.tsx');
    assert.deepEqual(rulesOf(r), ['I2', 'I2']);
    assert.match(r.violations[0].message, /bg-slate-500/);
  });
  test('任意值 bg-[#fff] 只报一次（不与十六进制重复）', () => assert.deepEqual(rulesOf(runCase('arbitrary-color.tsx')), ['I2']));
  test('任意值 text-[13px] / p-[7px] / rounded-[10px] → I2 ×3', () => assert.deepEqual(rulesOf(runCase('arbitrary-size.tsx')), ['I2', 'I2', 'I2']));
  test('CSS 声明中 #fff、var(--brand,#abc) 回退值、hsl() → V01 ×3', () => assert.deepEqual(rulesOf(runCase('css-color.css')), ['V01', 'V01', 'V01']));
  test('font-size 字面量 → V02，var() 字号放行', () => {
    const r = runCase('css-font-size.css');
    assert.deepEqual(rulesOf(r), ['V02']);
    assert.equal(r.violations[0].line, 1);
  });
  test('Vue <style> 内 #id 选择器放行、HTML 注释放行、声明色值 → V01', () => {
    const r = runCase('vue-style.vue');
    assert.deepEqual(rulesOf(r), ['V01']);
    assert.equal(r.violations[0].line, 6);
  });
});

describe('I3 dark: 与内联样式', () => {
  test('dark:bg-* / dark:text-* → I3 ×2', () => assert.deepEqual(rulesOf(runCase('dark-color.tsx')), ['I3', 'I3']));
  test('JSX style={{ borderRadius: 8 }} → I3，padding 不报', () => assert.deepEqual(rulesOf(runCase('inline-style.tsx')), ['I3']));
  test('HTML style="box-shadow: …" → I3，margin 不报', () => assert.deepEqual(rulesOf(runCase('inline-style.html')), ['I3']));
});

describe('I4 / V04 变量来源', () => {
  test('业务 CSS 定义未登记变量 → I4，重定义受管变量 → V04', () => assert.deepEqual(rulesOf(runCase('css-var-define.css')), ['I4', 'V04']));
  test('引用未登记变量 var(--my-width) 与 bg-(--my-color) → V04 ×2', () => assert.deepEqual(rulesOf(runCase('unregistered-ref.tsx')), ['V04', 'V04']));
  test('tokens.css 内新增未登记变量 → I4', () => assert.deepEqual(rulesOf(verify({ target: project({ overlay: 'unregistered-token' }) })), ['I4']));
});

describe('I1 / V06 锁与主稿', () => {
  for (const lock of ['design/ui-kit.lock.json', 'ui-kit.lock.json']) {
    test(`${lock} 与同目录的导出文件一起校验`, () => {
      const dir = project();
      const base = dirname(join(dir, lock));
      if (base === dir) {
        for (const file of ['tokens.css', 'theme.css']) renameSync(join(dir, 'design', file), join(dir, file));
      }
      renameSync(join(dir, 'design/hub-lock.json'), join(dir, lock));
      const result = verify({ target: dir });
      assert.equal(result.context.lock, lock);
      assert.equal(result.summary.errors, 0);
      assert.equal(result.summary.uncovered, 0);
      appendFileSync(join(base, 'tokens.css'), '\n');
      assert.deepEqual(rulesOf(verify({ target: dir })), ['I1']);
    });
  }

  test('recipe 跨类别星标按 ID 去重，恰好 2 项放行，3 项给出明确警告', () => {
    const dir = project();
    const path = join(dir, 'design/hub-lock.json');
    const lock = JSON.parse(readFileSync(path, 'utf8'));
    lock.recipe = ['glassmorphism', 'bento-grid', 'glow', 'glow', 'unknown'];
    writeFileSync(path, JSON.stringify(lock));
    assert.deepEqual(warnRulesOf(verify({ target: dir })), []);
    lock.recipe.push('parallax');
    writeFileSync(join(dir, 'design/ui-kit.lock.json'), JSON.stringify(lock));
    assert.deepEqual(warnRulesOf(verify({ target: dir })), [], '优先检查 hub-lock.json');
    rmSync(path);
    const result = verify({ target: dir });
    assert.equal(result.exitCode, 0);
    assert.deepEqual(warnRulesOf(result), ['W-SHOWPIECE']);
    assert.equal(result.warnings[0].path, 'design/ui-kit.lock.json');
    assert.match(result.warnings[0].message, /3 个 Showpiece ★.*glassmorphism、glow、parallax.*上限 2/);
  });

  test('篡改 tokens.css → I1 sha256 不一致', () => {
    const r = verify({ target: project({ overlay: 'tampered-tokens' }) });
    assert.ok(rulesOf(r).includes('I1'));
    assert.equal(r.exitCode, 1);
  });
  test('篡改 theme.css（追加一行）→ I1', () => {
    const dir = project();
    appendFileSync(join(dir, 'design/theme.css'), '.x { color: red; }\n');
    assert.deepEqual(rulesOf(verify({ target: dir })), ['I1']);
  });
  test('有 tokens.css 却删除 hub-lock.json → V06', () => {
    const dir = project();
    rmSync(join(dir, 'design/hub-lock.json'));
    assert.deepEqual(rulesOf(verify({ target: dir })), ['V06']);
  });
  test('批准记录摘要与锁不符 → V06', () => assert.deepEqual(rulesOf(verify({ target: project({ overlay: 'stale-approval' }) })), ['V06']));
});

describe('I5 依赖黑名单', () => {
  test('antd、@mui/material、react-icons、@heroicons/react → I5 ×4', () => {
    const r = verify({ target: project({ overlay: 'blacklist-deps' }) });
    assert.deepEqual(rulesOf(r), ['I5', 'I5', 'I5', 'I5']);
    assert.deepEqual(r.violations.map((v) => v.message.split(' ').pop()), ['antd', '@mui/material', 'react-icons', '@heroicons/react']);
  });
});

describe('I6 / V05 对比度', () => {
  test('暗底 #1C1815 配 #6E655B → I6，报告 3.09:1', () => {
    const r = verify({ target: project({ overlay: 'low-contrast-dark' }) });
    assert.ok(rulesOf(r).every((x) => x === 'I6'));
    const hit = r.violations.find((v) => /--muted-foreground 对 --background/.test(v.message));
    assert.ok(hit, '必须命中 muted-foreground/background');
    assert.match(hit.message, /\[dark\].*3\.09:1 < 4\.5:1/);
  });
  test('signal 色板按 AAA ≥7:1 判定（6.00:1 被拦截）', () => {
    const r = verify({ target: project({ overlay: 'signal-aaa' }) });
    assert.ok(r.violations.some((v) => v.rule === 'I6' && /6\.00:1 < 7:1/.test(v.message)));
  });
});

describe('I7 / V03 表面与效果', () => {
  test('soft 表面使用 backdrop-blur-md → I7', () => assert.deepEqual(rulesOf(runCase('backdrop-blur.tsx')), ['I7']));
  test('flat 表面出现 shadow-md / hover:shadow-lg → I7', () => {
    const r = verify({ target: project({ overlay: 'flat-surface' }), files: ['src/Card.tsx'] });
    assert.deepEqual(rulesOf(r), ['I7', 'I7']);
  });
  test('未批准的 linear-gradient → V03；登记到 approved.gradients 后放行', () => {
    assert.deepEqual(rulesOf(runCase('css-gradient.css')), ['V03']);
    const dir = project({ cases: ['css-gradient.css'] });
    const lockPath = join(dir, 'design/hub-lock.json');
    const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
    lock.approved = { gradients: ['src/css-gradient.css'] };
    writeFileSync(lockPath, JSON.stringify(lock));
    assert.equal(verify({ target: dir, files: ['src/css-gradient.css'] }).exitCode, 0);
  });
  test('box-shadow / text-shadow 字面量 → V03 ×2', () => assert.deepEqual(rulesOf(runCase('css-shadow.css')), ['V03', 'V03']));
});

describe('I8 字体', () => {
  test("font-['Inter'] → I8", () => assert.deepEqual(rulesOf(runCase('arbitrary-font.tsx')), ['I8']));
  test('业务 CSS 中 @font-face 与写死 font-family → I8 ×3', () => assert.deepEqual(rulesOf(runCase('css-font-face.css')), ['I8', 'I8', 'I8']));
});

describe('警告级（不阻断退出码）', () => {
  test('bg-accent 非 hover/state → W-ACCENT，exit 0', () => {
    const r = runCase('warn-accent.tsx');
    assert.equal(r.exitCode, 0);
    assert.deepEqual(warnRulesOf(r), ['W-ACCENT']);
  });
  test('bg-gradient / bg-clip-text / animate-pulse / Emoji / Lorem ipsum → 5 条警告，exit 0', () => {
    const r = runCase('warn-misc.tsx');
    assert.equal(r.exitCode, 0);
    assert.deepEqual(warnRulesOf(r).sort(), ['W-ANIMATE', 'W-EMOJI', 'W-GRADIENT', 'W-GRADIENT', 'W-LOREM']);
  });
});

describe('特效展示层有界豁免（EFFECT_LAYERS）', () => {
  const HUB = join(HERE, '..');
  const LIVING = 'showroom/src/styles/living.css';
  const REAL = readFileSync(join(HUB, LIVING), 'utf8');
  const LEGAL = `
    @layer components {
      .lv-bg::before { background-image: radial-gradient(120% 56% at 50% -8%, color-mix(in oklch, var(--primary) 9%, transparent), transparent 64%); mask-image: linear-gradient(to bottom, black, transparent); }
      .lv-card { --lv-sh-glow: 0 0 0 0 transparent; --lv-sh-mat: var(--surface-shadow-sm); border: 1px solid var(--sr-edge); box-shadow: var(--lv-sh-glow), var(--lv-sh-mat); }
      [data-fx-chroma] .lv-title, [data-fx-chroma] .lv-h { text-shadow: -2px 0 color-mix(in oklch, var(--chart-1) 85%, transparent); }
      [data-fx-spotlight] .lv-card::after { background: radial-gradient(320px circle at var(--lv-mx, 50%) var(--lv-my, 50%), color-mix(in oklch, var(--primary) 20%, transparent), transparent 70%); }
      .lv-title { font-size: clamp(2.4rem, 1rem + 3.5vw, 4.5rem); }
    }`;

  /** 迷你 Hub：复制门禁脚本与 registry，使「Hub 自身」指向临时目录，再写入待测文件 */
  function miniHub(files) {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'verify-hub-'))); // CLI 入口按真实路径判定
    temps.push(dir);
    cpSync(SCRIPT, join(dir, 'scripts/verify-invariants.mjs'));
    cpSync(join(HUB, 'registry/token-registry.json'), join(dir, 'registry/token-registry.json'));
    for (const [path, body] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), body);
    }
    return dir;
  }
  function scan(dir, path, target = dir) {
    const r = spawnSync(process.execPath, [join(dir, 'scripts/verify-invariants.mjs'), '--target', target, '--files', path, '--json'], { encoding: 'utf8' });
    return { status: r.status, ...JSON.parse(r.stdout) };
  }
  const scanLiving = (css) => scan(miniHub({ [LIVING]: css }), LIVING);

  test('正例：登记的选择器 + 登记的变量 + Token 派生取值全部放行，豁免数写入报告', () => {
    const r = scanLiving(LEGAL);
    assert.equal(r.status, 0, JSON.stringify(r.violations));
    assert.deepEqual(r.exemptions.map((e) => [e.rule, e.count]).sort(), [['I4', 2], ['V02', 1], ['V03', 5], ['V04', 3]]);
    const text = cli(['--target', HUB, '--files', LIVING]).stdout;
    assert.match(text, /EXEMPT V03 {2}showroom\/src\/styles\/living\.css ×\d+/);
  });

  test('同一份合法特效样式放到任何其他路径都照常拦截', () => {
    const paths = ['showroom/src/styles/other.css', 'showroom/src/home/living.css', 'src/living.css', 'showroom/src/styles/living.css.css', 'x/showroom/src/styles/living.css'];
    const dir = miniHub(Object.fromEntries(paths.map((p) => [p, LEGAL])));
    for (const p of paths) {
      const r = scan(dir, p);
      assert.equal(r.status, 1, p);
      assert.deepEqual(r.exemptions, [], p);
      for (const rule of ['I4', 'V02', 'V03', 'V04']) assert.ok(rulesOf(r).includes(rule), `${p} 缺 ${rule}`);
    }
  });

  test('下游工程自建同名路径 showroom/src/styles/living.css 不获得豁免', () => {
    const dir = project();
    mkdirSync(join(dir, 'showroom/src/styles'), { recursive: true });
    writeFileSync(join(dir, LIVING), LEGAL);
    const r = verify({ target: dir, files: [LIVING] });
    assert.equal(r.exitCode, 1);
    assert.deepEqual(r.exemptions, []);
  });

  test('以 showroom/ 为 target 扫描时，同一文件仍命中同一策略', () => {
    const dir = miniHub({ [LIVING]: '.lv-card { --lv-sh-mat: var(--surface-shadow-sm); }' });
    assert.equal(scan(dir, 'src/styles/living.css', join(dir, 'showroom')).status, 0);
  });

  const inCard = (decl) => `[data-fx-glow] .lv-btn-solid { ${decl} }`;
  const G = 'background: linear-gradient(90deg, var(--primary), transparent);';
  const S = 'box-shadow: 0 0 4px var(--primary);';
  const attacks = {
    // 裸色与命名色
    '特效阴影夹带 #fff': [inCard('box-shadow: 0 0 4px #fff;'), 'V01'],
    '特效阴影夹带 rgb()': [inCard('box-shadow: 0 0 4px rgb(255 0 0);'), 'V01'],
    '特效阴影夹带命名色 red': [inCard('box-shadow: 0 0 4px red;'), 'V03'],
    '命名色大小写变体 ReD': [inCard('box-shadow: 0 0 4px ReD;'), 'V03'],
    'color-mix 内夹带命名色': [inCard('box-shadow: 0 0 4px color-mix(in oklch, tomato 40%, transparent);'), 'V03'],
    'CSS 转义命名色 r\\65 d': [inCard('box-shadow: 0 0 4px r\\65 d;'), 'V03'],
    '非 color-mix 的裸 white 阴影': [inCard('box-shadow: 0 0 4px white;'), 'V03'],
    '用 color-mix 掩护后面的裸 black': [inCard('box-shadow: 0 0 4px color-mix(in oklch, var(--primary) 9%, transparent), 0 0 1px black;'), 'V03'],
    '登记变量的值夹带 #fff': ['.lv-card { --lv-sh-mat: 0 0 4px #fff; }', 'V01'],
    '登记变量的值夹带命名色': ['.lv-card { --lv-clay: hotpink; }', 'I4'],
    '登记渐变夹带 url()': ['.lv-skel { background: linear-gradient(var(--card), transparent), url(//evil.test/x.png); }', 'V03'],
    // 变量
    '按前缀伪造 --lv-*': ['.lv-card { --lv-evil: var(--primary); }', 'I4'],
    '登记名大小写变体': ['.lv-card { --LV-CLAY: var(--primary); }', 'I4'],
    '引用未登记 --lv-*': ['.lv-card { color: var(--lv-evil); }', 'V04'],
    '仅可引用的变量被重新定义': ['.lv-card { --sr-edge: var(--border); }', 'I4'],
    '重定义受管变量': ['.lv-card { --primary: var(--brand); }', 'V04'],
    // 选择器
    '未登记的外壳选择器用渐变': [`.lv-side-item { ${G} }`, 'V03'],
    '未登记的外壳选择器用阴影': [`.lv-side-item { ${S} }`, 'V03'],
    '选择器列表搭车': [`[data-fx-glow] .lv-btn-solid, .lv-side-item { ${S} }`, 'V03'],
    '特效属性前缀接外壳选择器': [`[data-fx-glow] .lv-side-item { ${S} }`, 'V03'],
    ':not() 反向选择': [`:not([data-fx-glow]) .lv-btn-solid { ${S} }`, 'V03'],
    '渐变清单不授予阴影权限': [`.lv-skel { ${S} }`, 'V03'],
    '嵌套规则搭车（& 在内层）': [`.lv-card { .lv-side-item & { ${S} } }`, 'V03'],
    '嵌套规则搭车（登记名在内层）': [`.lv-side-item { .lv-card { ${S} } }`, 'V03'],
    '字符串里伪造规则边界': [`.lv-side-item { content: "} .lv-card {"; ${S} }`, 'V03'],
    'url() 里伪造规则边界': [`.lv-side-item { mask: url(}.lv-card{); ${S} }`, 'V03'],
    '注释里伪造登记选择器': [`.lv-side-item /* .lv-card */ { /* .lv-card { */ ${S} }`, 'V03'],
    '圆括号里伪造规则边界': [`.lv-side-item { --lv-clay: (}.lv-card{); ${S} }`, 'V03'],
    '换页符提前结束字符串': [`.lv-card { x: '\f}.lv-side-item { ${S} y: '}`, 'V03'],
    '字符串里的 /* 藏住规则边界': [`.lv-card { content: "/*"; } .lv-side-item { content: "*/"; ${S} }`, 'V03'],
    '花括号不配平': [`.lv-card { ${S} } }`, 'V03'],
    // 字号与其他规则
    '标题写死 px 字号': ['.lv-title { font-size: 72px; }', 'V02'],
    '外壳借用 clamp()': ['.lv-side { font-size: clamp(1rem, 2vw, 3rem); }', 'V02'],
    '特效层写死字体': ['.lv-title { font-family: Inter; }', 'I8'],
    '特效层 @font-face': ['@font-face { font-family: X; }', 'I8'],
  };
  for (const [name, [css, rule]] of Object.entries(attacks)) {
    test(`反例（登记文件内）：${name} → ${rule}`, () => {
      const r = scanLiving(css);
      assert.equal(r.status, 1, css);
      assert.ok(rulesOf(r).includes(rule), JSON.stringify(rulesOf(r)));
    });
  }

  test('反例（普通业务文件）：伪造豁免注释 / 文件头 / 指令，裸色、任意值、未登记变量、渐变仍 exit 1', () => {
    const fakes = ['/* @effect-layer */', '/* EFFECT_LAYERS: showroom/src/styles/living.css */', '/* verify-invariants-disable */', '// eslint-disable-next-line verify-invariants'];
    for (const fake of fakes) {
      const block = fake.startsWith('/*') ? fake : `/* ${fake} */`;
      const dir = miniHub({
        'showroom/src/home/Evil.tsx': `${fake}\nexport const E = () => <i data-fx-glow className="lv-card bg-[#123456] text-[13px] bg-(--lv-sh-mat)" title={'#fff'} />;\n`,
        'showroom/src/styles/evil.css': `${block}\n.lv-card { --lv-sh-mat: 0 0 4px #fff; color: var(--lv-mx); background: linear-gradient(var(--primary), transparent); }\n`,
      });
      const tsx = scan(dir, 'showroom/src/home/Evil.tsx');
      assert.equal(tsx.status, 1);
      assert.deepEqual(rulesOf(tsx).sort(), ['I2', 'I2', 'I2', 'V04'], fake);
      const css = scan(dir, 'showroom/src/styles/evil.css');
      assert.equal(css.status, 1);
      assert.deepEqual(rulesOf(css).sort(), ['I4', 'V01', 'V03', 'V04'], fake);
      assert.deepEqual([...tsx.exemptions, ...css.exemptions], []);
    }
  });

  test('反例（普通业务 CSS）：用字符串或 url() 里的 /* 藏住裸色 → V01', () => {
    for (const css of ['.a { content: "/*"; color: #fff; quotes: "*/"; }', '.a { mask: url(/*); color: #fff; } .b { mask: url(*/); }']) {
      const r = scan(miniHub({ 'src/a.css': css }), 'src/a.css');
      assert.deepEqual([r.status, rulesOf(r)], [1, ['V01']], css);
    }
    assert.equal(scan(miniHub({ 'src/a.css': '/* don\'t: #fff "x */ .a { color: var(--primary); }' }), 'src/a.css').status, 0, '真注释仍放行');
  });

  // 界面外壳（导航 / 侧栏 / 按钮 / 徽章）写死的字号与阴影是真违规，不豁免；此处只减不增，修复后删除对应行即可
  test('真实 living.css：特效全部按契约放行，剩余违规只来自已知外壳欠账', () => {
    const debt = new Set([
      'V03 .lv-nav', 'V03 .lv-side-drawer', 'V03 .lv-side-item[data-active]', 'V03 .lv-dock',
      'V02 .lv-nav-btn', 'V02 .lv-nav-badge', 'V02 [data-fx-hover-reveal] .lv-peek', 'V02 .lv-btn', 'V02 .lv-hero-badges', 'V02 .lv-term-kind',
      'V02 .lv-side', 'V02 .lv-side-label', 'V02 .lv-side-count', 'V02 .lv-side-search', 'V02 .lv-side-kbd', 'V02 .lv-side-export', 'V02 .lv-side-term',
    ]);
    const code = REAL.replace(/\/\*[\s\S]*?\*\//g, (x) => x.replace(/[^\n]/g, ' '));
    const lines = code.split('\n');
    const lookup = selectorLookup(code);
    const r = verify({ target: HUB, files: [LIVING] });
    const left = r.violations.map((v) => {
      const pos = lines.slice(0, v.line - 1).reduce((n, l) => n + l.length + 1, 0) + v.column - 1;
      return `${v.rule} ${lookup(pos).join(', ')}`;
    });
    assert.deepEqual(left.filter((x) => !debt.has(x)), []);
    assert.equal(new Set(left).size, left.length, '同一选择器不得新增第二条');
  });

  test('豁免清单无死条目：每个选择器与变量都在 living.css 中真实使用', () => {
    const p = EFFECT_LAYERS[LIVING];
    const flat = REAL.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\s+/g, ' ');
    for (const s of [...p.gradients, ...p.shadows, ...p.displayType]) assert.ok(flat.includes(`${s} {`) || flat.includes(`${s},`), s);
    for (const v of p.defines) assert.match(flat, new RegExp(`${v}\\s*:`), v);
    for (const v of p.refs) assert.ok(flat.includes(`var(${v}`), v);
    assert.deepEqual(Object.keys(EFFECT_LAYERS), [LIVING]);
  });

  test('isTokenDerived：mask 可用裸 black，其他属性只能在 color-mix 内使用', () => {
    assert.equal(isTokenDerived('mask-image', 'linear-gradient(black, transparent)'), true);
    assert.equal(isTokenDerived('background', 'linear-gradient(black, transparent)'), false);
    assert.equal(isTokenDerived('background', 'linear-gradient(color-mix(in oklch, var(--background), black 16%), transparent)'), true);
  });
});

describe('CLI 契约', () => {
  test('--json 输出结构化结果，违规 exit 1', () => {
    const dir = project({ cases: ['hex-in-tsx.tsx'] });
    const r = cli(['--target', dir, '--json']);
    assert.equal(r.status, 1);
    const out = JSON.parse(r.stdout);
    assert.equal(out.ok, false);
    assert.deepEqual(Object.keys(out.violations[0]), ['rule', 'severity', 'path', 'line', 'column', 'message', 'suggestion']);
  });
  test('干净工程 CLI exit 0，文本输出以 PASS 收尾', () => {
    const r = cli(['--target', project()]);
    assert.equal(r.status, 0);
    assert.match(r.stdout.trim().split('\n').pop(), /^PASS/);
  });
  test('违规输出截断前 50 条并给出剩余数', () => {
    const dir = project({ cases: ['many-violations.tsx'] });
    const out = JSON.parse(cli(['--target', dir, '--json']).stdout);
    assert.equal(out.summary.errors, 60);
    assert.equal(out.violations.length, MAX_ITEMS);
    assert.equal(out.truncated.violations, 10);
    const text = cli(['--target', dir]).stdout;
    assert.match(text, /另有 10 条违规未显示/);
  });
  test('--files 只扫描指定文件', () => {
    const dir = project({ cases: ['hex-in-tsx.tsx', 'dark-color.tsx'] });
    const out = JSON.parse(cli(['--target', dir, '--files', 'src/dark-color.tsx', '--json']).stdout);
    assert.deepEqual(out.violations.map((v) => v.rule), ['I3', 'I3']);
    assert.equal(out.summary.filesScanned, 1);
  });
  test('--files-from - 读取按任务分组的 stdin JSON（含 [ADJACENT_PATCH] 与已删除文件）', () => {
    const dir = project({ cases: ['hex-in-tsx.tsx', 'palette-class.tsx', 'dark-color.tsx'] });
    const payload = { tasks: { 'TASK-101': { changed_files: ['src/hex-in-tsx.tsx', 'src/gone.tsx'], adjacent_files: ['src/palette-class.tsx [ADJACENT_PATCH]'] } } };
    const r = cli(['--target', dir, '--files-from', '-', '--json'], JSON.stringify(payload));
    assert.equal(r.status, 1);
    const out = JSON.parse(r.stdout);
    assert.deepEqual([...new Set(out.violations.map((v) => v.path))], ['src/hex-in-tsx.tsx', 'src/palette-class.tsx']);
    assert.ok(out.notes.some((n) => n.includes('src/gone.tsx')));
  });
  test('collectPathsFromJson 兼容数组与 {files}', () => {
    assert.deepEqual(collectPathsFromJson(['a.tsx', 'b.css']), ['a.tsx', 'b.css']);
    assert.deepEqual(collectPathsFromJson({ files: ['a.tsx'] }), ['a.tsx']);
  });
  test('参数与环境错误 exit 2：未知参数 / 目标不存在 / stdin 非 JSON / 损坏的锁', () => {
    assert.equal(cli(['--bogus']).status, 2);
    assert.equal(cli(['--target', join(FIX, 'no-such-dir')]).status, 2);
    assert.equal(cli(['--target', project(), '--files-from', '-'], 'not json').status, 2);
    const dir = project();
    writeFileSync(join(dir, 'design/hub-lock.json'), '{broken');
    const r = cli(['--target', dir, '--json']);
    assert.equal(r.status, 2);
    assert.equal(JSON.parse(r.stdout).exitCode, 2);
  });
});
