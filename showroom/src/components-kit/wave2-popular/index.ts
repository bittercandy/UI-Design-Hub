// 二期热门动效组件映射表。codeSnippet 直接取自源码（组件 + 样式），复制内容与展示内容不会脱节。
import type { FC } from 'react'
import { PopularAnimatedBeamDemo } from './popular-animated-beam'
import { PopularBorderBeamDemo } from './popular-border-beam'
import { PopularMagneticButtonDemo } from './popular-magnetic-button'
import { PopularTiltCardDemo } from './popular-tilt-card'
import { PopularWordRotateDemo } from './popular-word-rotate'
import { PopularDynamicIslandDemo } from './popular-dynamic-island'
import { PopularSortableStackDemo } from './popular-sortable-stack'
import { PopularAiCitationDiffDemo } from './popular-ai-citation-diff'
import popularAnimatedBeamTsx from './popular-animated-beam.tsx?raw'
import popularAnimatedBeamCss from './popular-animated-beam.css?raw'
import popularBorderBeamTsx from './popular-border-beam.tsx?raw'
import popularBorderBeamCss from './popular-border-beam.css?raw'
import popularMagneticButtonTsx from './popular-magnetic-button.tsx?raw'
import popularMagneticButtonCss from './popular-magnetic-button.css?raw'
import popularTiltCardTsx from './popular-tilt-card.tsx?raw'
import popularTiltCardCss from './popular-tilt-card.css?raw'
import popularWordRotateTsx from './popular-word-rotate.tsx?raw'
import popularWordRotateCss from './popular-word-rotate.css?raw'
import popularDynamicIslandTsx from './popular-dynamic-island.tsx?raw'
import popularDynamicIslandCss from './popular-dynamic-island.css?raw'
import popularSortableStackTsx from './popular-sortable-stack.tsx?raw'
import popularSortableStackCss from './popular-sortable-stack.css?raw'
import popularAiCitationDiffTsx from './popular-ai-citation-diff.tsx?raw'
import popularAiCitationDiffCss from './popular-ai-citation-diff.css?raw'

export { wave2PopularMetadata, type Wave2PopularMeta } from './metadata'

export type Wave2PopularComponent = { id: string; Demo: FC; codeSnippet: string }

const snippet = (id: string, tsx: string, css: string) =>
  `// ${id}.tsx\n${tsx.trim()}\n\n/* ${id}.css */\n${css.trim()}\n`

export const wave2PopularComponents: Record<string, Wave2PopularComponent> = {
  'popular-animated-beam': {
    id: 'popular-animated-beam',
    Demo: PopularAnimatedBeamDemo,
    codeSnippet: snippet('popular-animated-beam', popularAnimatedBeamTsx, popularAnimatedBeamCss)
  },
  'popular-border-beam': {
    id: 'popular-border-beam',
    Demo: PopularBorderBeamDemo,
    codeSnippet: snippet('popular-border-beam', popularBorderBeamTsx, popularBorderBeamCss)
  },
  'popular-magnetic-button': {
    id: 'popular-magnetic-button',
    Demo: PopularMagneticButtonDemo,
    codeSnippet: snippet('popular-magnetic-button', popularMagneticButtonTsx, popularMagneticButtonCss)
  },
  'popular-tilt-card': {
    id: 'popular-tilt-card',
    Demo: PopularTiltCardDemo,
    codeSnippet: snippet('popular-tilt-card', popularTiltCardTsx, popularTiltCardCss)
  },
  'popular-word-rotate': {
    id: 'popular-word-rotate',
    Demo: PopularWordRotateDemo,
    codeSnippet: snippet('popular-word-rotate', popularWordRotateTsx, popularWordRotateCss)
  },
  'popular-dynamic-island': {
    id: 'popular-dynamic-island',
    Demo: PopularDynamicIslandDemo,
    codeSnippet: snippet('popular-dynamic-island', popularDynamicIslandTsx, popularDynamicIslandCss)
  },
  'popular-sortable-stack': {
    id: 'popular-sortable-stack',
    Demo: PopularSortableStackDemo,
    codeSnippet: snippet('popular-sortable-stack', popularSortableStackTsx, popularSortableStackCss)
  },
  'popular-ai-citation-diff': {
    id: 'popular-ai-citation-diff',
    Demo: PopularAiCitationDiffDemo,
    codeSnippet: snippet('popular-ai-citation-diff', popularAiCitationDiffTsx, popularAiCitationDiffCss)
  }
}
