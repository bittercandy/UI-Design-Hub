import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import { loadHub, themeVars } from '../scripts/hub.mjs'
import {
  exportTokens, resolveTokens, toFigmaVariables, toScss, toStyleDictionary, toTailwindV4,
} from '../scripts/export-tokens-formats.mjs'

const root = resolve(import.meta.dirname, '..')
const script = join(root, 'scripts/export-tokens-formats.mjs')
const hubScript = join(root, 'scripts/hub.mjs')
const read = path => readFileSync(path, 'utf8')
const registry = JSON.parse(read(join(root, 'registry/token-registry.json'))).tokens
const hub = loadHub()
const formats = ['style-dictionary', 'figma-variables', 'tailwind-v4', 'scss']
const modes = ['light', 'dark']
const preset = 'GOV-01'
const sample = exportTokens({ preset }, hub)
const collection = output => output['figma-variables'].collections[0]
const variable = (name, output = sample) => collection(output).variables.find(v => v.name === name)

function temp(t) {
  const dir = mkdtempSync(join(import.meta.dirname, '.export-tokens-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function cli(args, cwd = root, status = 0, entry = script) {
  const result = spawnSync(process.execPath, [entry, ...args], { cwd, encoding: 'utf8' })
  assert.equal(result.status, status, result.stderr || result.stdout.slice(0, 200))
  if (status === 0) assert.equal(result.stderr, '')
  return result
}

function flatten(group, prefix = '') {
  return Object.entries(group).flatMap(([key, node]) => {
    const path = prefix + key
    return Object.hasOwn(node, '$value') ? [[path, node]] : flatten(node, path + '.')
  })
}

function cssBlocks(css) {
  const blocks = [...css.matchAll(/(@theme|\[data-mode="dark"\]) \{\n([^{}]*)\}\n/g)]
  assert.equal(blocks.map(match => match[0]).join('\n'), css)
  return blocks.map(([, selector, body]) => {
    const values = new Map()
    for (const line of body.trim().split('\n').filter(Boolean)) {
      const [, name, value] = line.trim().match(/^(--[\w-]+): (.+);$/)
      assert.ok(!values.has(name), name)
      values.set(name, value)
    }
    return { selector, values }
  })
}

function scssMap(scss, mode) {
  const declarations = new Map([...scss.matchAll(/^(\$hub-[\w-]+): (.+) !default;$/gm)]
    .map(([, key, value]) => [key, value]))
  const body = scss.split(`$hub-tokens-${mode}: (\n`)[1].split('\n) !default;')[0]
  const map = new Map()
  for (const line of body.split('\n')) {
    const [, key, variable] = line.match(/^  "([\w-]+)": (\$hub-[\w-]+),$/)
    assert.ok(!map.has(key) && declarations.has(variable), line)
    map.set(key, declarations.get(variable))
  }
  return map
}

test('批量范围覆盖全部 20 套正式预设，注册表路径无重复', () => {
  assert.equal(hub.catalog.presets.length, 20)
  assert.equal(new Set(registry.map(t => t.path)).size, registry.length)
})

for (const { id, dims } of hub.catalog.presets) {
  test(id + ' · 两个模式的四种格式与 Hub 注册表、编译值逐项一致', () => {
    const output = exportTokens({ preset: id, format: 'all' }, hub)
    assert.deepEqual(Object.keys(output), formats)
    assert.doesNotMatch(JSON.stringify(output), /undefined|NaN|\{semantic\.|var\(--/)
    const dictionary = output['style-dictionary']
    const { name, variables, modes: exported } = collection(output)
    assert.equal(name, id)
    assert.deepEqual(exported, modes)
    assert.deepEqual(Object.keys(dictionary), modes)
    const figma = new Map(variables.map(v => [v.name, v]))
    assert.equal(figma.size, registry.length)
    assert.equal(variables.length, registry.length)
    const blocks = cssBlocks(output['tailwind-v4'])
    assert.deepEqual(blocks.map(b => b.selector), ['@theme', '[data-mode="dark"]'])
    for (const [i, m] of modes.entries()) {
      const css = blocks[i].values
      const scss = scssMap(output.scss, m)
      const vars = themeVars(hub, dims, m)
      const palette = hub.sets.palette[dims.palette][m].semantic
      const tokens = new Map(flatten(dictionary[m], 'semantic.'))
      assert.equal(tokens.size, registry.length)
      assert.equal(scss.size, registry.length)
      for (const { path, type, owner, css: alias } of registry) {
        const token = tokens.get(path)
        assert.equal(token.$type, type)
        assert.ok(token.$description.trim())
        const [, ...keys] = path.split('.')
        const source = owner === 'palette' ? palette : (owner === 'base' ? hub.sets.base : hub.sets[owner][dims[owner]]).semantic
        const raw = keys.reduce((node, key) => node[key], source).$value
        if (type === 'shadow') {
          assert.deepEqual(token.$value, raw.map(layer => ({
            ...layer, color: palette.color[layer.color.slice(1, -1).split('.').at(-1)].$value,
          })))
        } else assert.deepEqual(token.$value, raw)
        const v = figma.get(keys.join('/'))
        assert.deepEqual(Object.keys(v.valuesByMode), modes)
        const val = v.valuesByMode[m]
        const key = alias?.slice(2) ?? 'breakpoint-' + keys.at(-1)
        const text = alias ? vars[alias].replace(/var\((--[\w-]+)\)/g, (_, k) => vars[k]) : raw.value + raw.unit
        assert.equal(scss.get(key), text, path)
        if (type === 'color') {
          assert.equal(css.get('--color-' + key), text)
          assert.equal(v.resolvedType, 'COLOR')
          assert.deepEqual(Object.keys(val), ['r', 'g', 'b', 'a'])
          assert.ok(Object.values(val).every(c => c >= 0 && c <= 1))
          assert.equal(val.a, raw.alpha ?? 1)
        } else if (['shadow', 'fontFamily', 'cubicBezier'].includes(type)) {
          assert.equal(v.resolvedType, 'STRING')
          assert.equal(val, text)
        } else {
          assert.equal(v.resolvedType, 'FLOAT')
          assert.equal(val, typeof raw === 'number' ? raw : raw.value * ({ rem: 16, s: 1000 }[raw.unit] ?? 1))
        }
      }
      for (const [key, alias] of Object.entries({
        '--radius-lg': '--radius', '--text-base': '--density-text-base', '--spacing': '--density-unit',
        '--font-sans': '--typo-body', '--font-weight-strong': '--typo-weight-strong',
        '--tracking-heading': '--typo-tracking-heading', '--surface-texture': '--surface-texture',
        '--shadow-md': '--surface-shadow-md', '--spacing-control-sm': '--density-control-sm',
      })) assert.equal(css.get(key), scss.get(alias.slice(2)))
      assert.equal(css.get('--breakpoint-md'), scss.get('breakpoint-md'))
    }
  })
}

test('模块入口、独立转换器与 all 产生相同结果，转换不改写已编译值', () => {
  const tokens = resolveTokens({ preset }, hub)
  const before = structuredClone(tokens)
  for (const [index, convert] of [toStyleDictionary, toFigmaVariables, toTailwindV4, toScss].entries()) {
    const format = formats[index]
    assert.deepEqual(convert(tokens), sample[format])
    assert.deepEqual(exportTokens({ preset, format }, hub), sample[format])
  }
  assert.deepEqual(tokens, before)
})

test('Figma sRGB 非线性段保留浮点精度，不经 8 位取整', () => {
  const { r, g, b, a } = variable('color/primary').valuesByMode.light
  // OKLCH(0.42 0.12 255) 的独立参考值。
  assert.ok(Math.abs(r - 0.08279565) < 1e-7)
  assert.ok(Math.abs(g - 0.30024356) < 1e-7)
  assert.ok(Math.abs(b - 0.55064826) < 1e-7)
  assert.equal(a, 1)
})

test('Figma 暗部使用线性段，保留透明黑及逐模式 alpha', () => {
  const { light, dark } = variable('color/overlay').valuesByMode
  for (const key of ['r', 'g', 'b']) assert.ok(Math.abs(light[key] - 12.92 * 0.08 ** 3) < 1e-12)
  assert.equal(light.a, 0.48)
  assert.equal(dark.a, 0.72)
  assert.deepEqual(variable('color/shade-clear').valuesByMode.dark, { r: 0, g: 0, b: 0, a: 0 })
})

test('多层内阴影按所在模式取色，SCSS 字体栈与阴影不拆成额外 Map 条目', () => {
  const out = exportTokens({ preset: 'DESK-07' }, hub)
  const light = scssMap(out.scss, 'light')
  const dark = scssMap(out.scss, 'dark')
  assert.match(light.get('surface-shadow-md'), /^inset .*oklch\(.+\), .*oklch\(.+\)$/)
  assert.notEqual(light.get('surface-shadow-md'), dark.get('surface-shadow-md'))
  assert.match(light.get('typo-body'), /", .+, sans-serif$/)
  assert.match(out.scss, /^\$hub-background: oklch\(.+\) !default;$/m)
  assert.match(out.scss, /^  "background": \$hub-background,$/m)
  assert.match(out.scss, /^  "background": \$hub-dark-background,$/m)
})

for (const mode of modes) {
  test('单模式 ' + mode + ' 只保留选中分组并以该模式作为 CSS 和 SCSS 默认值', () => {
    const out = exportTokens({ preset, mode }, hub)
    assert.deepEqual(out['style-dictionary'], { [mode]: sample['style-dictionary'][mode] })
    assert.deepEqual(collection(out).modes, [mode])
    for (const v of collection(out).variables) {
      assert.deepEqual(v.valuesByMode, { [mode]: variable(v.name).valuesByMode[mode] })
    }
    const css = cssBlocks(out['tailwind-v4'])
    assert.equal(css.length, 1)
    assert.equal(css[0].selector, '@theme')
    assert.deepEqual(css[0].values, cssBlocks(sample['tailwind-v4'])[modes.indexOf(mode)].values)
    assert.equal(out.scss.match(/\$hub-tokens-/g).length, 1)
    assert.deepEqual(scssMap(out.scss, mode), scssMap(sample.scss, mode))
    assert.ok(out.scss.includes('$hub-background: ' + css[0].values.get('--color-background') + ' !default;'))
  })
}

const options = ['--preset', preset, '--format']
const all = [...options, 'all']
const serialize = value => typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n'

for (const format of [...formats, 'all']) {
  test('CLI ' + format + ' 未指定 --out 时仅向 stdout 输出原始内容', t => {
    const dir = temp(t)
    const { stdout } = cli([...options, format], dir)
    assert.equal(stdout, serialize(format === 'all' ? sample : sample[format]))
    assert.deepEqual(readdirSync(dir), [])
  })
}

test('CLI --json 包含格式、模式和可解析的文本产物', () => {
  const { stdout } = cli([...options, 'scss', '--mode', 'dark', '--json'])
  assert.deepEqual(JSON.parse(stdout), {
    ok: true, preset, format: 'scss', mode: 'dark',
    outputs: { scss: exportTokens({ preset, mode: 'dark', format: 'scss' }, hub) },
  })
})

test('CLI all 在指定目录写出四份独立产物，报告与磁盘内容一致且可重复生成', t => {
  const dir = temp(t)
  const out = join(dir, 'nested', 'tokens')
  const args = [...all, '--mode', 'both', '--out', out, '--json']
  const report = JSON.parse(cli(args, dir).stdout)
  const names = ['GOV-01.style-dictionary.json', 'GOV-01.figma-variables.json', 'GOV-01.tailwind-v4.css', 'GOV-01.scss']
  assert.deepEqual(report, { ok: true, preset, format: 'all', mode: 'both', files: names.map(name => join(out, name)) })
  assert.deepEqual(readdirSync(out).sort(), names.toSorted())
  assert.deepEqual(JSON.parse(cli(args, dir).stdout), report)
  report.files.forEach((file, i) => assert.equal(read(file), serialize(sample[formats[i]])))
})

test('CLI 单格式写盘以 cwd 解析相对路径，文件只包含该模式', t => {
  const dir = temp(t)
  const { stdout } = cli([...options, 'figma-variables', '--mode', 'light', '--out', 'one'], dir)
  assert.deepEqual(readdirSync(join(dir, 'one')), ['GOV-01.figma-variables.json'])
  const file = join(dir, 'one', 'GOV-01.figma-variables.json')
  assert.equal(stdout.trim(), file)
  assert.deepEqual(JSON.parse(read(file)), exportTokens({ preset, mode: 'light', format: 'figma-variables' }, hub))
})

for (const [label, args, diagnostic] of [
  ['缺少预设', ['--format', 'scss'], /--preset/],
  ['缺少格式', ['--preset', preset], /--format/],
  ['未知预设', ['--preset', 'NO-99', '--format', 'all'], /Unknown preset: NO-99/],
  ['路径式预设', ['--preset', '../GOV-01', '--format', 'scss'], /Unknown preset/],
  ['未知格式', [...options, 'css'], /Unknown format: css/],
  ['原型属性不能充当格式', [...options, 'constructor'], /Unknown format/],
  ['未知模式', [...all, '--mode', 'auto'], /Unknown mode: auto/],
  ['重复参数', [...all, '--preset', preset], /Duplicate/],
  ['未知选项', [...all, '--unsafe'], /--unsafe/],
  ['空白路径', [...all, '--out', '  '], /Invalid --out/],
  ['父目录穿越', [...all, '--out', 'out/../target'], /Invalid --out/],
  ['反斜线穿越', [...all, '--out', 'out\\..\\target'], /Invalid --out/],
]) {
  test('CLI 防御 · ' + label, t => {
    const dir = temp(t)
    const { stdout, stderr } = cli(args.includes('--out') ? args : [...args, '--out', 'output'], dir, 2)
    assert.equal(stdout, '')
    assert.match(stderr, diagnostic)
    assert.deepEqual(readdirSync(dir), [])
  })
}

test('CLI --json 错误可解析，文件不能充当目录', t => {
  const dir = temp(t)
  const path = join(dir, 'file')
  writeFileSync(path, 'original')
  const report = JSON.parse(cli([...all, '--out', path, '--json'], dir, 2).stdout)
  assert.equal(report.ok, false)
  assert.match(report.error, /Invalid --out/)
  assert.equal(read(path), 'original')
})

test('CLI 拒绝经中间目录软链写入', t => {
  const dir = temp(t)
  mkdirSync(join(dir, 'real'))
  symlinkSync(join(dir, 'real'), join(dir, 'linked'), 'dir')
  const { stderr } = cli([...all, '--out', 'linked/nested'], dir, 2)
  assert.match(stderr, /Invalid --out/)
  assert.deepEqual(readdirSync(join(dir, 'real')), [])
})

for (const [kind, link] of [['软链', symlinkSync], ['硬链', linkSync]]) {
  test('CLI 四文件预检 · 最后一项为' + kind + '时不改写先前文件和链接目标', t => {
    const dir = temp(t)
    const target = join(dir, 'protected')
    const first = join(dir, 'GOV-01.style-dictionary.json')
    writeFileSync(target, 'protected')
    writeFileSync(first, 'original')
    link(target, join(dir, 'GOV-01.scss'))
    const { stderr } = cli([...all, '--out', dir], dir, 2)
    assert.match(stderr, /Unsafe output/)
    assert.equal(read(first), 'original')
    assert.equal(read(target), 'protected')
    assert.equal(readdirSync(dir).length, 3)
  })
}

test('hub --help 与 npm 脚本公开 tokens 入口', () => {
  const { stdout } = cli(['--help'], root, 0, hubScript)
  assert.match(stdout, /\btokens --preset <ID> --format <style-dictionary\|figma-variables\|tailwind-v4\|scss\|all>/)
  assert.equal(JSON.parse(read(join(root, 'package.json'))).scripts.tokens, 'node scripts/hub.mjs tokens')
})

test('hub tokens 转发单模式，stdout 与独立 CLI 逐字节一致且不落盘', t => {
  const dir = temp(t)
  const args = ['--preset', 'PRO-02', '--format', 'tailwind-v4', '--mode', 'dark']
  const { stdout } = cli(['tokens', ...args], dir, 0, hubScript)
  assert.equal(stdout, cli(args, dir).stdout)
  assert.deepEqual(readdirSync(dir), [])
})

test('hub tokens --format all --out ./tokens --json 按调用目录写出四种双模式产物', t => {
  const dir = temp(t)
  const args = ['tokens', '--preset', 'PRO-02', '--format', 'all', '--out', './tokens', '--json']
  const report = JSON.parse(cli(args, dir, 0, hubScript).stdout)
  const out = join(dir, 'tokens')
  const names = ['PRO-02.style-dictionary.json', 'PRO-02.figma-variables.json', 'PRO-02.tailwind-v4.css', 'PRO-02.scss']
  assert.deepEqual(report, {
    ok: true, preset: 'PRO-02', format: 'all', mode: 'both', files: names.map(name => join(out, name)),
  })
  assert.deepEqual(readdirSync(out).sort(), names.toSorted())
  const expected = exportTokens({ preset: 'PRO-02' }, hub)
  report.files.forEach((file, i) => assert.equal(read(file), serialize(expected[formats[i]])))
})

test('hub tokens 非法参数保留退出码 2 和文本或 JSON 诊断，不创建输出目录', t => {
  const dir = temp(t)
  const invalid = [...options, 'css', '--out', 'tokens']
  for (const args of [invalid, [...invalid, '--json']]) {
    const direct = cli(args, dir, 2)
    const result = cli(['tokens', ...args], dir, 2, hubScript)
    assert.equal(result.stdout, direct.stdout)
    assert.equal(result.stderr, direct.stderr)
  }
  assert.deepEqual(readdirSync(dir), [])
})
