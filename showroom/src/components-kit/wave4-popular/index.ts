// 四期热门动效与 AI 组件映射表。codeSnippet 直接取自源码（组件 + 样式），复制内容与展示内容不会脱节。
import type { FC } from 'react'
import { PopularAuroraBannerDemo } from './popular-aurora-banner'
import { PopularFlipWordsHeroDemo } from './popular-flip-words-hero'
import { PopularSpotlightPricingCardDemo } from './popular-spotlight-pricing-card'
import { PopularElasticTabsDemo } from './popular-elastic-tabs'
import { PopularAiPromptEnhancerDemo } from './popular-ai-prompt-enhancer'
import { PopularExpandableBentoTileDemo } from './popular-expandable-bento-tile'
import { PopularLivePulseFeedDemo } from './popular-live-pulse-feed'
import { PopularAiModelSelectorDemo } from './popular-ai-model-selector'
import popularAuroraBannerTsx from './popular-aurora-banner.tsx?raw'
import popularAuroraBannerCss from './popular-aurora-banner.css?raw'
import popularFlipWordsHeroTsx from './popular-flip-words-hero.tsx?raw'
import popularFlipWordsHeroCss from './popular-flip-words-hero.css?raw'
import popularSpotlightPricingCardTsx from './popular-spotlight-pricing-card.tsx?raw'
import popularSpotlightPricingCardCss from './popular-spotlight-pricing-card.css?raw'
import popularElasticTabsTsx from './popular-elastic-tabs.tsx?raw'
import popularElasticTabsCss from './popular-elastic-tabs.css?raw'
import popularAiPromptEnhancerTsx from './popular-ai-prompt-enhancer.tsx?raw'
import popularAiPromptEnhancerCss from './popular-ai-prompt-enhancer.css?raw'
import popularExpandableBentoTileTsx from './popular-expandable-bento-tile.tsx?raw'
import popularExpandableBentoTileCss from './popular-expandable-bento-tile.css?raw'
import popularLivePulseFeedTsx from './popular-live-pulse-feed.tsx?raw'
import popularLivePulseFeedCss from './popular-live-pulse-feed.css?raw'
import popularAiModelSelectorTsx from './popular-ai-model-selector.tsx?raw'
import popularAiModelSelectorCss from './popular-ai-model-selector.css?raw'

export { wave4PopularMetadata, type Wave4PopularMeta } from './metadata'

export type Wave4PopularComponent = { id: string; Demo: FC; codeSnippet: string }

const snippet = (id: string, tsx: string, css: string) =>
  `// ${id}.tsx\n${tsx.trim()}\n\n/* ${id}.css */\n${css.trim()}\n`

export const wave4PopularComponents: Record<string, Wave4PopularComponent> = {
  'popular-aurora-banner': {
    id: 'popular-aurora-banner',
    Demo: PopularAuroraBannerDemo,
    codeSnippet: snippet('popular-aurora-banner', popularAuroraBannerTsx, popularAuroraBannerCss)
  },
  'popular-flip-words-hero': {
    id: 'popular-flip-words-hero',
    Demo: PopularFlipWordsHeroDemo,
    codeSnippet: snippet('popular-flip-words-hero', popularFlipWordsHeroTsx, popularFlipWordsHeroCss)
  },
  'popular-spotlight-pricing-card': {
    id: 'popular-spotlight-pricing-card',
    Demo: PopularSpotlightPricingCardDemo,
    codeSnippet: snippet('popular-spotlight-pricing-card', popularSpotlightPricingCardTsx, popularSpotlightPricingCardCss)
  },
  'popular-elastic-tabs': {
    id: 'popular-elastic-tabs',
    Demo: PopularElasticTabsDemo,
    codeSnippet: snippet('popular-elastic-tabs', popularElasticTabsTsx, popularElasticTabsCss)
  },
  'popular-ai-prompt-enhancer': {
    id: 'popular-ai-prompt-enhancer',
    Demo: PopularAiPromptEnhancerDemo,
    codeSnippet: snippet('popular-ai-prompt-enhancer', popularAiPromptEnhancerTsx, popularAiPromptEnhancerCss)
  },
  'popular-expandable-bento-tile': {
    id: 'popular-expandable-bento-tile',
    Demo: PopularExpandableBentoTileDemo,
    codeSnippet: snippet('popular-expandable-bento-tile', popularExpandableBentoTileTsx, popularExpandableBentoTileCss)
  },
  'popular-live-pulse-feed': {
    id: 'popular-live-pulse-feed',
    Demo: PopularLivePulseFeedDemo,
    codeSnippet: snippet('popular-live-pulse-feed', popularLivePulseFeedTsx, popularLivePulseFeedCss)
  },
  'popular-ai-model-selector': {
    id: 'popular-ai-model-selector',
    Demo: PopularAiModelSelectorDemo,
    codeSnippet: snippet('popular-ai-model-selector', popularAiModelSelectorTsx, popularAiModelSelectorCss)
  }
}
