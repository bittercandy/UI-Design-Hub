// TASK-149：自由主题合成器——与根脚本逐项一致、WCAG 达标、工作台渲染与交互接线、复制与 CLI 命令
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { createElement, isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
// @ts-expect-error 根脚本是纯 ESM，没有类型声明
import { synthesizeTheme as scriptTheme } from '../../scripts/synthesize-theme.mjs'
// @ts-expect-error 同上
import { contrastRatio } from '../../scripts/verify-invariants.mjs'
import {
  buildCliCommand, CHROMAS, DEFAULT_INTENT, DENSITIES, MODES, RADII, SURFACE_TONES, synthesizeTheme, TYPOGRAPHIES,
  type ThemeOptions
} from '../src/lib/synthesize-theme'
import { decodeState, encodeState } from '../src/lib/url'
import ThemeSynthesizerView, {
  ContrastBadges, COPY_ACTIONS, copyOutput, DEFAULT_CONTROLS, ExportActions, formatRatio, HUE_PICKS, INSPIRATIONS,
  randomInspiration, SynthesizerControls, themeOf, wcagLevel, type SynthControls
} from '../src/shell/ThemeSynthesizerView'
import type { Actions } from '../src/shell/state'
import { TopBar } from '../src/shell/TopBar'

const root = resolve(import.meta.dirname, '../..')
afterEach(() => { vi.unstubAllGlobals() })

/** 展开无状态函数组件，收集整棵元素树（node 环境没有 DOM，直接触发元素上的回调） */
function elements(node: ReactNode): ReactElement<Record<string, any>>[] {
  if (Array.isArray(node)) return node.flatMap(elements)
  if (!isValidElement<Record<string, any>>(node)) return []
  const inner = typeof node.type === 'function' ? (node.type as (props: unknown) => ReactNode)(node.props) : node.props.children
  return [node, ...elements(inner)]
}
const render = (initial?: Partial<SynthControls>) => renderToStaticMarkup(createElement(ThemeSynthesizerView, { initial }))
const previewStyle = (html: string) => /class="synth-preview"[^>]*style="([^"]*)"/.exec(html)![1]

describe('合成引擎与根脚本一致', () => {
  const same = (options: ThemeOptions) => expect(synthesizeTheme(options)).toEqual(scriptTheme(options))
  it('色相 × 色度 × 材质 × 模式', () => {
    same({})
    for (const hue of [0, 37.5, 148, 220, 300, 360]) for (const chroma of CHROMAS) for (const surfaceTone of SURFACE_TONES) {
      for (const mode of MODES) same({ hue, chroma, surfaceTone, mode })
    }
  })
  it('密度 × 圆角 × 字体，以及缺省值推导与意图归一化', () => {
    for (const density of DENSITIES) for (const radius of RADII) for (const typography of TYPOGRAPHIES) same({ density, radius, typography })
    same({ mode: 'dark', intent: '  多余   空白\n换行 ' })
    same({ maxShowpiece: 2, density: 'compact' })
  })
  it('非法参数抛出同样的错误', () => {
    const bad = [{ hue: -1 }, { hue: 361 }, { chroma: 'neon' }, { intent: '   ' }, { maxShowpiece: 3 }, { font: 'x' }]
    for (const options of bad as ThemeOptions[]) {
      let message = ''
      try { scriptTheme(options) } catch (error) { message = (error as Error).message }
      expect(message).not.toBe('')
      expect(() => synthesizeTheme(options)).toThrow(message)
    }
  })
})

describe('WCAG 2.1 达标', () => {
  it('滑块可达的每个整数色相，在全部色度与材质下都合成成功，并通过独立实现的对比度复核', () => {
    const failures: string[] = []
    for (let hue = 0; hue <= 360; hue++) for (const chroma of CHROMAS) for (const surfaceTone of SURFACE_TONES) {
      const { tokens, contrastAudit } = synthesizeTheme({ hue, chroma, surfaceTone })
      for (const mode of MODES) for (const row of contrastAudit[mode]) {
        const ratio = contrastRatio(tokens[mode][row.foreground], tokens[mode][row.background])
        if (!(ratio >= row.threshold)) failures.push(`${hue}/${chroma}/${surfaceTone}/${mode} ${row.foreground} ${ratio}`)
      }
    }
    expect(failures).toEqual([])
  })
  it('徽标向下取位并按 7 / 4.5 分级，不虚报', () => {
    expect([formatRatio(12.45), formatRatio(6.999), formatRatio(21)]).toEqual(['12.4:1', '6.9:1', '21.0:1'])
    expect([wcagLevel(7), wcagLevel(6.999), wcagLevel(4.5), wcagLevel(4.49)]).toEqual(['AAA', 'AA', 'AA', '未达标'])
  })
  it('逐对显示当前模式的比值与级别', () => {
    for (const mode of MODES) {
      const theme = synthesizeTheme({ mode })
      const html = renderToStaticMarkup(createElement(ContrastBadges, { theme }))
      expect(html.match(/data-pair=/g)).toHaveLength(theme.contrastAudit[mode].length)
      for (const row of theme.contrastAudit[mode]) {
        expect(html).toContain(`data-pair="${row.foreground}/${row.background}"`)
        expect(html).toContain(`>${formatRatio(row.ratio)}</span><span class="synth-level">${wcagLevel(row.ratio)}<`)
      }
    }
  })
})

