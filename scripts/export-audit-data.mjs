#!/usr/bin/env node
// export-audit-data.mjs — UI Design Hub 全库 Token 对比度、4D 预设距离与审美契约导出器
// 零外部依赖（Node 24+ ESM），只读复用 scripts/hub.mjs 的 loadHub() / linearRGB()。
//
// 用法：
//   node scripts/export-audit-data.mjs [--out <path>] [--check]
// 退出码：0 成功 / 1 --check 发现对比度不达标或预设距离 < 2 / 2 参数或运行错误

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { contrast, linearRGB, loadHub } from './hub.mjs'

export const SCHEMA_VERSION = '1.0.0'
export const MIN_PRESET_DISTANCE = 2
export const WCAG_AA_LARGE = 3
export const WCAG_AA_NORMAL = 4.5
export const WCAG_AAA_NORMAL = 7
export const SIGNAL_PALETTE_ID = 'signal'
export const SIGNAL_THRESHOLD = 7

const ROOT = resolve(import.meta.dirname, '..')

class CliError extends Error {
  constructor(message, exitCode = 2) {
    super(message)
    this.exitCode = exitCode
  }
}

/**
 * WCAG 2.1 相对亮度（0..1）。
 * 复用 hub.mjs 的 linearRGB()，保持 OKLCH → OKLab → linear sRGB 无舍入同源口径。
 */
