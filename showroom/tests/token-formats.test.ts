import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { compile } from 'tailwindcss'
import { describe, expect, it } from 'vitest'
import { tokens as registry } from '../../registry/token-registry.json'
import { AXES, catalog, lookOf, lookTitle, MODES, type Look, type Mode } from '../src/lib/catalog'
import { exportFiles } from '../src/lib/exporters'
import {
  buildFigmaVariablesTokens, buildScssTokens, buildStyleDictionaryTokens, buildTailwindV4ThemeCss,
  buildTokenFormatFile, TOKEN_FORMAT_SPECS, type DtcgGroup, type DtcgToken, type FigmaColor
} from '../src/lib/token-formats'

// CLI 是无类型声明的 .mjs，经 URL 动态加载。
const script = (name: string) => import(pathToFileURL(resolve(import.meta.dirname, '../../scripts', name)).href)
const { exportTokens } = await script('export-tokens-formats.mjs')
const hub = (await script('hub.mjs')).loadHub()

const preset = (id: string) => catalog.presets.find(p => p.id === id)!
const custom: Look = {
  base: 'PRO-02',
  dims: { palette: 'plum', surface: 'brutal', density: 'spacious', typography: 'mono-tech' }
}
const serialize = (value: unknown) => typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n'

function flatten(group: DtcgGroup, prefix = ''): [string, DtcgToken][] {
  return Object.entries(group).flatMap(([key, node]) => Object.hasOwn(node, '$value')
    ? [[prefix + key, node as DtcgToken] as [string, DtcgToken]] : flatten(node as DtcgGroup, prefix + key + '.'))
}

function declarations(block: string) {
  return new Map([...block.matchAll(/^ {2}(--[\w-]+): (.+);$/gm)].map(([, key, value]) => [key, value]))
}

/** 从 tokens.css 读取展开阴影颜色后的编译值，作为独立于本模块的参照。 */
async function compiled(look: Look, mode: Mode) {
  const [light, dark] = (await exportFiles(look, mode))['tokens.css'].split('\n\n').map(declarations)
  const expand = (vars: Map<string, string>) =>
    new Map([...vars].map(([key, value]) => [key, value.replace(/var\((--[\w-]+)\)/g, (_, name) => vars.get(name)!)]))
  return { light: expand(light), dark: expand(dark) }
}

function scssMap(scss: string, mode: Mode) {
  const variables = new Map([...scss.matchAll(/^(\$hub-[\w-]+): (.+) !default;$/gm)].map(([, key, value]) => [key, value]))
  const body = scss.split(`$hub-tokens-${mode}: (\n`)[1].split('\n) !default;')[0]
  return new Map(body.split('\n').map(line => {
    const [, key, variable] = line.match(/^ {2}"([\w-]+)": (\$hub-[\w-]+),$/)!
    expect(variables.has(variable), line).toBe(true)
    return [key, variables.get(variable)!]
  }))
}

