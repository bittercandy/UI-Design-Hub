#!/usr/bin/env node
// Node 24+. Run with --json for the full theme, --css for tokens.css,
// or no output flag for the four-line brief. No preset or filesystem reads.
import { parseArgs } from 'node:util'

const saturation = { muted: 0.35, balanced: 0.63, vivid: 0.92 }
const radii = { sharp: '0px', balanced: '8px', soft: '16px' }
// Paired light/dark surfaces. Keep the material's undertone when switching modes.
const surfaces = {
  pure: { light: '#ffffff', dark: '#181818', hue: 0, tint: 0 },
  'warm-paper': { light: '#faf6ed', dark: '#211d18', hue: 35, tint: 0.26 },
  'cool-slate': { light: '#f3f6fa', dark: '#18212c', hue: 215, tint: 0.24 },
  'deep-charcoal': { light: '#f6f6f7', dark: '#141416', hue: 240, tint: 0.06 },
  'deep-navy': { light: '#eff4fc', dark: '#0c162a', hue: 218, tint: 0.44 },
}

// Mirror the Hub's non-color scales without loading its registry at runtime.
const densities = {
  compact: { unit: '0.2rem', controls: [28, 32, 36], size: 13, leading: 1.45, row: 32, icon: 16, whitespace: 'tight' },
  comfortable: { unit: '0.25rem', controls: [32, 36, 44], size: 14, leading: 1.55, row: 44, icon: 18, whitespace: 'balanced' },
  spacious: { unit: '0.3rem', controls: [36, 44, 52], size: 16, leading: 1.7, row: 56, icon: 20, whitespace: 'generous' },
}
const sans = '"Inter", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif'
const serif = '"Source Serif 4", "Noto Serif SC", "Songti SC", "SimSun", serif'
const mono = '"JetBrains Mono", monospace'
const sourceCode = '"Source Code Pro", monospace'
const display = '"Space Grotesk", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif'
const fonts = {
  'modern-sans': { body: sans, heading: sans, mono, numeric: sans, ratio: 1.2, weight: 600, tracking: '-0.015em' },
  'editorial-serif': { body: serif, heading: serif, mono: sourceCode, numeric: sourceCode, ratio: 1.25, weight: 700, tracking: '0.01em' },
  'technical-mono': { body: sans, heading: sans.replace('Inter', 'JetBrains Mono'), mono, numeric: mono, ratio: 1.2, weight: 700, tracking: '-0.025em' },
  'display-brand': { body: sans, heading: display, mono, numeric: display, ratio: 1.333, weight: 700, tracking: '-0.035em' },
}

function normalize(options) {
  if (!options || typeof options !== 'object' || Array.isArray(options)) throw new TypeError('options 必须是对象')
  const {
    hue = 220, chroma = 'balanced', mode = 'light',
    surfaceTone = mode === 'dark' ? 'deep-charcoal' : 'pure',
    density = 'comfortable', radius = 'balanced', typography = 'modern-sans',
    maxShowpiece = density === 'compact' ? 0 : 1, intent = '突出页面主题与首要操作',
  } = options
  const result = { hue, chroma, mode, surfaceTone, density, radius, typography, maxShowpiece, intent }
  for (const key of Object.keys(options)) {
    if (!Object.hasOwn(result, key)) throw new TypeError('未知参数 ' + key)
  }
  if (!Number.isFinite(hue) || hue < 0 || hue > 360) throw new RangeError('hue 必须是 0..360 之间的数字')
  const choices = {
    chroma: Object.keys(saturation), mode: ['light', 'dark'], surfaceTone: Object.keys(surfaces),
    density: Object.keys(densities), radius: Object.keys(radii), typography: Object.keys(fonts),
    maxShowpiece: [0, 1, 2],
  }
  for (const [name, allowed] of Object.entries(choices)) {
    if (!allowed.includes(result[name])) throw new RangeError(name + ' 必须为 ' + allowed.join(' | '))
  }
  if (typeof intent !== 'string' || !intent.trim()) throw new TypeError('intent 必须是非空字符串')
  result.intent = intent.trim().replace(/\s+/gu, ' ')
  return result
}

// HSL → sRGB. Quantize before measuring so the audit describes the exact CSS bytes.
function hex(hue, saturation, lightness) {
  const amplitude = saturation * Math.min(lightness, 1 - lightness)
  function channel(offset) {
    const k = (offset + hue / 30) % 12
    const value = lightness - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(255 * value).toString(16).padStart(2, '0')
  }
  return '#' + channel(0) + channel(8) + channel(4)
}

