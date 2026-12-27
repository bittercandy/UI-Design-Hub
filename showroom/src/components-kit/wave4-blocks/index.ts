// 四期 8 个现代 SaaS / AI / 协作整页业务区块的统一映射表，键与 wave4BlockMetadata 的 ID 一一对应。
// 每个区块是只依赖 react、lucide-react 与 Hub 主题映射（templates/theme.css）的单文件，
// codeSnippet 直接取自源码，复制到下游即可运行，也不会与预览漂移。
import type { FC } from 'react'
import { AiWorkflowBuilder } from './ai-workflow-builder'
import aiWorkflowBuilderSource from './ai-workflow-builder.tsx?raw'
import { AnalyticsFunnelReport } from './analytics-funnel-report'
import analyticsFunnelReportSource from './analytics-funnel-report.tsx?raw'
import { CalendarScheduleWeek } from './calendar-schedule-week'
import calendarScheduleWeekSource from './calendar-schedule-week.tsx?raw'
import { CustomerSupportInbox } from './customer-support-inbox'
import customerSupportInboxSource from './customer-support-inbox.tsx?raw'
import { FileManagerBrowser } from './file-manager-browser'
import fileManagerBrowserSource from './file-manager-browser.tsx?raw'
import { ProfileAccountSecurity } from './profile-account-security'
import profileAccountSecuritySource from './profile-account-security.tsx?raw'
import { ProjectRoadmapBoard } from './project-roadmap-board'
import projectRoadmapBoardSource from './project-roadmap-board.tsx?raw'
import { SaasIntegrationsHub } from './saas-integrations-hub'
import saasIntegrationsHubSource from './saas-integrations-hub.tsx?raw'

export { wave4BlockMetadata, type Wave4BlockMetadata } from './metadata'
export type Wave4Block = { id: string; Demo: FC; codeSnippet: string }

const blocks: Wave4Block[] = [
  { id: 'block-saas-integrations-hub', Demo: SaasIntegrationsHub, codeSnippet: saasIntegrationsHubSource },
  { id: 'block-analytics-funnel-report', Demo: AnalyticsFunnelReport, codeSnippet: analyticsFunnelReportSource },
  { id: 'block-project-roadmap-board', Demo: ProjectRoadmapBoard, codeSnippet: projectRoadmapBoardSource },
  { id: 'block-customer-support-inbox', Demo: CustomerSupportInbox, codeSnippet: customerSupportInboxSource },
  { id: 'block-file-manager-browser', Demo: FileManagerBrowser, codeSnippet: fileManagerBrowserSource },
  { id: 'block-calendar-schedule-week', Demo: CalendarScheduleWeek, codeSnippet: calendarScheduleWeekSource },
  { id: 'block-profile-account-security', Demo: ProfileAccountSecurity, codeSnippet: profileAccountSecuritySource },
  { id: 'block-ai-workflow-builder', Demo: AiWorkflowBuilder, codeSnippet: aiWorkflowBuilderSource }
]

export const wave4BlockComponents: Record<string, Wave4Block> = Object.fromEntries(blocks.map(b => [b.id, b]))
