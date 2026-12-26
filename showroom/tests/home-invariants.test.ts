// TASK-048：Home.tsx 防漂移门禁回归——0 错误 0 警告，且替换后的层次、图标与无障碍属性保持不变
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { Home } from '../src/home/Home'
import { catalog } from '../src/lib/catalog'
import { defaultState, type AppState } from '../src/lib/url'
import type { Actions } from '../src/shell/state'

interface Item { rule: string; line: number; message: string }
interface Report {
  ok: boolean
  summary: { errors: number; warnings: number; filesScanned: number }
  violations: Item[]
  warnings: Item[]
  exemptions: unknown[]
}

const FILE = 'showroom/src/home/Home.tsx'
const root = resolve(import.meta.dirname, '..', '..')
const source = readFileSync(resolve(root, FILE), 'utf8')

/** 门禁失败时退出码为 1，但 stdout 仍是完整 JSON：取回报告，让断言直接显示违规明细 */
function verifyHome(): Report {
  const args = [resolve(root, 'scripts/verify-invariants.mjs'), '--target', root, '--files', FILE, '--json']
  try {
    return JSON.parse(execFileSync(process.execPath, args, { encoding: 'utf8' }))
  } catch (e) {
    const { stdout } = e as { stdout?: string }
    if (!stdout) throw e
    return JSON.parse(stdout)
  }
}

const actions = new Proxy({}, { get: () => vi.fn() }) as unknown as Actions
const render = (mobile = false, over: Partial<AppState> = {}) => renderToStaticMarkup(createElement(Home, {
  state: { ...defaultState(), ...over }, actions, recipe: [], setRecipe: () => {}, violation: undefined, mobile,
  exportOpen: false, setExportOpen: () => {}
}))

describe('Home.tsx 防漂移门禁（TASK-048）', () => {
  const report = verifyHome()

  it('errors === 0', () => {
    expect(report.violations).toEqual([])
    expect(report.summary.errors).toBe(0)
    expect(report.ok).toBe(true)
  })

  it('warnings === 0', () => {
    expect(report.warnings).toEqual([])
    expect(report.summary.warnings).toBe(0)
  })

  it('文件确实被扫描，且不依赖任何特效豁免', () => {
    expect(report.summary.filesScanned).toBe(1)
    expect(report.exemptions).toEqual([])
  })

  it('字号、圆角、间距、高度不含任意值，也不直接引用 --lv-radius', () => {
    expect(source).not.toMatch(/(?<![\w-])(?:text|rounded|gap|h)-\[/)
    expect(source).not.toContain('--lv-radius')
  })
})

describe('Home 渲染结果不回退（TASK-048）', () => {
  const html = render()

  it('每张预设卡的「专属样板」按钮保留 aria-label，箭头改为对读屏隐藏的 lucide 图标', () => {
    const buttons = html.match(/<button[^>]*aria-label="[^"]* 专属样板"[^>]*>.*?<\/button>/g) ?? []
    expect(buttons).toHaveLength(catalog.presets.length)
    for (const b of buttons) {
      expect(b).toMatch(/>专属样板<svg[^>]*lucide-arrow-up-right/)
      expect(b).toMatch(/<svg[^>]*aria-hidden="true"/)
    }
    expect(html).not.toContain('↗')
  })

  const withDims = (dims: Record<string, string>, mobile = false) => {
    const base = defaultState()
    return render(mobile, { look: { ...base.look, dims: { ...base.look.dims, ...dims } } })
  }

  it('两个分区标题字阶一致：紧凑密度升一档，宽松密度与 display-grotesk 降一档', () => {
    const small = 'text-xl md:text-2xl xl:text-3xl'
    const cases: [string, string, string][] = [
      ['compact', 'neutral-sans', 'text-2xl md:text-3xl xl:text-4xl'],
      ['comfortable', 'neutral-sans', 'text-2xl xl:text-3xl'],
      ['spacious', 'neutral-sans', small],
      ['compact', 'display-grotesk', small]
    ]
    for (const [density, typography, size] of cases) {
      const out = withDims({ density, typography })
      for (const id of ['themes-h', 'terms-h']) expect(out).toContain(`<h2 id="${id}" class="lv-h sr-h leading-tight ${size}"`)
    }
  })

  it('宽松密度下手机品牌字降一档，不挤压主题徽标', () => {
    const brand = (density: string) => withDims({ density }, true).match(/class="(lv-nav-brand[^"]*)"/)?.[1]
    expect(brand('spacious')).toContain('max-md:text-sm')
    expect(brand('compact')).not.toContain('max-md:text-sm')
  })

  it('预设卡内按钮的间距与外层卡片逐档一致（替代 gap-[inherit]）', () => {
    expect(html.match(/class="lv-card lv-lite lv-preset[^"]* gap-2\.5 [^"]*xl:gap-3 /g)).toHaveLength(catalog.presets.length)
    expect(html.match(/class="flex flex-1 flex-col gap-2\.5 xl:gap-3 text-left/g)).toHaveLength(catalog.presets.length)
  })

  it('桌面与手机两种导航都保留品牌按钮和主题色条', () => {
    for (const out of [html, render(true)]) {
      expect(out).toMatch(/<button[^>]*class="lv-nav-brand[^"]*text-base[^"]*"[^>]*>UI Design Hub<\/button>/)
      expect(out).toMatch(/class="[^"]*h-4\.5 w-7/)
    }
  })
})
