import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import registry from '../../registry/components-registry.json'
import tokenRegistry from '../../registry/token-registry.json'
import schema from '../../schemas/components-registry.v1.schema.json'
import { wave6BlockComponents, wave6BlockMetadata } from '../src/components-kit/wave6-blocks'
import * as rag from '../src/components-kit/wave6-blocks/ai-knowledge-base-rag'
import * as flags from '../src/components-kit/wave6-blocks/feature-flags-console'
import * as status from '../src/components-kit/wave6-blocks/incident-status-page'
import * as invoice from '../src/components-kit/wave6-blocks/invoice-editor-preview'
import * as market from '../src/components-kit/wave6-blocks/marketplace-plugin-grid'
import * as survey from '../src/components-kit/wave6-blocks/multi-step-survey-form'
import * as ats from '../src/components-kit/wave6-blocks/recruitment-ats-pipeline'
import * as hook from '../src/components-kit/wave6-blocks/webhook-events-debugger'

const ids = [
  'block-incident-status-page',
  'block-marketplace-plugin-grid',
  'block-feature-flags-console',
  'block-webhook-events-debugger',
  'block-multi-step-survey-form',
  'block-recruitment-ats-pipeline',
  'block-invoice-editor-preview',
  'block-ai-knowledge-base-rag'
]

