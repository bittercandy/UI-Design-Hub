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
import { wave8PopularComponents, wave8PopularMetadata } from '../src/components-kit/wave8-popular'
import { cornersOf, EXTRAS, lean, OUTSET, PopularMagneticCursorCardsDemo, REACH, snapTarget, totalPrice, type Box } from '../src/components-kit/wave8-popular/popular-magnetic-cursor-cards'
import { PopularScrollStoryStepperDemo, sceneAt, SPAN, STOPS, storyProgress } from '../src/components-kit/wave8-popular/popular-scroll-story-stepper'
import { ctaReducer, easeSpin, facetPath, FACETS, HOLD_MINUTES, PopularChromaticBorderCtaDemo, spinTarget, type CtaPhase } from '../src/components-kit/wave8-popular/popular-chromatic-border-cta'
import { copyNote, FIELDS, PopularAiStructuredOutputCardDemo, roamView, serialize, SOURCE, VIEWS } from '../src/components-kit/wave8-popular/popular-ai-structured-output-card'
import { PopularKineticCounterOdometerDemo, readKm, SCENES, spinWheels, wheelAt, WHEELS, wheelsAt } from '../src/components-kit/wave8-popular/popular-kinetic-counter-odometer'
import { aimAngle, FEATURES, planAt, PLANS, PopularSpotlightFeatureMatrixDemo, roamPlan } from '../src/components-kit/wave8-popular/popular-spotlight-feature-matrix'
import { CLAIMS, PopularAiSourceGroundingBarDemo, roamClaim, settle, tally, TRUST } from '../src/components-kit/wave8-popular/popular-ai-source-grounding-bar'
import { applyTool, berthNote, BERTHS, DOCK_KEY, INITIAL, matches, nearestSide, nearScale, PopularDockFloatingToolbarDemo, roamTool, TOOLS, type ToolId } from '../src/components-kit/wave8-popular/popular-dock-floating-toolbar'

const root = resolve(import.meta.dirname, '../..')
const relative = 'showroom/src/components-kit/wave8-popular'
const dir = join(root, relative)
const files = readdirSync(dir)
const read = (file: string) => readFileSync(join(dir, file), 'utf8')
const presets = readdirSync(join(root, 'presets')).map(file => file.replace('.preset.json', '')).sort()
const ids = [
  'popular-magnetic-cursor-cards', 'popular-scroll-story-stepper', 'popular-chromatic-border-cta', 'popular-ai-structured-output-card',
  'popular-kinetic-counter-odometer', 'popular-spotlight-feature-matrix', 'popular-ai-source-grounding-bar', 'popular-dock-floating-toolbar'
]
const stars = ['popular-chromatic-border-cta', 'popular-spotlight-feature-matrix']

