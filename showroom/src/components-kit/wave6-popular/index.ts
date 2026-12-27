// 六期热门动效与 AI 组件映射表。codeSnippet 直接取自源码（组件 + 样式），复制内容与展示内容不会脱节。
import type { FC } from 'react'
import { PopularScrollVelocityStripDemo } from './popular-scroll-velocity-strip'
import { PopularMagneticDockTabsDemo } from './popular-magnetic-dock-tabs'
import { PopularGlassPrismCardDemo } from './popular-glass-prism-card'
import { PopularAiVoiceWaveformDemo } from './popular-ai-voice-waveform'
import { PopularSpringNumberCounterDemo } from './popular-spring-number-counter'
import { PopularSpotlightCommandHeroDemo } from './popular-spotlight-command-hero'
import { PopularAiDiffSuggestionCardDemo } from './popular-ai-diff-suggestion-card'
import { PopularFloatingReactionBarDemo } from './popular-floating-reaction-bar'
import popularScrollVelocityStripTsx from './popular-scroll-velocity-strip.tsx?raw'
import popularScrollVelocityStripCss from './popular-scroll-velocity-strip.css?raw'
import popularMagneticDockTabsTsx from './popular-magnetic-dock-tabs.tsx?raw'
import popularMagneticDockTabsCss from './popular-magnetic-dock-tabs.css?raw'
import popularGlassPrismCardTsx from './popular-glass-prism-card.tsx?raw'
import popularGlassPrismCardCss from './popular-glass-prism-card.css?raw'
import popularAiVoiceWaveformTsx from './popular-ai-voice-waveform.tsx?raw'
import popularAiVoiceWaveformCss from './popular-ai-voice-waveform.css?raw'
import popularSpringNumberCounterTsx from './popular-spring-number-counter.tsx?raw'
import popularSpringNumberCounterCss from './popular-spring-number-counter.css?raw'
import popularSpotlightCommandHeroTsx from './popular-spotlight-command-hero.tsx?raw'
import popularSpotlightCommandHeroCss from './popular-spotlight-command-hero.css?raw'
import popularAiDiffSuggestionCardTsx from './popular-ai-diff-suggestion-card.tsx?raw'
import popularAiDiffSuggestionCardCss from './popular-ai-diff-suggestion-card.css?raw'
import popularFloatingReactionBarTsx from './popular-floating-reaction-bar.tsx?raw'
import popularFloatingReactionBarCss from './popular-floating-reaction-bar.css?raw'

export { wave6PopularMetadata, type Wave6PopularMeta } from './metadata'

export type Wave6PopularComponent = { id: string; Demo: FC; codeSnippet: string }

const snippet = (id: string, tsx: string, css: string) =>
  `// ${id}.tsx\n${tsx.trim()}\n\n/* ${id}.css */\n${css.trim()}\n`

export const wave6PopularComponents: Record<string, Wave6PopularComponent> = {
  'popular-scroll-velocity-strip': {
    id: 'popular-scroll-velocity-strip',
    Demo: PopularScrollVelocityStripDemo,
    codeSnippet: snippet('popular-scroll-velocity-strip', popularScrollVelocityStripTsx, popularScrollVelocityStripCss)
  },
  'popular-magnetic-dock-tabs': {
    id: 'popular-magnetic-dock-tabs',
    Demo: PopularMagneticDockTabsDemo,
    codeSnippet: snippet('popular-magnetic-dock-tabs', popularMagneticDockTabsTsx, popularMagneticDockTabsCss)
  },
  'popular-glass-prism-card': {
    id: 'popular-glass-prism-card',
    Demo: PopularGlassPrismCardDemo,
    codeSnippet: snippet('popular-glass-prism-card', popularGlassPrismCardTsx, popularGlassPrismCardCss)
  },
  'popular-ai-voice-waveform': {
    id: 'popular-ai-voice-waveform',
    Demo: PopularAiVoiceWaveformDemo,
    codeSnippet: snippet('popular-ai-voice-waveform', popularAiVoiceWaveformTsx, popularAiVoiceWaveformCss)
  },
  'popular-spring-number-counter': {
    id: 'popular-spring-number-counter',
    Demo: PopularSpringNumberCounterDemo,
    codeSnippet: snippet('popular-spring-number-counter', popularSpringNumberCounterTsx, popularSpringNumberCounterCss)
  },
  'popular-spotlight-command-hero': {
    id: 'popular-spotlight-command-hero',
    Demo: PopularSpotlightCommandHeroDemo,
    codeSnippet: snippet('popular-spotlight-command-hero', popularSpotlightCommandHeroTsx, popularSpotlightCommandHeroCss)
  },
  'popular-ai-diff-suggestion-card': {
    id: 'popular-ai-diff-suggestion-card',
    Demo: PopularAiDiffSuggestionCardDemo,
    codeSnippet: snippet('popular-ai-diff-suggestion-card', popularAiDiffSuggestionCardTsx, popularAiDiffSuggestionCardCss)
  },
  'popular-floating-reaction-bar': {
    id: 'popular-floating-reaction-bar',
    Demo: PopularFloatingReactionBarDemo,
    codeSnippet: snippet('popular-floating-reaction-bar', popularFloatingReactionBarTsx, popularFloatingReactionBarCss)
  }
}
