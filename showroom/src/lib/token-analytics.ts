import {
  AXES,
  AXIS_CN,
  AXIS_LABEL,
  catalog,
  findPreset,
  isCustom,
  lookTitle,
  option,
  type Axis,
  type Catalog,
  type Dims,
  type Look,
  type Mode,
  type Preset
} from './catalog'
import { dimDiff } from './distance'
import { kit, type ExportKit } from './exporters'

export interface PresetDistanceRank {
  preset: Preset
  distance: number
  diffAxes: Axis[]
  sameAxes: Axis[]
}

export interface AxisSummary {
  axis: Axis
  label: string
  cnLabel: string
  value: string
  name: string
  description: string
  changedFromBase: boolean
}

export interface ThemeSummary {
  title: string
  mode: Mode
  modeLabel: string
  basePreset: Preset | null
  basePresetId: string
  isCustom: boolean
  diffFromBaseAxes: Axis[]
  diffFromBaseCount: number
  nearest: PresetDistanceRank | null
  totalPresets: number
  dimensions: AxisSummary[]
}

export interface ThemeTokenGroups {
  palette: Record<string, string>
  surface: Record<string, string>
  density: Record<string, string>
  typography: Record<string, string>
  base: Record<string, string>
}

export interface SemanticSwatchMeta {
  token: string
  fgToken?: string
  label: string
  group: 'surface' | 'brand' | 'status' | 'chart'
  bgClass?: string
  textClass?: string
}

/** 弹窗实时色卡使用的语义清单（全部引用已登记语义 Token，零硬编码色值） */
export const SEMANTIC_SWATCHES: readonly SemanticSwatchMeta[] = [
  { token: '--background', fgToken: '--foreground', label: '画布底色', group: 'surface', bgClass: 'bg-background', textClass: 'text-foreground' },
  { token: '--card', fgToken: '--card-foreground', label: '卡片表面', group: 'surface', bgClass: 'bg-card', textClass: 'text-card-foreground' },
  { token: '--muted', fgToken: '--muted-foreground', label: '弱化底色', group: 'surface', bgClass: 'bg-muted', textClass: 'text-muted-foreground' },
  { token: '--surface-sunken', fgToken: '--foreground', label: '下沉底槽', group: 'surface', bgClass: 'bg-surface-sunken', textClass: 'text-foreground' },
  { token: '--primary', fgToken: '--primary-foreground', label: '主交互色', group: 'brand', bgClass: 'bg-primary', textClass: 'text-primary-foreground' },
  { token: '--brand', fgToken: '--brand-foreground', label: '品牌强调', group: 'brand', bgClass: 'bg-brand', textClass: 'text-brand-foreground' },
  { token: '--secondary', fgToken: '--secondary-foreground', label: '次级表面', group: 'brand', bgClass: 'bg-secondary', textClass: 'text-secondary-foreground' },
  { token: '--accent', fgToken: '--accent-foreground', label: '悬停选中', group: 'brand', textClass: 'text-accent-foreground' },
  { token: '--success', fgToken: '--success-foreground', label: '成功状态', group: 'status', bgClass: 'bg-success', textClass: 'text-success-foreground' },
  { token: '--warning', fgToken: '--warning-foreground', label: '警示状态', group: 'status', bgClass: 'bg-warning', textClass: 'text-warning-foreground' },
  { token: '--destructive', fgToken: '--destructive-foreground', label: '危险状态', group: 'status', bgClass: 'bg-destructive', textClass: 'text-destructive-foreground' },
  { token: '--info', fgToken: '--info-foreground', label: '信息提示', group: 'status', bgClass: 'bg-info', textClass: 'text-info-foreground' },
  { token: '--border', label: '描边分隔', group: 'chart', bgClass: 'bg-border' },
  { token: '--ring', label: '焦点环', group: 'chart', bgClass: 'bg-ring' },
  { token: '--chart-1', label: '图表色 1', group: 'chart', bgClass: 'bg-chart-1' },
  { token: '--chart-2', label: '图表色 2', group: 'chart', bgClass: 'bg-chart-2' }
] as const

const TAILWIND_COLOR_KEYS: readonly string[] = [
  'background',
  'foreground',
  'card',
  'card-foreground',
  'popover',
  'popover-foreground',
  'primary',
  'primary-foreground',
  'secondary',
  'secondary-foreground',
  'muted',
  'muted-foreground',
  'accent',
  'accent-foreground',
  'border',
  'input',
  'ring',
  'brand',
  'brand-foreground',
  'surface-sunken',
  'destructive',
  'destructive-foreground',
  'success',
  'success-foreground',
  'warning',
  'warning-foreground',
  'info',
  'info-foreground',
  'chart-1',
  'chart-2',
  'chart-3',
  'chart-4'
]

