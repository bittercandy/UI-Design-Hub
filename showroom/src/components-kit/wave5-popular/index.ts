// 五期热门动效与 AI 组件映射表。codeSnippet 直接取自源码（组件 + 样式），复制内容与展示内容不会脱节。
import type { FC } from 'react'
import { PopularParallaxTiltGalleryDemo } from './popular-parallax-tilt-gallery'
import { PopularCommandSpotlightChipDemo } from './popular-command-spotlight-chip'
import { PopularHolographicIdCardDemo } from './popular-holographic-id-card'
import { PopularTextRevealMaskDemo } from './popular-text-reveal-mask'
import { PopularAiReasoningAccordionDemo } from './popular-ai-reasoning-accordion'
import { PopularLiquidGlassPillNavDemo } from './popular-liquid-glass-pill-nav'
import { PopularConfettiMilestoneBadgeDemo } from './popular-confetti-milestone-badge'
import { PopularAiCanvasToolbarDemo } from './popular-ai-canvas-toolbar'
import popularParallaxTiltGalleryTsx from './popular-parallax-tilt-gallery.tsx?raw'
import popularParallaxTiltGalleryCss from './popular-parallax-tilt-gallery.css?raw'
import popularCommandSpotlightChipTsx from './popular-command-spotlight-chip.tsx?raw'
import popularCommandSpotlightChipCss from './popular-command-spotlight-chip.css?raw'
import popularHolographicIdCardTsx from './popular-holographic-id-card.tsx?raw'
import popularHolographicIdCardCss from './popular-holographic-id-card.css?raw'
import popularTextRevealMaskTsx from './popular-text-reveal-mask.tsx?raw'
import popularTextRevealMaskCss from './popular-text-reveal-mask.css?raw'
import popularAiReasoningAccordionTsx from './popular-ai-reasoning-accordion.tsx?raw'
import popularAiReasoningAccordionCss from './popular-ai-reasoning-accordion.css?raw'
import popularLiquidGlassPillNavTsx from './popular-liquid-glass-pill-nav.tsx?raw'
import popularLiquidGlassPillNavCss from './popular-liquid-glass-pill-nav.css?raw'
import popularConfettiMilestoneBadgeTsx from './popular-confetti-milestone-badge.tsx?raw'
import popularConfettiMilestoneBadgeCss from './popular-confetti-milestone-badge.css?raw'
import popularAiCanvasToolbarTsx from './popular-ai-canvas-toolbar.tsx?raw'
import popularAiCanvasToolbarCss from './popular-ai-canvas-toolbar.css?raw'

export { wave5PopularMetadata, type Wave5PopularMeta } from './metadata'

export type Wave5PopularComponent = { id: string; Demo: FC; codeSnippet: string }

const snippet = (id: string, tsx: string, css: string) =>
  `// ${id}.tsx\n${tsx.trim()}\n\n/* ${id}.css */\n${css.trim()}\n`

export const wave5PopularComponents: Record<string, Wave5PopularComponent> = {
  'popular-parallax-tilt-gallery': {
    id: 'popular-parallax-tilt-gallery',
    Demo: PopularParallaxTiltGalleryDemo,
    codeSnippet: snippet('popular-parallax-tilt-gallery', popularParallaxTiltGalleryTsx, popularParallaxTiltGalleryCss)
  },
  'popular-command-spotlight-chip': {
    id: 'popular-command-spotlight-chip',
    Demo: PopularCommandSpotlightChipDemo,
    codeSnippet: snippet('popular-command-spotlight-chip', popularCommandSpotlightChipTsx, popularCommandSpotlightChipCss)
  },
  'popular-holographic-id-card': {
    id: 'popular-holographic-id-card',
    Demo: PopularHolographicIdCardDemo,
    codeSnippet: snippet('popular-holographic-id-card', popularHolographicIdCardTsx, popularHolographicIdCardCss)
  },
  'popular-text-reveal-mask': {
    id: 'popular-text-reveal-mask',
    Demo: PopularTextRevealMaskDemo,
    codeSnippet: snippet('popular-text-reveal-mask', popularTextRevealMaskTsx, popularTextRevealMaskCss)
  },
  'popular-ai-reasoning-accordion': {
    id: 'popular-ai-reasoning-accordion',
    Demo: PopularAiReasoningAccordionDemo,
    codeSnippet: snippet('popular-ai-reasoning-accordion', popularAiReasoningAccordionTsx, popularAiReasoningAccordionCss)
  },
  'popular-liquid-glass-pill-nav': {
    id: 'popular-liquid-glass-pill-nav',
    Demo: PopularLiquidGlassPillNavDemo,
    codeSnippet: snippet('popular-liquid-glass-pill-nav', popularLiquidGlassPillNavTsx, popularLiquidGlassPillNavCss)
  },
  'popular-confetti-milestone-badge': {
    id: 'popular-confetti-milestone-badge',
    Demo: PopularConfettiMilestoneBadgeDemo,
    codeSnippet: snippet('popular-confetti-milestone-badge', popularConfettiMilestoneBadgeTsx, popularConfettiMilestoneBadgeCss)
  },
  'popular-ai-canvas-toolbar': {
    id: 'popular-ai-canvas-toolbar',
    Demo: PopularAiCanvasToolbarDemo,
    codeSnippet: snippet('popular-ai-canvas-toolbar', popularAiCanvasToolbarTsx, popularAiCanvasToolbarCss)
  }
}
