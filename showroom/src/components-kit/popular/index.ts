// 热门动效组件映射表。codeSnippet 直接取自源码（组件 + 样式），复制内容与展示内容不会脱节。
import type { FC } from 'react'
import { BentoCardDemo } from './bento-card'
import { SpotlightCardDemo } from './spotlight-card'
import { ShimmerButtonDemo } from './shimmer-button'
import { NumberTickerDemo } from './number-ticker'
import { InfiniteMarqueeDemo } from './infinite-marquee'
import { FloatingDockDemo } from './floating-dock'
import { AnimatedTabsDemo } from './animated-tabs'
import { AiThinkingSkeletonDemo } from './ai-thinking-skeleton'
import bentoCardTsx from './bento-card.tsx?raw'
import bentoCardCss from './bento-card.css?raw'
import spotlightCardTsx from './spotlight-card.tsx?raw'
import spotlightCardCss from './spotlight-card.css?raw'
import shimmerButtonTsx from './shimmer-button.tsx?raw'
import shimmerButtonCss from './shimmer-button.css?raw'
import numberTickerTsx from './number-ticker.tsx?raw'
import numberTickerCss from './number-ticker.css?raw'
import infiniteMarqueeTsx from './infinite-marquee.tsx?raw'
import infiniteMarqueeCss from './infinite-marquee.css?raw'
import floatingDockTsx from './floating-dock.tsx?raw'
import floatingDockCss from './floating-dock.css?raw'
import animatedTabsTsx from './animated-tabs.tsx?raw'
import animatedTabsCss from './animated-tabs.css?raw'
import aiThinkingSkeletonTsx from './ai-thinking-skeleton.tsx?raw'
import aiThinkingSkeletonCss from './ai-thinking-skeleton.css?raw'

export type PopularMotionComponent = {
  id: string
  tier: 'standard' | 'showpiece'
  Demo: FC
  codeSnippet: string
}

const snippet = (id: string, tsx: string, css: string) =>
  `// ${id}.tsx\n${tsx.trim()}\n\n/* ${id}.css */\n${css.trim()}\n`

export const popularMotionComponents: Record<string, PopularMotionComponent> = {
  'bento-card': {
    id: 'bento-card',
    tier: 'standard',
    Demo: BentoCardDemo,
    codeSnippet: snippet('bento-card', bentoCardTsx, bentoCardCss)
  },
  'spotlight-card': {
    id: 'spotlight-card',
    tier: 'showpiece',
    Demo: SpotlightCardDemo,
    codeSnippet: snippet('spotlight-card', spotlightCardTsx, spotlightCardCss)
  },
  'shimmer-button': {
    id: 'shimmer-button',
    tier: 'showpiece',
    Demo: ShimmerButtonDemo,
    codeSnippet: snippet('shimmer-button', shimmerButtonTsx, shimmerButtonCss)
  },
  'number-ticker': {
    id: 'number-ticker',
    tier: 'standard',
    Demo: NumberTickerDemo,
    codeSnippet: snippet('number-ticker', numberTickerTsx, numberTickerCss)
  },
  'infinite-marquee': {
    id: 'infinite-marquee',
    tier: 'standard',
    Demo: InfiniteMarqueeDemo,
    codeSnippet: snippet('infinite-marquee', infiniteMarqueeTsx, infiniteMarqueeCss)
  },
  'floating-dock': {
    id: 'floating-dock',
    tier: 'standard',
    Demo: FloatingDockDemo,
    codeSnippet: snippet('floating-dock', floatingDockTsx, floatingDockCss)
  },
  'animated-tabs': {
    id: 'animated-tabs',
    tier: 'standard',
    Demo: AnimatedTabsDemo,
    codeSnippet: snippet('animated-tabs', animatedTabsTsx, animatedTabsCss)
  },
  'ai-thinking-skeleton': {
    id: 'ai-thinking-skeleton',
    tier: 'standard',
    Demo: AiThinkingSkeletonDemo,
    codeSnippet: snippet('ai-thinking-skeleton', aiThinkingSkeletonTsx, aiThinkingSkeletonCss)
  }
}
