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
import { wave6PopularComponents, wave6PopularMetadata } from '../src/components-kit/wave6-popular'
import { leanAngle, PACES, PopularScrollVelocityStripDemo, ROWS, stripSpeed, wrapOffset } from '../src/components-kit/wave6-popular/popular-scroll-velocity-strip'
import { magnet, PopularMagneticDockTabsDemo, roamTab, TABS } from '../src/components-kit/wave6-popular/popular-magnetic-dock-tabs'
import { lensPrisms, PopularGlassPrismCardDemo, prismLight, SPECS } from '../src/components-kit/wave6-popular/popular-glass-prism-card'
import { ANSWER, barLevel, isFinished, PHASES, PopularAiVoiceWaveformDemo, QUESTION, voiceReducer, type VoiceState } from '../src/components-kit/wave6-popular/popular-ai-voice-waveform'
import { CAPACITY, coilPath, countReducer, GOAL, MILESTONES, PopularSpringNumberCounterDemo, springStep, type Spring } from '../src/components-kit/wave6-popular/popular-spring-number-counter'
import { COMMANDS, heroReducer, PopularSpotlightCommandHeroDemo, suggest, type HeroState } from '../src/components-kit/wave6-popular/popular-spotlight-command-hero'
import { DRAFT, finalText, pendingCount, PopularAiDiffSuggestionCardDemo, reviewReducer, SUGGESTIONS } from '../src/components-kit/wave6-popular/popular-ai-diff-suggestion-card'
import { countOf, PopularFloatingReactionBarDemo, REACTIONS, reactionKey, toggleReaction } from '../src/components-kit/wave6-popular/popular-floating-reaction-bar'

const root = resolve(import.meta.dirname, '../..')
const relative = 'showroom/src/components-kit/wave6-popular'
const dir = join(root, relative)
const files = readdirSync(dir)
const read = (file: string) => readFileSync(join(dir, file), 'utf8')
const presets = readdirSync(join(root, 'presets')).map(file => file.replace('.preset.json', '')).sort()
const ids = [
  'popular-scroll-velocity-strip', 'popular-magnetic-dock-tabs', 'popular-glass-prism-card', 'popular-ai-voice-waveform',
  'popular-spring-number-counter', 'popular-spotlight-command-hero', 'popular-ai-diff-suggestion-card', 'popular-floating-reaction-bar'
]
const stars = ['popular-glass-prism-card', 'popular-spotlight-command-hero']

function html<P extends object>(component: ComponentType<P>, props: P) {
  return renderToStaticMarkup(createElement(component, props))
}
const render = (id: string) => html(wave6PopularComponents[id].Demo, {})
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
    expect(Object.keys(wave6PopularComponents)).toEqual(ids)
    expect(wave6PopularMetadata.map(item => item.id)).toEqual(ids)
    for (const id of ids) {
      expect(Object.keys(wave6PopularComponents[id]).sort()).toEqual(['Demo', 'codeSnippet', 'id'])
      expect(wave6PopularComponents[id].id).toBe(id)
      expect(typeof wave6PopularComponents[id].Demo).toBe('function')
    }
  })

  it('ID 与现有注册表的其他条目不冲突', () => {
    // 接入后注册表会包含这 8 项，因此只检查同 ID 条目的分类
    for (const item of registry.items) if (ids.includes(item.id)) expect(item.category).toBe('popular-motion')
  })

  it('showpiece 恰为 glass-prism-card 与 spotlight-command-hero 两项，且与 tier 一致', () => {
    const marked = wave6PopularMetadata.filter(item => item.showpiece).map(item => item.id)
    expect(marked).toEqual(stars)
    for (const item of wave6PopularMetadata) expect(item.tier).toBe(item.showpiece ? 'showpiece' : 'standard')
  })

  it.each(wave6PopularMetadata)('$id 去掉 showpiece 后符合注册表 v1 schema', ({ showpiece: _, ...entry }) => {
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
    for (const { id, snippet, tokensUsed } of wave6PopularMetadata) {
      const declared = tokensUsed.map(path => tokens.get(path))
      expect(declared, id).not.toContain(undefined)
      const used = [...snippet.matchAll(/var\((--[\w-]+)\)/g)].map(match => match[1])
      expect(new Set(used), id).toEqual(new Set(declared))
    }
  })

  it('codeSnippet 含完整组件与样式源码', async () => {
    // Vitest 会清空 .css?raw，因此经真实 Vite 管线加载（中间件模式，不监听端口）
    const cacheDir = mkdtempSync(join(tmpdir(), 'wave6-popular-vite-'))
    const server = await createServer({
      root: join(root, 'showroom'),
      cacheDir,
      logLevel: 'error',
      server: { middlewareMode: true, ws: false, watch: null },
      optimizeDeps: { noDiscovery: true }
    })
    try {
      const loaded = await server.ssrLoadModule('/src/components-kit/wave6-popular/index.ts')
      for (const id of ids) {
        const { codeSnippet } = loaded.wave6PopularComponents[id]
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
      ...[0, 1].flatMap(n => ids.map(id => createElement(wave6PopularComponents[id].Demo, { key: id + n })))))
    const found = [...page.matchAll(/\sid="([^"]+)"/g)].map(match => match[1])
    expect(found.length).toBeGreaterThan(0)
    expect(new Set(found).size).toBe(found.length)
    const refs = [...page.matchAll(/aria-(?:describedby|labelledby|controls|activedescendant)="([^"]+)"/g)].map(match => match[1])
    expect(refs.length).toBeGreaterThan(0)
    for (const ref of refs) expect(found).toContain(ref)
  })
})

