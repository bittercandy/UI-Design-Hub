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
import { wave7PopularComponents, wave7PopularMetadata } from '../src/components-kit/wave7-popular'
import { BEAMS, beamTransform, beamTravel, HEIGHT, NODES, nodePulse, PopularBeamGridBackgroundDemo, WIDTH } from '../src/components-kit/wave7-popular/popular-beam-grid-background'
import { easeRate, matchTrails, PopularKineticMarqueeTagsDemo, RAILS, revealOffset, toggleTag, TRAILS, wrapRail } from '../src/components-kit/wave7-popular/popular-kinetic-marquee-tags'
import { EDGE_LAYERS, Popular3dFlipProductCardDemo, SPECS } from '../src/components-kit/wave7-popular/popular-3d-flip-product-card'
import { contextReducer, contextUsage, KINDS, LIBRARY, LIMIT, nextRef, PopularAiContextPillBarDemo } from '../src/components-kit/wave7-popular/popular-ai-context-pill-bar'
import { BROKEN_AT, morphFrom, PHASES, pillHint, pillReducer, pillText, PopularMorphStatusPillDemo, type PillState } from '../src/components-kit/wave7-popular/popular-morph-status-pill'
import { contourPath, FEATURES, lensShift, PopularCursorSpotlightListDemo, roamFeature } from '../src/components-kit/wave7-popular/popular-cursor-spotlight-list'
import { agentAt, AGENTS, clock, crewReducer, PopularAiMultiAgentStatusDemo, roamAgent, TOTAL, type CrewState } from '../src/components-kit/wave7-popular/popular-ai-multi-agent-status'
import { citation, PopularPullQuoteRevealDemo, QUOTES, stepSentence } from '../src/components-kit/wave7-popular/popular-pull-quote-reveal'

const root = resolve(import.meta.dirname, '../..')
const relative = 'showroom/src/components-kit/wave7-popular'
const dir = join(root, relative)
const files = readdirSync(dir)
const read = (file: string) => readFileSync(join(dir, file), 'utf8')
const presets = readdirSync(join(root, 'presets')).map(file => file.replace('.preset.json', '')).sort()
const ids = [
  'popular-beam-grid-background', 'popular-kinetic-marquee-tags', 'popular-3d-flip-product-card', 'popular-ai-context-pill-bar',
  'popular-morph-status-pill', 'popular-cursor-spotlight-list', 'popular-ai-multi-agent-status', 'popular-pull-quote-reveal'
]
const stars = ['popular-3d-flip-product-card', 'popular-cursor-spotlight-list']

function html<P extends object>(component: ComponentType<P>, props: P) {
  return renderToStaticMarkup(createElement(component, props))
}
const render = (id: string) => html(wave7PopularComponents[id].Demo, {})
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
    expect(Object.keys(wave7PopularComponents)).toEqual(ids)
    expect(wave7PopularMetadata.map(item => item.id)).toEqual(ids)
    for (const id of ids) {
      expect(Object.keys(wave7PopularComponents[id]).sort()).toEqual(['Demo', 'codeSnippet', 'id'])
      expect(wave7PopularComponents[id].id).toBe(id)
      expect(typeof wave7PopularComponents[id].Demo).toBe('function')
    }
  })

  it('ID 与现有注册表的其他条目不冲突', () => {
    // 接入后注册表会包含这 8 项，因此只检查同 ID 条目的分类
    for (const item of registry.items) if (ids.includes(item.id)) expect(item.category).toBe('popular-motion')
  })

  it('showpiece 恰为 3d-flip-product-card 与 cursor-spotlight-list 两项，且与 tier 一致', () => {
    const marked = wave7PopularMetadata.filter(item => item.showpiece).map(item => item.id)
    expect(marked).toEqual(stars)
    for (const item of wave7PopularMetadata) expect(item.tier).toBe(item.showpiece ? 'showpiece' : 'standard')
  })

  it.each(wave7PopularMetadata)('$id 去掉 showpiece 后符合注册表 v1 schema', ({ showpiece: _, ...entry }) => {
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
    for (const { id, snippet, tokensUsed } of wave7PopularMetadata) {
      const declared = tokensUsed.map(path => tokens.get(path))
      expect(declared, id).not.toContain(undefined)
      const used = [...snippet.matchAll(/var\((--[\w-]+)\)/g)].map(match => match[1])
      expect(new Set(used), id).toEqual(new Set(declared))
    }
  })

  it('codeSnippet 含完整组件与样式源码', async () => {
    // Vitest 会清空 .css?raw，因此经真实 Vite 管线加载（中间件模式，不监听端口）
    const cacheDir = mkdtempSync(join(tmpdir(), 'wave7-popular-vite-'))
    const server = await createServer({
      root: join(root, 'showroom'),
      cacheDir,
      logLevel: 'error',
      server: { middlewareMode: true, ws: false, watch: null },
      optimizeDeps: { noDiscovery: true }
    })
    try {
      const loaded = await server.ssrLoadModule('/src/components-kit/wave7-popular/index.ts')
      for (const id of ids) {
        const { codeSnippet } = loaded.wave7PopularComponents[id]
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
      ...[0, 1].flatMap(n => ids.map(id => createElement(wave7PopularComponents[id].Demo, { key: id + n })))))
    const found = [...page.matchAll(/\sid="([^"]+)"/g)].map(match => match[1])
    expect(found.length).toBeGreaterThan(0)
    expect(new Set(found).size).toBe(found.length)
    const refs = [...page.matchAll(/aria-(?:describedby|labelledby|controls|activedescendant)="([^"]+)"/g)].map(match => match[1])
    expect(refs.length).toBeGreaterThan(0)
    for (const ref of refs) expect(found).toContain(ref)
  })
})

