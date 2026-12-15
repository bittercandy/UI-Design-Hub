import kitJson from '../generated/export-kit.json'
import type { Mode } from './catalog'

export interface ContrastPair { foreground: string; background: string; min: number }
interface PaletteSet { vars: Record<string, string> }
export const kitPalettes = (kitJson as unknown as { sets: { palette: Record<string, Record<Mode, PaletteSet>> } }).sets.palette
export const contrastPairs = (kitJson as unknown as { contrastPairs: ContrastPair[] }).contrastPairs

/** 解析 `oklch(L C h)` 或 `oklch(L C h / a)` */
export function parseOklch(value: string): [number, number, number] | null {
  const m = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+))?\s*\)$/.exec(value.trim())
  if (!m) return null
  return [Number(m[1]), Number(m[2]), Number(m[3])]
}

// 与 scripts/hub.mjs 相同：OKLCH → OKLab → 线性 sRGB，按 WCAG 相对亮度计算
export function linearRGB([L, C, h]: [number, number, number]) {
  const angle = h * Math.PI / 180
  const a = C * Math.cos(angle), b = C * Math.sin(angle)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  ].map(v => Math.min(1, Math.max(0, v)))
}

const luminance = (c: [number, number, number]) => {
  const [r, g, b] = linearRGB(c)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: [number, number, number], b: [number, number, number]) {
  const x = luminance(a), y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

export interface ContrastRow extends ContrastPair { ratio: number; required: number; pass: boolean }

export function contrastReport(palette: string, mode: Mode): ContrastRow[] {
  const vars = kitPalettes[palette]?.[mode]?.vars
  if (!vars) return []
  return contrastPairs.map(pair => {
    const fg = parseOklch(vars[pair.foreground] ?? '')
    const bg = parseOklch(vars[pair.background] ?? '')
    const ratio = fg && bg ? contrast(fg, bg) : 0
    const required = palette === 'signal' ? 7 : pair.min
    return { ...pair, ratio, required, pass: ratio >= required }
  })
}

/** 自检卡展示的核心对：正文、次要文字、按钮文字、焦点环 */
export const CORE_PAIRS: { label: string; foreground: string; background: string }[] = [
  { label: '正文', foreground: '--foreground', background: '--background' },
  { label: '次要文字', foreground: '--muted-foreground', background: '--background' },
  { label: '按钮文字', foreground: '--primary-foreground', background: '--primary' },
  { label: '焦点环', foreground: '--ring', background: '--background' }
]

export function swatch(palette: string, mode: Mode, key: string) {
  return kitPalettes[palette]?.[mode]?.vars[key] ?? 'transparent'
}
