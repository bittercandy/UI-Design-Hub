import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createElement, type ComponentProps, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { AXES, AXIS_CN, AXIS_LABEL, catalog, lookOf, option, type Preset } from '../src/lib/catalog'
import { defaultState, type AppState } from '../src/lib/url'
import {
  adjacentPreset, CliButton, DimensionTags, presetStepOf, ShowcaseShell, SignatureView, starterCommand
} from '../src/shell/SignatureView'
import type { Actions } from '../src/shell/state'

const root = resolve(import.meta.dirname, '../..')
const FILE = 'showroom/src/shell/SignatureView.tsx'
const { presets } = catalog
const first = presets[0]
const last = presets[presets.length - 1]

const actions = { patch: vi.fn(), stepPreset: vi.fn(), selectPreset: vi.fn(), toggleMode: vi.fn() } as unknown as Actions
const stateOf = (preset: Preset): AppState => ({ ...defaultState(), view: 'signature', look: lookOf(preset), mode: preset.defaultMode })
const render = (preset: Preset) => renderToStaticMarkup(createElement(SignatureView, { state: stateOf(preset), actions }))

type Shell = ComponentProps<typeof ShowcaseShell>
/** 取出交给壳层的检查器内容并单独渲染（检查器默认收起，SSR 首屏不含） */
function renderInspector(preset: Preset) {
  function Probe() {
    const tree = SignatureView({ state: stateOf(preset), actions }) as ReactElement<{ children: [ReactElement<Shell>, unknown] }>
    return tree.props.children[0].props.inspector
  }
  return renderToStaticMarkup(createElement(Probe))
}

function press(key: string, options: Record<string, unknown> = {}) {
  return presetStepOf({ key, target: null, ...options } as unknown as KeyboardEvent)
}
const inside = (selector: string) => ({
  closest: (css: string) => (css.split(/,\s*/).includes(selector) ? {} : null)
})

describe('4D 维度标签条', () => {
  it('每套预设都按 Palette / Surface / Density / Typography 顺序展示语义名与 ID', () => {
    for (const preset of presets) {
      const html = renderToStaticMarkup(createElement(DimensionTags, { dims: preset.dims }))
      expect([...html.matchAll(/data-axis="(\w+)"/g)].map(m => m[1])).toEqual([...AXES])
      for (const axis of AXES) {
        expect(html).toContain(`${AXIS_CN[axis]} ${AXIS_LABEL[axis]}</dt>`)
        expect(html).toContain(option(axis, preset.dims[axis])!.name)
        expect(html).toContain(`>${preset.dims[axis]}</code>`)
      }
    }
  })

  it('顶栏紧凑版只显示语义名，维度名留给读屏，窄屏隐藏', () => {
    const html = renderToStaticMarkup(createElement(DimensionTags, { dims: first.dims, compact: true }))
    expect(html).toMatch(/<dl aria-label="四维风格标签" class="hidden [^"]*2xl:flex"/)
    expect(html.match(/<dt class="sr-only">/g)).toHaveLength(AXES.length)
    expect(html).not.toContain('<code')
  })

  it('未登记的维度值回退显示原始 ID，不抛错', () => {
    const html = renderToStaticMarkup(createElement(DimensionTags, { dims: { ...first.dims, palette: 'not-registered' } }))
    expect(html).toContain('not-registered')
  })

  it('专属页顶栏与检查器都带标签条', () => {
    expect(render(last)).toContain('aria-label="四维风格标签"')
    const inspector = renderInspector(last)
    for (const axis of AXES) expect(inspector).toContain(option(axis, last.dims[axis])!.name)
  })
})

describe('CLI Starter 命令', () => {
  it('每套预设都生成带 --starter 的导出命令', () => {
    for (const preset of presets) {
      expect(starterCommand(lookOf(preset), preset.defaultMode))
        .toBe(`node scripts/hub.mjs export --preset ${preset.id} --out ./ui-kit --starter`)
    }
  })

  it('维度或明暗偏离预设时追加覆盖参数，与画面保持一致', () => {
    const surface = catalog.dimensions.surface.find(o => o.id !== first.dims.surface)!.id
    const mode = first.defaultMode === 'dark' ? 'light' : 'dark'
    const look = { base: first.id, dims: { ...first.dims, surface } }
    expect(starterCommand(look, mode))
      .toBe(`node scripts/hub.mjs export --preset ${first.id} --surface ${surface} --mode ${mode} --out ./ui-kit --starter`)
  })

  it('命令可被真实 hub.mjs 执行并产出 starter.html', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'signature-cli-'))
    try {
      const [, script, ...args] = starterCommand(lookOf(first), first.defaultMode).split(' ')
      execFileSync(process.execPath, [join(root, script), ...args], { cwd })
      expect(existsSync(join(cwd, 'ui-kit/starter.html'))).toBe(true)
      expect(JSON.parse(readFileSync(join(cwd, 'ui-kit/hub-lock.json'), 'utf8')).preset).toBe(first.id)
    } finally {
      rmSync(cwd, { recursive: true, force: true })
    }
  })

  it('顶栏提供复制按钮，检查器同时展示完整命令', () => {
    const command = starterCommand(lookOf(last), last.defaultMode)
    expect(render(last)).toMatch(new RegExp(`<button [^>]*aria-label="复制 CLI 命令" title="${command}"`))
    const inspector = renderInspector(last)
    expect(inspector).toContain(`<code>${command}</code>`)
    expect(inspector).toContain('aria-label="复制 CLI 命令"')
  })

  it.each([['idle', '复制 CLI 命令', ''], ['done', '已复制', '已复制'], ['failed', '复制失败', '复制失败']] as const)(
    '%s 状态的按钮文案与 aria-live 播报一致', (status, label, live) => {
      const html = renderToStaticMarkup(createElement(CliButton, { command: 'cmd', status, onCopy: vi.fn() }))
      expect(html).toContain(`data-status="${status}"`)
      expect(html).toContain(`<span>${label}</span>`)
      expect(html).toContain(`<span role="status" aria-live="polite" class="sr-only">${live}</span>`)
    })
})

