// 三期 8 个整页业务区块的统一映射表，键与 wave3BlockMetadata 的 ID 一一对应。
// 每个区块是只依赖 react、lucide-react 与 Hub 主题映射（templates/theme.css）的单文件，
// codeSnippet 直接取自源码，复制到下游即可运行，也不会与预览漂移。
import type { FC } from 'react'
import { ApiKeysAudit } from './api-keys-audit'
import apiKeysAuditSource from './api-keys-audit.tsx?raw'
import { BentoHeroShowcase } from './bento-hero-showcase'
import bentoHeroShowcaseSource from './bento-hero-showcase.tsx?raw'
import { BillingInvoices } from './billing-invoices'
import billingInvoicesSource from './billing-invoices.tsx?raw'
import { BlogEditorialReader } from './blog-editorial-reader'
import blogEditorialReaderSource from './blog-editorial-reader.tsx?raw'
import { CommandDashboardGrid } from './command-dashboard-grid'
import commandDashboardGridSource from './command-dashboard-grid.tsx?raw'
import { PricingComparisonMatrix } from './pricing-comparison-matrix'
import pricingComparisonMatrixSource from './pricing-comparison-matrix.tsx?raw'
import { ProductDetailGallery } from './product-detail-gallery'
import productDetailGallerySource from './product-detail-gallery.tsx?raw'
import { TeamMembersRbac } from './team-members-rbac'
import teamMembersRbacSource from './team-members-rbac.tsx?raw'

export { wave3BlockMetadata, type Wave3BlockMetadata } from './metadata'
export type Wave3Block = { id: string; Demo: FC; codeSnippet: string }

const blocks: Wave3Block[] = [
  { id: 'block-bento-hero-showcase', Demo: BentoHeroShowcase, codeSnippet: bentoHeroShowcaseSource },
  { id: 'block-pricing-comparison-matrix', Demo: PricingComparisonMatrix, codeSnippet: pricingComparisonMatrixSource },
  { id: 'block-team-members-rbac', Demo: TeamMembersRbac, codeSnippet: teamMembersRbacSource },
  { id: 'block-api-keys-audit', Demo: ApiKeysAudit, codeSnippet: apiKeysAuditSource },
  { id: 'block-billing-invoices', Demo: BillingInvoices, codeSnippet: billingInvoicesSource },
  { id: 'block-product-detail-gallery', Demo: ProductDetailGallery, codeSnippet: productDetailGallerySource },
  { id: 'block-blog-editorial-reader', Demo: BlogEditorialReader, codeSnippet: blogEditorialReaderSource },
  { id: 'block-command-dashboard-grid', Demo: CommandDashboardGrid, codeSnippet: commandDashboardGridSource }
]

export const wave3BlockComponents: Record<string, Wave3Block> = Object.fromEntries(blocks.map(b => [b.id, b]))
