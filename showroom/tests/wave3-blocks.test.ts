import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import registry from '../../registry/components-registry.json'
import tokenRegistry from '../../registry/token-registry.json'
import schema from '../../schemas/components-registry.v1.schema.json'
import { wave3BlockComponents, wave3BlockMetadata } from '../src/components-kit/wave3-blocks'
import {
  ApiKeysAudit,
  apiKeysReducer,
  filterAuditLogs,
  initialApiKeysState,
  maskSecret,
  type ApiKeysAction,
  type ApiKeysState
} from '../src/components-kit/wave3-blocks/api-keys-audit'
import {
  BentoHeroShowcase,
  heroReducer,
  initialHeroState,
  type HeroAction,
  type HeroState
} from '../src/components-kit/wave3-blocks/bento-hero-showcase'
import {
  BillingInvoices,
  billingReducer,
  filterInvoices,
  initialBillingState,
  INVOICES,
  QUOTAS,
  usagePercent,
  type BillingAction,
  type BillingState
} from '../src/components-kit/wave3-blocks/billing-invoices'
import {
  ARTICLE_SECTIONS,
  BlogEditorialReader,
  initialReaderState,
  readerReducer,
  readingProgress,
  type ReaderAction,
  type ReaderState
} from '../src/components-kit/wave3-blocks/blog-editorial-reader'
import {
  CommandDashboardGrid,
  dashboardReducer,
  filterActivities,
  initialDashboardState,
  KPI_BY_RANGE,
  type DashboardAction,
  type DashboardState
} from '../src/components-kit/wave3-blocks/command-dashboard-grid'
import {
  annualSavings,
  filterFeatureGroups,
  initialPricingState,
  PLANS,
  PricingComparisonMatrix,
  pricingReducer,
  unitPrice,
  type PricingAction,
  type PricingState
} from '../src/components-kit/wave3-blocks/pricing-comparison-matrix'
import {
  GALLERY_IMAGES,
  initialProductState,
  ProductDetailGallery,
  productReducer,
  stockLabel,
  type ProductAction,
  type ProductState
} from '../src/components-kit/wave3-blocks/product-detail-gallery'
import {
  countOwners,
  filterMembers,
  initialTeamState,
  TeamMembersRbac,
  teamReducer,
  type TeamAction,
  type TeamState
} from '../src/components-kit/wave3-blocks/team-members-rbac'

const ids = [
  'block-bento-hero-showcase',
  'block-pricing-comparison-matrix',
  'block-team-members-rbac',
  'block-api-keys-audit',
  'block-billing-invoices',
  'block-product-detail-gallery',
  'block-blog-editorial-reader',
  'block-command-dashboard-grid'
]

