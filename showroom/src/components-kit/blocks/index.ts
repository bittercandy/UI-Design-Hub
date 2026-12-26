// 8 个页面区块的统一映射表，键与 registry/components-registry.json 的 page-block ID 一一对应。
// 每个区块是只依赖 react、lucide-react 与 Hub 主题映射（templates/theme.css）的单文件，
// codeSnippet 直接取自源码，复制到下游即可运行，也不会与预览漂移。
import type { FC } from 'react'
import { AiComposer } from './ai-composer'
import aiComposerSource from './ai-composer.tsx?raw'
import { AppShell } from './app-shell'
import appShellSource from './app-shell.tsx?raw'
import { AuthCard } from './auth-card'
import authCardSource from './auth-card.tsx?raw'
import { DashboardKpi } from './dashboard-kpi'
import dashboardKpiSource from './dashboard-kpi.tsx?raw'
import { EmptyError } from './empty-error'
import emptyErrorSource from './empty-error.tsx?raw'
import { FeatureBento } from './feature-bento'
import featureBentoSource from './feature-bento.tsx?raw'
import { HeroCta } from './hero-cta'
import heroCtaSource from './hero-cta.tsx?raw'
import { PricingTiers } from './pricing-tiers'
import pricingTiersSource from './pricing-tiers.tsx?raw'

export type PageBlock = { id: string; Demo: FC; codeSnippet: string }

const blocks: PageBlock[] = [
  { id: 'block-hero-cta', Demo: HeroCta, codeSnippet: heroCtaSource },
  { id: 'block-feature-bento', Demo: FeatureBento, codeSnippet: featureBentoSource },
  { id: 'block-pricing-tiers', Demo: PricingTiers, codeSnippet: pricingTiersSource },
  { id: 'block-auth-card', Demo: AuthCard, codeSnippet: authCardSource },
  { id: 'block-app-shell', Demo: AppShell, codeSnippet: appShellSource },
  { id: 'block-dashboard-kpi', Demo: DashboardKpi, codeSnippet: dashboardKpiSource },
  { id: 'block-empty-error', Demo: EmptyError, codeSnippet: emptyErrorSource },
  { id: 'block-ai-composer', Demo: AiComposer, codeSnippet: aiComposerSource }
]

export const pageBlockComponents: Record<string, PageBlock> = Object.fromEntries(blocks.map(b => [b.id, b]))
