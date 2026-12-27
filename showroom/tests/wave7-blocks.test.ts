import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import registry from '../../registry/components-registry.json'
import tokenRegistry from '../../registry/token-registry.json'
import schema from '../../schemas/components-registry.v1.schema.json'
import { wave7BlockComponents, wave7BlockMetadata } from '../src/components-kit/wave7-blocks'
import * as prompts from '../src/components-kit/wave7-blocks/ai-prompt-library-gallery'
import * as cohort from '../src/components-kit/wave7-blocks/analytics-cohort-retention'
import * as api from '../src/components-kit/wave7-blocks/docs-api-reference-split'
import * as mail from '../src/components-kit/wave7-blocks/email-campaign-builder'
import * as voting from '../src/components-kit/wave7-blocks/feedback-feature-voting'
import * as track from '../src/components-kit/wave7-blocks/order-tracking-timeline'
import * as quota from '../src/components-kit/wave7-blocks/saas-usage-quota-panel'
import * as audit from '../src/components-kit/wave7-blocks/team-activity-audit-feed'

const ids = [
  'block-analytics-cohort-retention',
  'block-email-campaign-builder',
  'block-order-tracking-timeline',
  'block-saas-usage-quota-panel',
  'block-docs-api-reference-split',
  'block-team-activity-audit-feed',
  'block-feedback-feature-voting',
  'block-ai-prompt-library-gallery'
]

