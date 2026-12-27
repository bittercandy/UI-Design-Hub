import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import registry from '../../registry/components-registry.json'
import tokenRegistry from '../../registry/token-registry.json'
import schema from '../../schemas/components-registry.v1.schema.json'
import { wave4BlockComponents, wave4BlockMetadata } from '../src/components-kit/wave4-blocks'
import {
  AiWorkflowBuilder,
  initialWorkflowState,
  simulateWorkflowRun,
  summarizeRun,
  workflowReducer,
  type WorkflowAction,
  type WorkflowState
} from '../src/components-kit/wave4-blocks/ai-workflow-builder'
import {
  AnalyticsFunnelReport,
  CHANNELS_BY_PERIOD,
  FUNNEL_BY_PERIOD,
  funnelReducer,
  initialFunnelState,
  overallConversionRate,
  sortChannels,
  stepConversionRate,
  type FunnelAction,
  type FunnelState
} from '../src/components-kit/wave4-blocks/analytics-funnel-report'
import {
  CalendarScheduleWeek,
  calendarReducer,
  filterEvents,
  findConflicts,
  formatMinutes,
  initialCalendarState,
  type CalendarAction,
  type CalendarState
} from '../src/components-kit/wave4-blocks/calendar-schedule-week'
import {
  CustomerSupportInbox,
  filterTickets,
  initialSupportInboxState,
  QUICK_REPLIES,
  supportInboxReducer,
  ticketCounts,
  type SupportInboxAction,
  type SupportInboxState
} from '../src/components-kit/wave4-blocks/customer-support-inbox'
import {
  FileManagerBrowser,
  fileManagerReducer,
  formatFileSize,
  getBreadcrumbs,
  getVisibleFiles,
  initialFileManagerState,
  type FileManagerAction,
  type FileManagerState
} from '../src/components-kit/wave4-blocks/file-manager-browser'
import {
  computeSecurityScore,
  evaluatePasswordStrength,
  initialSecurityState,
  ProfileAccountSecurity,
  securityReducer,
  type SecurityAction,
  type SecurityState
} from '../src/components-kit/wave4-blocks/profile-account-security'
import {
  filterRoadmapItems,
  groupRoadmapItems,
  initialRoadmapState,
  ProjectRoadmapBoard,
  roadmapReducer,
  type RoadmapAction,
  type RoadmapState
} from '../src/components-kit/wave4-blocks/project-roadmap-board'
import {
  countConnected,
  filterIntegrations,
  initialIntegrationsState,
  integrationsReducer,
  SaasIntegrationsHub,
  type IntegrationsAction,
  type IntegrationsState
} from '../src/components-kit/wave4-blocks/saas-integrations-hub'

const ids = [
  'block-saas-integrations-hub',
  'block-analytics-funnel-report',
  'block-project-roadmap-board',
  'block-customer-support-inbox',
  'block-file-manager-browser',
  'block-calendar-schedule-week',
  'block-profile-account-security',
  'block-ai-workflow-builder'
]

