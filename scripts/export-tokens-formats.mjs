#!/usr/bin/env node
// node scripts/export-tokens-formats.mjs --preset GOV-01 --format all [--mode both] [--out dir] [--json]
// 模块入口 exportTokens(options, hub?) 返回原生对象或文本。all 返回以格式名为键的对象。
// CLI 默认输出原始内容，--json 加入元数据。写盘时只报告文件名，不改变文件内容。
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, parse, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { linearRGB, loadHub, themeVars } from './hub.mjs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const formats = {
  'style-dictionary': { convert: toStyleDictionary, suffix: 'style-dictionary.json' },
  'figma-variables': { convert: toFigmaVariables, suffix: 'figma-variables.json' },
  'tailwind-v4': { convert: toTailwindV4, suffix: 'tailwind-v4.css' },
  scss: { convert: toScss, suffix: 'scss' },
}
const pick = (tree, path) => path.split('.').reduce((node, key) => node[key], tree)

// 同一次编译保留 DTCG 类型值与 Hub CSS 表达式。阴影颜色必须按当前模式解析，
// 否则移动到 light/dark 分组后，原先的绝对引用会失效。
export function resolveTokens({ preset, mode = 'both' }, hub = loadHub()) {
  const { catalog, sets, validate } = hub
  const selected = catalog.presets.find(p => p.id === preset)
  if (!selected || !/^[A-Z][A-Z0-9]+-\d+$/.test(preset)) throw new Error('Unknown preset: ' + preset)
  if (!['light', 'dark', 'both'].includes(mode)) throw new Error('Unknown mode: ' + mode)
  const { dims } = selected
  const modes = mode === 'both' ? ['light', 'dark'] : [mode]
  const { tokens } = JSON.parse(read('registry/token-registry.json'))
  const byMode = {}
  for (const m of modes) {
    validate(dims, m)
    const vars = themeVars(hub, dims, m)
    const palette = sets.palette[dims.palette][m]
    const sources = { base: sets.base, palette }
    for (const [axis, id] of Object.entries(dims)) {
      if (axis !== 'palette') sources[axis] = sets[axis][id]
    }
    byMode[m] = tokens.map(({ owner, path, css, type }) => {
      const { $value, $description } = pick(sources[owner], path)
      const keys = path.split('.').slice(1)
      // 断点在注册表中没有 CSS 别名，仍需纳入全部四种格式。
      const name = css ? css.slice(2) : keys.slice(1).join('-')
      let text = css ? vars[css] : $value.value + $value.unit
      let value = $value
      if (type === 'shadow') {
        value = $value.map(layer => ({ ...layer, color: pick(palette, layer.color.slice(1, -1)).$value }))
        text = text.replace(/var\((--[\w-]+)\)/g, (_, key) => vars[key])
      }
      return { keys, name, type, value, text, description: $description ?? selected.name + ' · ' + path }
    })
  }
  return { preset, modes, byMode }
}

export function toStyleDictionary({ modes, byMode }) {
  const result = {}
  for (const m of modes) {
    result[m] = {}
    for (const { keys, type, value, description } of byMode[m]) {
      let group = result[m]
      for (const key of keys.slice(0, -1)) group = group[key] ??= {}
      group[keys.at(-1)] = { $type: type, $value: value, $description: description }
    }
  }
  return result
}

// Hub 已裁剪至线性 sRGB。Figma 使用 0..1 的非线性分量，不能先量化到 8 位。
function rgba({ components, alpha = 1 }) {
  const [r, g, b] = linearRGB(components).map(c =>
    c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)
  return { r, g, b, a: alpha }
}

function figmaValue({ type, value, text }) {
  switch (type) {
    case 'color': return rgba(value)
    case 'dimension': return value.unit === 'rem' ? value.value * 16 : value.value
    case 'duration': return value.unit === 's' ? value.value * 1000 : value.value
    case 'number':
    case 'fontWeight': return value
    default: return text
  }
}

// 按模式名交换数据。尺寸用 px（1rem = 16px），时长用 ms，复合值保留为 CSS 字符串。
export function toFigmaVariables({ preset, modes, byMode }) {
  const variables = byMode[modes[0]].map(({ keys, description }, index) => {
    const valuesByMode = Object.fromEntries(modes.map(m => [m, figmaValue(byMode[m][index])]))
    const value = valuesByMode[modes[0]]
    const resolvedType = typeof value === 'number' ? 'FLOAT' : typeof value === 'string' ? 'STRING' : 'COLOR'
    return { name: keys.join('/'), description, resolvedType, valuesByMode }
  })
  return { collections: [{ name: preset, modes, variables }] }
}

