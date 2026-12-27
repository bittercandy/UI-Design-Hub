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
import { wave3PopularComponents, wave3PopularMetadata } from '../src/components-kit/wave3-popular'
import { meteorField, PopularMeteorCardDemo } from '../src/components-kit/wave3-popular/popular-meteor-card'
import { ANSWER, PopularTypewriterStreamDemo, SPEEDS, streamReducer, type StreamState } from '../src/components-kit/wave3-popular/popular-typewriter-stream'
import { lightOffset, PopularGlowBentoGridDemo } from '../src/components-kit/wave3-popular/popular-glow-bento-grid'
import { morphTransform, PopularMorphingDialogDemo } from '../src/components-kit/wave3-popular/popular-morphing-dialog'
import { cardDepth, keyStep, PopularStackedCardsDemo, QUESTIONS, stepCard } from '../src/components-kit/wave3-popular/popular-stacked-cards'
import { PopularTextShimmerDemo, STEPS, thinkingReducer, thoughtSeconds, type ThinkingState } from '../src/components-kit/wave3-popular/popular-text-shimmer'
import { COMMANDS, filterCommands, moveActive, PopularDockCommandBarDemo } from '../src/components-kit/wave3-popular/popular-dock-command-bar'
import { CALLS, PopularAgentToolTraceDemo, startTrace, statusText, traceReducer, type CallState } from '../src/components-kit/wave3-popular/popular-agent-tool-trace'

const root = resolve(import.meta.dirname, '../..')
const relative = 'showroom/src/components-kit/wave3-popular'
const dir = join(root, relative)
const files = readdirSync(dir)
const read = (file: string) => readFileSync(join(dir, file), 'utf8')
const presets = readdirSync(join(root, 'presets')).map(file => file.replace('.preset.json', '')).sort()
const ids = [
  'popular-meteor-card', 'popular-typewriter-stream', 'popular-glow-bento-grid', 'popular-morphing-dialog',
  'popular-stacked-cards', 'popular-text-shimmer', 'popular-dock-command-bar', 'popular-agent-tool-trace'
]
const stars = ['popular-glow-bento-grid', 'popular-dock-command-bar']

function html<P extends object>(component: ComponentType<P>, props: P) {
  return renderToStaticMarkup(createElement(component, props))
}
const render = (id: string) => html(wave3PopularComponents[id].Demo, {})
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
    expect(Object.keys(wave3PopularComponents)).toEqual(ids)
    expect(wave3PopularMetadata.map(item => item.id)).toEqual(ids)
    for (const id of ids) {
      expect(Object.keys(wave3PopularComponents[id]).sort()).toEqual(['Demo', 'codeSnippet', 'id'])
      expect(wave3PopularComponents[id].id).toBe(id)
      expect(typeof wave3PopularComponents[id].Demo).toBe('function')
    }
  })

  it('ID 与现有注册表的其他条目不冲突', () => {
    // 接入后注册表会包含这 8 项，因此只检查同 ID 条目的分类
    for (const item of registry.items) if (ids.includes(item.id)) expect(item.category).toBe('popular-motion')
  })

  it('showpiece 恰为 glow-bento-grid 与 dock-command-bar 两项，且与 tier 一致', () => {
    const marked = wave3PopularMetadata.filter(item => item.showpiece).map(item => item.id)
    expect(marked).toEqual(stars)
    for (const item of wave3PopularMetadata) expect(item.tier).toBe(item.showpiece ? 'showpiece' : 'standard')
  })

  it.each(wave3PopularMetadata)('$id 去掉 showpiece 后符合注册表 v1 schema', ({ showpiece: _, ...entry }) => {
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
    for (const { id, snippet, tokensUsed } of wave3PopularMetadata) {
      const declared = tokensUsed.map(path => tokens.get(path))
      expect(declared, id).not.toContain(undefined)
      const used = [...snippet.matchAll(/var\((--[\w-]+)\)/g)].map(match => match[1])
      expect(new Set(used), id).toEqual(new Set(declared))
    }
  })

  it('codeSnippet 含完整组件与样式源码', async () => {
    // Vitest 会清空 .css?raw，因此经真实 Vite 管线加载（中间件模式，不监听端口）
    const cacheDir = mkdtempSync(join(tmpdir(), 'wave3-popular-vite-'))
    const server = await createServer({
      root: join(root, 'showroom'),
      cacheDir,
      logLevel: 'error',
      server: { middlewareMode: true, ws: false, watch: null },
      optimizeDeps: { noDiscovery: true }
    })
    try {
      const loaded = await server.ssrLoadModule('/src/components-kit/wave3-popular/index.ts')
      for (const id of ids) {
        const { codeSnippet } = loaded.wave3PopularComponents[id]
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
      ...[0, 1].flatMap(n => ids.map(id => createElement(wave3PopularComponents[id].Demo, { key: id + n })))))
    const found = [...page.matchAll(/\sid="([^"]+)"/g)].map(match => match[1])
    expect(found.length).toBeGreaterThan(0)
    expect(new Set(found).size).toBe(found.length)
    const refs = [...page.matchAll(/aria-(?:describedby|labelledby|controls|activedescendant)="([^"]+)"/g)].map(match => match[1])
    expect(refs.length).toBeGreaterThan(0)
    for (const ref of refs) expect(found).toContain(ref)
  })
})