describe('上一套 / 下一套循环', () => {
  it('首尾相接，数量取自 catalog.presets', () => {
    expect(adjacentPreset(first.id, -1)).toBe(last)
    expect(adjacentPreset(last.id, 1)).toBe(first)
    let id = first.id
    const seen = presets.map(() => (id = adjacentPreset(id, 1).id))
    expect(new Set(seen).size).toBe(presets.length)
    expect(id).toBe(first.id)
  })

  it.each([1, 2, 5, 31])('清单为 %i 套时同样循环，跨多圈也不越界', size => {
    const list = Array.from({ length: size }, (_, i) => ({ ...first, id: 'X-' + i }))
    expect(adjacentPreset('X-0', -1, list).id).toBe('X-' + (size - 1))
    expect(adjacentPreset('X-' + (size - 1), 1, list).id).toBe('X-0')
    expect(adjacentPreset('X-0', -(size * 2 + 1), list).id).toBe('X-' + (size - 1))
  })

  it('检查器写明相邻两套的名称与按键', () => {
    const html = renderInspector(first)
    for (const target of [last, adjacentPreset(first.id, 1)]) expect(html).toContain(`${target.id} ${target.name}`)
    expect(html).toMatch(/<kbd[^>]*>\[<\/kbd>/)
    expect(html).toMatch(/<kbd[^>]*>\]<\/kbd>/)
  })

  it('顶栏前后按钮声明 aria-keyshortcuts', () => {
    const html = render(first)
    expect(html).toContain('aria-label="上一项" aria-keyshortcuts="[ Alt+ArrowLeft"')
    expect(html).toContain('aria-label="下一项" aria-keyshortcuts="] Alt+ArrowRight"')
  })
})

describe('快捷键', () => {
  it.each([['[', false, -1], [']', false, 1], ['ArrowLeft', true, -1], ['ArrowRight', true, 1]] as const)(
    '%s（alt=%s）→ %i', (key, altKey, delta) => {
      expect(press(key, { altKey })).toBe(delta)
    })

  it('不带 Alt 的方向键留给 App 既有快捷键，避免一次跳两套', () => {
    expect(press('ArrowLeft')).toBe(0)
    expect(press('ArrowRight')).toBe(0)
  })

  it.each(['input', 'textarea', 'select', '[contenteditable="true"]', '[aria-modal="true"]'])('焦点在 %s 内不触发', selector => {
    expect(press('[', { target: inside(selector) })).toBe(0)
    expect(press('ArrowRight', { altKey: true, target: inside(selector) })).toBe(0)
  })

  it('继承而来的可编辑区域不触发，普通按钮上照常触发', () => {
    expect(press(']', { target: { isContentEditable: true } })).toBe(0)
    expect(press(']', { target: inside('button') })).toBe(1)
  })

  it.each(['ctrlKey', 'metaKey', 'isComposing', 'defaultPrevented'])('%s 时忽略', flag => {
    expect(press('[', { [flag]: true })).toBe(0)
    expect(press('ArrowLeft', { altKey: true, [flag]: true })).toBe(0)
  })
})

describe('SignatureView.tsx 门禁', () => {
  it('verify-invariants 为 0 errors / 0 warnings', () => {
    const out = execFileSync(process.execPath,
      [join(root, 'scripts/verify-invariants.mjs'), '--target', root, '--files', FILE], { encoding: 'utf8' })
    expect(out).toMatch(/PASS · errors=0 warnings=0 files=1/)
  })

  it('不写死预设数量，过渡尊重减弱动态效果', () => {
    const source = readFileSync(join(root, FILE), 'utf8')
    expect(source).not.toMatch(/\b(?:18|20)\s*套|presets\.length\s*[=!]==?\s*\d/)
    for (const line of source.split('\n').filter(l => /\btransition-|\banimate-/.test(l))) {
      expect(line).toContain('motion-reduce:')
    }
  })
})
