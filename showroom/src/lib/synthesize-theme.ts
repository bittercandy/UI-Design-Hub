/**
 * 自由主题合成引擎（TASK-149）：scripts/synthesize-theme.mjs 的浏览器端移植，零 Node 依赖。
 * 算法、参数契约、错误信息与 WCAG 2.1 校准逻辑必须与根脚本逐字节一致；
 * tests/theme-synthesizer.test.ts 对两者做全量比对，改一边必须同步另一边。
 */
export type Chroma = 'muted' | 'balanced' | 'vivid'
export type ThemeMode = 'light' | 'dark'
export type SurfaceTone = 'pure' | 'warm-paper' | 'cool-slate' | 'deep-charcoal' | 'deep-navy'
export type ThemeDensity = 'compact' | 'comfortable' | 'spacious'
export type ThemeRadius = 'sharp' | 'balanced' | 'soft'
export type Typography = 'modern-sans' | 'editorial-serif' | 'technical-mono' | 'display-brand'

export interface ThemeOptions {
  hue?: number
  chroma?: Chroma
  mode?: ThemeMode
  surfaceTone?: SurfaceTone
  density?: ThemeDensity
  radius?: ThemeRadius
  typography?: Typography
  maxShowpiece?: number
  intent?: string
}
export type ThemeConfig = Required<ThemeOptions>
export type TokenMap = Record<string, string>
export interface ContrastAuditRow { foreground: string; background: string; ratio: number; threshold: number; passed: boolean }

const saturation: Record<Chroma, number> = { muted: 0.35, balanced: 0.63, vivid: 0.92 }
const radii: Record<ThemeRadius, string> = { sharp: '0px', balanced: '8px', soft: '16px' }
// 成对的浅深色底面；切换模式时保留材质底色倾向。
const surfaces: Record<SurfaceTone, { light: string; dark: string; hue: number; tint: number }> = {
  pure: { light: '#ffffff', dark: '#181818', hue: 0, tint: 0 },
  'warm-paper': { light: '#faf6ed', dark: '#211d18', hue: 35, tint: 0.26 },
  'cool-slate': { light: '#f3f6fa', dark: '#18212c', hue: 215, tint: 0.24 },
  'deep-charcoal': { light: '#f6f6f7', dark: '#141416', hue: 240, tint: 0.06 },
  'deep-navy': { light: '#eff4fc', dark: '#0c162a', hue: 218, tint: 0.44 },
}

const densities: Record<ThemeDensity, {
  unit: string; controls: [number, number, number]; size: number; leading: number; row: number; icon: number; whitespace: string
}> = {
  compact: { unit: '0.2rem', controls: [28, 32, 36], size: 13, leading: 1.45, row: 32, icon: 16, whitespace: 'tight' },
  comfortable: { unit: '0.25rem', controls: [32, 36, 44], size: 14, leading: 1.55, row: 44, icon: 18, whitespace: 'balanced' },
  spacious: { unit: '0.3rem', controls: [36, 44, 52], size: 16, leading: 1.7, row: 56, icon: 20, whitespace: 'generous' },
}
const sans = '"Inter", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif'
const serif = '"Source Serif 4", "Noto Serif SC", "Songti SC", "SimSun", serif'
const mono = '"JetBrains Mono", monospace'
const sourceCode = '"Source Code Pro", monospace'
const display = '"Space Grotesk", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif'
const fonts: Record<Typography, {
  body: string; heading: string; mono: string; numeric: string; ratio: number; weight: number; tracking: string
}> = {
  'modern-sans': { body: sans, heading: sans, mono, numeric: sans, ratio: 1.2, weight: 600, tracking: '-0.015em' },
  'editorial-serif': { body: serif, heading: serif, mono: sourceCode, numeric: sourceCode, ratio: 1.25, weight: 700, tracking: '0.01em' },
  'technical-mono': { body: sans, heading: sans.replace('Inter', 'JetBrains Mono'), mono, numeric: mono, ratio: 1.2, weight: 700, tracking: '-0.025em' },
  'display-brand': { body: sans, heading: display, mono, numeric: display, ratio: 1.333, weight: 700, tracking: '-0.035em' },
}