export function relativeLuminance(oklchComponents) {
  const [r, g, b] = linearRGB(oklchComponents)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/**
 * WCAG 2.1 对比度比值（1..21）。
 */
export function contrastRatioFromOklch(fgComponents, bgComponents) {
  return contrast(fgComponents, bgComponents)
}

/**
 * WCAG 2.1 评级判定。
 */
export function classifyContrast(ratio, threshold) {
  const aaLarge = ratio >= WCAG_AA_LARGE
  const aa = ratio >= WCAG_AA_NORMAL
  const aaa = ratio >= WCAG_AAA_NORMAL
  const signal = ratio >= SIGNAL_THRESHOLD
  const pass = ratio >= threshold

  let rating = 'FAIL'
  if (aaa) rating = 'AAA'
  else if (aa) rating = 'AA'
  else if (aaLarge) rating = 'AA-Large'

  return {
    pass,
    rating,
    grades: {
      aaLarge,
      aa,
      aaa,
      signal,
    },
  }
}

/**
 * 提取全部登记语义色对（保持首次出现顺序，合并重复色对并取最高 min 阈值）。
 */
function extractRegisteredPairs(hub) {
  const pairMap = new Map()
  for (const row of hub.contrasts) {
    const key = `${row.foreground}/${row.background}`
    const baseMin = row.id === SIGNAL_PALETTE_ID ? null : row.required
    const existing = pairMap.get(key)
    if (!existing) {
      pairMap.set(key, {
        key,
        foreground: row.foreground,
        background: row.background,
        min: baseMin ?? row.required,
        kind: (baseMin ?? row.required) < WCAG_AA_NORMAL ? 'ui-component' : 'text',
      })
    } else if (baseMin !== null && baseMin > existing.min) {
      existing.min = baseMin
      existing.kind = existing.min < WCAG_AA_NORMAL ? 'ui-component' : 'text'
    }
  }
  return [...pairMap.values()]
}

/**
 * 从单个 palette + mode 作用域提取完整 WCAG 2.1 对比度记录与预览色板。
 */
function collectPaletteSwatches(vars) {
  const keys = [
    '--background',
    '--foreground',
    '--card',
    '--card-foreground',
    '--primary',
    '--primary-foreground',
    '--secondary',
    '--secondary-foreground',
    '--muted',
    '--muted-foreground',
    '--accent',
    '--accent-foreground',
    '--brand',
    '--brand-foreground',
    '--success',
    '--success-foreground',
    '--warning',
    '--warning-foreground',
    '--info',
    '--info-foreground',
    '--destructive',
    '--destructive-foreground',
    '--border',
    '--ring',
    '--surface-sunken',
    '--chart-1',
    '--chart-2',
    '--chart-3',
    '--chart-4',
  ]
  const swatches = {}
  for (const key of keys) {
    if (vars[key] !== undefined) swatches[key] = vars[key]
  }
  return swatches
}

/**
 * 计算全量 Palette × Mode × 语义色对的 WCAG 2.1 对比度审计矩阵。
 */
export function buildContrastAudit(hub) {
  const palettes = hub.catalog.dimensions.palette
  const modes = hub.catalog.modes
  const pairs = extractRegisteredPairs(hub)
  const matrix = []
  const failures = []

  let totalChecks = 0
  let aaPassCount = 0
  let aaaPassCount = 0
  let signalPairCount = 0
  let signalPassCount = 0
  let globalMinRatio = Infinity
  let globalMaxRatio = 0

  for (const paletteMeta of palettes) {
    const paletteId = paletteMeta.id
    const isSignal = paletteId === SIGNAL_PALETTE_ID
    const paletteSet = hub.sets.palette[paletteId]
    if (!paletteSet) continue

    for (const mode of modes) {
      const scope = paletteSet[mode]
      if (!scope) continue
      const colorTree = scope.semantic.color
      const vars = scope.vars

      const cells = []
      let scopeMin = Infinity
      let scopeMax = 0
      let passCount = 0
      let failCount = 0
      let scopeAaaCount = 0

      for (const pair of pairs) {
        const fgKey = pair.foreground.slice(2)
        const bgKey = pair.background.slice(2)
        const fgToken = colorTree[fgKey]?.$value
        const bgToken = colorTree[bgKey]?.$value
        if (!fgToken || !bgToken) {
          throw new Error(`Missing color token for ${paletteId}.${mode}: ${pair.key}`)
        }

        const fgLum = relativeLuminance(fgToken.components)
        const bgLum = relativeLuminance(bgToken.components)
        const ratio = (Math.max(fgLum, bgLum) + 0.05) / (Math.min(fgLum, bgLum) + 0.05)
        const threshold = isSignal ? SIGNAL_THRESHOLD : pair.min
        const { pass, rating, grades } = classifyContrast(ratio, threshold)

        const cell = {
          key: pair.key,
          foreground: pair.foreground,
          background: pair.background,
          kind: pair.kind,
          foregroundCss: vars[pair.foreground] ?? '',
          backgroundCss: vars[pair.background] ?? '',
          foregroundOklch: fgToken.components,
          backgroundOklch: bgToken.components,
          foregroundLuminance: fgLum,
          backgroundLuminance: bgLum,
          ratio,
          threshold,
          pass,
          rating,
          grades,
        }

        cells.push(cell)
        totalChecks++
        if (grades.aa) aaPassCount++
        if (grades.aaa) {
          aaaPassCount++
          scopeAaaCount++
        }
        if (isSignal) {
          signalPairCount++
          if (pass) signalPassCount++
        }
        if (pass) {
          passCount++
        } else {
          failCount++
          failures.push({
            palette: paletteId,
            paletteName: paletteMeta.name,
            mode,
            key: pair.key,
            foreground: pair.foreground,
            background: pair.background,
            ratio,
            threshold,
            rating,
          })
        }

        scopeMin = Math.min(scopeMin, ratio)
        scopeMax = Math.max(scopeMax, ratio)
        globalMinRatio = Math.min(globalMinRatio, ratio)
        globalMaxRatio = Math.max(globalMaxRatio, ratio)
      }

      matrix.push({
        id: `${paletteId}:${mode}`,
        palette: paletteId,
        paletteName: paletteMeta.name,
        paletteDescription: paletteMeta.description,
        mode,
        isSignal,
        minRatio: Number.isFinite(scopeMin) ? scopeMin : 0,
        maxRatio: scopeMax,
        passCount,
        failCount,
        aaaCount: scopeAaaCount,
        swatches: collectPaletteSwatches(vars),
        cells,
      })
    }
  }

  return {
    pairs,
    matrix,
    failures,
    stats: {
      paletteCount: palettes.length,
      modeCount: modes.length,
      pairCount: pairs.length,
      rawRegistryChecks: hub.contrasts.length,
      totalContrastChecks: totalChecks,
      failedContrastCount: failures.length,
      aaPassCount,
      aaaPassCount,
      signalPairCount,
      signalPassCount,
      minContrastRatio: Number.isFinite(globalMinRatio) ? globalMinRatio : 0,
      maxContrastRatio: globalMaxRatio,
    },
  }
}

/**
 * 计算两套预设在 4 个维度上的 Hamming 距离与差异详情。
 */
export function computePresetDistance(presetA, presetB, axes) {
  const diffAxes = []
  const sameAxes = []
  for (const axis of axes) {
    if (presetA.dims[axis] !== presetB.dims[axis]) {
      diffAxes.push(axis)
    } else {
      sameAxes.push(axis)
    }
  }
  return {
    rowId: presetA.id,
    colId: presetB.id,
    distance: diffAxes.length,
    diffAxes,
    sameAxes,
  }
}

/**
 * 计算全量预设两两 4D Hamming 距离矩阵。
 */
export function buildPresetDistanceAudit(hub, minRequiredDistance = MIN_PRESET_DISTANCE) {
  const axes = Object.keys(hub.catalog.dimensions)
  const presets = hub.catalog.presets
  const items = presets.map(preset => ({
    id: preset.id,
    name: preset.name,
    defaultMode: preset.defaultMode,
    status: preset.status ?? 'approved',
    dims: { ...preset.dims },
    scenes: Array.isArray(preset.scenes) ? [...preset.scenes] : [],
    memoryPoint: preset.memoryPoint ?? '',
  }))

  const distanceMatrix = []
  let minDistance = Infinity
  let maxDistance = 0
  let pairCount = 0
  const closestPairs = []
  const violations = []

  for (let i = 0; i < items.length; i++) {
    const row = []
    for (let j = 0; j < items.length; j++) {
      const cell = computePresetDistance(items[i], items[j], axes)
      row.push(cell)
      if (i < j) {
        pairCount++
        if (cell.distance < minDistance) {
          minDistance = cell.distance
          closestPairs.length = 0
          closestPairs.push({
            a: items[i].id,
            b: items[j].id,
            distance: cell.distance,
            diffAxes: cell.diffAxes,
          })
        } else if (cell.distance === minDistance) {
          closestPairs.push({
            a: items[i].id,
            b: items[j].id,
            distance: cell.distance,
            diffAxes: cell.diffAxes,
          })
        }
        if (cell.distance > maxDistance) {
          maxDistance = cell.distance
        }
        if (cell.distance < minRequiredDistance) {
          violations.push({
            a: items[i].id,
            b: items[j].id,
            distance: cell.distance,
            required: minRequiredDistance,
            diffAxes: cell.diffAxes,
          })
        }
      }
    }
    distanceMatrix.push(row)
  }

  return {
    axes,
    items,
    distanceMatrix,
    minDistance: Number.isFinite(minDistance) ? minDistance : 0,
    maxDistance,
    closestPairs,
    violations,
    stats: {
      presetCount: items.length,
      presetPairCount: pairCount,
      minPresetDistance: Number.isFinite(minDistance) ? minDistance : 0,
      maxPresetDistance: maxDistance,
      closePresetPairCount: violations.length,
    },
  }
}

function readPackageVersion() {
  try {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
    return pkg.version ?? '1.0.0'
  } catch {
    return '1.0.0'
  }
}

/**
 * 只投影审计台需要的字段。自定义目录中的未登记预设不参与覆盖数，也不改变 --check 判定。
 */
function projectTasteContract(contract) {
  if (!contract) return null
  const { densityRhythm, typeAndContrastAnchors, suitableScenes, unsuitableScenes, antiPatterns, intent } = contract
  return {
    densityRhythm,
    maxShowpiecePerPage: typeAndContrastAnchors.maxShowpiecePerPage,
    suitableScenes,
    unsuitableScenes,
    antiPatterns,
    intent,
  }
}

/**
 * 构建完整的 Token 对比度、4D 预设距离与审美契约审计快照。
 */
export function buildAuditData(hub = loadHub(), options = {}) {
  const minRequiredDistance = options.minPresetDistance ?? MIN_PRESET_DISTANCE
  const contrastAudit = buildContrastAudit(hub)
  const presetAudit = buildPresetDistanceAudit(hub, minRequiredDistance)
  const { presets, globalAntiPatterns } = JSON.parse(readFileSync(join(ROOT, 'registry/taste-contracts.json'), 'utf8'))
  const items = presetAudit.items.map(item => ({
    ...item,
    tasteContract: projectTasteContract(Object.hasOwn(presets, item.id) ? presets[item.id] : null),
  }))
  const covered = items.filter(item => item.tasteContract).length
  const ok = contrastAudit.failures.length === 0 && presetAudit.violations.length === 0

  return {
    schemaVersion: SCHEMA_VERSION,
    generatedAt: options.generatedAt ?? new Date().toISOString(),
    hubVersion: options.hubVersion ?? readPackageVersion(),
    registryVersion: hub.catalog.version ?? '1.0.0',
    minPresetDistance: minRequiredDistance,
    summary: {
      ok,
      ...contrastAudit.stats,
      ...presetAudit.stats,
    },
    tasteSummary: {
      coverage: `${covered}/${items.length}`,
      globalAntiPatterns,
    },
    dimensions: hub.catalog.dimensions,
    modes: [...hub.catalog.modes],
    contrast: {
      pairs: contrastAudit.pairs,
      matrix: contrastAudit.matrix,
      failures: contrastAudit.failures,
    },
    presets: {
      axes: presetAudit.axes,
      items,
      distanceMatrix: presetAudit.distanceMatrix,
      minDistance: presetAudit.minDistance,
      maxDistance: presetAudit.maxDistance,
      closestPairs: presetAudit.closestPairs,
      violations: presetAudit.violations,
    },
  }
}

/**
 * 检查审计数据是否满足全部门槛（零对比度不达标 + 预设最小距离 >= MIN_PRESET_DISTANCE）。
 */
export function checkAuditData(data) {
  const contrastFailures = data?.contrast?.failures ?? []
  const presetViolations = data?.presets?.violations ?? []
  const ok = contrastFailures.length === 0 && presetViolations.length === 0
  return {
    ok,
    contrastFailures,
    presetViolations,
  }
}

/**
 * 解析命令行参数。
 */
export function parseCliArgs(argv) {
  let parsed
  try {
    parsed = parseArgs({
      args: argv,
      options: {
        out: { type: 'string' },
        check: { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
      allowPositionals: false,
      strict: true,
    })
  } catch (error) {
    throw new CliError(`参数错误：${error.message}`, 2)
  }

  const { out, check, help } = parsed.values
  if (out !== undefined && !out.trim()) {
    throw new CliError('--out 需要提供有效文件路径', 2)
  }
  return { out, check, help }
}

/**
 * CLI 入口。返回进程退出码（0 / 1 / 2）。
 */
export function runCli(argv = process.argv.slice(2), deps = {}) {
  const stdout = deps.stdout ?? process.stdout
  const stderr = deps.stderr ?? process.stderr
  const load = deps.loadHub ?? loadHub

  let opts
  try {
    opts = parseCliArgs(argv)
  } catch (error) {
    stderr.write(`export-audit-data: ${error.message}\n`)
    return error.exitCode ?? 2
  }

  if (opts.help) {
    stdout.write(
      '用法：node scripts/export-audit-data.mjs [--out <path>] [--check]\n'
      + '选项：\n'
      + '  --out <path>  将完整审计 JSON 写入指定文件（默认输出到 stdout）\n'
      + '  --check       若存在对比度不达标色对或预设 4D 距离 < 2 则以退出码 1 结束\n'
      + '  -h, --help    显示帮助信息\n',
    )
    return 0
  }

  let data
  try {
    const hub = load()
    data = buildAuditData(hub)
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    const isAuditFailure = opts.check && (/Insufficient preset distance/i.test(msg) || / < \d/.test(msg))
    stderr.write(`export-audit-data: ${msg}\n`)
    return isAuditFailure ? 1 : 2
  }

  const jsonText = JSON.stringify(data, null, 2) + '\n'
  if (opts.out) {
    try {
      const targetPath = resolve(opts.out)
      mkdirSync(dirname(targetPath), { recursive: true })
      writeFileSync(targetPath, jsonText, 'utf8')
    } catch (error) {
      stderr.write(`export-audit-data: 无法写入文件 ${opts.out}（${error.message}）\n`)
      return 2
    }
  } else {
    stdout.write(jsonText)
  }

  if (opts.check) {
    const verdict = checkAuditData(data)
    if (!verdict.ok) {
      const lines = []
      if (verdict.contrastFailures.length) {
        lines.push(`对比度不达标：${verdict.contrastFailures.length} 项`)
        for (const item of verdict.contrastFailures.slice(0, 5)) {
          lines.push(`  - ${item.palette}.${item.mode} ${item.key}: ${item.ratio.toFixed(2)}:1 < ${item.threshold}:1`)
        }
      }
      if (verdict.presetViolations.length) {
        lines.push(`预设 4D 距离不足（< ${data.minPresetDistance}）：${verdict.presetViolations.length} 对`)
        for (const item of verdict.presetViolations.slice(0, 5)) {
          lines.push(`  - ${item.a} vs ${item.b}: distance=${item.distance} (${item.diffAxes.join(', ') || 'none'})`)
        }
      }
      stderr.write(`export-audit-data --check FAILED:\n${lines.join('\n')}\n`)
      return 1
    }
  }

  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  process.exitCode = runCli(process.argv.slice(2))
}