function html<P extends object>(component: ComponentType<P>, props: P) {
  return renderToStaticMarkup(createElement(component, props))
}
const render = (id: string) => html(wave8PopularComponents[id].Demo, {})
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
    expect(Object.keys(wave8PopularComponents)).toEqual(ids)
    expect(wave8PopularMetadata.map(item => item.id)).toEqual(ids)
    for (const id of ids) {
      expect(Object.keys(wave8PopularComponents[id]).sort()).toEqual(['Demo', 'codeSnippet', 'id'])
      expect(wave8PopularComponents[id].id).toBe(id)
      expect(typeof wave8PopularComponents[id].Demo).toBe('function')
    }
  })

  it('ID 与现有注册表的其他条目不冲突', () => {
    // 接入后注册表会包含这 8 项，因此只检查同 ID 条目的分类
    for (const item of registry.items) if (ids.includes(item.id)) expect(item.category).toBe('popular-motion')
  })

  it('showpiece 恰为 chromatic-border-cta 与 spotlight-feature-matrix 两项，且与 tier 一致', () => {
    const marked = wave8PopularMetadata.filter(item => item.showpiece).map(item => item.id)
    expect(marked).toEqual(stars)
    for (const item of wave8PopularMetadata) expect(item.tier).toBe(item.showpiece ? 'showpiece' : 'standard')
  })

  it.each(wave8PopularMetadata)('$id 去掉 showpiece 后符合注册表 v1 schema', ({ showpiece: _, ...entry }) => {
    const rule = schema.properties.items.items
    expect(Object.keys(entry).sort()).toEqual([...rule.required].sort())
    expect(entry).toMatchObject({ kind: 'component', category: 'popular-motion' })
    expect(entry.id).toMatch(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/)
    for (const text of [entry.name, entry.a11y.keyboard, entry.a11y.reducedMotion]) expect(text.trim()).not.toBe('')
    expect(new Set(entry.compatiblePresets).size).toBe(entry.compatiblePresets.length)
    expect(presets).toHaveLength(20)
    expect([...entry.compatiblePresets].sort()).toEqual(presets)
  })

  it('snippet 引用的变量与 tokensUsed 完全一致，且全部已登记', () => {
    const tokens = new Map(tokenRegistry.tokens.map(token => [token.path, token.css]))
    for (const { id, snippet, tokensUsed } of wave8PopularMetadata) {
      const declared = tokensUsed.map(path => tokens.get(path))
      expect(declared, id).not.toContain(undefined)
      const used = [...snippet.matchAll(/var\((--[\w-]+)\)/g)].map(match => match[1])
      expect(new Set(used), id).toEqual(new Set(declared))
    }
  })

  it('codeSnippet 含完整组件与样式源码', async () => {
    // Vitest 会清空 .css?raw，因此经真实 Vite 管线加载（中间件模式，不监听端口）
    const cacheDir = mkdtempSync(join(tmpdir(), 'wave8-popular-vite-'))
    const server = await createServer({
      root: join(root, 'showroom'),
      cacheDir,
      logLevel: 'error',
      server: { middlewareMode: true, ws: false, watch: null },
      optimizeDeps: { noDiscovery: true }
    })
    try {
      const loaded = await server.ssrLoadModule('/src/components-kit/wave8-popular/index.ts')
      for (const id of ids) {
        const { codeSnippet } = loaded.wave8PopularComponents[id]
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
      ...[0, 1].flatMap(n => ids.map(id => createElement(wave8PopularComponents[id].Demo, { key: id + n })))))
    const found = [...page.matchAll(/\sid="([^"]+)"/g)].map(match => match[1])
    expect(found.length).toBeGreaterThan(0)
    expect(new Set(found).size).toBe(found.length)
    const refs = [...page.matchAll(/aria-(?:describedby|labelledby|controls|activedescendant)="([^"]+)"/g)].map(match => match[1])
    expect(refs.length).toBeGreaterThan(0)
    for (const ref of refs) expect(found).toContain(ref)
  })
})