export const CHROMAS = Object.keys(saturation) as Chroma[]
export const MODES: ThemeMode[] = ['light', 'dark']
export const SURFACE_TONES = Object.keys(surfaces) as SurfaceTone[]
export const DENSITIES = Object.keys(densities) as ThemeDensity[]
export const RADII = Object.keys(radii) as ThemeRadius[]
export const TYPOGRAPHIES = Object.keys(fonts) as Typography[]
export const DEFAULT_INTENT = '突出页面主题与首要操作'

function normalize(options: ThemeOptions): ThemeConfig {
  if (!options || typeof options !== 'object' || Array.isArray(options)) throw new TypeError('options 必须是对象')
  const {
    hue = 220, chroma = 'balanced', mode = 'light',
    surfaceTone = mode === 'dark' ? 'deep-charcoal' : 'pure',
    density = 'comfortable', radius = 'balanced', typography = 'modern-sans',
    maxShowpiece = density === 'compact' ? 0 : 1, intent = DEFAULT_INTENT,
  } = options
  const result: ThemeConfig = { hue, chroma, mode, surfaceTone, density, radius, typography, maxShowpiece, intent }
  for (const key of Object.keys(options)) {
    if (!Object.hasOwn(result, key)) throw new TypeError('未知参数 ' + key)
  }
  if (!Number.isFinite(hue) || hue < 0 || hue > 360) throw new RangeError('hue 必须是 0..360 之间的数字')
  const choices: Record<string, readonly unknown[]> = {
    chroma: CHROMAS, mode: MODES, surfaceTone: SURFACE_TONES, density: DENSITIES, radius: RADII,
    typography: TYPOGRAPHIES, maxShowpiece: [0, 1, 2],
  }
  for (const [name, allowed] of Object.entries(choices)) {
    if (!allowed.includes(result[name as keyof ThemeConfig])) throw new RangeError(name + ' 必须为 ' + allowed.join(' | '))
  }
  if (typeof intent !== 'string' || !intent.trim()) throw new TypeError('intent 必须是非空字符串')
  result.intent = intent.trim().replace(/\s+/gu, ' ')
  return result
}

// HSL → sRGB。先量化再测对比度，审计的就是最终写进 CSS 的字节。
function hex(hue: number, saturation: number, lightness: number) {
  const amplitude = saturation * Math.min(lightness, 1 - lightness)
  function channel(offset: number) {
    const k = (offset + hue / 30) % 12
    const value = lightness - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(255 * value).toString(16).padStart(2, '0')
  }
  return '#' + channel(0) + channel(8) + channel(4)
}