/**
 * 按 4D Hamming 距离动态排序全库预设（绝不写死预设数量，动态遍历 cat.presets）。
 * 同距离时保持 cat.presets 原始顺序。
 */
export function rankNearestPresets(
  look: Look,
  cat: Catalog = catalog,
  limit?: number
): PresetDistanceRank[] {
  const ranked = cat.presets
    .map((preset, index) => {
      const diffAxes = dimDiff(look.dims, preset.dims)
      const sameAxes = AXES.filter(axis => look.dims[axis] === preset.dims[axis])
      return { preset, distance: diffAxes.length, diffAxes, sameAxes, index }
    })
    .sort((a, b) => a.distance - b.distance || a.index - b.index)
    .map(({ preset, distance, diffAxes, sameAxes }) => ({ preset, distance, diffAxes, sameAxes }))

  if (limit === undefined) return ranked
  const count = Math.max(0, Math.floor(limit))
  return ranked.slice(0, count)
}

/** 汇总当前四维说明、是否自定义组合以及与基准预设的差异轴数 */
export function buildThemeSummary(
  look: Look,
  mode: Mode,
  cat: Catalog = catalog
): ThemeSummary {
  const basePreset = findPreset(look.base, cat) ?? null
  const diffFromBaseAxes = basePreset ? dimDiff(look.dims, basePreset.dims) : [...AXES]
  const diffSet = new Set<Axis>(diffFromBaseAxes)
  const dimensions: AxisSummary[] = AXES.map(axis => {
    const value = look.dims[axis]
    const meta = option(axis, value, cat)
    return {
      axis,
      label: AXIS_LABEL[axis],
      cnLabel: AXIS_CN[axis],
      value,
      name: meta?.name ?? value,
      description: meta?.description ?? '',
      changedFromBase: diffSet.has(axis)
    }
  })

  return {
    title: lookTitle(look, cat),
    mode,
    modeLabel: mode === 'dark' ? '深色' : '浅色',
    basePreset,
    basePresetId: look.base,
    isCustom: isCustom(look, cat),
    diffFromBaseAxes,
    diffFromBaseCount: diffFromBaseAxes.length,
    nearest: rankNearestPresets(look, cat, 1)[0] ?? null,
    totalPresets: cat.presets.length,
    dimensions
  }
}

/** 按维度分组解析当前组合的语义 CSS 变量实值（零 DOM 依赖） */
export function resolveThemeTokenGroups(
  dims: Dims,
  mode: Mode,
  k: ExportKit = kit
): ThemeTokenGroups {
  return {
    palette: { ...(k.sets.palette[dims.palette]?.[mode]?.vars ?? {}) },
    surface: { ...(k.sets.surface[dims.surface]?.vars ?? {}) },
    density: { ...(k.sets.density[dims.density]?.vars ?? {}) },
    typography: { ...(k.sets.typography[dims.typography]?.vars ?? {}) },
    base: { ...(k.sets.base?.vars ?? {}) }
  }
}

/** 合并为平面变量表 */
export function resolveThemeVars(
  look: Look,
  mode: Mode,
  k: ExportKit = kit
): Record<string, string> {
  const groups = resolveThemeTokenGroups(look.dims, mode, k)
  return {
    ...groups.palette,
    ...groups.base,
    ...groups.surface,
    ...groups.density,
    ...groups.typography
  }
}

function formatVarLines(sectionTitle: string, vars: Record<string, string>): string[] {
  const entries = Object.entries(vars)
  if (!entries.length) return []
  return [
    `  /* ${sectionTitle} */`,
    ...entries.map(([key, value]) => `  ${key}: ${value};`)
  ]
}

