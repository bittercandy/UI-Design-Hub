import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import registry from '../../registry/components-registry.json'
import tokenRegistry from '../../registry/token-registry.json'
import schema from '../../schemas/components-registry.v1.schema.json'
import { wave8BlockComponents, wave8BlockMetadata } from '../src/components-kit/wave8-blocks'
import * as agent from '../src/components-kit/wave8-blocks/ai-agent-playground-split'
import * as exporter from '../src/components-kit/wave8-blocks/data-export-scheduler'
import * as inspector from '../src/components-kit/wave8-blocks/design-tokens-inspector'
import * as help from '../src/components-kit/wave8-blocks/help-center-ticket-form'
import * as traces from '../src/components-kit/wave8-blocks/observability-traces-panel'
import * as sso from '../src/components-kit/wave8-blocks/org-sso-security-settings'
import * as notes from '../src/components-kit/wave8-blocks/release-notes-changelog'
import * as upgrade from '../src/components-kit/wave8-blocks/subscription-upgrade-flow'

const ids = [
  'block-observability-traces-panel',
  'block-subscription-upgrade-flow',
  'block-release-notes-changelog',
  'block-help-center-ticket-form',
  'block-design-tokens-inspector',
  'block-org-sso-security-settings',
  'block-data-export-scheduler',
  'block-ai-agent-playground-split'
]

