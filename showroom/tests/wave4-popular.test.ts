import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { describe, expect, it } from 'vitest'
import registry from '../../registry/components-registry.json'
import schema from '../../schemas/components-registry.v1.schema.json'
import tokenRegistry from '../../registry/token-registry.json'
import { wave4PopularComponents, wave4PopularMetadata } from '../src/components-kit/wave4-popular'
import { flowReducer, PopularAuroraBannerDemo, RAYS } from '../src/components-kit/wave4-popular/popular-aurora-banner'
import { flipTo, LEAD, PopularFlipWordsHeroDemo, WORDS } from '../src/components-kit/wave4-popular/popular-flip-words-hero'
import { centerOffset, PLANS, PopularSpotlightPricingCardDemo, yearlySaving } from '../src/components-kit/wave4-popular/popular-spotlight-pricing-card'
import { PopularElasticTabsDemo, tabTarget, TIDES } from '../src/components-kit/wave4-popular/popular-elastic-tabs'
import { diffPhrases, PopularAiPromptEnhancerDemo, STYLES } from '../src/components-kit/wave4-popular/popular-ai-prompt-enhancer'
import { PopularExpandableBentoTileDemo, TILES, tileTransform } from '../src/components-kit/wave4-popular/popular-expandable-bento-tile'
import { eventAt, feedReducer, filterEvents, KEEP, PopularLivePulseFeedDemo, ROWS, startFeed } from '../src/components-kit/wave4-popular/popular-live-pulse-feed'
import { ABILITIES, compareText, MODELS, PopularAiModelSelectorDemo, RECOMMENDED } from '../src/components-kit/wave4-popular/popular-ai-model-selector'

const root = resolve(import.meta.dirname, '../..')
const relative = 'showroom/src/components-kit/wave4-popular'
const dir = join(root, relative)
const files = readdirSync(dir)
const read = (file: string) => readFileSync(join(dir, file), 'utf8')
const presets = readdirSync(join(root, 'presets')).map(file => file.replace('.preset.json', '')).sort()
const ids = [
  'popular-aurora-banner', 'popular-flip-words-hero', 'popular-spotlight-pricing-card', 'popular-elastic-tabs',
  'popular-ai-prompt-enhancer', 'popular-expandable-bento-tile', 'popular-live-pulse-feed', 'popular-ai-model-selector'
]
const stars = ['popular-spotlight-pricing-card', 'popular-expandable-bento-tile']

function html<P extends object>(component: ComponentType<P>, props: P) {
  return renderToStaticMarkup(createElement(component, props))
}
const render = (id: string) => html(wave4PopularComponents[id].Demo, {})
const count = (source: string, pattern: RegExp) => source.match(pattern)?.length ?? 0

