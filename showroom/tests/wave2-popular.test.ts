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
import { wave2PopularComponents, wave2PopularMetadata } from '../src/components-kit/wave2-popular'
import { beamPath, nodeCenter, PopularAnimatedBeamDemo } from '../src/components-kit/wave2-popular/popular-animated-beam'
import { PopularBorderBeamDemo, SCAN_MS } from '../src/components-kit/wave2-popular/popular-border-beam'
import { magnetOffset, PopularMagneticButtonDemo } from '../src/components-kit/wave2-popular/popular-magnetic-button'
import { PopularTiltCardDemo, tiltAngles } from '../src/components-kit/wave2-popular/popular-tilt-card'
import { PopularWordRotateDemo, rotateIndex } from '../src/components-kit/wave2-popular/popular-word-rotate'
import { clock, ISLAND_START, islandReducer, PopularDynamicIslandDemo, type IslandAction, type IslandState } from '../src/components-kit/wave2-popular/popular-dynamic-island'
import { keyTarget, moveItem, PopularSortableStackDemo, STACK_ITEMS } from '../src/components-kit/wave2-popular/popular-sortable-stack'
import { DIFF_SEGMENTS, diffReducer, diffText, PopularAiCitationDiffDemo, type DiffState } from '../src/components-kit/wave2-popular/popular-ai-citation-diff'

const root = resolve(import.meta.dirname, '../..')
const relative = 'showroom/src/components-kit/wave2-popular'
const dir = join(root, relative)
const files = readdirSync(dir)
const read = (file: string) => readFileSync(join(dir, file), 'utf8')
const ids = [
  'popular-animated-beam', 'popular-border-beam', 'popular-magnetic-button', 'popular-tilt-card',
  'popular-word-rotate', 'popular-dynamic-island', 'popular-sortable-stack', 'popular-ai-citation-diff'
]
const stars = ['popular-border-beam', 'popular-dynamic-island']

function html<P extends object>(component: ComponentType<P>, props: P) {
  return renderToStaticMarkup(createElement(component, props))
}
const render = (id: string) => html(wave2PopularComponents[id].Demo, {})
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
    expect(Object.keys(wave2PopularComponents)).toEqual(ids)
    expect(wave2PopularMetadata.map(item => item.id)).toEqual(ids)
    for (const id of ids) {
      expect(Object.keys(wave2PopularComponents[id]).sort()).toEqual(['Demo', 'codeSnippet', 'id'])
      expect(wave2PopularComponents[id].id).toBe(id)
      expect(typeof wave2PopularComponents[id].Demo).toBe('function')
    }
  })

  it('ID 与现有注册表的其他条目不冲突', () => {
    // 接入后注册表会包含这 8 项，因此只检查同 ID 条目的分类
    for (const item of registry.items) if (ids.includes(item.id)) expect(item.category).toBe('popular-motion')
  })

  it('showpiece 恰为 border-beam 与 dynamic-island，不超过 2 个，且与 tier 一致', () => {
    const marked = wave2PopularMetadata.filter(item => item.showpiece).map(item => item.id)
    expect(marked.length).toBeLessThanOrEqual(2)
    expect(marked).toEqual(stars)
    for (const item of wave2PopularMetadata) expect(item.tier).toBe(item.showpiece ? 'showpiece' : 'standard')
  })

  it.each(wave2PopularMetadata)('$id 去掉 showpiece 后符合注册表 v1 schema', ({ showpiece: _, ...entry }) => {
    const rule = schema.properties.items.items
    expect(Object.keys(entry).sort()).toEqual([...rule.required].sort())
    expect(entry).toMatchObject({ kind: 'component', category: 'popular-motion' })
    expect(entry.id).toMatch(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/)
    for (const text of [entry.name, entry.a11y.keyboard, entry.a11y.reducedMotion]) expect(text.trim()).not.toBe('')
    expect(new Set(entry.compatiblePresets).size).toBe(entry.compatiblePresets.length)
    expect([...entry.compatiblePresets].sort()).toEqual([...registry.items[0].compatiblePresets].sort())
  })

  it('snippet 引用的变量与 tokensUsed 完全一致，且全部已登记', () => {
    const tokens = new Map(tokenRegistry.tokens.map(token => [token.path, token.css]))
    for (const { id, snippet, tokensUsed } of wave2PopularMetadata) {
      const declared = tokensUsed.map(path => tokens.get(path))
      expect(declared, id).not.toContain(undefined)
      const used = [...snippet.matchAll(/var\((--[\w-]+)\)/g)].map(match => match[1])
      expect(new Set(used), id).toEqual(new Set(declared))
    }
  })

  it('codeSnippet 含完整组件与样式源码', async () => {
    // Vitest 会清空 .css?raw，因此经真实 Vite 管线加载（中间件模式，不监听端口）
    const cacheDir = mkdtempSync(join(tmpdir(), 'wave2-popular-vite-'))
    const server = await createServer({
      root: join(root, 'showroom'),
      cacheDir,
      logLevel: 'error',
      server: { middlewareMode: true, ws: false, watch: null },
      optimizeDeps: { noDiscovery: true }
    })
    try {
      const loaded = await server.ssrLoadModule('/src/components-kit/wave2-popular/index.ts')
      for (const id of ids) {
        const { codeSnippet } = loaded.wave2PopularComponents[id]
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
      ...[0, 1].flatMap(n => ids.map(id => createElement(wave2PopularComponents[id].Demo, { key: id + n })))))
    const found = [...page.matchAll(/\sid="([^"]+)"/g)].map(match => match[1])
    expect(found.length).toBeGreaterThan(0)
    expect(new Set(found).size).toBe(found.length)
    const refs = [...page.matchAll(/aria-describedby="([^"]+)"|url\(#([^)]+)\)/g)].map(match => match[1] ?? match[2])
    expect(refs.length).toBeGreaterThan(0)
    for (const ref of refs) expect(found).toContain(ref)
  })
})

