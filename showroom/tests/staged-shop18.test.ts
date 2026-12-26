import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import Shop18, { bagReducer, PRODUCTS, summarize, toLine, type BagLine } from '../src/signatures/SHOP-18'

const root = resolve(import.meta.dirname, '..', '..')
const file = 'showroom/src/signatures/SHOP-18.tsx'
const source = readFileSync(resolve(root, file), 'utf8')
const html = renderToString(createElement(Shop18))
const vase = PRODUCTS.find(p => p.id === 'vase')!
const candle = PRODUCTS.find(p => p.id === 'candle')!

describe('SHOP-18 签名页 · 契约', () => {
  it('默认导出无参函数组件，且已转正、暂存目录不再保留 SHOP-18', () => {
    expect(Shop18).toBeTypeOf('function')
    expect(Shop18.length).toBe(0)
    expect(existsSync(resolve(root, file))).toBe(true)
    expect(existsSync(resolve(root, 'showroom/src/signatures/staged/SHOP-18.tsx'))).toBe(false)
  })

  it('SSR 零异常，最外层为 max-w-[1680px] 容器', () => {
    expect(() => renderToString(createElement(Shop18))).not.toThrow()
    expect(html).toMatch(/^<div class="[^"]*max-w-\[1680px\]/)
    expect(html).not.toMatch(/NaN|\[object Object\]|undefined|lorem ipsum/i)
  })

  it.each(['慢火', '手作器物', '主推橱窗', '当季陈列', '材质', '尺寸', '加入购物袋', '购物袋', '小计', '合计', '收藏', ...PRODUCTS.map(p => p.name)])(
    '包含核心零售文案「%s」', text => { expect(html).toContain(text) })

  it('规格、筛选、视角与购物袋使用可访问的原生语义', () => {
    expect(html.match(/type="radio"/g)).toHaveLength(vase.materials.length + vase.sizes.length)
    expect(html).toMatch(/<dialog[^>]*aria-labelledby=/)
    expect(html).toContain('aria-label="按材料筛选"')
    expect(html).toContain('aria-label="单品视角"')
    expect(html.match(/<h1/g)).toHaveLength(1)
  })
})

describe('SHOP-18 签名页 · 视觉红线', () => {
  it('无图片标签与外链资源', () => {
    expect(html).not.toMatch(/<(?:img|image|picture|video|iframe|link)\b/i)
    // 图标组件输出的 SVG 命名空间声明不是网络请求，仅剔除这一个固定字符串
    const markup = html.replaceAll('xmlns="http://www.w3.org/2000/svg"', '')
    expect(markup + source).not.toMatch(/https?:|["'(]\/\/|url\(\s*["']?(?!["'#\s])/i)
  })

  it('0 硬编码裸色，任意值 Tailwind 仅限契约要求的容器宽度', () => {
    expect(source).not.toMatch(/(?<![\w&])#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/i)
    expect(source).not.toMatch(/\b(?:fill|stroke)="(?!currentColor|none)[^"]+"/)
    expect(source).not.toMatch(/\bdark:/)
    expect(source.match(/[\w-]+-\[[^\]\s]+\]/g)).toEqual(['max-w-[1680px]'])
  })

  it('通过仓库防漂移门禁，0 错误 0 警告', () => {
    const out = execFileSync(process.execPath, ['scripts/verify-invariants.mjs', '--target', '.', '--files', file], { cwd: root, encoding: 'utf8' })
    expect(out).toContain('PASS · errors=0 warnings=0 files=1')
  })

  it('位移动画均声明 motion-reduce 退路', () => {
    const moving = source.split('\n').filter(l => /transition-transform|animate-/.test(l))
    expect(moving.length).toBeGreaterThan(0)
    for (const l of moving) expect(l).toContain('motion-reduce:transition-none')
  })
})

describe('SHOP-18 签名页 · 购物袋逻辑', () => {
  const add = (bag: BagLine[], line: BagLine) => bagReducer(bag, { type: 'add', line })

  it('同规格合并数量，不同材质或尺寸各占一行', () => {
    let bag = add([], toLine(vase, '青釉炻器', '中', 1))
    bag = add(bag, toLine(vase, '青釉炻器', '中', 2))
    expect(bag.map(l => l.qty)).toEqual([3])
    bag = add(bag, toLine(vase, '赤陶素烧', '中', 1))
    bag = add(bag, toLine(vase, '青釉炻器', '大', 1))
    expect(bag).toHaveLength(3)
    expect(summarize(bag)).toMatchObject({ count: 5, subtotal: 680 * 3 + 680 + 980 })
  })

  it('数量限制在 1 到库存之间', () => {
    let bag = add([], toLine(candle, '黄铜', '矮', 99))
    expect(bag[0].qty).toBe(candle.stock)
    bag = add(bag, toLine(candle, '黄铜', '矮', 1))
    expect(bag[0].qty).toBe(candle.stock)
    bag = bagReducer(bag, { type: 'qty', key: bag[0].key, qty: 0 })
    expect(bag[0].qty).toBe(1)
  })

  it('改数量与移除后，小计、运费、合计同步变化', () => {
    let bag = add([], toLine(candle, '黄铜', '矮', 1))
    expect(summarize(bag)).toEqual({ count: 1, subtotal: 380, shipping: 18, total: 398, untilFree: 420 })
    bag = bagReducer(bag, { type: 'qty', key: bag[0].key, qty: 2 })
    expect(summarize(bag)).toEqual({ count: 2, subtotal: 760, shipping: 18, total: 778, untilFree: 40 })
    bag = add(bag, toLine(vase, '青釉炻器', '小', 1))
    expect(summarize(bag)).toMatchObject({ subtotal: 1220, shipping: 0, total: 1220, untilFree: 0 })
    for (const l of bag) bag = bagReducer(bag, { type: 'remove', key: l.key })
    expect(summarize(bag)).toMatchObject({ count: 0, subtotal: 0, shipping: 0, total: 0 })
  })

  it('首屏小计与初始购物袋一致', () => {
    expect(html).toMatch(/小计<\/dt><dd[^>]*>¥380</)
    expect(html).toMatch(/合计<\/dt><dd[^>]*>¥398</)
  })
})