const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave6-blocks'
const html = <P extends object>(c: ComponentType<P>, props?: P) => renderToStaticMarkup(createElement(c, props as P))
const text = (markup: string) => markup.replace(/<[^>]+>/g, '')
const count = (markup: string, pattern: RegExp) => [...markup.matchAll(pattern)].length
const MAIN = /<main\b|role=["'{]+main\b/i

const runner = <S, A>(reducer: (s: S, a: A) => S, initial: S) => (actions: A[], from: S = initial) => actions.reduce(reducer, from)
const runStatus = runner(status.statusReducer, status.initialStatusState)
const runMarket = runner(market.marketReducer, market.initialMarketState)
const runFlags = runner(flags.flagsReducer, flags.initialFlagsState)
const runHook = runner(hook.debuggerReducer, hook.initialDebuggerState)
const runSurvey = runner(survey.surveyReducer, survey.initialSurveyState)
const runAts = runner(ats.pipelineReducer, ats.initialPipelineState)
const runInvoice = runner(invoice.invoiceReducer, invoice.initialInvoiceState)
const runRag = runner(rag.ragReducer, rag.initialRagState)

const REGULAR: survey.SurveyAction[] = [
  { type: 'single', question: 'frequency', value: 'daily' }, { type: 'next' },
  { type: 'multi', question: 'counters', value: 'home' }, { type: 'next' },
  { type: 'rating', question: 'scores', item: 'taste', value: 4 },
  { type: 'rating', question: 'scores', item: 'queue', value: 2 },
  { type: 'rating', question: 'scores', item: 'price', value: 5 }, { type: 'next' }
]

const states: Record<string, string[]> = {
  'block-incident-status-page': [
    html(status.IncidentStatusPage, { incidents: [] }),
    html(status.IncidentStatusPage, { defaultState: runStatus([{ type: 'day', value: 8 }, { type: 'reveal', id: 'payment-outage' }]) })
  ],
  'block-marketplace-plugin-grid': [
    html(market.MarketplacePluginGrid, { defaultState: runMarket([{ type: 'query', value: '不存在的插件' }]) }),
    html(market.MarketplacePluginGrid, { defaultState: runMarket([{ type: 'installed-only' }, { type: 'toggle-star', id: 'smart-notify' }]) })
  ],
  'block-feature-flags-console': [
    html(flags.FeatureFlagsConsole, { defaultState: runFlags([{ type: 'draft', id: 'checkout-v2', value: 100 }, { type: 'apply', id: 'checkout-v2' }, { type: 'confirm' }]) }),
    html(flags.FeatureFlagsConsole, { defaultState: runFlags([{ type: 'env', value: 'staging' }, { type: 'toggle', id: 'live-chat' }]) })
  ],
  'block-webhook-events-debugger': [
    html(hook.WebhookEventsDebugger, { defaultState: runHook([{ type: 'replay', id: 'evt_7Qk2' }]) }),
    html(hook.WebhookEventsDebugger, { defaultState: runHook([{ type: 'select', id: 'evt_7Qb8' }, { type: 'view', value: 'response' }, { type: 'query', value: '不存在' }]) })
  ],
  'block-multi-step-survey-form': [
    html(survey.MultiStepSurveyForm, { defaultState: runSurvey([{ type: 'next' }]) }),
    html(survey.MultiStepSurveyForm, { defaultState: runSurvey([...REGULAR.slice(0, 4), { type: 'next' }]) }),
    html(survey.MultiStepSurveyForm, { defaultState: runSurvey(REGULAR) }),
    html(survey.MultiStepSurveyForm, { defaultState: runSurvey([...REGULAR, { type: 'next' }]) })
  ],
  'block-recruitment-ats-pipeline': [
    html(ats.RecruitmentAtsPipeline, { defaultState: runAts([{ type: 'reject', id: 'c-1' }, { type: 'open-note', id: 'c-3' }, { type: 'save-note' }]) }),
    html(ats.RecruitmentAtsPipeline, { defaultState: runAts([{ type: 'stage', value: 'interview' }, { type: 'role', value: 'ops' }]) })
  ],
  'block-invoice-editor-preview': [
    html(invoice.InvoiceEditorPreview, { defaultState: runInvoice([{ type: 'kind', value: 'quote' }, { type: 'add-line' }, { type: 'field', name: 'client', value: '' }, { type: 'field', name: 'date', value: '' }, { type: 'discount', value: '200' }, { type: 'issue' }]) }),
    html(invoice.InvoiceEditorPreview, { defaultState: runInvoice([{ type: 'remove-line', id: 1 }, { type: 'remove-line', id: 2 }, { type: 'issue' }]) })
  ],
  'block-ai-knowledge-base-rag': [
    html(rag.AiKnowledgeBaseRag, { defaultState: runRag([{ type: 'index', id: 'leave-2026' }, { type: 'cite', id: 'leave-2' }]) }),
    html(rag.AiKnowledgeBaseRag, { defaultState: runRag([{ type: 'search', query: '火星移民补贴' }]) }),
    html(rag.AiKnowledgeBaseRag, { defaultState: runRag([{ type: 'search', query: '吗' }]) })
  ]
}

const renders = (id: string) => [html(wave6BlockComponents[id].Demo), ...states[id]]

describe('Wave 6 导出契约', () => {
  it('8 个区块与 8 条 metadata 的 ID、顺序完全一致，且不与注册表重名', () => {
    expect(Object.keys(wave6BlockComponents)).toEqual(ids)
    expect(wave6BlockMetadata.map(m => m.id)).toEqual(ids)
    const others = registry.items.filter(i => !(i.category === 'page-block' && ids.includes(i.id))).map(i => i.id)
    expect(others.filter(i => ids.includes(i))).toEqual([])
  })

  it.each(ids)('%s：条目完整，零参与多态均可正常 SSR 渲染', id => {
    const entry = wave6BlockComponents[id]
    expect(Object.keys(entry).sort()).toEqual(['Demo', 'codeSnippet', 'id'])
    expect(entry.id).toBe(id)
    for (const out of renders(id)) {
      expect(out).toMatch(/^<section [^>]*aria-labelledby=/)
      expect(out).toMatch(/<h2/)
      expect(out).not.toMatch(/NaN|\[object Object\]|undefined/)
    }
  })

  it.each(ids)('%s：codeSnippet 源自真实文件，仅依赖 react 与 lucide-react', id => {
    const { codeSnippet, Demo } = wave6BlockComponents[id]
    const imports = [...codeSnippet.matchAll(/from '([^']+)'/g)].map(m => m[1])
    expect(imports.length).toBeGreaterThan(0)
    expect(imports.filter(i => i !== 'react' && i !== 'lucide-react')).toEqual([])
    expect(codeSnippet).toContain(`export function ${Demo.name}(`)
  })
})

describe('Wave 6 metadata 契约', () => {
  const rule = schema.properties.items.items
  const tokens = new Map(tokenRegistry.tokens.map(t => [t.path, t.css]))
  const presets = readdirSync(resolve(root, 'presets')).map(f => f.replace('.preset.json', '')).sort()

  it.each(ids)('%s：字段齐全，符合 v1 schema 且覆盖全部 20 套预设', id => {
    const { showpiece, ...item } = wave6BlockMetadata.find(m => m.id === id)!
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
    const { snippet, tokensUsed } = wave6BlockMetadata.find(m => m.id === id)!
    expect(new Set(tokensUsed).size).toBe(tokensUsed.length)
    const declared = tokensUsed.map(path => tokens.get(path))
    expect(declared).not.toContain(undefined)
    const used = [...snippet.matchAll(/var\((--[\w-]+)\)/g)].map(m => m[1])
    expect(new Set(used)).toEqual(new Set(declared))
    expect(snippet).not.toMatch(/#[\da-f]{3,8}\b|(?:rgba?|hsla?|oklch)\(/i)
  })
})

describe('Wave 6 地标与无障碍', () => {
  it.each(ids)('%s：源码、snippet 与所有渲染态均零 main 地标', id => {
    expect(wave6BlockComponents[id].codeSnippet).not.toMatch(MAIN)
    expect(wave6BlockMetadata.find(m => m.id === id)!.snippet).not.toMatch(MAIN)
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

describe('Wave 6 静态门禁', () => {
  it.each(ids)('%s：零裸色、零 Tailwind 任意值、无 dark: 改色', id => {
    const code = wave6BlockComponents[id].codeSnippet
    expect(code).not.toMatch(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/i)
    expect(code).not.toMatch(/(?<![\w-])(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/i)
    expect(code).not.toMatch(/(?<![\w-])(?:bg|text|border|ring|fill|stroke|outline|accent|decoration|divide)-(?:white|black|[a-z]+-(?:50|[1-9]00|950))(?![\w-])/)
    expect(code).not.toMatch(/[a-z]-\[/)
    expect(code).not.toMatch(/\bdark:/)
  })

  it.each(ids)('%s：基于容器查询响应，过渡均遵循 prefers-reduced-motion', id => {
    const code = wave6BlockComponents[id].codeSnippet
    expect(code).toMatch(/@container/)
    expect(code).toMatch(/(?<![\w-])@(?:xl|2xl|3xl|4xl|5xl):/)
    // Tailwind v4 的反向容器查询是 @max-2xl:，写成 max-@2xl: 会静默失效
    expect(code).not.toMatch(/max-@/)
    expect(code).not.toMatch(/animate-|behavior: ?'smooth'/)
    for (const line of code.split('\n')) {
      if (/(?<![\w-])transition-(?!none)/.test(line)) expect(line).toContain('motion-reduce:transition-none')
    }
  })

  it('verify-invariants.mjs 对 wave6-blocks 全部 10 个文件 0 errors / 0 warnings', () => {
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

describe('1. 公开服务状态页', () => {
  it('全局横幅只由未恢复的故障决定，取其中最严重的一级', () => {
    expect(status.currentHealth('all')).toBe('degraded')
    expect(status.currentHealth('payment')).toBe('operational')
    expect(status.currentHealth('all', [])).toBe('operational')
    const reopened = status.INCIDENTS.map(i => ({ ...i, resolved: false }))
    expect(html(status.IncidentStatusPage, { incidents: reopened })).toContain('data-overall="outage"')
    expect(html(status.IncidentStatusPage, { incidents: [] })).toContain('所有服务运行正常')
  })

  it('可用率按故障时长与权重计算，有过故障就不会显示 100%', () => {
    expect(status.uptime('payment')).toBe(99.96)
    // 74 分钟性能下降 × 0.3 = 22.2 分钟
    expect(status.uptime('push')).toBe(99.98)
    expect(status.uptime('push', [])).toBe(100)
    expect(status.uptime('push', [{ ...status.INCIDENTS[0], minutes: 1 }])).toBeLessThan(100)
  })

  it('90 天条、当日详情与时间线来自同一份数据', () => {
    const out = html(status.IncidentStatusPage)
    expect(count(out, /data-day="/g)).toBe(status.SERVICES.length * 90)
    const affected = status.INCIDENTS.reduce((n, i) => n + i.services.length, 0)
    expect(count(out, /data-day="(?:degraded|outage)"/g)).toBe(affected)
    expect(status.dayHealth(8, 'payment')).toBe('outage')
    expect(status.dayHealth(8, 'push')).toBe('operational')
    expect(html(status.IncidentStatusPage, { defaultState: runStatus([{ type: 'day', value: 8 }]) })).toContain('支付接口无法创建新订单')
  })

  it('日期跨月换算正确，选择越界时收敛到 0–89', () => {
    expect(status.dateOf(0)).toBe('7月20日')
    expect(status.dateOf(20)).toBe('6月30日')
    expect(status.dateOf(89)).toBe('4月22日')
    expect(runStatus([{ type: 'day', value: 500 }]).day).toBe(89)
    expect(runStatus([{ type: 'day', value: -3 }]).day).toBe(0)
    expect(status.formatMinutes(135)).toBe('2 小时 15 分钟')
    expect(status.formatMinutes(120)).toBe('2 小时')
  })

  it('“查看经过”会清除服务筛选并展开目标故障', () => {
    const s = runStatus([{ type: 'service', value: 'push' }, { type: 'reveal', id: 'storage-outage' }])
    expect(s).toMatchObject({ service: 'all', focus: { id: 'storage-outage' } })
    expect(s.open).toContain('storage-outage')
    expect(html(status.IncidentStatusPage, { defaultState: s })).toMatch(/data-incident="storage-outage" data-open="true"/)
  })
})

describe('2. 插件与模板市场', () => {
  const order = (actions: market.MarketAction[]) => market.visibleItems(runMarket(actions)).map(i => i.id)

  it('按安装量、星标与更新时间排序', () => {
    expect(order([]).slice(0, 3)).toEqual(['chart-kit', 'smart-notify', 'backup'])
    expect(order([{ type: 'sort', value: 'stars' }]).slice(0, 2)).toEqual(['weekly-report', 'translate'])
    expect(order([{ type: 'sort', value: 'updated' }])[0]).toBe('smart-notify')
  })

  it('分类、类型与多关键词搜索可以叠加，分类数量随搜索变化', () => {
    expect(order([{ type: 'category', value: 'finance' }, { type: 'kind', value: 'template' }])).toEqual(['budget'])
    expect(order([{ type: 'query', value: '青禾 快照' }])).toEqual(['backup'])
    const s = runMarket([{ type: 'query', value: '周一小组' }, { type: 'category', value: 'data' }])
    expect(market.categoryCount(s, 'all')).toBe(2)
    expect(market.categoryCount(s, 'finance')).toBe(1)
    expect(market.categoryCount(s, 'security')).toBe(0)
  })

  it('安装可来回切换，只看已安装时卸载后立即从列表移除', () => {
    const s = runMarket([{ type: 'toggle-install', id: 'budget' }])
    expect(s.installed).toEqual(['smart-notify', 'budget'])
    expect(s.notice).toContain('已安装部门预算表')
    const only = runMarket([{ type: 'installed-only' }, { type: 'toggle-install', id: 'smart-notify' }], s)
    expect(market.visibleItems(only).map(i => i.id)).toEqual(['budget'])
    expect(runMarket([{ type: 'toggle-install', id: '不存在' }])).toBe(market.initialMarketState)
  })

  it('加星标更新计数但不打乱排序，数量按万缩写', () => {
    const s = runMarket([{ type: 'sort', value: 'stars' }])
    expect(market.visibleItems(runMarket([{ type: 'toggle-star', id: 'billing' }], s))).toEqual(market.visibleItems(s))
    expect(html(market.MarketplacePluginGrid, { defaultState: runMarket([{ type: 'toggle-star', id: 'billing' }]) })).toContain('>981<')
    expect(market.formatCount(48200)).toBe('4.8 万')
    expect(market.formatCount(9999)).toBe('9,999')
  })

  it('无结果时给出清除筛选的出口', () => {
    const empty = runMarket([{ type: 'query', value: '不存在' }, { type: 'kind', value: 'plugin' }])
    expect(html(market.MarketplacePluginGrid, { defaultState: empty })).toContain('data-empty="true"')
    expect(market.visibleItems(runMarket([{ type: 'clear' }], empty))).toHaveLength(market.ITEMS.length)
  })
})

describe('3. 功能开关与灰度控制台', () => {
  const value = (s: flags.FlagsState, id: string, env: flags.EnvId) => flags.flagOf(s, id).values[env]

  it('开发与预发立即生效，生产必须先确认', () => {
    const staging = runFlags([{ type: 'env', value: 'staging' }, { type: 'toggle', id: 'live-chat' }])
    expect(value(staging, 'live-chat', 'staging')).toEqual({ enabled: true, rollout: 20 })
    expect(staging.pending).toBeNull()
    const prod = runFlags([{ type: 'toggle', id: 'live-chat' }])
    expect(value(prod, 'live-chat', 'production').enabled).toBe(false)
    expect(prod.pending).toMatchObject({ flagId: 'live-chat' })
  })

  it('风险理由来自改动本身：关键功能、放量过快、超过预发、关闭影响用户', () => {
    const reasons = (id: string, next: flags.FlagValue, env: flags.EnvId = 'production') => flags.assessRisk(flags.flagOf(flags.initialFlagsState, id), env, next).reasons
    expect(reasons('smart-search', { enabled: true, rollout: 75 })).toEqual([])
    expect(reasons('smart-search', { enabled: true, rollout: 80 })).toHaveLength(1)
    expect(reasons('checkout-v2', { enabled: true, rollout: 100 })).toHaveLength(2)
    expect(reasons('passkey-login', { enabled: true, rollout: 75 })).toHaveLength(3)
    expect(reasons('order-export', { enabled: false, rollout: 100 })[0]).toContain('240,000')
    expect(reasons('checkout-v2', { enabled: false, rollout: 0 }, 'dev')).toEqual([])
  })

  it('未逐项勾选不能确认，全部勾选后才写入并留下记录', () => {
    const open = runFlags([{ type: 'draft', id: 'checkout-v2', value: 100 }, { type: 'apply', id: 'checkout-v2' }])
    const denied = runFlags([{ type: 'confirm' }], open)
    expect(denied.error).toBe('还有 2 项风险没有勾选')
    expect(value(denied, 'checkout-v2', 'production').rollout).toBe(25)
    const { reasons } = flags.assessRisk(flags.flagOf(open, 'checkout-v2'), 'production', open.pending!.next)
    const done = runFlags([...reasons.map(reason => ({ type: 'acknowledge' as const, reason })), { type: 'confirm' }], denied)
    expect(value(done, 'checkout-v2', 'production')).toEqual({ enabled: true, rollout: 100 })
    expect(done).toMatchObject({ pending: null, drafts: {}, error: '' })
    expect(done.audit[0]).toMatchObject({ env: 'production', flagId: 'checkout-v2', text: '灰度从 25% 调整到 100%' })
  })

  it('确认期间改动比例会作废本次确认，切换环境保留各自草稿', () => {
    const open = runFlags([{ type: 'draft', id: 'smart-search', value: 60 }, { type: 'apply', id: 'smart-search' }])
    expect(runFlags([{ type: 'draft', id: 'smart-search', value: 90 }], open).pending).toBeNull()
    const other = runFlags([{ type: 'env', value: 'dev' }], open)
    expect(other.pending).toBeNull()
    expect(other.drafts).toEqual({ 'production:smart-search': 60 })
    expect(runFlags([{ type: 'draft', id: 'smart-search', value: 50 }], open).drafts).toEqual({})
  })

  it('从 0% 开启时至少放量 5%，影响人数按环境用户数折算', () => {
    expect(runFlags([{ type: 'toggle', id: 'passkey-login' }]).pending?.next).toEqual({ enabled: true, rollout: 5 })
    expect(flags.affectedUsers('production', { enabled: true, rollout: 25 })).toBe(60000)
    expect(flags.affectedUsers('production', { enabled: false, rollout: 25 })).toBe(0)
  })
})

describe('4. Webhook 事件调试器', () => {
  const found = (actions: hook.DebuggerAction[]) => hook.filterEvents(runHook(actions)).map(e => e.id)

  it('按最近一次结果筛选，并可搜索事件内容', () => {
    expect(found([{ type: 'status', value: 'failed' }])).toEqual(['evt_7Qk2', 'evt_7Qf4', 'evt_7Qb8'])
    // 首次 503、重试后 200 的事件算作成功
    expect(found([{ type: 'status', value: 'success' }])).toContain('evt_7Q93')
    expect(found([{ type: 'query', value: 'so-20877' }])).toEqual(['evt_7Qf4'])
    expect(found([{ type: 'type', value: 'order.paid' }, { type: 'status', value: 'failed' }])).toEqual(['evt_7Qk2'])
  })

  it('重放先进入进行中，返回后追加一次发送记录', () => {
    const busy = runHook([{ type: 'replay', id: 'evt_7Qk2' }])
    expect(busy.replaying).toEqual(['evt_7Qk2'])
    expect(runHook([{ type: 'replay', id: 'evt_7Qk2' }], busy)).toBe(busy)
    expect(html(hook.WebhookEventsDebugger, { defaultState: busy })).toContain('正在重放')
    const done = runHook([{ type: 'replayed', id: 'evt_7Qk2' }], busy)
    expect(done.replaying).toEqual([])
    expect(hook.latest(done.events[0])).toMatchObject({ id: 3, code: 200, manual: true })
    expect(done.notice).toContain('重放成功')
    expect(runHook([{ type: 'replayed', id: 'evt_7Qk2' }], done)).toBe(done)
  })

  it('签名无效时重放仍然失败，并给出处理建议', () => {
    const s = runHook([{ type: 'replay', id: 'evt_7Qf4' }, { type: 'replayed', id: 'evt_7Qf4' }])
    expect(s.notice).toContain('重放失败，返回 401')
    expect(hook.adviceFor(401)).toContain('签名密钥')
    expect(hook.adviceFor(200)).toBe('')
    expect(hook.statusText(0)).toBe('超时')
  })

  it('JSON 着色不改变原文，并能区分键、字符串与字面量', () => {
    for (const e of hook.EVENTS) for (const view of ['body', 'headers', 'response'] as const) {
      const content = hook.contentOf(e, view)
      expect(hook.tokenize(content).map(t => t.text).join('')).toBe(content)
    }
    const tokens = hook.tokenize('{"a\\"b": "x: 1", "n": -1.5, "t": true}')
    expect(tokens.filter(t => t.kind === 'key').map(t => t.text)).toEqual(['"a\\"b"', '"n"', '"t"'])
    expect(tokens.filter(t => t.kind === 'string').map(t => t.text)).toEqual(['"x: 1"'])
    expect(tokens.filter(t => t.kind === 'literal').map(t => t.text)).toEqual(['-1.5', 'true'])
  })
})

describe('5. 多步调研问卷', () => {
  it('未作答不能前进，错误在作答后撤下', () => {
    const s = runSurvey([{ type: 'next' }])
    expect(s).toMatchObject({ step: 0, error: '请选择一项再继续' })
    expect(runSurvey([{ type: 'single', question: 'frequency', value: 'often' }], s).error).toBe('')
  })

  it('从不去食堂的人只回答原因，跳过窗口与评分', () => {
    const s = runSurvey([{ type: 'single', question: 'frequency', value: 'never' }, { type: 'next' }])
    expect(survey.stepsFor(s.answers).map(q => q.id)).toEqual(['frequency', 'reasons', 'comment'])
    expect(html(survey.MultiStepSurveyForm, { defaultState: s })).toContain('data-step="reasons"')
    expect(survey.stepsFor(survey.initialSurveyState.answers).map(q => q.id)).toEqual(['frequency', 'counters', 'scores', 'comment'])
  })

  it('多选达到上限时拒绝第 4 项并说明，取消后可以改选', () => {
    const pick = (value: string) => ({ type: 'multi' as const, question: 'counters', value })
    const full = runSurvey([pick('home'), pick('noodle'), pick('light'), pick('spicy')])
    expect(full.answers.multi.counters).toEqual(['home', 'noodle', 'light'])
    expect(full.error).toContain('最多选 3 项')
    expect(runSurvey([pick('home'), pick('spicy')], full).answers.multi.counters).toEqual(['noodle', 'light', 'spicy'])
  })

  it('评分题逐项校验，返回上一步保留答案', () => {
    const partial = runSurvey([...REGULAR.slice(0, 5), { type: 'next' }])
    expect(partial.error).toBe('还没有给排队时间、价格打分')
    const back = runSurvey([{ type: 'back' }], partial)
    expect(back).toMatchObject({ step: 1, error: '' })
    expect(back.answers.rating['scores:taste']).toBe(4)
  })

  it('提交后展示回执，可从任一题返回修改', () => {
    expect(runSurvey([...REGULAR, { type: 'text', question: 'comment', value: '字'.repeat(203) }, { type: 'next' }]).error).toContain('超出 3 个字')
    const done = runSurvey([...REGULAR, { type: 'next' }])
    expect(done.submitted).toBe(true)
    const out = html(survey.MultiStepSurveyForm, { defaultState: done })
    expect(out).toContain('data-receipt="true"')
    expect(out).toContain('aria-valuenow="100"')
    expect(count(out, /data-answer=/g)).toBe(4)
    expect(text(out)).toContain('口味 4 分，排队时间 2 分，价格 5 分')
    expect(runSurvey([{ type: 'edit', question: 'scores' }], done)).toMatchObject({ submitted: false, step: 2 })
    expect(runSurvey([{ type: 'restart' }], done)).toEqual(survey.initialSurveyState)
  })
})

describe('6. 招聘候选人看板', () => {
  const at = (s: ats.PipelineState, id: string) => s.candidates.find(c => c.id === id)!

  it('按阶段推进，面试未完成时不能进入录用', () => {
    expect(at(runAts([{ type: 'advance', id: 'c-1' }]), 'c-1')).toMatchObject({ stage: 'screen', days: 0 })
    expect(runAts([{ type: 'advance', id: 'c-6' }])).toBe(ats.initialPipelineState)
    const done = runAts([{ type: 'interview', id: 'c-6', value: 'done' }, { type: 'advance', id: 'c-6' }])
    expect(at(done, 'c-6').stage).toBe('offer')
    expect(runAts([{ type: 'advance', id: 'c-7' }])).toBe(ats.initialPipelineState)
  })

  it('推进与淘汰都可撤销，撤销保留期间新增的备注', () => {
    const moved = runAts([{ type: 'advance', id: 'c-3' }])
    expect(at(runAts([{ type: 'undo' }], moved), 'c-3')).toEqual(at(ats.initialPipelineState, 'c-3'))
    const rejected = runAts([{ type: 'reject', id: 'c-2' }])
    expect(ats.inStage(rejected, 'applied').map(c => c.id)).toEqual(['c-1'])
    expect(html(ats.RecruitmentAtsPipeline, { defaultState: rejected })).toContain('data-rejected="1"')
    expect(at(runAts([{ type: 'restore', id: 'c-2' }], rejected), 'c-2').rejected).toBe(false)
  })

  it('同一阶段按综合评分降序，阶段筛选只渲染一列', () => {
    expect(ats.average({ skill: 4.4, experience: 4.6, communication: 3.8 })).toBe(4.3)
    expect(ats.inStage(ats.initialPipelineState, 'interview').map(c => c.id)).toEqual(['c-5', 'c-6'])
    expect(count(html(ats.RecruitmentAtsPipeline), /data-stage=/g)).toBe(4)
    const one = html(ats.RecruitmentAtsPipeline, { defaultState: runAts([{ type: 'stage', value: 'interview' }]) })
    expect(count(one, /data-stage=/g)).toBe(1)
    expect(count(one, /data-candidate=/g)).toBe(2)
  })

  it('快捷备注不接受空内容，保存后排在最前', () => {
    const empty = runAts([{ type: 'open-note', id: 'c-3' }, { type: 'draft', value: '   ' }, { type: 'save-note' }])
    expect(empty).toMatchObject({ noteFor: 'c-3', error: '写点内容再保存' })
    const saved = runAts([{ type: 'draft', value: ' 周三下午可以面试 ' }, { type: 'save-note' }], empty)
    expect(at(saved, 'c-3').notes.map(n => n.text)).toEqual(['周三下午可以面试', expect.stringContaining('作品集')])
    expect(saved.noteFor).toBeNull()
  })
})

describe('7. 发票与报价单编辑器', () => {
  it('折扣按税率分摊后逐档计税，合计严格相等', () => {
    const t = invoice.calculate(invoice.initialInvoiceState)
    // 6% 档 25,800 × 95% = 24,510；13% 档 910 × 95% = 864.50
    expect(t.subtotal).toBe(2671000)
    expect(t.discount).toBe(133550)
    expect(t.taxes).toEqual([{ rate: 6, base: 2451000, tax: 147060 }, { rate: 13, base: 86450, tax: 11239 }])
    expect(t.total).toBe(2695749)
    expect(t.subtotal - t.discount + t.tax).toBe(t.total)
    expect(html(invoice.InvoiceEditorPreview)).toContain('data-total="2695749"')
  })

  it('增删行与修改数量会实时反映到预览', () => {
    const s = runInvoice([{ type: 'add-line' }, { type: 'line', id: 4, patch: { name: '加急费', price: '0.1', quantity: '3', taxRate: 0 } }, { type: 'remove-line', id: 1 }, { type: 'discount', value: '' }])
    expect(invoice.lineAmount(s.lines[2])).toBe(30)
    const out = html(invoice.InvoiceEditorPreview, { defaultState: s })
    expect(count(out, /data-preview-line=/g)).toBe(3)
    expect(out).toContain('加急费')
    expect(out).toContain(`data-total="${780000 + 46800 + 91000 + 11830 + 30}"`)
  })

  it('至少保留一行，删除后焦点落到相邻行，编号不复用', () => {
    const one = runInvoice([{ type: 'remove-line', id: 3 }, { type: 'remove-line', id: 1 }])
    expect(one.focus).toEqual({ target: 'name-2' })
    expect(runInvoice([{ type: 'remove-line', id: 2 }], one)).toBe(one)
    expect(runInvoice([{ type: 'add-line' }], one).lines.map(l => l.id)).toEqual([2, 4])
  })

  it('大写金额覆盖零、跨段与角分', () => {
    const cases: [number, string][] = [
      [0, '零元整'],
      [5, '伍分'],
      [50, '伍角整'],
      [100105, '壹仟零壹元零伍分'],
      [1000000, '壹万元整'],
      [10001000, '壹拾万零壹拾元整'],
      [2695749, '贰万陆仟玖佰伍拾柒元肆角玖分'],
      [10000000000, '壹亿元整'],
      [10000000100, '壹亿零壹元整']
    ]
    for (const [cents, expected] of cases) expect(invoice.toChineseAmount(cents), String(cents)).toBe(expected)
  })

  it('非法数字不计入金额，开具前逐项报错并定位第一处', () => {
    for (const bad of ['', '-1', '1.234', 'abc', '1e3', '12345678']) expect(invoice.parseDecimal(bad), bad).toBeNull()
    const s = runInvoice([{ type: 'add-line' }, { type: 'line', id: 1, patch: { quantity: '0' } }, { type: 'field', name: 'client', value: ' ' }, { type: 'issue' }])
    expect(s.issued).toBe(false)
    expect(Object.keys(s.errors)).toEqual(['client', 'quantity-1', 'name-4', 'price-4'])
    expect(s.focus).toEqual({ target: 'client' })
    expect(count(html(invoice.InvoiceEditorPreview, { defaultState: s }), /aria-invalid="true"/g)).toBe(4)
    expect(Object.keys(runInvoice([{ type: 'line', id: 4, patch: { price: '1' } }], s).errors)).not.toContain('price-4')
  })

  it('开具后锁定内容，继续编辑后恢复；到期日跨月正确', () => {
    const issued = runInvoice([{ type: 'issue' }])
    expect(issued.issued).toBe(true)
    expect(runInvoice([{ type: 'discount', value: '50' }, { type: 'remove-line', id: 1 }], issued)).toBe(issued)
    expect(html(invoice.InvoiceEditorPreview, { defaultState: issued })).toContain('data-issued="true"')
    expect(runInvoice([{ type: 'edit' }], issued).issued).toBe(false)
    expect(invoice.dueDate('2026-07-20', 15)).toBe('2026-08-04')
    expect(invoice.dueDate('', 15)).toBe('')
  })
})

describe('8. AI 知识库检索管理', () => {
  const hits = (s: rag.RagState) => rag.retrieve(s.search!.query, s.docs, s.search!.topK, s.search!.threshold)

  it('每个示例问题都能切出检索词，虚词不参与召回', () => {
    expect(rag.termsOf(rag.EXAMPLES[0])).toEqual(['休完', '年假', '结转'])
    expect(rag.termsOf('VPN 怎么连')).toEqual(['vpn'])
    expect(rag.termsOf('吗')).toEqual([])
  })

  it('按匹配度排序，受返回条数与阈值约束', () => {
    const s = rag.initialRagState
    expect(hits(s)[0]).toMatchObject({ score: 100, chunk: { id: 'leave-2' } })
    expect(hits(s).map(h => h.score)).toEqual(hits(s).map(h => h.score).toSorted((a, b) => b - a))
    expect(rag.retrieve(s.query, s.docs, 1, 0)).toHaveLength(1)
    expect(rag.retrieve(s.query, s.docs, 5, 90).map(h => h.chunk.id)).toEqual(['leave-2'])
  })

  it('未索引的文档不参与召回，索引完成后结果与分块数同步更新', () => {
    const before = runRag([{ type: 'search', query: '电脑丢失怎么办' }])
    expect(hits(before).map(h => h.chunk.docId)).not.toContain('security')
    const busy = runRag([{ type: 'index', id: 'security' }], before)
    expect(hits(busy).map(h => h.chunk.docId)).not.toContain('security')
    const after = runRag([{ type: 'indexed', id: 'security' }], busy)
    expect(hits(after)[0].chunk.id).toBe('security-1')
    expect(html(rag.AiKnowledgeBaseRag, { defaultState: before })).toContain('data-chunks="8"')
    expect(html(rag.AiKnowledgeBaseRag, { defaultState: after })).toContain('data-chunks="10"')
    expect(runRag([{ type: 'indexed', id: 'leave' }])).toBe(rag.initialRagState)
  })

  it('高亮合并相邻命中且不改变原文', () => {
    for (const c of rag.CHUNKS) expect(rag.highlight(c.text, ['年假', '假可', '结转']).map(x => x.text).join('')).toBe(c.text)
    expect(rag.highlight('年假可以结转', ['年假', '假可', '结转'])).toEqual([
      { text: '年假可', hit: true }, { text: '以', hit: false }, { text: '结转', hit: true }
    ])
  })

  it('摘录回答逐字来自来源原文，引用编号与来源顺序对应', () => {
    const s = rag.initialRagState
    const found = hits(s)
    for (const a of rag.extractAnswer(found, rag.termsOf(s.query))) {
      expect(found[a.source - 1].chunk.id).toBe(a.chunkId)
      expect(found[a.source - 1].chunk.text).toContain(a.text)
    }
    // 只命中三分之一检索词的来源不写进回答；补充通知索引完成后两条并列引用
    expect(rag.extractAnswer(found, rag.termsOf(s.query)).map(a => a.chunkId)).toEqual(['leave-2'])
    const both = hits(runRag([{ type: 'index', id: 'leave-2026' }, { type: 'indexed', id: 'leave-2026' }]))
    expect(rag.extractAnswer(both, rag.termsOf(s.query)).map(a => a.chunkId)).toEqual(['leave-2', 'leave-2026-1'])
    const out = html(rag.AiKnowledgeBaseRag, { defaultState: runRag([{ type: 'cite', id: 'leave-2' }]) })
    expect(count(out, /data-active="true"/g)).toBe(1)
    expect(out).toMatch(/<mark [^>]*>年假<\/mark>/)
  })

  it('编辑输入框不影响已有结果，过短问题给出提示，无召回时不编造答案', () => {
    const typing = runRag([{ type: 'query', value: '改写中' }])
    expect(typing.search).toEqual(rag.initialRagState.search)
    expect(runRag([{ type: 'search', query: '吗' }]).error).toContain('问题太短')
    const none = html(rag.AiKnowledgeBaseRag, { defaultState: runRag([{ type: 'search', query: '火星移民补贴' }]) })
    expect(none).toContain('data-hits="0"')
    expect(none).not.toContain('摘录回答')
  })
})
