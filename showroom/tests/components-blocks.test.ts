import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import registry from '../../registry/components-registry.json'
import { pageBlockComponents } from '../src/components-kit/blocks'
import { AiComposer, canSend, fillPrompt, MAX_LENGTH } from '../src/components-kit/blocks/ai-composer'
import { AppShell, crumbsFor } from '../src/components-kit/blocks/app-shell'
import { AuthCard, authReducer, codeError, DEMO_CODE, emailError, initialAuth, type AuthAction, type AuthState } from '../src/components-kit/blocks/auth-card'
import { compare, DashboardKpi, summarize, type Metric, type Period } from '../src/components-kit/blocks/dashboard-kpi'
import { EmptyError, nextPhase, type EmptyKind } from '../src/components-kit/blocks/empty-error'
import { FeatureBento, searchDocs } from '../src/components-kit/blocks/feature-bento'
import { HeroCta } from '../src/components-kit/blocks/hero-cta'
import { priceFor, PricingTiers } from '../src/components-kit/blocks/pricing-tiers'

const ids = [
  'block-hero-cta', 'block-feature-bento', 'block-pricing-tiers', 'block-auth-card',
  'block-app-shell', 'block-dashboard-kpi', 'block-empty-error', 'block-ai-composer'
]
const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/blocks'
const html = <P extends object>(c: ComponentType<P>, props?: P) => renderToStaticMarkup(createElement(c, props as P))
/** 去标签后的可见文字，便于断言用户读到的内容 */
const text = (markup: string) => markup.replace(/<[^>]+>/g, '')

