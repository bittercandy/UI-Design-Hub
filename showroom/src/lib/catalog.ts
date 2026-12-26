import catalogJson from '../generated/catalog.json'

export type Axis = 'palette' | 'surface' | 'density' | 'typography'
export const AXES: readonly Axis[] = ['palette', 'surface', 'density', 'typography']
export type Dims = Record<Axis, string>
export type Mode = 'light' | 'dark'
export const MODES: readonly Mode[] = ['light', 'dark']

export interface DimensionOption { id: string; name: string; description: string }
export interface Preset {
  id: string
  name: string
  version: string
  status: string
  dims: Dims
  defaultMode: Mode
  scenes: string[]
  keywords: { positive: string[]; negative: string[] }
  memoryPoint: string
  thumb: string | null
}
export interface Rule {
  id: string
  when: Partial<Record<Axis | 'mode', string[]>>
  require?: Partial<Record<Axis, string[]>>
  exclude?: Partial<Record<Axis, string[]>>
  reason: string
}
export interface Catalog {
  version: string
  dimensions: Record<Axis, DimensionOption[]>
  modes: Mode[]
  presets: Preset[]
  rules: Rule[]
}

export const catalog = catalogJson as unknown as Catalog

export const AXIS_LABEL: Record<Axis, string> = {
  palette: 'Palette',
  surface: 'Surface',
  density: 'Density',
  typography: 'Typography'
}
export const AXIS_CN: Record<Axis, string> = {
  palette: '色板',
  surface: '材质',
  density: '密度',
  typography: '字体'
}

/** 预设 ID 前缀 → 场景分组（RFC §3.4 命名规则） */
export const SCENE_GROUPS: { id: string; label: string }[] = [
  { id: 'GOV', label: '政务' },
  { id: 'PRO', label: '专业工具' },
  { id: 'READ', label: '阅读笔记' },
  { id: 'DESK', label: '桌面工具' },
  { id: 'CRE', label: '创意' },
  { id: 'DATA', label: '数据大屏' },
  { id: 'A11Y', label: '无障碍' },
  { id: 'MOB', label: '移动端' },
  { id: 'EDIT', label: '编辑出版' },
  { id: 'FIN', label: '金融账务' },
  { id: 'SHOP', label: '精品零售' },
  { id: 'EDU', label: '在线课程' },
  { id: 'MED', label: '医疗问诊' }
]
export const sceneOf = (preset: Preset) => preset.id.split('-')[0]

export function findPreset(id: string | null | undefined, cat: Catalog = catalog) {
  return cat.presets.find(p => p.id === id)
}

export function option(axis: Axis, id: string, cat: Catalog = catalog) {
  return cat.dimensions[axis].find(o => o.id === id)
}

export function sameDims(a: Dims, b: Dims) {
  return AXES.every(k => a[k] === b[k])
}

/** 一个“外观”：基准预设 + 实际四维取值（可能与预设不同 = 自定义态） */
export interface Look { base: string; dims: Dims }

export function lookOf(preset: Preset): Look {
  return { base: preset.id, dims: { ...preset.dims } }
}

export function lookTitle(look: Look, cat: Catalog = catalog) {
  const preset = findPreset(look.base, cat)
  if (!preset) return AXES.map(k => look.dims[k]).join(' · ')
  const changed = AXES.filter(k => look.dims[k] !== preset.dims[k])
  if (!changed.length) return `${preset.id} ${preset.name}`
  return `${preset.id} + ` + changed.map(k => `${AXIS_LABEL[k]}: ${look.dims[k]}`).join(', ')
}

export function isCustom(look: Look, cat: Catalog = catalog) {
  const preset = findPreset(look.base, cat)
  return !preset || !sameDims(preset.dims, look.dims)
}
