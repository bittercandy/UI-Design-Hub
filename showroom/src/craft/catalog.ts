// Craft Lab 结构化数据表：9 大类 · 精确 100 个术语（纯数据，测试与 Prompt 生成共用）
import type { CategoryId, Scene, Term } from './types'
import { TERMS_CAT1 } from './terms/cat1-style'
import { TERMS_CAT2 } from './terms/cat2-light'
import { TERMS_CAT3 } from './terms/cat3-motion'
import { TERMS_CAT4 } from './terms/cat4-pointer'
import { TERMS_CAT5 } from './terms/cat5-scroll'
import { TERMS_CAT6 } from './terms/cat6-type'
import { TERMS_CAT7 } from './terms/cat7-layout'
import { TERMS_CAT8 } from './terms/cat8-ux'
import { TERMS_CAT9 } from './terms/cat9-ai'

export interface Category { id: CategoryId; index: number; zh: string; en: string; count: number }

export const CATEGORIES: Category[] = [
  { id: 'style', index: 1, zh: '视觉风格', en: 'Visual Style', count: 11 },
  { id: 'light', index: 2, zh: '光影与纹理', en: 'Light & Texture', count: 13 },
  { id: 'motion', index: 3, zh: '动画', en: 'Motion', count: 13 },
  { id: 'pointer', index: 4, zh: '鼠标交互', en: 'Pointer Interaction', count: 10 },
  { id: 'scroll', index: 5, zh: '滚动', en: 'Scroll', count: 10 },
  { id: 'type', index: 6, zh: '字体排印', en: 'Typography', count: 10 },
  { id: 'layout', index: 7, zh: '布局', en: 'Layout', count: 11 },
  { id: 'ux', index: 8, zh: 'UX 模式', en: 'UX Patterns', count: 14 },
  { id: 'ai', index: 9, zh: 'AI 原生 UX', en: 'AI-Native UX', count: 8 }
]

export const TERMS: Term[] = [
  ...TERMS_CAT1,
  ...TERMS_CAT2,
  ...TERMS_CAT3,
  ...TERMS_CAT4,
  ...TERMS_CAT5,
  ...TERMS_CAT6,
  ...TERMS_CAT7,
  ...TERMS_CAT8,
  ...TERMS_CAT9
]

export const TERM_BY_ID: ReadonlyMap<string, Term> = new Map(TERMS.map(t => [t.id, t]))
export const categoryOf = (id: CategoryId) => CATEGORIES.find(c => c.id === id)!

/** 搜索过滤：分类 / 场景 / 中英文关键词（忽略大小写与空白） */
export function filterTerms(opts: { cat?: CategoryId | 'all'; scene?: Scene | 'all'; q?: string }, list: Term[] = TERMS) {
  const q = (opts.q ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
  return list.filter(t =>
    (!opts.cat || opts.cat === 'all' || t.cat === opts.cat) &&
    (!opts.scene || opts.scene === 'all' || t.scenes.includes(opts.scene)) &&
    (!q || [t.zh, t.en, t.id, t.principle].some(s => s.toLowerCase().includes(q))))
}
