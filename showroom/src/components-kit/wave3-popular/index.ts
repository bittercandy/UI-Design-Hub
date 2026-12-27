// 三期热门动效与 AI 组件映射表。codeSnippet 直接取自源码（组件 + 样式），复制内容与展示内容不会脱节。
import type { FC } from 'react'
import { PopularMeteorCardDemo } from './popular-meteor-card'
import { PopularTypewriterStreamDemo } from './popular-typewriter-stream'
import { PopularGlowBentoGridDemo } from './popular-glow-bento-grid'
import { PopularMorphingDialogDemo } from './popular-morphing-dialog'
import { PopularStackedCardsDemo } from './popular-stacked-cards'
import { PopularTextShimmerDemo } from './popular-text-shimmer'
import { PopularDockCommandBarDemo } from './popular-dock-command-bar'
import { PopularAgentToolTraceDemo } from './popular-agent-tool-trace'
import popularMeteorCardTsx from './popular-meteor-card.tsx?raw'
import popularMeteorCardCss from './popular-meteor-card.css?raw'
import popularTypewriterStreamTsx from './popular-typewriter-stream.tsx?raw'
import popularTypewriterStreamCss from './popular-typewriter-stream.css?raw'
import popularGlowBentoGridTsx from './popular-glow-bento-grid.tsx?raw'
import popularGlowBentoGridCss from './popular-glow-bento-grid.css?raw'
import popularMorphingDialogTsx from './popular-morphing-dialog.tsx?raw'
import popularMorphingDialogCss from './popular-morphing-dialog.css?raw'
import popularStackedCardsTsx from './popular-stacked-cards.tsx?raw'
import popularStackedCardsCss from './popular-stacked-cards.css?raw'
import popularTextShimmerTsx from './popular-text-shimmer.tsx?raw'
import popularTextShimmerCss from './popular-text-shimmer.css?raw'
import popularDockCommandBarTsx from './popular-dock-command-bar.tsx?raw'
import popularDockCommandBarCss from './popular-dock-command-bar.css?raw'
import popularAgentToolTraceTsx from './popular-agent-tool-trace.tsx?raw'
import popularAgentToolTraceCss from './popular-agent-tool-trace.css?raw'

export { wave3PopularMetadata, type Wave3PopularMeta } from './metadata'

export type Wave3PopularComponent = { id: string; Demo: FC; codeSnippet: string }

const snippet = (id: string, tsx: string, css: string) =>
  `// ${id}.tsx\n${tsx.trim()}\n\n/* ${id}.css */\n${css.trim()}\n`

export const wave3PopularComponents: Record<string, Wave3PopularComponent> = {
  'popular-meteor-card': {
    id: 'popular-meteor-card',
    Demo: PopularMeteorCardDemo,
    codeSnippet: snippet('popular-meteor-card', popularMeteorCardTsx, popularMeteorCardCss)
  },
  'popular-typewriter-stream': {
    id: 'popular-typewriter-stream',
    Demo: PopularTypewriterStreamDemo,
    codeSnippet: snippet('popular-typewriter-stream', popularTypewriterStreamTsx, popularTypewriterStreamCss)
  },
  'popular-glow-bento-grid': {
    id: 'popular-glow-bento-grid',
    Demo: PopularGlowBentoGridDemo,
    codeSnippet: snippet('popular-glow-bento-grid', popularGlowBentoGridTsx, popularGlowBentoGridCss)
  },
  'popular-morphing-dialog': {
    id: 'popular-morphing-dialog',
    Demo: PopularMorphingDialogDemo,
    codeSnippet: snippet('popular-morphing-dialog', popularMorphingDialogTsx, popularMorphingDialogCss)
  },
  'popular-stacked-cards': {
    id: 'popular-stacked-cards',
    Demo: PopularStackedCardsDemo,
    codeSnippet: snippet('popular-stacked-cards', popularStackedCardsTsx, popularStackedCardsCss)
  },
  'popular-text-shimmer': {
    id: 'popular-text-shimmer',
    Demo: PopularTextShimmerDemo,
    codeSnippet: snippet('popular-text-shimmer', popularTextShimmerTsx, popularTextShimmerCss)
  },
  'popular-dock-command-bar': {
    id: 'popular-dock-command-bar',
    Demo: PopularDockCommandBarDemo,
    codeSnippet: snippet('popular-dock-command-bar', popularDockCommandBarTsx, popularDockCommandBarCss)
  },
  'popular-agent-tool-trace': {
    id: 'popular-agent-tool-trace',
    Demo: PopularAgentToolTraceDemo,
    codeSnippet: snippet('popular-agent-tool-trace', popularAgentToolTraceTsx, popularAgentToolTraceCss)
  }
}
