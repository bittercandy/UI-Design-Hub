import { AXES, catalog, type Axis, type Catalog, type Dims, type Mode, type Rule } from './catalog'

type Selection = Dims & { mode: Mode }

/** 与 scripts/hub.mjs 的 violation() 等价：返回第一条被违反的规则 */
export function violation(rules: Rule[], selection: Selection): Rule | undefined {
  const matches = ([axis, ids]: [string, string[] | undefined]) =>
    (ids ?? []).includes(selection[axis as Axis | 'mode'])
  return rules.find(rule =>
    Object.entries(rule.when).every(matches) &&
    (!Object.entries(rule.require ?? {}).every(matches) || Object.entries(rule.exclude ?? {}).some(matches)))
}

/** 在一组模式下检查组合（分屏对比时同时检查浅色与深色） */
export function check(dims: Dims, modes: readonly Mode[], cat: Catalog = catalog) {
  for (const mode of modes) {
    const rule = violation(cat.rules, { ...dims, mode })
    if (rule) return { rule, mode }
  }
  return undefined
}

/** 把某一维切换到 id 后是否违规；用于旋钮置灰与悬停原因 */
export function optionBlock(dims: Dims, axis: Axis, id: string, modes: readonly Mode[], cat: Catalog = catalog) {
  return check({ ...dims, [axis]: id }, modes, cat)
}

export function allCombos(cat: Catalog = catalog): Dims[] {
  return AXES.reduce<Partial<Dims>[]>((rows, axis) =>
    rows.flatMap(row => cat.dimensions[axis].map(({ id }) => ({ ...row, [axis]: id }))), [{}]) as Dims[]
}

export function validCombos(modes: readonly Mode[], cat: Catalog = catalog): Dims[] {
  return allCombos(cat).filter(d => !check(d, modes, cat))
}

export function ruleText(rule: Rule) {
  return `${rule.id}：${rule.reason}`
}
