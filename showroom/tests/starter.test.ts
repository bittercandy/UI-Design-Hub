import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import registry from '../src/generated/components-catalog.json'
import { AXES, AXIS_CN, MODES, catalog, lookOf, option } from '../src/lib/catalog'
import { exportFiles } from '../src/lib/exporters'
import { escapeHtml, generateStarterHtml } from '../src/lib/starter'

const look = lookOf(catalog.presets[0])

describe('Starter HTML · 离线样张', () => {
  it('覆盖全部 20 套基准预设和双模式', () => {
    expect(catalog.presets).toHaveLength(20)
    expect(MODES).toEqual(['light', 'dark'])
  })

  for (const preset of catalog.presets) {
    for (const mode of MODES) {
      it(`${preset.id} · ${mode} · 保留四维作用域和完整 tokens.css`, async () => {
        const current = lookOf(preset)
        const html = generateStarterHtml(current, mode)
        const files = await exportFiles(current, mode)
        expect(html).toMatch(/^<!doctype html>\s*<html lang="zh-CN"[^>]*>\s*<head>\s*<meta charset="utf-8">/)
        expect(html).toMatch(/<\/head>\s*<body>\s*<main>.*<\/main>\s*<\/body>\s*<\/html>\s*$/s)
        const root = html.match(/<html [^>]+>/)![0]
        expect(root).toContain(`class="${mode}"`)
        expect(root).toContain(`data-mode="${mode}"`)
        expect(root).toContain(`data-preset="${preset.id}"`)
        expect(html).toContain(`<h1>${preset.name}</h1>`)
        for (const axis of AXES) {
          const key = axis === 'typography' ? 'typo' : axis
          expect(root).toContain(`data-${key}="${preset.dims[axis]}"`)
          expect(html).toContain(`<dt>${AXIS_CN[axis]}</dt><dd>${option(axis, preset.dims[axis])!.name}</dd>`)
        }
        expect(html.match(/<style>(.*?)<\/style>/s)?.[1]).toBe(files['tokens.css'])
        const defined = new Set([...files['tokens.css'].matchAll(/(--[\w-]+):/g)].map(m => m[1]))
        for (const [, name] of html.matchAll(/var\((--[\w-]+)\)/g)) expect(defined.has(name), name).toBe(true)
        expect(html).not.toMatch(/<(?:script|link|iframe)\b|@import\b|\bsrc\s*=|url\(\s*["']?(?!data:)[a-z]+:/i)
      })
    }
  }

  it('使用当前四维取值，不回退到基准预设的样式', async () => {
    const custom = { ...look, dims: { ...look.dims, surface: 'soft' } }
    const html = generateStarterHtml(custom, 'dark')
    expect(html).toContain('data-surface="soft"')
    expect(html).toContain(`<dd>${option('surface', 'soft')!.name}</dd>`)
    expect(html).toContain((await exportFiles(custom, 'dark'))['tokens.css'])
  })

  it('展示语义色板、字阶、可编辑的卡片、徽章和可重置的原生表单，减少动态效果时禁用位移', () => {
    const html = generateStarterHtml(look, 'light')
    for (const token of ['background', 'foreground', 'primary', 'accent', 'success', 'warning', 'destructive', 'info']) {
      expect(html).toContain(`<code>--${token}</code>`)
      expect(html).toContain(`background:var(--${token})`)
    }
    expect(html).toMatch(/<article>\s*<h3>.+<\/h3>\s*<p>.+<\/p>\s*<small>/)
    expect(html).toMatch(/<form class="card".*class="badge".*<label>.+?<input type="text".*<button type="reset">.*<\/form>/s)
    expect(html).toMatch(/@media \(prefers-reduced-motion: reduce\)[^{]*\{[^}]*transition: none; transform: none;/)
  })

  it('省略、空选或全非法都只显示选品引导', () => {
    const empty = generateStarterHtml(look, 'light')
    expect(empty).toContain('尚未选择组件或区块')
    expect(empty).not.toContain('<ul class="selection">')
    expect(generateStarterHtml(look, 'light', [])).toBe(empty)
    expect(generateStarterHtml(look, 'light', ['__proto__', 'constructor', 'unknown', '<script>alert(1)</script>'])).toBe(empty)
  })

  it('按首次选中顺序列出组件与区块名称和 ID，忽略重复项及注入字符串', () => {
    const ids = ['block-hero-cta', 'button-group', 'shimmer-button']
    const html = generateStarterHtml(look, 'dark', Object.freeze([
      ids[0], '<script>alert(1)</script>', ids[1], ids[0], '"><img src=x onerror=alert(1)>', ids[2]
    ]))
    expect(html).toBe(generateStarterHtml(look, 'dark', ids))
    const list = html.match(/<ul class="selection">(.*?)<\/ul>/s)![1]
    expect(list.match(/<li>/g)).toHaveLength(3)
    let previous = -1
    for (const id of ids) {
      const item = registry.items.find(entry => entry.id === id)!
      expect(list).toContain(`${item.kind === 'block' ? '页面区块' : '组件'} · ${item.name}`)
      const offset = list.indexOf(`<code>${id}</code>`)
      expect(offset).toBeGreaterThan(previous)
      previous = offset
    }
    expect(html).not.toMatch(/alert\(1\)|<script|<img|尚未选择/i)
  })

  it('转义文本、单双引号和既有实体，避免重复解析', () => {
    expect(escapeHtml(`<&>"'&amp;`)).toBe('&lt;&amp;&gt;&quot;&#39;&amp;amp;')
    expect(escapeHtml('<script>alert(1)</script>')).toBe('&lt;script&gt;alert(1)&lt;/script&gt;')
  })

  it('拒绝伪造的预设、维度和违规组合', () => {
    expect(() => generateStarterHtml({ ...look, base: '</title><script>' }, 'light')).toThrow()
    expect(() => generateStarterHtml({ ...look, dims: { ...look.dims, palette: '" onload="alert(1)' } }, 'dark')).toThrow()
    expect(() => generateStarterHtml({ ...look, dims: { ...look.dims, surface: 'glass' } }, 'light')).toThrow('R1')
  })

  it('生成器源码不含裸色', () => {
    const source = readFileSync(new URL('../src/lib/starter.ts', import.meta.url), 'utf8')
    expect(source).not.toMatch(/(?<!&)#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch)|color)\s*\(/i)
    expect(source).not.toMatch(/(?:color|background|border|outline)\s*:[^;{}]*\b(?:white|black|red|blue|green|gray|grey)\b/i)
  })
})
