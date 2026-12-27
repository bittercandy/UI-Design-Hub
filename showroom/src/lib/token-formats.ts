// 浏览器端跨生态 Token 导出：转换规则对齐 scripts/export-tokens-formats.mjs。
// 输入为 export-kit.json 的编译结果与注册表路径，支持四维自定义组合。
// mode 是默认模式，四种格式始终同时包含浅色与深色；基准预设 + light 的输出与 CLI 逐字节一致（由测试保证）。
import { tokens as registryTokens } from '../../../registry/token-registry.json'
import { AXES, findPreset, isCustom, lookTitle, MODES, type Axis, type Look, type Mode } from './catalog'
import { linearRGB } from './contrast'
import { kit } from './exporters'
import { check } from './rules'

interface Color { colorSpace: string; components: [number, number, number]; alpha?: number }
interface Dimension { value: number; unit: string }
interface TokenNode { $value: unknown; $description?: string }
interface RegistryEntry { owner: 'base' | Axis; path: string; css: string | null; type: string }

interface Token {
  keys: string[]
  /** CSS 变量名去掉前缀 `--`，同时用作 SCSS 变量名与 Map 键 */
  name: string
  type: string
  value: unknown
  /** 已展开 var() 的 CSS 文本 */
  text: string
  description: string
}
interface Resolved { title: string; modes: Mode[]; byMode: Record<Mode, Token[]> }

export type DtcgToken = { $type: string; $value: unknown; $description: string }
export type DtcgGroup = { [key: string]: DtcgGroup | DtcgToken }
export type FigmaColor = { r: number; g: number; b: number; a: number }
export type FigmaValue = FigmaColor | number | string
export interface FigmaVariable {
  name: string
  description: string
  resolvedType: 'COLOR' | 'FLOAT' | 'STRING'
  valuesByMode: Record<Mode, FigmaValue>
}
export interface FigmaVariables { collections: { name: string; modes: Mode[]; variables: FigmaVariable[] }[] }

const pick = (tree: unknown, path: string) =>
  path.split('.').reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], tree) as TokenNode

function resolve(look: Look, mode: Mode): Resolved {
  const preset = findPreset(look.base)
  if (!preset) throw new Error('Unknown preset ' + look.base)
  for (const axis of AXES) {
    if (!Object.hasOwn(kit.sets[axis], look.dims[axis])) throw new Error('Unknown ' + axis + ' ' + look.dims[axis])
  }
  // 与 exportFiles 相同，只校验默认模式，避免五件套可导出而跨生态格式失败。
  const broken = check(look.dims, [mode])
  if (broken) throw new Error(broken.rule.id + ' ' + broken.rule.reason)

  const custom = isCustom(look)
  const { palette, surface, density, typography, base } = kit.sets
  const compile = (m: Mode) => {
    const sources = {
      base, palette: palette[look.dims.palette][m], surface: surface[look.dims.surface],
      density: density[look.dims.density], typography: typography[look.dims.typography]
    }
    return (registryTokens as RegistryEntry[]).map(({ owner, path, css, type }): Token => {
      const { $value, $description } = pick(sources[owner], path)
      const keys = path.split('.').slice(1)
      // 断点在注册表中没有 CSS 别名，仍需纳入全部四种格式。
      const name = css ? css.slice(2) : keys.slice(1).join('-')
      let value = $value
      let text = css ? sources[owner].vars[css] : ($value as Dimension).value + ($value as Dimension).unit
      if (type === 'shadow') {
        // 阴影引用当前模式的色板，离开 Hub 后引用失效，这里展开为实际颜色。
        value = ($value as { color: string }[]).map(layer =>
          ({ ...layer, color: pick(sources.palette, layer.color.slice(1, -1)).$value }))
        text = text.replace(/var\((--[\w-]+)\)/g, (_, key: string) => sources.palette.vars[key])
      }
      return { keys, name, type, value, text, description: $description ?? (custom ? lookTitle(look) : preset.name) + ' · ' + path }
    })
  }
  return {
    title: custom ? lookTitle(look) : preset.id,
    modes: mode === 'dark' ? ['dark', 'light'] : ['light', 'dark'],
    byMode: { light: compile('light'), dark: compile('dark') }
  }
}

/** W3C DTCG / Style Dictionary v4：light 与 dark 两个分组，两组结构相同，不区分默认模式。 */
export function buildStyleDictionaryTokens(look: Look, mode: Mode): Record<Mode, DtcgGroup> {
  const { byMode } = resolve(look, mode)
  const result: Record<Mode, DtcgGroup> = { light: {}, dark: {} }
  for (const m of MODES) {
    for (const { keys, type, value, description } of byMode[m]) {
      let group = result[m]
      for (const key of keys.slice(0, -1)) group = (group[key] ??= {}) as DtcgGroup
      group[keys.at(-1)!] = { $type: type, $value: value, $description: description }
    }
  }
  return result
}

// Figma 使用 0..1 的非线性 sRGB 分量，不能先量化到 8 位。
function toFigmaColor({ components, alpha = 1 }: Color): FigmaColor {
  const [r, g, b] = linearRGB(components).map(c =>
    c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)
  return { r, g, b, a: alpha }
}

function figmaValue({ type, value, text }: Token): FigmaValue {
  switch (type) {
    case 'color': return toFigmaColor(value as Color)
    case 'dimension': {
      const { value: size, unit } = value as Dimension
      return unit === 'rem' ? size * 16 : size
    }
    case 'duration': {
      const { value: time, unit } = value as Dimension
      return unit === 's' ? time * 1000 : time
    }
    case 'number':
    case 'fontWeight': return value as number
    default: return text
  }
}