const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave4-blocks'
const html = <P extends object>(c: ComponentType<P>, props?: P) => renderToStaticMarkup(createElement(c, props as P))
const text = (markup: string) => markup.replace(/<[^>]+>/g, '')
const count = (markup: string, pattern: RegExp) => [...markup.matchAll(pattern)].length
const MAIN = /<main\b|role=["'{]+main\b/i

const runInt = (actions: IntegrationsAction[], from: IntegrationsState = initialIntegrationsState) =>
  actions.reduce(integrationsReducer, from)
const runFunnel = (actions: FunnelAction[], from: FunnelState = initialFunnelState) =>
  actions.reduce(funnelReducer, from)
const runRoadmap = (actions: RoadmapAction[], from: RoadmapState = initialRoadmapState) =>
  actions.reduce(roadmapReducer, from)
const runInbox = (actions: SupportInboxAction[], from: SupportInboxState = initialSupportInboxState) =>
  actions.reduce(supportInboxReducer, from)
const runFiles = (actions: FileManagerAction[], from: FileManagerState = initialFileManagerState) =>
  actions.reduce(fileManagerReducer, from)
const runCal = (actions: CalendarAction[], from: CalendarState = initialCalendarState) =>
  actions.reduce(calendarReducer, from)
const runSec = (actions: SecurityAction[], from: SecurityState = initialSecurityState) =>
  actions.reduce(securityReducer, from)
const runWf = (actions: WorkflowAction[], from: WorkflowState = initialWorkflowState) =>
  actions.reduce(workflowReducer, from)

const states: Record<string, string[]> = {
  'block-saas-integrations-hub': [
    html(SaasIntegrationsHub, { defaultState: runInt([{ type: 'category', value: 'devtools' }, { type: 'select', id: 'int-linear' }]) }),
    html(SaasIntegrationsHub, { defaultState: runInt([{ type: 'query', value: '不存在的应用' }, { type: 'draft-webhook', value: 'http://bad' }, { type: 'save-config' }]) })
  ],
  'block-analytics-funnel-report': [
    html(AnalyticsFunnelReport, { defaultState: runFunnel([{ type: 'period', value: 'quarter' }, { type: 'select-step', id: 'paid' }]) }),
    html(AnalyticsFunnelReport, { defaultState: runFunnel([{ type: 'sort', value: 'd30' }, { type: 'toggle-target' }]) })
  ],
  'block-project-roadmap-board': [
    html(ProjectRoadmapBoard, { defaultState: runRoadmap([{ type: 'view', value: 'status' }, { type: 'toggle-vote', id: 'rm-3' }]) }),
    html(ProjectRoadmapBoard, { defaultState: runRoadmap([{ type: 'toggle-composer' }, { type: 'submit-proposal' }]) })
  ],
  'block-customer-support-inbox': [
    html(CustomerSupportInbox, { defaultState: runInbox([{ type: 'select', id: 'TK-4089' }, { type: 'set-status', status: 'resolved' }]) }),
    html(CustomerSupportInbox, { defaultState: runInbox([{ type: 'insert-quick-reply', text: QUICK_REPLIES[0].text }, { type: 'toggle-internal' }, { type: 'send-reply' }]) })
  ],
  'block-file-manager-browser': [
    html(FileManagerBrowser, { defaultState: runFiles([{ type: 'view', value: 'list' }, { type: 'toggle-select', id: 'file-tokens' }]) }),
    html(FileManagerBrowser, { defaultState: runFiles([{ type: 'navigate', folderId: 'dir-design' }, { type: 'navigate', folderId: 'dir-presets' }]) })
  ],
  'block-calendar-schedule-week': [
    html(CalendarScheduleWeek, { defaultState: runCal([{ type: 'toggle-form' }, { type: 'draft-title', value: '冲突会议测试' }, { type: 'create-event' }]) }),
    html(CalendarScheduleWeek, { defaultState: runCal([{ type: 'filter', value: 'review' }]) })
  ],
  'block-profile-account-security': [
    html(ProfileAccountSecurity, { defaultState: runSec([{ type: 'toggle-backup-codes' }, { type: 'new-password', value: 'StrongPass#2026' }, { type: 'confirm-password', value: 'mismatch' }, { type: 'update-password' }]) }),
    html(ProfileAccountSecurity, { defaultState: runSec([{ type: 'toggle-2fa' }, { type: 'revoke-others' }]) })
  ],
  'block-ai-workflow-builder': [
    html(AiWorkflowBuilder, { defaultState: runWf([{ type: 'select-node', id: 'node-output' }, { type: 'toggle-node', id: 'node-rag' }, { type: 'run' }]) }),
    html(AiWorkflowBuilder, { defaultState: runWf([{ type: 'select-node', id: 'node-trigger' }, { type: 'toggle-node', id: 'node-trigger' }, { type: 'run' }]) })
  ]
}

const renders = (id: string) => [html(wave4BlockComponents[id].Demo), ...states[id]]

describe('Wave 4 导出契约', () => {
  it('8 个区块与 8 条 metadata 的 ID、顺序完全一致，且不与注册表重名', () => {
    expect(Object.keys(wave4BlockComponents)).toEqual(ids)
    expect(wave4BlockMetadata.map(m => m.id)).toEqual(ids)
    const others = registry.items.filter(i => !(i.category === 'page-block' && ids.includes(i.id))).map(i => i.id)
    expect(others.filter(i => ids.includes(i))).toEqual([])
  })

  it.each(ids)('%s：条目完整，零参与多态均可正常 SSR 渲染', id => {
    const entry = wave4BlockComponents[id]
    expect(Object.keys(entry).sort()).toEqual(['Demo', 'codeSnippet', 'id'])
    expect(entry.id).toBe(id)
    for (const out of renders(id)) {
      expect(out).toMatch(/^<section [^>]*aria-labelledby=/)
      expect(out).toMatch(/<h2/)
      expect(out).not.toMatch(/NaN|\[object Object\]|undefined/)
    }
  })

  it.each(ids)('%s：codeSnippet 源自真实文件，仅依赖 react 与 lucide-react', id => {
    const { codeSnippet, Demo } = wave4BlockComponents[id]
    const imports = [...codeSnippet.matchAll(/from '([^']+)'/g)].map(m => m[1])
    expect(imports.length).toBeGreaterThan(0)
    expect(imports.filter(i => i !== 'react' && i !== 'lucide-react')).toEqual([])
    expect(codeSnippet).toContain(`export function ${Demo.name}(`)
  })
})

describe('Wave 4 metadata 契约', () => {
  const rule = schema.properties.items.items
  const tokens = new Map(tokenRegistry.tokens.map(t => [t.path, t.css]))
  const presets = readdirSync(resolve(root, 'presets')).map(f => f.replace('.preset.json', '')).sort()

  it.each(ids)('%s：字段齐全，符合 v1 schema 且覆盖全部 20 套预设', id => {
    const { showpiece, ...item } = wave4BlockMetadata.find(m => m.id === id)!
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
    const { snippet, tokensUsed } = wave4BlockMetadata.find(m => m.id === id)!
    expect(new Set(tokensUsed).size).toBe(tokensUsed.length)
    const declared = tokensUsed.map(path => tokens.get(path))
    expect(declared).not.toContain(undefined)
    const used = [...snippet.matchAll(/var\((--[\w-]+)\)/g)].map(m => m[1])
    expect(new Set(used)).toEqual(new Set(declared))
    expect(snippet).not.toMatch(/#[\da-f]{3,8}\b|(?:rgba?|hsla?|oklch)\(/i)
  })
})

describe('Wave 4 地标与无障碍', () => {
  it.each(ids)('%s：源码、snippet 与所有渲染态均零 main 地标', id => {
    expect(wave4BlockComponents[id].codeSnippet).not.toMatch(MAIN)
    expect(wave4BlockMetadata.find(m => m.id === id)!.snippet).not.toMatch(MAIN)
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

describe('Wave 4 静态门禁', () => {
  it.each(ids)('%s：零裸色、零 Tailwind 任意值、无 dark: 改色', id => {
    const code = wave4BlockComponents[id].codeSnippet
    expect(code).not.toMatch(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/i)
    expect(code).not.toMatch(/(?<![\w-])(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/i)
    expect(code).not.toMatch(/(?<![\w-])(?:bg|text|border|ring|fill|stroke|outline|accent|decoration|divide)-(?:white|black|[a-z]+-(?:50|[1-9]00|950))(?![\w-])/)
    expect(code).not.toMatch(/[a-z]-\[/)
    expect(code).not.toMatch(/\bdark:/)
  })

  it.each(ids)('%s：基于容器查询响应，过渡均遵循 prefers-reduced-motion', id => {
    const code = wave4BlockComponents[id].codeSnippet
    expect(code).toMatch(/@container/)
    expect(code).toMatch(/(?<![\w-])@(?:xl|2xl|3xl|4xl|5xl):/)
    expect(code).not.toMatch(/animate-|behavior: ?'smooth'/)
    for (const line of code.split('\n')) {
      if (/(?<![\w-])transition-(?!none)/.test(line)) expect(line).toContain('motion-reduce:transition-none')
    }
  })

  it('verify-invariants.mjs 对 wave4-blocks 全部 10 个文件 0 errors / 0 warnings', () => {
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

describe('1. SaaS 集成应用市场', () => {
  it('分类与搜索筛选准确；连接开关与右侧配置面板校验并保存状态', () => {
    expect(countConnected(initialIntegrationsState.items)).toBe(3)
    expect(filterIntegrations(initialIntegrationsState.items, 'devtools', '', false)).toHaveLength(2)
    expect(filterIntegrations(initialIntegrationsState.items, 'all', '飞书', true)).toHaveLength(1)
    expect(filterIntegrations(initialIntegrationsState.items, 'all', 'lark', true)).toHaveLength(1)

    const toggled = runInt([{ type: 'toggle-connection', id: 'int-linear' }])
    expect(countConnected(toggled.items)).toBe(4)

    const badWebhook = runInt([{ type: 'draft-webhook', value: 'http://insecure.local' }, { type: 'save-config' }])
    expect(badWebhook.configError).toContain('https://')

    const saved = runInt([
      { type: 'select', id: 'int-zendesk' },
      { type: 'draft-webhook', value: 'https://hooks.rockwork.cn/zendesk' },
      { type: 'draft-frequency', value: 'realtime' },
      { type: 'toggle-event', eventId: 'alert.triggered' },
      { type: 'save-config' }
    ])
    const zendesk = saved.items.find(i => i.id === 'int-zendesk')!
    expect(zendesk).toMatchObject({ connected: true, frequency: 'realtime' })
    expect(zendesk.events).toContain('alert.triggered')
    expect(html(SaasIntegrationsHub, { defaultState: saved })).toContain('data-config-panel="int-zendesk"')
  })
})

describe('2. 转化漏斗与留存分析', () => {
  it('周期切换重算五步漏斗转化率，渠道对比表支持排序与达标过滤', () => {
    const steps30d = FUNNEL_BY_PERIOD['30d']
    expect(steps30d).toHaveLength(5)
    expect(stepConversionRate(steps30d, 1)).toBe(29)
    expect(overallConversionRate(steps30d)).toBe(2.8)

    const filtered = sortChannels(CHANNELS_BY_PERIOD['30d'], 'd30', true)
    expect(filtered).toHaveLength(3)
    expect(filtered[0].id).toBe('referral')

    const quarter = runFunnel([{ type: 'period', value: 'quarter' }, { type: 'select-step', id: 'activate' }])
    const out = html(AnalyticsFunnelReport, { defaultState: quarter })
    expect(out).toContain('data-active-step="activate"')
    expect(count(out, /data-funnel-step=/g)).toBe(5)
    expect(text(out)).toContain('216,800')
  })
})

describe('3. 产品路线图规划看板', () => {
  it('季度与状态双视图切换、里程碑筛选、点赞投票增减与提案提交校验', () => {
    const filtered = filterRoadmapItems(initialRoadmapState.items, 'AI 工作流引擎')
    expect(filtered).toHaveLength(2)
    expect(groupRoadmapItems(filtered, 'status')).toHaveLength(3)

    const voted = runRoadmap([{ type: 'toggle-vote', id: 'rm-1' }])
    expect(voted.items.find(i => i.id === 'rm-1')?.votes).toBe(149)
    const unvoted = runRoadmap([{ type: 'toggle-vote', id: 'rm-1' }], voted)
    expect(unvoted.items.find(i => i.id === 'rm-1')?.votes).toBe(148)

    const bad = runRoadmap([{ type: 'toggle-composer' }, { type: 'draft-title', value: '短' }, { type: 'submit-proposal' }])
    expect(bad.error).toContain('至少 4 个字')

    const created = runRoadmap([
      { type: 'toggle-composer' },
      { type: 'draft-title', value: '支持导出多主题差异审计' },
      { type: 'submit-proposal' }
    ])
    expect(created.items).toHaveLength(initialRoadmapState.items.length + 1)
    expect(html(ProjectRoadmapBoard, { defaultState: runRoadmap([{ type: 'view', value: 'status' }], created) })).toContain('data-roadmap-view="status"')
  })
})

describe('4. 客服工单收件箱', () => {
  it('筛选工单列表、状态流转追加系统消息、快捷回复与内部备注正常发送', () => {
    expect(ticketCounts(initialSupportInboxState.tickets)).toEqual({ all: 3, open: 1, pending: 1, resolved: 1 })
    expect(filterTickets(initialSupportInboxState.tickets, 'open', '星图')).toHaveLength(1)

    const emptyErr = runInbox([{ type: 'send-reply' }])
    expect(emptyErr.replyError).toContain('请输入回复内容')

    const replied = runInbox([
      { type: 'insert-quick-reply', text: QUICK_REPLIES[0].text },
      { type: 'send-reply' }
    ])
    const tk = replied.tickets.find(t => t.id === 'TK-4092')!
    expect(tk.status).toBe('pending')
    expect(tk.messages[tk.messages.length - 1].body).toBe(QUICK_REPLIES[0].text)

    const resolved = runInbox([{ type: 'set-status', status: 'resolved' }], replied)
    expect(resolved.tickets.find(t => t.id === 'TK-4092')?.status).toBe('resolved')
    expect(text(html(CustomerSupportInbox, { defaultState: resolved }))).toContain('工单状态已流转为「已解决」')
  })
})

describe('5. 云盘文件管理浏览器', () => {
  it('面包屑逐级钻取、网格/列表切换与多选批量星标/归档/删除正确更新', () => {
    expect(formatFileSize(1280, 'doc')).toBe('1.3 MB')
    expect(formatFileSize(0, 'folder')).toBe('文件夹')
    expect(getBreadcrumbs(initialFileManagerState.items, 'dir-presets').map(c => c.name)).toEqual(['团队云盘', '设计资产库', '行业主题预设'])
    expect(getVisibleFiles(initialFileManagerState.items, 'dir-design', '', 'name')).toHaveLength(2)

    const selected = runFiles([
      { type: 'view', value: 'list' },
      { type: 'toggle-select', id: 'file-tokens' },
      { type: 'toggle-select', id: 'file-a11y' }
    ])
    const listOut = html(FileManagerBrowser, { defaultState: selected })
    expect(listOut).toContain('data-file-view="list"')
    expect(listOut).toContain('data-batch-bar="open"')

    const archived = runFiles([{ type: 'batch-archive' }], selected)
    expect(archived.items.find(i => i.id === 'file-a11y')?.parentId).toBe('dir-archive')
    expect(archived.selectedIds).toEqual([])

    const deleted = runFiles([{ type: 'toggle-select', id: 'dir-design' }, { type: 'batch-delete' }])
    expect(deleted.items.some(i => i.id === 'file-grid')).toBe(false)
  })
})

describe('6. 周日程安排与冲突检视', () => {
  it('分类筛选生效，时间冲突检测拦截重叠会议并允许空闲时段新建', () => {
    expect(formatMinutes(630)).toBe('10:30')
    expect(findConflicts(initialCalendarState.events, 'mon', 600, 660)).toHaveLength(1)
    expect(filterEvents(initialCalendarState.events, 'review')).toHaveLength(2)

    const conflict = runCal([
      { type: 'toggle-form' },
      { type: 'draft-title', value: '临时加急评审' },
      { type: 'draft-day', value: 'mon' },
      { type: 'draft-start', value: 630 },
      { type: 'draft-end', value: 690 },
      { type: 'create-event' }
    ])
    expect(conflict.error).toContain('时间冲突')
    expect(conflict.events).toHaveLength(initialCalendarState.events.length)
    expect(html(CalendarScheduleWeek, { defaultState: conflict })).toContain('data-conflict-warning="true"')

    const added = runCal([
      { type: 'toggle-form' },
      { type: 'draft-title', value: '组件库文档梳理' },
      { type: 'draft-day', value: 'tue' },
      { type: 'draft-start', value: 840 },
      { type: 'draft-end', value: 900 },
      { type: 'create-event' }
    ])
    expect(added.events).toHaveLength(initialCalendarState.events.length + 1)
    expect(added.formOpen).toBe(false)
  })
})

describe('7. 账号安全与登录设备', () => {
  it('2FA 开关联动安全评分、密码强度实时分级校验、支持单设备与批量下线', () => {
    expect(evaluatePasswordStrength('abc')).toMatchObject({ score: 0, label: '较弱' })
    expect(evaluatePasswordStrength('HubSecure#2026')).toMatchObject({ score: 4, percent: 100, label: '极强' })
    expect(computeSecurityScore(initialSecurityState)).toBe(75)

    const disabled2fa = runSec([{ type: 'toggle-2fa' }])
    expect(computeSecurityScore(disabled2fa)).toBe(40)

    const weakErr = runSec([{ type: 'new-password', value: '123456' }, { type: 'confirm-password', value: '123456' }, { type: 'update-password' }])
    expect(weakErr.passwordError).toContain('强度不足')

    const updated = runSec([
      { type: 'new-password', value: 'RockWork#2026' },
      { type: 'confirm-password', value: 'RockWork#2026' },
      { type: 'update-password' },
      { type: 'revoke-device', id: 'dev-3' }
    ])
    expect(updated.passwordUpdatedAt).toBe('刚刚')
    expect(updated.devices).toHaveLength(2)
    expect(computeSecurityScore(updated)).toBe(100)

    const protectedCurrent = runSec([{ type: 'revoke-device', id: 'dev-1' }], updated)
    expect(protectedCurrent.devices.some(d => d.id === 'dev-1')).toBe(true)
  })
})

describe('8. AI 工作流节点编排台', () => {
  it('节点启用/排序/参数调整实时生效，模拟运行生成分步日志并拦截无触发器场景', () => {
    const initSummary = summarizeRun(initialWorkflowState.logs)
    expect(initSummary.errors).toBe(0)
    expect(initSummary.totalTokens).toBeGreaterThan(0)

    const updated = runWf([
      { type: 'select-node', id: 'node-model' },
      { type: 'update-config', id: 'node-model', patch: { model: 'gemini-2.5-flash', temperature: 0.7 } },
      { type: 'toggle-node', id: 'node-rag' },
      { type: 'move-node', id: 'node-output', delta: -1 },
      { type: 'run' }
    ])
    expect(updated.runCount).toBe(2)
    expect(updated.logs.some(l => l.status === 'skipped')).toBe(true)
    expect(updated.logs.some(l => l.detail.includes('gemini-2.5-flash'))).toBe(true)

    const noTriggerLogs = simulateWorkflowRun(
      initialWorkflowState.nodes.map(n => (n.kind === 'trigger' ? { ...n, enabled: false } : n)),
      3
    )
    expect(noTriggerLogs).toHaveLength(1)
    expect(noTriggerLogs[0].status).toBe('error')

    const out = html(AiWorkflowBuilder, { defaultState: updated })
    expect(out).toContain('data-node-inspector="node-model"')
    expect(out).toContain('data-log-status="skipped"')
  })
})
