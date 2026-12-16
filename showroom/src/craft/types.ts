import type { ComponentType } from 'react'

/** 9 大类 ID（顺序即展示顺序） */
export type CategoryId = 'style' | 'light' | 'motion' | 'pointer' | 'scroll' | 'type' | 'layout' | 'ux' | 'ai'

/** 4 种场景标签 */
export type Scene = '通用产品' | '展示官网' | 'AI 原生' | '游戏手感'
export const SCENES: readonly Scene[] = ['通用产品', '展示官网', 'AI 原生', '游戏手感']

/** 交互方式微标（卡片右上角提示） */
export type Hint = '悬停' | '点击' | '拖动' | '滚动' | '输入' | '按键' | '长按' | '自动'

export interface Term {
  /** kebab-case 唯一 ID，同时是 Demo 注册表的 key */
  id: string
  cat: CategoryId
  /** 标准中文名 */
  zh: string
  /** 英文术语 */
  en: string
  scenes: Scene[]
  /** Showpiece：强视觉/特效类，每页 ≤2 个（防光污染校验依据） */
  showpiece: boolean
  /** 主要交互方式 */
  hint: Hint
  /** 一句话原理（≤60 字） */
  principle: string
  /** 可执行参数提示，如 `stiffness: 380, damping: 28` */
  params: string
  /** 忌用提示（When NOT to use） */
  avoid: string
}

/** Demo 组件契约：在卡片舞台（约 100% × 208px，relative + overflow-hidden）内渲染 */
export interface DemoProps {
  /** 用户系统开启了 prefers-reduced-motion */
  reduced: boolean
}
export type Demo = ComponentType<DemoProps>
export type DemoMap = Record<string, Demo>