const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave3-blocks'
const html = <P extends object>(c: ComponentType<P>, props?: P) => renderToStaticMarkup(createElement(c, props as P))
const text = (markup: string) => markup.replace(/<[^>]+>/g, '')
const count = (markup: string, pattern: RegExp) => [...markup.matchAll(pattern)].length
const MAIN = /<main\b|role=["'{]+main\b/i

const runHero = (actions: HeroAction[], from: HeroState = initialHeroState) => actions.reduce(heroReducer, from)
const runPricing = (actions: PricingAction[], from: PricingState = initialPricingState) => actions.reduce(pricingReducer, from)
const runTeam = (actions: TeamAction[], from: TeamState = initialTeamState) => actions.reduce(teamReducer, from)
const runKeys = (actions: ApiKeysAction[], from: ApiKeysState = initialApiKeysState) => actions.reduce(apiKeysReducer, from)
const runBilling = (actions: BillingAction[], from: BillingState = initialBillingState) => actions.reduce(billingReducer, from)
const runProduct = (actions: ProductAction[], from: ProductState = initialProductState) => actions.reduce(productReducer, from)
const runReader = (actions: ReaderAction[], from: ReaderState = initialReaderState) => actions.reduce(readerReducer, from)
const runDash = (actions: DashboardAction[], from: DashboardState = initialDashboardState) => actions.reduce(dashboardReducer, from)

const states: Record<string, string[]> = {
  'block-bento-hero-showcase': [
    html(BentoHeroShowcase, { defaultState: runHero([{ type: 'mode', value: 'release' }, { type: 'toggle-arch' }, { type: 'run-check' }]) }),
    html(BentoHeroShowcase, { defaultState: runHero([{ type: 'toggle-sandbox' }, { type: 'mode', value: 'review' }]) })
  ],
  'block-pricing-comparison-matrix': [
    html(PricingComparisonMatrix, { defaultState: runPricing([{ type: 'cycle', value: 'monthly' }, { type: 'select', value: 'enterprise' }]) }),
    html(PricingComparisonMatrix, { defaultState: runPricing([{ type: 'toggle-diff' }]) })
  ],
  'block-team-members-rbac': [
    html(TeamMembersRbac, { defaultState: runTeam([{ type: 'toggle-invite' }, { type: 'submit-invite' }]) }),
    html(TeamMembersRbac, { defaultState: runTeam([{ type: 'query', value: '不存在的人' }]) })
  ],
  'block-api-keys-audit': [
    html(ApiKeysAudit, { defaultState: runKeys([{ type: 'toggle-create' }, { type: 'create' }]) }),
    html(ApiKeysAudit, { defaultState: runKeys([{ type: 'toggle-reveal', id: 'key-1' }, { type: 'revoke', id: 'key-3' }, { type: 'audit-filter', value: 'error' }]) })
  ],
  'block-billing-invoices': [
    html(BillingInvoices, { defaultState: runBilling([{ type: 'toggle-renew' }, { type: 'set-payment', id: 'pm-bank' }, { type: 'download', id: 'INV-2026-1201' }]) }),
    html(BillingInvoices, { defaultState: runBilling([{ type: 'query', value: 'NO-MATCH' }]) })
  ],
  'block-product-detail-gallery': [
    html(ProductDetailGallery, { defaultState: runProduct([{ type: 'image', index: 2 }, { type: 'edition', value: 'clamp' }, { type: 'add-to-bag' }]) }),
    html(ProductDetailGallery, { defaultState: runProduct([{ type: 'edition', value: 'wireless' }, { type: 'toggle-save' }]) })
  ],
  'block-blog-editorial-reader': [
    html(BlogEditorialReader, { defaultState: runReader([{ type: 'section', id: 'hierarchy-first' }, { type: 'font-scale', value: 'lg' }, { type: 'toggle-bookmark' }]) }),
    html(BlogEditorialReader, { defaultState: runReader([{ type: 'section', id: 'verification' }]) })
  ],
  'block-command-dashboard-grid': [
    html(CommandDashboardGrid, { defaultState: runDash([{ type: 'range', value: 'today' }, { type: 'add-todo' }]) }),
    html(CommandDashboardGrid, { defaultState: runDash([{ type: 'activity-filter', value: 'alert' }, { type: 'clear-done' }]) })
  ]
}

const renders = (id: string) => [html(wave3BlockComponents[id].Demo), ...states[id]]

describe('Wave 3 导出契约', () => {
  it('8 个区块与 8 条 metadata 的 ID、顺序完全一致，且不与注册表重名', () => {
    expect(Object.keys(wave3BlockComponents)).toEqual(ids)
    expect(wave3BlockMetadata.map(m => m.id)).toEqual(ids)
    const others = registry.items.filter(i => !(i.category === 'page-block' && ids.includes(i.id))).map(i => i.id)
    expect(others.filter(i => ids.includes(i))).toEqual([])
  })

  it.each(ids)('%s：条目完整，零参与多态均可正常 SSR 渲染', id => {
    const entry = wave3BlockComponents[id]
    expect(Object.keys(entry).sort()).toEqual(['Demo', 'codeSnippet', 'id'])
    expect(entry.id).toBe(id)
    for (const out of renders(id)) {
      expect(out).toMatch(/^<section [^>]*aria-labelledby=/)
      expect(out).toMatch(/<h2/)
      expect(out).not.toMatch(/NaN|\[object Object\]|undefined/)
    }
  })

  it.each(ids)('%s：codeSnippet 源自真实文件，仅依赖 react 与 lucide-react', id => {
    const { codeSnippet, Demo } = wave3BlockComponents[id]
    const imports = [...codeSnippet.matchAll(/from '([^']+)'/g)].map(m => m[1])
    expect(imports.length).toBeGreaterThan(0)
    expect(imports.filter(i => i !== 'react' && i !== 'lucide-react')).toEqual([])
    expect(codeSnippet).toContain(`export function ${Demo.name}(`)
  })
})

describe('Wave 3 metadata 契约', () => {
  const rule = schema.properties.items.items
  const tokens = new Map(tokenRegistry.tokens.map(t => [t.path, t.css]))
  const presets = readdirSync(resolve(root, 'presets')).map(f => f.replace('.preset.json', '')).sort()

  it.each(ids)('%s：字段齐全，符合 v1 schema 且覆盖全部 20 套预设', id => {
    const { showpiece, ...item } = wave3BlockMetadata.find(m => m.id === id)!
    expect(showpiece).toBe(false)
    expect(Object.keys(item).sort()).toEqual([...rule.required].sort())
    expect(item).toMatchObject({ kind: 'block', category: 'page-block', tier: 'standard' })
    expect(item.id).toMatch(new RegExp(rule.properties.id.pattern))
    for (const value of [item.name, item.a11y.keyboard, item.a11y.reducedMotion]) expect(value.trim()).not.toBe('')
    expect(Object.keys(item.a11y).sort()).toEqual(['keyboard', 'reducedMotion'])
    expect(item.compatiblePresets).toHaveLength(20)
    expect(item.compatiblePresets.toSorted()).toEqual(presets)
  })

  it.each(ids)('%s：snippet 引用的 CSS 变量与 tokensUsed 完全一致且无裸色', id => {
    const { snippet, tokensUsed } = wave3BlockMetadata.find(m => m.id === id)!
    expect(new Set(tokensUsed).size).toBe(tokensUsed.length)
    const declared = tokensUsed.map(path => tokens.get(path))
    expect(declared).not.toContain(undefined)
    const used = [...snippet.matchAll(/var\((--[\w-]+)\)/g)].map(m => m[1])
    expect(new Set(used)).toEqual(new Set(declared))
    expect(snippet).not.toMatch(/#[\da-f]{3,8}\b|(?:rgba?|hsla?|oklch)\(/i)
  })
})

describe('Wave 3 地标与无障碍', () => {
  it.each(ids)('%s：源码、snippet 与所有渲染态均零 main 地标', id => {
    expect(wave3BlockComponents[id].codeSnippet).not.toMatch(MAIN)
    expect(wave3BlockMetadata.find(m => m.id === id)!.snippet).not.toMatch(MAIN)
    for (const out of renders(id)) expect(out).not.toMatch(MAIN)
  })

  it.each(ids)('%s：表单控件与按钮均有可访问名称，ID 唯一且 aria 引用有效', id => {
    for (const out of renders(id)) {
      const all = [...out.matchAll(/ id="([^"]+)"/g)].map(m => m[1])
      expect(new Set(all).size).toBe(all.length)
      const refs = [...out.matchAll(/ (?:for|aria-labelledby|aria-describedby|aria-controls)="([^"]+)"/g)].flatMap(m => m[1].split(' '))
      expect(refs.filter(r => !all.includes(r))).toEqual([])
      const labelled = [...out.matchAll(/<label[^>]* for="([^"]+)"/g)].map(m => m[1])
      const wrapped = out.match(/<label\b(?:(?!<\/label>).)*<\/label>/gs)?.join('') ?? ''
      for (const [tag] of out.matchAll(/<(?:input|select|textarea)\b[^>]*>/g)) {
        const named = labelled.includes(/ id="([^"]+)"/.exec(tag)?.[1] ?? '') || wrapped.includes(tag)
        expect(named, tag).toBe(true)
      }
      for (const [, body] of out.matchAll(/<button\b[^>]*>(.*?)<\/button>/gs)) expect(text(body).trim()).not.toBe('')
    }
  })
})

describe('Wave 3 静态门禁', () => {
  it.each(ids)('%s：零裸色、零 Tailwind 任意值、无 dark: 改色', id => {
    const code = wave3BlockComponents[id].codeSnippet
    expect(code).not.toMatch(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/i)
    expect(code).not.toMatch(/(?<![\w-])(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/i)
    expect(code).not.toMatch(/(?<![\w-])(?:bg|text|border|ring|fill|stroke|outline|accent|decoration|divide)-(?:white|black|[a-z]+-(?:50|[1-9]00|950))(?![\w-])/)
    expect(code).not.toMatch(/[a-z]-\[/)
    expect(code).not.toMatch(/\bdark:/)
  })

  it.each(ids)('%s：基于容器查询响应，过渡均遵循 prefers-reduced-motion', id => {
    const code = wave3BlockComponents[id].codeSnippet
    expect(code).toMatch(/@container/)
    expect(code).toMatch(/(?<![\w-])@(?:xl|2xl|3xl|4xl|5xl):/)
    expect(code).not.toMatch(/animate-|behavior: ?'smooth'/)
    for (const line of code.split('\n')) {
      if (/(?<![\w-])transition-(?!none)/.test(line)) expect(line).toContain('motion-reduce:transition-none')
    }
  })

  it('verify-invariants.mjs 对 wave3-blocks 全部 10 个文件 0 errors / 0 warnings', () => {
    const files = readdirSync(resolve(root, dir)).map(f => `${dir}/${f}`)
    expect(files).toHaveLength(10)
    const out = execFileSync(process.execPath, ['scripts/verify-invariants.mjs', '--target', '.', '--files', files.join(',')], {
      cwd: root,
      encoding: 'utf8'
    })
    expect(out).toContain('errors=0 warnings=0 files=10')
  })

  it('目录内全部 tsx 均在 index.ts 中以 ?raw 导出', () => {
    const index = readFileSync(resolve(root, dir, 'index.ts'), 'utf8')
    for (const file of readdirSync(resolve(root, dir)).filter(f => f.endsWith('.tsx'))) {
      expect(index).toContain(`'./${file}?raw'`)
    }
  })
})

describe('1. Bento 聚合首屏', () => {
  it('切换预览模式、展开架构说明与试跑门禁会同步更新状态', () => {
    const next = runHero([
      { type: 'toggle-sandbox' },
      { type: 'mode', value: 'release' },
      { type: 'toggle-arch' },
      { type: 'run-check' }
    ])
    expect(next).toMatchObject({ mode: 'release', sandboxActive: true, showArch: true, runCount: 2 })
    const out = html(BentoHeroShowcase, { defaultState: next })
    expect(out).toContain('data-preview-mode="release"')
    expect(text(out)).toContain('沙箱运行中')
    expect(text(out)).toContain('已执行 2 次')
    expect(text(out)).toContain('三层确定性交付链路')
  })
})

describe('2. 功能对比矩阵定价', () => {
  it('月/年付切换精确重算价格与年省金额，仅看差异过滤共同项', () => {
    const growth = PLANS.find(p => p.id === 'growth')!
    expect(unitPrice(growth, 'monthly')).toBe(599)
    expect(unitPrice(growth, 'yearly')).toBe(479)
    expect(annualSavings(growth)).toBe(1440)

    const allRows = filterFeatureGroups(false).flatMap(g => g.rows)
    const diffRows = filterFeatureGroups(true).flatMap(g => g.rows)
    expect(diffRows.length).toBeLessThan(allRows.length)
    expect(diffRows.some(r => r.id === 'presets')).toBe(false)

    const monthlyOut = html(PricingComparisonMatrix, {
      defaultState: runPricing([{ type: 'cycle', value: 'monthly' }, { type: 'select', value: 'starter' }, { type: 'toggle-diff' }])
    })
    expect(monthlyOut).toContain('data-price="growth">¥599<')
    expect(text(monthlyOut)).toContain('当前已选「标准版」，按月计费')
    expect(count(monthlyOut, /data-feature-row=/g)).toBe(diffRows.length)
  })
})

describe('3. 团队成员与角色权限', () => {
  it('搜索与角色筛选生效；邀请校验拦截无效与重复邮箱；保护最后一位所有者', () => {
    expect(filterMembers(initialTeamState.members, 'rockwork', 'admin')).toHaveLength(1)
    expect(countOwners(initialTeamState.members)).toBe(1)

    const blockedDemote = runTeam([{ type: 'change-role', id: 'm1', role: 'editor' }])
    expect(blockedDemote.members.find(m => m.id === 'm1')?.role).toBe('owner')
    expect(blockedDemote.notice).toContain('至少需要保留一位启用中的所有者')

    const badInvite = runTeam([{ type: 'toggle-invite' }, { type: 'invite-email', value: 'shen@rockwork.cn' }, { type: 'submit-invite' }])
    expect(badInvite.inviteError).toContain('已在当前团队列表中')

    const invited = runTeam([
      { type: 'toggle-invite' },
      { type: 'invite-email', value: 'newbie@rockwork.cn' },
      { type: 'invite-role', value: 'admin' },
      { type: 'submit-invite' }
    ])
    expect(invited.members).toHaveLength(initialTeamState.members.length + 1)
    expect(invited.members[0]).toMatchObject({ email: 'newbie@rockwork.cn', role: 'admin', status: 'invited' })

    const withdrawn = runTeam([{ type: 'toggle-status', id: invited.members[0].id }], invited)
    expect(withdrawn.members).toHaveLength(initialTeamState.members.length)
  })
})

describe('4. API 密钥与调用审计', () => {
  it('默认脱敏展示，支持显隐、新建签发、吊销并记录审计日志', () => {
    expect(maskSecret('hub_live_9k3m8q2p4v7r1x6c7f2a')).toBe('hub_live_••••••••7f2a')
    expect(html(ApiKeysAudit)).toContain('hub_live_••••••••7f2a')

    const revealed = runKeys([{ type: 'toggle-reveal', id: 'key-1' }])
    expect(html(ApiKeysAudit, { defaultState: revealed })).toContain('hub_live_9k3m8q2p4v7r1x6c7f2a')

    const invalid = runKeys([{ type: 'toggle-create' }, { type: 'create' }])
    expect(invalid.error).toContain('请填写密钥用途名称')

    const created = runKeys([
      { type: 'toggle-create' },
      { type: 'draft-name', value: 'CI 自动发布' },
      { type: 'toggle-scope', scope: 'docs:write' },
      { type: 'create' }
    ])
    expect(created.keys[0]).toMatchObject({ name: 'CI 自动发布', scopes: ['docs:read', 'docs:write'] })
    expect(created.revealedIds).toContain(created.keys[0].id)
    expect(created.logs[0].path).toBe('/v1/keys')

    const revoked = runKeys([{ type: 'revoke', id: 'key-1' }], revealed)
    expect(revoked.keys.find(k => k.id === 'key-1')?.revoked).toBe(true)
    expect(revoked.revealedIds).not.toContain('key-1')
    expect(filterAuditLogs(revoked.logs, 'error').every(l => l.status >= 400)).toBe(true)
  })
})

describe('5. 订阅账单与发票中心', () => {
  it('用量百分比准确、自动续费与默认支付方式可切换、发票按状态与关键词筛选', () => {
    expect(usagePercent(QUOTAS[1])).toBe(91)
    expect(filterInvoices(INVOICES, 'pending', '')).toHaveLength(1)
    expect(filterInvoices(INVOICES, 'all', '1201').map(i => i.id)).toEqual(['INV-2026-1201'])

    const updated = runBilling([
      { type: 'toggle-renew' },
      { type: 'set-payment', id: 'pm-bank' },
      { type: 'download', id: 'INV-2026-1201' }
    ])
    expect(updated).toMatchObject({ autoRenew: false, defaultPaymentId: 'pm-bank', downloadedIds: ['INV-2026-1201'] })
    const out = html(BillingInvoices, { defaultState: updated })
    expect(text(out)).toContain('自动续费（已关闭）')
    expect(text(out)).toContain('重新下载')
  })
})

describe('6. 电商商品详情画廊', () => {
  it('缩略图循环切换、规格联动价格与库存上限，缺货时禁止加购', () => {
    expect(stockLabel(14)).toContain('现货充足')
    expect(stockLabel(3)).toContain('库存紧张')
    expect(stockLabel(0)).toContain('暂时缺货')

    const looped = runProduct([{ type: 'step-image', delta: -1 }])
    expect(looped.imageIndex).toBe(GALLERY_IMAGES.length - 1)

    const clampBuy = runProduct([
      { type: 'edition', value: 'clamp' },
      { type: 'qty', delta: 1 },
      { type: 'qty', delta: 1 },
      { type: 'qty', delta: 1 },
      { type: 'add-to-bag' }
    ])
    expect(clampBuy.qty).toBe(3)
    expect(clampBuy.bagCount).toBe(3)

    const soldOut = runProduct([{ type: 'edition', value: 'wireless' }, { type: 'add-to-bag' }])
    expect(soldOut.bagCount).toBe(0)
    const out = html(ProductDetailGallery, { defaultState: soldOut })
    expect(out).toContain('aria-disabled="true"')
    expect(text(out)).toContain('暂时缺货')
  })
})

describe('7. 长文编辑阅读器', () => {
  it('目录高亮与阅读进度联动，支持字号档位切换与重点引用摘录', () => {
    expect(readingProgress(ARTICLE_SECTIONS[0].id)).toBe(25)
    expect(readingProgress(ARTICLE_SECTIONS[3].id)).toBe(100)

    const stepped = runReader([
      { type: 'step', delta: 1 },
      { type: 'font-scale', value: 'lg' },
      { type: 'toggle-bookmark' }
    ])
    expect(stepped).toMatchObject({ activeId: 'hierarchy-first', fontScale: 'lg', bookmarked: true })
    const out = html(BlogEditorialReader, { defaultState: stepped })
    expect(count(out, /aria-current="true"/g)).toBe(1)
    expect(out).toContain('data-font-scale="lg"')
    expect(text(out)).toContain('阅读进度 50%')
    expect(text(out)).toContain('已摘录')
  })
})

describe('8. SaaS 综合概览指挥台', () => {
  it('周期切换联动 4 KPI，快捷操作追加活动流，待办支持勾选、新增与清除已完成', () => {
    expect(KPI_BY_RANGE.today).toHaveLength(4)
    expect(filterActivities(initialDashboardState.activities, 'deploy')).toHaveLength(2)

    const next = runDash([
      { type: 'range', value: '30d' },
      { type: 'quick-action', kind: 'deploy', summary: '发布 v3.4' },
      { type: 'draft-todo', value: '补齐回滚演练记录' },
      { type: 'add-todo' },
      { type: 'toggle-todo', id: 't-1' },
      { type: 'clear-done' }
    ])
    expect(next.activities[0].summary).toBe('发布 v3.4')
    expect(next.todos.some(t => t.title === '补齐回滚演练记录')).toBe(true)
    expect(next.todos.every(t => !t.done)).toBe(true)

    const out = html(CommandDashboardGrid, { defaultState: next })
    expect(count(out, /data-kpi=/g)).toBe(4)
    expect(text(out)).toContain('362')
    expect(text(out)).toContain('已完成 0 / 2')
  })
})
