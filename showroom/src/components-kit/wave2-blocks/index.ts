// 二期 8 个页面区块的统一映射表，键与 wave2BlockMetadata 的 ID 一一对应。
// 每个区块是只依赖 react、lucide-react 与 Hub 主题映射（templates/theme.css）的单文件，
// codeSnippet 直接取自源码，复制到下游即可运行，也不会与预览漂移。
import type { FC } from 'react'
import { AiChatWorkspace } from './ai-chat-workspace'
import aiChatWorkspaceSource from './ai-chat-workspace.tsx?raw'
import { ChangelogTimeline } from './changelog-timeline'
import changelogTimelineSource from './changelog-timeline.tsx?raw'
import { CheckoutSummary } from './checkout-summary'
import checkoutSummarySource from './checkout-summary.tsx?raw'
import { FaqHelpCenter } from './faq-help-center'
import faqHelpCenterSource from './faq-help-center.tsx?raw'
import { KanbanBoard } from './kanban-board'
import kanbanBoardSource from './kanban-board.tsx?raw'
import { OnboardingWizard } from './onboarding-wizard'
import onboardingWizardSource from './onboarding-wizard.tsx?raw'
import { SettingsSplit } from './settings-split'
import settingsSplitSource from './settings-split.tsx?raw'
import { TestimonialWall } from './testimonial-wall'
import testimonialWallSource from './testimonial-wall.tsx?raw'

export { wave2BlockMetadata, type Wave2BlockMetadata } from './metadata'
export type Wave2Block = { id: string; Demo: FC; codeSnippet: string }

const blocks: Wave2Block[] = [
  { id: 'block-settings-split', Demo: SettingsSplit, codeSnippet: settingsSplitSource },
  { id: 'block-checkout-summary', Demo: CheckoutSummary, codeSnippet: checkoutSummarySource },
  { id: 'block-onboarding-wizard', Demo: OnboardingWizard, codeSnippet: onboardingWizardSource },
  { id: 'block-changelog-timeline', Demo: ChangelogTimeline, codeSnippet: changelogTimelineSource },
  { id: 'block-faq-help-center', Demo: FaqHelpCenter, codeSnippet: faqHelpCenterSource },
  { id: 'block-testimonial-wall', Demo: TestimonialWall, codeSnippet: testimonialWallSource },
  { id: 'block-kanban-board', Demo: KanbanBoard, codeSnippet: kanbanBoardSource },
  { id: 'block-ai-chat-workspace', Demo: AiChatWorkspace, codeSnippet: aiChatWorkspaceSource }
]

export const wave2BlockComponents: Record<string, Wave2Block> = Object.fromEntries(blocks.map(b => [b.id, b]))
