import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import registry from '../../registry/components-registry.json'
import tokenRegistry from '../../registry/token-registry.json'
import schema from '../../schemas/components-registry.v1.schema.json'
import { wave5BlockComponents, wave5BlockMetadata } from '../src/components-kit/wave5-blocks'
import * as board from '../src/components-kit/wave5-blocks/ai-eval-benchmark-board'
import * as course from '../src/components-kit/wave5-blocks/course-learning-player'
import * as crm from '../src/components-kit/wave5-blocks/crm-deal-detail-panel'
import * as importer from '../src/components-kit/wave5-blocks/data-import-mapper'
import * as pipeline from '../src/components-kit/wave5-blocks/deployment-pipeline-console'
import * as docs from '../src/components-kit/wave5-blocks/developer-docs-hub'
import * as cart from '../src/components-kit/wave5-blocks/ecommerce-cart-drawer-page'
import * as feed from '../src/components-kit/wave5-blocks/social-community-feed'

const ids = [
  'block-developer-docs-hub',
  'block-ecommerce-cart-drawer-page',
  'block-social-community-feed',
  'block-course-learning-player',
  'block-deployment-pipeline-console',
  'block-crm-deal-detail-panel',
  'block-data-import-mapper',
  'block-ai-eval-benchmark-board'
]

