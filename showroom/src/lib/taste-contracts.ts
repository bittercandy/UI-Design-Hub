import tasteJson from '../../../registry/taste-contracts.json'
import { findPreset, option } from './catalog'

export interface GlobalAntiPattern { id: string; rule: string }

export interface TasteContract {
  intent: string
  suitableScenes: string[]
  unsuitableScenes: string[]
  densityRhythm: {
    level: 'compact' | 'comfortable' | 'spacious'
    whitespace: string
    singleScreenFocus: string
  }
  antiPatterns: string[]
  typeAndContrastAnchors: {
    l1Scale: string | number
    bodyScale: string | number
    minContrastAA: number
    maxShowpiecePerPage: number
  }
  recommendedPairs: { blocks: string[]; primitives: string[] }
}

interface TasteRegistry {
  schemaVersion: number
  globalAntiPatterns: GlobalAntiPattern[]
  /** 固定 4 行，格式为“标签：填写要求” */
  preflightPrompt: string[]
  presets: Record<string, TasteContract>
}

const registry: TasteRegistry = tasteJson as TasteRegistry

export const GLOBAL_ANTI_PATTERNS: readonly GlobalAntiPattern[] = registry.globalAntiPatterns

/** 未登记的预设返回 null，由界面给出空状态 */
export function getTasteContract(presetId: string): TasteContract | null {
  return Object.hasOwn(registry.presets, presetId) ? registry.presets[presetId] : null
}

export function showpieceLimit(max: number) {
  return max === 0 ? '不使用 Showpiece 特效' : `Showpiece 特效每页最多 ${max} 项`
}

/**
 * 把预设契约填进注册表的 4 行定调模板，可直接贴给 Agent。
 * 行标签取自 preflightPrompt；契约未规定的部分沿用全局红线（AP-01 / AP-04 / AP-05）。
 */
export function formatPreflightBrief(presetId: string): string | null {
  const contract = getTasteContract(presetId)
  if (!contract) return null
  const preset = findPreset(presetId)
  const palette = preset && option('palette', preset.dims.palette)
  const source = [
    preset ? `${presetId} ${preset.name}` : presetId,
    palette ? `色板 ${palette.id}` : null
  ].filter(Boolean).join('，')
  const { l1Scale, bodyScale, minContrastAA, maxShowpiecePerPage } = contract.typeAndContrastAnchors

  const answers = [
    `背景用 bg-background，唯一的强调色从 primary 或 brand 中选一个（${source}）。`,
    `L1 用 ${l1Scale}；正文 ${bodyScale}；L2 和辅助说明与相邻层级在字号、字重、颜色中至少差两项；文字对比度不低于 ${minContrastAA}:1。`,
    `${contract.densityRhythm.singleScreenFocus}一屏最多 1 个 primary 按钮。`,
    `${contract.antiPatterns.join('')}${showpieceLimit(maxShowpiecePerPage)}。`
  ]
  return registry.preflightPrompt
    .map((line, index) => `${line.split('：')[0]}：${answers[index]}`)
    .join('\n')
}