type Rule = { selector: string; body: string }
/** 拆出普通规则、reduced-motion 规则与关键帧内的声明；只支持本目录使用的两层结构。 */
function parseCss(file: string) {
  const css = read(file).replace(/\/\*[\s\S]*?\*\//g, '')
  const keyframes = /@keyframes[^{]+\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g
  const media = /@media \(prefers-reduced-motion: reduce\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/
  const rules = (text: string): Rule[] => [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .flatMap(([, selectors, body]) => selectors.split(',').map(selector => ({ selector: selector.trim(), body })))
  return {
    normal: rules(css.replace(keyframes, '').replace(media, '')),
    reduced: rules(css.match(media)?.[1] ?? ''),
    frames: [...css.matchAll(keyframes)].flatMap(([, body]) => rules(body))
  }
}
const declares = (body: string, prop: string, value = '') => new RegExp(`(?:^|[\\s;])${prop}:\\s*${value}`).test(body)

describe('导出与元数据契约', () => {
  it('8 个 ID、键名与元数据顺序一致', () => {
    expect(Object.keys(wave4PopularComponents)).toEqual(ids)
    expect(wave4PopularMetadata.map(item => item.id)).toEqual(ids)
    for (const id of ids) {
      expect(Object.keys(wave4PopularComponents[id]).sort()).toEqual(['Demo', 'codeSnippet', 'id'])
      expect(wave4PopularComponents[id].id).toBe(id)
      expect(typeof wave4PopularComponents[id].Demo).toBe('function')
    }
  })

  it('ID 与现有注册表的其他条目不冲突', () => {
    // 接入后注册表会包含这 8 项，因此只检查同 ID 条目的分类
    for (const item of registry.items) if (ids.includes(item.id)) expect(item.category).toBe('popular-motion')
  })

  it('showpiece 恰为 spotlight-pricing-card 与 expandable-bento-tile 两项，且与 tier 一致', () => {
    const marked = wave4PopularMetadata.filter(item => item.showpiece).map(item => item.id)
    expect(marked).toEqual(stars)
    for (const item of wave4PopularMetadata) expect(item.tier).toBe(item.showpiece ? 'showpiece' : 'standard')
  })

  it.each(wave4PopularMetadata)('$id 去掉 showpiece 后符合注册表 v1 schema', ({ showpiece: _, ...entry }) => {
    const rule = schema.properties.items.items
    expect(Object.keys(entry).sort()).toEqual([...rule.required].sort())
    expect(entry).toMatchObject({ kind: 'component', category: 'popular-motion' })
    expect(entry.id).toMatch(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/)
    for (const text of [entry.name, entry.a11y.keyboard, entry.a11y.reducedMotion]) expect(text.trim()).not.toBe('')
    expect(new Set(entry.compatiblePresets).size).toBe(entry.compatiblePresets.length)
    expect([...entry.compatiblePresets].sort()).toEqual(presets)
  })

  it('snippet 引用的变量与 tokensUsed 完全一致，且全部已登记', () => {
    const tokens = new Map(tokenRegistry.tokens.map(token => [token.path, token.css]))
    for (const { id, snippet, tokensUsed } of wave4PopularMetadata) {
      const declared = tokensUsed.map(path => tokens.get(path))
      expect(declared, id).not.toContain(undefined)
      const used = [...snippet.matchAll(/var\((--[\w-]+)\)/g)].map(match => match[1])
      expect(new Set(used), id).toEqual(new Set(declared))
    }
  })

  it('codeSnippet 含完整组件与样式源码', async () => {
    // Vitest 会清空 .css?raw，因此经真实 Vite 管线加载（中间件模式，不监听端口）
    const cacheDir = mkdtempSync(join(tmpdir(), 'wave4-popular-vite-'))
    const server = await createServer({
      root: join(root, 'showroom'),
      cacheDir,
      logLevel: 'error',
      server: { middlewareMode: true, ws: false, watch: null },
      optimizeDeps: { noDiscovery: true }
    })
    try {
      const loaded = await server.ssrLoadModule('/src/components-kit/wave4-popular/index.ts')
      for (const id of ids) {
        const { codeSnippet } = loaded.wave4PopularComponents[id]
        expect(codeSnippet).toContain(`// ${id}.tsx`)
        expect(codeSnippet).toContain(read(`${id}.tsx`).trim())
        expect(codeSnippet).toContain(read(`${id}.css`).trim())
      }
    } finally {
      await server.close()
      rmSync(cacheDir, { recursive: true, force: true })
    }
  })
})

describe('服务端渲染', () => {
  it.each(ids)('%s 不含 <main>，避免与画廊页面的主区域冲突', id => {
    expect(render(id)).not.toMatch(/<main\b|role="main"/)
    expect(read(`${id}.tsx`)).not.toMatch(/<main\b/)
  })

  it.each(ids)('%s 零参渲染出可操作按钮，且图标按钮都有名称', id => {
    const page = render(id)
    expect(page).not.toMatch(/NaN|\[object Object\]|undefined/)
    const buttons = [...page.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)]
    expect(buttons.length).toBeGreaterThan(0)
    for (const [, attrs, body] of buttons) {
      expect(attrs).toContain('type="button"')
      expect(/aria-label="[^"]+"/.test(attrs) || body.replace(/<[^>]*>/g, '').trim() !== '', attrs).toBe(true)
    }
  })

  it('同页渲染两遍全部 Demo 时没有重复 id，引用都能找到目标', () => {
    const page = renderToStaticMarkup(createElement('div', null,
      ...[0, 1].flatMap(n => ids.map(id => createElement(wave4PopularComponents[id].Demo, { key: id + n })))))
    const found = [...page.matchAll(/\sid="([^"]+)"/g)].map(match => match[1])
    expect(found.length).toBeGreaterThan(0)
    expect(new Set(found).size).toBe(found.length)
    const refs = [...page.matchAll(/aria-(?:describedby|labelledby|controls|activedescendant)="([^"]+)"/g)].map(match => match[1])
    expect(refs.length).toBeGreaterThan(0)
    for (const ref of refs) expect(found).toContain(ref)
  })
})

describe('关键交互状态', () => {
  it('aurora-banner 暂停后从原处继续，自然停下后重新开始', () => {
    const start = { phase: 'flowing', run: 0 } as const
    const paused = flowReducer(start, 'toggle')
    expect(paused).toEqual({ phase: 'paused', run: 0 })
    expect(flowReducer(paused, 'toggle')).toEqual(start)
    const still = flowReducer(start, 'end')
    expect(still).toEqual({ phase: 'still', run: 0 })
    expect(flowReducer(still, 'toggle')).toEqual({ phase: 'flowing', run: 1 })
  })

  it('aurora-banner 首条光带最后结束，往返次数为偶数因而停在静止姿态', () => {
    expect(RAYS[0].delay).toBe(0)
    for (const { delay } of RAYS.slice(1)) expect(delay).toBeLessThan(0)
    const turns = [...read('popular-aurora-banner.css').matchAll(/animation: pau-\w+ \d+ms ease-in-out (\d+) alternate/g)].map(match => Number(match[1]))
    expect(turns).toHaveLength(2)
    for (const turn of turns) expect(turn % 2).toBe(0)
  })

  it('aurora-banner 播放、书架与试读状态写入属性', () => {
    const page = html(PopularAuroraBannerDemo, {})
    expect(page).toContain('aria-label="暂停极光"')
    expect(page).toMatch(/aria-pressed="false"[^>]*>.*加入书架/)
    expect(page).toMatch(/<p id="[^"]+" hidden=""/)
    const used = html(PopularAuroraBannerDemo, { initialFlow: { phase: 'paused', run: 0 }, initialSaved: true, initialOpen: true })
    expect(used).toContain('data-phase="paused"')
    expect(used).toContain('aria-label="播放极光"')
    expect(used).toMatch(/aria-pressed="true"[^>]*>.*已在书架/)
    expect(used).toContain('aria-expanded="true"')
    expect(used).not.toContain('hidden=""')
  })

  it('flip-words-hero 记录上一个词，重复点选不重播', () => {
    const start = { index: 0, previous: null }
    expect(flipTo(start, 2)).toEqual({ index: 2, previous: 0 })
    expect(flipTo(start, 0)).toBe(start)
  })

  it('flip-words-hero 读屏文本不随当前词变化，首次渲染不翻转', () => {
    const stable = `<span class="sr-only">${LEAD}${WORDS.join('、')}</span>`
    for (const initialIndex of [0, 3]) {
      const page = html(PopularFlipWordsHeroDemo, { initialIndex })
      expect(page).toContain(stable)
      expect(page).not.toMatch(/pfw-(?:in|out)/)
      expect(page).toMatch(new RegExp(`aria-pressed="true"[^>]*>${WORDS[initialIndex]}`))
      expect(count(page, /aria-pressed="true"/g)).toBe(1)
    }
    expect(html(PopularFlipWordsHeroDemo, { initialPlaying: false })).toContain('aria-label="继续自动切换"')
  })

  it('spotlight-pricing-card 灯光位移取目标中心，年付确实更便宜', () => {
    expect(centerOffset({ left: 120, top: 80, width: 40, height: 20 }, { left: 100, top: 50, width: 300, height: 400 })).toBe('40px 40px')
    expect(centerOffset({ left: 10, top: 10, width: 0, height: 0 }, { left: 100, top: 50, width: 300, height: 400 })).toBe('-90px -40px')
    expect(PLANS.map(yearlySaving)).toEqual([48, 78, 98])
  })

  it('spotlight-pricing-card 价格、权益与灯光落点随方案和周期变化', () => {
    for (const plan of PLANS) {
      const page = html(PopularSpotlightPricingCardDemo, { initialPlan: plan.id, initialCycle: 'year' })
      expect(page).toContain(`¥${plan.year}</span>`)
      expect(page).toContain(`比按月付省 ¥${yearlySaving(plan)}`)
      expect(page).toMatch(new RegExp(`<label data-rest="true"(?:(?!</label>).)*${plan.name}</label>`))
      expect(count(page, /data-rest="true"/g)).toBe(1)
      expect(count(page, /type="radio"[^>]*checked=""/g)).toBe(2)
      for (const perk of plan.perks) expect(page).toContain(perk)
    }
  })

  it('spotlight-pricing-card 键盘聚焦点亮描边，并把灯光移到该控件', () => {
    const { normal } = parseCss('popular-spotlight-pricing-card.css')
    expect(normal.find(rule => rule.selector === '.psp-card:has(:focus-visible) > .psp-ring')?.body).toContain('opacity: 1')
    const source = read('popular-spotlight-pricing-card.tsx')
    expect(source).toMatch(/matches\(':focus-visible'\)\) aimAt/)
    expect(source).toContain('onPointerLeave={goRest}')
  })

  it('elastic-tabs 方向键循环，Home 与 End 到首尾，其他按键不处理', () => {
    expect([tabTarget('ArrowRight', 3, 4), tabTarget('ArrowLeft', 0, 4), tabTarget('Home', 2, 4), tabTarget('End', 0, 4)]).toEqual([0, 3, 0, 3])
    expect(tabTarget('Enter', 1, 4)).toBeNull()
  })

  it('elastic-tabs 选中标签、滑块位置与面板保持一致', () => {
    TIDES.forEach(({ id, time }, i) => {
      const page = html(PopularElasticTabsDemo, { initialActive: i })
      expect(page).toMatch(new RegExp(`id="[^"]*-tab-${id}"[^>]*aria-selected="true" tabindex="0"`))
      expect(count(page, /aria-selected="true"/g)).toBe(1)
      expect(page).toContain(`translate:${i * 100}% 0`)
      expect(page).toMatch(new RegExp(`tabindex="0" class="[^"]*pet-panel"><p[^>]*><span[^>]*>${time}`))
      expect(count(page, /tabindex="-1" class="[^"]*invisible"/g)).toBe(TIDES.length - 1)
      expect(page).toContain('data-moved="false"')
    })
  })

  it('ai-prompt-enhancer 差异可还原两侧原文，相邻同类片段已合并', () => {
    const raw = STYLES[0].phrases
    for (const { phrases } of STYLES) {
      const parts = diffPhrases(raw, phrases)
      const side = (kind: string) => parts.filter(part => part.kind === 'same' || part.kind === kind).map(({ text }) => text).join('')
      expect(side('cut')).toBe(raw.join(''))
      expect(side('add')).toBe(phrases.join(''))
      parts.slice(1).forEach((part, i) => expect(part.kind).not.toBe(parts[i].kind))
    }
    expect(diffPhrases(raw, raw)).toEqual([{ kind: 'same', text: raw.join('') }])
    expect(diffPhrases([], ['甲'])).toEqual([{ kind: 'add', text: '甲' }])
    expect(diffPhrases(['甲'], [])).toEqual([{ kind: 'cut', text: '甲' }])
  })

  it('ai-prompt-enhancer 三档风格切换差异标记与主按钮', () => {
    const raw = html(PopularAiPromptEnhancerDemo, { initialStyle: 'raw' })
    expect(raw).not.toMatch(/<ins|<del/)
    expect(raw).toContain('一键润色</button>')
    for (const { id, name, phrases } of STYLES.slice(1)) {
      const page = html(PopularAiPromptEnhancerDemo, { initialStyle: id })
      const parts = diffPhrases(STYLES[0].phrases, phrases)
      const [add, cut] = ['add', 'cut'].map(kind => parts.filter(part => part.kind === kind).length)
      expect(count(page, /<ins /g)).toBe(add)
      expect(count(page, /<del /g)).toBe(cut)
      expect(page).toContain(`新增 ${add} 处，删去 ${cut} 处`)
      expect(page).toContain(`${name}版，`)
      expect(page).toContain('复制这一版</button>')
    }
  })

  it('expandable-bento-tile 变换把底板对齐到瓷砖，零尺寸不产生 NaN', () => {
    const tile = { left: 40, top: 100, width: 100, height: 50 }
    expect(tileTransform(tile, { left: 20, top: 20, width: 400, height: 200 })).toBe('translate(20px, 80px) scale(0.25, 0.25)')
    expect(tileTransform(tile, tile)).toBe('translate(0px, 0px) scale(1, 1)')
    expect(tileTransform(tile, { left: 0, top: 0, width: 0, height: 0 })).toBe('none')
  })

  it('expandable-bento-tile 默认全部收起，展开后其余瓷砖不可操作', () => {
    const closed = html(PopularExpandableBentoTileDemo, {})
    expect(count(closed, /aria-expanded="false"/g)).toBe(TILES.length)
    expect(closed).not.toMatch(/role="region"|inert|aria-controls/)
    for (const { id, name } of TILES) {
      const page = html(PopularExpandableBentoTileDemo, { initialOpen: id })
      expect(page).toMatch(/<ul[^>]*inert=""/)
      expect(count(page, /aria-expanded="true"/g)).toBe(1)
      expect(count(page, /role="region"/g)).toBe(1)
      expect(page).toContain(`aria-label="收起${name}"`)
    }
  })

  it('expandable-bento-tile 的 Esc 只收起自己，收起后还焦', () => {
    const source = read('popular-expandable-bento-tile.tsx')
    expect(source).toMatch(/'Escape'[\s\S]*?preventDefault\(\)[\s\S]*?stopPropagation\(\)[\s\S]*?close\(\)/)
    expect(source).toMatch(/if \(!openId\) \{\s*triggers\.current\.get\(origin\.current\)\?\.focus\(\)/)
  })

  it('live-pulse-feed 新事件插到最前，暂停不接收，继续后不漏', () => {
    const start = startFeed(3)
    expect(start.events.map(({ id }) => id)).toEqual([2, 1, 0])
    const one = feedReducer(start, 'tick')
    expect(one.events[0]).toEqual(eventAt(3))
    const paused = feedReducer(one, 'toggle')
    expect(feedReducer(paused, 'tick')).toBe(paused)
    expect(feedReducer(feedReducer(paused, 'toggle'), 'tick').events[0].id).toBe(4)
    let state = start
    for (let i = 0; i < 100; i++) state = feedReducer(state, 'tick')
    expect(state.events).toHaveLength(KEEP)
    expect(new Set(state.events.map(({ id }) => id)).size).toBe(KEEP)
    expect(eventAt(0).time).toBe('09:00')
    expect(eventAt(450).time).toBe('00:00')
  })

  it('live-pulse-feed 筛选、空状态与播报正确', () => {
    const { events } = startFeed(8)
    expect(filterEvents(events, 'all')).toBe(events)
    expect(filterEvents(events, 'critical').map(({ id }) => id)).toEqual([4])
    const page = html(PopularLivePulseFeedDemo, { initialState: startFeed(8) })
    expect(count(page, /<li /g)).toBe(ROWS)
    expect(page).not.toMatch(/plp-pulse|data-fresh="true"/)
    expect(page).toMatch(/role="status" class="sr-only"><\/p>/)
    const empty = html(PopularLivePulseFeedDemo, { initialState: startFeed(2), initialFilter: 'critical' })
    expect(empty).toContain('还没有这一级别的动态')
    expect(html(PopularLivePulseFeedDemo, { initialState: { ...startFeed(8), playing: false } })).toContain('已暂停，停在 09:14')
  })

  it('live-pulse-feed 保留的事件足以让每个级别都有内容', () => {
    let state = startFeed(1)
    for (let i = 0; i < KEEP * 2; i++) state = feedReducer(state, 'tick')
    for (const level of ['critical', 'warning', 'info'] as const) expect(filterEvents(state.events, level).length).toBeGreaterThan(0)
  })

  it('ai-model-selector 能力条、对照线与朗读文字一致', () => {
    const base = MODELS.find(({ id }) => id === RECOMMENDED)!
    expect([compareText(5, 5), compareText(6, 5), compareText(4, 5)]).toEqual(['与推荐款持平', '高于推荐款', '低于推荐款'])
    for (const model of MODELS) {
      const page = html(PopularAiModelSelectorDemo, { initialModel: model.id })
      expect(count(page, /role="meter"/g)).toBe(ABILITIES.length)
      for (const { id } of ABILITIES) {
        const { score, text } = model[id]
        expect(score > 0 && score <= 100).toBe(true)
        expect(page).toContain(`aria-valuenow="${score}" aria-valuetext="${text}，${compareText(score, base[id].score)}"`)
        expect(page).toContain(`translate:${score - 100}% 0`)
        expect(page).toContain(`left:${base[id].score}%`)
      }
      expect(count(page, />推荐<\/span>/g)).toBe(1)
      expect(page).toMatch(new RegExp(`aria-disabled="${model.id === RECOMMENDED}"[^>]*>(?:(?!<button).)*换回推荐款`))
    }
  })
})

describe('动效约束与 prefers-reduced-motion', () => {
  it.each(ids)('%s 只动画 transform 与 opacity', id => {
    const { normal, frames } = parseCss(`${id}.css`)
    const allowed = /^(?:transform|translate|scale|rotate|opacity)$/
    for (const { body } of frames) for (const [, prop] of body.matchAll(/([\w-]+):/g)) expect(prop).toMatch(allowed)
    for (const { selector, body } of normal) {
      const value = body.match(/(?:^|[\s;])transition:([^;]+);/)?.[1]
      if (!value) continue
      for (const part of value.split(/,(?![^(]*\))/)) expect(part.trim().split(/\s/)[0], selector).toMatch(allowed)
    }
  })

  it.each(ids)('%s 的每条动画与过渡都有对应关闭规则', id => {
    const { normal, reduced } = parseCss(`${id}.css`)
    let checked = 0
    for (const { selector, body } of normal) {
      for (const prop of ['animation', 'transition']) {
        if (!declares(body, prop)) continue
        checked++
        // 状态选择器可由同一元素的 display: none 统一关闭
        const target = selector.split(/\s*>\s*/).at(-1)
        const off = reduced.some(rule => (rule.selector === selector && declares(rule.body, prop, 'none'))
          || (rule.selector === target && declares(rule.body, 'display', 'none')))
        expect(off, `${selector} 缺少 ${prop}: none`).toBe(true)
      }
    }
    expect(checked).toBeGreaterThan(0)
  })

  it('脚本写入的变形在降级时被 !important 覆盖', () => {
    const { reduced } = parseCss('popular-expandable-bento-tile.css')
    expect(reduced.find(rule => rule.selector === '.peb-shape' && declares(rule.body, 'transform', 'none !important'))).toBeDefined()
  })

  it('静止终态保留信息：极光可见、旧词隐藏、描边点亮，自动切词由脚本停下', () => {
    const base = (file: string, selector: string) => parseCss(file).normal.find(rule => rule.selector === selector)!.body
    expect(Number(base('popular-aurora-banner.css', '.pau-ray').match(/opacity: ([\d.]+)/)![1])).toBeGreaterThan(0)
    expect(base('popular-flip-words-hero.css', '.pfw-out')).toContain('opacity: 0')
    expect(base('popular-live-pulse-feed.css', '.plp-pulse')).toContain('opacity: 0')
    const pricing = parseCss('popular-spotlight-pricing-card.css').reduced
    expect(pricing.find(rule => rule.selector === '.psp-light')?.body).toContain('display: none')
    expect(pricing.find(rule => rule.selector === '.psp-card:hover > .psp-ring')?.body).toContain('opacity: 1')
    for (const [file, selector] of [['popular-aurora-banner.css', '.pau-toggle'], ['popular-flip-words-hero.css', '.pfw-toggle']]) {
      expect(parseCss(file).reduced.find(rule => rule.selector === selector)?.body).toContain('display: none')
    }
    expect(read('popular-flip-words-hero.tsx')).toContain("matchMedia('(prefers-reduced-motion: reduce)').matches")
  })

  it('没有无限循环，动效也不经 Tailwind 类绕过降级规则', () => {
    for (const file of files) {
      expect(read(file), file).not.toMatch(/\binfinite\b|iterations:/i)
      if (file.endsWith('.tsx')) expect(read(file), file).not.toMatch(/(?<![\w-])(?:animate|transition|duration)-|(?<![\w.-])transition(?=[\s"`])/)
    }
  })
})

describe('Token 与依赖门禁', () => {
  it('verify-invariants 扫描整个目录为 0 errors / 0 warnings', () => {
    const output = execFileSync(process.execPath,
      [join(root, 'scripts/verify-invariants.mjs'), '--target', root, '--files', relative, '--json'], { encoding: 'utf8' })
    const report = JSON.parse(output)
    expect(report.violations).toEqual([])
    expect(report.warnings).toEqual([])
    expect(report.summary).toMatchObject({ errors: 0, warnings: 0, filesScanned: files.length })
  })

  it('零 Tailwind 任意值，样式中没有具名裸色', () => {
    for (const file of files) {
      if (file.endsWith('.tsx')) expect(read(file), file).not.toMatch(/(?<![\w-])[a-z][\w-]*-\[[^\]\s]+\]/)
      if (!file.endsWith('.css')) continue
      for (const [, value] of read(file).matchAll(/(?:color|background|fill|stroke|border[\w-]*|shadow):([^;]+);/g)) {
        expect(value, file).not.toMatch(/\b(?:white|black|gr[ae]y|red|green|blue|yellow|orange|purple|pink)\b/)
      }
    }
  })

  it('样式类名带组件前缀，且不与其他样式重名', () => {
    const prefixes = new Set<string>()
    for (const id of ids) {
      const names = parseCss(`${id}.css`).normal.flatMap(rule => [...rule.selector.matchAll(/\.([a-z]+)-/g)].map(match => match[1]))
      expect(new Set(names).size, id).toBe(1)
      prefixes.add(names[0])
    }
    expect(prefixes.size).toBe(ids.length)
  })

  it('只依赖 react、lucide-react 与同目录文件', () => {
    for (const file of files.filter(name => /\.tsx?$/.test(name))) {
      for (const [, source] of read(file).matchAll(/(?:from|import) '([^']+)'/g)) {
        expect(source, file).toMatch(/^(?:react|lucide-react|\.\/[\w.?-]+)$/)
      }
    }
  })
})