const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave7-blocks'
const html = <P extends object>(c: ComponentType<P>, props?: P) => renderToStaticMarkup(createElement(c, props as P))
const text = (markup: string) => markup.replace(/<[^>]+>/g, '')
const count = (markup: string, pattern: RegExp) => [...markup.matchAll(pattern)].length
const MAIN = /<main\b|role=["'{]+main\b/i

const runner = <S, A>(reducer: (s: S, a: A) => S, initial: S) => (actions: A[], from: S = initial) => actions.reduce(reducer, from)
const runCohort = runner(cohort.retentionReducer, cohort.initialRetentionState)
const runMail = runner(mail.builderReducer, mail.initialBuilderState)
const runTrack = runner(track.trackingReducer, track.initialTrackingState)
const runQuota = runner(quota.quotaReducer, quota.initialQuotaState)
const runApi = runner(api.apiReducer, api.initialApiState)
const runAudit = runner(audit.feedReducer, audit.initialFeedState)
const runVoting = runner(voting.votingReducer, voting.initialVotingState)
const runPrompts = runner(prompts.libraryReducer, prompts.initialLibraryState)

const FILED: track.TrackingAction[] = [
  { type: 'open-appeal' },
  { type: 'field', name: 'reason', value: '物流长时间没有更新' },
  { type: 'field', name: 'detail', value: '桌面板停了两天没动，周末就要用了' },
  { type: 'field', name: 'phone', value: '138 0000 0000' },
  { type: 'submit' }
]
const IDEA: voting.VotingAction[] = [{ type: 'title', value: '按标签统计支出' }, { type: 'detail', value: '想知道养猫一个月花了多少钱' }]

const states: Record<string, string[]> = {
  'block-analytics-cohort-retention': [
    html(cohort.AnalyticsCohortRetention, { defaultState: runCohort([{ type: 'unit', value: 'month' }]) }),
    html(cohort.AnalyticsCohortRetention, { defaultState: runCohort([{ type: 'shade', value: 'diff' }, { type: 'select', row: 3, period: 5 }]) })
  ],
  'block-email-campaign-builder': [
    html(mail.EmailCampaignBuilder, { defaultState: runMail([{ type: 'sample', value: 1 }, { type: 'edit', field: 'subject', value: '{{昵称}}，你好' }, { type: 'test-to', value: 'me@example.com' }, { type: 'send' }]) }),
    html(mail.EmailCampaignBuilder, { defaultState: runMail([{ type: 'audience', value: 'fresh' }, { type: 'device', value: 'desktop' }, { type: 'test-to', value: 'me@example.com' }, { type: 'send' }]) })
  ],
  'block-order-tracking-timeline': [
    html(track.OrderTrackingTimeline, { defaultState: runTrack([{ type: 'open-appeal' }, { type: 'submit' }]) }),
    html(track.OrderTrackingTimeline, { defaultState: runTrack(FILED) }),
    html(track.OrderTrackingTimeline, { defaultState: runTrack([{ type: 'parcel', id: 'lamp' }, { type: 'expand' }]) })
  ],
  'block-saas-usage-quota-panel': [
    html(quota.SaasUsageQuotaPanel, { defaultState: runQuota([{ type: 'trial', value: 'starter' }]) }),
    html(quota.SaasUsageQuotaPanel, { defaultState: runQuota([{ type: 'cycle', value: 'previous' }, { type: 'pay', value: 'yearly' }, { type: 'trial', value: 'business' }, { type: 'switch' }]) })
  ],
  'block-docs-api-reference-split': [
    html(api.DocsApiReferenceSplit, { defaultState: runApi([{ type: 'value', name: 'minutes', value: '5' }, { type: 'send' }, { type: 'reply' }]) }),
    html(api.DocsApiReferenceSplit, { defaultState: runApi([{ type: 'endpoint', id: 'cancel' }, { type: 'send' }]) }),
    html(api.DocsApiReferenceSplit, { defaultState: runApi([{ type: 'endpoint', id: 'list' }, { type: 'lang', value: 'fetch' }]) })
  ],
  'block-team-activity-audit-feed': [
    html(audit.TeamActivityAuditFeed, { defaultState: runAudit([{ type: 'export' }, { type: 'risk-only' }, { type: 'toggle', id: 'A-20855' }]) }),
    html(audit.TeamActivityAuditFeed, { defaultState: runAudit([{ type: 'who', value: '沈既明' }, { type: 'kind', value: 'config' }]) })
  ],
  'block-feedback-feature-voting': [
    html(voting.FeedbackFeatureVoting, { defaultState: runVoting([{ type: 'submit' }]) }),
    html(voting.FeedbackFeatureVoting, { defaultState: runVoting([...IDEA, { type: 'submit' }, { type: 'title', value: '拍照识别小票' }]) })
  ],
  'block-ai-prompt-library-gallery': [
    html(prompts.AiPromptLibraryGallery, { defaultState: runPrompts([{ type: 'query', value: '不存在的模板' }]) }),
    html(prompts.AiPromptLibraryGallery, { defaultState: runPrompts([{ type: 'role', value: 'engineer' }, { type: 'example' }]) })
  ]
}

const renders = (id: string) => [html(wave7BlockComponents[id].Demo), ...states[id]]

describe('Wave 7 导出契约', () => {
  it('8 个区块与 8 条 metadata 的 ID、顺序完全一致，且不与注册表重名', () => {
    expect(Object.keys(wave7BlockComponents)).toEqual(ids)
    expect(wave7BlockMetadata.map(m => m.id)).toEqual(ids)
    const others = registry.items.filter(i => !(i.category === 'page-block' && ids.includes(i.id))).map(i => i.id)
    expect(others.filter(i => ids.includes(i))).toEqual([])
  })

  it.each(ids)('%s：条目完整，零参与多态均可正常 SSR 渲染', id => {
    const entry = wave7BlockComponents[id]
    expect(Object.keys(entry).sort()).toEqual(['Demo', 'codeSnippet', 'id'])
    expect(entry.id).toBe(id)
    for (const out of renders(id)) {
      expect(out).toMatch(/^<section [^>]*aria-labelledby=/)
      expect(out).toMatch(/<h2/)
      expect(out).not.toMatch(/NaN|\[object Object\]|undefined/)
    }
  })

  it.each(ids)('%s：codeSnippet 源自真实文件，仅依赖 react 与 lucide-react', id => {
    const { codeSnippet, Demo } = wave7BlockComponents[id]
    const imports = [...codeSnippet.matchAll(/from '([^']+)'/g)].map(m => m[1])
    expect(imports.length).toBeGreaterThan(0)
    expect(imports.filter(i => i !== 'react' && i !== 'lucide-react')).toEqual([])
    expect(codeSnippet).toContain(`export function ${Demo.name}(`)
  })
})

describe('Wave 7 metadata 契约', () => {
  const rule = schema.properties.items.items
  const tokens = new Map(tokenRegistry.tokens.map(t => [t.path, t.css]))
  const presets = readdirSync(resolve(root, 'presets')).map(f => f.replace('.preset.json', '')).sort()

  it.each(ids)('%s：字段齐全，符合 v1 schema 且覆盖全部 20 套预设', id => {
    const { showpiece, ...item } = wave7BlockMetadata.find(m => m.id === id)!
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
    const { snippet, tokensUsed } = wave7BlockMetadata.find(m => m.id === id)!
    expect(new Set(tokensUsed).size).toBe(tokensUsed.length)
    const declared = tokensUsed.map(path => tokens.get(path))
    expect(declared).not.toContain(undefined)
    const used = [...snippet.matchAll(/var\((--[\w-]+)\)/g)].map(m => m[1])
    expect(new Set(used)).toEqual(new Set(declared))
    expect(snippet).not.toMatch(/#[\da-f]{3,8}\b|(?:rgba?|hsla?|oklch)\(/i)
  })
})

describe('Wave 7 地标与无障碍', () => {
  it.each(ids)('%s：源码、snippet 与所有渲染态均零 main 地标', id => {
    expect(wave7BlockComponents[id].codeSnippet).not.toMatch(MAIN)
    expect(wave7BlockMetadata.find(m => m.id === id)!.snippet).not.toMatch(MAIN)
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

describe('Wave 7 静态门禁', () => {
  it.each(ids)('%s：零裸色、零 Tailwind 任意值、无 dark: 改色', id => {
    const code = wave7BlockComponents[id].codeSnippet
    expect(code).not.toMatch(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/i)
    expect(code).not.toMatch(/(?<![\w-])(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/i)
    expect(code).not.toMatch(/(?<![\w-])(?:bg|text|border|ring|fill|stroke|outline|accent|decoration|divide)-(?:white|black|[a-z]+-(?:50|[1-9]00|950))(?![\w-])/)
    expect(code).not.toMatch(/[a-z]-\[/)
    expect(code).not.toMatch(/\bdark:/)
  })

  it.each(ids)('%s：基于容器查询响应，过渡均遵循 prefers-reduced-motion', id => {
    const code = wave7BlockComponents[id].codeSnippet
    expect(code).toMatch(/@container/)
    expect(code).toMatch(/(?<![\w-])@(?:xl|2xl|3xl|4xl|5xl):/)
    // Tailwind v4 的反向容器查询是 @max-2xl:，写成 max-@2xl: 会静默失效
    expect(code).not.toMatch(/max-@/)
    expect(code).not.toMatch(/animate-|behavior: ?'smooth'/)
    for (const line of code.split('\n')) {
      if (/(?<![\w-])transition-(?!none)/.test(line)) expect(line).toContain('motion-reduce:transition-none')
    }
  })

  it('verify-invariants.mjs 对 wave7-blocks 全部 10 个文件 0 errors / 0 warnings', () => {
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

describe('1. 用户留存矩阵', () => {
  const week = cohort.COHORTS.week

  it('人数逐期不增，总体均值按加入人数加权且只算已到达的批次', () => {
    for (const list of Object.values(cohort.COHORTS)) {
      for (const c of list) expect(c.counts).toEqual(c.counts.toSorted((a, b) => b - a))
    }
    const list = [{ id: 'a', label: 'a', counts: [100, 50, 40] }, { id: 'b', label: 'b', counts: [300, 90] }]
    expect(cohort.periodMean(list, 1)).toBeCloseTo(140 / 400)
    expect(cohort.periodMean(list, 2)).toBeCloseTo(0.4)
  })

  it('行均值只与相同期数的总体均值比较，新批次不会因为期数少而虚高', () => {
    const same = [{ id: 'a', label: 'a', counts: [100, 50, 20] }, { id: 'b', label: 'b', counts: [100, 50] }]
    expect(cohort.rowMean(same[1])).toBeGreaterThan(cohort.rowMean(same[0]))
    expect(cohort.rowDelta(same, same[0])).toBeCloseTo(0)
    expect(cohort.rowDelta(same, same[1])).toBeCloseTo(0)
  })

  it('结论不采用只有一两期数据的批次', () => {
    expect(cohort.periodsOf(cohort.bestCohort(week))).toBeGreaterThanOrEqual(cohort.MIN_PERIODS)
    expect(cohort.bestCohort(week).id).toBe('w-0608')
    expect(cohort.bestCohort(cohort.COHORTS.month).id).toBe('m-04')
  })

  it('色阶边界含下限，两种着色都覆盖五档', () => {
    expect([0.249, 0.25, 0.35, 0.45, 0.55].map(v => cohort.levelOf(v, cohort.RATE_CUTS.week))).toEqual([0, 1, 2, 3, 4])
    const levels = (shade: cohort.Shade) => new Set([...html(cohort.AnalyticsCohortRetention, { defaultState: runCohort([{ type: 'shade', value: shade }]) }).matchAll(/data-level="(\d)"/g)].map(m => m[1]))
    expect(levels('rate').size).toBe(5)
    expect(levels('diff').size).toBe(5)
  })

  it('方向键不会走进尚未到来的格子，切换周期时选中格收敛', () => {
    expect(cohort.moveCell(week, { row: 0, period: 8 }, 'ArrowDown')).toEqual({ row: 1, period: 7 })
    expect(cohort.moveCell(week, { row: 7, period: 1 }, 'ArrowRight')).toEqual({ row: 7, period: 1 })
    expect(cohort.moveCell(week, { row: 2, period: 3 }, 'End')).toEqual({ row: 2, period: 6 })
    expect(cohort.moveCell(week, { row: 2, period: 3 }, 'Home')).toEqual({ row: 2, period: 1 })
    expect(cohort.moveCell(week, { row: 2, period: 3 }, 'a')).toBeNull()
    expect(runCohort([{ type: 'select', row: 7, period: 1 }, { type: 'unit', value: 'month' }])).toMatchObject({ row: 5, period: 1 })
  })

  it('矩阵只有一个 Tab 停靠点', () => {
    const out = html(cohort.AnalyticsCohortRetention)
    expect(count(out, /<button[^>]*data-cell[^>]*tabindex="0"/gi)).toBe(1)
    expect(count(out, /data-cell=/g)).toBe(36)
    expect(cohort.points(-0.0001)).toBe('0.0')
  })
})

describe('2. 营销邮件编辑器', () => {
  const [full, partial] = mail.AUDIENCES[0].samples

  it('变量按资料替换，缺值用默认文案，拆分后能还原原文', () => {
    const source = '{{姓名|书友}}买了{{ 上次买的书 }}和{{上次买的书|上次那本书}}{不是变量}'
    expect(mail.parseTemplate(source).map(x => x.raw).join('')).toBe(source)
    expect(mail.fillText(source, full)).toBe('许知微买了《海边的房间》和《海边的房间》{不是变量}')
    expect(mail.fillText(source, partial)).toBe('陆闻舟买了和上次那本书{不是变量}')
  })

  it('缺少资料的变量给出提醒，一键补上默认文案后消失', () => {
    const regular = mail.AUDIENCES[0]
    expect(mail.findIssues(regular.draft, regular)).toMatchObject([{ level: 'warning', name: '上次买的书' }])
    const fixed = runMail([{ type: 'fallback', name: '上次买的书' }])
    expect(fixed.drafts.regular.body).toContain('{{上次买的书|上次那本书}}')
    expect(mail.findIssues(fixed.drafts.regular, regular)).toEqual([])
  })

  it('变量插入到光标处并替换选区，各人群草稿互不影响', () => {
    const s = runMail([{ type: 'edit', field: 'cta', value: '你好朋友' }, { type: 'insert', field: 'cta', name: '姓名', start: 2, end: 4 }, { type: 'audience', value: 'lapsed' }])
    expect(s.drafts.regular.cta).toBe('你好{{姓名}}')
    expect(s.drafts.lapsed).toEqual(mail.AUDIENCES[2].draft)
  })

  it('主题按显示宽度截断，汉字算两格', () => {
    expect(mail.clipSubject('abcd', 4)).toBe('abcd')
    expect(mail.clipSubject('你好ab', 5)).toBe('你好a…')
  })

  it('测试发送校验邮箱、空主题与未知变量，成功后给出收件人', () => {
    const to: mail.BuilderAction = { type: 'test-to', value: ' me@example.com ' }
    expect(runMail([{ type: 'send' }]).testError).toContain('请填写')
    expect(runMail([{ type: 'test-to', value: 'me@example' }, { type: 'send' }]).testError).toContain('格式')
    expect(runMail([to, { type: 'edit', field: 'subject', value: ' ' }, { type: 'send' }]).testError).toContain('主题')
    const unknown = runMail([to, { type: 'edit', field: 'body', value: '{{昵称}}' }, { type: 'send' }])
    expect(unknown.sending).toBeNull()
    expect(unknown.testError).toContain('昵称')
    const sending = runMail([to, { type: 'send' }])
    expect(sending.sending).toBe('me@example.com')
    expect(runMail([{ type: 'sent' }], sending)).toMatchObject({ sending: null, notice: '测试邮件已发送到 me@example.com' })
  })

  it('用户输入始终按文本转义', () => {
    const out = html(mail.EmailCampaignBuilder, { defaultState: runMail([{ type: 'edit', field: 'body', value: '<img src=x>' }]) })
    expect(out).not.toContain('<img')
    expect(out).toContain('&lt;img src=x&gt;')
  })
})

describe('3. 物流全链路追踪', () => {
  it('每个包裹恰有一个当前阶段，延误与签收状态可读', () => {
    for (const p of track.PARCELS) {
      const out = html(track.OrderTrackingTimeline, { defaultState: runTrack([{ type: 'parcel', id: p.id }]) })
      expect(count(out, /aria-current="step"/g)).toBe(1)
      expect(count(out, /data-stage="done"/g)).toBe(p.stage === 4 ? 5 : p.stage)
      expect(out.includes('sr-only">，延误')).toBe(Boolean(p.delay))
    }
    expect(track.summarize(track.PARCELS)).toBe('3 个包裹，1 个已签收，1 个延误')
  })

  it('较早的动态默认收起，展开后数量完整', () => {
    expect(count(html(track.OrderTrackingTimeline), /data-event=/g)).toBe(track.RECENT_EVENTS)
    const open = html(track.OrderTrackingTimeline, { defaultState: runTrack([{ type: 'expand' }]) })
    expect(count(open, /data-event=/g)).toBe(track.PARCELS[0].events.length)
  })

  it('申诉原因随包裹状态变化', () => {
    const [desk, legs, lamp] = track.PARCELS.map(track.reasonsFor)
    expect(desk).toContain('物流长时间没有更新')
    expect(legs).not.toContain('物流长时间没有更新')
    expect(lamp).toContain('商品破损')
    expect(desk).not.toContain('商品破损')
  })

  it('申诉逐项校验，修正一项只撤下对应错误', () => {
    const s = runTrack([{ type: 'open-appeal' }, { type: 'submit' }])
    expect(Object.keys(s.errors)).toEqual(['reason', 'detail', 'phone'])
    const fixed = runTrack([{ type: 'field', name: 'reason', value: '收货地址填错了' }], s).errors
    expect(fixed.reason).toBeUndefined()
    expect(fixed.detail).toBeTruthy()
    const errors = track.validateAppeal({ reason: 'x', detail: '太短了', phone: '12345678901' })
    expect(errors.detail).toContain('再多写 7 个字')
    expect(errors.phone).toBeTruthy()
  })

  it('提交后按包裹保存，可撤回，编号不复用', () => {
    const filed = runTrack(FILED)
    expect(filed.appeals.desk.ticket).toBe('SS0721001')
    expect(filed.form).toBeNull()
    expect(runTrack([{ type: 'open-appeal' }], filed).form).toBeNull()
    expect(runTrack([{ type: 'parcel', id: 'legs' }, { type: 'parcel', id: 'desk' }], filed).appeals.desk).toBeDefined()
    expect(runTrack([{ type: 'withdraw' }, ...FILED], filed).appeals.desk.ticket).toBe('SS0721002')
  })
})

describe('4. 用量配额与超额预警', () => {
  const [current, previous] = quota.CYCLES
  const team = quota.planOf('team')

  it('API 从零累计，存储从期初存量推算，席位不推算，已结账期等于实际用量', () => {
    expect(quota.projected(current, 'api')).toBe(Math.round((1720000 / 21) * 31))
    expect(quota.projected(current, 'storage')).toBe(483)
    expect(quota.projected(current, 'seats')).toBe(27)
    for (const r of quota.RESOURCES) expect(quota.projected(previous, r.id)).toBe(previous.usage[r.id].used)
  })

  it('预警分为充足、接近、预计超额、已超额四级，并受预警线影响', () => {
    expect(quota.levelOf(current, 'api', team.quota.api, 90)).toBe('will-exceed')
    expect(quota.levelOf(current, 'api', 1000000, 90)).toBe('over')
    expect(quota.levelOf(previous, 'api', team.quota.api, 80)).toBe('near')
    expect(quota.levelOf(previous, 'api', team.quota.api, 90)).toBe('ok')
    expect(quota.runOutDay(current, 'api', team.quota.api)).toBe(25)
    expect(quota.runOutDay(current, 'storage', team.quota.storage)).toBeNull()
  })

  it('超额按整份向上取整计费，席位不足的方案不可用', () => {
    expect(quota.billFor(team, current, 'monthly')).toEqual({ base: 599, overage: 54 * 20, total: 1679, blocked: [] })
    expect(quota.billFor(quota.planOf('starter'), current, 'monthly').blocked.map(r => r.id)).toEqual(['seats'])
  })

  it('推荐随账期变化：用量高时升级更省，用量低时留在原方案', () => {
    expect(quota.cheapestPlan(current, 'monthly').id).toBe('business')
    expect(quota.cheapestPlan(previous, 'monthly').id).toBe('team')
    expect(text(html(quota.SaasUsageQuotaPanel, { defaultState: runQuota([{ type: 'trial', value: 'business' }]) }))).toContain('这期少付 ¥180')
  })

  it('切换方案可撤销，装不下现有成员时拒绝切换', () => {
    expect(runQuota([{ type: 'trial', value: 'starter' }, { type: 'switch' }]).plan).toBe('team')
    const upgraded = runQuota([{ type: 'trial', value: 'business' }, { type: 'switch' }])
    expect(upgraded).toMatchObject({ plan: 'business', previousPlan: 'team' })
    expect(html(quota.SaasUsageQuotaPanel, { defaultState: upgraded })).not.toContain('data-level="will-exceed"')
    expect(runQuota([{ type: 'undo' }], upgraded)).toMatchObject({ plan: 'team', trial: 'team', previousPlan: null })
  })
})

describe('5. API 参考与试运行', () => {
  const [list, create, update] = api.ENDPOINTS

  it('每个接口声明的状态码都有同源示例', () => {
    for (const e of api.ENDPOINTS) for (const status of e.statuses) expect(api.exampleReply(e, status).status, `${e.id} ${status}`).toBe(status)
  })

  it('先验密钥再验参数，参数错误逐项列出', () => {
    const bad = { ...api.initialValues(create), title: '', minutes: '1.5', start: '2026-02-30T10:00' }
    expect(api.simulate(create, bad, false).status).toBe(401)
    expect(api.simulate(create, bad, true).status).toBe(400)
    expect(Object.keys(api.paramErrors(create, bad))).toEqual(['title', 'start', 'minutes'])
    expect(api.simulate(update, { id: 'bk_1047' }, true).status).toBe(400)
  })

  it('时间重叠才算冲突，首尾相接可以预订', () => {
    const at = (start: string, minutes = '60') => api.simulate(create, { room: 'r-302', title: 'x', start, minutes }, true).status
    expect(at('2026-07-22T10:59')).toBe(409)
    expect(at('2026-07-22T09:30')).toBe(409)
    expect(at('2026-07-22T11:00')).toBe(201)
    expect(at('2026-07-22T09:00')).toBe(201)
  })

  it('列表支持筛选与截断', () => {
    expect(api.simulate(list, { room: 'r-302', date: '', limit: '1' }, true)).toMatchObject({ body: { total: 2, has_more: true, data: [{ id: 'bk_1042' }] } })
  })

  it('请求代码随参数更新，正确编码路径与引号', () => {
    const curl = api.requestCode(update, { id: 'a/b?', title: "it's", status: '' }, true, 'curl')
    expect(curl).toContain("/v1/bookings/a%2Fb%3F'")
    expect(curl).toContain("it'\\''s")
    expect(curl).not.toContain('"status"')
    expect(api.requestCode(list, api.initialValues(list), false, 'curl')).not.toContain('Authorization')
    expect(api.requestCode(create, api.initialValues(create), true, 'fetch')).toContain('"minutes": 45')
  })

  it('返回后自动切到实际状态，改动参数即标为过期，途中改动则作废', () => {
    const done = runApi([{ type: 'value', name: 'start', value: '2026-07-22T10:30' }, { type: 'send' }, { type: 'reply' }])
    expect(done).toMatchObject({ status: 409, sending: false, result: { status: 409, stale: false } })
    expect(html(api.DocsApiReferenceSplit, { defaultState: done })).toContain('data-source="live"')
    const edited = runApi([{ type: 'value', name: 'minutes', value: '30' }], done)
    expect(html(api.DocsApiReferenceSplit, { defaultState: edited })).toContain('data-source="stale"')
    expect(runApi([{ type: 'send' }, { type: 'authorized' }, { type: 'reply' }]).result).toBeNull()
  })
})

describe('6. 团队动态与审计流', () => {
  it('成员、动作类型与待复核可以叠加，不选类型等于全选', () => {
    expect(audit.filterEvents(audit.EVENTS, { who: '', kinds: [], riskOnly: false })).toHaveLength(audit.EVENTS.length)
    const s = runAudit([{ type: 'who', value: '梁以宁' }, { type: 'kind', value: 'export' }, { type: 'kind', value: 'login' }])
    expect(audit.filterEvents(s.events, s).map(e => e.id)).toEqual(['A-20931', 'A-20902'])
    expect(audit.isFiltered(runAudit([{ type: 'clear' }], s))).toBe(false)
  })

  it('按天分组并保持从新到旧', () => {
    expect(audit.groupByDay(audit.EVENTS).map(([day, list]) => [day, list.length])).toEqual([[0, 4], [1, 4], [2, 2]])
    expect(audit.EVENTS.map(e => e.id)).toEqual(audit.EVENTS.map(e => e.id).toSorted().reverse())
  })

  it('摘要的范围、合计与当前筛选一致，并列出待复核项', () => {
    const s = runAudit([{ type: 'risk-only' }])
    const summary = audit.summaryOf(audit.filterEvents(s.events, s), s)
    expect(summary).toContain('范围：全部成员，全部动作，仅待复核')
    expect(summary).toContain('合计：3 条，涉及 1 人')
    expect(summary.split('\n').filter(l => l.startsWith('A-'))).toHaveLength(3)
  })

  it('CSV 转义引号与逗号，并阻止公式执行', () => {
    expect(audit.csvCell('a,"b"')).toBe('"a,""b"""')
    expect(audit.csvCell('=1+1')).toBe("'=1+1")
    expect(audit.toCsv(audit.EVENTS).split('\r\n')).toHaveLength(audit.EVENTS.length + 1)
  })

  it('导出本身也写入审计，编号不重复', () => {
    const s = runAudit([{ type: 'logged', way: '复制' }, { type: 'logged', way: '下载' }])
    expect(s.events[0]).toMatchObject({ who: audit.YOU, kind: 'export', text: '下载了 11 条审计记录的摘要' })
    expect(new Set(s.events.map(e => e.id)).size).toBe(s.events.length)
  })

  it('展开后才渲染详情，修改类操作显示前后值', () => {
    expect(html(audit.TeamActivityAuditFeed)).not.toContain('¥386.00')
    expect(html(audit.TeamActivityAuditFeed, { defaultState: runAudit([{ type: 'toggle', id: 'A-20927' }]) })).toContain('¥386.00')
  })
})

describe('7. 需求池与投票', () => {
  it('赞同可来回切换，计数更新但排序不跳动，已上线的不能再投', () => {
    const before = voting.visibleIdeas(voting.initialVotingState).map(i => i.id)
    const s = runVoting([{ type: 'vote', id: 'loan' }])
    const loan = s.ideas.find(i => i.id === 'loan')!
    expect(voting.votesOf(s, loan)).toBe(98)
    expect(voting.visibleIdeas(s).map(i => i.id)).toEqual(before)
    expect(voting.votesOf(runVoting([{ type: 'vote', id: 'loan' }], s), loan)).toBe(97)
    expect(runVoting([{ type: 'vote', id: 'widget' }]).voted).not.toContain('widget')
  })

  it('热门随时间衰减，最新按提交时间', () => {
    expect(voting.heatOf({ votes: 100, age: voting.HOT_WINDOW })).toBe(50)
    expect(voting.sortIdeas(voting.IDEAS, 'hot')[0].id).toBe('budget-warning')
    expect(voting.sortIdeas(voting.IDEAS, 'new')[0].id).toBe('loan')
  })

  it('相似需求提示有依据，通用词不触发', () => {
    expect(voting.similarIdeas(voting.IDEAS, '拍照识别小票').map(i => i.id)).toEqual(['photo-receipt'])
    expect(voting.similarIdeas(voting.IDEAS, '记账应用')).toEqual([])
    expect(voting.similarIdeas(voting.IDEAS, '')).toEqual([])
  })

  it('校验标题与场景，重名时引导投票', () => {
    expect(Object.keys(runVoting([{ type: 'submit' }]).errors)).toEqual(['title', 'detail'])
    expect(voting.validateIdea('记录借出去的钱', '借给朋友之后总是忘记', voting.IDEAS).title).toContain('同名')
    expect(voting.validateIdea('长'.repeat(32), '描述足够长的一段话', voting.IDEAS).title).toContain('多了 2 个')
  })

  it('提交后自动赞同、排在最新首位并清空表单', () => {
    const s = runVoting([{ type: 'stage', value: 'shipped' }, ...IDEA, { type: 'submit' }])
    expect(s).toMatchObject({ sort: 'new', stage: 'all', title: '', detail: '' })
    const [first] = voting.visibleIdeas(s)
    expect(first.title).toBe('按标签统计支出')
    expect(voting.votesOf(s, first)).toBe(1)
    expect(s.focus).toEqual({ id: first.id })
  })
})

describe('8. AI 提示词模板库', () => {
  it('每个模板的插槽与正文一一对应', () => {
    for (const p of prompts.PROMPTS) {
      const used = [...p.template.matchAll(/\{\{(\w+)\}\}/g)].map(m => m[1])
      expect(new Set(used), p.id).toEqual(new Set(p.slots.map(x => x.key)))
      for (const slot of p.slots) if (slot.kind === 'choice') expect(slot.options).toContain(slot.example)
    }
  })

  it('按角色、场景与关键词叠加筛选，每个分类都有内容', () => {
    for (const role of prompts.ROLE_IDS) expect(prompts.filterPrompts({ role, scene: 'all', query: '' }).length).toBeGreaterThan(0)
    for (const scene of prompts.SCENE_IDS) expect(prompts.filterPrompts({ role: 'all', scene, query: '' }).length).toBeGreaterThan(0)
    expect(prompts.filterPrompts({ role: 'engineer', scene: 'analyze', query: '代码 招聘' })).toEqual([])
    expect(prompts.filterPrompts({ role: 'engineer', scene: 'analyze', query: '代码 数据丢失' }).map(p => p.id)).toEqual(['code-review'])
  })

  it('当前模板被筛掉时换成首个结果，已填内容仍保留', () => {
    const s = runPrompts([{ type: 'role', value: 'hr' }])
    expect(s.selected).toBe('job-post')
    expect(s.values['apology-reply'].tone).toBe('温和体谅')
    expect(runPrompts([{ type: 'query', value: '不存在' }]).selected).toBe('apology-reply')
  })

  it('填写后实时替换，未填处复制时用【】标出', () => {
    const p = prompts.promptOf('apology-reply')
    const s = runPrompts([{ type: 'fill', key: 'complaint', value: '  少了一双筷子 ' }, { type: 'fill', key: 'tone', value: '' }])
    const out = prompts.promptText(p, s.values[p.id])
    expect(out).toContain('少了一双筷子')
    expect(out).toContain('语气【语气】')
    expect(out).not.toMatch(/\{\{/)
    expect(html(prompts.AiPromptLibraryGallery, { defaultState: s })).toContain('data-missing="1"')
  })

  it('补全示例不覆盖已填内容，用户内容里的花括号不会被二次替换', () => {
    const s = runPrompts([{ type: 'fill', key: 'complaint', value: '{{tone}}' }, { type: 'fill', key: 'remedy', value: '' }, { type: 'example' }])
    const p = prompts.promptOf('apology-reply')
    expect(prompts.emptySlots(p, s.values[p.id])).toEqual([])
    expect(s.values[p.id].complaint).toBe('{{tone}}')
    expect(prompts.promptText(p, s.values[p.id])).toContain('顾客原话：\n{{tone}}')
    expect(prompts.emptySlots(p, runPrompts([{ type: 'reset' }], s).values[p.id])).toHaveLength(3)
  })
})
