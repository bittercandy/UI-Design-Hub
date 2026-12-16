import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import { TERMS } from '../craft/catalog'

const pages = import.meta.glob<{ default: ComponentType }>(['./*.tsx', '!./_*.tsx'])

export const termPages = new Map<string, LazyExoticComponent<ComponentType> | null>(
  TERMS.map(({ id }) => {
    const load = pages[`./${id}.tsx`]
    return [id, load ? lazy(load) : null] as const
  })
)