// 复用仓库模板的命名、圆角与排版比例，展开 var()，不依赖外部 tokens.css。
export function toTailwindV4({ modes, byMode }) {
  const template = read('templates/theme.css').match(/@theme\s+inline\s*\{([^}]*)\}/)?.[1]
  if (!template) throw new Error('Missing @theme inline in templates/theme.css')
  return modes.map((m, i) => {
    const vars = new Map(byMode[m].map(({ name, text }) => ['--' + name, text]))
    const used = new Set()
    const declarations = template.replace(/var\((--[\w-]+)\)/g, (_, key) => {
      if (!vars.has(key)) throw new Error('Unknown theme variable: ' + key)
      used.add(key)
      return vars.get(key)
    }).trimEnd()
    const extra = []
    for (const [key, value] of vars) {
      if (!used.has(key)) extra.push(`  ${key}: ${value};`)
    }
    const selector = i === 0 ? '@theme' : '[data-mode="dark"]'
    return `${selector} {${declarations}\n${extra.join('\n')}\n}\n`
  }).join('\n')
}

export function toScss({ modes, byMode }) {
  const variables = []
  const maps = []
  const defaults = byMode[modes[0]]
  for (const m of modes) {
    const entries = byMode[m].map(({ name, text }, index) => {
      // 复用未变的默认值。Map 只引用变量，避免字体栈和多层阴影的逗号切断条目。
      const changed = text !== defaults[index].text
      const variable = '$hub-' + (changed ? m + '-' : '') + name
      if (m === modes[0] || changed) variables.push(`${variable}: ${text} !default;`)
      return `  "${name}": ${variable},`
    })
    maps.push(`$hub-tokens-${m}: (\n${entries.join('\n')}\n) !default;`)
  }
  return variables.join('\n') + '\n\n' + maps.join('\n\n') + '\n'
}

export function exportTokens({ preset, mode = 'both', format = 'all' }, hub) {
  if (format !== 'all' && !Object.hasOwn(formats, format)) throw new Error('Unknown format: ' + format)
  const tokens = resolveTokens({ preset, mode }, hub)
  if (format !== 'all') return formats[format].convert(tokens)
  return Object.fromEntries(Object.entries(formats).map(([key, { convert }]) => [key, convert(tokens)]))
}

const serialize = value => typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n'
const stat = path => lstatSync(path, { throwIfNoEntry: false })

function save(out, preset, outputs) {
  const dir = resolve(out)
  if (!out.trim() || /[\x00-\x1f]/.test(out) || out.split(/[\\/]/).includes('..') || dir === parse(dir).root) {
    throw new Error('Invalid --out directory: ' + out)
  }
  // 先检查全部目标，避免后面的文件冲突导致前面的文件被覆盖。
  for (let path = dir; dirname(path) !== path; path = dirname(path)) {
    // macOS 的系统临时目录通过 /tmp、/var 映射到 /private。
    if (process.platform === 'darwin' && path !== dir && ['/tmp', '/var'].includes(path)) break
    const entry = stat(path)
    if (entry && !entry.isDirectory()) throw new Error('Invalid --out directory: ' + path)
  }
  const files = Object.entries(outputs).map(([key, value]) => {
    const path = join(dir, preset + '.' + formats[key].suffix)
    const entry = stat(path)
    if (entry && (!entry.isFile() || entry.nlink !== 1)) throw new Error('Unsafe output: ' + path)
    return { path, content: serialize(value) }
  })
  mkdirSync(dir, { recursive: true })
  for (const { path, content } of files) writeFileSync(path, content)
  return files.map(file => file.path)
}

function main(args) {
  const string = { type: 'string' }
  const { values, tokens } = parseArgs({
    args, tokens: true,
    options: { preset: string, format: string, mode: string, out: string, json: { type: 'boolean' } },
  })
  if (tokens.length !== Object.keys(values).length) throw new Error('Duplicate or invalid arguments')
  const { preset, format, mode = 'both', out, json } = values
  if (!preset || !format) throw new Error('Required: --preset <ID> --format <style-dictionary|figma-variables|tailwind-v4|scss|all>')
  const result = exportTokens({ preset, format, mode })
  const outputs = format === 'all' ? result : { [format]: result }
  const report = { ok: true, preset, format, mode }
  if (out !== undefined) {
    const files = save(out, preset, outputs)
    console.log(json ? JSON.stringify({ ...report, files }) : files.join('\n'))
  } else {
    process.stdout.write(serialize(json ? { ...report, outputs } : result))
  }
}

if (import.meta.main) {
  try {
    main(process.argv.slice(2))
  } catch (error) {
    if (process.argv.slice(2).includes('--json')) console.log(JSON.stringify({ ok: false, error: error.message }))
    else console.error('export-tokens-formats: ' + error.message)
    process.exitCode = 2
  }
}