describe('跨生态 Token 格式', () => {
  it('元数据覆盖 CLI 的四种格式，文件名与 MIME 唯一对应', () => {
    expect(TOKEN_FORMAT_SPECS.map(spec => spec.id)).toEqual(['style-dictionary', 'figma-variables', 'tailwind-v4', 'scss'])
    const files = TOKEN_FORMAT_SPECS.map(({ id }) => buildTokenFormatFile(id, lookOf(preset('GOV-01')), 'light'))
    expect(files.map(({ filename, mime }) => [filename, mime])).toEqual([
      ['GOV-01.style-dictionary.json', 'application/json'], ['GOV-01.figma-variables.json', 'application/json'],
      ['GOV-01.tailwind-v4.css', 'text/css'], ['GOV-01.scss', 'text/x-scss']
    ])
  })

  for (const p of catalog.presets) {
    it(`${p.id} 浅色默认时四种格式与 CLI 输出逐字节一致`, () => {
      const cli = exportTokens({ preset: p.id }, hub)
      for (const { id } of TOKEN_FORMAT_SPECS) {
        expect(buildTokenFormatFile(id, lookOf(p), 'light').content === serialize(cli[id]), id).toBe(true)
      }
    })
  }

  it('自定义四维组合与 CLI 转换器对同一组合的结果一致，并标明不是原预设', () => {
    const title = lookTitle(custom)
    expect(title).toMatch(/^PRO-02 \+ /)
    // 把组合临时登记为预设交给 CLI，两端只应在文件名上不同。
    const cli = exportTokens({ preset: 'PRO-02' }, {
      ...hub, catalog: { ...hub.catalog, presets: [{ ...preset('PRO-02'), name: title, dims: custom.dims }] }
    })
    cli['figma-variables'].collections[0].name = title
    for (const { id } of TOKEN_FORMAT_SPECS) {
      const file = buildTokenFormatFile(id, custom, 'light')
      expect(file.content === serialize(cli[id]), id).toBe(true)
      expect(file.content).not.toBe(buildTokenFormatFile(id, lookOf(preset('PRO-02')), 'light').content)
    }
  })

  it('单独切换任一维度都会改变四种格式的输出', () => {
    const look = lookOf(preset('GOV-01'))
    for (const axis of AXES) {
      const id = custom.dims[axis]
      expect(look.dims[axis]).not.toBe(id)
      const changed = { ...look, dims: { ...look.dims, [axis]: id } }
      for (const spec of TOKEN_FORMAT_SPECS) {
        expect(buildTokenFormatFile(spec.id, changed, 'light').content === buildTokenFormatFile(spec.id, look, 'light').content,
          axis + ' ' + spec.id).toBe(false)
      }
    }
  })

  for (const mode of MODES) {
    it(`自定义组合 ${mode} 默认：四种格式的双模式数值与 tokens.css 一致`, async () => {
      const css = await compiled(custom, mode)
      const dictionary = buildStyleDictionaryTokens(custom, mode)
      const { collections: [collection] } = buildFigmaVariablesTokens(custom, mode)
      const scss = buildScssTokens(custom, mode)
      for (const output of [serialize(dictionary), serialize(collection), scss, buildTailwindV4ThemeCss(custom, mode)]) {
        expect(output).not.toMatch(/undefined|NaN|\{semantic\.|var\(--/)
      }
      expect(Object.keys(dictionary)).toEqual(['light', 'dark'])
      expect(collection.modes[0]).toBe(mode)
      expect(collection.modes.toSorted()).toEqual(['dark', 'light'])
      expect(collection.variables).toHaveLength(registry.length)

      for (const m of MODES) {
        const tokens = new Map(flatten(dictionary[m], 'semantic.'))
        const map = scssMap(scss, m)
        expect(tokens.size).toBe(registry.length)
        expect(map.size).toBe(registry.length)
        for (const [index, { path, type, css: name }] of registry.entries()) {
          const token = tokens.get(path)!
          expect(token.$type).toBe(type)
          expect(token.$description.trim()).not.toBe('')
          if (name) expect(map.get(name.slice(2)), path).toBe(css[m].get(name))
          const variable = collection.variables[index]
          expect('semantic.' + variable.name.replaceAll('/', '.')).toBe(path)
          const value = variable.valuesByMode[m]
          if (type === 'color') {
            expect(variable.resolvedType).toBe('COLOR')
            expect(Object.keys(value)).toEqual(['r', 'g', 'b', 'a'])
            expect(Object.values(value as FigmaColor).every(c => c >= 0 && c <= 1)).toBe(true)
          } else {
            expect(typeof value).toBe(variable.resolvedType === 'FLOAT' ? 'number' : 'string')
          }
        }
      }
      // 不带模式前缀的变量取默认模式的值。
      expect(scss).toContain(`$hub-background: ${css[mode].get('--background')} !default;`)
      expect(scss).toContain(`$hub-${mode === 'light' ? 'dark' : 'light'}-background: `)
    })

    it(`Tailwind v4 编译器接受 ${mode} 默认的产物，工具类与深色覆盖生效`, async () => {
      const css = await compiled(custom, mode)
      const source = buildTailwindV4ThemeCss(custom, mode)
      expect(source).toMatch(/^@theme \{\n/)
      expect(source).toContain('[data-mode="dark"] {\n')
      expect(source.includes(':root:where(:not([data-mode="light"]))')).toBe(mode === 'dark')
      const output = (await compile(source + '\n@tailwind utilities;')).build(['bg-primary', 'rounded-lg', 'h-control-md'])
      expect(output).toContain('background-color: var(--color-primary)')
      expect(output).toContain('height: var(--spacing-control-md)')
      expect(output).toContain(`--color-primary: ${css.light.get('--primary')};`)
      expect(output).toContain(`--color-primary: ${css.dark.get('--primary')};`)
    })
  }

  it('规则与导出五件套一致：只校验默认模式，未知预设、维度和格式均拒绝', async () => {
    const glass: Look = { base: 'GOV-01', dims: { ...preset('GOV-01').dims, surface: 'glass' } }
    await expect(exportFiles(glass, 'dark')).resolves.toBeDefined()
    for (const { id } of TOKEN_FORMAT_SPECS) {
      expect(() => buildTokenFormatFile(id, glass, 'light')).toThrow('R1')
      expect(() => buildTokenFormatFile(id, glass, 'dark')).not.toThrow()
    }
    expect(() => buildScssTokens({ ...custom, base: 'NO-99' }, 'light')).toThrow('Unknown preset NO-99')
    expect(() => buildScssTokens({ ...custom, dims: { ...custom.dims, palette: 'nope' } }, 'light')).toThrow('Unknown palette nope')
    expect(() => buildTokenFormatFile('css' as never, custom, 'light')).toThrow('Unknown format: css')
  })

  it('构建不改写编译数据，重复调用结果相同', () => {
    for (const { id } of TOKEN_FORMAT_SPECS) {
      const first = buildTokenFormatFile(id, custom, 'dark')
      buildTokenFormatFile(id, custom, 'light')
      expect(buildTokenFormatFile(id, custom, 'dark')).toEqual(first)
    }
  })
})