/** Figma Variables：尺寸用 px（1rem = 16px），时长用 ms，复合值保留 CSS 文本；首个 mode 即 Figma 的默认模式。 */
export function buildFigmaVariablesTokens(look: Look, mode: Mode): FigmaVariables {
  const { title, modes, byMode } = resolve(look, mode)
  const variables = byMode[mode].map(({ keys, description }, index): FigmaVariable => {
    const valuesByMode = Object.fromEntries(modes.map(m => [m, figmaValue(byMode[m][index])])) as Record<Mode, FigmaValue>
    const value = valuesByMode[mode]
    const resolvedType = typeof value === 'number' ? 'FLOAT' : typeof value === 'string' ? 'STRING' : 'COLOR'
    return { name: keys.join('/'), description, resolvedType, valuesByMode }
  })
  return { collections: [{ name: title, modes, variables }] }
}

/** Tailwind CSS v4：复用 templates/theme.css 的命名与排版比例并展开 var()，不依赖外部 tokens.css。 */
export function buildTailwindV4ThemeCss(look: Look, mode: Mode): string {
  const { byMode } = resolve(look, mode)
  const template = kit.templates.theme.match(/@theme\s+inline\s*\{([^}]*)\}/)?.[1]
  if (!template) throw new Error('Missing @theme inline in templates/theme.css')
  // 深色默认时沿用 tokens.css 的约定：根节点未声明 light 即取深色。
  const dark = mode === 'dark' ? ':root:where(:not([data-mode="light"])),\n[data-mode="dark"]' : '[data-mode="dark"]'
  return MODES.map(m => {
    const vars = new Map(byMode[m].map(({ name, text }) => ['--' + name, text]))
    const used = new Set<string>()
    const declarations = template.replace(/var\((--[\w-]+)\)/g, (_, key: string) => {
      const value = vars.get(key)
      if (value === undefined) throw new Error('Unknown theme variable: ' + key)
      used.add(key)
      return value
    }).trimEnd()
    const extra = [...vars].filter(([key]) => !used.has(key)).map(([key, value]) => `  ${key}: ${value};`)
    return `${m === 'light' ? '@theme' : dark} {${declarations}\n${extra.join('\n')}\n}\n`
  }).join('\n')
}

/** SCSS：`$hub-*` 取默认模式的值，另一模式只为有差异的 Token 增加变量，两份 Map 均完整。 */
export function buildScssTokens(look: Look, mode: Mode): string {
  const { modes, byMode } = resolve(look, mode)
  const variables: string[] = []
  const maps = modes.map(m => {
    const entries = byMode[m].map(({ name, text }, index) => {
      // Map 只引用变量，避免字体栈和多层阴影的逗号切断条目。
      const changed = text !== byMode[mode][index].text
      const variable = '$hub-' + (changed ? m + '-' : '') + name
      if (m === mode || changed) variables.push(`${variable}: ${text} !default;`)
      return `  "${name}": ${variable},`
    })
    return `$hub-tokens-${m}: (\n${entries.join('\n')}\n) !default;`
  })
  return variables.join('\n') + '\n\n' + maps.join('\n\n') + '\n'
}

const stringify = (data: unknown) => JSON.stringify(data, null, 2) + '\n'

export const TOKEN_FORMAT_SPECS = [
  {
    id: 'style-dictionary', label: 'Style Dictionary', suffix: 'style-dictionary.json', mime: 'application/json',
    description: 'W3C DTCG 格式，light 与 dark 各为一组，供 Style Dictionary v4 生成多端代码。'
  },
  {
    id: 'figma-variables', label: 'Figma Variables', suffix: 'figma-variables.json', mime: 'application/json',
    description: '一个变量集合、两个模式，需通过支持 JSON 的 Figma 插件或脚本导入。尺寸单位为 px，时长单位为 ms。'
  },
  {
    id: 'tailwind-v4', label: 'Tailwind CSS v4', suffix: 'tailwind-v4.css', mime: 'text/css',
    description: '在 @import "tailwindcss" 之后引入，用 data-mode 属性切换深浅色。'
  },
  {
    id: 'scss', label: 'SCSS', suffix: 'scss', mime: 'text/x-scss',
    description: '用 @use 引入。变量都可覆盖，两份 Map 分别包含浅色与深色的全部 Token。'
  }
] as const
export type TokenFormat = (typeof TOKEN_FORMAT_SPECS)[number]['id']

const BUILDERS: Record<TokenFormat, (look: Look, mode: Mode) => string> = {
  'style-dictionary': (look, mode) => stringify(buildStyleDictionaryTokens(look, mode)),
  'figma-variables': (look, mode) => stringify(buildFigmaVariablesTokens(look, mode)),
  'tailwind-v4': buildTailwindV4ThemeCss,
  scss: buildScssTokens
}

export interface TokenFormatFile { filename: string; mime: string; content: string }

/** 文件名与 CLI --out 一致：`<预设 ID>.<后缀>`。 */
export function buildTokenFormatFile(format: TokenFormat, look: Look, mode: Mode): TokenFormatFile {
  const spec = TOKEN_FORMAT_SPECS.find(item => item.id === format)
  if (!spec) throw new Error('Unknown format: ' + format)
  return { filename: `${look.base}.${spec.suffix}`, mime: spec.mime, content: BUILDERS[format](look, mode) }
}
