import { AXES, catalog, type Axis, type Catalog, type Dims, type Preset } from './catalog'

export function dimDiff(a: Dims, b: Dims): Axis[] {
  return AXES.filter(k => a[k] !== b[k])
}

export function nearestPresets(dims: Dims, cat: Catalog = catalog): { preset: Preset; diff: Axis[] }[] {
  return cat.presets
    .map((preset, index) => ({ preset, diff: dimDiff(dims, preset.dims), index }))
    .sort((a, b) => a.diff.length - b.diff.length || a.index - b.index)
    .map(({ preset, diff }) => ({ preset, diff }))
}

export function nearestPreset(dims: Dims, cat: Catalog = catalog) {
  return nearestPresets(dims, cat)[0]
}

/** RFC §3.3 区分度门槛第 1 条：与每个已有预设至少 2 个维度不同 */
export function distinctness(dims: Dims, cat: Catalog = catalog, min = 2) {
  const closest = nearestPreset(dims, cat)
  return { ok: closest.diff.length >= min, closest }
}