describe('关键交互状态', () => {
  it('animated-beam 切换流向时镜像光束并更新说明', () => {
    const gather = html(PopularAnimatedBeamDemo, {})
    const distribute = html(PopularAnimatedBeamDemo, { initialFlow: 'distribute' })
    expect(gather).not.toContain('scale(-1 1)')
    expect(distribute).toContain('scale(-1 1)')
    expect(gather).toMatch(/aria-pressed="true"[^>]*>汇总素材/)
    expect(distribute).toMatch(/aria-pressed="true"[^>]*>回传批注/)
    expect(count(gather, /class="stroke-primary"/g)).toBe(5)
  })

  it('animated-beam 的暂停、继续与重播状态', () => {
    expect(html(PopularAnimatedBeamDemo, {})).toMatch(/data-paused="false"[\s\S]*暂停<\/button>/)
    expect(html(PopularAnimatedBeamDemo, { initialPhase: 'paused' })).toMatch(/data-paused="true"[\s\S]*继续<\/button>/)
    expect(html(PopularAnimatedBeamDemo, { initialPhase: 'done' })).toContain('重新播放</button>')
    const { normal } = parseCss('popular-animated-beam.css')
    expect(normal.find(rule => rule.selector === '.pab-window[data-paused="true"]')?.body).toContain('animation-play-state: paused')
  })

  it('animated-beam 连线端点落在节点中心', () => {
    expect([nodeCenter(0, 2), nodeCenter(1, 2), nodeCenter(1, 3)]).toEqual([25, 75, 50])
    expect(beamPath(10, 20, 50, 60)).toBe('M10 20 C30 20 30 60 50 60')
  })

  it('border-beam 三种状态各有文字，扫描时长与样式圈数一致', () => {
    const cases = { idle: ['false', '开始校对'], scanning: ['true', '停止校对'], done: ['false', '重新校对'] } as const
    for (const [phase, [busy, action]] of Object.entries(cases)) {
      const page = html(PopularBorderBeamDemo, { initialPhase: phase as keyof typeof cases })
      expect(page).toContain(`data-phase="${phase}" aria-busy="${busy}"`)
      expect(page).toContain(`${action}</button>`)
    }
    const [, duration, turns] = read('popular-border-beam.css').match(/animation: pbb-orbit (\d+)ms linear (\d+)/)!
    expect(Number(duration) * Number(turns)).toBe(SCAN_MS)
  })

  it('magnetic-button 位移有上限、方向对称，零尺寸不产生 NaN', () => {
    expect(magnetOffset(0, 200)).toBe(0)
    expect(magnetOffset(50, 200)).toBe(5)
    expect(magnetOffset(-50, 200)).toBe(-5)
    expect(magnetOffset(9999, 200)).toBe(10)
    expect(magnetOffset(20, 0)).toBe(0)
  })

  it('magnetic-button 未领取时重置不可用，领取后可用', () => {
    expect(html(PopularMagneticButtonDemo, {})).toMatch(/aria-disabled="true"[^>]*>.*重置/)
    const page = html(PopularMagneticButtonDemo, { initialCount: 2 })
    expect(page).toContain('已领取 2 份样刊')
    expect(page).toMatch(/aria-disabled="false"[^>]*>.*重置/)
  })

  it('tilt-card 中心不倾斜，四角对称并在边界外收敛', () => {
    expect(tiltAngles(0.5, 0.5)).toEqual({ rotateX: 0, rotateY: 0 })
    expect(tiltAngles(0, 0)).toEqual({ rotateX: 9, rotateY: -9 })
    expect(tiltAngles(1, 1)).toEqual({ rotateX: -9, rotateY: 9 })
    expect(tiltAngles(5, -5)).toEqual(tiltAngles(1, 0))
  })

  it('tilt-card 收藏状态写入 aria-pressed', () => {
    expect(html(PopularTiltCardDemo, {})).toContain('aria-pressed="false"')
    expect(html(PopularTiltCardDemo, { initialSaved: true })).toContain('aria-pressed="true"')
  })

  it('word-rotate 首尾循环，读屏只读到当前词一次', () => {
    expect([rotateIndex(3, 1, 4), rotateIndex(0, -1, 4), rotateIndex(1, 1, 4)]).toEqual([0, 3, 2])
    const page = html(PopularWordRotateDemo, { initialIndex: 1 })
    const spoken = page.replace(/<span aria-hidden="true" class="invisible[^>]*>[^<]*<\/span>/g, '')
    expect(count(spoken, /远洋水手/g)).toBe(1)
    expect(page).toContain('<span class="sr-only">远洋水手</span>')
    expect(page).toContain('2 / 4')
  })

  it('word-rotate 自动轮播时静默，暂停后才播报', () => {
    expect(html(PopularWordRotateDemo, {})).toMatch(/aria-live="off"[\s\S]*aria-label="暂停轮播"/)
    expect(html(PopularWordRotateDemo, { initialPlaying: false })).toMatch(/aria-live="polite"[\s\S]*aria-label="继续轮播"/)
  })

  it('dynamic-island 四种形态内容互斥，对应按钮为选中', () => {
    const marks = { idle: '专注中', playing: '有声版，第 3 集', timer: '校样计时</span>', notice: '知道了</button>' }
    for (const mode of Object.keys(marks) as (keyof typeof marks)[]) {
      const page = html(PopularDynamicIslandDemo, { initialState: { ...ISLAND_START, mode } })
      expect(page).toContain(`data-mode="${mode}"`)
      for (const [other, text] of Object.entries(marks)) expect(page.includes(text), `${mode}/${other}`).toBe(other === mode)
      expect(count(page, /aria-pressed="true"/g)).toBe(1)
    }
  })

  it('dynamic-island 播放与计时只在各自形态推进，到头停住并可重来', () => {
    const run = (state: IslandState, ...actions: IslandAction[]) => actions.reduce(islandReducer, state)
    const tick = { type: 'tick' } as const, toggle = { type: 'toggle' } as const
    expect(run(ISLAND_START, tick, toggle)).toBe(ISLAND_START)
    const music = run(ISLAND_START, { type: 'show', mode: 'playing' }, tick)
    expect(music).toMatchObject({ elapsed: 43, left: 300 })
    expect(run(music, toggle, tick)).toMatchObject({ elapsed: 43, playing: false })
    const ended = run({ ...music, elapsed: 179 }, tick, tick)
    expect(ended).toMatchObject({ elapsed: 180, playing: false })
    expect(run(ended, toggle)).toMatchObject({ elapsed: 0, playing: true })
    const timer = run(ISLAND_START, { type: 'show', mode: 'timer' }, tick, { type: 'extend' })
    expect(timer).toMatchObject({ left: 359, elapsed: 42 })
    const over = run({ ...timer, left: 1 }, tick, tick)
    expect(over).toMatchObject({ left: 0, running: false })
    expect(run(over, toggle)).toMatchObject({ left: 300, running: true })
    expect([clock(0), clock(65), clock(300)]).toEqual(['0:00', '1:05', '5:00'])
  })

  it('sortable-stack 移动不丢项、不改原数组，越界收敛', () => {
    const list = ['a', 'b', 'c', 'd']
    expect(moveItem(list, 0, 2)).toEqual(['b', 'c', 'a', 'd'])
    expect(moveItem(list, 3, 0)).toEqual(['d', 'a', 'b', 'c'])
    expect(moveItem(list, 1, 99)).toEqual(['a', 'c', 'd', 'b'])
    expect(moveItem(list, 0, -1)).toBe(list)
    expect(moveItem(list, 9, 0)).toBe(list)
    expect(list).toEqual(['a', 'b', 'c', 'd'])
  })

  it('sortable-stack 键盘映射与首尾按钮状态', () => {
    expect(['ArrowUp', 'ArrowDown', 'Home', 'End', 'Enter'].map(key => keyTarget(key, 1, 4))).toEqual([0, 2, 0, 3, null])
    expect([keyTarget('ArrowUp', 0, 4), keyTarget('ArrowDown', 3, 4)]).toEqual([0, 3])
    const page = html(PopularSortableStackDemo, { initialItems: moveItem(STACK_ITEMS, 0, 1) })
    expect(page.indexOf('潮间带观察笔记')).toBeLessThan(page.indexOf('最后一家修笔铺'))
    expect(page).toMatch(/aria-label="上移《潮间带观察笔记》" aria-disabled="true"/)
    expect(page).toMatch(/aria-label="下移《给孩子的星图》" aria-disabled="true"/)
    expect(count(page, /aria-disabled="true"/g)).toBe(2)
  })

  it('ai-citation-diff 角标关联来源，固定后来源可见', () => {
    const closed = html(PopularAiCitationDiffDemo, {})
    expect(count(closed, /aria-label="来源 \d/g)).toBe(2)
    expect(closed).not.toContain('data-active="true"')
    const open = html(PopularAiCitationDiffDemo, { initialPinned: 1 })
    expect(count(open, /data-active="true"/g)).toBe(1)
    expect(open).toMatch(/aria-label="来源 2[^>]*aria-pressed="true"/)
    expect(open).toMatch(/data-active="true"[^>]*><p[^>]*>个体工商户登记档案/)
  })

  it('ai-citation-diff 写完前不能决定，决定后可撤销或重来', () => {
    const next = diffReducer(3)
    const start: DiffState = { phase: 'streaming', written: 0 }
    expect(next(start, 'accept')).toBe(start)
    expect(next(start, 'reject')).toBe(start)
    const review = next(next(next(start, 'tick'), 'tick'), 'tick')
    expect(review).toEqual({ phase: 'review', written: 3 })
    expect(next(start, 'finish')).toEqual(review)
    expect(next(review, 'tick')).toBe(review)
    for (const [action, phase] of [['accept', 'accepted'], ['reject', 'rejected']] as const) {
      const decided = next(review, action)
      expect(decided.phase).toBe(phase)
      expect(next(decided, 'undo')).toEqual(review)
      expect(next(decided, 'restart')).toEqual(start)
    }
  })

  it('ai-citation-diff 流式、接受、拒绝各阶段的文本正确', () => {
    const before = diffText(DIFF_SEGMENTS, 'before')
    const after = diffText(DIFF_SEGMENTS, 'after')
    expect(before).toBe('修笔铺开了四十多年，不久后就要关门。')
    expect(after).toBe('修笔铺开了四十一年，将在下个月关门。')
    const streaming = html(PopularAiCitationDiffDemo, { initialDiff: { phase: 'streaming', written: 4 } })
    expect(count(streaming, /data-written="true"/g)).toBe(4)
    expect(count(streaming, /aria-disabled="true"/g)).toBe(2)
    const review = html(PopularAiCitationDiffDemo, { initialDiff: { phase: 'review', written: 18 } })
    expect(count(review, /<del/g)).toBe(2)
    expect(count(review, /<ins/g)).toBe(2)
    expect(review).not.toContain('aria-disabled="true"')
    const accepted = html(PopularAiCitationDiffDemo, { initialDiff: { phase: 'accepted', written: 18 } })
    expect(accepted).toContain(after)
    expect(accepted).not.toContain(before)
    const rejected = html(PopularAiCitationDiffDemo, { initialDiff: { phase: 'rejected', written: 18 } })
    expect(rejected).toContain(before)
    expect(rejected).toContain('撤销</button>')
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

  it('脚本写入的行内位移在降级时被 !important 覆盖', () => {
    const cases = {
      'popular-magnetic-button': ['.pmb-button', 'translate'],
      'popular-tilt-card': ['.ptc-card', 'transform'],
      'popular-dynamic-island': ['.pdi-shape', 'scale'],
      'popular-sortable-stack': ['.pss-card', 'translate']
    }
    for (const [id, [selector, prop]] of Object.entries(cases)) {
      const rule = parseCss(`${id}.css`).reduced.find(item => item.selector === selector && declares(item.body, prop, 'none !important'))
      expect(rule, id).toBeDefined()
    }
  })

  it('静止终态保留信息：连线与边框点亮，自动推进的文字由脚本停下', () => {
    const beam = parseCss('popular-animated-beam.css').reduced
    expect(beam.find(rule => rule.selector === '.pab-beams')?.body).toContain('mask: none')
    const border = parseCss('popular-border-beam.css').reduced
    expect(border.find(rule => rule.selector.includes('.pbb-edge') && rule.selector.includes('scanning'))?.body).toContain('opacity: 1')
    for (const id of ['popular-word-rotate', 'popular-ai-citation-diff']) {
      expect(read(`${id}.tsx`)).toContain("matchMedia('(prefers-reduced-motion: reduce)').matches")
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
