// 浏览器端导出器：逐行对齐 scripts/hub.mjs 的 exportTheme()，
// 输入为 sync-hub.mjs 从 loadHub() 导出的 export-kit.json，输出与 CLI 字节一致（由 tests/export.test.ts 保证）。
import tasteJson from '../../../registry/taste-contracts.json'
import kitJson from '../generated/export-kit.json'
import { AXES, catalog, findPreset, type Catalog, type Dims, type Look, type Mode, type Preset } from './catalog'
import { PARAM } from './url'
import { check } from './rules'
import { appendRecipe } from '../craft/recipe'

type Vars = Record<string, string>
interface Compiled { vars: Vars; semantic: Record<string, unknown> }
export interface ExportKit {
  hub: string
  hubVersion: string
  sets: {
    base: Compiled
    palette: Record<string, Record<Mode, Compiled>>
    surface: Record<string, Compiled>
    density: Record<string, Compiled>
    typography: Record<string, Compiled>
  }
  templates: { design: string; theme: string }
}
export const kit = kitJson as unknown as ExportKit

export const EXPORT_FILES = ['DESIGN.md', 'tokens.css', 'tokens.json', 'theme.css', 'hub-lock.json'] as const
export type ExportFiles = Record<(typeof EXPORT_FILES)[number], string>

const stringify = (data: unknown) => JSON.stringify(data, null, 2) + '\n'

export async function sha256(text: string) {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')
}

