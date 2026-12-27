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
import { wave5PopularComponents, wave5PopularMetadata } from '../src/components-kit/wave5-popular'
import { frameTilt, layerShift, PopularParallaxTiltGalleryDemo, WORKS } from '../src/components-kit/wave5-popular/popular-parallax-tilt-gallery'
import { COMMANDS, CUSTOM_RESULT, PopularCommandSpotlightChipDemo, RUN_MS, runReducer, type RunState } from '../src/components-kit/wave5-popular/popular-command-spotlight-chip'
import { MEMBER, PERKS, PopularHolographicIdCardDemo, refract } from '../src/components-kit/wave5-popular/popular-holographic-id-card'
import { PopularTextRevealMaskDemo, revealedCount, TITLE, wordReveal } from '../src/components-kit/wave5-popular/popular-text-reveal-mask'
import { confidenceLevel, PopularAiReasoningAccordionDemo, REASONS, totalSeconds } from '../src/components-kit/wave5-popular/popular-ai-reasoning-accordion'
import { badgeText, PAGES, PopularLiquidGlassPillNavDemo, roam } from '../src/components-kit/wave5-popular/popular-liquid-glass-pill-nav'
import { GOAL, milestoneReducer, PARTICLES, PopularConfettiMilestoneBadgeDemo } from '../src/components-kit/wave5-popular/popular-confetti-milestone-badge'
import { canvasReducer, GENERATE_MS, PARTS, PopularAiCanvasToolbarDemo, START, toolForKey, TOOLS, ZOOMS, zoomTransform } from '../src/components-kit/wave5-popular/popular-ai-canvas-toolbar'

const root = resolve(import.meta.dirname, '../..')
const relative = 'showroom/src/components-kit/wave5-popular'
const dir = join(root, relative)
const files = readdirSync(dir)
const read = (file: string) => readFileSync(join(dir, file), 'utf8')
const presets = readdirSync(join(root, 'presets')).map(file => file.replace('.preset.json', '')).sort()
const ids = [
  'popular-parallax-tilt-gallery', 'popular-command-spotlight-chip', 'popular-holographic-id-card', 'popular-text-reveal-mask',
  'popular-ai-reasoning-accordion', 'popular-liquid-glass-pill-nav', 'popular-confetti-milestone-badge', 'popular-ai-canvas-toolbar'
]
const stars = ['popular-holographic-id-card', 'popular-liquid-glass-pill-nav']

function html<P extends object>(component: ComponentType<P>, props: P) {
  return renderToStaticMarkup(createElement(component, props))
}
const render = (id: string) => html(wave5PopularComponents[id].Demo, {})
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
    expect(Object.keys(wave5PopularComponents)).toEqual(ids)
    expect(wave5PopularMetadata.map(item => item.id)).toEqual(ids)
    for (const id of ids) {
      expect(Object.keys(wave5PopularComponents[id]).sort()).toEqual(['Demo', 'codeSnippet', 'id'])
      expect(wave5PopularComponents[id].id).toBe(id)
      expect(typeof wave5PopularComponents[id].Demo).toBe('function')
    }
  })

  it('ID 与现有注册表的其他条目不冲突', () => {
    // 接入后注册表会包含这 8 项，因此只检查同 ID 条目的分类
    for (const item of registry.items) if (ids.includes(item.id)) expect(item.category).toBe('popular-motion')
  })

  it('showpiece 恰为 holographic-id-card 与 liquid-glass-pill-nav 两项，且与 tier 一致', () => {
    const marked = wave5PopularMetadata.filter(item => item.showpiece).map(item => item.id)
    expect(marked).toEqual(stars)
    for (const item of wave5PopularMetadata) expect(item.tier).toBe(item.showpiece ? 'showpiece' : 'standard')
  })

  it.each(wave5PopularMetadata)('$id 去掉 showpiece 后符合注册表 v1 schema', ({ showpiece: _, ...entry }) => {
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
    for (const { id, snippet, tokensUsed } of wave5PopularMetadata) {
      const declared = tokensUsed.map(path => tokens.get(path))
      expect(declared, id).not.toContain(undefined)
      const used = [...snippet.matchAll(/var\((--[\w-]+)\)/g)].map(match => match[1])
      expect(new Set(used), id).toEqual(new Set(declared))
    }
  })

  it('codeSnippet 含完整组件与样式源码', async () => {
    // Vitest 会清空 .css?raw，因此经真实 Vite 管线加载（中间件模式，不监听端口）
    const cacheDir = mkdtempSync(join(tmpdir(), 'wave5-popular-vite-'))
    const server = await createServer({
      root: join(root, 'showroom'),
      cacheDir,
      logLevel: 'error',
      server: { middlewareMode: true, ws: false, watch: null },
      optimizeDeps: { noDiscovery: true }
    })
    try {
      const loaded = await server.ssrLoadModule('/src/components-kit/wave5-popular/index.ts')
      for (const id of ids) {
        const { codeSnippet } = loaded.wave5PopularComponents[id]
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
      ...[0, 1].flatMap(n => ids.map(id => createElement(wave5PopularComponents[id].Demo, { key: id + n })))))
    const found = [...page.matchAll(/\sid="([^"]+)"/g)].map(match => match[1])
    expect(found.length).toBeGreaterThan(0)
    expect(new Set(found).size).toBe(found.length)
    const refs = [...page.matchAll(/aria-(?:describedby|labelledby|controls|activedescendant)="([^"]+)"/g)].map(match => match[1])
    expect(refs.length).toBeGreaterThan(0)
    for (const ref of refs) expect(found).toContain(ref)
  })
})

