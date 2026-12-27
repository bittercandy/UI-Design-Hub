import registry from '../generated/components-catalog.json'
import { classicBaseComponents } from './classic-base'
import { classicComplexComponents } from './classic-complex'
import { popularMotionComponents } from './popular'
import { pageBlockComponents } from './blocks'
import { wave2ClassicBaseComponents } from './wave2-classic-base'
import { wave2ClassicDataComponents } from './wave2-classic-data'
import { wave2PopularComponents } from './wave2-popular'
import { wave2BlockComponents } from './wave2-blocks'
import { wave3ClassicFormsComponents } from './wave3-classic-forms'
import { wave3ClassicNavComponents } from './wave3-classic-nav'
import { wave3PopularComponents } from './wave3-popular'
import { wave3BlockComponents } from './wave3-blocks'
import { wave4ClassicAppComponents } from './wave4-classic-app'
import { wave4ClassicVizComponents } from './wave4-classic-viz'
import { wave4PopularComponents } from './wave4-popular'
import { wave4BlockComponents } from './wave4-blocks'
import { wave5ClassicInputsComponents } from './wave5-classic-inputs'
import { wave5ClassicOpsComponents } from './wave5-classic-ops'
import { wave5PopularComponents } from './wave5-popular'
import { wave5BlockComponents } from './wave5-blocks'
import { wave6ClassicCoreComponents } from './wave6-classic-core'
import { wave6ClassicDataComponents } from './wave6-classic-data'
import { wave6PopularComponents } from './wave6-popular'
import { wave6BlockComponents } from './wave6-blocks'
import { wave7ClassicUiComponents } from './wave7-classic-ui'
import { wave7ClassicDataComponents } from './wave7-classic-data'
import { wave7PopularComponents } from './wave7-popular'
import { wave7BlockComponents } from './wave7-blocks'
import { wave8ClassicFormsComponents } from './wave8-classic-forms'
import { wave8ClassicDataComponents } from './wave8-classic-data'
import { wave8PopularComponents } from './wave8-popular'
import { wave8BlockComponents } from './wave8-blocks'
import { CATEGORY_NAMES, type ComponentCategory } from '../lib/url'

// 保留注册表顺序，对重复实现、缺项和孤立实现立即报错，避免 spread 覆盖同名项。
const modules = [
  classicBaseComponents, classicComplexComponents, popularMotionComponents, pageBlockComponents,
  wave2ClassicBaseComponents, wave2ClassicDataComponents, wave2PopularComponents, wave2BlockComponents,
  wave3ClassicFormsComponents, wave3ClassicNavComponents, wave3PopularComponents, wave3BlockComponents,
  wave4ClassicAppComponents, wave4ClassicVizComponents, wave4PopularComponents, wave4BlockComponents,
  wave5ClassicInputsComponents, wave5ClassicOpsComponents, wave5PopularComponents, wave5BlockComponents,
  wave6ClassicCoreComponents, wave6ClassicDataComponents, wave6PopularComponents, wave6BlockComponents,
  wave7ClassicUiComponents, wave7ClassicDataComponents, wave7PopularComponents, wave7BlockComponents,
  wave8ClassicFormsComponents, wave8ClassicDataComponents, wave8PopularComponents, wave8BlockComponents
]
const entries = modules.flatMap(group => Object.entries(group))
const demos = new Map(entries)
if (demos.size !== entries.length || demos.size !== registry.items.length) throw new Error('组件实现与注册表数量不符')

export const galleryItems = registry.items.map(item => {
  const impl = demos.get(item.id)
  if (!impl || impl.id !== item.id) throw new Error('组件映射缺失 ' + item.id)
  demos.delete(item.id)
  const category = item.category as Exclude<ComponentCategory, 'all'>
  return { ...item, category, Demo: impl.Demo, codeSnippet: impl.codeSnippet }
})
export type GalleryItem = (typeof galleryItems)[number]

export function filterGallery(category: ComponentCategory, query: string) {
  const words = query.toLowerCase().trim().split(/\s+/)
  return galleryItems.filter(item => {
    if (category !== 'all' && item.category !== category) return false
    const text = [item.name, item.id, CATEGORY_NAMES[item.category], ...item.tokensUsed].join(' ').toLowerCase()
    return words.every(word => text.includes(word))
  })
}