function block(selector: string, vars: Vars) {
  const lines = Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`)
  return selector + ' {\n' + lines.join('\n') + '\n}\n'
}

function compatibility(vars: Vars, palette: Record<Mode, Compiled>) {
  const legacy = ({ vars: c }: Compiled) => ({
    bg: c['--background'], surface: c['--card'], textPrimary: c['--foreground'],
    textSecondary: c['--muted-foreground'], brand: c['--primary'], highlight: c['--brand'],
    border: c['--border'], success: c['--success'], warning: c['--warning'], danger: c['--destructive']
  })
  const duration = Object.fromEntries(['hover', 'press', 'enter'].map(k => [k, vars['--base-duration-' + k]]))
  return {
    light: legacy(palette.light), dark: legacy(palette.dark),
    primitive: { radius: { md: vars['--radius'] }, duration },
    component: { button: { minTouchTarget: vars['--base-touch-min'], radius: vars['--radius'] } }
  }
}

function renderDesign(cat: Catalog, k: ExportKit, preset: Preset, dims: Dims, mode: Mode, vars: Vars, digest: string, version: string) {
  const metadata = AXES.map(a => cat.dimensions[a].find(entry => entry.id === dims[a])!)
  const custom = mode !== preset.defaultMode || AXES.some(a => dims[a] !== preset.dims[a])
  const taste = (tasteJson.presets as Record<string, {
    suitableScenes: string[]
    unsuitableScenes: string[]
    densityRhythm: { level: string; whitespace: string; singleScreenFocus: string }
    typeAndContrastAnchors: { l1Scale: string | number; bodyScale: string | number; minContrastAA: number; maxShowpiecePerPage: number }
    antiPatterns: string[]
  }>)[preset.id]
  if (!taste) throw new Error('Missing taste contract for ' + preset.id)
  if (tasteJson.preflightPrompt.length !== 4) throw new Error('Expected four taste preflight prompts')
  const { densityRhythm, typeAndContrastAnchors } = taste
  const fields: Record<string, string> = {
    preset: preset.id, version, hash: digest, mode, dims: AXES.map(a => dims[a]).join(' × '),
    name: custom ? metadata.map(item => item.name).join(' · ') : preset.name,
    tasteNote: custom ? '> 以下为原预设的审美基准。自定义参数以本次导出的 tokens.css 为准。\n' : '',
    suitableScenes: taste.suitableScenes.join('；'),
    unsuitableScenes: taste.unsuitableScenes.join('；'),
    density: densityRhythm.level, whitespace: densityRhythm.whitespace, focus: densityRhythm.singleScreenFocus,
    l1: String(typeAndContrastAnchors.l1Scale), bodyScale: String(typeAndContrastAnchors.bodyScale),
    contrast: String(typeAndContrastAnchors.minContrastAA), maxShowpiece: String(typeAndContrastAnchors.maxShowpiecePerPage),
    antiPatterns: taste.antiPatterns.map(rule => '- ' + rule).join('\n'),
    preflight: tasteJson.preflightPrompt.map(prompt => '- [ ] ' + prompt).join('\n'),
    positive: custom ? metadata[0].description : preset.keywords.positive.join('、'),
    negative: custom ? '装饰渐变、低对比、无意义动效' : preset.keywords.negative.join('、'),
    memory: custom ? metadata.slice(1).map(item => item.description).join('，') : preset.memoryPoint,
    primary: vars['--primary'], size: vars['--density-text-base'], leading: vars['--density-leading'],
    control: vars['--density-control-md'], radius: vars['--radius'],
    body: vars['--typo-body'], heading: vars['--typo-heading']
  }
  const result = k.templates.design.replace(/{{(\w+)}}/g, (_, key: string) => {
    if (!Object.hasOwn(fields, key)) throw new Error('Unknown template field ' + key)
    return fields[key]
  })
  if (result.trimEnd().split('\n').length > 250) throw new Error('DESIGN.md exceeds 250 lines')
  return result
}

/**
 * 生成与 `node scripts/hub.mjs export` 一致的 5 个文件。
 * opts.recipe 非空时 DESIGN.md 追加「## 11. 高级质感与交互配方」，hub-lock.json 的 sha256 随之按最终内容计算；
 * 空配方时输出与 CLI 逐字节一致。
 */
export async function exportFiles(look: Look, mode: Mode, cat: Catalog = catalog, k: ExportKit = kit,
  opts: { recipe?: readonly string[] } = {}): Promise<ExportFiles> {
  const preset = findPreset(look.base, cat)
  if (!preset) throw new Error('Unknown preset ' + look.base)
  const dims = look.dims
  const broken = check(dims, [mode], cat)
  if (broken) throw new Error(broken.rule.id + ' ' + broken.rule.reason)
  const palette = k.sets.palette[dims.palette]
  const common = [k.sets.base, k.sets.surface[dims.surface], k.sets.density[dims.density], k.sets.typography[dims.typography]]
  const values = (m: Mode): Vars => Object.assign({}, palette[m].vars, ...common.map(s => s.vars))
  const vars = values(mode)
  const semantic = Object.assign({}, palette[mode].semantic, ...common.map(s => s.semantic))
  const { light, dark, primitive, component } = compatibility(vars, palette)
  const meta = { hub: k.hub, hubVersion: k.hubVersion, registryVersion: cat.version, preset: preset.id, dims, defaultMode: mode }
  const darkSelector = mode === 'dark' ? ':root:where(:not(.light)),\n.dark' : '.dark'
  const css = block(':root', values('light')) + '\n' + block(darkSelector, values('dark'))
  const files = {
    'tokens.css': css,
    'theme.css': k.templates.theme,
    'tokens.json': stringify({ meta, primitive, semantic: { ...semantic, light, dark }, component }),
    'DESIGN.md': appendRecipe(renderDesign(cat, k, preset, dims, mode, vars, await sha256(css), k.hubVersion), opts.recipe ?? [])
  }
  const sha = Object.fromEntries(await Promise.all(Object.entries(files).map(async ([f, d]) => [f, await sha256(d)])))
  return { ...files, 'hub-lock.json': stringify({ ...meta, sha256: sha }) }
}

/** 可直接粘贴到终端的 CLI 命令：只带与基准预设不同的维度 */
export function cliCommand(look: Look, mode: Mode, to = './design', cat: Catalog = catalog) {
  const preset = findPreset(look.base, cat)
  if (!preset) throw new Error('Unknown preset ' + look.base)
  const parts = ['node scripts/hub.mjs export', `--preset ${preset.id}`]
  for (const a of AXES) if (look.dims[a] !== preset.dims[a]) parts.push(`--${a} ${look.dims[a]}`)
  parts.push(`--mode ${mode}`, `--to ${to}`)
  return parts.join(' ')
}

/** 分享链接参数（手机端“复制链接”用） */
export function shareQuery(look: Look, mode: Mode) {
  const preset = findPreset(look.base, catalog)!
  const q = new URLSearchParams({ preset: preset.id })
  for (const a of AXES) if (look.dims[a] !== preset.dims[a]) q.set(PARAM[a], look.dims[a])
  q.set('mode', mode)
  return q.toString()
}

/** “收藏为草稿”导出的 preset.json（结构对齐 presets/<ID>.preset.json，status=draft） */
export function draftPreset(draft: { id: string; name: string; look: Look; mode: Mode }, cat: Catalog = catalog) {
  const base = findPreset(draft.look.base, cat)!
  const meta = AXES.map(a => cat.dimensions[a].find(o => o.id === draft.look.dims[a])!)
  return {
    id: draft.id,
    name: draft.name,
    version: '0.1.0',
    status: 'draft',
    dims: { ...draft.look.dims },
    defaultMode: draft.mode,
    scenes: [...base.scenes],
    keywords: { positive: [meta[0].description], negative: ['装饰渐变', '低对比', '无意义动效'] },
    memoryPoint: `基于 ${base.id} 调整：` + meta.map(m => m.name).join(' + '),
    thumb: null
  }
}
