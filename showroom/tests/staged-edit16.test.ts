import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import Edit16 from '../src/signatures/staged/EDIT-16'

const source = readFileSync(new URL('../src/signatures/staged/EDIT-16.tsx', import.meta.url), 'utf8')

describe('EDIT-16 · 黑白刊眉', () => {
  it('默认导出无参函数组件', () => {
    expect(Edit16).toBeTypeOf('function')
    expect(Edit16).toHaveLength(0)
  })

  it('可直接 SSR，保留签名页外框、篇名、导语和完整正文', () => {
    const html = renderToString(createElement(Edit16))
    expect(html).toMatch(/^<article\b[^>]*max-w-\[1680px\]/)
    for (const text of ['度量衡专栏', '第七期', '半斤八两，', '少了三两？', '外婆嘴里的半斤',
      '一杆秤上两排星', '八两和五两之间', '多抓的那一把', '秤杆的尾巴', '编者按', '回到篇首']) {
      expect(html).toContain(text)
    }
  })

  it('目录逐一指向可聚焦的章节标题，首屏以中号字对照半斤', () => {
    const html = renderToString(createElement(Edit16))
    const targets = Array.from(html.matchAll(/aria-controls="([^"]+)"/g), match => match[1])
    const headings = Array.from(html.matchAll(/<h2 id="([^"]+)" tabindex="-1"/gi), match => match[1])
    expect(new Set(targets).size).toBe(3)
    expect(targets).toEqual(headings)
    expect(html).toContain('章节目录')
    expect(html).toContain('正文字号')
    expect(html).toMatch(/aria-pressed="true"[^>]*>中<\/button>/)
    expect(html).toMatch(/aria-pressed="true"[^>]*>250/)
    expect(html.replaceAll('<!-- -->', '')).toMatch(/旧制[^]*>8 两<[^]*今制[^]*>5 两</)
  })

  it('不写裸色或固定调色板，任意值仅允许签名页约定的最大宽度', () => {
    expect(source).not.toMatch(/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|(?:ok)?lab|(?:ok)?lch|color)\s*\(/i)
    expect(source).not.toMatch(/\b(?:bg|text|border|ring|fill|stroke|outline|decoration|shadow|from|via|to)-(?:black|white|[a-z]+-\d{2,3})\b/i)
    expect(source.replace('max-w-[1680px]', '')).not.toMatch(/[\w-]+-\[[^\]]+\]/)
    expect(source).toContain('motion-safe:transition-colors')
  })
})