function luminance(color: string) {
  const rgb = Number.parseInt(color.slice(1), 16)
  function linear(byte: number) {
    const c = byte / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * linear(rgb >> 16) + 0.7152 * linear((rgb >> 8) & 255) + 0.0722 * linear(rgb & 255)
}

function contrast(a: number, b: number) {
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

// 色相与饱和度固定时各通道随明度单调：深色底向白搜索、浅色底向黑搜索，色相不变。
function calibrate(hue: number, sat: number, start: number, dark: boolean, backgrounds: number[], threshold: number) {
  const limit = dark ? Math.max(...backgrounds) : Math.min(...backgrounds)
  const passes = (color: string) => {
    const y = luminance(color)
    return (dark ? y > limit : y < limit) && contrast(y, limit) >= threshold
  }
  let color = hex(hue, sat, start)
  if (passes(color)) return color
  let fail = start, pass = dark ? 1 : 0
  for (let i = 0; i < 12; i++) {
    const mid = (fail + pass) / 2
    if (passes(hex(hue, sat, mid))) pass = mid
    else fail = mid
  }
  color = hex(hue, sat, pass)
  if (!passes(color)) throw new Error('无法满足对比度要求 ' + threshold)
  return color
}

function palette({ hue, chroma, surfaceTone }: ThemeConfig, mode: ThemeMode): TokenMap {
  const dark = mode === 'dark'
  const tone = surfaces[surfaceTone]
  const base = tone[mode]
  const neutral = (lightness: number) => hex(tone.hue, tone.tint, lightness)
  const card = neutral(dark ? 0.17 : 0.998)
  const secondary = neutral(dark ? 0.22 : 0.93)
  const sunken = neutral(dark ? 0.055 : 0.91)
  const accent = hex(hue, saturation[chroma] * 0.42, dark ? 0.23 : 0.925)
  const panels = [base, card, secondary, sunken, accent].map(luminance)
  const text = calibrate(tone.hue, tone.tint, dark ? 0.94 : 0.13, dark, panels, 7)
  const muted = calibrate(tone.hue, tone.tint, dark ? 0.61 : 0.46, dark, panels, 4.5)
  const onColor = dark ? '#090b10' : '#ffffff'
  // 主色同时用作链接文字与按钮底色；按钮文字是同一亮度方向上的另一个底面。
  const targets = [base, card, secondary, onColor].map(luminance)
  const action = (h: number, s: number) => calibrate(h, s, dark ? 0.64 : 0.48, dark, targets, 4.5)
  const primary = action(hue, saturation[chroma])
  const border = neutral(dark ? 0.32 : 0.82)
  const colors: TokenMap = {
    '--background': base, '--foreground': text,
    '--card': card, '--card-foreground': text,
    '--popover': card, '--popover-foreground': text,
    '--primary': primary, '--primary-foreground': onColor,
    '--secondary': secondary, '--secondary-foreground': text,
    '--muted': secondary, '--muted-foreground': muted,
    '--accent': accent, '--accent-foreground': text,
    '--border': border, '--input': border, '--ring': primary,
    '--sidebar': secondary, '--sidebar-foreground': text,
    '--sidebar-primary': primary, '--sidebar-primary-foreground': onColor,
    '--sidebar-accent': card, '--sidebar-accent-foreground': text,
    '--sidebar-border': border, '--sidebar-ring': primary,
    '--brand': primary, '--brand-foreground': onColor,
    '--surface-sunken': sunken, '--overlay': 'rgb(0 0 0 / 48%)',
    '--shade-ink': dark ? 'rgb(0 0 0 / 32%)' : 'rgb(0 0 0 / 11%)',
    '--shade-soft': dark ? 'rgb(0 0 0 / 18%)' : 'rgb(0 0 0 / 6%)',
    '--shade-clear': 'transparent',
  }
  for (const [name, h] of Object.entries({ destructive: 3, success: 148, warning: 38, info: 208 })) {
    colors['--' + name] = action(h, 0.72)
    colors['--' + name + '-foreground'] = onColor
  }
  colors['--chart-1'] = primary
  for (let i = 1; i < 8; i++) {
    colors['--chart-' + (i + 1)] = hex(hue + i * 135, saturation[chroma], dark ? 0.7 : 0.4)
  }
  return colors
}

function commonTokens({ density, radius, typography }: ThemeConfig): TokenMap {
  const d = densities[density], font = fonts[typography]
  const [sm, md, lg] = d.controls
  const flat = radius === 'sharp'
  return {
    '--base-z-dropdown': '10', '--base-z-sticky': '20', '--base-z-modal': '40', '--base-z-toast': '50',
    '--base-duration-hover': '120ms', '--base-duration-press': '90ms', '--base-duration-enter': '180ms',
    '--base-ease-out': 'cubic-bezier(0.2, 0, 0, 1)', '--base-touch-min': '44px', '--base-icon-stroke': '1.75',
    '--radius': radii[radius], '--surface-border-width': '1px',
    '--surface-shadow-sm': flat ? 'none' : '0 1px 3px var(--shade-soft)',
    '--surface-shadow-md': flat ? 'none' : '0 4px 12px var(--shade-ink)',
    '--surface-shadow-lg': flat ? 'none' : '0 8px 24px var(--shade-ink)',
    '--surface-blur': '0px', '--surface-texture': 'none', '--surface-card-alpha': '1',
    '--density-unit': d.unit, '--density-text-base': d.size + 'px', '--density-leading': String(d.leading),
    '--density-control-sm': sm + 'px', '--density-control-md': md + 'px', '--density-control-lg': lg + 'px',
    '--density-row': d.row + 'px', '--density-icon': d.icon + 'px',
    '--typo-body': font.body, '--typo-heading': font.heading, '--typo-mono': font.mono,
    '--typo-numeric': font.numeric, '--typo-scale-ratio': String(font.ratio),
    '--typo-weight-body': '400', '--typo-weight-heading': String(font.weight), '--typo-weight-strong': '700',
    '--typo-tracking-heading': font.tracking,
  }
}

function audit(tokens: TokenMap): ContrastAuditRow[] {
  const pairs: [string, string, number][] = [
    ['--foreground', '--background', 7],
    ['--card-foreground', '--card', 7],
    ['--primary-foreground', '--primary', 4.5],
    ['--muted-foreground', '--background', 4.5],
    ['--secondary-foreground', '--secondary', 4.5],
  ]
  return pairs.map(([foreground, background, threshold]) => {
    const ratio = contrast(luminance(tokens[foreground]), luminance(tokens[background]))
    const passed = ratio >= threshold
    if (!passed) throw new Error(foreground + '/' + background + ' 对比度不足')
    return { foreground, background, ratio, threshold, passed }
  })
}

function describe({ intent, mode, density, typography, radius, chroma, maxShowpiece }: ThemeConfig, tokens: TokenMap) {
  const { whitespace } = densities[density]
  const singleScreenFocus = {
    compact: '先看当前记录，只为选中项显示主操作。',
    comfortable: '先看页面标题，主操作紧邻当前内容。',
    spacious: '首屏只呈现一个主体，次要信息放到下方。',
  }[density]
  const l1Scale = (typography === 'display-brand' ? 'text-5xl' : 'text-3xl') + ' · font-heading · ' + tokens['--typo-weight-heading']
  const bodyScale = tokens['--density-text-base'] + ' / ' + tokens['--density-leading']
  const antiPatterns = [
    chroma === 'vivid' ? '不把高饱和主色铺满背景。' : '不用渐变标题或发光描边。',
    radius === 'sharp' ? '不用圆角卡片和投影。' : '不叠套卡片或混用多档圆角。',
    maxShowpiece === 0 ? '禁用 Showpiece 特效。' : '不让 Showpiece 抢占首要操作的焦点。',
  ]
  const tasteContract = {
    intent, densityRhythm: { level: density, whitespace, singleScreenFocus },
    typeAndContrastAnchors: { l1Scale, bodyScale, minContrastAA: 4.5, maxShowpiecePerPage: maxShowpiece },
    antiPatterns, maxShowpiecePerPage: maxShowpiece,
  }
  const lines = [
    `1. ${mode} 主背景用 \`var(--background)\`（${tokens['--background']}），唯一强调色 \`var(--primary)\`（${tokens['--primary']}）只标主操作和当前焦点。`,
    `2. ${typography} 排版，L1 ${l1Scale}，L2 text-xl，正文 ${bodyScale}，辅助 text-sm。密度 ${density}，留白 ${whitespace}，间距基准 ${tokens['--density-unit']}。`,
    `3. 围绕「${intent}」确定单屏重心。${singleScreenFocus}`,
    `4. ${antiPatterns[0]}${antiPatterns[1]}单页 Showpiece 上限 ${maxShowpiece} 项。`,
  ]
  return { tasteContract, preflightBrief: { lines, markdown: lines.join('\n') } }
}

function block(selector: string, tokens: TokenMap) {
  const declarations = Object.entries(tokens).map(([key, value]) => `  ${key}: ${value};`)
  return selector + ' {\n' + declarations.join('\n') + '\n}\n'
}

/** tokens 与 contrastAudit 均按模式分组；比值从不舍入。 */
export function synthesizeTheme(options: ThemeOptions = {}) {
  const config = normalize(options)
  const common = commonTokens(config)
  const light = { ...palette(config, 'light'), ...common }
  const dark = { ...palette(config, 'dark'), ...common }
  const tokens = { light, dark }
  // 与 hub.mjs exportTheme 相同的深色优先退出写法。
  const selector = config.mode === 'dark' ? ':root:where(:not(.light)),\n.dark' : '.dark'
  return {
    options: config, tokens,
    tokensCss: block(':root', light) + '\n' + block(selector, dark),
    contrastAudit: { light: audit(light), dark: audit(dark) },
    ...describe(config, tokens[config.mode]),
  }
}
export type SynthesizedTheme = ReturnType<typeof synthesizeTheme>

// POSIX 单引号：内容里的 ' 先闭合、转义、再打开。
const quote = (value: string) => `'${value.replaceAll("'", `'\\''`)}'`

/** 在仓库根目录执行即可复现同一份 tokens.css；intent 用 = 连接，避免以 - 开头时被当成选项。 */
export function buildCliCommand(config: ThemeConfig) {
  return [
    'node scripts/synthesize-theme.mjs',
    `--hue ${config.hue}`, `--chroma ${config.chroma}`, `--surface ${config.surfaceTone}`, `--mode ${config.mode}`,
    `--density ${config.density}`, `--radius ${config.radius}`, `--typography ${config.typography}`,
    `--max-showpiece ${config.maxShowpiece}`, `--intent=${quote(config.intent)}`, '--css',
  ].join(' ')
}