describe('页面区块映射表', () => {
  it('8 个键与注册表 page-block ID 严格 1:1', () => {
    const registered = registry.items.filter(i => i.category === 'page-block').map(i => i.id)
    expect(registered).toHaveLength(8)
    expect(Object.keys(pageBlockComponents).sort()).toEqual([...registered].sort())
    expect(Object.keys(pageBlockComponents)).toEqual(ids)
  })

  it.each(ids)('%s：条目完整，零参可 SSR 渲染', id => {
    const entry = pageBlockComponents[id]
    expect(Object.keys(entry).sort()).toEqual(['Demo', 'codeSnippet', 'id'])
    expect(entry.id).toBe(id)
    const out = html(entry.Demo)
    expect(out).toMatch(/<h[12]/)
    expect(out).toMatch(/<button|<a /)
    expect(out).not.toMatch(/NaN|\[object Object\]|undefined/)
  })

  it.each(ids)('%s：代码片段可独立复制', id => {
    const code = pageBlockComponents[id].codeSnippet
    const imports = [...code.matchAll(/from '([^']+)'/g)].map(m => m[1])
    expect(imports.length).toBeGreaterThan(0)
    expect(imports.filter(i => i !== 'react' && i !== 'lucide-react')).toEqual([])
    expect(code).toContain(`export function ${pageBlockComponents[id].Demo.name}(`)
  })

  it.each(ids)('%s：表单控件都有可访问名称，aria 引用均存在', id => {
    const out = html(pageBlockComponents[id].Demo)
    const known = new Set([...out.matchAll(/ id="([^"]+)"/g)].map(m => m[1]))
    const refs = [...out.matchAll(/ (?:for|aria-labelledby|aria-describedby|aria-controls)="([^"]+)"/g)].map(m => m[1])
    expect(refs.filter(r => !known.has(r))).toEqual([])
    const labelled = new Set([...out.matchAll(/<label[^>]* for="([^"]+)"/g)].map(m => m[1]))
    for (const [tag] of out.matchAll(/<(?:input|select|textarea)\b[^>]*>/g)) {
      if (/type="radio"/.test(tag)) continue // 单选项由外层 <label> 包裹
      expect(labelled.has(/ id="([^"]+)"/.exec(tag)?.[1] ?? '')).toBe(true)
    }
  })
})

describe('静态门禁', () => {
  it.each(ids)('%s：零裸色、无 dark: 改色', id => {
    const code = pageBlockComponents[id].codeSnippet
    expect(code).not.toMatch(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/i)
    expect(code).not.toMatch(/(?<![\w-])(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/i)
    expect(code).not.toMatch(/(?<![\w-])(?:bg|text|border|ring|fill|stroke|outline|accent|decoration|divide)-(?:white|black|[a-z]+-(?:50|[1-9]00|950))(?![\w-])/)
    expect(code).not.toMatch(/\bdark:/)
  })

  it.each(ids)('%s：按容器宽度自适应，动效随 prefers-reduced-motion 关闭', id => {
    const code = pageBlockComponents[id].codeSnippet
    expect(code).toMatch(/@container/)
    expect(code).toMatch(/(?<![\w-])@(?:xl|2xl|3xl|4xl):/)
    for (const line of code.split('\n')) {
      if (/(?<![\w-])transition-(?!none)/.test(line)) expect(line).toContain('motion-reduce:transition-none')
      if (/animate-/.test(line)) expect(line).toContain('motion-safe:animate-')
    }
  })

  it('仓库视觉门禁对全部区块文件 0 errors', () => {
    const files = readdirSync(resolve(root, dir)).map(f => `${dir}/${f}`)
    expect(files).toHaveLength(9)
    // 有违规时脚本以非 0 退出，execFileSync 会抛出并附带输出
    const out = execFileSync(process.execPath, ['scripts/verify-invariants.mjs', '--target', '.', '--files', files.join(',')], { cwd: root, encoding: 'utf8' })
    expect(out).toContain('errors=0')
    expect(out).toContain('files=9')
  })
})

describe('首屏与特性矩阵', () => {
  it('版本滑块显示对应版本的修订痕迹', () => {
    expect(html(HeroCta, { defaultRevision: 0 })).not.toMatch(/<del|<ins/)
    const second = html(HeroCta, { defaultRevision: 1 })
    expect(second).toMatch(/<del[^>]*>六点<\/del>/)
    expect(second).toMatch(/<ins[^>]*>天没亮就<\/ins>/)
    expect(second).toContain('aria-valuetext="二稿，周牧，3 月 6 日"')
  })
  it('新建文稿面板提供带标签的编辑框', () => {
    const out = html(HeroCta, { defaultPanel: 'draft' })
    expect(out).toContain('<textarea')
    expect(text(out)).toContain('还没有内容')
  })
  it('搜索按标题过滤并高亮，无结果时给出提示', () => {
    expect(searchDocs('早市')).toEqual(['早市人物稿', '早市摄影图说'])
    expect(searchDocs('  ')).toHaveLength(3)
    expect(html(FeatureBento, { defaultQuery: '早市' })).toMatch(/<mark[^>]*>早市<\/mark>/)
    expect(text(html(FeatureBento, { defaultQuery: '火星' }))).toContain('没有标题包含“火星”的文稿')
  })
  it('断网开关联动同步状态', () => {
    expect(html(FeatureBento, { defaultOffline: true })).toContain('aria-checked="true"')
    expect(text(html(FeatureBento, { defaultOffline: false }))).toContain('全部改动已同步')
  })
})

describe('定价表', () => {
  it('按年付收 10 个月，并折算月价', () => {
    expect(priceFor(30, 'month')).toEqual({ total: 30, perMonth: 30, unit: '月' })
    expect(priceFor(30, 'year')).toEqual({ total: 300, perMonth: 25, unit: '年' })
    expect(priceFor(0, 'year').total).toBe(0)
  })
  it('切换周期后三档价格一起变化，推荐档有文字标识', () => {
    const prices = (out: string) => [...out.matchAll(/<p[^>]*data-price="[^"]+"[^>]*>(.*?)<\/p>/g)].map(m => text(m[1]))
    expect(prices(html(PricingTiers))).toEqual(['免费', '¥30 / 月', '¥90 / 月'])
    const yearly = html(PricingTiers, { defaultPeriod: 'year', defaultSelected: 'team' })
    expect(prices(yearly)).toEqual(['免费', '¥300 / 年', '¥900 / 年'])
    expect(yearly.match(/>推荐</g)).toHaveLength(1)
    expect(text(yearly)).toContain('已选团队版，每年付 ¥300。')
  })
})

describe('登录卡片', () => {
  const run = (actions: AuthAction[], from: AuthState = initialAuth) => actions.reduce(authReducer, from)

  it('校验邮箱格式', () => {
    expect(emailError('  ')).toBe('请填写邮箱')
    for (const bad of ['lin', 'lin@', '@a.com', 'lin@site', 'a b@site.com']) expect(emailError(bad)).toContain('格式不对')
    expect(emailError(' lin@example.com ')).toBe('')
  })
  it('校验验证码长度与内容', () => {
    expect(codeError('')).toBe('请填写验证码')
    expect(codeError('2468')).toContain('还差 2 位')
    expect(codeError('111111')).toContain('验证码不对')
    expect(codeError(DEMO_CODE)).toBe('')
  })
  it('错误提交停在原步骤，每次失败都触发重新聚焦，修改后清除报错', () => {
    const failed = run([{ type: 'submit' }, { type: 'submit' }])
    expect(failed).toMatchObject({ step: 'email', failures: 2, error: '请填写邮箱' })
    expect(run([{ type: 'email', value: 'l' }], failed).error).toBe('')
  })
  it('邮箱 → 验证码 → 完成，粘贴的验证码只保留数字', () => {
    const code = run([{ type: 'email', value: ' lin@example.com ' }, { type: 'submit' }])
    expect(code).toMatchObject({ step: 'code', email: 'lin@example.com', wait: 30 })
    expect(run([{ type: 'code', value: '111111' }, { type: 'submit' }], code)).toMatchObject({ step: 'code', failures: 1 })
    const pasted = run([{ type: 'code', value: '验证码：246 810' }], code)
    expect(pasted.code).toBe(DEMO_CODE)
    expect(run([{ type: 'submit' }], pasted).step).toBe('done')
    expect(run([{ type: 'back' }], pasted)).toMatchObject({ step: 'email', code: '', email: 'lin@example.com' })
  })
  it('倒计时结束前不能重发', () => {
    const waiting: AuthState = { ...initialAuth, step: 'code', email: 'lin@example.com', wait: 1 }
    expect(authReducer(waiting, { type: 'resend' })).toBe(waiting)
    const idle = authReducer(waiting, { type: 'tick' })
    expect(idle.wait).toBe(0)
    expect(authReducer(idle, { type: 'tick' }).wait).toBe(0)
    expect(authReducer(idle, { type: 'resend' }).wait).toBe(30)
  })
  it('报错与输入框通过 aria 关联', () => {
    const out = html(AuthCard, { defaultState: run([{ type: 'submit' }]) })
    expect(out).toContain('aria-invalid="true"')
    const describedBy = /aria-describedby="([^"]+)"/.exec(out)![1]
    expect(out).toContain(`id="${describedBy}" role="alert"`)
    expect(html(AuthCard, { defaultState: run([{ type: 'toggle-mode' }]) })).toContain('注册稿库')
  })
})

describe('应用框架', () => {
  it('面包屑随页面与文稿变化，末项为当前页', () => {
    expect(crumbsFor('docs', null)).toEqual(['编辑部', '文稿'])
    expect(crumbsFor('docs', '早市')).toEqual(['编辑部', '文稿', '早市'])
    expect(crumbsFor('review', '早市')).toEqual(['编辑部', '审阅'])
    const out = html(AppShell, { defaultDoc: '早市' })
    expect(out).toMatch(/<span aria-current="page"[^>]*>早市<\/span>/)
    expect(out).toContain('返回文稿列表')
  })
  it('侧栏折叠后保留可访问名称', () => {
    const open = html(AppShell)
    expect(open).toContain('aria-expanded="true"')
    expect(text(open)).toContain('收起侧栏')
    const closed = html(AppShell, { defaultCollapsed: true })
    expect(text(closed)).toContain('展开侧栏')
    expect(closed).toMatch(/title="审阅"/)
    expect(closed).toMatch(/<span class="@3xl:sr-only">审阅<\/span>/)
  })
  it('提供跳到正文链接，侧栏与面包屑分别命名', () => {
    const out = html(AppShell)
    const target = /<a href="#([^"]+)"[^>]*>跳到正文/.exec(out)![1]
    expect(out).not.toMatch(/<main\b|role="main"/)
    expect(out).toContain(`<div role="region" aria-label="示例主内容区" id="${target}" tabindex="-1"`)
    expect(out).toContain('aria-label="工作区"')
    expect(out).toContain('aria-label="面包屑"')
  })
})