const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave8-blocks'
const html = <P extends object>(c: ComponentType<P>, props?: P) => renderToStaticMarkup(createElement(c, props as P))
const text = (markup: string) => markup.replace(/<[^>]+>/g, '')
const count = (markup: string, pattern: RegExp) => [...markup.matchAll(pattern)].length
const MAIN = /<main\b|role=["'{]+main\b/i

const runner = <S, A>(reducer: (s: S, a: A) => S, initial: S) => (actions: A[], from: S = initial) => actions.reduce(reducer, from)
const runTrace = runner(traces.traceReducer, traces.initialTraceState)
const runFlow = runner(upgrade.flowReducer, upgrade.initialFlowState)
const runNotes = runner(notes.changelogReducer, notes.initialChangelogState)
const runHelp = runner(help.ticketReducer, help.initialTicketState)
const runInspect = runner(inspector.inspectorReducer, inspector.initialInspectorState)
const runSso = runner(sso.securityReducer, sso.initialSecurityState)
const runExport = runner(exporter.schedulerReducer, exporter.initialSchedulerState)
const runAgent = runner(agent.playgroundReducer, agent.initialPlaygroundState)

const TICKET: help.TicketAction[] = [
  { type: 'tried', id: 'power' },
  { type: 'field', name: 'priority', value: 'urgent' },
  { type: 'field', name: 'detail', value: '充电宝接上后灯不亮，人在门外' },
  { type: 'field', name: 'email', value: 'me@example.com' },
  { type: 'field', name: 'phone', value: '138 0000 0000' }
]
const TESTED: sso.SecurityAction[] = [{ type: 'test' }, { type: 'test-done' }]

const states: Record<string, string[]> = {
  'block-observability-traces-panel': [
    html(traces.ObservabilityTracesPanel, { defaultState: runTrace([{ type: 'open', id: 'a6' }]) }),
    html(traces.ObservabilityTracesPanel, { defaultState: runTrace([{ type: 'errors-only' }, { type: 'open', id: 'b5' }]) }),
    html(traces.ObservabilityTracesPanel, { defaultState: { ...traces.initialTraceState, min: 99999 } })
  ],
  'block-subscription-upgrade-flow': [
    html(upgrade.SubscriptionUpgradeFlow, { defaultState: runFlow([{ type: 'seats', value: '两个' }]) }),
    html(upgrade.SubscriptionUpgradeFlow, { defaultState: runFlow([{ type: 'review' }]) }),
    html(upgrade.SubscriptionUpgradeFlow, { defaultState: runFlow([{ type: 'review' }, { type: 'confirm' }]) })
  ],
  'block-release-notes-changelog': [
    html(notes.ReleaseNotesChangelog, { defaultState: runNotes([{ type: 'from', value: '3.0.0' }]) }),
    html(notes.ReleaseNotesChangelog, { defaultState: runNotes([{ type: 'toggle', value: 'breaking' }, { type: 'subscribe' }]) }),
    html(notes.ReleaseNotesChangelog, { defaultState: runNotes([{ type: 'email', value: 'me@example.com' }, { type: 'subscribe' }]) })
  ],
  'block-help-center-ticket-form': [
    html(help.HelpCenterTicketForm, { defaultState: runHelp([{ type: 'topic', value: 'finger' }, { type: 'field', name: 'priority', value: 'urgent' }, { type: 'submit' }]) }),
    html(help.HelpCenterTicketForm, { defaultState: runHelp([...TICKET, { type: 'submit' }]) }),
    html(help.HelpCenterTicketForm, { defaultState: runHelp([{ type: 'solved', id: 'power' }]) })
  ],
  'block-design-tokens-inspector': [
    ...['text-lg', 'rounded-xl', 'touch', 'border'].map(id => html(inspector.DesignTokensInspector, { defaultState: runInspect([{ type: 'select', id }]) })),
    html(inspector.DesignTokensInspector, { defaultState: runInspect([{ type: 'query', value: '不存在' }]) }),
    html(inspector.DesignTokensInspector, { defaultState: runInspect([{ type: 'format', value: 'name' }, { type: 'copied', id: 'ring' }]) })
  ],
  'block-org-sso-security-settings': [
    html(sso.OrgSsoSecuritySettings, { defaultState: runSso([{ type: 'protocol', value: 'oidc' }, { type: 'test' }, { type: 'add-domain' }]) }),
    html(sso.OrgSsoSecuritySettings, { defaultState: runSso([...TESTED, { type: 'enforce-sso' }, { type: 'mfa' }]) }),
    html(sso.OrgSsoSecuritySettings, { defaultState: runSso([{ type: 'test' }, { type: 'check', name: 'hz-tax.example' }]) })
  ],
  'block-data-export-scheduler': [
    html(exporter.DataExportScheduler, { defaultState: runExport([{ type: 'schedule', value: { frequency: 'weekly' } }, { type: 'mask', id: 'phone' }, { type: 'run' }]) }),
    html(exporter.DataExportScheduler, { defaultState: runExport([{ type: 'schedule', value: { frequency: 'monthly' } }, { type: 'run' }, { type: 'finish' }, { type: 'enabled' }]) }),
    html(exporter.DataExportScheduler, { defaultState: { ...exporter.initialSchedulerState, included: [], failedOnly: true } })
  ],
  'block-ai-agent-playground-split': [
    html(agent.AiAgentPlaygroundSplit, { defaultState: runAgent([{ type: 'prompt', value: ' ' }]) }),
    html(agent.AiAgentPlaygroundSplit, { defaultState: runAgent([{ type: 'tool', id: 'search_stock' }, { type: 'temperature', value: 0.9 }, { type: 'run' }]) }),
    html(agent.AiAgentPlaygroundSplit, { defaultState: runAgent([{ type: 'case', value: 'order' }, { type: 'run' }, { type: 'seek', value: 3 }]) })
  ]
}

const renders = (id: string) => [html(wave8BlockComponents[id].Demo), ...states[id]]

describe('Wave 8 导出契约', () => {
  it('8 个区块与 8 条 metadata 的 ID、顺序完全一致，且不与注册表重名', () => {
    expect(Object.keys(wave8BlockComponents)).toEqual(ids)
    expect(wave8BlockMetadata.map(m => m.id)).toEqual(ids)
    const others = registry.items.filter(i => !(i.category === 'page-block' && ids.includes(i.id))).map(i => i.id)
    expect(others.filter(i => ids.includes(i))).toEqual([])
  })

  it.each(ids)('%s：条目完整，零参与多态均可正常 SSR 渲染', id => {
    const entry = wave8BlockComponents[id]
    expect(Object.keys(entry).sort()).toEqual(['Demo', 'codeSnippet', 'id'])
    expect(entry.id).toBe(id)
    for (const out of renders(id)) {
      expect(out).toMatch(/^<section aria-label="[^"]+"/)
      expect(out).toMatch(/<h2/)
      expect(out).not.toMatch(/NaN|\[object Object\]|undefined/)
    }
  })

  it.each(ids)('%s：codeSnippet 源自真实文件，仅依赖 react 与 lucide-react', id => {
    const { codeSnippet, Demo } = wave8BlockComponents[id]
    const imports = [...codeSnippet.matchAll(/from '([^']+)'/g)].map(m => m[1])
    expect(imports.length).toBeGreaterThan(0)
    expect(imports.filter(i => i !== 'react' && i !== 'lucide-react')).toEqual([])
    expect(codeSnippet).toContain(`export function ${Demo.name}(`)
  })
})

describe('Wave 8 metadata 契约', () => {
  const rule = schema.properties.items.items
  const tokens = new Map(tokenRegistry.tokens.map(t => [t.path, t.css]))
  const presets = readdirSync(resolve(root, 'presets')).map(f => f.replace('.preset.json', '')).sort()

  it.each(ids)('%s：字段齐全，符合 v1 schema 且覆盖全部 20 套预设', id => {
    const { showpiece, ...item } = wave8BlockMetadata.find(m => m.id === id)!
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
    const { snippet, tokensUsed } = wave8BlockMetadata.find(m => m.id === id)!
    expect(new Set(tokensUsed).size).toBe(tokensUsed.length)
    const declared = tokensUsed.map(path => tokens.get(path))
    expect(declared).not.toContain(undefined)
    const used = [...snippet.matchAll(/var\((--[\w-]+)\)/g)].map(m => m[1])
    expect(new Set(used)).toEqual(new Set(declared))
    expect(snippet).not.toMatch(/#[\da-f]{3,8}\b|(?:rgba?|hsla?|oklch)\(/i)
  })
})

describe('Wave 8 地标与无障碍', () => {
  it.each(ids)('%s：源码、snippet 与所有渲染态均零 main 地标', id => {
    expect(wave8BlockComponents[id].codeSnippet).not.toMatch(MAIN)
    expect(wave8BlockMetadata.find(m => m.id === id)!.snippet).not.toMatch(MAIN)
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

describe('Wave 8 静态门禁', () => {
  it.each(ids)('%s：零裸色、零 Tailwind 任意值、无 dark: 改色', id => {
    const code = wave8BlockComponents[id].codeSnippet
    expect(code).not.toMatch(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/i)
    expect(code).not.toMatch(/(?<![\w-])(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/i)
    expect(code).not.toMatch(/(?<![\w-])(?:bg|text|border|ring|fill|stroke|outline|accent|decoration|divide)-(?:white|black|[a-z]+-(?:50|[1-9]00|950))(?![\w-])/)
    expect(code).not.toMatch(/[a-z]-\[/)
    expect(code).not.toMatch(/\bdark:/)
  })

  it.each(ids)('%s：基于容器查询响应，过渡均遵循 prefers-reduced-motion', id => {
    const code = wave8BlockComponents[id].codeSnippet
    expect(code).toMatch(/@container/)
    expect(code).toMatch(/(?<![\w-])@(?:xl|2xl|3xl|4xl|5xl):/)
    // Tailwind v4 的反向容器查询是 @max-2xl:，写成 max-@2xl: 会静默失效
    expect(code).not.toMatch(/max-@/)
    expect(code).not.toMatch(/animate-|behavior: ?'smooth'/)
    for (const line of code.split('\n')) {
      if (/(?<![\w-])transition-(?!none)/.test(line)) expect(line).toContain('motion-reduce:transition-none')
    }
  })

  it('verify-invariants.mjs 对 wave8-blocks 全部 10 个文件 0 errors / 0 warnings', () => {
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

describe('Wave 8 源码约束', () => {
  it.each(ids)('%s：源码与文案不含 Emoji', id => {
    const { snippet, name, a11y } = wave8BlockMetadata.find(m => m.id === id)!
    for (const s of [wave8BlockComponents[id].codeSnippet, snippet, name, a11y.keyboard, a11y.reducedMotion]) expect(s).not.toMatch(/\p{Extended_Pictographic}/u)
  })

  it.each(ids)('%s：所有可点击元素都是原生控件，焦点样式不缺失', id => {
    const code = wave8BlockComponents[id].codeSnippet
    expect(code).not.toMatch(/<(?:div|span|li|td|tr|p)\b[^>]*\bonClick=/)
    for (const out of renders(id)) {
      for (const [tag] of out.matchAll(/<(?:button|select|textarea|summary)\b[^>]*>/g)) expect(tag).toContain('focus-visible:outline-2')
      expect(out).not.toMatch(/tabindex="[1-9]/i)
      for (const [tag] of out.matchAll(/<button\b[^>]*>/g)) expect(tag).toMatch(/ type="(?:button|submit)"/)
    }
  })

  it.each(ids)('%s：没有写死的大宽度，窄屏默认单列', id => {
    const code = wave8BlockComponents[id].codeSnippet
    expect(code).not.toMatch(/(?<![\w-])(?:min-w|w)-(?:screen|[6-9]\d|\d{3,})(?![\w-])/)
    expect(code).toMatch(/grid-cols-1/)
    // fieldset 默认不小于内容宽度，缺少 min-w-0 时长变量名会把 320px 页面撑宽
    for (const out of renders(id)) for (const [tag] of out.matchAll(/<fieldset\b[^>]*>/g)) expect(tag).toMatch(/(?<![\w-])min-w-0(?![\w-])/)
  })
})

describe('1. 链路追踪面板', () => {
  const [slow, failed] = traces.TRACES

  it('子节点都落在父节点时间范围内，展开顺序覆盖全部节点', () => {
    for (const t of traces.TRACES) {
      for (const s of t.spans.filter(x => x.parent)) {
        const p = t.spans.find(x => x.id === s.parent)!
        expect(s.start, s.id).toBeGreaterThanOrEqual(p.start)
        expect(s.start + s.dur, s.id).toBeLessThanOrEqual(p.start + p.dur)
      }
      expect(traces.flatten(t.spans)).toHaveLength(t.spans.length)
    }
  })

  it('关键路径各段首尾相接，合计等于总耗时', () => {
    for (const t of traces.TRACES) {
      const path = traces.criticalPath(t)
      expect(path[0].from).toBe(0)
      path.slice(1).forEach((p, i) => expect(p.from).toBe(path[i].to))
      expect(path.reduce((n, p) => n + p.to - p.from, 0)).toBe(traces.rootOf(t).dur)
    }
  })

  it('并行节点里只有较慢的一个影响总耗时，瓶颈指向等锁的更新语句', () => {
    const path = traces.criticalPath(slow)
    expect(traces.criticalMs(path, 'a7')).toBe(0)
    expect(traces.criticalMs(path, 'a8')).toBe(160)
    expect(traces.bottleneck(slow).id).toBe('a6')
  })

  it('自身耗时对并行子节点只扣一次', () => {
    const span = (id: string, parent: string | null, start: number, dur: number): traces.Span => ({ id, parent, name: id, service: 'db', start, dur })
    const list = [span('p', null, 0, 100), span('x', 'p', 10, 40), span('y', 'p', 30, 40)]
    expect(traces.selfTime(list, list[0])).toBe(40)
    expect(traces.selfTime(list, list[1])).toBe(40)
  })

  it('延迟与出错筛选可叠加，当前链路被筛掉时换到首个结果', () => {
    expect(traces.visibleTraces({ min: 300, errorsOnly: false })).toHaveLength(3)
    expect(traces.visibleTraces({ min: 1000, errorsOnly: true }).map(t => t.id)).toEqual([failed.id])
    expect(runTrace([{ type: 'open', id: 'a6' }, { type: 'errors-only' }])).toMatchObject({ trace: failed.id, span: null, cursor: 'b1' })
  })

  it('瀑布只有一个 Tab 停靠点，方向键在首尾停住', () => {
    const rows = traces.flatten(slow.spans).map(r => r.span.id)
    expect(traces.moveCursor(rows, rows[0], 'ArrowUp')).toBe(rows[0])
    expect(traces.moveCursor(rows, rows[0], 'ArrowDown')).toBe(rows[1])
    expect(traces.moveCursor(rows, rows[2], 'End')).toBe(rows.at(-1))
    expect(traces.moveCursor(rows, rows[2], 'Enter')).toBeNull()
    expect(count(html(traces.ObservabilityTracesPanel), /<button[^>]*data-span[^>]*tabindex="0"/gi)).toBe(1)
  })

  it('抽屉随节点打开，再次点击或关闭后收起', () => {
    const open = runTrace([{ type: 'open', id: 'a6' }])
    expect(html(traces.ObservabilityTracesPanel)).not.toContain('data-drawer')
    expect(html(traces.ObservabilityTracesPanel, { defaultState: open })).toContain('data-drawer="a6"')
    expect(runTrace([{ type: 'open', id: 'a6' }], open).span).toBeNull()
    expect(runTrace([{ type: 'close' }], open)).toMatchObject({ span: null, cursor: 'a6' })
  })
})

describe('2. 订阅升级流程', () => {
  const pro = upgrade.planOf('pro')

  it('年付免两个月，旧方案按剩余天数抵扣', () => {
    expect(upgrade.quoteFor(pro, 'monthly', 8)).toMatchObject({ list: 47200, discount: 0, credit: 9280, due: 37920, carry: 0, renewsOn: '2026-08-21' })
    expect(upgrade.quoteFor(pro, 'yearly', 8)).toMatchObject({ list: 566400, discount: 94400, renewal: 472000, due: 462720, renewsOn: '2027-07-21' })
  })

  it('抵扣大于应付时不会出现负数，差额留作余额', () => {
    const q = upgrade.quoteFor({ ...pro, price: 100 }, 'monthly', 6)
    expect(q).toMatchObject({ due: 0, carry: 9280 - 600 })
  })

  it('续费日期遇到短月取月末', () => {
    expect(upgrade.addMonths('2027-01-31', 1)).toBe('2027-02-28')
    expect(upgrade.addMonths('2026-12-15', 1)).toBe('2027-01-15')
  })

  it('席位受成员数与方案上限约束，加减按钮不越界', () => {
    expect(upgrade.seatProblem('5', pro)).toContain('6 人')
    expect(upgrade.seatProblem('51', pro)).toContain('50')
    expect(upgrade.seatProblem('8.5', pro)).toContain('整数')
    expect(upgrade.seatProblem('50', pro)).toBe('')
    expect(runFlow([{ type: 'seats', value: '6' }, { type: 'step-seats', by: -1 }]).seats).toBe('6')
    expect(runFlow([{ type: 'seats', value: '99' }, { type: 'step-seats', by: 1 }]).seats).toBe('50')
  })

  it('没有变化或席位有误时不能继续，确认阶段金额锁定', () => {
    expect(runFlow([{ type: 'plan', value: 'basic' }, { type: 'pay', value: 'monthly' }, { type: 'review' }]).step).toBe('choose')
    expect(runFlow([{ type: 'seats', value: '' }, { type: 'review' }]).step).toBe('choose')
    const review = runFlow([{ type: 'review' }])
    expect(runFlow([{ type: 'plan', value: 'enterprise' }], review)).toEqual(review)
    expect(runFlow([{ type: 'confirm' }], review).step).toBe('done')
    expect(runFlow([{ type: 'confirm' }]).step).toBe('choose')
  })

  it('切换周期与席位后费用明细同步更新', () => {
    expect(html(upgrade.SubscriptionUpgradeFlow)).toContain('data-due="462720"')
    expect(html(upgrade.SubscriptionUpgradeFlow, { defaultState: runFlow([{ type: 'pay', value: 'monthly' }, { type: 'step-seats', by: 1 }]) })).toContain(`data-due="${5900 * 9 - 9280}"`)
    expect(upgrade.yuan(37920)).toBe('¥379.20')
  })
})

describe('3. 版本发布日志', () => {
  it('版本按数值比较，列表从新到旧', () => {
    expect(notes.compareVersions('2.10.0', '2.9.1')).toBeGreaterThan(0)
    expect(notes.compareVersions('3.0.0', '3.0.0')).toBe(0)
    const versions = notes.RELEASES.map(r => r.version)
    expect(versions).toEqual(versions.toSorted((a, b) => notes.compareVersions(b, a)))
  })

  it('标签多选取并集，没有匹配变更的版本整条隐藏', () => {
    expect(notes.filterReleases(['breaking'], '').map(r => r.version)).toEqual(['3.0.0', '2.8.0'])
    const both = notes.filterReleases(['breaking', 'fix'], '')
    expect(new Set(both.flatMap(r => r.changes).map(c => c.type))).toEqual(new Set(['breaking', 'fix']))
    const out = html(notes.ReleaseNotesChangelog, { defaultState: runNotes([{ type: 'toggle', value: 'breaking' }]) })
    expect(count(out, /data-change="breaking"/g)).toBe(3)
    expect(out).not.toContain('data-change="fix"')
  })

  it('按正在使用的版本给出升级建议', () => {
    expect(notes.upgradeAdvice('2.7.3')).toBe('从 2.7.3 升级到 3.0.0，有 3 处写法要改')
    expect(notes.upgradeAdvice('2.9.1')).toContain('2 处')
    expect(notes.upgradeAdvice('3.0.0')).toContain('最新')
    expect(html(notes.ReleaseNotesChangelog, { defaultState: runNotes([{ type: 'from', value: '3.0.0' }]) })).toContain('data-empty="true"')
  })

  it('每个不兼容变更都附带改法', () => {
    for (const c of notes.RELEASES.flatMap(r => r.changes)) expect(Boolean(c.migrate)).toBe(c.type === 'breaking')
  })

  it('订阅校验邮箱，成功后反馈范围与地址，可取消', () => {
    expect(runNotes([{ type: 'subscribe' }]).error).toContain('请填写')
    expect(runNotes([{ type: 'email', value: 'me@example' }, { type: 'subscribe' }])).toMatchObject({ subscribed: null })
    const ok = runNotes([{ type: 'email', value: ' me@example.com ' }, { type: 'scope', value: 'breaking' }, { type: 'subscribe' }])
    expect(ok.subscribed).toEqual({ email: 'me@example.com', scope: 'breaking' })
    expect(text(html(notes.ReleaseNotesChangelog, { defaultState: ok }))).toContain('只在有不兼容变更时，会发邮件到 me@example.com')
    expect(runNotes([{ type: 'unsubscribe' }], ok).subscribed).toBeNull()
  })
})

describe('4. 帮助中心工单', () => {
  it('每个分类都有自查文档，描述里的关键词会提升排序', () => {
    for (const t of help.TOPIC_IDS) expect(help.suggestDocs(t, '').length).toBeGreaterThan(0)
    expect(help.suggestDocs('network', '')[0].id).toBe('offline')
    expect(help.suggestDocs('network', '总是收不到开门通知')[0].id).toBe('notify')
  })

  it('紧急只用于门锁打不开或锁不上，并且必须留手机号', () => {
    const base: help.Fields = { priority: 'urgent', detail: '手指按上去没有任何反应', email: 'me@example.com', phone: '' }
    expect(Object.keys(help.validateTicket('finger', base))).toEqual(['priority', 'phone'])
    expect(Object.keys(help.validateTicket('locked', base))).toEqual(['phone'])
    expect(help.validateTicket('finger', { ...base, priority: 'normal' })).toEqual({})
    expect(help.validateTicket('finger', { ...base, priority: 'normal', phone: '123' }).phone).toContain('11 位')
  })

  it('修正一项只撤下对应错误', () => {
    const s = runHelp([{ type: 'submit' }])
    expect(Object.keys(s.errors)).toEqual(['detail', 'email'])
    expect(Object.keys(runHelp([{ type: 'field', name: 'email', value: 'a' }], s).errors)).toEqual(['detail'])
    expect(s.receipt).toBeNull()
  })

  it('回执带上试过的办法与回复时限，编号递增且保留联系方式', () => {
    const s = runHelp([...TICKET, { type: 'submit' }])
    expect(s.receipt).toMatchObject({ no: 'HY0721001', tried: ['门锁没电时从外面开门'] })
    expect(text(html(help.HelpCenterTicketForm, { defaultState: s }))).toContain('15 分钟内打电话给你')
    const again = runHelp([{ type: 'restart' }], s)
    expect(again).toMatchObject({ receipt: null, tried: [], fields: { email: 'me@example.com', detail: '' } })
    expect(runHelp([...TICKET, { type: 'submit' }], again).receipt?.no).toBe('HY0721002')
  })

  it('自查解决后不生成工单', () => {
    const s = runHelp([{ type: 'solved', id: 'power' }])
    expect(s.receipt).toBeNull()
    expect(html(help.HelpCenterTicketForm, { defaultState: s })).not.toContain('<form')
  })
})

describe('5. 设计令牌检视', () => {
  const css = new Set(tokenRegistry.tokens.map(t => t.css))

  it('引用的变量全部在注册表登记，ID 唯一，四个分组都有内容', () => {
    for (const t of inspector.TOKENS) {
      const vars = [...`${t.value} ${t.on ?? ''}`.matchAll(/--[\w-]+/g)].map(m => m[0])
      expect(vars.length).toBeGreaterThan(0)
      expect(vars.filter(v => !css.has(v)), t.id).toEqual([])
    }
    expect(new Set(inspector.TOKENS.map(t => t.id)).size).toBe(inspector.TOKENS.length)
    for (const g of inspector.GROUP_IDS) expect(inspector.searchTokens('', g).length).toBeGreaterThan(0)
  })

  it('可按中文名、用途、变量名与工具类检索，并与分组叠加', () => {
    expect(inspector.searchTokens('--primary', 'all').map(t => t.id)).toEqual(['primary'])
    expect(inspector.searchTokens('按钮 圆角', 'all').map(t => t.id)).toEqual(['rounded-md'])
    expect(inspector.searchTokens('H-CONTROL', 'space')).toHaveLength(3)
    expect(inspector.searchTokens('主色', 'radius')).toEqual([])
  })

  it('三种复制格式，派生值给出所依赖的变量', () => {
    const primary = inspector.tokenOf('primary')
    expect([inspector.copyText(primary, 'value'), inspector.copyText(primary, 'name'), inspector.copyText(primary, 'class')]).toEqual(['var(--primary)', '--primary', 'bg-primary'])
    expect(inspector.copyText(inspector.tokenOf('text-lg'), 'name')).toBe('--density-text-base, --typo-scale-ratio')
  })

  it('复制后给出反馈并选中该令牌，换格式后反馈作废', () => {
    const s = runInspect([{ type: 'copied', id: 'ring' }])
    expect(s).toMatchObject({ selected: 'ring', copied: 'ring', notice: '已复制 var(--ring)' })
    expect(runInspect([{ type: 'format', value: 'class' }], s)).toMatchObject({ copied: null, notice: '' })
    expect(runInspect([{ type: 'copy-failed', id: 'ring' }]).notice).toContain('手动复制')
    expect(inspector.tidy('13.33333px')).toBe('13.33px')
  })
})

describe('6. 企业 SSO 与安全策略', () => {
  it('切换协议换成对应字段，已填内容保留，测试结果作废', () => {
    const s = runSso([...TESTED, { type: 'enforce-sso' }, { type: 'protocol', value: 'oidc' }])
    expect(s).toMatchObject({ test: 'idle', draft: { protocol: 'oidc', enforceSso: false } })
    const out = html(sso.OrgSsoSecuritySettings, { defaultState: s })
    expect(out).toContain('data-field="issuer"')
    expect(out).not.toContain('data-field="cert"')
    expect(runSso([{ type: 'protocol', value: 'saml' }], s).draft.values).toEqual(sso.initialSecurityState.draft.values)
  })

  it('连接配置逐项校验，有误时不会开始测试', () => {
    const s = runSso([{ type: 'value', key: 'ssoUrl', value: 'http://idp.example' }, { type: 'value', key: 'cert', value: 'MIIC' }, { type: 'test' }])
    expect(Object.keys(s.errors)).toEqual(['ssoUrl', 'cert'])
    expect(s.test).toBe('idle')
    expect(Object.keys(runSso([{ type: 'protocol', value: 'oidc' }, { type: 'save' }]).errors)).toEqual(['issuer', 'clientId'])
  })

  it('域名未验证或未通过测试时不能强制单点登录', () => {
    expect(runSso([{ type: 'enforce-sso' }]).draft.enforceSso).toBe(false)
    expect(sso.ssoBlockers({ domains: [], test: 'idle' })).toHaveLength(2)
    expect(runSso([...TESTED, { type: 'enforce-sso' }]).draft.enforceSso).toBe(true)
    expect(runSso([...TESTED, { type: 'enforce-sso' }, { type: 'value', key: 'entityId', value: 'x' }]).draft.enforceSso).toBe(false)
  })

  it('域名状态：等待中可通过，记录错误仍失败，重复与非法域名被拒绝', () => {
    const check = (name: string) => runSso([{ type: 'check', name }, { type: 'check-done' }]).domains.find(d => d.name === name)!.status
    expect(check('hz-tax.example')).toBe('verified')
    expect(check('hengzhun-sh.example')).toBe('failed')
    const { domains } = sso.initialSecurityState
    expect(sso.domainProblem('HengZhun.example', domains)).toContain('已经添加')
    expect(sso.domainProblem('https://a.com', domains)).toContain('只填域名')
    expect(runSso([{ type: 'new-domain', value: ' New.example ' }, { type: 'add-domain' }]).domains.at(-1)).toMatchObject({ name: 'new.example', status: 'pending' })
  })

  it('强制 MFA 在保存前说明影响，保存与放弃都能收起操作栏', () => {
    const s = runSso([{ type: 'mfa' }, { type: 'grace', value: 14 }])
    expect(sso.impactOf(s.saved, s.draft)).toEqual(['9 人还没设置二次验证，14 天后必须完成设置'])
    const out = html(sso.OrgSsoSecuritySettings, { defaultState: s })
    expect(out).toContain('data-dirty="true"')
    expect(count(out, /role="switch" aria-checked="true"/g)).toBe(1)
    expect(sso.isDirty(runSso([{ type: 'save' }], s))).toBe(false)
    expect(runSso([{ type: 'discard' }], s).draft.mfa).toBe(false)
  })
})

describe('7. 定时数据导出', () => {
  const next = (value: Partial<exporter.Schedule>) => exporter.formatTime(exporter.nextRun({ ...exporter.initialSchedulerState.schedule, ...value }), true)

  it('下次执行严格晚于现在，覆盖每天、每周与每月', () => {
    expect(next({ time: '14:06' })).toBe('7月21日（周二） 14:06')
    expect(next({ time: '14:05' })).toBe('7月22日（周三） 14:05')
    expect(next({ frequency: 'weekly', weekday: 2, time: '06:30' })).toBe('7月28日（周二） 06:30')
    expect(next({ frequency: 'monthly', monthDay: 20 })).toBe('8月20日（周四） 06:30')
  })

  it('时间清空或非法时保留原值', () => {
    for (const time of ['', '25:00']) expect(runExport([{ type: 'schedule', value: { time } }]).schedule.time).toBe('06:30')
  })

  it('脱敏规则遮住关键信息，预览默认不出现明文', () => {
    const [row] = exporter.SAMPLE
    const show = (id: exporter.FieldId) => exporter.cellOf(exporter.FIELDS.find(f => f.id === id)!, row[id], exporter.initialSchedulerState.masked)
    expect([show('owner'), show('phone'), show('address')]).toEqual(['周**', '138****5521', '杭州市拱墅区***'])
    expect(html(exporter.DataExportScheduler)).not.toContain(row.phone)
    const plain = runExport([{ type: 'mask', id: 'phone' }])
    expect(exporter.exposedFields(plain).map(f => f.id)).toEqual(['phone'])
    expect(html(exporter.DataExportScheduler, { defaultState: plain })).toContain(row.phone)
  })

  it('重新勾选个人信息时恢复脱敏', () => {
    const s = runExport([{ type: 'mask', id: 'phone' }, { type: 'include', id: 'phone' }, { type: 'include', id: 'phone' }])
    expect(s.included).toContain('phone')
    expect(exporter.exposedFields(s)).toEqual([])
  })

  it('试跑按开始时的配置写入记录，进行中不重复触发，没有字段不能运行', () => {
    const running = runExport([{ type: 'format', value: 'json' }, { type: 'run' }])
    expect(runExport([{ type: 'run' }], running)).toBe(running)
    const done = runExport([{ type: 'format', value: 'csv' }, { type: 'finish' }], running)
    expect(done.history).toHaveLength(5)
    expect(done.history[0]).toMatchObject({ id: 5, trigger: 'trial', format: 'json', rows: exporter.ROWS_PER_RUN })
    expect(runExport([{ type: 'run' }], { ...exporter.initialSchedulerState, included: [] }).running).toBeNull()
    expect(exporter.estimateSize(exporter.initialSchedulerState)).toBe(exporter.initialSchedulerState.history[0].size)
  })

  it('历史记录可只看失败', () => {
    const out = html(exporter.DataExportScheduler, { defaultState: runExport([{ type: 'failed-only' }]) })
    expect(count(out, /data-run=/g)).toBe(1)
    expect(out).toContain('接收服务器拒绝连接')
  })
})

describe('8. AI Agent 调试工作台', () => {
  const D = agent.initialPlaygroundState.config
  const kinds = (patch: Partial<agent.Config>) => agent.buildRun({ ...D, ...patch }).map(s => s.tool ? `${s.kind}:${s.tool}` : s.kind)

  it('系统提示决定是否先征得同意，去掉后才会直接预留', () => {
    expect(kinds({})).toEqual(['think', 'tool:search_stock', 'think', 'answer'])
    expect(kinds({ prompt: '你是客服' })).toEqual(['think', 'tool:search_stock', 'tool:hold_book', 'answer'])
  })

  it('关闭的工具不会被调用，轨迹里说明缺少什么', () => {
    expect(kinds({ tools: [] })).toEqual(['think', 'blocked:search_stock', 'answer'])
    expect(kinds({ prompt: '你是客服', tools: ['search_stock'] })).toContain('blocked:hold_book')
    expect(kinds({ case: 'order', tools: ['hold_book'] })).toEqual(['think', 'blocked:get_order', 'answer'])
  })

  it('同样的配置结果相同，温度只影响措辞', () => {
    expect(agent.buildRun(D)).toEqual(agent.buildRun({ ...D }))
    const answers = [0.2, 0.5, 0.9].map(temperature => agent.buildRun({ ...D, temperature }).at(-1)!.body)
    expect(new Set(answers).size).toBe(3)
    expect(runAgent([{ type: 'temperature', value: 0.30000000000000004 }]).config.temperature).toBe(0.3)
    expect(runAgent([{ type: 'temperature', value: 9 }]).config.temperature).toBe(1)
  })

  it('回放逐步推进，到末尾自动停止，再次播放从头开始', () => {
    let s = runAgent([{ type: 'run' }])
    expect(s).toMatchObject({ shown: 1, playing: true })
    s = runAgent([{ type: 'tick' }, { type: 'tick' }, { type: 'tick' }], s)
    expect(s).toMatchObject({ shown: 4, playing: false })
    expect(runAgent([{ type: 'play' }], s)).toMatchObject({ shown: 1, playing: true })
    expect(runAgent([{ type: 'seek', value: 99 }], s).shown).toBe(4)
    expect(runAgent([{ type: 'play' }, { type: 'seek', value: 2 }, { type: 'tick' }], s)).toMatchObject({ shown: 2, playing: false })
  })

  it('改动配置后提示结果过期，工具关掉再打开不算改动', () => {
    const s = runAgent([{ type: 'tool', id: 'get_order' }])
    expect(html(agent.AiAgentPlaygroundSplit, { defaultState: s })).toContain('data-stale="true"')
    expect(agent.isStale(runAgent([{ type: 'tool', id: 'get_order' }], s))).toBe(false)
    expect(agent.isStale(runAgent([{ type: 'run' }], s))).toBe(false)
  })

  it('只渲染已回放的步骤，且恰有一个当前步骤', () => {
    const out = html(agent.AiAgentPlaygroundSplit, { defaultState: runAgent([{ type: 'seek', value: 2 }]) })
    expect(count(out, /data-step=/g)).toBe(2)
    expect(count(out, /aria-current="step"/g)).toBe(1)
  })
})
