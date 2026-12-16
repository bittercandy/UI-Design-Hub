import { lazy, type ComponentType } from 'react'
import { catalog } from '../lib/catalog'

const pages = import.meta.glob<{ default: ComponentType }>('./*.tsx')

// 未合并的样板保留目录条目，由壳层提供同主题占位。
export const signatures = new Map(catalog.presets.map(({ id }) => {
  const load = pages[`./${id}.tsx`]
  return [id, load ? lazy(load) : null] as const
}))