describe('指标仪表盘', () => {
  const periods: Period[] = ['week', 'month', 'quarter']
  const metrics: Metric[] = ['added', 'pending', 'passed', 'returned']

  it.each(periods)('%s：新增 = 待审 + 通过 + 退回，分桶合计等于 KPI', period => {
    const { series, total } = summarize(period)
    expect(total.added).toBe(total.pending + total.passed + total.returned)
    for (const m of metrics) expect(series[m].reduce((a, b) => a + b, 0)).toBe(total[m])
  })
  it('切换周期联动 4 个 KPI、通过率与对比说明', () => {
    const kpis = (period: Period) => [...html(DashboardKpi, { defaultPeriod: period }).matchAll(/data-kpi="\w+">([\d%]+)</g)].map(m => m[1])
    expect(kpis('week')).toEqual(['20', '5', '12', '3', '60%'])
    expect(kpis('month')).toEqual(['60', '8', '40', '12', '67%'])
    expect(kpis('quarter')).toEqual(['163', '8', '119', '36', '73%'])
    expect(text(html(DashboardKpi, { defaultPeriod: 'month' }))).toContain('比上月多 6')
  })
  it('选中指标后趋势图切换标题与数据', () => {
    const out = html(DashboardKpi, { defaultPeriod: 'quarter', defaultMetric: 'returned' })
    expect(text(out)).toContain('本季退回篇数')
    expect(out.match(/aria-pressed="true"/g)).toHaveLength(1)
    expect(text(out)).toContain('10 月11 篇')
  })
  it('对比说明覆盖增、减、持平', () => {
    expect(compare(5, 3, '上周')).toBe('比上周多 2')
    expect(compare(3, 5, '上周')).toBe('比上周少 2')
    expect(compare(3, 3, '上周')).toBe('与上周持平')
  })
})

