// 六期 8 个高频业务整页区块的统一映射表，键与 wave6BlockMetadata 的 ID 一一对应。
// 每个区块是只依赖 react、lucide-react 与 Hub 主题映射（templates/theme.css）的单文件，
// codeSnippet 直接取自源码，复制到下游即可运行，也不会与预览漂移。
import type { FC } from 'react'
import { AiKnowledgeBaseRag } from './ai-knowledge-base-rag'
import aiKnowledgeBaseRagSource from './ai-knowledge-base-rag.tsx?raw'
import { FeatureFlagsConsole } from './feature-flags-console'
import featureFlagsConsoleSource from './feature-flags-console.tsx?raw'
import { IncidentStatusPage } from './incident-status-page'
import incidentStatusPageSource from './incident-status-page.tsx?raw'
import { InvoiceEditorPreview } from './invoice-editor-preview'
import invoiceEditorPreviewSource from './invoice-editor-preview.tsx?raw'
import { MarketplacePluginGrid } from './marketplace-plugin-grid'
import marketplacePluginGridSource from './marketplace-plugin-grid.tsx?raw'
import { MultiStepSurveyForm } from './multi-step-survey-form'
import multiStepSurveyFormSource from './multi-step-survey-form.tsx?raw'
import { RecruitmentAtsPipeline } from './recruitment-ats-pipeline'
import recruitmentAtsPipelineSource from './recruitment-ats-pipeline.tsx?raw'
import { WebhookEventsDebugger } from './webhook-events-debugger'
import webhookEventsDebuggerSource from './webhook-events-debugger.tsx?raw'

export { wave6BlockMetadata, type Wave6BlockMetadata } from './metadata'
export type Wave6Block = { id: string; Demo: FC; codeSnippet: string }

const blocks: Wave6Block[] = [
  { id: 'block-incident-status-page', Demo: IncidentStatusPage, codeSnippet: incidentStatusPageSource },
  { id: 'block-marketplace-plugin-grid', Demo: MarketplacePluginGrid, codeSnippet: marketplacePluginGridSource },
  { id: 'block-feature-flags-console', Demo: FeatureFlagsConsole, codeSnippet: featureFlagsConsoleSource },
  { id: 'block-webhook-events-debugger', Demo: WebhookEventsDebugger, codeSnippet: webhookEventsDebuggerSource },
  { id: 'block-multi-step-survey-form', Demo: MultiStepSurveyForm, codeSnippet: multiStepSurveyFormSource },
  { id: 'block-recruitment-ats-pipeline', Demo: RecruitmentAtsPipeline, codeSnippet: recruitmentAtsPipelineSource },
  { id: 'block-invoice-editor-preview', Demo: InvoiceEditorPreview, codeSnippet: invoiceEditorPreviewSource },
  { id: 'block-ai-knowledge-base-rag', Demo: AiKnowledgeBaseRag, codeSnippet: aiKnowledgeBaseRagSource }
]

export const wave6BlockComponents: Record<string, Wave6Block> = Object.fromEntries(blocks.map(b => [b.id, b]))