describe('关键交互状态', () => {
  it('scroll-velocity-strip 滚动叠加速度且有上限，反向滚动可把字带往回推', () => {
    expect(stripSpeed(90, 1, 0)).toBe(90)
    expect(stripSpeed(90, -1, 0)).toBe(-90)
    expect(stripSpeed(90, 1, 500)).toBeGreaterThan(90)
    expect(stripSpeed(90, 1, -500)).toBeLessThan(0)
    expect(stripSpeed(90, 1, 1e6)).toBe(stripSpeed(90, 1, 1e5))
    expect(leanAngle(90, 90)).toBe(0)
    expect(leanAngle(5000, 90)).toBe(10)
    expect(leanAngle(-5000, 90)).toBe(-10)
    const speeds = PACES.map(({ speed }) => speed)
    expect(speeds).toEqual([...new Set(speeds)].sort((a, b) => a - b))
  })

  it('scroll-velocity-strip 位移始终落在一份内容之内，内容未测量时为零', () => {
    expect(wrapOffset(130, 100)).toBe(30)
    expect(wrapOffset(-30, 100)).toBe(70)
    expect(wrapOffset(50, 0)).toBe(0)
  })

  it('scroll-velocity-strip 副本对读屏隐藏，暂停、方向与档位反映在按钮上', () => {
    const page = html(PopularScrollVelocityStripDemo, {})
    expect(count(page, /<ul aria-hidden="true"/g)).toBe(ROWS.length)
    expect(count(page, /<ul aria-hidden="false"/g)).toBe(ROWS.length)
    expect(page).toContain('暂停')
    expect(page).toContain('向左')
    const other = html(PopularScrollVelocityStripDemo, { initialPace: 'fast', initialDirection: -1, initialPaused: true })
    expect(other).toContain('继续')
    expect(other).toContain('向右')
    expect(other).toMatch(/aria-pressed="true"[^>]*>快</)
  })

  it('magnetic-dock-tabs 吸力指向指针、不越过指针，超出半径或正中为零', () => {
    expect(magnet(0, 0)).toEqual({ x: 0, y: 0 })
    expect(magnet(200, 0)).toEqual({ x: 0, y: 0 })
    for (const dx of [-70, -30, -5, 5, 30, 70]) {
      const { x } = magnet(dx, 0)
      expect(Math.sign(x)).toBe(Math.sign(dx))
      expect(Math.abs(x)).toBeLessThan(Math.abs(dx))
    }
  })

  it('magnetic-dock-tabs 方向键循环漫游，只有当前页签可 Tab 到，面板与徽标对应', () => {
    expect(roamTab('ArrowRight', TABS.length - 1, TABS.length)).toBe(0)
    expect(roamTab('ArrowLeft', 0, TABS.length)).toBe(TABS.length - 1)
    expect(roamTab('Home', 2, TABS.length)).toBe(0)
    expect(roamTab('End', 0, TABS.length)).toBe(TABS.length - 1)
    expect(roamTab('Enter', 0, TABS.length)).toBeNull()
    TABS.forEach((tab, i) => {
      const page = html(PopularMagneticDockTabsDemo, { initialActive: i })
      expect(count(page, /aria-selected="true"/g)).toBe(1)
      expect(count(page, /role="tab"[^>]*tabindex="0"/g)).toBe(1)
      expect(page).toMatch(new RegExp(`role="tabpanel"[^>]*aria-labelledby="[^"]*-tab-${tab.id}"`))
      expect(page).toContain(`translate:${i * 100}% 0`)
      for (const { title } of tab.entries) expect(page).toContain(title)
      for (const { count: waiting } of TABS) if (waiting) expect(page).toContain(`，${waiting} 篇待处理`)
    })
  })

  it('glass-prism-card 高光与光束居中为零、越界停在边缘', () => {
    expect(prismLight(0.5, 0.5)).toEqual({ glint: 'translateX(0.0%)', beams: 'rotate(0.00deg)' })
    expect(prismLight(9, -9)).toEqual(prismLight(1, 0))
  })

  it('glass-prism-card 三种规格的棱镜数、说明与播报一致，棱镜上下对称', () => {
    for (const { id, order, focal, height, place, prisms } of SPECS) {
      const ys = lensPrisms(prisms).map(({ y }) => y)
      expect(ys).toHaveLength(prisms)
      ys.forEach((y, i) => expect(y + ys[prisms - 1 - i]).toBeCloseTo(ys[0] + ys[prisms - 1]))
      const page = html(PopularGlassPrismCardDemo, { initialSpec: id })
      expect(count(page, /aria-pressed="true"/g)).toBe(1)
      expect(page).toMatch(new RegExp(`aria-pressed="true"[^>]*>${order}<`))
      expect(count(page, /class="pgp-beam /g)).toBe(prisms * 4)
      expect(page).toMatch(new RegExp(`role="status"[^>]*>${order}透镜，焦距 ${focal}，高度 ${height}，常见于${place}<`))
    }
  })

  it('ai-voice-waveform 录音、思考、播报依次推进，播完自动停下', () => {
    let state: VoiceState = voiceReducer({ phase: 'listen', step: 0, playing: false }, { type: 'toggle' })
    const seen = [state.phase]
    let ticks = 0
    while (state.playing && ticks < 100) {
      state = voiceReducer(state, { type: 'tick' })
      ticks++
      if (seen.at(-1) !== state.phase) seen.push(state.phase)
    }
    expect(seen).toEqual(['listen', 'think', 'speak'])
    expect(isFinished(state)).toBe(true)
    expect(voiceReducer(state, { type: 'tick' })).toBe(state)
    expect(voiceReducer(state, { type: 'toggle' })).toEqual({ phase: 'listen', step: 0, playing: true })
    expect(voiceReducer(state, { type: 'go', phase: 'think' })).toEqual({ phase: 'think', step: 0, playing: true })
  })

  it('ai-voice-waveform 暂停时不推进，字幕只显示已转写的片段', () => {
    const paused: VoiceState = { phase: 'listen', step: 3, playing: false }
    expect(voiceReducer(paused, { type: 'tick' })).toBe(paused)
    expect(count(html(PopularAiVoiceWaveformDemo, { initialState: paused }), /data-shown="true"/g)).toBe(3)
    const speaking = html(PopularAiVoiceWaveformDemo, { initialState: { phase: 'speak', step: 2, playing: true } })
    expect(count(speaking, /data-shown="true"/g)).toBe(QUESTION.length + 2)
    const finished = html(PopularAiVoiceWaveformDemo, { initialState: { phase: 'speak', step: ANSWER.length, playing: false } })
    expect(finished).toContain(`播报完毕。${ANSWER.join('')}`)
    expect(finished).toContain('aria-label="重新开始"')
  })

  it('ai-voice-waveform 三态波形各不相同，条高始终在 0 到 1 之间', () => {
    const shapes = PHASES.map(({ id }) => Array.from({ length: 40 }, (_, i) => barLevel(id, i, 0)))
    expect(new Set(shapes.map(shape => JSON.stringify(shape))).size).toBe(3)
    for (const { id } of PHASES) {
      for (let t = 0; t < 60; t++) for (let i = 0; i < 40; i++) {
        const level = barLevel(id, i, t)
        expect(level).toBeGreaterThan(0)
        expect(level).toBeLessThanOrEqual(1)
      }
    }
  })

  it('spring-number-counter 弹簧先冲过目标再稳定在整数，掉帧也不发散', () => {
    for (const dt of [1 / 120, 1 / 60, 0.05]) {
      let spring: Spring = { value: 0, velocity: 0 }
      let peak = 0
      let steps = 0
      while ((spring.value !== 20 || spring.velocity !== 0) && steps < 2000) {
        spring = springStep(spring, 20, dt)
        peak = Math.max(peak, spring.value)
        steps++
      }
      expect(spring).toEqual({ value: 20, velocity: 0 })
      expect(peak).toBeGreaterThan(20)
      expect(peak).toBeLessThan(32)
      expect(steps * dt).toBeLessThan(3)
    }
    expect(coilPath(40)).not.toBe(coilPath(120))
    expect(coilPath(40).match(/C/g)).toHaveLength(coilPath(120).match(/C/g)!.length)
  })

  it('spring-number-counter 累加封顶、可清零，达标后高亮并播报稳定值', () => {
    expect(countReducer(86, { type: 'add', amount: 20 })).toBe(106)
    expect(countReducer(CAPACITY - 1, { type: 'add', amount: 20 })).toBe(CAPACITY)
    expect(countReducer(86, { type: 'reset' })).toBe(0)
    for (const total of [0, 39, 40, GOAL - 1, GOAL, GOAL + 6, CAPACITY]) {
      const page = html(PopularSpringNumberCounterDemo, { initialTotal: total })
      expect(count(page, /data-done="true"/g)).toBe(MILESTONES.filter(({ at }) => total >= at).length)
      expect(page).toMatch(new RegExp(`role="status"[^>]*><span class="sr-only">已捡 ${total} 公斤，`))
      expect(page.includes('目标达成')).toBe(total >= GOAL && total < CAPACITY)
      expect(count(page, /aria-disabled="true"/g)).toBe(total === CAPACITY ? 3 : 0)
    }
    expect(html(PopularSpringNumberCounterDemo, {})).toMatch(/<p aria-hidden="true"[^>]*>86</)
  })

  it('spotlight-command-hero 建议随输入过滤，末尾总有自由提问', () => {
    expect(suggest('  ')).toBe(COMMANDS)
    expect(suggest('图片').map(({ id }) => id)).toEqual(['missing', 'caption', 'ask'])
    expect(suggest('冬季号 照片').map(({ id }) => id)).toEqual(['missing', 'ask'])
    expect(suggest('天气').map(({ label }) => label)).toEqual(['直接问：天气'])
  })

  it('spotlight-command-hero 上下选择首尾相接，执行、改写与清空各归其位', () => {
    const start: HeroState = { query: '', active: 0, result: '' }
    const last = heroReducer(start, { type: 'move', by: -1 })
    expect(last.active).toBe(COMMANDS.length - 1)
    expect(heroReducer(last, { type: 'move', by: 1 }).active).toBe(0)
    const ran = heroReducer(last, { type: 'run', index: last.active })
    expect(ran.result).toBe(COMMANDS.at(-1)!.result)
    expect(heroReducer(ran, { type: 'edit', query: '潮汐' })).toEqual({ query: '潮汐', active: 0, result: '' })
    expect(heroReducer(ran, { type: 'clear' })).toEqual(start)
    const page = html(PopularSpotlightCommandHeroDemo, { initialState: ran })
    expect(page).toContain(COMMANDS.at(-1)!.result)
    expect(count(page, /aria-selected="true"/g)).toBe(1)
    expect(page).toMatch(/role="combobox"[^>]*aria-activedescendant="[^"]*-tide"/)
    expect(read('popular-spotlight-command-hero.tsx')).toContain('isComposing')
  })

  it('ai-diff-suggestion-card 逐条裁决可撤回，全部采纳不推翻已拒绝的', () => {
    const [first, second] = SUGGESTIONS
    const rejected = reviewReducer({}, { type: 'judge', id: first.id, verdict: 'rejected' })
    expect(pendingCount(rejected)).toBe(SUGGESTIONS.length - 1)
    expect(pendingCount(reviewReducer(rejected, { type: 'judge', id: first.id, verdict: 'rejected' }))).toBe(SUGGESTIONS.length)
    expect(reviewReducer(rejected, { type: 'judge', id: first.id, verdict: 'accepted' })[first.id]).toBe('accepted')
    const all = reviewReducer(rejected, { type: 'accept-all' })
    expect(all).toMatchObject({ [first.id]: 'rejected', [second.id]: 'accepted' })
    expect(pendingCount(all)).toBe(0)
    expect(reviewReducer(all, { type: 'reset' })).toEqual({})
  })

  it('ai-diff-suggestion-card 正文引用覆盖全部建议，成稿与裁决一致', () => {
    expect(DRAFT.flatMap(part => typeof part === 'string' ? [] : [part.ref])).toEqual(SUGGESTIONS.map(({ id }) => id))
    const accepted = reviewReducer({}, { type: 'accept-all' })
    for (const { before, after } of SUGGESTIONS) {
      expect(finalText({})).toContain(before)
      expect(finalText(accepted)).toContain(after)
    }
    const fresh = html(PopularAiDiffSuggestionCardDemo, {})
    // 正文与列表各出现一次
    expect(count(fresh, /<del /g)).toBe(SUGGESTIONS.length * 2)
    expect(count(fresh, /<ins /g)).toBe(SUGGESTIONS.length * 2)
    expect(fresh).toContain(`还有 ${SUGGESTIONS.length} 处建议待处理`)
    const done = html(PopularAiDiffSuggestionCardDemo, { initialVerdicts: accepted })
    expect(done.match(/<p [^>]*>([\s\S]*?)<\/p>/)![1].replace(/<[^>]*>/g, '')).toBe(finalText(accepted))
    expect(done).toContain(`审完了，采纳 ${SUGGESTIONS.length} 处`)
    expect(done).toContain('重新审一遍')
  })

  it('floating-reaction-bar 回应各自独立，计数随自己的选择增减', () => {
    expect(toggleReaction(['love'], 'sad')).toEqual(['love', 'sad'])
    expect(toggleReaction(['love', 'sad'], 'love')).toEqual(['sad'])
    expect(countOf(REACTIONS[0], [])).toBe(REACTIONS[0].count)
    expect(countOf(REACTIONS[0], ['love'])).toBe(REACTIONS[0].count + 1)
    const others = REACTIONS.reduce((sum, { count: n }) => sum + n, 0)
    const page = html(PopularFloatingReactionBarDemo, { initialMine: ['love', 'sad'] })
    expect(count(page, /aria-pressed="true"/g)).toBe(2)
    expect(page).toContain(`${others + 2} 次回应，你选了喜欢、难过`)
    expect(html(PopularFloatingReactionBarDemo, { initialMine: [] })).toContain(`${others} 次回应，你还没有回应`)
    // 首次渲染不放飞图标
    expect(page).not.toContain('prb-fly')
  })

  it('floating-reaction-bar 方向键漫游、数字键直接切换，整条只占一个 Tab 位', () => {
    const n = REACTIONS.length
    expect(reactionKey('ArrowRight', n - 1, n)).toEqual({ focus: 0, toggle: false })
    expect(reactionKey('ArrowLeft', 0, n)).toEqual({ focus: n - 1, toggle: false })
    expect(reactionKey('Home', 3, n)).toEqual({ focus: 0, toggle: false })
    expect(reactionKey('End', 0, n)).toEqual({ focus: n - 1, toggle: false })
    expect(reactionKey('3', 0, n)).toEqual({ focus: 2, toggle: true })
    for (const key of ['0', '9', 'a', 'Enter']) expect(reactionKey(key, 0, n)).toBeNull()
    const page = html(PopularFloatingReactionBarDemo, {})
    expect(count(page, /tabindex="0"/g)).toBe(1)
    REACTIONS.forEach(({ label }, i) => {
      expect(page).toContain(`aria-keyshortcuts="${i + 1}"`)
      expect(page).toContain(`<span class="sr-only">${label}</span>`)
    })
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

  it('脚本写入的变形与光圈在降级时被 !important 覆盖', () => {
    for (const [id, selector] of [['scroll-velocity-strip', '.psv-track'], ['magnetic-dock-tabs', '.pmt-magnet'], ['glass-prism-card', '.pgp-light']]) {
      const { reduced } = parseCss(`popular-${id}.css`)
      expect(reduced.find(rule => rule.selector === selector && declares(rule.body, 'transform', 'none !important')), selector).toBeDefined()
    }
    const hero = parseCss('popular-spotlight-command-hero.css')
    for (const selector of ['.psh-halo', '.psh-core']) {
      const start = hero.normal.find(rule => rule.selector === selector)?.body.match(/clip-path: ([^;]+);/)?.[1]
      expect(start).toBeDefined()
      expect(hero.reduced.find(rule => rule.selector === selector)?.body).toContain(`clip-path: ${start} !important`)
    }
  })

  it('脚本驱动的动画都读取系统的减少动态效果设置', () => {
    for (const file of files.filter(name => name.endsWith('.tsx'))) {
      if (/requestAnimationFrame|setInterval/.test(read(file))) expect(read(file), file).toContain("matchMedia('(prefers-reduced-motion: reduce)')")
    }
  })

  it('跑马灯静帧去掉副本与控制并换行，改为一句说明', () => {
    const { normal, reduced } = parseCss('popular-scroll-velocity-strip.css')
    const body = (rules: Rule[], selector: string) => rules.find(rule => rule.selector === selector)?.body
    expect(body(normal, '.psv-still')).toContain('display: none')
    expect(body(reduced, '.psv-still')).toContain('display: block')
    expect(body(reduced, '.psv-controls')).toContain('display: none')
    expect(body(reduced, '.psv-list')).toContain('flex-wrap: wrap')
    expect(body(reduced, '.psv-list[aria-hidden="true"]')).toContain('display: none')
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