const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave5-blocks'
const html = <P extends object>(c: ComponentType<P>, props?: P) => renderToStaticMarkup(createElement(c, props as P))
const text = (markup: string) => markup.replace(/<[^>]+>/g, '')
const count = (markup: string, pattern: RegExp) => [...markup.matchAll(pattern)].length
const MAIN = /<main\b|role=["'{]+main\b/i

const runner = <S, A>(reducer: (s: S, a: A) => S, initial: S) => (actions: A[], from: S = initial) => actions.reduce(reducer, from)
const runDocs = runner(docs.docsReducer, docs.initialDocsState)
const runCart = runner(cart.cartReducer, cart.initialCartState)
const runFeed = runner(feed.feedReducer, feed.initialFeedState)
const runCourse = runner(course.playerReducer, course.initialPlayerState)
const runPipe = runner(pipeline.pipelineReducer, pipeline.initialPipelineState)
const runDeal = runner(crm.dealReducer, crm.initialDealState)
const runImport = runner(importer.importReducer, importer.initialImportState)
const runBoard = runner(board.boardReducer, board.initialBoardState)

const states: Record<string, string[]> = {
  'block-developer-docs-hub': [
    html(docs.DeveloperDocsHub, { defaultState: runDocs([{ type: 'field', name: 'to', value: '138' }, { type: 'send' }]) }),
    html(docs.DeveloperDocsHub, { defaultState: runDocs([{ type: 'open', id: 'quickstart' }, { type: 'lang', value: 'python' }, { type: 'query', value: '不存在' }]) })
  ],
  'block-ecommerce-cart-drawer-page': [
    html(cart.EcommerceCartDrawerPage, { defaultState: runCart([{ type: 'draft-coupon', value: 'NOPE' }, { type: 'apply-coupon' }, { type: 'remove', id: 'filter' }]) }),
    html(cart.EcommerceCartDrawerPage, { defaultState: runCart([{ type: 'apply-coupon', code: 'BAOYOU' }, { type: 'checkout' }]) }),
    html(cart.EcommerceCartDrawerPage, { defaultState: runCart(cart.INITIAL_LINES.map(l => ({ type: 'remove', id: l.id }))) })
  ],
  'block-social-community-feed': [
    html(feed.SocialCommunityFeed, { defaultState: runFeed([{ type: 'publish' }, { type: 'comment', id: 'post-1' }, { type: 'toggle-comments', id: 'post-2' }]) }),
    html(feed.SocialCommunityFeed, { defaultState: runFeed([{ type: 'topic', value: 'gear' }, { type: 'saved-only' }]) })
  ],
  'block-course-learning-player': [
    html(course.CourseLearningPlayer, { defaultState: runCourse([{ type: 'tab', value: 'notes' }, { type: 'save-note' }]) }),
    html(course.CourseLearningPlayer, { defaultState: runCourse([{ type: 'open', id: 'read-negative' }, { type: 'tab', value: 'questions' }, { type: 'ask' }]) }),
    html(course.CourseLearningPlayer, { defaultState: runCourse([{ type: 'complete' }, { type: 'toggle-play' }]) })
  ],
  'block-deployment-pipeline-console': [
    html(pipeline.DeploymentPipelineConsole, { defaultState: runPipe([{ type: 'open-rollback' }, { type: 'rollback' }]) }),
    html(pipeline.DeploymentPipelineConsole, { defaultState: runPipe([{ type: 'query', value: '不存在的日志' }]) }),
    html(pipeline.DeploymentPipelineConsole, { defaultState: runPipe([{ type: 'advance' }, { type: 'advance' }]) })
  ],
  'block-crm-deal-detail-panel': [
    html(crm.CrmDealDetailPanel, { defaultState: runDeal([{ type: 'kind', value: 'note' }, { type: 'add' }, { type: 'filter', value: 'note' }]) }),
    html(crm.CrmDealDetailPanel, { defaultState: runDeal([{ type: 'stage', id: 'won' }, { type: 'primary', id: 'c-3' }]) })
  ],
  'block-data-import-mapper': [
    html(importer.DataImportMapper, { defaultState: runImport([{ type: 'map', column: 0, target: '' }, { type: 'import' }, { type: 'only-errors' }]) }),
    html(importer.DataImportMapper, { defaultState: runImport([{ type: 'file', id: 'channel' }, { type: 'skip-invalid' }, { type: 'import' }]) }),
    html(importer.DataImportMapper, { defaultState: runImport(importer.FILES[0].columns.map((_, column) => ({ type: 'map', column, target: '' }))) })
  ],
  'block-ai-eval-benchmark-board': [
    html(board.AiEvalBenchmarkBoard, { defaultState: runBoard([{ type: 'max-cost', value: 20 }, { type: 'sort', value: 'latency' }]) }),
    html(board.AiEvalBenchmarkBoard, { defaultState: runBoard([{ type: 'max-cost', value: 1 }]) })
  ]
}

const renders = (id: string) => [html(wave5BlockComponents[id].Demo), ...states[id]]

describe('Wave 5 导出契约', () => {
  it('8 个区块与 8 条 metadata 的 ID、顺序完全一致，且不与注册表重名', () => {
    expect(Object.keys(wave5BlockComponents)).toEqual(ids)
    expect(wave5BlockMetadata.map(m => m.id)).toEqual(ids)
    const others = registry.items.filter(i => !(i.category === 'page-block' && ids.includes(i.id))).map(i => i.id)
    expect(others.filter(i => ids.includes(i))).toEqual([])
  })

  it.each(ids)('%s：条目完整，零参与多态均可正常 SSR 渲染', id => {
    const entry = wave5BlockComponents[id]
    expect(Object.keys(entry).sort()).toEqual(['Demo', 'codeSnippet', 'id'])
    expect(entry.id).toBe(id)
    for (const out of renders(id)) {
      expect(out).toMatch(/^<section [^>]*aria-labelledby=/)
      expect(out).toMatch(/<h2/)
      expect(out).not.toMatch(/NaN|\[object Object\]|undefined/)
    }
  })

  it.each(ids)('%s：codeSnippet 源自真实文件，仅依赖 react 与 lucide-react', id => {
    const { codeSnippet, Demo } = wave5BlockComponents[id]
    const imports = [...codeSnippet.matchAll(/from '([^']+)'/g)].map(m => m[1])
    expect(imports.length).toBeGreaterThan(0)
    expect(imports.filter(i => i !== 'react' && i !== 'lucide-react')).toEqual([])
    expect(codeSnippet).toContain(`export function ${Demo.name}(`)
  })
})

describe('Wave 5 metadata 契约', () => {
  const rule = schema.properties.items.items
  const tokens = new Map(tokenRegistry.tokens.map(t => [t.path, t.css]))
  const presets = readdirSync(resolve(root, 'presets')).map(f => f.replace('.preset.json', '')).sort()

  it.each(ids)('%s：字段齐全，符合 v1 schema 且覆盖全部 20 套预设', id => {
    const { showpiece, ...item } = wave5BlockMetadata.find(m => m.id === id)!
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
    const { snippet, tokensUsed } = wave5BlockMetadata.find(m => m.id === id)!
    expect(new Set(tokensUsed).size).toBe(tokensUsed.length)
    const declared = tokensUsed.map(path => tokens.get(path))
    expect(declared).not.toContain(undefined)
    const used = [...snippet.matchAll(/var\((--[\w-]+)\)/g)].map(m => m[1])
    expect(new Set(used)).toEqual(new Set(declared))
    expect(snippet).not.toMatch(/#[\da-f]{3,8}\b|(?:rgba?|hsla?|oklch)\(/i)
  })
})

describe('Wave 5 地标与无障碍', () => {
  it.each(ids)('%s：源码、snippet 与所有渲染态均零 main 地标', id => {
    expect(wave5BlockComponents[id].codeSnippet).not.toMatch(MAIN)
    expect(wave5BlockMetadata.find(m => m.id === id)!.snippet).not.toMatch(MAIN)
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

describe('Wave 5 静态门禁', () => {
  it.each(ids)('%s：零裸色、零 Tailwind 任意值、无 dark: 改色', id => {
    const code = wave5BlockComponents[id].codeSnippet
    expect(code).not.toMatch(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/i)
    expect(code).not.toMatch(/(?<![\w-])(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/i)
    expect(code).not.toMatch(/(?<![\w-])(?:bg|text|border|ring|fill|stroke|outline|accent|decoration|divide)-(?:white|black|[a-z]+-(?:50|[1-9]00|950))(?![\w-])/)
    expect(code).not.toMatch(/[a-z]-\[/)
    expect(code).not.toMatch(/\bdark:/)
  })

  it.each(ids)('%s：基于容器查询响应，过渡均遵循 prefers-reduced-motion', id => {
    const code = wave5BlockComponents[id].codeSnippet
    expect(code).toMatch(/@container/)
    expect(code).toMatch(/(?<![\w-])@(?:xl|2xl|3xl|4xl|5xl):/)
    // Tailwind v4 的反向容器查询是 @max-2xl:，写成 max-@2xl: 会静默失效
    expect(code).not.toMatch(/max-@/)
    expect(code).not.toMatch(/animate-|behavior: ?'smooth'/)
    for (const line of code.split('\n')) {
      if (/(?<![\w-])transition-(?!none)/.test(line)) expect(line).toContain('motion-reduce:transition-none')
    }
  })

  it('verify-invariants.mjs 对 wave5-blocks 全部 10 个文件 0 errors / 0 warnings', () => {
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

describe('1. 开发者文档中心', () => {
  const send = docs.findChapter('send')

  it('试运行按令牌与参数返回 202 / 401 / 422，并给出字段级错误', () => {
    expect(runDocs([{ type: 'send' }])).toMatchObject({ status: 202, requested: true })
    expect(runDocs([{ type: 'token', value: 'expired' }, { type: 'send' }]).status).toBe(401)

    const invalid = runDocs([{ type: 'field', name: 'to', value: '13800138000' }, { type: 'send' }])
    expect(invalid.status).toBe(422)
    const out = html(docs.DeveloperDocsHub, { defaultState: invalid })
    expect(out).toContain('data-response="422"')
    expect(count(out, /<input[^>]*aria-invalid="true"/g)).toBe(1)

    // 修改参数后旧的错误立即撤下
    expect(html(docs.DeveloperDocsHub, { defaultState: runDocs([{ type: 'field', name: 'to', value: '+8613800138000' }], invalid) })).not.toContain('aria-invalid="true"')
  })

  it('三种语言的示例代码随参数更新，并正确转义用户输入', () => {
    const values = { to: '+8613900139000', template: "it's", idempotency_key: '' }
    for (const lang of ['curl', 'node', 'python'] as const) {
      const code = docs.buildSample(send, lang, values, 'active')
      expect(code).toContain('+8613900139000')
      expect(code).not.toContain('idempotency_key')
    }
    expect(docs.buildSample(send, 'curl', values, 'active')).toContain("it'\\''s")
    expect(docs.buildSample(docs.findChapter('status'), 'curl', { id: 'msg_9' }, 'active')).toContain('/v1/messages/msg_9')
  })

  it('响应可手动切换，章节搜索匹配路径，切换章节重置响应', () => {
    expect(runDocs([{ type: 'view-response', status: 429 }]).status).toBe(429)
    expect(docs.filterChapters('/v1/tokens').map(c => c.id)).toEqual(['tokens'])
    expect(runDocs([{ type: 'view-response', status: 429 }, { type: 'open', id: 'status' }])).toMatchObject({ chapterId: 'status', status: 200 })
    expect(docs.chapterResponses(docs.findChapter('quickstart'), {}).map(r => r.status)).toEqual([200, 401, 429])
  })
})

describe('2. 购物车与优惠券结算', () => {
  const totals = (s: cart.CartState) => cart.cartTotals(s.lines, s.couponCode)

  it('数量限制在 1 与库存之间，勾选、移除与撤销保持原顺序', () => {
    expect(totals(cart.initialCartState)).toMatchObject({ count: 3, subtotal: 26500, shipping: 1200, total: 27700, toFreeShipping: 3400 })
    const qty = (value: number) => runCart([{ type: 'quantity', id: 'filter', value }]).lines.find(l => l.id === 'filter')!.quantity
    expect([qty(0), qty(2), qty(99), qty(Number.NaN)]).toEqual([1, 2, 3, 1])

    const undone = runCart([{ type: 'remove', id: 'beans' }, { type: 'undo-remove' }])
    expect(undone.lines.map(l => l.id)).toEqual(cart.INITIAL_LINES.map(l => l.id))
    expect(runCart([{ type: 'toggle-all' }]).lines.every(l => l.selected)).toBe(true)
  })

  it('优惠码校验门槛；商品减少后优惠自动失效，不会多减', () => {
    expect(runCart([{ type: 'apply-coupon' }]).couponError).toContain('请输入')
    expect(runCart([{ type: 'apply-coupon', code: 'nope' }]).couponError).toContain('没有找到')
    expect(runCart([{ type: 'apply-coupon', code: 'HAODOU40' }]).couponError).toContain('还差 ¥135.00')

    const applied = runCart([{ type: 'quantity', id: 'kettle', value: 2 }, { type: 'apply-coupon', code: ' haodou40 ' }])
    expect(totals(applied)).toMatchObject({ subtotal: 43300, discount: 4000, shipping: 0, total: 39300 })
    const dropped = runCart([{ type: 'quantity', id: 'kettle', value: 1 }], applied)
    expect(totals(dropped)).toMatchObject({ discount: 0, couponShortfall: 13500, total: 27700 })
    expect(totals(runCart([{ type: 'apply-coupon', code: 'BAOYOU' }])).shipping).toBe(0)
  })

  it('任意组合下金额守恒：应付 = 商品 − 优惠 + 运费，且均为非负整数', () => {
    for (const code of ['', ...cart.COUPONS.map(c => c.code)]) {
      for (let mask = 0; mask < 16; mask++) {
        for (const quantity of [1, 3]) {
          const lines = cart.INITIAL_LINES.map((l, i) => ({ ...l, quantity, selected: !!(mask & (1 << i)) }))
          const t = cart.cartTotals(lines, code)
          expect(t.total).toBe(t.subtotal - t.discount + t.shipping)
          for (const n of [t.subtotal, t.discount, t.shipping, t.total, t.toFreeShipping]) expect(Number.isInteger(n) && n >= 0).toBe(true)
          expect(t.freeShippingPercent).toBeLessThanOrEqual(100)
          if (mask === 0) expect(t.total).toBe(0)
        }
      }
    }
  })

  it('未选择商品不能提交；提交后锁定编辑并可返回', () => {
    const none = runCart([{ type: 'toggle-all' }, { type: 'toggle-all' }])
    expect(runCart([{ type: 'checkout' }], none)).toMatchObject({ placed: false, notice: '请先选择要结算的商品' })
    const placed = runCart([{ type: 'checkout' }])
    const out = html(cart.EcommerceCartDrawerPage, { defaultState: placed })
    expect(out).toContain('data-drawer="placed"')
    expect(text(out)).not.toContain('增加一件')
    expect(runCart([{ type: 'edit-order' }], placed).placed).toBe(false)
  })
})

describe('3. 社区动态流', () => {
  it('热门按热度、最新按时间排序，话题与收藏可叠加筛选', () => {
    const order = (s: feed.FeedState) => feed.visiblePosts(s).map(p => p.id)
    expect(order(runFeed([{ type: 'sort', value: 'latest' }]))).toEqual(['post-2', 'post-1', 'post-4', 'post-3'])
    expect(order(feed.initialFeedState)[0]).toBe('post-1')
    expect(order(feed.initialFeedState)).not.toEqual(['post-2', 'post-1', 'post-4', 'post-3'])
    expect(order(runFeed([{ type: 'saved-only' }]))).toEqual(['post-3'])
    expect(order(runFeed([{ type: 'topic', value: 'gear' }]))).toEqual(['post-4'])
  })

  it('发帖校验空内容与字数，发布后切到最新并置顶', () => {
    expect(runFeed([{ type: 'publish' }]).draftError).toContain('写点内容')
    expect(runFeed([{ type: 'draft', value: '鸟'.repeat(feed.POST_LIMIT + 3) }, { type: 'publish' }]).draftError).toContain('超出 3 个字')
    const posted = runFeed([{ type: 'saved-only' }, { type: 'draft', value: '河边有一只翠鸟' }, { type: 'publish' }])
    expect(posted).toMatchObject({ sort: 'latest', savedOnly: false, draft: '' })
    expect(feed.visiblePosts(posted)[0].body).toBe('河边有一只翠鸟')
  })

  it('点赞与收藏可逆，评论展开、校验并计数', () => {
    const post = (s: feed.FeedState, id: string) => s.posts.find(p => p.id === id)!
    const liked = runFeed([{ type: 'like', id: 'post-1' }, { type: 'save', id: 'post-1' }])
    expect(post(liked, 'post-1')).toMatchObject({ likes: 47, liked: true, saved: true })
    expect(post(runFeed([{ type: 'like', id: 'post-1' }], liked), 'post-1')).toMatchObject({ likes: 46, liked: false })

    expect(runFeed([{ type: 'comment', id: 'post-2' }]).commentError).toBe('post-2')
    const commented = runFeed([{ type: 'toggle-comments', id: 'post-2' }, { type: 'draft-comment', id: 'post-2', value: '像黄眉' }, { type: 'comment', id: 'post-2' }])
    expect(post(commented, 'post-2').comments).toHaveLength(1)
    expect(commented.commentDrafts['post-2']).toBe('')
    expect(count(html(feed.SocialCommunityFeed, { defaultState: commented }), /aria-expanded="true"/g)).toBe(2)
  })
})

describe('4. 在线课程学习工作台', () => {
  it('播放逐秒推进并在结尾停止，再次播放从头开始；字幕随位置变化', () => {
    const lesson = course.findLesson('develop')
    expect(runCourse([{ type: 'tick' }]).position).toBe(96)
    const ending = runCourse([{ type: 'seek', at: lesson.duration - 1 }, { type: 'toggle-play' }, { type: 'tick' }])
    expect(ending).toMatchObject({ position: lesson.duration, playing: false })
    expect(runCourse([{ type: 'toggle-play' }], ending)).toMatchObject({ position: 0, playing: true })
    expect(course.cueAt(lesson, 89).at).toBe(0)
    expect(course.cueAt(lesson, 90).at).toBe(90)
    expect(course.formatClock(380)).toBe('06:20')
  })

  it('完成打卡计入进度，连续天数每天只加一次', () => {
    expect(course.coursePercent(course.initialPlayerState.done)).toBe(40)
    const done = runCourse([{ type: 'complete' }, { type: 'complete' }, { type: 'open', id: 'fix-wash' }, { type: 'complete' }])
    expect(done).toMatchObject({ streak: 7, checkedInToday: true })
    expect(course.coursePercent(done.done)).toBe(80)
  })

  it('笔记记录当前时间并按时间排序，问题校验长度；三页签各自渲染', () => {
    const noted = runCourse([{ type: 'seek', at: 10 }, { type: 'draft-note', value: '先量水温' }, { type: 'save-note' }])
    expect(noted.notes.map(n => n.at)).toEqual([10, 42])
    expect(runCourse([{ type: 'draft-question', value: '为什么' }, { type: 'ask' }]).questionError).toContain('至少 5 个字')
    for (const tab of ['handout', 'notes', 'questions'] as const) {
      const out = html(course.CourseLearningPlayer, { defaultState: runCourse([{ type: 'tab', value: tab }]) })
      expect(out).toContain(`data-panel="${tab}"`)
      expect(count(out, /role="tab"/g)).toBe(3)
      expect(count(out, /aria-selected="true"/g)).toBe(1)
    }
  })
})

describe('5. 发布流水线控制台', () => {
  const status = (s: pipeline.PipelineState) => s.stages.map(x => x.status)

  it('灰度逐级放量至全量上线，之后没有下一步', () => {
    expect(status(pipeline.initialPipelineState)).toEqual(['passed', 'passed', 'running', 'pending'])
    const half = runPipe([{ type: 'advance' }])
    expect(half.traffic).toBe(50)
    const live = runPipe([{ type: 'advance' }], half)
    expect(live.traffic).toBe(100)
    expect(status(live)).toEqual(['passed', 'passed', 'passed', 'passed'])
    expect(pipeline.nextStep(live)).toBeNull()
    expect(runPipe([{ type: 'advance' }], live)).toBe(live)
  })

  it('回滚必须先打开确认区并输入稳定版本号', () => {
    expect(runPipe([{ type: 'confirm-text', value: pipeline.RELEASE.stable }, { type: 'rollback' }]).traffic).toBe(10)
    const wrong = runPipe([{ type: 'open-rollback' }, { type: 'confirm-text', value: 'v4.18.0' }, { type: 'rollback' }])
    expect(wrong).toMatchObject({ traffic: 10, rollbackOpen: true })
    expect(wrong.confirmError).toContain(pipeline.RELEASE.stable)

    const confirm: pipeline.PipelineAction[] = [{ type: 'open-rollback' }, { type: 'confirm-text', value: pipeline.RELEASE.stable }, { type: 'rollback' }]
    const canary = runPipe(confirm)
    expect(canary).toMatchObject({ traffic: 0, rollbackOpen: false })
    expect(status(canary)).toEqual(['passed', 'passed', 'rolled-back', 'pending'])
    expect(runPipe([{ type: 'open-rollback' }], canary).rollbackOpen).toBe(false)
    expect(status(runPipe([{ type: 'advance' }, { type: 'advance' }, ...confirm]))).toEqual(['passed', 'passed', 'rolled-back', 'rolled-back'])
    expect(status(runPipe([{ type: 'redeploy' }], canary))).toEqual(['passed', 'passed', 'running', 'pending'])
  })

  it('日志按阶段、级别与关键词叠加筛选，且编号唯一', () => {
    const s = runPipe([{ type: 'stage-filter', value: 'canary' }, { type: 'level-filter', value: 'warn' }])
    expect(pipeline.filterLogs(s).map(l => l.id)).toEqual([8])
    expect(pipeline.filterLogs(runPipe([{ type: 'query', value: 'p95' }]))).toHaveLength(1)
    expect(pipeline.filterLogs(runPipe([{ type: 'clear-filters' }], s))).toHaveLength(9)
    const logIds = runPipe([{ type: 'advance' }, { type: 'advance' }]).logs.map(l => l.id)
    expect(new Set(logIds).size).toBe(logIds.length)
  })
})

describe('6. CRM 商机详情', () => {
  it('阶段变更更新折算金额并写入时间线，重复点击无副作用', () => {
    expect(crm.forecast('proposal')).toBe(640000)
    const moved = runDeal([{ type: 'stage', id: 'negotiate' }])
    expect(moved.activities[0]).toMatchObject({ kind: 'stage', body: '阶段推进到“商务谈判”' })
    expect(runDeal([{ type: 'stage', id: 'negotiate' }], moved)).toBe(moved)
    expect(runDeal([{ type: 'stage', id: 'discover' }], moved).activities[0].body).toContain('退回到')
    expect(html(crm.CrmDealDetailPanel, { defaultState: moved })).toContain('data-forecast="960000"')
  })

  it('跟进记录校验内容，保存后置顶、更新下一步，且不会被筛选隐藏', () => {
    expect(runDeal([{ type: 'body', value: '好' }, { type: 'add' }]).error).toContain('至少 4 个字')
    const saved = runDeal([
      { type: 'filter', value: 'email' },
      { type: 'kind', value: 'meeting' },
      { type: 'contact', id: 'c-2' },
      { type: 'body', value: '测试报告已通过评审' },
      { type: 'next-draft', value: '安排合同评审' },
      { type: 'add' }
    ])
    expect(saved.activities[0]).toMatchObject({ kind: 'meeting', contactId: 'c-2', body: '测试报告已通过评审' })
    expect(saved).toMatchObject({ filter: 'all', nextStep: '安排合同评审', body: '', nextDraft: '' })
    expect(runDeal([{ type: 'body', value: '再次电话确认' }, { type: 'add' }], saved).nextStep).toBe('安排合同评审')
  })

  it('主要联系人排在首位且唯一，时间线可按类型筛选', () => {
    const out = html(crm.CrmDealDetailPanel, { defaultState: runDeal([{ type: 'primary', id: 'c-3' }]) })
    expect([...out.matchAll(/data-contact="([^"]+)"/g)].map(m => m[1])).toEqual(['c-3', 'c-1', 'c-2'])
    expect(count(out, /data-contact=/g)).toBe(3)
    expect(crm.filterActivities(crm.INITIAL_ACTIVITIES, 'call')).toHaveLength(1)
  })
})

describe('7. 数据导入字段映射', () => {
  const [customers, channel] = importer.FILES

  it('按中英文列名自动匹配，同一目标只分配一次', () => {
    expect(importer.autoMap(customers.columns)).toEqual(['company', 'contact', 'phone', 'email', 'amount', '', ''])
    expect(importer.autoMap(channel.columns)).toEqual(['company', 'contact', 'phone', 'email', ''])
    expect(importer.autoMap(['手机', '电话'])).toEqual(['phone', ''])
  })

  it('改选已占用的目标时释放原来的列', () => {
    const moved = runImport([{ type: 'map', column: 6, target: 'contact' }])
    expect(moved.mapping).toEqual(['company', '', 'phone', 'email', 'amount', '', 'contact'])
    expect(moved.notice).toContain('“联系人”不再导入')
  })

  it('逐单元格校验并按字段统计错误，行号与原表一致', () => {
    const x = importer.analyzeImport(customers, importer.autoMap(customers.columns))
    expect(x).toMatchObject({ validCount: 2, invalidCount: 4 })
    expect(x.errorsByField.map(e => [e.target.id, e.count])).toEqual([['company', 1], ['phone', 1], ['email', 1], ['amount', 1]])
    expect(x.rows.filter(r => r.errorCount > 0).map(r => r.number)).toEqual([3, 4, 5, 6])
    const signed = importer.TARGETS.find(t => t.id === 'signedAt')!
    expect(importer.cellError(signed, '2026-02-29')).not.toBe('')
    expect(importer.cellError(signed, '2028-02-29')).toBe('')
    expect(importer.cellError(signed, '')).toBe('')
  })

  it('缺少必填字段或存在错误行时阻止导入，勾选跳过后只导入有效行', () => {
    expect(runImport([{ type: 'map', column: 2, target: '' }, { type: 'import' }])).toMatchObject({ result: null, error: '请先为“手机号”选择来源列' })
    expect(runImport([{ type: 'import' }])).toMatchObject({ result: null })
    const done = runImport([{ type: 'skip-invalid' }, { type: 'import' }])
    expect(done.result).toEqual({ imported: 2, skipped: 4 })
    // 改动映射后旧的导入结果作废
    expect(runImport([{ type: 'map', column: 5, target: 'signedAt' }], done).result).toBeNull()
    expect(count(html(importer.DataImportMapper, { defaultState: runImport([{ type: 'only-errors' }]) }), /data-row=/g)).toBe(4)
  })
})

describe('8. AI 模型评测对比看板', () => {
  it('不同偏好给出不同推荐，推荐始终在上限以内', () => {
    const winner = (preference: board.Preference, maxCost = board.COST_MAX, maxLatency = board.LATENCY_MAX) => board.pickWinner({ preference, maxCost, maxLatency })?.id
    expect([winner('quality'), winner('balanced'), winner('cost'), winner('speed')]).toEqual(['aster', 'ember', 'dune', 'ember'])
    expect(winner('quality', 30)).toBe('boreal')
    expect(winner('quality', 30, 2)).toBe('ember')
    expect(winner('quality', 1)).toBeUndefined()
    expect(html(board.AiEvalBenchmarkBoard, { defaultState: runBoard([{ type: 'max-cost', value: 1 }]) })).toContain('data-winner="none"')
  })

  it('首次排序展示更优一端，再次点击反转，超限模型始终在末尾', () => {
    const cost = runBoard([{ type: 'sort', value: 'cost' }])
    expect(cost.descending).toBe(false)
    expect(board.sortModels(cost)[0].id).toBe('dune')
    const coding = runBoard([{ type: 'sort', value: 'coding' }])
    expect(board.sortModels(coding)[0].id).toBe('boreal')
    expect(runBoard([{ type: 'sort', value: 'coding' }], coding).descending).toBe(false)
    const capped = runBoard([{ type: 'sort', value: 'coding' }, { type: 'max-cost', value: 20 }])
    expect(board.sortModels(capped).map(m => m.id)).toEqual(['ember', 'fjord', 'dune', 'boreal', 'aster', 'cinder'])
  })

  it('每列最佳值只在上限以内评选，表格与散点覆盖全部模型', () => {
    const s = runBoard([{ type: 'max-cost', value: 20 }])
    const eligible = board.MODELS.filter(m => board.withinLimits(m, s))
    expect(board.bestValue('coding', eligible)).toBe(83)
    expect(board.bestValue('latency', eligible)).toBe(0.9)
    expect(board.bestValue('coding', [])).toBeNull()
    const out = html(board.AiEvalBenchmarkBoard, { defaultState: s })
    expect(count(out, /data-model=/g)).toBe(6)
    expect(count(out, /data-dot=/g)).toBe(6)
    expect(count(out, /data-inside="false"/g)).toBe(3)
    expect(count(out, /aria-sort=/g)).toBe(1)
    expect(count(out, /data-best="true"/g)).toBeGreaterThanOrEqual(8)
  })
})