describe('关键交互状态', () => {
  it('beam-grid-background 静帧里光束都在画面内，每个交点对应一横一竖两道光束', () => {
    for (const beam of BEAMS) {
      expect(beamTravel(beam, 0)).toBeGreaterThan(0)
      expect(beamTravel(beam, 0)).toBeLessThan(beam.axis === 'x' ? WIDTH : HEIGHT)
    }
    expect(NODES).toHaveLength(6)
    for (const { beams } of NODES) expect(beams.map(({ axis }) => axis)).toEqual(['x', 'y'])
    expect(NODES.some(node => nodePulse(node, 0) > 0.2)).toBe(true)
  })

  it('beam-grid-background 光束头部到达交点的瞬间脉冲最亮，之后衰减，循环后重来', () => {
    for (const node of NODES) for (const beam of node.beams) {
      const place = beam.axis === 'x' ? node.x : node.y
      const span = beam.axis === 'x' ? WIDTH : HEIGHT
      const distance = beam.way === 1 ? place : span - place
      const cycle = span + 220
      const arrive = (((distance - beam.start) % cycle + cycle) % cycle + 0.01) / beam.speed
      expect(nodePulse(node, arrive)).toBeGreaterThan(0.99)
      expect(beamTravel(beam, arrive + cycle / beam.speed)).toBeCloseTo(beamTravel(beam, arrive))
    }
    for (let t = 0; t < 60; t += 0.37) for (const node of NODES) {
      expect(nodePulse(node, t)).toBeGreaterThanOrEqual(0)
      expect(nodePulse(node, t)).toBeLessThanOrEqual(1)
    }
    const back = BEAMS.find(({ axis, way }) => axis === 'x' && way === -1)!
    expect(beamTransform(back, 0)).toBe(`translate(${(WIDTH - back.start).toFixed(1)} ${back.at}) scale(-1 1)`)
  })

  it('beam-grid-background 暂停状态反映在按钮上，光栅对读屏隐藏', () => {
    expect(html(PopularBeamGridBackgroundDemo, {})).toContain('暂停光束')
    const paused = html(PopularBeamGridBackgroundDemo, { initialPaused: true })
    expect(paused).toContain('继续光束')
    expect(count(paused, /<svg aria-hidden="true"/g)).toBe(1)
    expect(count(paused, /data-part="beam"/g)).toBe(BEAMS.length)
  })

  it('kinetic-marquee-tags 两轨反向且速度不同，减速平滑到零、起步平滑到一', () => {
    const [first, second] = RAILS.map(({ speed }) => speed)
    expect(Math.sign(first)).toBe(-Math.sign(second))
    expect(Math.abs(first)).not.toBe(Math.abs(second))
    for (const target of [0, 1]) {
      let rate = 1 - target
      let steps = 0
      while (rate !== target && steps < 300) {
        const next = easeRate(rate, target, 1 / 60)
        expect(Math.abs(next - target)).toBeLessThan(Math.abs(rate - target))
        rate = next
        steps++
      }
      expect(rate).toBe(target)
      expect(steps).toBeGreaterThan(10)
      expect(steps).toBeLessThan(75)
    }
    expect(easeRate(easeRate(1, 0, 0.05), 0, 0.05)).toBeCloseTo(easeRate(1, 0, 0.1))
    expect(wrapRail(130, 100)).toBe(30)
    expect(wrapRail(-30, 100)).toBe(70)
    expect(wrapRail(50, 0)).toBe(0)
  })

  it('kinetic-marquee-tags 键盘聚焦的标签总能露出来，首个标签不会被折到末尾', () => {
    expect(revealOffset(120, 200, 90, 600)).toBe(120)
    for (const [offset, start] of [[300, 0], [3, 0], [0, 0], [300, 40], [10, 700], [500, 900]]) {
      const next = revealOffset(offset, start - offset, 90, 600)
      expect(next).toBeGreaterThanOrEqual(0)
      expect(start - next).toBeGreaterThanOrEqual(0)
      expect(start - next + 90).toBeLessThanOrEqual(600)
    }
  })

  it('kinetic-marquee-tags 多选标签同时生效，结果与状态文字一致，无结果时给出办法', () => {
    expect(toggleTag(['山脊'], '草甸')).toEqual(['山脊', '草甸'])
    expect(toggleTag(['山脊', '草甸'], '山脊')).toEqual(['草甸'])
    expect(matchTrails([])).toEqual(TRAILS)
    const known = RAILS.flatMap(({ tags }) => tags)
    expect(new Set(known).size).toBe(known.length)
    for (const { tags } of TRAILS) for (const tag of tags) expect(known).toContain(tag)
    for (const tag of known) expect(matchTrails([tag]).length, tag).toBeGreaterThan(0)
    const page = html(PopularKineticMarqueeTagsDemo, { initialChosen: ['草甸', '可带狗'] })
    expect(page).toContain('1 条路线符合：草甸、可带狗')
    expect(count(page, /class="pkm-trail /g)).toBe(1)
    const none = html(PopularKineticMarqueeTagsDemo, { initialChosen: ['峡口', '竹林'] })
    expect(none).toContain('去掉一个再看看')
    expect(html(PopularKineticMarqueeTagsDemo, { initialChosen: [], initialPaused: true })).toMatch(/aria-disabled="true"[^>]*>.*清空标签.*继续滚动/)
  })

  it('kinetic-marquee-tags 衔接副本对读屏隐藏且不可 Tab 到', () => {
    const page = html(PopularKineticMarqueeTagsDemo, {})
    const copies = [...page.matchAll(/<ul aria-hidden="true"[^>]*>([\s\S]*?)<\/ul>/g)]
    expect(copies).toHaveLength(RAILS.length)
    copies.forEach(([, body], i) => expect(count(body, /<button[^>]*tabindex="-1"/g)).toBe(RAILS[i].tags.length))
    expect(count(page, /tabindex="-1"/g)).toBe(RAILS.flatMap(({ tags }) => tags).length)
  })

  it('3d-flip-product-card 只有朝前的一面可读，按钮文案与播报随之切换', () => {
    for (const flipped of [false, true]) {
      const page = html(Popular3dFlipProductCardDemo, { initialFlipped: flipped })
      expect(count(page, / inert=""/g)).toBe(1)
      expect(page).toMatch(flipped ? /data-shown="false" inert="" class="pfp-face pfp-front/ : /data-shown="false" inert="" class="pfp-face pfp-back/)
      expect(page).toContain(`data-flipped="${flipped}"`)
      expect(page).toContain(flipped ? '翻回正面' : '翻到背面看规格')
      expect(page).toContain(flipped ? `背面，${SPECS.length} 项规格` : '正面，产品外观与价格')
      expect(count(page, /<button/g)).toBe(1)
    }
    // 厚度层对称，且都夹在正反两面之间
    expect(EDGE_LAYERS.reduce((sum, depth) => sum + depth, 0)).toBe(0)
    expect(Math.max(...EDGE_LAYERS)).toBeLessThan(6)
  })

  it('ai-context-pill-bar 按类型逐份添加，加完为止，可单独移除', () => {
    let ids: string[] = []
    const files = LIBRARY.filter(({ kind }) => kind === 'file')
    for (const file of files) {
      expect(nextRef(ids, 'file')).toBe(file)
      ids = contextReducer(ids, { type: 'add', kind: 'file' })
    }
    expect(ids).toEqual(files.map(({ id }) => id))
    expect(nextRef(ids, 'file')).toBeUndefined()
    expect(contextReducer(ids, { type: 'add', kind: 'file' })).toBe(ids)
    expect(contextReducer(ids, { type: 'remove', id: ids[1] })).toEqual([ids[0], ids[2]])
  })

  it('ai-context-pill-bar 占比条逐段累加，超限时停在满格并给出超出量', () => {
    expect(contextUsage([])).toMatchObject({ total: 0, percent: 0, over: false })
    const { total, parts } = contextUsage(['guide', 'weather', 'climb'])
    expect(parts.reduce((sum, { tokens }) => sum + tokens, 0)).toBe(total)
    expect(parts.at(-1)!.end).toBeCloseTo(total / LIMIT)
    expect(parts.map(({ end }) => end)).toEqual(parts.map(({ end }) => end).sort((a, b) => a - b))
    const all = LIBRARY.map(({ id }) => id)
    const full = contextUsage(all)
    expect(full.over).toBe(true)
    expect(full.parts.at(-1)!.end).toBe(1)
    const page = html(PopularAiContextPillBarDemo, { initialIds: all })
    expect(page).toContain(`超出 ${(full.total - LIMIT).toLocaleString('en-US')} Token`)
    expect(count(page, /aria-disabled="true"/g)).toBe(KINDS.length)
    expect(count(page, /aria-label="移除 /g)).toBe(all.length)
    expect(page).toContain(`aria-valuenow="${LIMIT}"`)
    expect(html(PopularAiContextPillBarDemo, { initialIds: [] })).toContain('还没有引用资料')
  })

  it('morph-status-pill 空闲、运行、完成依次推进，失败后从断点继续', () => {
    let state: PillState = pillReducer({ phase: 'idle', progress: 0 }, { type: 'press' })
    let ticks = 0
    while (state.phase === 'running' && ticks < 200) {
      state = pillReducer(state, { type: 'tick' })
      ticks++
    }
    expect(state).toEqual({ phase: 'done', progress: 100 })
    expect(pillReducer(state, { type: 'tick' })).toBe(state)
    expect(pillReducer(state, { type: 'press' })).toEqual({ phase: 'idle', progress: 0 })
    expect(pillReducer({ phase: 'running', progress: 40 }, { type: 'press' })).toEqual({ phase: 'idle', progress: 0 })
    const broken = pillReducer(state, { type: 'jump', phase: 'failed' })
    expect(broken).toEqual({ phase: 'failed', progress: BROKEN_AT })
    expect(pillReducer(broken, { type: 'press' })).toEqual({ phase: 'running', progress: BROKEN_AT })
  })

  it('morph-status-pill 变形起点的两端与旧宽度重合，圆头不缩放', () => {
    for (const [from, to] of [[180, 260], [260, 140]]) {
      const { left, right, middle } = morphFrom(from, to, 56)
      const shift = Number(left.match(/translateX\((.+)px\)/)![1])
      expect(to - 2 * shift).toBe(from)
      expect(right).toBe(`translateX(${-shift}px)`)
      expect(Number(middle.match(/scaleX\((.+)\)/)![1]) * (to - 56)).toBeCloseTo(from - 56)
    }
    expect(morphFrom(200, 200, 56).middle).toBe('scaleX(1)')
  })

  it('morph-status-pill 播报只含阶段说明，不含跳动的进度', () => {
    for (const { id, label } of PHASES) {
      const state = pillReducer({ phase: 'idle', progress: 0 }, { type: 'jump', phase: id })
      const page = html(PopularMorphStatusPillDemo, { initialState: state })
      expect(page).toContain(pillText(state))
      expect(page).toMatch(new RegExp(`aria-pressed="true"[^>]*>${label}<`))
      expect(page.match(/role="status"[^>]*>([\s\S]*?)<\/p>/)![1].replace(/<[^>]*>/g, '')).toBe(`${label}。${pillHint(state)}`)
    }
    expect(pillHint({ phase: 'running', progress: 10 })).toBe(pillHint({ phase: 'running', progress: 90 }))
  })

  it('cursor-spotlight-list 光圈与圈内地图的位移互相抵消，任意位置都对齐', () => {
    const numbers = (text: string) => [...text.matchAll(/-?[\d.]+(?=%)/g)].map(Number)
    for (const { x, y } of [...FEATURES, { x: 0, y: 0 }, { x: 1, y: 1 }]) {
      const { lens, inner } = lensShift(x, y)
      const [lx, ly] = numbers(lens)
      const [ix, iy] = numbers(inner)
      // 换算到同一单位：光圈边长为地图宽的 0.46，地图高为宽的 0.75
      expect(lx * 0.46 + ix).toBeCloseTo(0, 1)
      expect(ly * 0.46 + iy * 0.75).toBeCloseTo(0, 1)
      expect(lx * 0.46 / 100 + 0.23).toBeCloseTo(x, 3)
      expect(ly * 0.46 / 100 + 0.23).toBeCloseTo(y * 0.75, 3)
    }
  })

  it('cursor-spotlight-list 样式里的光圈尺寸与换算一致，等高线由内向外且不相交', () => {
    const css = read('popular-cursor-spotlight-list.css')
    expect(css).toContain('width: 46%')
    expect(css).toContain('calc(100% / 0.46)')
    const points = (level: number) => [...contourPath(level).matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)])
    const inside = ([x, y]: number[], ring: number[][]) => ring.reduce((odd, [x1, y1], i) => {
      const [x2, y2] = ring[(i + 1) % ring.length]
      return (y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1 ? !odd : odd
    }, false)
    for (let level = 0; level < 12; level++) for (const point of points(level)) expect(inside(point, points(level + 1)), `第 ${level} 圈`).toBe(true)
  })

  it('cursor-spotlight-list 方向键循环，底板、当前行与详情三者一致', () => {
    expect(roamFeature('ArrowDown', FEATURES.length - 1, FEATURES.length)).toBe(0)
    expect(roamFeature('ArrowUp', 0, FEATURES.length)).toBe(FEATURES.length - 1)
    expect(roamFeature('Home', 3, FEATURES.length)).toBe(0)
    expect(roamFeature('End', 0, FEATURES.length)).toBe(FEATURES.length - 1)
    expect(roamFeature('Enter', 0, FEATURES.length)).toBeNull()
    FEATURES.forEach(({ label, detail, x, y }, i) => {
      const page = html(PopularCursorSpotlightListDemo, { initialActive: i })
      expect(count(page, /aria-current="true"/g)).toBe(1)
      expect(page.match(/aria-current="true"[\s\S]*?<\/button>/)![0]).toContain(label)
      expect(page).toContain(`translateY(${i * 100}%)`)
      expect(page).toContain(detail)
      expect(page).toContain(lensShift(x, y).lens)
    })
  })

  it('ai-multi-agent-status 从头跑到尾必然停下，状态只前进不后退，日志逐条累积', () => {
    let state: CrewState = { tick: 0, playing: true }
    const order = ['waiting', 'running', 'done']
    let steps = 0
    while (state.playing && steps < 100) {
      const next = crewReducer(state, 'tick')
      for (const agent of AGENTS) {
        const [before, after] = [agentAt(agent, state.tick), agentAt(agent, next.tick)]
        expect(order.indexOf(after.phase)).toBeGreaterThanOrEqual(order.indexOf(before.phase))
        expect(after.progress).toBeGreaterThanOrEqual(before.progress)
        expect(after.logs.length).toBeGreaterThanOrEqual(before.logs.length)
      }
      state = next
      steps++
    }
    expect(state).toEqual({ tick: TOTAL, playing: false })
    for (const agent of AGENTS) expect(agentAt(agent, TOTAL)).toEqual({ phase: 'done', progress: 1, logs: agent.logs })
    expect(crewReducer(state, 'toggle')).toEqual({ tick: 0, playing: true })
    const paused: CrewState = { tick: 4, playing: false }
    expect(crewReducer(paused, 'tick')).toBe(paused)
  })

  it('ai-multi-agent-status 确有多个 Agent 同时进行，日志面板随所选切换', () => {
    const busy = Array.from({ length: TOTAL }, (_, tick) => AGENTS.filter(agent => agentAt(agent, tick).phase === 'running').length)
    expect(Math.max(...busy)).toBeGreaterThanOrEqual(3)
    expect(clock(0)).toBe('0:00')
    expect(clock(13)).toBe('1:05')
    expect(roamAgent('ArrowDown', AGENTS.length - 1, AGENTS.length)).toBe(0)
    expect(roamAgent('ArrowUp', 0, AGENTS.length)).toBe(AGENTS.length - 1)
    AGENTS.forEach((agent, i) => {
      const page = html(PopularAiMultiAgentStatusDemo, { initialState: { tick: TOTAL, playing: false }, initialActive: i })
      expect(count(page, /aria-selected="true"/g)).toBe(1)
      expect(count(page, /role="tab"[^>]*tabindex="0"/g)).toBe(1)
      expect(page).toMatch(new RegExp(`role="tabpanel"[^>]*aria-labelledby="[^"]*-tab-${agent.id}"`))
      for (const { text } of agent.logs) expect(page).toContain(text)
      expect(page).toContain('重新运行')
    })
    expect(html(PopularAiMultiAgentStatusDemo, { initialState: { tick: 1, playing: true }, initialActive: 3 })).toContain('审校会在 0:45 开工')
  })

  it('pull-quote-reveal 句子首尾相接，每次只高亮一句，读屏得到完整引文', () => {
    QUOTES.forEach((quote, q) => {
      const last = quote.sentences.length - 1
      expect(stepSentence({ quote: q, sentence: last }, 1)).toEqual({ quote: q, sentence: 0 })
      expect(stepSentence({ quote: q, sentence: 0 }, -1)).toEqual({ quote: q, sentence: last })
      quote.sentences.forEach((text, sentence) => {
        const page = html(PopularPullQuoteRevealDemo, { initialState: { quote: q, sentence } })
        expect(count(page, /data-active/g)).toBe(1)
        expect(count(page, /class="ppq-char"/g)).toBe([...text].length)
        expect(page).toContain(`<p class="sr-only">${quote.sentences.join('')}</p>`)
        expect(page.replace(/<!-- -->/g, '')).toContain(`第 ${sentence + 1} 句，共 ${quote.sentences.length} 句`)
        expect(page).toMatch(new RegExp(`aria-pressed="true"[^>]*>${quote.author}<`))
      })
    })
  })

  it('pull-quote-reveal 复制内容含全文与署名，成功与失败都有反馈', () => {
    for (const quote of QUOTES) expect(citation(quote)).toBe(`“${quote.sentences.join('')}”——${quote.author}，${quote.role}`)
    expect(html(PopularPullQuoteRevealDemo, { initialCopy: 'copied' })).toContain('引用和署名已复制')
    expect(html(PopularPullQuoteRevealDemo, { initialCopy: 'failed' })).toContain('请选中文字手动复制')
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

  it('脚本驱动的动画都读取系统的减少动态效果设置', () => {
    const scripted = files.filter(name => name.endsWith('.tsx') && /requestAnimationFrame|setInterval|\.animate\(/.test(read(name)))
    expect(scripted).toEqual(['popular-beam-grid-background.tsx', 'popular-kinetic-marquee-tags.tsx', 'popular-morph-status-pill.tsx'])
    for (const file of scripted) expect(read(file), file).toContain("matchMedia('(prefers-reduced-motion: reduce)')")
  })

  it('双轨标签流的静帧去掉副本并换行，脚本写入的位移被覆盖', () => {
    const { reduced } = parseCss('popular-kinetic-marquee-tags.css')
    const body = (selector: string) => reduced.find(rule => rule.selector === selector)?.body
    expect(body('.pkm-track')).toContain('transform: none !important')
    expect(body('.pkm-list')).toContain('flex-wrap: wrap')
    expect(body('.pkm-list[aria-hidden="true"]')).toContain('display: none')
    expect(body('.pkm-toggle')).toContain('display: none')
  })

  it('翻转卡降级后没有任何三维变换，背对的一面改用显隐', () => {
    const { normal, reduced } = parseCss('popular-3d-flip-product-card.css')
    for (const { selector } of normal.filter(rule => declares(rule.body, 'transform'))) {
      expect(reduced.some(rule => rule.selector === selector && declares(rule.body, 'transform', 'none')), selector).toBe(true)
    }
    expect(reduced.find(rule => rule.selector === '.pfp-face[data-shown="false"]')?.body).toContain('visibility: hidden')
  })

  it('网格光束静帧隐藏暂停按钮并给出说明', () => {
    const { normal, reduced } = parseCss('popular-beam-grid-background.css')
    const body = (rules: Rule[], selector: string) => rules.find(rule => rule.selector === selector)?.body
    expect(body(normal, '.pbg-still')).toContain('display: none')
    expect(body(reduced, '.pbg-still')).toContain('display: block')
    expect(body(reduced, '.pbg-toggle')).toContain('display: none')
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