describe('空态与错误', () => {
  it('只有加载失败需要经过等待态', () => {
    expect(nextPhase('failed', 'idle')).toBe('busy')
    expect(nextPhase('failed', 'busy')).toBe('done')
    for (const k of ['empty', 'missing', 'denied'] as EmptyKind[]) expect(nextPhase(k, 'idle')).toBe('done')
  })
  it('四种状态都说明原因并给出操作，处理后显示结果', () => {
    const cases: [EmptyKind, string, string, string][] = [
      ['empty', '还没有文稿', '新建文稿', '已新建“未命名文稿”'],
      ['missing', '找不到这篇文稿', '返回文稿列表', '已回到文稿列表'],
      ['denied', '你还不能查看这篇文稿', '申请查看权限', '申请已发给林知夏'],
      ['failed', '文稿列表没有加载出来', '重试', '已重新加载，共 3 篇文稿']
    ]
    for (const [defaultKind, title, action, result] of cases) {
      const idle = text(html(EmptyError, { defaultKind }))
      expect(idle).toContain(title)
      expect(idle).toContain(action)
      expect(text(html(EmptyError, { defaultKind, defaultPhase: 'done' }))).toContain(result)
    }
  })
  it('重试期间按钮标记为不可用并说明进度', () => {
    const out = html(EmptyError, { defaultKind: 'failed', defaultPhase: 'busy' })
    expect(out).toContain('aria-disabled="true"')
    expect(text(out)).toContain('正在重新加载')
  })
})

describe('AI 输入栏', () => {
  it('快捷提示词：空则填入，有内容则另起一行，不重复追加', () => {
    expect(fillPrompt('', '总结')).toBe('总结')
    expect(fillPrompt('先看开头\n', '总结')).toBe('先看开头\n总结')
    expect(fillPrompt('先看开头\n总结', '总结')).toBe('先看开头\n总结')
  })
  it('空白、超长与等待回复时不能发送', () => {
    expect(canSend('  \n', false)).toBe(false)
    expect(canSend('改短', true)).toBe(false)
    expect(canSend('字'.repeat(MAX_LENGTH), false)).toBe(true)
    expect(canSend('字'.repeat(MAX_LENGTH + 1), false)).toBe(false)
    const over = html(AiComposer, { defaultText: '字'.repeat(MAX_LENGTH + 3) })
    expect(text(over)).toContain('超出 3 个字')
    expect(over).toMatch(/<button type="submit" disabled=""/)
    expect(html(AiComposer, { defaultText: '改短' })).not.toMatch(/<button type="submit" disabled=""/)
  })
  it('模型选择与说明联动', () => {
    const out = html(AiComposer, { defaultModel: 'deep' })
    expect(out).toMatch(/<option value="deep" selected="">深入<\/option>/)
    expect(text(out)).toContain('适合核对长稿')
  })
})
