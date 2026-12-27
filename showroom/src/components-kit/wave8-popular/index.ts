// 八期热门动效与 AI 组件映射表。codeSnippet 直接取自源码（组件 + 样式），复制内容与展示内容不会脱节。
import type { FC } from 'react'
import { PopularMagneticCursorCardsDemo } from './popular-magnetic-cursor-cards'
import { PopularScrollStoryStepperDemo } from './popular-scroll-story-stepper'
import { PopularChromaticBorderCtaDemo } from './popular-chromatic-border-cta'
import { PopularAiStructuredOutputCardDemo } from './popular-ai-structured-output-card'
import { PopularKineticCounterOdometerDemo } from './popular-kinetic-counter-odometer'
import { PopularSpotlightFeatureMatrixDemo } from './popular-spotlight-feature-matrix'
import { PopularAiSourceGroundingBarDemo } from './popular-ai-source-grounding-bar'
import { PopularDockFloatingToolbarDemo } from './popular-dock-floating-toolbar'
import popularMagneticCursorCardsTsx from './popular-magnetic-cursor-cards.tsx?raw'
import popularMagneticCursorCardsCss from './popular-magnetic-cursor-cards.css?raw'
import popularScrollStoryStepperTsx from './popular-scroll-story-stepper.tsx?raw'
import popularScrollStoryStepperCss from './popular-scroll-story-stepper.css?raw'
import popularChromaticBorderCtaTsx from './popular-chromatic-border-cta.tsx?raw'
import popularChromaticBorderCtaCss from './popular-chromatic-border-cta.css?raw'
import popularAiStructuredOutputCardTsx from './popular-ai-structured-output-card.tsx?raw'
import popularAiStructuredOutputCardCss from './popular-ai-structured-output-card.css?raw'
import popularKineticCounterOdometerTsx from './popular-kinetic-counter-odometer.tsx?raw'
import popularKineticCounterOdometerCss from './popular-kinetic-counter-odometer.css?raw'
import popularSpotlightFeatureMatrixTsx from './popular-spotlight-feature-matrix.tsx?raw'
import popularSpotlightFeatureMatrixCss from './popular-spotlight-feature-matrix.css?raw'
import popularAiSourceGroundingBarTsx from './popular-ai-source-grounding-bar.tsx?raw'
import popularAiSourceGroundingBarCss from './popular-ai-source-grounding-bar.css?raw'
import popularDockFloatingToolbarTsx from './popular-dock-floating-toolbar.tsx?raw'
import popularDockFloatingToolbarCss from './popular-dock-floating-toolbar.css?raw'

export { wave8PopularMetadata, type Wave8PopularMeta } from './metadata'

export type Wave8PopularComponent = { id: string; Demo: FC; codeSnippet: string }

const snippet = (id: string, tsx: string, css: string) =>
  `// ${id}.tsx\n${tsx.trim()}\n\n/* ${id}.css */\n${css.trim()}\n`

export const wave8PopularComponents: Record<string, Wave8PopularComponent> = {
  'popular-magnetic-cursor-cards': {
    id: 'popular-magnetic-cursor-cards',
    Demo: PopularMagneticCursorCardsDemo,
    codeSnippet: snippet('popular-magnetic-cursor-cards', popularMagneticCursorCardsTsx, popularMagneticCursorCardsCss)
  },
  'popular-scroll-story-stepper': {
    id: 'popular-scroll-story-stepper',
    Demo: PopularScrollStoryStepperDemo,
    codeSnippet: snippet('popular-scroll-story-stepper', popularScrollStoryStepperTsx, popularScrollStoryStepperCss)
  },
  'popular-chromatic-border-cta': {
    id: 'popular-chromatic-border-cta',
    Demo: PopularChromaticBorderCtaDemo,
    codeSnippet: snippet('popular-chromatic-border-cta', popularChromaticBorderCtaTsx, popularChromaticBorderCtaCss)
  },
  'popular-ai-structured-output-card': {
    id: 'popular-ai-structured-output-card',
    Demo: PopularAiStructuredOutputCardDemo,
    codeSnippet: snippet('popular-ai-structured-output-card', popularAiStructuredOutputCardTsx, popularAiStructuredOutputCardCss)
  },
  'popular-kinetic-counter-odometer': {
    id: 'popular-kinetic-counter-odometer',
    Demo: PopularKineticCounterOdometerDemo,
    codeSnippet: snippet('popular-kinetic-counter-odometer', popularKineticCounterOdometerTsx, popularKineticCounterOdometerCss)
  },
  'popular-spotlight-feature-matrix': {
    id: 'popular-spotlight-feature-matrix',
    Demo: PopularSpotlightFeatureMatrixDemo,
    codeSnippet: snippet('popular-spotlight-feature-matrix', popularSpotlightFeatureMatrixTsx, popularSpotlightFeatureMatrixCss)
  },
  'popular-ai-source-grounding-bar': {
    id: 'popular-ai-source-grounding-bar',
    Demo: PopularAiSourceGroundingBarDemo,
    codeSnippet: snippet('popular-ai-source-grounding-bar', popularAiSourceGroundingBarTsx, popularAiSourceGroundingBarCss)
  },
  'popular-dock-floating-toolbar': {
    id: 'popular-dock-floating-toolbar',
    Demo: PopularDockFloatingToolbarDemo,
    codeSnippet: snippet('popular-dock-floating-toolbar', popularDockFloatingToolbarTsx, popularDockFloatingToolbarCss)
  }
}