describe('关键交互状态', () => {
  it('parallax-tilt-gallery 倾角与视差居中为零、越界不超限，近层移动更多', () => {
    expect(frameTilt(0.5, 0.5)).toBe('perspective(40rem) rotateX(0.00deg) rotateY(0.00deg)')
    expect(frameTilt(1, 0)).toBe('perspective(40rem) rotateX(8.00deg) rotateY(8.00deg)')
    expect(frameTilt(9, -9)).toBe(frameTilt(1, 0))
    expect(layerShift(1, 0, 11)).toBe('translate(-11.00px, 11.00px)')
    for (const { layers } of WORKS) {
      const depths = layers.map(({ depth }) => depth)
      expect(depths).toEqual([...new Set(depths)].sort((a, b) => a - b))
    }
  })

  it('parallax-tilt-gallery 选中作品与说明一致，键盘聚焦时其余画面退暗', () => {
    for (const { id, title, note } of WORKS) {
      const page = html(PopularParallaxTiltGalleryDemo, { initialSelected: id })
      expect(count(page, /aria-pressed="true"/g)).toBe(1)
      expect(page).toMatch(new RegExp(`aria-pressed="true"(?:(?!</button>).)*${title}</span></button>`))
      expect(page).toContain(note)
    }
    const { normal } = parseCss('popular-parallax-tilt-gallery.css')
    expect(normal.find(({ selector }) => selector === '.ppg-tile:focus-visible .ppg-frame')?.body).toContain('scale(1.03)')
    expect(normal.find(({ selector }) => selector.startsWith('.ppg-grid:has(.ppg-tile:focus-visible)'))?.body).toContain('opacity')
  })

  it('command-spotlight-chip 点击即填入并执行，完成、停止与改写各归其位', () => {
    const idle: RunState = { phase: 'idle', id: null, text: '', run: 0 }
    const running = runReducer(idle, { type: 'fill', command: COMMANDS[0] })
    expect(running).toEqual({ phase: 'running', id: COMMANDS[0].id, text: COMMANDS[0].prompt, run: 1 })
    expect(runReducer(running, { type: 'submit' })).toBe(running)
    const done = runReducer(running, { type: 'finish' })
    expect(done.phase).toBe('done')
    expect(runReducer(done, { type: 'finish' })).toBe(done)
    expect(runReducer(running, { type: 'stop' })).toMatchObject({ phase: 'idle', text: COMMANDS[0].prompt })
    expect(runReducer(done, { type: 'edit', text: '换个说法' })).toMatchObject({ phase: 'idle', id: null, text: '换个说法' })
    // 执行中换另一个胶囊会重新计时
    expect(runReducer(running, { type: 'fill', command: COMMANDS[1] })).toMatchObject({ id: COMMANDS[1].id, run: 2 })
  })

  it('command-spotlight-chip 空指令不执行，手写原句仍能认出对应胶囊', () => {
    const blank: RunState = { phase: 'idle', id: null, text: '  ', run: 0 }
    expect(runReducer(blank, { type: 'submit' })).toBe(blank)
    expect(runReducer({ ...blank, text: ` ${COMMANDS[2].prompt} ` }, { type: 'submit' })).toMatchObject({ phase: 'running', id: COMMANDS[2].id })
    expect(runReducer({ ...blank, text: '翻译成英文' }, { type: 'submit' })).toMatchObject({ phase: 'running', id: null })
  })

  it('command-spotlight-chip 执行态只出现在当前胶囊，完成后显示对应结果', () => {
    for (const { id, label, prompt, result } of COMMANDS) {
      const running = html(PopularCommandSpotlightChipDemo, { initialState: { phase: 'running', id, text: prompt, run: 1 } })
      expect(count(running, /class="pch-lamp"/g)).toBe(1)
      expect(running).toContain(`value="${prompt}"`)
      expect(running).toContain(`正在${label}…`)
      expect(running).toContain('aria-label="停止"')
      const done = html(PopularCommandSpotlightChipDemo, { initialState: { phase: 'done', id, text: prompt, run: 1 } })
      expect(done).not.toContain('pch-lamp')
      expect(done).toContain(result)
    }
    expect(html(PopularCommandSpotlightChipDemo, { initialState: { phase: 'done', id: null, text: '翻译', run: 1 } })).toContain(CUSTOM_RESULT)
  })

  it('holographic-id-card 折射居中为零、越界不超限，两组水纹反向移动', () => {
    expect(refract(0.5, 0.5)).toEqual({
      tilt: 'rotateX(0.00deg) rotateY(0.00deg)', foil: 'translate(0.00%, 0)', near: 'translate(0.00px, 0.00px)', far: 'translate(0.00px, 0.00px)', glint: 'translate(0.00%, 0)'
    })
    const edge = refract(1, 1)
    expect(edge.near).toBe('translate(5.00px, 5.00px)')
    expect(edge.far).toBe('translate(-5.00px, -5.00px)')
    expect(refract(4, 4)).toEqual(edge)
  })

  it('holographic-id-card 只有朝向读者的一面可访问，箔片各部分都由脚本驱动', () => {
    for (const side of ['front', 'back'] as const) {
      const page = html(PopularHolographicIdCardDemo, { initialSide: side })
      expect(page).toContain(`data-side="${side}"`)
      expect(count(page, /inert=""/g)).toBe(1)
      const hidden = page.match(/<div inert="" class="([^"]*)"/)![1]
      expect(hidden.includes('phi-back')).toBe(side === 'front')
      expect(page).toContain(side === 'front' ? '看背面权益' : '翻回正面')
      for (const text of [MEMBER.name, MEMBER.number, ...PERKS]) expect(page).toContain(text)
      const parts = new Set([...page.matchAll(/data-part="(\w+)"/g)].map(match => match[1]))
      expect(parts).toEqual(new Set(Object.keys(refract(0, 0))))
    }
  })

  it('text-reveal-mask 逐词显现：两端完整，次序递减，随进度单调增加', () => {
    const n = TITLE.length
    const at = (progress: number) => TITLE.map((_, i) => wordReveal(progress, i, n))
    expect(at(0)).toEqual(TITLE.map(() => 0))
    expect(at(100)).toEqual(TITLE.map(() => 1))
    for (let progress = 0; progress < 100; progress += 5) {
      const now = at(progress)
      const later = at(progress + 5)
      now.forEach((ratio, i) => {
        if (i) expect(ratio).toBeLessThanOrEqual(now[i - 1])
        expect(later[i]).toBeGreaterThanOrEqual(ratio)
      })
    }
    expect(wordReveal(100, 0, 1)).toBe(1)
    expect([revealedCount(0, n), revealedCount(100, n)]).toEqual([0, n])
  })

  it('text-reveal-mask 读屏始终得到完整标题，滑块朗读已显现词数', () => {
    for (const initialProgress of [0, 40, 100]) {
      const page = html(PopularTextRevealMaskDemo, { initialProgress })
      expect(page).toContain(`<span class="sr-only">${TITLE.join('')}</span><span aria-hidden="true"`)
      expect(page).toContain(`aria-valuetext="已显现 ${revealedCount(initialProgress, TITLE.length)} 个词，共 ${TITLE.length} 个"`)
      expect(page).toContain(initialProgress === 40 ? '接着播' : '重播')
    }
  })

  it('ai-reasoning-accordion 总耗时等于各步之和，把握程度分三档', () => {
    expect(totalSeconds(REASONS)).toBe(8.5)
    expect([90, 89, 70, 69].map(score => confidenceLevel(score).text)).toEqual(['很有把握', '较有把握', '较有把握', '建议核实'])
    const page = html(PopularAiReasoningAccordionDemo, {})
    expect(page).toContain(`想了 8.5 秒，共 ${REASONS.length} 步`)
    for (const { seconds, confidence } of REASONS) {
      expect(page).toContain(`${seconds.toFixed(1)} 秒`)
      expect(page).toContain(`${confidenceLevel(confidence).text} ${confidence}%`)
    }
  })

  it('ai-reasoning-accordion 折叠与结论高亮写入属性', () => {
    const page = html(PopularAiReasoningAccordionDemo, {})
    expect(count(page, /aria-expanded="true"/g)).toBe(2)
    expect(page).not.toContain('<mark')
    expect(page).toMatch(/aria-pressed="false"[^>]*>.*标出结论/)
    const marked = html(PopularAiReasoningAccordionDemo, { initialMarked: true, initialOpen: REASONS.map(({ id }) => id) })
    expect(count(marked, /<mark /g)).toBe(REASONS.length)
    for (const { conclusion } of REASONS) expect(marked).toContain(`>${conclusion}</mark>`)
    expect(html(PopularAiReasoningAccordionDemo, { initialShown: false })).toMatch(/<ol [^>]*hidden=""/)
  })

  it('liquid-glass-pill-nav 方向键循环，Home 与 End 到首尾，其他按键不处理', () => {
    expect([roam('ArrowRight', 3, 4), roam('ArrowLeft', 0, 4), roam('Home', 2, 4), roam('End', 0, 4)]).toEqual([0, 3, 0, 3])
    expect(roam('Enter', 1, 4)).toBeNull()
    expect([badgeText(3), badgeText(99), badgeText(100)]).toEqual(['3', '99', '99+'])
  })

  it('liquid-glass-pill-nav 当前页、液滴位置、Tab 位与徽标保持一致', () => {
    PAGES.forEach(({ label, title }, i) => {
      const page = html(PopularLiquidGlassPillNavDemo, { initialActive: i })
      expect(count(page, /aria-current="page"/g)).toBe(1)
      expect(page).toMatch(new RegExp(`aria-current="page" tabindex="0"(?:(?!</button>).)*${label}`))
      expect(count(page, /tabindex="-1"/g)).toBe(PAGES.length - 1)
      expect(count(page, new RegExp(`translate:${i * 100}% 0`, 'g'))).toBe(2)
      expect(page).toContain(title)
      // 当前页视为已读，其余未读数照常显示
      const unread = PAGES.filter((item, n) => n !== i && item.unread > 0)
      expect(count(page, /pln-badge/g)).toBe(unread.length)
      for (const item of unread) expect(page).toContain(`，${item.unread} 条未读`)
    })
  })

  it('confetti-milestone-badge 达成时庆祝一次，之后每次点击都重新触发', () => {
    expect(milestoneReducer({ days: 10, burst: 0 })).toEqual({ days: 11, burst: 0 })
    const reached = milestoneReducer({ days: GOAL - 1, burst: 0 })
    expect(reached).toEqual({ days: GOAL, burst: 1 })
    expect(milestoneReducer(reached)).toEqual({ days: GOAL, burst: 2 })
  })

  it('confetti-milestone-badge 粒子覆盖四种语义色、方向不重复且不飞出舞台', () => {
    expect(new Set(PARTICLES.map(({ tone }) => tone))).toEqual(new Set(['bg-primary', 'bg-success', 'bg-warning', 'bg-info']))
    expect(new Set(PARTICLES.map(({ angle }) => angle)).size).toBe(PARTICLES.length)
    for (const { reach } of PARTICLES) expect(reach).toBeLessThan(50)
    const before = html(PopularConfettiMilestoneBadgeDemo, {})
    expect(before).not.toMatch(/pcm-fly|pcm-still/)
    expect(before).toContain('记下今天的潮位')
    expect(count(before, /<line [^>]*class="text-primary"/g)).toBe(GOAL - 1)
    const after = html(PopularConfettiMilestoneBadgeDemo, { initialState: { days: GOAL, burst: 1 } })
    expect(count(after, /class="pcm-fly"/g)).toBe(PARTICLES.length)
    expect(after).toContain('再庆祝一次')
    expect(after).toContain('庆祝画面以静帧显示')
  })

  it('ai-canvas-toolbar 同一次点击按当前工具生效', () => {
    const use = (tool: (typeof TOOLS)[number]['id'], from = START) => canvasReducer({ ...from, tool }, { type: 'use', part: 'title' })
    expect(use('select')).toMatchObject({ selected: 'title', notes: [], generating: null, zoom: 0 })
    const noted = use('note')
    expect(noted.notes).toEqual(['title'])
    expect(use('note', noted).notes).toEqual([])
    let state = START
    for (const level of [1, 2, 0]) {
      state = use('zoom', state)
      expect(state).toMatchObject({ zoom: level, aim: 'title' })
    }
  })

  it('ai-canvas-toolbar 生成完成才换版，进行中不接受新的生成', () => {
    const busy = canvasReducer({ ...START, tool: 'generate' }, { type: 'use', part: 'title' })
    expect(busy).toMatchObject({ generating: 'title', versions: START.versions })
    expect(canvasReducer(busy, { type: 'use', part: 'image' })).toBe(busy)
    const done = canvasReducer(busy, { type: 'finish' })
    expect(done).toMatchObject({ generating: null, versions: { title: 1, image: 0, caption: 0 } })
    expect(canvasReducer(done, { type: 'finish' })).toBe(done)
    expect(html(PopularAiCanvasToolbarDemo, { initialState: done })).toContain(PARTS.title.versions[1])
    expect(html(PopularAiCanvasToolbarDemo, { initialState: busy })).toContain('正在给标题换一版…')
  })

  it('ai-canvas-toolbar 快捷键、提示与缩放一致，且每个工具都标出按键', () => {
    for (const { id, key, hint } of TOOLS) {
      expect(toolForKey(key.toLowerCase())).toBe(id)
      const page = html(PopularAiCanvasToolbarDemo, { initialState: { ...START, tool: id } })
      expect(page).toMatch(new RegExp(`aria-pressed="true" aria-keyshortcuts="${key}" tabindex="0"`))
      expect(count(page, /<kbd /g)).toBe(TOOLS.length)
      expect(page).toContain(hint)
    }
    expect(toolForKey('Enter')).toBeNull()
    expect(zoomTransform(1, 14)).toBe('translateY(0%) scale(1)')
    expect(zoomTransform(2, 14)).toBe('translateY(36%) scale(2)')
    expect(ZOOMS[0]).toBe(1)
    const page = html(PopularAiCanvasToolbarDemo, { initialState: { ...START, notes: ['caption', 'title'] } })
    expect(page).toContain(`1. </span>说明：${PARTS.caption.note}`)
    expect(page).toContain(`2. </span>标题：${PARTS.title.note}`)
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
    for (const [file, selector] of [
      ['popular-parallax-tilt-gallery.css', '.ppg-frame'], ['popular-parallax-tilt-gallery.css', '.ppg-layer'], ['popular-holographic-id-card.css', '.phi-move']
    ]) {
      const { reduced } = parseCss(file)
      expect(reduced.find(rule => rule.selector === selector && declares(rule.body, 'transform', 'none !important')), selector).toBeDefined()
    }
  })

  it('静止终态保留信息：庆祝定格为静帧并附说明，标题重播直接到位', () => {
    const { normal, reduced } = parseCss('popular-confetti-milestone-badge.css')
    expect(normal.find(rule => rule.selector === '.pcm-fly')?.body).toContain('opacity: 0')
    expect(reduced.find(rule => rule.selector === '.pcm-fly')?.body).toContain('opacity: 1')
    expect(normal.find(rule => rule.selector === '.pcm-still')?.body).toContain('display: none')
    expect(reduced.find(rule => rule.selector === '.pcm-still')?.body).toContain('display: inline')
    expect(read('popular-text-reveal-mask.tsx')).toMatch(/matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches\) return setProgress\(100\)/)
  })

  it('脚本计时与样式中的动画时长一致', () => {
    expect(count(read('popular-command-spotlight-chip.css'), new RegExp(`animation: pch-\\w+ ${RUN_MS}ms`, 'g'))).toBe(2)
    expect(read('popular-ai-canvas-toolbar.css')).toContain(`animation: pct-scan ${GENERATE_MS}ms`)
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