function luminance(color) {
  const rgb = Number.parseInt(color.slice(1), 16)
  function linear(byte) {
    const c = byte / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * linear(rgb >> 16) + 0.7152 * linear((rgb >> 8) & 255) + 0.0722 * linear(rgb & 255)
}

function contrast(a, b) {
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

// At fixed hue and saturation all channels are monotone in lightness.
// Search toward white on dark surfaces, black on light ones, preserving hue.
function calibrate(hue, sat, start, dark, backgrounds, threshold) {
  const limit = dark ? Math.max(...backgrounds) : Math.min(...backgrounds)
  const passes = color => {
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

function palette({ hue, chroma, surfaceTone }, mode) {
  const dark = mode === 'dark'
  const tone = surfaces[surfaceTone]
  const base = tone[mode]
  const neutral = lightness => hex(tone.hue, tone.tint, lightness)
  const card = neutral(dark ? 0.17 : 0.998)
  const secondary = neutral(dark ? 0.22 : 0.93)
  const sunken = neutral(dark ? 0.055 : 0.91)
  const accent = hex(hue, saturation[chroma] * 0.42, dark ? 0.23 : 0.925)
  const panels = [base, card, secondary, sunken, accent].map(luminance)
  const text = calibrate(tone.hue, tone.tint, dark ? 0.94 : 0.13, dark, panels, 7)
  const muted = calibrate(tone.hue, tone.tint, dark ? 0.61 : 0.46, dark, panels, 4.5)
  const onColor = dark ? '#090b10' : '#ffffff'
  // A primary doubles as link text and a button fill. Its extreme opposite
  // (button label) is another surface in the same luminance direction.
  const targets = [base, card, secondary, onColor].map(luminance)
  const action = (h, s) => calibrate(h, s, dark ? 0.64 : 0.48, dark, targets, 4.5)
  const primary = action(hue, saturation[chroma])
  const border = neutral(dark ? 0.32 : 0.82)
  const colors = {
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

function commonTokens({ density, radius, typography }) {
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

function audit(tokens) {
  return [
    ['--foreground', '--background', 7],
    ['--card-foreground', '--card', 7],
    ['--primary-foreground', '--primary', 4.5],
    ['--muted-foreground', '--background', 4.5],
    ['--secondary-foreground', '--secondary', 4.5],
  ].map(([foreground, background, threshold]) => {
    const ratio = contrast(luminance(tokens[foreground]), luminance(tokens[background]))
    const passed = ratio >= threshold
    if (!passed) throw new Error(foreground + '/' + background + ' 对比度不足')
    return { foreground, background, ratio, threshold, passed }
  })
}

function describe({ intent, mode, density, typography, radius, chroma, maxShowpiece }, tokens) {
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

function block(selector, tokens) {
  const declarations = Object.entries(tokens).map(([key, value]) => `  ${key}: ${value};`)
  return selector + ' {\n' + declarations.join('\n') + '\n}\n'
}

/** Both tokens and contrastAudit are keyed by mode. Ratios are never rounded. */
export function synthesizeTheme(options = {}) {
  const config = normalize(options)
  const common = commonTokens(config)
  const light = { ...palette(config, 'light'), ...common }
  const dark = { ...palette(config, 'dark'), ...common }
  const tokens = { light, dark }
  // Same dark-first opt-out as hub.mjs exportTheme.
  const selector = config.mode === 'dark' ? ':root:where(:not(.light)),\n.dark' : '.dark'
  return {
    options: config, tokens,
    tokensCss: block(':root', light) + '\n' + block(selector, dark),
    contrastAudit: { light: audit(light), dark: audit(dark) },
    ...describe(config, tokens[config.mode]),
  }
}

function cli() {
  const names = ['hue', 'chroma', 'surface', 'mode', 'density', 'radius', 'typography', 'max-showpiece', 'intent']
  const { values } = parseArgs({ options: {
    ...Object.fromEntries(names.map(key => [key, { type: 'string' }])),
    json: { type: 'boolean' }, css: { type: 'boolean' },
  } })
  const { json, css, surface, hue, 'max-showpiece': max, ...rest } = values
  if (json && css) throw new Error('--json 和 --css 不能同时使用')
  function numeric(name, raw) {
    if (raw === undefined) return undefined
    if (!/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) throw new Error(name + ' 需要非负数字')
    return Number(raw)
  }
  const theme = synthesizeTheme({
    ...rest, surfaceTone: surface, hue: numeric('--hue', hue), maxShowpiece: numeric('--max-showpiece', max),
  })
  if (css) process.stdout.write(theme.tokensCss)
  else if (json) console.log(JSON.stringify(theme, null, 2))
  else console.log(theme.preflightBrief.markdown)
}

if (import.meta.main) {
  try {
    cli()
  } catch (error) {
    console.error('synthesize-theme: ' + error.message)
    process.exitCode = 2
  }
}
