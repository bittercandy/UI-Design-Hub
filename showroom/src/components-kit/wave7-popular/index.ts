// 七期热门动效与 AI 组件映射表。codeSnippet 直接取自源码（组件 + 样式），复制内容与展示内容不会脱节。
import type { FC } from 'react'
import { PopularBeamGridBackgroundDemo } from './popular-beam-grid-background'
import { PopularKineticMarqueeTagsDemo } from './popular-kinetic-marquee-tags'
import { Popular3dFlipProductCardDemo } from './popular-3d-flip-product-card'
import { PopularAiContextPillBarDemo } from './popular-ai-context-pill-bar'
import { PopularMorphStatusPillDemo } from './popular-morph-status-pill'
import { PopularCursorSpotlightListDemo } from './popular-cursor-spotlight-list'
import { PopularAiMultiAgentStatusDemo } from './popular-ai-multi-agent-status'
import { PopularPullQuoteRevealDemo } from './popular-pull-quote-reveal'
import popularBeamGridBackgroundTsx from './popular-beam-grid-background.tsx?raw'
import popularBeamGridBackgroundCss from './popular-beam-grid-background.css?raw'
import popularKineticMarqueeTagsTsx from './popular-kinetic-marquee-tags.tsx?raw'
import popularKineticMarqueeTagsCss from './popular-kinetic-marquee-tags.css?raw'
import popular3dFlipProductCardTsx from './popular-3d-flip-product-card.tsx?raw'
import popular3dFlipProductCardCss from './popular-3d-flip-product-card.css?raw'
import popularAiContextPillBarTsx from './popular-ai-context-pill-bar.tsx?raw'
import popularAiContextPillBarCss from './popular-ai-context-pill-bar.css?raw'
import popularMorphStatusPillTsx from './popular-morph-status-pill.tsx?raw'
import popularMorphStatusPillCss from './popular-morph-status-pill.css?raw'
import popularCursorSpotlightListTsx from './popular-cursor-spotlight-list.tsx?raw'
import popularCursorSpotlightListCss from './popular-cursor-spotlight-list.css?raw'
import popularAiMultiAgentStatusTsx from './popular-ai-multi-agent-status.tsx?raw'
import popularAiMultiAgentStatusCss from './popular-ai-multi-agent-status.css?raw'
import popularPullQuoteRevealTsx from './popular-pull-quote-reveal.tsx?raw'
import popularPullQuoteRevealCss from './popular-pull-quote-reveal.css?raw'

export { wave7PopularMetadata, type Wave7PopularMeta } from './metadata'

export type Wave7PopularComponent = { id: string; Demo: FC; codeSnippet: string }

const snippet = (id: string, tsx: string, css: string) =>
  `// ${id}.tsx\n${tsx.trim()}\n\n/* ${id}.css */\n${css.trim()}\n`

export const wave7PopularComponents: Record<string, Wave7PopularComponent> = {
  'popular-beam-grid-background': {
    id: 'popular-beam-grid-background',
    Demo: PopularBeamGridBackgroundDemo,
    codeSnippet: snippet('popular-beam-grid-background', popularBeamGridBackgroundTsx, popularBeamGridBackgroundCss)
  },
  'popular-kinetic-marquee-tags': {
    id: 'popular-kinetic-marquee-tags',
    Demo: PopularKineticMarqueeTagsDemo,
    codeSnippet: snippet('popular-kinetic-marquee-tags', popularKineticMarqueeTagsTsx, popularKineticMarqueeTagsCss)
  },
  'popular-3d-flip-product-card': {
    id: 'popular-3d-flip-product-card',
    Demo: Popular3dFlipProductCardDemo,
    codeSnippet: snippet('popular-3d-flip-product-card', popular3dFlipProductCardTsx, popular3dFlipProductCardCss)
  },
  'popular-ai-context-pill-bar': {
    id: 'popular-ai-context-pill-bar',
    Demo: PopularAiContextPillBarDemo,
    codeSnippet: snippet('popular-ai-context-pill-bar', popularAiContextPillBarTsx, popularAiContextPillBarCss)
  },
  'popular-morph-status-pill': {
    id: 'popular-morph-status-pill',
    Demo: PopularMorphStatusPillDemo,
    codeSnippet: snippet('popular-morph-status-pill', popularMorphStatusPillTsx, popularMorphStatusPillCss)
  },
  'popular-cursor-spotlight-list': {
    id: 'popular-cursor-spotlight-list',
    Demo: PopularCursorSpotlightListDemo,
    codeSnippet: snippet('popular-cursor-spotlight-list', popularCursorSpotlightListTsx, popularCursorSpotlightListCss)
  },
  'popular-ai-multi-agent-status': {
    id: 'popular-ai-multi-agent-status',
    Demo: PopularAiMultiAgentStatusDemo,
    codeSnippet: snippet('popular-ai-multi-agent-status', popularAiMultiAgentStatusTsx, popularAiMultiAgentStatusCss)
  },
  'popular-pull-quote-reveal': {
    id: 'popular-pull-quote-reveal',
    Demo: PopularPullQuoteRevealDemo,
    codeSnippet: snippet('popular-pull-quote-reveal', popularPullQuoteRevealTsx, popularPullQuoteRevealCss)
  }
}
