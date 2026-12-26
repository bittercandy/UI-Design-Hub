import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as page from '../src/signatures/staged/FIN-17'

const file = resolve(import.meta.dirname, '../src/signatures/staged/FIN-17.tsx')
const source = readFileSync(file, 'utf8')
const render = () => renderToString(createElement(page.default))
/** 去掉标签与 React 注释节点，得到读者看到的文字 */
const textOf = (html: string) => html.replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, '')
const count = (s: string, re: RegExp) => s.match(re)?.length ?? 0

afterEach(() => vi.restoreAllMocks())

describe('FIN-17 签名页契约', () => {
  it('只有默认导出，且为无参函数组件', () => {
    expect(Object.keys(page)).toEqual(['default'])
    expect(page.default).toBeTypeOf('function')
    expect(page.default.length).toBe(0)
  })

  it('SSR 零异常、零 React 告警，最外层是 1680px 容器', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const html = render()
    expect(error).not.toHaveBeenCalled()
    expect(html).toMatch(/^<div class="[^"]*max-w-\[1680px\][^"]*"/)
    expect(html).toContain('tabular-nums')
  })
})

describe('FIN-17 首屏内容', () => {
  const html = render()
  const text = textOf(html)

  it.each(['银行对账', '资金总额', '借方合计', '贷方合计', '未平差额', '对账流水', '外币风险敞口', '付款合规审批', '提交复核'])('包含账务文案：%s', word => {
    expect(text).toContain(word)
  })

  it('五个账户的期末余额等于期初加本月流水', () => {
    for (const balance of ['8,563,763.45', '1,500,000.00', '1,412,630.00', '282,580.00', '993,549.50']) expect(text).toContain(balance)
  })

  it('折人民币后的总额、借贷合计与未平差额核算正确', () => {
    for (const amount of ['23,236,297.45', '3,223,746.00', '1,813,093.55', '−58,991.87']) expect(text).toContain(amount)
  })

  it('13 笔流水中 4 笔未平，未平时不能提交复核', () => {
    expect(count(html, /data-row=/g)).toBe(13)
    expect(count(html, /aria-label="定位 /g)).toBe(4)
    expect(text).toContain('还有 4 笔未平')
    const submit = html.match(/<button(?:(?!<\/button>).)*提交复核<\/button>/s)?.[0]
    expect(submit).toMatch(/^<button[^>]* disabled=""/)
  })

  it('状态与币种都可筛选', () => {
    expect(count(html, /aria-pressed="/g)).toBe(4)
    expect(html).toContain('aria-label="按币种筛选"')
    for (const c of ['CNY', 'USD', 'EUR', 'HKD']) expect(html).toContain(`<option value="${c}">`)
  })

  it('行展开按钮的 aria-controls 指向真实存在的详情行', () => {
    expect(count(html, /aria-expanded="true"/g)).toBe(1)
    const id = html.match(/aria-controls="([^"]+)"/)?.[1]
    expect(id).toBeTruthy()
    expect(html).toContain(`<tr id="${id}"`)
    expect(text).toContain('补记手续费')
  })

  it('收款账号变更的付款在核实前不能批准', () => {
    expect(text).toContain('已回拨预留电话，核实新账号')
    const approve = html.match(/<button[^>]*>批准<\/button>/g) ?? []
    expect(approve).toHaveLength(3)
    expect(approve.filter(b => / disabled=""/.test(b))).toHaveLength(1)
  })
})

describe('FIN-17 源码只用语义 Token', () => {
  it('没有裸色：十六进制、色彩函数、原生调色板类', () => {
    expect(source).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(source).not.toMatch(/\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color-mix)\(/i)
    expect(source).not.toMatch(/-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/)
    expect(source).not.toMatch(/\b(?:bg|text|border|ring|fill|stroke)-(?:white|black)\b/)
  })

  it('除契约容器外没有任意值，也没有内联 style 与 dark: 改色', () => {
    expect(source.match(/[\w-]+-\[[^\]\s]+\]/g)).toEqual(['max-w-[1680px]'])
    expect(source).not.toMatch(/\bstyle=/)
    expect(source).not.toMatch(/\bdark:/)
  })

  it('过渡动画响应 prefers-reduced-motion，且没有循环动画', () => {
    for (const line of source.split('\n').filter(l => /\btransition-/.test(l))) expect(line).toContain('motion-reduce:transition-none')
    expect(source).not.toMatch(/\banimate-/)
  })
})
