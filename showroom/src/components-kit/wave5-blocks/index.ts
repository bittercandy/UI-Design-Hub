// 五期 8 个高频业务整页区块的统一映射表，键与 wave5BlockMetadata 的 ID 一一对应。
// 每个区块是只依赖 react、lucide-react 与 Hub 主题映射（templates/theme.css）的单文件，
// codeSnippet 直接取自源码，复制到下游即可运行，也不会与预览漂移。
import type { FC } from 'react'
import { AiEvalBenchmarkBoard } from './ai-eval-benchmark-board'
import aiEvalBenchmarkBoardSource from './ai-eval-benchmark-board.tsx?raw'
import { CourseLearningPlayer } from './course-learning-player'
import courseLearningPlayerSource from './course-learning-player.tsx?raw'
import { CrmDealDetailPanel } from './crm-deal-detail-panel'
import crmDealDetailPanelSource from './crm-deal-detail-panel.tsx?raw'
import { DataImportMapper } from './data-import-mapper'
import dataImportMapperSource from './data-import-mapper.tsx?raw'
import { DeploymentPipelineConsole } from './deployment-pipeline-console'
import deploymentPipelineConsoleSource from './deployment-pipeline-console.tsx?raw'
import { DeveloperDocsHub } from './developer-docs-hub'
import developerDocsHubSource from './developer-docs-hub.tsx?raw'
import { EcommerceCartDrawerPage } from './ecommerce-cart-drawer-page'
import ecommerceCartDrawerPageSource from './ecommerce-cart-drawer-page.tsx?raw'
import { SocialCommunityFeed } from './social-community-feed'
import socialCommunityFeedSource from './social-community-feed.tsx?raw'

export { wave5BlockMetadata, type Wave5BlockMetadata } from './metadata'
export type Wave5Block = { id: string; Demo: FC; codeSnippet: string }

const blocks: Wave5Block[] = [
  { id: 'block-developer-docs-hub', Demo: DeveloperDocsHub, codeSnippet: developerDocsHubSource },
  { id: 'block-ecommerce-cart-drawer-page', Demo: EcommerceCartDrawerPage, codeSnippet: ecommerceCartDrawerPageSource },
  { id: 'block-social-community-feed', Demo: SocialCommunityFeed, codeSnippet: socialCommunityFeedSource },
  { id: 'block-course-learning-player', Demo: CourseLearningPlayer, codeSnippet: courseLearningPlayerSource },
  { id: 'block-deployment-pipeline-console', Demo: DeploymentPipelineConsole, codeSnippet: deploymentPipelineConsoleSource },
  { id: 'block-crm-deal-detail-panel', Demo: CrmDealDetailPanel, codeSnippet: crmDealDetailPanelSource },
  { id: 'block-data-import-mapper', Demo: DataImportMapper, codeSnippet: dataImportMapperSource },
  { id: 'block-ai-eval-benchmark-board', Demo: AiEvalBenchmarkBoard, codeSnippet: aiEvalBenchmarkBoardSource }
]

export const wave5BlockComponents: Record<string, Wave5Block> = Object.fromEntries(blocks.map(b => [b.id, b]))