describe('关键交互状态', () => {
  it('meteor-card 轨迹确定且落在卡内，提醒状态写入 aria-pressed', () => {
    const field = meteorField(8)
    expect(meteorField(8)).toEqual(field)
    for (const { left, top, delay } of field) {
      expect(left >= 0 && left <= 100 && top >= 0 && top <= 100 && delay >= 0).toBe(true)
    }
    expect(new Set(field.map(({ left, top }) => `${left}-${top}`)).size).toBe(8)
    expect(html(PopularMeteorCardDemo, {})).toMatch(/aria-pressed="false"[^>]*>.*到时提醒我/)
    expect(html(PopularMeteorCardDemo, { initialReminded: true })).toMatch(/aria-pressed="true"[^>]*>.*已设提醒/)
  })

  it('typewriter-stream 暂停时不写字，写完自动结束并可重来', () => {
    const next = streamReducer(2)
    const start: StreamState = { phase: 'streaming', written: 0 }
    const paused = next(next(start, 'tick'), 'toggle')
    expect(paused).toEqual({ phase: 'paused', written: 1 })
    expect(next(paused, 'tick')).toBe(paused)
    const done = next(next(paused, 'toggle'), 'tick')
    expect(done).toEqual({ phase: 'done', written: 2 })
    expect(next(done, 'tick')).toBe(done)
    expect(next(done, 'toggle')).toEqual(start)
    expect(next(start, 'finish')).toEqual(done)
  })

  it('typewriter-stream 各阶段的按钮、光标与可读文字正确', () => {
    const begin = html(PopularTypewriterStreamDemo, {})
    expect(begin).toMatch(/aria-disabled="true"[^>]*>.*复制/)
    expect(begin).toMatch(/aria-pressed="true"[^>]*>正常/)
    const paused = html(PopularTypewriterStreamDemo, { initialState: { phase: 'paused', written: 4 }, initialSpeed: 'fast' })
    expect(paused).toContain('铺子开在<span aria-hidden="true" data-phase="paused" class="pty-caret">')
    expect(paused).toContain('继续</button>')
    expect(paused).toMatch(/aria-pressed="true"[^>]*>快速/)
    const done = html(PopularTypewriterStreamDemo, { initialState: { phase: 'done', written: [...ANSWER].length } })
    expect(done).toContain(ANSWER)
    expect(done).not.toContain('pty-caret')
    expect(done).toContain('重新生成</button>')
  })

  it('typewriter-stream 光标脉冲时长覆盖最慢一档的完整输出', () => {
    const [, duration, turns] = read('popular-typewriter-stream.css').match(/pty-pulse (\d+)ms [^;]*?(\d+);/)!
    expect(Number(duration) * Number(turns)).toBeGreaterThan(Math.max(...SPEEDS.map(({ ms }) => ms)) * [...ANSWER].length)
  })

  it('glow-bento-grid 光斑坐标相对各自单元格，并由 CSS 变量驱动', () => {
    expect(lightOffset(120, 80, { left: 100, top: 50 })).toEqual({ x: '20px', y: '30px' })
    expect(lightOffset(10, 10, { left: 100, top: 50 })).toEqual({ x: '-90px', y: '-40px' })
    const { normal } = parseCss('popular-glow-bento-grid.css')
    const light = normal.find(rule => rule.selector === '.pgb-light')!.body
    for (const axis of ['x', 'y']) {
      expect(light).toContain(`var(--tw-translate-${axis}, 0)`)
      expect(read('popular-glow-bento-grid.tsx')).toContain(`setProperty('--tw-translate-${axis}'`)
    }
  })

  it('glow-bento-grid 键盘聚焦与悬停共用光斑，选中状态同步到说明', () => {
    const { normal } = parseCss('popular-glow-bento-grid.css')
    for (const part of ['edge', 'face']) {
      const [hover, focus] = [':hover', ':has(:focus-visible)'].map(state => normal.find(rule => rule.selector === `.pgb-grid${state} .pgb-light-${part}`)?.body)
      expect(hover).toBeDefined()
      expect(focus).toBe(hover)
    }
    const page = html(PopularGlowBentoGridDemo, { initialPicked: ['tide', 'mail'] })
    expect(page).toContain('明天的早报：来信、潮汐')
    expect(count(page, /aria-pressed="true"/g)).toBe(2)
    expect(html(PopularGlowBentoGridDemo, { initialPicked: [] })).toContain('点选版块，放进明天的早报')
  })

  it('morphing-dialog 变换把展开层对齐到缩略图，零尺寸不产生 NaN', () => {
    const thumb = { left: 40, top: 100, width: 100, height: 50 }
    expect(morphTransform(thumb, { left: 20, top: 20, width: 400, height: 200 })).toBe('translate(20px, 80px) scale(0.25, 0.25)')
    expect(morphTransform(thumb, thumb)).toBe('translate(0px, 0px) scale(1, 1)')
    expect(morphTransform(thumb, { left: 0, top: 0, width: 0, height: 0 })).toBe('none')
  })

  it('morphing-dialog 默认关闭，每个对话框有标题与关闭按钮，关闭统一还焦', () => {
    const page = html(PopularMorphingDialogDemo, {})
    expect(count(page, /<dialog /g)).toBe(3)
    expect(page).not.toMatch(/<dialog[^>]*\sopen/)
    expect(count(page, /aria-haspopup="dialog"/g)).toBe(3)
    expect(count(page, /aria-label="关闭《/g)).toBe(3)
    const source = read('popular-morphing-dialog.tsx')
    expect(source).toMatch(/function onClose\(\) \{[\s\S]*?trigger\.current!\.focus\(\)/)
    expect(source).toContain('onCancel=')
  })

  it('stacked-cards 切牌在首尾停住，层级与按键映射正确', () => {
    expect([stepCard(0, -1, 5), stepCard(0, 1, 5), stepCard(4, 1, 5)]).toEqual([0, 1, 4])
    expect([0, 1, 2, 3, 4].map(i => cardDepth(i, 1))).toEqual([-1, 0, 1, 2, 3])
    expect(cardDepth(9, 0)).toBe(3)
    expect(cardDepth(0, 9)).toBe(-1)
    expect(['ArrowRight', 'ArrowLeft', 'Enter'].map(keyStep)).toEqual([1, -1, 0])
  })

  it('stacked-cards 只有最上面的牌可读，进度与按钮状态同步', () => {
    const first = html(PopularStackedCardsDemo, {})
    expect(count(first, /<li aria-hidden="false"/g)).toBe(1)
    expect(first).toMatch(/aria-label="上一张" aria-disabled="true"/)
    expect(first).toMatch(/aria-disabled="true"[^>]*>(?:(?!<button).)*回到第一张/)
    expect(first).toContain(`1 / ${QUESTIONS.length}`)
    const last = html(PopularStackedCardsDemo, { initialIndex: 4 })
    expect(last).toMatch(/aria-label="下一张" aria-disabled="true"/)
    expect(last).toMatch(/aria-disabled="false"[^>]*>(?:(?!<button).)*回到第一张/)
    expect(last).toContain('这是最后一张')
    expect(count(last, /h-1 flex-1 rounded-full bg-primary/g)).toBe(5)
  })

  it('text-shimmer 推理逐步推进，停止后不再前进，可重新开始', () => {
    const next = thinkingReducer(2)
    const start: ThinkingState = { phase: 'thinking', step: 0 }
    const one = next(start, 'next')
    expect(one).toEqual({ phase: 'thinking', step: 1 })
    expect(next(one, 'next')).toEqual({ phase: 'done', step: 2 })
    const stopped = next(one, 'stop')
    expect(stopped).toEqual({ phase: 'stopped', step: 1 })
    expect(next(stopped, 'next')).toBe(stopped)
    expect(next(stopped, 'restart')).toEqual(start)
    expect([thoughtSeconds(STEPS, 0), thoughtSeconds(STEPS, 2), thoughtSeconds(STEPS, 3)]).toEqual([0, 5, 8])
  })

  it('text-shimmer 流光只在思考时出现，折叠状态写入 aria-expanded', () => {
    const thinking = html(PopularTextShimmerDemo, { initialState: { phase: 'thinking', step: 1 } })
    expect(count(thinking, /class="pts-char"/g)).toBe([...`正在${STEPS[1].title}`].length)
    expect(count(thinking, /data-status="current"/g)).toBe(1)
    const done = html(PopularTextShimmerDemo, { initialState: { phase: 'done', step: 3 }, initialOpen: false })
    expect(done).not.toContain('pts-char')
    expect(done).toContain('思考了 8 秒')
    expect(done).toMatch(/aria-expanded="false"/)
    expect(done).toMatch(/<ol[^>]*hidden=""/)
    expect(count(done, /data-status="done"/g)).toBe(3)
  })

  it('dock-command-bar 按类别与关键词筛选，多个词需同时命中', () => {
    expect(filterCommands(COMMANDS, 'all', '')).toHaveLength(COMMANDS.length)
    expect(filterCommands(COMMANDS, 'person', '').map(({ id }) => id)).toEqual(['zhou', 'lin'])
    expect(filterCommands(COMMANDS, 'all', ' pdf ').map(({ id }) => id)).toEqual(['proof'])
    expect(filterCommands(COMMANDS, 'all', '笔 校对').map(({ id }) => id)).toEqual(['pen'])
    expect(filterCommands(COMMANDS, 'person', '校样')).toEqual([])
    expect([moveActive(0, -1, 3), moveActive(2, 1, 3), moveActive(0, 1, 0)]).toEqual([2, 0, 0])
  })

  it('dock-command-bar 的 combobox 属性随开合与结果变化', () => {
    const closed = html(PopularDockCommandBarDemo, {})
    expect(closed).toMatch(/role="combobox"[^>]*aria-expanded="false"/)
    expect(closed).not.toMatch(/role="listbox"|aria-controls|aria-activedescendant/)
    const open = html(PopularDockCommandBarDemo, { initialOpen: true, initialScope: 'draft' })
    expect(open).toMatch(/aria-expanded="true"/)
    expect(count(open, /role="option"/g)).toBe(3)
    expect(count(open, /aria-selected="true"/g)).toBe(1)
    const ids = [...open.matchAll(/\sid="([^"]+)"/g)].map(match => match[1])
    for (const name of ['aria-controls', 'aria-activedescendant']) expect(ids).toContain(open.match(new RegExp(`${name}="([^"]+)"`))?.[1])
    const empty = html(PopularDockCommandBarDemo, { initialOpen: true, initialQuery: '彩页' })
    expect(empty).toContain('没有找到“彩页”')
    expect(empty).toMatch(/aria-expanded="false"/)
  })

  it('agent-tool-trace 失败后停住，重试成功再继续，直至完成', () => {
    const next = traceReducer(CALLS)
    const settle = { type: 'settle' } as const
    const start = startTrace(CALLS)
    expect(start.map(({ status }) => status)).toEqual(['running', 'queued', 'queued'])
    expect(next(start, { type: 'retry', index: 0 })).toBe(start)
    const failed = next(next(start, settle), settle)
    expect(failed.map(({ status }) => status)).toEqual(['success', 'error', 'queued'])
    expect(next(failed, settle)).toBe(failed)
    const retrying = next(failed, { type: 'retry', index: 1 })
    expect(retrying[1]).toEqual({ status: 'running', attempt: 2 })
    const done = next(next(retrying, settle), settle)
    expect(done.map(({ status }) => status)).toEqual(['success', 'success', 'success'])
    expect(next(done, settle)).toBe(done)
    expect(next(done, { type: 'restart' })).toEqual(start)
    expect([...start.slice(0, 2), failed[1], retrying[1], done[1]].map(statusText)).toEqual(['运行中', '排队中', '失败', '第 1 次重试', '重试后成功'])
  })

  it('agent-tool-trace 按状态显示重试按钮，入参与出参可折叠', () => {
    const failed: CallState[] = [{ status: 'success', attempt: 1 }, { status: 'error', attempt: 1 }, { status: 'queued', attempt: 0 }]
    const page = html(PopularAgentToolTraceDemo, { initialState: failed, initialOpen: ['registry'] })
    expect(count(page, /aria-label="重试：/g)).toBe(1)
    expect(page).toContain('第 2 步失败')
    expect(count(page, /aria-expanded="true"/g)).toBe(1)
    expect(count(page, /class="pat-detail[^>]*>|hidden="" class="pat-detail/g)).toBe(3)
    expect(count(page, /<div id="[^"]+" hidden=""/g)).toBe(2)
    expect(page).toContain('&quot;error&quot;: &quot;timeout&quot;')
    expect(html(PopularAgentToolTraceDemo, {})).not.toContain('aria-label="重试：')
  })

  it('agent-tool-trace 与 text-shimmer 的有限动画覆盖最长一步', () => {
    const play = (file: string, name: string) => {
      const [, ms, turns] = read(file).match(new RegExp(`animation: ${name} (\\d+)ms [\\w-]+ (\\d+);`))!
      return Number(ms) * Number(turns)
    }
    expect(play('popular-agent-tool-trace.css', 'pat-turn')).toBeGreaterThan(Math.max(...CALLS.flatMap(({ outcomes }) => outcomes.map(({ ms }) => ms))))
    expect(play('popular-text-shimmer.css', 'pts-glow')).toBeGreaterThan(Math.max(...STEPS.map(({ seconds }) => seconds)) * 1000)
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
    const { reduced } = parseCss('popular-morphing-dialog.css')
    for (const selector of ['.pmd-shape', '.pmd-cover']) {
      expect(reduced.find(rule => rule.selector === selector && declares(rule.body, 'transform', 'none !important')), selector).toBeDefined()
    }
  })

  it('静止终态保留信息：流星静帧可见、聚焦格点亮，逐字输出由脚本停下', () => {
    const meteor = parseCss('popular-meteor-card.css').reduced.find(rule => rule.selector === '.pme-streak')!.body
    expect(Number(meteor.match(/opacity: ([\d.]+)/)![1])).toBeGreaterThan(0)
    const glow = parseCss('popular-glow-bento-grid.css').reduced
    expect(glow.find(rule => rule.selector === '.pgb-light')?.body).toContain('display: none')
    expect(glow.find(rule => rule.selector === '.pgb-cell:hover > .pgb-ring')?.body).toContain('opacity: 1')
    expect(read('popular-typewriter-stream.tsx')).toContain("matchMedia('(prefers-reduced-motion: reduce)').matches")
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
