import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync,
  rmSync, symlinkSync, writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import { buildRegistryArtifacts, checkRegistryArtifacts } from '../scripts/build-shadcn-registry.mjs'

const root = resolve(import.meta.dirname, '..')
const script = 'scripts/build-shadcn-registry.mjs'
const registry = 'registry/components-registry.json'
const json = path => JSON.parse(readFileSync(path, 'utf8'))
const source = json(join(root, registry)).items
const byId = (a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0

function temp(t) {
  const dir = mkdtempSync(join(import.meta.dirname, '.shadcn-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

// 将 CLI 本身复制到隔离的最小仓库，连默认 dist/r 和非法输入测试也不接触真实输出。
function fixture(t) {
  const dir = temp(t)
  for (const folder of ['scripts', 'registry', 'presets']) mkdirSync(join(dir, folder))
  copyFileSync(join(root, script), join(dir, script))
  const items = [
    { ...source.find(row => row.kind === 'block'), id: 'z-block' },
    { ...source.find(row => row.kind === 'component'), id: 'a-ui' },
  ]
  const save = rows => writeFileSync(join(dir, registry), JSON.stringify({ schemaVersion: 1, items: rows }))
  save(items)
  const preset = readdirSync(join(root, 'presets')).find(name => name.endsWith('.preset.json'))
  copyFileSync(join(root, 'presets', preset), join(dir, 'presets', preset))
  return { dir, items, save, outDir: join(dir, 'dist/r') }
}

function cli(cwd, args, status = 0) {
  const result = spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' })
  assert.equal(result.status, status, `${args.join(' ')}: ${result.stderr || result.stdout.slice(0, 300)}`)
  return args.includes('--json') ? JSON.parse(result.stdout) : result.stdout
}

test('索引、每个独立端点与源注册表逐项一致，保留 HTML、分类和无障碍信息', t => {
  const outDir = temp(t)
  const result = buildRegistryArtifacts({ root, outDir })
  const index = json(join(outDir, 'registry.json'))
  assert.equal(index.$schema, 'https://ui.shadcn.com/schema/registry.json')
  assert.equal(index.name, 'ui-design-hub')
  assert.equal(index.homepage, 'https://ui.zzxgrid.com')
  assert.equal(result.itemCount, source.length)
  assert.equal(result.fileCount, source.length + 2)
  const ids = source.map(row => row.id).sort()
  assert.deepEqual(index.items.map(item => item.name), ids)
  assert.deepEqual(readdirSync(outDir).sort(), [...ids, 'registry', 'presets'].map(id => id + '.json').sort())
  const types = { component: 'registry:ui', block: 'registry:block' }
  assert.deepEqual(new Set(index.items.map(item => item.type)), new Set(Object.values(types)))
  for (const [i, row] of source.toSorted(byId).entries()) {
    const { id, kind, name, category, tier, a11y, tokensUsed, compatiblePresets, snippet } = row
    const summary = index.items[i]
    assert.equal(summary.type, types[kind])
    assert.equal(summary.title, name)
    assert.match(summary.description, /\S/)
    assert.deepEqual(summary.categories, [category])
    assert.deepEqual(summary.meta, {
      hubCategory: category, tier, a11y, tokensUsed, compatiblePresets,
      url: `https://ui.zzxgrid.com/r/${id}.json`,
    })
    const { $schema, files, ...details } = json(join(outDir, id + '.json'))
    assert.equal($schema, 'https://ui.shadcn.com/schema/registry-item.json')
    assert.deepEqual(details, summary)
    assert.deepEqual(files, [{
      path: `components/${kind === 'block' ? 'blocks' : 'ui'}/${id}.html`,
      type: types[kind],
      target: `${kind === 'block' ? '@components/blocks' : '@ui'}/${id}.html`,
      content: snippet,
    }])
  }
})

test('预设索引动态读取全部 .preset.json，按 ID 排序并保留主题维度', t => {
  const outDir = temp(t)
  const result = buildRegistryArtifacts({ root, outDir })
  const expected = readdirSync(join(root, 'presets')).filter(file => file.endsWith('.preset.json'))
    .map(file => json(join(root, 'presets', file))).sort(byId)
  assert.ok(expected.length > 0)
  assert.equal(result.presetCount, expected.length)
  assert.deepEqual(json(join(outDir, 'presets.json')).presets, expected)
})

test('真实全量产物全部使用两空格缩进，连续构建逐字节相同', t => {
  const outDir = temp(t)
  const snapshot = () => readdirSync(outDir).sort().map(name => [name, readFileSync(join(outDir, name))])
  buildRegistryArtifacts({ outDir })
  const before = snapshot()
  for (const [name, bytes] of before) {
    assert.equal(bytes.toString(), JSON.stringify(JSON.parse(bytes), null, 2) + '\n', name)
  }
  buildRegistryArtifacts({ outDir })
  assert.deepEqual(snapshot(), before)
  assert.equal(checkRegistryArtifacts({ outDir }).ok, true)
})

test('CLI 默认 dist/r、动态数量、顺序无关，新增条目后重新读取源数据', t => {
  const { dir, items, save, outDir } = fixture(t)
  writeFileSync(join(dir, 'presets/ignored.json'), 'not a preset')
  const result = cli(dir, ['--json'])
  assert.equal(result.ok, true)
  assert.equal(result.outDir, outDir)
  assert.equal(result.itemCount, items.length)
  assert.equal(result.presetCount, 1)
  assert.equal(result.baseUrl, 'https://ui.zzxgrid.com/r')
  save(items.toReversed())
  assert.match(cli(dir, ['--check']), /PASS/)
  save([...items, { ...items[1], id: 'new-ui' }])
  assert.equal(cli(dir, ['--json']).itemCount, items.length + 1)
  assert.ok(existsSync(join(outDir, 'new-ui.json')))
})

test('CLI 自定义路径和 URL，--check 通过返回 0，字节篡改返回 1 且不写回', t => {
  const { dir } = fixture(t)
  const args = ['--out', 'public/r', '--base-url', 'https://example.org/custom/r/', '--json']
  const out = join(dir, 'public/r')
  const check = ['--check', ...args]
  assert.equal(cli(dir, check, 1).ok, false)
  assert.equal(existsSync(out), false)
  assert.equal(cli(dir, args).outDir, out)
  const index = json(join(out, 'registry.json'))
  assert.equal(index.homepage, 'https://example.org')
  assert.equal(index.items[0].meta.url, 'https://example.org/custom/r/a-ui.json')
  assert.equal(cli(dir, check).ok, true)
  const file = join(out, 'a-ui.json')
  const tampered = readFileSync(file, 'utf8') + ' '
  writeFileSync(file, tampered)
  const failed = cli(dir, check, 1)
  assert.equal(failed.ok, false)
  assert.deepEqual(failed.changed, ['a-ui.json'])
  assert.equal(readFileSync(file, 'utf8'), tampered)
})

test('检查同时识别缺失、损坏和残留端点，不修复或清理文件', t => {
  const { dir, outDir } = fixture(t)
  buildRegistryArtifacts({ root: dir })
  rmSync(join(outDir, 'presets.json'))
  writeFileSync(join(outDir, 'registry.json'), '{')
  writeFileSync(join(outDir, 'obsolete.json'), '{}')
  const result = checkRegistryArtifacts({ root: dir })
  assert.equal(result.ok, false)
  assert.deepEqual(result.missing, ['presets.json'])
  assert.deepEqual(result.changed, ['registry.json'])
  assert.deepEqual(result.unexpected, ['obsolete.json'])
  assert.equal(existsSync(join(outDir, 'presets.json')), false)
  assert.equal(readFileSync(join(outDir, 'registry.json'), 'utf8'), '{')
  assert.ok(existsSync(join(outDir, 'obsolete.json')))
})

test('非法 ID、穿越、重复和索引重名在写入前失败，CLI 退出 2', t => {
  const { dir, items, save, outDir } = fixture(t)
  for (const id of ['../escape', '..\\escape', 'x/y', '%2f', 'Bad', 'a_b', '', 123, 'presets', 'registry', items[0].id]) {
    save([items[0], { ...items[1], id }])
    assert.throws(() => buildRegistryArtifacts({ root: dir }), /id/i)
  }
  save([items[0], { ...items[1], id: '../../escape' }])
  assert.match(cli(dir, ['--json'], 2).error, /id/i)
  assert.equal(existsSync(outDir), false)
  assert.equal(existsSync(join(dir, 'escape.json')), false)
})

test('非法参数、缺失值、不安全的 URL 和输出路径退出 2', t => {
  const { dir, outDir } = fixture(t)
  for (const args of [
    ['--oops'], ['extra'], ['--out'], ['--out='], ['--out', '../outside'], ['--check', '--check'],
    ['--base-url'], ['--base-url', 'not-a-url'], ['--base-url', 'file:///tmp'],
    ['--base-url', 'https://example.org/r?query'], ['--base-url', 'https://user:pass@example.org/r'],
  ]) {
    const result = cli(dir, ['--json', ...args], 2)
    assert.equal(result.ok, false)
    assert.match(result.error, /\S/)
  }
  assert.equal(existsSync(outDir), false)
})

test('输出文件不能通过符号链接改写目录外文件', t => {
  const { dir, outDir } = fixture(t)
  mkdirSync(outDir, { recursive: true })
  const target = join(dir, 'protected.txt')
  writeFileSync(target, 'safe')
  symlinkSync(target, join(outDir, 'z-block.json'))
  assert.throws(() => buildRegistryArtifacts({ root: dir }), /Unsafe output/)
  assert.deepEqual(readdirSync(outDir), ['z-block.json'])
  assert.equal(readFileSync(target, 'utf8'), 'safe')
})
