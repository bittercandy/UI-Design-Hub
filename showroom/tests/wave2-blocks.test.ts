import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import registry from '../../registry/components-registry.json'
import tokenRegistry from '../../registry/token-registry.json'
import schema from '../../schemas/components-registry.v1.schema.json'
import { wave2BlockComponents, wave2BlockMetadata } from '../src/components-kit/wave2-blocks'
import { AiChatWorkspace, chatReducer, citedSources, initialChat, PROMPTS, replyFor, SOURCES, type ChatState } from '../src/components-kit/wave2-blocks/ai-chat-workspace'
import { ChangelogTimeline, countChanges, filterReleases, RELEASES, type ChangeType } from '../src/components-kit/wave2-blocks/changelog-timeline'
import { cartReducer, CheckoutSummary, initialCart, MAX_QTY, quote, type CartAction, type CartState } from '../src/components-kit/wave2-blocks/checkout-summary'
import { FaqHelpCenter, FAQS, filterFaqs, openForQuery, toggleId } from '../src/components-kit/wave2-blocks/faq-help-center'
import { boardReducer, initialTasks, KanbanBoard, tasksIn, type BoardState } from '../src/components-kit/wave2-blocks/kanban-board'
import { initialWizard, OnboardingWizard, stepErrors, wizardReducer, type WizardAction, type WizardState } from '../src/components-kit/wave2-blocks/onboarding-wizard'
import { BIO_LIMIT, initialState, saveStatus, settingsError, settingsReducer, SettingsSplit, type SettingsAction, type SettingsState } from '../src/components-kit/wave2-blocks/settings-split'
import { filterTestimonials, TestimonialWall, TESTIMONIALS } from '../src/components-kit/wave2-blocks/testimonial-wall'

