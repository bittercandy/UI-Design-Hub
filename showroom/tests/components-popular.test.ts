import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { describe, expect, it } from 'vitest'
import registry from '../../registry/components-registry.json'
import { popularMotionComponents } from '../src/components-kit/popular'
import { dockLayout } from '../src/components-kit/popular/floating-dock'
import { NumberTicker } from '../src/components-kit/popular/number-ticker'

const root = resolve(import.meta.dirname, '../..')
const relative = 'showroom/src/components-kit/popular'
const dir = join(root, relative)
const files = readdirSync(dir)
const read = (file: string) => readFileSync(join(dir, file), 'utf8')
const expected = registry.items.filter(item => item.category === 'popular-motion' && item.id in popularMotionComponents)
const ids = expected.map(item => item.id)
const render = (id: string) => renderToStaticMarkup(createElement(popularMotionComponents[id].Demo))

/** 把样式拆成普通规则与 reduced-motion 规则；先去掉注释和 @keyframes。 */
function motionRules(source: string) {
  const css = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, '')
  const media = /@media \(prefers-reduced-motion: reduce\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/
  const parse = (text: string) => [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .flatMap(([, selectors, body]) => selectors.split(',').map(selector => ({ selector: selector.trim(), body })))
  return { normal: parse(css.replace(media, '')), reduced: parse(css.match(media)?.[1] ?? '') }
}

describe('popular-motion 组件契约', () => {
  it('8 个 ID 与 tier 和注册表完全一致', () => {
    expect(ids).toHaveLength(8)
    expect(Object.keys(popularMotionComponents).sort()).toEqual([...ids].sort())
    for (const { id, tier } of expected) expect(popularMotionComponents[id]).toMatchObject({ id, tier })
  })

  it('只有 spotlight-card 与 shimmer-button 是 showpiece', () => {
    const stars = Object.values(popularMotionComponents).filter(item => item.tier === 'showpiece').map(item => item.id)
    expect(stars.sort()).toEqual(['shimmer-button', 'spotlight-card'])
  })

  it.each(ids)('%s 可在服务端零参渲染', id => {
    const html = render(id)
    expect(html).toContain('<button')
    expect(html).not.toMatch(/NaN|\[object Object\]|undefined/)
  })

  it('代码片段含完整组件与样式源码', async () => {
    // Vitest 会清空 .css?raw，因此经真实 Vite 管线加载（中间件模式，不监听端口）
    // node_modules 可能由多个 worktree 共用，缓存单独放临时目录
    const cacheDir = mkdtempSync(join(tmpdir(), 'popular-vite-'))
    const server = await createServer({
      root: join(root, 'showroom'),
      cacheDir,
      logLevel: 'error',
      server: { middlewareMode: true, ws: false, watch: null },
      optimizeDeps: { noDiscovery: true }
    })
    try {
      const loaded = await server.ssrLoadModule('/src/components-kit/popular/index.ts')
      for (const id of ids) {
        const { codeSnippet } = loaded.popularMotionComponents[id]
        expect(codeSnippet).toContain(read(`${id}.tsx`).trim())
        expect(codeSnippet).toContain(read(`${id}.css`).trim())
      }
    } finally {
      await server.close()
      rmSync(cacheDir, { recursive: true, force: true })
    }
  })

  it('同页渲染全部 Demo 时没有重复 id', () => {
    const page = renderToStaticMarkup(createElement('div', null,
      ...ids.map(id => createElement(popularMotionComponents[id].Demo, { key: id }))))
    const found = [...page.matchAll(/\sid="([^"]+)"/g)].map(match => match[1])
    expect(found.length).toBeGreaterThan(0)
    expect(new Set(found).size).toBe(found.length)
  })
})

describe('prefers-reduced-motion 降级', () => {
  it.each(ids)('%s 的每条动画、过渡与悬停位移都有对应关闭规则', id => {
    const { normal, reduced } = motionRules(read(`${id}.css`))
    const off = (selector: string, prop: string) => reduced.some(rule =>
      rule.selector === selector && new RegExp(`(?:^|[\\s;])${prop}: none`).test(rule.body))
    let checked = 0
    for (const { selector, body } of normal) {
      for (const prop of ['animation', 'transition']) {
        if (!new RegExp(`(?:^|[\\s;])${prop}:`).test(body)) continue
        checked++
        // 状态选择器（悬停、聚焦、busy）可由同一元素的基础规则或 display: none 统一关闭
        const base = selector.replace(/:(?:hover|focus-visible)|\[aria-busy="true"\]/g, '')
        expect(off(selector, prop) || off(base, 'display'), `${selector} 缺少 ${prop}: none`).toBe(true)
      }
      if (selector.endsWith(':hover') && /translate:/.test(body)) expect(off(selector, 'translate'), selector).toBe(true)
    }
    expect(checked).toBeGreaterThan(0)
  })

  it.each(['shimmer-button', 'floating-dock'])('%s 由脚本写入的行内位移也会被覆盖', id => {
    expect(motionRules(read(`${id}.css`)).reduced.some(rule => /translate: none !important/.test(rule.body))).toBe(true)
  })

  it('动效只写在样式文件里，不经 Tailwind 类绕过降级规则', () => {
    for (const file of files.filter(name => name.endsWith('.tsx'))) {
      expect(read(file), file).not.toMatch(/(?<![\w-])(?:animate|transition|duration)-|(?<![\w-])transition(?=[\s"`])/)
    }
  })
})

describe('组件细节', () => {
  it('number-ticker 首帧即包含终值，读屏只读到一次', () => {
    const html = renderToStaticMarkup(createElement(NumberTicker, { value: 1204.5, decimals: 1 }))
    expect(html).toContain('<span class="sr-only">1,204.5</span>')
    expect(html.match(/calc\(\d \* -1lh\)/g)).toEqual(['1', '2', '0', '4', '5'].map(digit => `calc(${digit} * -1lh)`))
    expect(html).toContain('aria-hidden="true"')
  })

  it('infinite-marquee 双轨含暂停按钮、悬停暂停与隐藏副本', () => {
    const html = render('infinite-marquee')
    expect(html.match(/class="im-track"/g)).toHaveLength(2)
    expect(html.match(/<ul aria-hidden="true"/g)).toHaveLength(2)
    expect(html).toMatch(/<button type="button"[^>]*>.*暂停滚动<\/button>/)
    const { normal, reduced } = motionRules(read('infinite-marquee.css'))
    for (const state of [':hover', ':focus-visible', '[data-paused="true"]']) {
      expect(normal.find(rule => rule.selector === `.im-viewport${state} .im-list`)?.body).toContain('animation-play-state: paused')
    }
    expect(reduced.find(rule => rule.selector === '.im-list[aria-hidden="true"]')?.body).toContain('display: none')
  })

  it('floating-dock 放大后图标不重叠，远离指针时保持原状', () => {
    const size = 44
    const centers = [0, 48, 96, 144, 192]
    for (let pointer = -20; pointer <= 212; pointer += 4) {
      const layout = dockLayout(centers, size, pointer)
      for (let i = 1; i < centers.length; i++) {
        const left = centers[i - 1] + layout[i - 1].shift + size * layout[i - 1].scale / 2
        const right = centers[i] + layout[i].shift - size * layout[i].scale / 2
        expect(right - left).toBeGreaterThan(3.99)
      }
    }
    for (const item of dockLayout(centers, size, 999)) {
      expect(item.scale).toBe(1)
      expect(item.shift).toBeCloseTo(0)
    }
  })

  it('animated-tabs 只有选中标签在 Tab 序列中，面板互相关联', () => {
    const html = render('animated-tabs')
    expect(html.match(/role="tab"/g)).toHaveLength(3)
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1)
    const controls = [...html.matchAll(/aria-controls="([^"]+)"/g)].map(match => match[1])
    for (const id of controls) expect(html).toContain(`id="${id}"`)
  })
})

describe('Token 与依赖门禁', () => {
  it('verify-invariants 扫描整个目录为 0 errors（含裸色与未登记变量）', () => {
    const output = execFileSync(process.execPath,
      [join(root, 'scripts/verify-invariants.mjs'), '--target', root, '--files', relative, '--json'], { encoding: 'utf8' })
    const report = JSON.parse(output)
    expect(report.violations).toEqual([])
    expect(report.summary.filesScanned).toBe(files.length)
  })

  it('样式中没有具名裸色', () => {
    for (const file of files.filter(name => name.endsWith('.css'))) {
      for (const [, value] of read(file).matchAll(/(?:color|background|fill|stroke|border[\w-]*|shadow):([^;]+);/g)) {
        expect(value, file).not.toMatch(/\b(?:white|black|gr[ae]y|red|green|blue|yellow|orange|purple|pink)\b/)
      }
    }
  })

  it('只依赖 react、lucide-react 与同目录文件', () => {
    for (const file of files.filter(name => /\.tsx?$/.test(name))) {
      for (const [, source] of read(file).matchAll(/(?:from|import) '([^']+)'/g)) {
        expect(source, file).toMatch(/^(?:react|lucide-react|\.\/[\w.?-]+)$/)
      }
    }
  })
})