/** 生成可直接复制的语义 CSS 变量摘要片段 */
export function formatCssVariablesSnippet(
  look: Look,
  mode: Mode,
  cat: Catalog = catalog,
  k: ExportKit = kit
): string {
  const summary = buildThemeSummary(look, mode, cat)
  const groups = resolveThemeTokenGroups(look.dims, mode, k)
  const selector = mode === 'dark' ? '.dark' : ':root'
  const dimsLine = AXES.map(axis => look.dims[axis]).join(' × ')

  const body = [
    ...formatVarLines(`Palette · ${look.dims.palette} (${mode})`, groups.palette),
    ...formatVarLines(`Surface · ${look.dims.surface}`, groups.surface),
    ...formatVarLines(`Density · ${look.dims.density}`, groups.density),
    ...formatVarLines(`Typography · ${look.dims.typography}`, groups.typography)
  ]

  return [
    `/* UI Design Hub · ${summary.title} · ${summary.modeLabel} (${dimsLine}) */`,
    `${selector} {`,
    ...body,
    '}',
    ''
  ].join('\n')
}

/** 生成可直接复制的 Tailwind v4 @theme inline 映射片段 */
export function formatTailwindThemeSnippet(
  look: Look,
  mode: Mode,
  cat: Catalog = catalog,
  k: ExportKit = kit
): string {
  const summary = buildThemeSummary(look, mode, cat)
  const groups = resolveThemeTokenGroups(look.dims, mode, k)
  const dimsLine = AXES.map(axis => look.dims[axis]).join(' × ')
  const ref = (name: string) => `var(--${name})`

  const colorLines = TAILWIND_COLOR_KEYS
    .filter(key => Object.hasOwn(groups.palette, `--${key}`))
    .map(key => `  --color-${key}: ${ref(key)};`)

  const lines = [
    `/* Tailwind v4 @theme inline · ${summary.title} · ${summary.modeLabel} (${dimsLine}) */`,
    '@theme inline {',
    ...colorLines,
    '',
    `  --radius-sm: calc(${ref('radius')} * 0.5);`,
    `  --radius-md: calc(${ref('radius')} * 0.75);`,
    `  --radius-lg: ${ref('radius')};`,
    `  --radius-xl: calc(${ref('radius')} * 1.5);`,
    `  --shadow-sm: ${ref('surface-shadow-sm')};`,
    `  --shadow-md: ${ref('surface-shadow-md')};`,
    `  --shadow-lg: ${ref('surface-shadow-lg')};`,
    `  --blur-surface: ${ref('surface-blur')};`,
    '',
    `  --spacing: ${ref('density-unit')};`,
    `  --spacing-control-sm: ${ref('density-control-sm')};`,
    `  --spacing-control-md: ${ref('density-control-md')};`,
    `  --spacing-control-lg: ${ref('density-control-lg')};`,
    `  --spacing-row: ${ref('density-row')};`,
    `  --spacing-icon: ${ref('density-icon')};`,
    '',
    `  --font-sans: ${ref('typo-body')};`,
    `  --font-heading: ${ref('typo-heading')};`,
    `  --font-mono: ${ref('typo-mono')};`,
    `  --font-numeric: ${ref('typo-numeric')};`,
    `  --font-weight-heading: ${ref('typo-weight-heading')};`,
    `  --font-weight-body: ${ref('typo-weight-body')};`,
    `  --font-weight-strong: ${ref('typo-weight-strong')};`,
    `  --tracking-heading: ${ref('typo-tracking-heading')};`,
    '}',
    ''
  ]

  return lines.join('\n')
}

/** 生成结构化 JSON 分析报告（含元数据、四维说明、最近预设 4D 排行与语义变量值） */
export function formatAnalyticsJson(
  look: Look,
  mode: Mode,
  cat: Catalog = catalog,
  k: ExportKit = kit
): string {
  const summary = buildThemeSummary(look, mode, cat)
  const groups = resolveThemeTokenGroups(look.dims, mode, k)
  const nearestPresets = rankNearestPresets(look, cat, 5).map(item => ({
    id: item.preset.id,
    name: item.preset.name,
    distance: item.distance,
    diffAxes: item.diffAxes,
    sameAxes: item.sameAxes
  }))

  const payload = {
    meta: {
      hub: k.hub,
      hubVersion: k.hubVersion,
      registryVersion: cat.version,
      title: summary.title,
      mode: summary.mode,
      modeLabel: summary.modeLabel,
      basePreset: summary.basePresetId,
      isCustom: summary.isCustom,
      diffFromBaseCount: summary.diffFromBaseCount,
      diffFromBaseAxes: summary.diffFromBaseAxes,
      totalPresets: summary.totalPresets
    },
    dims: { ...look.dims },
    dimensions: summary.dimensions,
    nearestPresets,
    tokens: {
      palette: groups.palette,
      surface: groups.surface,
      density: groups.density,
      typography: groups.typography
    }
  }

  return JSON.stringify(payload, null, 2) + '\n'
}