describe('工作台渲染', () => {
  it('首屏包含参数栏、预览、徽标、4 行定调与三个复制按钮', () => {
    const html = render()
    for (const text of ['主色相', '色度', '基底材质', '明暗模式', '排版密度', '圆角', '字体气质', '页面意图', '随机灵感', '预约送修', '营业中']) {
      expect(html).toContain(text)
    }
    for (const action of COPY_ACTIONS) expect(html).toContain(action.label)
    expect(themeOf(DEFAULT_CONTROLS).preflightBrief.lines).toHaveLength(4)
    expect(html).toContain(DEFAULT_INTENT)
  })
  it('合成变量只挂在预览容器上，不出现在外壳根节点', () => {
    const html = render()
    const { tokens } = themeOf(DEFAULT_CONTROLS)
    expect(previewStyle(html)).toContain(`--primary:${tokens.light['--primary']}`)
    expect(previewStyle(html)).toContain('color-scheme:light')
    expect(/^<div class="synth"[^>]*>/.exec(html)![0]).not.toContain('style=')
  })
  it('色相、材质、模式、字体改变后预览与定调随之更新', () => {
    const changed: Partial<SynthControls> = { hue: 24, surfaceTone: 'warm-paper', mode: 'dark', typography: 'display-brand', intent: '值班员先看到异常订单' }
    const html = render(changed)
    const { tokens } = themeOf({ ...DEFAULT_CONTROLS, ...changed })
    const style = previewStyle(html)
    for (const name of ['--primary', '--background']) expect(style).toContain(`${name}:${tokens.dark[name]}`)
    expect(style).not.toBe(previewStyle(render()))
    expect(style).toContain('color-scheme:dark')
    expect(html).toContain('text-5xl')
    expect(html).toContain('围绕「值班员先看到异常订单」')
  })
})

describe('控制栏交互接线', () => {
  const mount = (controls: SynthControls = DEFAULT_CONTROLS) => {
    const onChange = vi.fn()
    const all = elements(createElement(SynthesizerControls, { controls, onChange }))
    const find = (match: (props: Record<string, any>) => boolean) => all.find(e => match(e.props))!.props
    return { onChange, find }
  }
  it('滑块与快选色相', () => {
    const { onChange, find } = mount()
    find(p => p.id === 'synth-hue' && p.type === 'range').onChange({ target: { value: '137' } })
    expect(onChange).toHaveBeenLastCalledWith({ hue: 137 })
    for (const pick of HUE_PICKS) {
      find(p => p['aria-label'] === `${pick.label} ${pick.hue}°`).onClick()
      expect(onChange).toHaveBeenLastCalledWith({ hue: pick.hue })
    }
    expect(mount().find(p => p['aria-label'] === '蓝 220°')['aria-pressed']).toBe(true)
  })
  it('材质、字体、色度、模式、密度、圆角与意图', () => {
    const { onChange, find } = mount()
    for (const surfaceTone of SURFACE_TONES) {
      find(p => p.title === surfaceTone && p.className === 'synth-option').onClick()
      expect(onChange).toHaveBeenLastCalledWith({ surfaceTone })
    }
    for (const typography of TYPOGRAPHIES) {
      find(p => p.title === typography && p.className === 'synth-option').onClick()
      expect(onChange).toHaveBeenLastCalledWith({ typography })
    }
    const segments = [['色度', 'chroma', 'vivid'], ['明暗模式', 'mode', 'dark'], ['排版密度', 'density', 'compact'], ['圆角', 'radius', 'sharp']]
    for (const [label, key, value] of segments) {
      find(p => p.label === label && Array.isArray(p.options)).onChange(value)
      expect(onChange).toHaveBeenLastCalledWith({ [key]: value })
    }
    find(p => p.id === 'synth-intent').onChange({ target: { value: '让访客预约' } })
    expect(onChange).toHaveBeenLastCalledWith({ intent: '让访客预约' })
  })
  it('随机灵感给出合法组合，保留模式与手写意图', () => {
    let seed = 0
    const random = () => (seed = (seed + 0.137) % 1)
    let current: SynthControls = { ...DEFAULT_CONTROLS, mode: 'dark' }
    for (let i = 0; i < 40; i++) {
      current = randomInspiration(current, random)
      expect(() => themeOf(current)).not.toThrow()
      expect(current.mode).toBe('dark')
      expect(INSPIRATIONS).toContain(current.intent)
    }
    expect(randomInspiration({ ...current, intent: '我自己写的意图' }, random).intent).toBe('我自己写的意图')
    const { onChange, find } = mount()
    find(p => p.className === 'synth-action').onClick()
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ mode: 'light', hue: expect.any(Number) }))
  })
})

