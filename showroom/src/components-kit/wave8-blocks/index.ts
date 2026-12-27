// 八期 8 个高频业务整页区块的统一映射表，键与 wave8BlockMetadata 的 ID 一一对应。
// 每个区块是只依赖 react、lucide-react 与 Hub 主题映射（templates/theme.css）的单文件，
// codeSnippet 直接取自源码，复制到下游即可运行，也不会与预览漂移。
import type { FC } from 'react'
import { AiAgentPlaygroundSplit } from './ai-agent-playground-split'
import aiAgentPlaygroundSplitSource from './ai-agent-playground-split.tsx?raw'
import { DataExportScheduler } from './data-export-scheduler'
import dataExportSchedulerSource from './data-export-scheduler.tsx?raw'
import { DesignTokensInspector } from './design-tokens-inspector'
import designTokensInspectorSource from './design-tokens-inspector.tsx?raw'
import { HelpCenterTicketForm } from './help-center-ticket-form'
import helpCenterTicketFormSource from './help-center-ticket-form.tsx?raw'
import { ObservabilityTracesPanel } from './observability-traces-panel'
import observabilityTracesPanelSource from './observability-traces-panel.tsx?raw'
import { OrgSsoSecuritySettings } from './org-sso-security-settings'
import orgSsoSecuritySettingsSource from './org-sso-security-settings.tsx?raw'
import { ReleaseNotesChangelog } from './release-notes-changelog'
import releaseNotesChangelogSource from './release-notes-changelog.tsx?raw'
import { SubscriptionUpgradeFlow } from './subscription-upgrade-flow'
import subscriptionUpgradeFlowSource from './subscription-upgrade-flow.tsx?raw'

export { wave8BlockMetadata, type Wave8BlockMetadata } from './metadata'
export type Wave8Block = { id: string; Demo: FC; codeSnippet: string }

const blocks: Wave8Block[] = [
  { id: 'block-observability-traces-panel', Demo: ObservabilityTracesPanel, codeSnippet: observabilityTracesPanelSource },
  { id: 'block-subscription-upgrade-flow', Demo: SubscriptionUpgradeFlow, codeSnippet: subscriptionUpgradeFlowSource },
  { id: 'block-release-notes-changelog', Demo: ReleaseNotesChangelog, codeSnippet: releaseNotesChangelogSource },
  { id: 'block-help-center-ticket-form', Demo: HelpCenterTicketForm, codeSnippet: helpCenterTicketFormSource },
  { id: 'block-design-tokens-inspector', Demo: DesignTokensInspector, codeSnippet: designTokensInspectorSource },
  { id: 'block-org-sso-security-settings', Demo: OrgSsoSecuritySettings, codeSnippet: orgSsoSecuritySettingsSource },
  { id: 'block-data-export-scheduler', Demo: DataExportScheduler, codeSnippet: dataExportSchedulerSource },
  { id: 'block-ai-agent-playground-split', Demo: AiAgentPlaygroundSplit, codeSnippet: aiAgentPlaygroundSplitSource }
]

export const wave8BlockComponents: Record<string, Wave8Block> = Object.fromEntries(blocks.map(b => [b.id, b]))