describe('关键交互状态', () => {
  const roams = { roamView, roamPlan, roamClaim, roamTool }
  it.each(Object.entries(roams))('%s 左右循环，Home 与 End 到首尾，其他按键不拦截', (_, roam) => {
    expect(roam('ArrowRight', 2, 3)).toBe(0)
    expect(roam('ArrowLeft', 0, 3)).toBe(2)
    expect(roam('ArrowRight', 0, 3)).toBe(1)
    expect(roam('Home', 2, 3)).toBe(0)
    expect(roam('End', 0, 3)).toBe(2)
    for (const key of ['Enter', ' ', 'Tab', 'ArrowDown', 'Escape']) expect(roam(key, 0, 3)).toBeNull()
  })

  it('magnetic-cursor-cards 只吸附边缘附近的卡片，重叠时取更近的一张', () => {
    const boxes: Box[] = [{ x: 0, y: 0, width: 100, height: 80 }, { x: 126, y: 0, width: 60, height: 80 }]
    expect(snapTarget(50, 40, boxes)).toBe(0)
    expect(snapTarget(100 + REACH, 40, boxes)).toBe(0)
    expect(snapTarget(113, 40, boxes)).toBe(-1)
    expect(snapTarget(126 - REACH, 40, boxes)).toBe(1)
    expect(snapTarget(100 + REACH, 80 + REACH, boxes)).toBe(-1)
    expect(snapTarget(105, 40, [boxes[0], { ...boxes[1], x: 108 }])).toBe(1)
    expect(snapTarget(0, 0, [])).toBe(-1)
  })

  it('magnetic-cursor-cards 准星四角包住卡片，倾斜有上限且中心为零', () => {
    expect(cornersOf({ x: 10, y: 20, width: 100, height: 50 }, OUTSET)).toEqual([{ x: 5, y: 15 }, { x: 115, y: 15 }, { x: 5, y: 75 }, { x: 115, y: 75 }])
    expect(lean(60, 10, 100)).toBe(0)
    expect(lean(110, 10, 100)).toBe(6)
    expect(lean(999, 10, 100)).toBe(6)
    expect(lean(-999, 10, 100)).toBe(-6)
    expect(lean(5, 0, 0)).toBe(0)
  })

  it('magnetic-cursor-cards 选中状态与合计一致', () => {
    const all = EXTRAS.map(({ id }) => id)
    expect(totalPrice(all)).toBe(EXTRAS.reduce((sum, { price }) => sum + price, 0))
    const page = html(PopularMagneticCursorCardsDemo, { initialChosen: ['window', 'soup'] })
    expect(count(page, /aria-pressed="true"/g)).toBe(2)
    expect(page).toContain(`已加 2 项，共 ${totalPrice(['window', 'soup'])} 元`)
    expect(count(page, /<span aria-hidden="true" data-at=/g)).toBe(4)
    expect(html(PopularMagneticCursorCardsDemo, { initialChosen: [] })).toContain('还没有加选')
  })

  it('scroll-story-stepper 滚动位置换算成连续进度，首尾封顶且单调', () => {
    const offsets = [0, 200, 400, 700, 900]
    offsets.forEach((top, i) => expect(storyProgress(top, offsets)).toBe(i))
    expect(storyProgress(550, offsets)).toBe(2.5)
    expect(storyProgress(-40, offsets)).toBe(0)
    expect(storyProgress(5000, offsets)).toBe(4)
    for (let top = 0; top < 900; top += 13) expect(storyProgress(top + 13, offsets)).toBeGreaterThan(storyProgress(top, offsets))
  })

  it('scroll-story-stepper 近景比远山走得快，太阳在月亮之后升起', () => {
    expect(sceneAt(1).near).toBe(-SPAN)
    expect(Math.abs(sceneAt(2).far)).toBeLessThan(Math.abs(sceneAt(2).near))
    expect(sceneAt(0).night).toBe(1)
    expect(sceneAt(4).night).toBe(0)
    expect(sceneAt(4).moon).toBeGreaterThan(sceneAt(0).moon)
    expect(sceneAt(4).sun).toBeLessThan(sceneAt(2).sun)
  })

  it('scroll-story-stepper 当前站、进度线与播报三者一致，滚动区可用键盘聚焦', () => {
    STOPS.forEach(({ place, title }, i) => {
      const page = html(PopularScrollStoryStepperDemo, { initialStop: i })
      expect(count(page, /aria-current="step"/g)).toBe(1)
      expect(page.match(/aria-current="step"[\s\S]*?<\/button>/)![0]).toContain(place)
      expect(page).toContain(`scaleY(${(i / (STOPS.length - 1)).toFixed(3)})`)
      expect(page.replace(/<!-- -->/g, '')).toContain(`第 ${i + 1} 站，共 ${STOPS.length} 站：${place}，${title}`)
      expect(page).toMatch(/role="region" aria-label="沿途故事" tabindex="0"/)
      expect(count(page, /<article/g)).toBe(STOPS.length)
    })
  })

  it('chromatic-border-cta 空闲、办理、完成依次推进，重复点按无效', () => {
    expect(ctaReducer('idle', 'press')).toBe('busy')
    expect(ctaReducer('busy', 'press')).toBe('busy')
    expect(ctaReducer('busy', 'release')).toBe('busy')
    expect(ctaReducer('busy', 'settle')).toBe('done')
    expect(ctaReducer('done', 'press')).toBe('done')
    expect(ctaReducer('done', 'release')).toBe('idle')
    expect(ctaReducer('idle', 'settle')).toBe('idle')
  })

  it('chromatic-border-cta 色轮只在悬停、聚焦或办理时转，并且一定会停稳', () => {
    expect(spinTarget('idle', false)).toBe(0)
    expect(spinTarget('done', true)).toBe(0)
    expect(spinTarget('busy', false)).toBeGreaterThan(spinTarget('idle', true))
    let speed = spinTarget('busy', true)
    let frames = 0
    while (speed !== 0 && frames < 600) {
      const next = easeSpin(speed, 0, 1 / 60)
      expect(next).toBeLessThan(speed)
      speed = next
      frames++
    }
    expect(speed).toBe(0)
    expect(frames).toBeLessThan(120)
    expect(easeSpin(easeSpin(400, 100, 0.05), 100, 0.05)).toBeCloseTo(easeSpin(400, 100, 0.1))
  })

  it('chromatic-border-cta 六块不同色的扇面首尾相接，拼满一圈', () => {
    expect(new Set(FACETS).size).toBe(6)
    const ends = FACETS.map((_, i) => [...facetPath(i, 6).matchAll(/-?\d+\.\d+ -?\d+\.\d+/g)].map(([pair]) => pair.split(' ').map(Number)))
    const angle = ([x, y]: number[]) => (Math.atan2(y, x) * 180 / Math.PI + 360) % 360
    ends.forEach(([start, end], i) => {
      expect(angle(start)).toBeCloseTo(i * 60, 0)
      expect(angle(end)).toBeCloseTo(((i + 1) * 60 + 1) % 360, 0)
    })
  })

  it('chromatic-border-cta 三个阶段的文案、可用状态与播报一致', () => {
    const texts: Record<CtaPhase, [string, string]> = { idle: ['锁定这张下铺', '只剩两张下铺'], busy: ['正在锁定', '正在向车站确认'], done: ['已为你留好', `请在 ${HOLD_MINUTES} 分钟内付款`] }
    for (const phase of Object.keys(texts) as CtaPhase[]) {
      const page = html(PopularChromaticBorderCtaDemo, { initialPhase: phase })
      expect(page).toContain(`data-phase="${phase}"`)
      const [cta, release] = [...page.matchAll(/<button[^>]*>/g)].map(([tag]) => tag)
      expect(cta).toContain(`aria-disabled="${phase !== 'idle'}"`)
      expect(release).toContain(`aria-disabled="${phase !== 'done'}"`)
      for (const text of texts[phase]) expect(page).toContain(text)
      // 用 aria-disabled 而不是 disabled，焦点才不会丢
      expect(page).not.toMatch(/\sdisabled=/)
    }
  })

  it('ai-structured-output-card 每个字段都能在原文找到出处，原文没有悬空标记', () => {
    const keys = FIELDS.map(({ key }) => key)
    const sources = SOURCE.flatMap(({ field }) => field ?? [])
    expect(new Set(sources)).toEqual(new Set(keys))
    const page = html(PopularAiStructuredOutputCardDemo, {})
    expect(count(page, /<mark/g)).toBe(sources.length)
  })

  it('ai-structured-output-card 整份复制的内容与视图一致，JSON 可解析且类型正确', () => {
    const parsed = JSON.parse(serialize('json'))
    expect(Object.keys(parsed)).toEqual(FIELDS.map(({ key }) => key))
    expect(parsed.fare).toBe(318)
    const rows = serialize('table').split('\n').map(line => line.split('\t'))
    expect(rows).toEqual(FIELDS.map(({ label, value }) => [label, String(value)]))
    expect(html(PopularAiStructuredOutputCardDemo, { initialView: 'summary' })).toContain(serialize('summary'))
  })

  it('ai-structured-output-card 三种视图、折叠与逐字段复制', () => {
    for (const { id, label } of VIEWS) {
      const page = html(PopularAiStructuredOutputCardDemo, { initialView: id })
      expect(count(page, /aria-selected="true"/g)).toBe(1)
      expect(page).toMatch(new RegExp(`aria-selected="true"[^>]*tabindex="0"[^>]*>${label}<`))
      expect(count(page, /role="tab"[^>]*tabindex="-1"/g)).toBe(VIEWS.length - 1)
      expect(count(page, /aria-label="复制/g)).toBe(id === 'summary' ? 0 : FIELDS.length)
    }
    expect(html(PopularAiStructuredOutputCardDemo, { initialOpen: true })).toContain('aria-expanded="true"')
    const closed = html(PopularAiStructuredOutputCardDemo, { initialOpen: false })
    expect(closed).toContain('aria-expanded="false"')
    expect(closed).toMatch(/id="[^"]*-result" hidden=""/)
    expect(copyNote(null)).toBe('')
    expect(html(PopularAiStructuredOutputCardDemo, { initialCopy: { id: 'fare', ok: true } })).toContain('已复制票款')
    expect(html(PopularAiStructuredOutputCardDemo, { initialCopy: { id: 'json', ok: false } })).toContain('没能复制JSON，请选中文字手动复制')
  })

  it('kinetic-counter-odometer 停稳时各位都是整数，拼起来等于里程', () => {
    for (const { tenths } of SCENES) {
      const wheels = wheelsAt(tenths)
      expect(wheels).toHaveLength(WHEELS)
      expect(Number([...wheels].reverse().join(''))).toBe(tenths)
    }
  })

  it('kinetic-counter-odometer 只有低位全到 9 时高位才被带动，进位首尾连续', () => {
    expect(wheelAt(1998.5, 0)).toBeCloseTo(8.5)
    expect(wheelAt(1998.5, 1)).toBe(9)
    expect(wheelAt(1998.5, 3)).toBe(1)
    for (const place of [1, 2, 3]) expect(wheelAt(1999.5, place) % 1).toBeCloseTo(0.5)
    expect(wheelAt(1995.5, 1)).toBe(9)
    for (let value = 3189990; value < 3190010; value += 0.05) for (let place = 0; place < WHEELS; place++) {
      const step = (wheelAt(value + 0.05, place) - wheelAt(value, place) + 10) % 10
      expect(Math.min(step, 10 - step)).toBeLessThan(0.051)
    }
  })

  it('kinetic-counter-odometer 切换场景从眼前位置出发，准确停在目标数字', () => {
    const from = wheelsAt(SCENES[2].tenths)
    const to = wheelsAt(SCENES[0].tenths)
    expect(spinWheels(from, to, 0)).toEqual(from)
    spinWheels(from, to, 1).forEach((wheel, place) => expect(wheel).toBeCloseTo(to[place]))
    for (let t = 0; t <= 1; t += 0.05) for (const wheel of spinWheels(from, to, t)) {
      expect(wheel).toBeGreaterThanOrEqual(0)
      expect(wheel).toBeLessThan(10)
    }
    // 低位先停，高位后停
    const late = spinWheels(from, to, 0.6)
    expect(late[0]).toBeCloseTo(to[0])
    expect(Math.abs(late[6] - to[6])).toBeGreaterThan(0.01)
  })

  it('kinetic-counter-odometer 滚筒对读屏隐藏，数值由状态文字给出', () => {
    SCENES.forEach(({ label, tenths }, i) => {
      const page = html(PopularKineticCounterOdometerDemo, { initialScene: i })
      expect(count(page, /class="pod-drum"/g)).toBe(WHEELS)
      expect(page.replace(/<!-- -->/g, '')).toContain(`${label} ${readKm(tenths)} 公里`)
      expect(page).toMatch(new RegExp(`aria-pressed="true"[^>]*>${label}<`))
      expect(page.match(/<div aria-hidden="true"[\s\S]*?<p role="status"/)![0]).toContain('pod-window')
    })
    expect(readKm(3189994)).toBe('318,999.4')
  })

  it('spotlight-feature-matrix 指针落点换算成列，特性名称列不触发', () => {
    expect([0, 0.1, 0.24].map(planAt)).toEqual([null, null, null])
    expect([0.26, 0.6, 0.9, 1].map(planAt)).toEqual([0, 1, 2, 2])
    expect(aimAngle(0, 200)).toBeCloseTo(0)
    expect(aimAngle(20, 200)).toBeLessThan(0)
    expect(aimAngle(-20, 200)).toBeCloseTo(-aimAngle(20, 200))
    expect(aimAngle(900, 0)).toBe(-12)
    expect(aimAngle(-900, 0)).toBe(12)
  })

  it('spotlight-feature-matrix 射灯、按下的表头、高亮列与建议一致，表格语义完整', () => {
    for (const { values } of FEATURES) expect(values).toHaveLength(PLANS.length)
    PLANS.forEach(({ name, advice }, i) => {
      const page = html(PopularSpotlightFeatureMatrixDemo, { initialSelected: i })
      expect(count(page, /aria-pressed="true"/g)).toBe(1)
      expect(page.match(/aria-pressed="true"[\s\S]*?<\/button>/)![0]).toContain(name)
      expect(page).toContain(`translateX(${i * 100}%)`)
      expect(count(page, /data-lit="true"/g)).toBe(FEATURES.length)
      expect(page).toContain(advice)
      expect(count(page, /<th scope="col"/g)).toBe(PLANS.length)
      expect(count(page, /<th scope="row"/g)).toBe(FEATURES.length)
      expect(page).toContain('<caption')
    })
    // 有与没有不能只靠图标
    const flags = FEATURES.flatMap(({ values }) => values).filter(value => typeof value === 'boolean')
    expect(count(html(PopularSpotlightFeatureMatrixDemo, {}), /<span class="sr-only">(?:有|没有)<\/span>/g)).toBe(flags.length)
  })

  it('ai-source-grounding-bar 三种可信度都有文字与图标，统计与逐句状态一致', () => {
    expect(new Set(CLAIMS.map(({ trust }) => trust))).toEqual(new Set(Object.keys(TRUST)))
    expect(new Set(Object.values(TRUST).map(({ Icon }) => Icon)).size).toBe(3)
    expect(tally(CLAIMS)).toBe('共 4 句，2 句有据，1 句部分吻合，1 句已过时')
    const page = html(PopularAiSourceGroundingBarDemo, {})
    CLAIMS.forEach(({ trust }, i) => expect(page).toContain(`aria-label="出处 ${i + 1}，${TRUST[trust].label}"`))
    // 有问题的句子都给出改写
    for (const { trust, fix } of CLAIMS) expect(Boolean(fix)).toBe(trust !== 'solid')
  })

  it('ai-source-grounding-bar 点开哪一句，角标、核验段与出处就同步展开', () => {
    for (const { id, source } of CLAIMS) {
      const page = html(PopularAiSourceGroundingBarDemo, { initialOpen: id })
      expect(count(page, /aria-expanded="true"/g)).toBe(2)
      expect(page).toContain(source.title)
      expect(page).toMatch(new RegExp(`<mark[^>]*>${source.quote}</mark>`))
    }
    const closed = html(PopularAiSourceGroundingBarDemo, { initialOpen: null })
    expect(closed).not.toContain('aria-expanded="true"')
    expect(closed).toContain('在这里看出处原文')
  })

  it('ai-source-grounding-bar 按出处改写后全部有据，且可以恢复', () => {
    const fixed = CLAIMS.filter(({ fix }) => fix).map(({ id }) => id)
    expect(tally(CLAIMS.map(claim => settle(claim, fixed)))).toBe('4 句全部有据')
    expect(settle(CLAIMS[0], ['bag'])).toBe(CLAIMS[0])
    const page = html(PopularAiSourceGroundingBarDemo, { initialOpen: 'store', initialFixed: fixed })
    expect(page).toContain(CLAIMS[3].fix)
    expect(page).not.toContain(CLAIMS[3].text)
    expect(page).toContain('恢复原句')
  })

  it('dock-floating-toolbar 筛选叠加生效，结果与播报一致，复原回到初始', () => {
    expect(applyTool(['numbers'], 'free')).toEqual(['numbers', 'free'])
    expect(applyTool(['numbers', 'free'], 'free')).toEqual(['numbers'])
    expect(applyTool(['free', 'lower'], 'reset')).toEqual(INITIAL)
    const on: ToolId[] = ['free', 'lower', 'quiet']
    const found = BERTHS.filter(berth => matches(berth, on))
    expect(found.every(({ free, lower, quiet }) => free && lower && quiet)).toBe(true)
    expect(berthNote(on)).toBe(`符合 ${found.length} 个：${found.map(({ number }) => number).join('、')} 号`)
    expect(berthNote(INITIAL)).toContain(`共 ${BERTHS.length} 个铺位`)
    const page = html(PopularDockFloatingToolbarDemo, { initialOn: on })
    expect(count(page, /class="pft-berth" opacity="1"/g)).toBe(found.length)
    expect(count(page, /aria-pressed="true"/g)).toBe(on.length)
  })

  it('dock-floating-toolbar 图标缩放随距离衰减，松手吸向更近的一边', () => {
    expect(nearScale(0)).toBeCloseTo(1.14)
    expect(nearScale(40)).toBeCloseTo(nearScale(-40))
    expect(nearScale(40)).toBeLessThan(nearScale(10))
    expect(nearScale(200)).toBe(1)
    expect(nearestSide(40, 300)).toBe('top')
    expect(nearestSide(260, 300)).toBe('bottom')
  })

  it('dock-floating-toolbar 整组占一个 Tab 位，快捷键互不重复且写入 aria-keyshortcuts', () => {
    const keys = [DOCK_KEY, ...TOOLS.map(({ keyName }) => keyName)]
    expect(new Set(keys).size).toBe(keys.length)
    for (const side of ['top', 'bottom'] as const) {
      const page = html(PopularDockFloatingToolbarDemo, { initialSide: side })
      expect(page).toContain('role="toolbar"')
      expect(page).toContain(`data-side="${side}"`)
      expect(count(page, /<button[^>]*tabindex="0"/g)).toBe(1)
      expect(count(page, /<button[^>]*tabindex="-1"/g)).toBe(keys.length - 1)
      for (const key of keys) expect(page).toContain(`aria-keyshortcuts="${key}"`)
      expect(page).toContain(side === 'top' ? '停到下边' : '停到上边')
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

  it('脚本驱动的动画与平滑滚动都读取系统的减少动态效果设置', () => {
    const scripted = files.filter(name => name.endsWith('.tsx') && /requestAnimationFrame|setInterval|\.animate\(|'smooth'|onPointerMove/.test(read(name)))
    expect(scripted).toEqual([
      'popular-chromatic-border-cta.tsx', 'popular-dock-floating-toolbar.tsx', 'popular-kinetic-counter-odometer.tsx',
      'popular-magnetic-cursor-cards.tsx', 'popular-scroll-story-stepper.tsx', 'popular-spotlight-feature-matrix.tsx'
    ])
    // 对比矩阵的指针跟随由样式关闭，见下一条
    for (const file of scripted.filter(name => !name.includes('matrix'))) expect(read(file), file).toContain("matchMedia('(prefers-reduced-motion: reduce)')")
  })

  it('脚本写进行内样式的位移、旋转与缩放，在降级时被样式强制覆盖', () => {
    const forced = [
      ['popular-magnetic-cursor-cards.css', '.pmc-body', 'transform: none !important'],
      ['popular-chromatic-border-cta.css', '.pce-wheel', 'transform: none !important'],
      ['popular-spotlight-feature-matrix.css', '.psf-aim', 'transform: none !important'],
      ['popular-spotlight-feature-matrix.css', '.psf-pool', 'display: none'],
      ['popular-dock-floating-toolbar.css', '.pft-tile', 'scale: none !important']
    ]
    for (const [file, selector, rule] of forced) expect(parseCss(file).reduced.find(item => item.selector === selector)?.body, selector).toContain(rule)
  })

  it('状态触发的位移与缩放在降级时全部归位', () => {
    for (const id of ids) {
      const { normal, reduced } = parseCss(`${id}.css`)
      for (const { selector, body } of normal) for (const prop of ['transform', 'scale']) {
        if (!/[:[]/.test(selector) || !declares(body, prop)) continue
        // 折叠箭头翻面表达的是展开状态，保留终态、只去掉过程
        if (selector.includes('.pso-chevron')) continue
        expect(reduced.some(rule => rule.selector === selector && declares(rule.body, prop, 'none')), selector).toBe(true)
      }
    }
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