const ids = [
  'block-settings-split', 'block-checkout-summary', 'block-onboarding-wizard', 'block-changelog-timeline',
  'block-faq-help-center', 'block-testimonial-wall', 'block-kanban-board', 'block-ai-chat-workspace'
]
const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave2-blocks'
const html = <P extends object>(c: ComponentType<P>, props?: P) => renderToStaticMarkup(createElement(c, props as P))
/** 去标签后的可见文字，便于断言用户读到的内容 */
const text = (markup: string) => markup.replace(/<[^>]+>/g, '')
const count = (markup: string, pattern: RegExp) => [...markup.matchAll(pattern)].length
const MAIN = /<main\b|role=["'{]+main\b/i

/** 覆盖各区块首屏之外的状态，结构类断言对它们一并生效 */
const settings = (actions: SettingsAction[], from: SettingsState = initialState) => actions.reduce(settingsReducer, from)
const cart = (actions: CartAction[], from: CartState = initialCart) => actions.reduce(cartReducer, from)
const wizard = (actions: WizardAction[], from: WizardState = initialWizard) => actions.reduce(wizardReducer, from)
const atStep2 = wizard([{ type: 'edit', patch: { role: 'lead' } }, { type: 'next' }])
const atStep3 = wizard([{ type: 'edit', patch: { name: '林知夏', email: 'lin@example.com' } }, { type: 'next' }], atStep2)
const finished = wizard([{ type: 'edit', patch: { desk: '城南编辑部' } }, { type: 'next' }], atStep3)
const emptyChat: ChatState = { messages: [], text: '', pending: null, panelOpen: true, source: null, cited: 0 }
const states: Record<string, string[]> = {
  'block-settings-split': [
    html(SettingsSplit, { defaultState: settings([{ type: 'section', value: 'security' }]) }),
    html(SettingsSplit, { defaultState: settings([{ type: 'section', value: 'notice' }]) }),
    html(SettingsSplit, { defaultState: settings([{ type: 'edit', patch: { name: '' } }, { type: 'save' }]) })
  ],
  'block-checkout-summary': [
    html(CheckoutSummary, { defaultState: cart([{ type: 'apply' }]) }),
    html(CheckoutSummary, { defaultState: cart([{ type: 'input', value: 'SAVE30' }, { type: 'apply' }, { type: 'remove', id: 'tote' }]) }),
    html(CheckoutSummary, { defaultState: cart([{ type: 'remove', id: 'tote' }, { type: 'remove', id: 'spring' }, { type: 'remove', id: 'summer' }]) })
  ],
  'block-onboarding-wizard': [
    html(OnboardingWizard, { defaultState: wizard([{ type: 'next' }]) }),
    html(OnboardingWizard, { defaultState: wizard([{ type: 'next' }], atStep2) }),
    html(OnboardingWizard, { defaultState: atStep3 }), html(OnboardingWizard, { defaultState: finished })
  ],
  'block-changelog-timeline': [html(ChangelogTimeline, { defaultFilter: 'breaking' })],
  'block-faq-help-center': [html(FaqHelpCenter, { defaultQuery: '火星' }), html(FaqHelpCenter, { defaultCategory: 'review' })],
  'block-testimonial-wall': [html(TestimonialWall, { defaultIndustry: 'brand', defaultRole: 'lead' })],
  'block-kanban-board': [html(KanbanBoard, { defaultTasks: tasksIn(initialTasks, 'done') })],
  'block-ai-chat-workspace': [html(AiChatWorkspace, { defaultState: emptyChat }), html(AiChatWorkspace, { defaultState: { ...initialChat, panelOpen: false } })]
}
const renders = (id: string) => [html(wave2BlockComponents[id].Demo), ...states[id]]

describe('导出契约', () => {
  it('8 个组件与 8 条 metadata 的 ID、顺序完全一致，且不与一期注册表重名', () => {
    expect(Object.keys(wave2BlockComponents)).toEqual(ids)
    expect(wave2BlockMetadata.map(m => m.id)).toEqual(ids)
    // 正式接入后注册表会包含这 8 项，因此只检查跨条目不重复
    const others = registry.items.filter(i => !(i.category === 'page-block' && ids.includes(i.id))).map(i => i.id)
    expect(others.filter(i => ids.includes(i))).toEqual([])
  })

  it.each(ids)('%s：条目完整，零参可 SSR 渲染', id => {
    const entry = wave2BlockComponents[id]
    expect(Object.keys(entry).sort()).toEqual(['Demo', 'codeSnippet', 'id'])
    expect(entry.id).toBe(id)
    for (const out of renders(id)) {
      expect(out).toMatch(/^<section [^>]*aria-labelledby=/)
      expect(out).toMatch(/<h2/)
      expect(out).not.toMatch(/NaN|\[object Object\]|undefined/)
    }
  })

  it.each(ids)('%s：代码片段可独立复制', id => {
    const { codeSnippet, Demo } = wave2BlockComponents[id]
    const imports = [...codeSnippet.matchAll(/from '([^']+)'/g)].map(m => m[1])
    expect(imports.length).toBeGreaterThan(0)
    expect(imports.filter(i => i !== 'react' && i !== 'lucide-react')).toEqual([])
    expect(codeSnippet).toContain(`export function ${Demo.name}(`)
  })
})

describe('metadata 契约', () => {
  const rule = schema.properties.items.items
  const tokens = new Map(tokenRegistry.tokens.map(t => [t.path, t.css]))
  const presets = readdirSync(resolve(root, 'presets')).map(f => f.replace('.preset.json', '')).sort()

  it.each(ids)('%s：字段齐全，取值符合 v1 schema', id => {
    const { showpiece, ...item } = wave2BlockMetadata.find(m => m.id === id)!
    expect(showpiece).toBe(false)
    expect(Object.keys(item).sort()).toEqual([...rule.required].sort())
    expect(item).toMatchObject({ kind: 'block', category: 'page-block', tier: 'standard' })
    expect(item.id).toMatch(new RegExp(rule.properties.id.pattern))
    for (const value of [item.name, item.a11y.keyboard, item.a11y.reducedMotion]) expect(value.trim()).not.toBe('')
    expect(Object.keys(item.a11y).sort()).toEqual(['keyboard', 'reducedMotion'])
    expect(item.compatiblePresets.toSorted()).toEqual(presets)
  })

  it.each(ids)('%s：snippet 引用的变量与 tokensUsed 完全一致', id => {
    const { snippet, tokensUsed } = wave2BlockMetadata.find(m => m.id === id)!
    expect(new Set(tokensUsed).size).toBe(tokensUsed.length)
    const declared = tokensUsed.map(path => tokens.get(path))
    expect(declared).not.toContain(undefined)
    const used = [...snippet.matchAll(/var\((--[\w-]+)\)/g)].map(m => m[1])
    expect(new Set(used)).toEqual(new Set(declared))
    expect(snippet).not.toMatch(/#[\da-f]{3,8}\b|(?:rgba?|hsla?|oklch)\(/i)
  })
})

describe('地标与无障碍', () => {
  it.each(ids)('%s：源码、snippet 与所有状态都没有 main 地标', id => {
    expect(wave2BlockComponents[id].codeSnippet).not.toMatch(MAIN)
    expect(wave2BlockMetadata.find(m => m.id === id)!.snippet).not.toMatch(MAIN)
    for (const out of renders(id)) expect(out).not.toMatch(MAIN)
  })

  it.each(ids)('%s：控件都有可访问名称，ID 不重复，aria 引用均存在', id => {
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

describe('静态门禁', () => {
  it.each(ids)('%s：零裸色、零 Tailwind 任意值、无 dark: 改色', id => {
    const code = wave2BlockComponents[id].codeSnippet
    expect(code).not.toMatch(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/i)
    expect(code).not.toMatch(/(?<![\w-])(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/i)
    expect(code).not.toMatch(/(?<![\w-])(?:bg|text|border|ring|fill|stroke|outline|accent|decoration|divide)-(?:white|black|[a-z]+-(?:50|[1-9]00|950))(?![\w-])/)
    expect(code).not.toMatch(/[a-z]-\[/)
    expect(code).not.toMatch(/\bdark:/)
  })

  it.each(ids)('%s：按容器宽度自适应，动效随 prefers-reduced-motion 关闭', id => {
    const code = wave2BlockComponents[id].codeSnippet
    expect(code).toMatch(/@container/)
    expect(code).toMatch(/(?<![\w-])@(?:xl|2xl|3xl|4xl|5xl):/)
    expect(code).not.toMatch(/animate-|behavior: ?'smooth'/)
    for (const line of code.split('\n')) {
      if (/(?<![\w-])transition-(?!none)/.test(line)) expect(line).toContain('motion-reduce:transition-none')
    }
  })

  it('verify-invariants.mjs 对目录内全部文件 0 errors / 0 warnings', () => {
    const files = readdirSync(resolve(root, dir)).map(f => `${dir}/${f}`)
    expect(files).toHaveLength(10)
    // 有违规时脚本以非 0 退出，execFileSync 会抛出并附带输出
    const out = execFileSync(process.execPath, ['scripts/verify-invariants.mjs', '--target', '.', '--files', files.join(',')], { cwd: root, encoding: 'utf8' })
    expect(out).toContain('errors=0 warnings=0 files=10')
  })

  it('目录内没有未导出的区块文件', () => {
    const index = readFileSync(resolve(root, dir, 'index.ts'), 'utf8')
    for (const file of readdirSync(resolve(root, dir)).filter(f => f.endsWith('.tsx'))) expect(index).toContain(`'./${file}?raw'`)
  })
})

describe('多分区设置页', () => {
  it('左侧导航切换三个分区，只有当前项带 aria-current', () => {
    for (const [value, label, field] of [['profile', '资料', '显示名称'], ['security', '安全', '自动退出登录'], ['notice', '通知', '每周汇总']] as const) {
      const out = html(SettingsSplit, { defaultState: settings([{ type: 'section', value }]) })
      expect(count(out, /aria-current="true"/g)).toBe(1)
      expect(out).toMatch(new RegExp(`<h3[^>]*>${label}</h3>`))
      expect(text(out)).toContain(field)
    }
  })
  it('保存状态依次为：无改动 → 未保存 → 正在保存 → 已保存', () => {
    expect(saveStatus(initialState)).toBe('没有未保存的改动')
    const dirty = settings([{ type: 'edit', patch: { name: '林夏', digest: true } }])
    expect(saveStatus(dirty)).toBe('有 2 处改动未保存')
    expect(count(html(SettingsSplit, { defaultState: dirty }), /有未保存的改动/g)).toBe(2)
    const saving = settings([{ type: 'save' }], dirty)
    expect(saveStatus(saving)).toBe('正在保存…')
    const saved = settings([{ type: 'saved' }], saving)
    expect(saveStatus(saved)).toBe('改动已保存')
    expect(saved.saved).toMatchObject({ name: '林夏', digest: true })
  })
  it('保存期间继续编辑的内容不会被当成已保存', () => {
    const s = settings([{ type: 'edit', patch: { name: '甲' } }, { type: 'save' }, { type: 'edit', patch: { name: '乙' } }, { type: 'saved' }])
    expect(s.saved.name).toBe('甲')
    expect(s.draft.name).toBe('乙')
    expect(saveStatus(s)).toBe('有 1 处改动未保存')
  })
  it('校验失败时切回出错分区并关联报错，放弃改动后还原', () => {
    const failed = settings([{ type: 'edit', patch: { email: 'lin@' } }, { type: 'section', value: 'notice' }, { type: 'save' }])
    expect(failed).toMatchObject({ section: 'profile', failures: 1, pending: null })
    const out = html(SettingsSplit, { defaultState: failed })
    expect(count(out, /aria-invalid="true"/g)).toBe(1)
    expect(out).toMatch(/role="alert"[^>]*>.*邮箱格式不对/)
    expect(settingsError({ ...initialState.draft, bio: '字'.repeat(BIO_LIMIT + 2) })?.message).toContain('超出 2 个字')
    expect(settings([{ type: 'discard' }], failed)).toMatchObject({ draft: initialState.saved, error: null })
  })
})

describe('结算与优惠券', () => {
  const amounts = (s: CartState) => Object.fromEntries([...html(CheckoutSummary, { defaultState: s }).matchAll(/data-sum="(\w+)">([^<]+)</g)].map(m => [m[1], m[2]]))

  it('数量增减实时重算小计、运费与总价，并限制在 1 到上限之间', () => {
    expect(amounts(initialCart)).toEqual({ subtotal: '¥203.00', shipping: '免运费', total: '¥203.00' })
    expect(amounts(cart([{ type: 'qty', id: 'summer', delta: -1 }]))).toEqual({ subtotal: '¥155.00', shipping: '¥12.00', total: '¥167.00' })
    const low = cart([{ type: 'qty', id: 'spring', delta: -1 }])
    expect(low.lines[0].qty).toBe(1)
    const high = cart(Array.from({ length: 30 }, () => ({ type: 'qty', id: 'spring', delta: 1 }) as const))
    expect(high.lines[0].qty).toBe(MAX_QTY)
  })
  it('优惠码忽略大小写与空格，应用后重算总价', () => {
    const s = cart([{ type: 'input', value: ' south10 ' }, { type: 'apply' }])
    expect(s).toMatchObject({ coupon: 'SOUTH10', input: '', error: '' })
    expect(amounts(s)).toMatchObject({ discount: '-¥20.30', total: '¥182.70' })
    expect(amounts(cart([{ type: 'qty', id: 'tote', delta: 1 }], s))).toMatchObject({ discount: '-¥26.20', total: '¥235.80' })
    expect(amounts(cart([{ type: 'drop-coupon' }], s))).not.toHaveProperty('discount')
  })
  it('无效优惠码报错且不影响已用的码，原型链上的名字也不会误命中', () => {
    const used = cart([{ type: 'input', value: 'SAVE30' }, { type: 'apply' }])
    const bad = cart([{ type: 'input', value: 'NOPE' }, { type: 'apply' }], used)
    expect(bad).toMatchObject({ coupon: 'SAVE30', failures: 1 })
    expect(text(html(CheckoutSummary, { defaultState: bad }))).toContain('没有“NOPE”这个优惠码')
    expect(cart([{ type: 'input', value: 'constructor' }, { type: 'apply' }]).coupon).toBeNull()
    expect(cart([{ type: 'apply' }]).error).toBe('请填写优惠码')
  })
  it('低于门槛时暂停抵扣并说明差额，重新达标后恢复', () => {
    const below = cart([{ type: 'input', value: 'SAVE30' }, { type: 'apply' }, { type: 'qty', id: 'summer', delta: -1 }])
    expect(quote(below.lines, below.coupon)).toMatchObject({ discount: 0, missing: 4500, total: 16700 })
    expect(text(html(CheckoutSummary, { defaultState: below }))).toContain('再买 ¥45.00 才能抵扣')
    const back = cart([{ type: 'qty', id: 'summer', delta: 1 }], below)
    expect(quote(back.lines, back.coupon)).toMatchObject({ discount: 3000, total: 17300 })
  })
  it('移除后可放回原位；清空后不能提交，应付为 0', () => {
    const removed = cart([{ type: 'remove', id: 'summer' }])
    expect(removed.lines.map(l => l.id)).toEqual(['spring', 'tote'])
    expect(cart([{ type: 'undo' }], removed).lines).toEqual(initialCart.lines)
    const empty = cart([{ type: 'remove', id: 'spring' }, { type: 'remove', id: 'summer' }, { type: 'remove', id: 'tote' }, { type: 'place' }])
    expect(empty.placed).toBe(false)
    expect(amounts(empty).total).toBe('¥0.00')
    expect(cart([{ type: 'place' }, { type: 'qty', id: 'tote', delta: 1 }]).placed).toBe(false)
  })
})

describe('多步注册引导', () => {
  it('没选角色不能进入下一步，报错与单选组关联', () => {
    const failed = wizard([{ type: 'next' }, { type: 'next' }])
    expect(failed).toMatchObject({ step: 1, failures: 2 })
    const out = html(OnboardingWizard, { defaultState: failed })
    expect(out).toMatch(/role="radiogroup"[^>]*aria-invalid="true"/)
    expect(out).toMatch(/role="alert"[^>]*>.*请选一个角色/)
    expect(wizard([{ type: 'edit', patch: { role: 'editor' } }], failed).errors).toEqual({})
  })
  it('资料与编辑部名称逐项校验', () => {
    const d = initialWizard.draft
    expect(Object.keys(stepErrors(2, d))).toEqual(['name', 'email'])
    expect(stepErrors(2, { ...d, name: '林', email: 'lin@site' }).email).toContain('格式不对')
    expect(stepErrors(2, { ...d, name: '林', email: 'lin@example.com' })).toEqual({})
    for (const desk of ['', ' 城 ', '字'.repeat(21)]) expect(stepErrors(3, { ...d, desk })).toHaveProperty('desk')
    expect(stepErrors(3, { ...d, desk: '城南' })).toEqual({})
  })
  it('三步走完进入完成态；可以回退且保留内容，不能跳到没填的步骤', () => {
    expect([atStep2.step, atStep3.step, finished.step]).toEqual([2, 3, 4])
    expect(wizard([{ type: 'goto', step: 3 }], atStep2).step).toBe(2)
    expect(wizard([{ type: 'goto', step: 1 }], atStep3)).toMatchObject({ step: 1, draft: { role: 'lead', name: '林知夏' } })
    expect(wizard([{ type: 'goto', step: 1 }], finished).step).toBe(4)
    expect(html(OnboardingWizard, { defaultState: atStep2 })).toMatch(/<li aria-current="step">.*?填资料/)
    const done = text(html(OnboardingWizard, { defaultState: finished }))
    expect(done).toContain('“城南编辑部”建好了')
    expect(done).toContain('lin@example.com')
    expect(wizard([{ type: 'reset' }], finished)).toEqual(initialWizard)
  })
  it('角色决定第三步与完成页的说法', () => {
    const reporter: WizardState = { ...atStep3, draft: { ...atStep3.draft, role: 'reporter' } }
    expect(text(html(OnboardingWizard, { defaultState: atStep3 }))).toContain('建好编辑部')
    expect(text(html(OnboardingWizard, { defaultState: reporter }))).toContain('提交申请')
    expect(text(html(OnboardingWizard, { defaultState: wizard([{ type: 'edit', patch: { desk: '城南' } }, { type: 'next' }], reporter) }))).toContain('申请已提交')
  })
})

describe('版本更新日志', () => {
  it('各类型条数相加等于总数，筛选后只剩该类型', () => {
    const types: ChangeType[] = ['added', 'fixed', 'breaking']
    expect(types.reduce((n, t) => n + countChanges(t), 0)).toBe(countChanges('all'))
    for (const t of types) expect(filterReleases(t).every(r => r.changes.length > 0 && r.changes.every(c => c.type === t))).toBe(true)
    expect(filterReleases('all')).toBe(RELEASES)
  })
  it('筛选破坏性变更时隐藏无关版本，每条都附迁移说明', () => {
    const out = html(ChangelogTimeline, { defaultFilter: 'breaking' })
    expect(count(out, /<article/g)).toBe(2)
    expect(count(out, /<details/g)).toBe(2)
    expect(text(out)).toContain('显示 2 个版本，共 2 条变更')
    expect(text(out)).not.toContain('断网时也能审稿')
    const checked = [...out.matchAll(/<input\b[^>]*>/g)].map(m => m[0]).filter(tag => tag.includes('checked=""'))
    expect(checked).toHaveLength(1)
    expect(checked[0]).toContain('value="breaking"')
  })
  it('版本按日期从新到旧排列，并带机器可读日期', () => {
    const dates = [...html(ChangelogTimeline).matchAll(/<time dateTime="([^"]+)"/gi)].map(m => m[1])
    expect(dates).toHaveLength(RELEASES.length)
    expect(dates).toEqual(dates.toSorted().reverse())
  })
})

describe('帮助中心', () => {
  it('分类与关键词同时生效，关键词忽略大小写并匹配答案', () => {
    expect(filterFaqs('all', '')).toHaveLength(FAQS.length)
    expect(filterFaqs('review', '').every(f => f.category === 'review')).toBe(true)
    expect(filterFaqs('all', ' WORD ').map(f => f.id)).toEqual(['export'])
    expect(filterFaqs('account', 'word')).toEqual([])
  })
  it('只在答案里命中时自动展开并高亮', () => {
    expect(openForQuery('markdown')).toEqual(['export'])
    expect(openForQuery('发票')).toEqual([])
    expect(openForQuery('  ')).toEqual([])
    const out = html(FaqHelpCenter, { defaultQuery: 'markdown' })
    expect(count(out, /aria-expanded="true"/g)).toBe(1)
    expect(out).toMatch(/<mark[^>]*>Markdown<\/mark>/)
  })
  it('展开与收起同步 aria-expanded 和 hidden', () => {
    expect(toggleId(['a'], 'b')).toEqual(['a', 'b'])
    expect(toggleId(['a', 'b'], 'a')).toEqual(['b'])
    const out = html(FaqHelpCenter, { defaultOpen: ['offline', 'code'] })
    expect(count(out, /aria-expanded="true"/g)).toBe(2)
    expect(count(out, / hidden=""/g)).toBe(FAQS.length - 2)
  })
  it('没有结果时说明原因并给出退路', () => {
    const out = text(html(FaqHelpCenter, { defaultQuery: '火星' }))
    expect(out).toContain('没有提到“火星”的问题')
    expect(out).toContain('查看全部问题')
  })
})

describe('用户评价墙', () => {
  it('行业与角色同时筛选，全部时不过滤', () => {
    expect(filterTestimonials('all', 'all')).toEqual(TESTIMONIALS)
    expect(filterTestimonials('news', 'editor').map(t => t.name)).toEqual(['宋予安'])
    const out = html(TestimonialWall, { defaultIndustry: 'campus' })
    expect(count(out, /<figure/g)).toBe(2)
    expect(text(out)).toContain('方以宁')
    expect(text(out)).not.toContain('顾闻')
  })
  it('筛选项的数字随另一组条件变化', () => {
    const chips = [...html(TestimonialWall, { defaultRole: 'lead' }).matchAll(/<label[^>]*>(.*?)<\/label>/g)].map(m => text(m[1]))
    expect(chips.slice(0, 5)).toEqual(['全部3', '报刊1', '图书出版1', '高校1', '企业内刊0'])
  })
  it('空组合给出说明与重置按钮', () => {
    const out = html(TestimonialWall, { defaultIndustry: 'brand', defaultRole: 'lead' })
    expect(count(out, /<figure/g)).toBe(0)
    expect(text(out)).toContain('查看全部评价')
  })
})

describe('任务看板', () => {
  const start: BoardState = { tasks: initialTasks, moved: null }
  const columns = (tasks = initialTasks) => Object.fromEntries([...html(KanbanBoard, { defaultTasks: tasks }).matchAll(/data-column="(\w+)"(.*?)(?=data-column=|$)/gs)].map(m => [m[1], [...m[2].matchAll(/data-card="(\w+)"/g)].map(c => c[1])]))

  it('卡片可在三列间往返，落到目标列末尾，总数不变', () => {
    const moved = boardReducer(start, { type: 'move', id: 'k1', to: 'doing' })
    expect(columns(moved.tasks)).toEqual({ todo: ['k2', 'k3'], doing: ['k4', 'k5', 'k1'], done: ['k6'] })
    const done = boardReducer(moved, { type: 'move', id: 'k1', to: 'done' })
    expect(columns(done.tasks).done).toEqual(['k6', 'k1'])
    expect(done.moved).toEqual({ id: 'k1', count: 2 })
    expect(boardReducer(done, { type: 'move', id: 'k1', to: 'todo' }).tasks).toHaveLength(initialTasks.length)
  })
  it('移到原列或移动不存在的卡片时状态不变', () => {
    expect(boardReducer(start, { type: 'move', id: 'k1', to: 'todo' })).toBe(start)
    expect(boardReducer(start, { type: 'move', id: 'nope', to: 'done' })).toBe(start)
  })
  it('每张卡片都有不依赖拖动的移动按钮，空列给出提示', () => {
    const out = html(KanbanBoard)
    expect(count(out, /draggable="true"/g)).toBe(initialTasks.length)
    expect([count(out, />开始</g), count(out, />退回待办</g), count(out, />重新打开</g)]).toEqual([3, 2, 1])
    expect(count(html(KanbanBoard, { defaultTasks: tasksIn(initialTasks, 'done') }), /这一列是空的/g)).toBe(2)
  })
})

describe('AI 对话与引用', () => {
  const send = (value: string, from = emptyChat) => chatReducer(from, { type: 'send', value })

  it('发送示例提示后等待回答，回答带引用并更新面板', () => {
    const waiting = send(PROMPTS[0].text)
    expect(waiting).toMatchObject({ pending: PROMPTS[0].text, source: null })
    expect(text(html(AiChatWorkspace, { defaultState: waiting }))).toContain('停止')
    const answered = chatReducer(waiting, { type: 'reply' })
    expect(answered).toMatchObject({ pending: null, source: 'survey' })
    expect(answered.messages.map(m => m.role)).toEqual(['user', 'assistant'])
    expect(html(AiChatWorkspace, { defaultState: answered })).toContain('data-source="survey"')
  })
  it('空白与等待期间不能发送；停止后不再追加回答；示例提示保留草稿', () => {
    expect(send('  ')).toBe(emptyChat)
    const waiting = send(PROMPTS[0].text, { ...emptyChat, text: '没写完' })
    expect(waiting.text).toBe('没写完')
    expect(send('再问', waiting)).toBe(waiting)
    const stopped = chatReducer(waiting, { type: 'stop' })
    expect(chatReducer(stopped, { type: 'reply' })).toBe(stopped)
    expect(send('自己写的', { ...emptyChat, text: '自己写的' }).text).toBe('')
  })
  it('点引用会打开面板并切到对应来源', () => {
    const closed: ChatState = { ...initialChat, panelOpen: false }
    expect(html(AiChatWorkspace, { defaultState: closed })).toMatch(/aria-label="引用来源"[^>]*hidden=""|hidden=""[^>]*aria-label="引用来源"/)
    const cited = chatReducer(closed, { type: 'cite', value: 'market' })
    expect(cited).toMatchObject({ panelOpen: true, source: 'market', cited: 1 })
    const out = html(AiChatWorkspace, { defaultState: cited })
    expect(out).toContain('data-source="market"')
    expect(out).toContain('aria-expanded="true"')
    expect(html(AiChatWorkspace, { defaultState: chatReducer(cited, { type: 'source', value: 'letter' }) })).toContain('data-source="letter"')
  })
  it('所有引用都指向真实来源；没有准备的问题不编造引用', () => {
    const cites = PROMPTS.flatMap(p => p.reply.flatMap(r => r.cite ?? []))
    expect(cites.filter(c => !SOURCES.some(s => s.id === c))).toEqual([])
    expect(replyFor('今天天气如何').some(p => p.cite)).toBe(false)
    expect(citedSources(initialChat.messages).map(s => s.id)).toEqual(['letter', 'market'])
    expect(citedSources([])).toEqual([])
  })
})
