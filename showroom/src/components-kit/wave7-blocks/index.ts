// 七期 8 个高频业务整页区块的统一映射表，键与 wave7BlockMetadata 的 ID 一一对应。
// 每个区块是只依赖 react、lucide-react 与 Hub 主题映射（templates/theme.css）的单文件，
// codeSnippet 直接取自源码，复制到下游即可运行，也不会与预览漂移。
import type { FC } from 'react'
import { AiPromptLibraryGallery } from './ai-prompt-library-gallery'
import aiPromptLibraryGallerySource from './ai-prompt-library-gallery.tsx?raw'
import { AnalyticsCohortRetention } from './analytics-cohort-retention'
import analyticsCohortRetentionSource from './analytics-cohort-retention.tsx?raw'
import { DocsApiReferenceSplit } from './docs-api-reference-split'
import docsApiReferenceSplitSource from './docs-api-reference-split.tsx?raw'
import { EmailCampaignBuilder } from './email-campaign-builder'
import emailCampaignBuilderSource from './email-campaign-builder.tsx?raw'
import { FeedbackFeatureVoting } from './feedback-feature-voting'
import feedbackFeatureVotingSource from './feedback-feature-voting.tsx?raw'
import { OrderTrackingTimeline } from './order-tracking-timeline'
import orderTrackingTimelineSource from './order-tracking-timeline.tsx?raw'
import { SaasUsageQuotaPanel } from './saas-usage-quota-panel'
import saasUsageQuotaPanelSource from './saas-usage-quota-panel.tsx?raw'
import { TeamActivityAuditFeed } from './team-activity-audit-feed'
import teamActivityAuditFeedSource from './team-activity-audit-feed.tsx?raw'

export { wave7BlockMetadata, type Wave7BlockMetadata } from './metadata'
export type Wave7Block = { id: string; Demo: FC; codeSnippet: string }

const blocks: Wave7Block[] = [
  { id: 'block-analytics-cohort-retention', Demo: AnalyticsCohortRetention, codeSnippet: analyticsCohortRetentionSource },
  { id: 'block-email-campaign-builder', Demo: EmailCampaignBuilder, codeSnippet: emailCampaignBuilderSource },
  { id: 'block-order-tracking-timeline', Demo: OrderTrackingTimeline, codeSnippet: orderTrackingTimelineSource },
  { id: 'block-saas-usage-quota-panel', Demo: SaasUsageQuotaPanel, codeSnippet: saasUsageQuotaPanelSource },
  { id: 'block-docs-api-reference-split', Demo: DocsApiReferenceSplit, codeSnippet: docsApiReferenceSplitSource },
  { id: 'block-team-activity-audit-feed', Demo: TeamActivityAuditFeed, codeSnippet: teamActivityAuditFeedSource },
  { id: 'block-feedback-feature-voting', Demo: FeedbackFeatureVoting, codeSnippet: feedbackFeatureVotingSource },
  { id: 'block-ai-prompt-library-gallery', Demo: AiPromptLibraryGallery, codeSnippet: aiPromptLibraryGallerySource }
]

export const wave7BlockComponents: Record<string, Wave7Block> = Object.fromEntries(blocks.map(b => [b.id, b]))