describe('复制', () => {
  const theme = synthesizeTheme({ hue: 148 })
  it('三个按钮分别写入 tokens.css、4 行定调与 CLI 命令', async () => {
    const writeText = vi.fn(async (_text: string) => {})
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const expected = { css: theme.tokensCss, brief: theme.preflightBrief.markdown, cli: buildCliCommand(theme.options) }
    const onCopy = vi.fn()
    const buttons = elements(createElement(ExportActions, { theme, status: null, onCopy })).filter(e => e.type === 'button')
    expect(buttons).toHaveLength(3)
    for (const button of buttons) button.props.onClick()
    expect(onCopy.mock.calls.map(c => c[0])).toEqual(['css', 'brief', 'cli'])
    for (const id of ['css', 'brief', 'cli'] as const) {
      await expect(copyOutput(id, theme)).resolves.toEqual({ id, text: expected[id], ok: true })
      expect(writeText).toHaveBeenLastCalledWith(expected[id])
    }
  })
  it('成功与失败都有反馈，参数变化后旧反馈消失', () => {
    const html = (ok: boolean, text = theme.tokensCss) =>
      renderToStaticMarkup(createElement(ExportActions, { theme, status: { id: 'css', text, ok }, onCopy: () => {} }))
    expect(html(true)).toContain('已复制')
    expect(html(false)).toContain('复制失败，请重试')
    expect(html(true, synthesizeTheme({ hue: 24 }).tokensCss)).not.toContain('已复制')
  })
})

describe('CLI 命令', () => {
  const run = (command: string) => execFileSync('sh', ['-c', command.replace(/^node /, `'${process.execPath}' `)], { cwd: root, encoding: 'utf8' })
  it('在仓库根目录执行可复现同一份 tokens.css 与 4 行定调', () => {
    const theme = synthesizeTheme({
      hue: 336, chroma: 'vivid', mode: 'dark', surfaceTone: 'deep-navy', density: 'spacious', radius: 'soft',
      typography: 'editorial-serif', intent: `-先看 "今天" 的 $HOME \`单\` it's 重点`
    })
    const command = buildCliCommand(theme.options)
    expect(run(command)).toBe(theme.tokensCss)
    expect(run(command.replace(/ --css$/, ''))).toBe(theme.preflightBrief.markdown + '\n')
  })
})

describe('路由与顶栏入口', () => {
  const actions = new Proxy({}, { get: () => vi.fn() }) as Actions
  const bar = (query: string, used: Actions = actions) =>
    createElement(TopBar, { state: decodeState(query), actions: used, panelOpen: true, onTogglePanel: () => {} })
  it('?view=synthesizer 可直达并原样保留', () => {
    const state = decodeState('?view=synthesizer')
    expect(state.view).toBe('synthesizer')
    expect(encodeState(state)).toContain('view=synthesizer')
  })
  it('其他视图的顶栏带「自由合成」入口，原有控件不变', () => {
    const html = renderToStaticMarkup(bar('?view=samples'))
    for (const text of ['自由合成', '样板页', '视口宽度', '深浅色', '上一套预设', '对比', '盲选', '实验室', '导出']) expect(html).toContain(text)
    expect(html).not.toContain('自由主题合成器</h1>')
  })
  it('合成视图内隐藏不起作用的预设与样板页控件', () => {
    const html = renderToStaticMarkup(bar('?view=synthesizer'))
    expect(html).toContain('自由主题合成器</h1>')
    for (const text of ['样板页', '视口宽度', '深浅色', '上一套预设']) expect(html).not.toContain(text)
    expect(/<button[^>]*title="自由主题合成器"[^>]*>/.exec(html)![0]).toContain('aria-pressed="true"')
  })
})
