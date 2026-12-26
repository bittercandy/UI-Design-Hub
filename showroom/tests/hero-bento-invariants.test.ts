import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Hero } from '../src/home/Hero'
import { catalog, type Mode } from '../src/lib/catalog'
import Bento from '../src/samples/Bento'

const root = resolve(import.meta.dirname, '..', '..')
const preset = catalog.presets[0]
const noop = () => {}

function renderHero(mode: Mode) {
  return renderToStaticMarkup(createElement(Hero, {
    titleFx: null, enterKey: 'none', flip: false, countKey: 0, aiKey: 0, skeleton: false,
    dims: preset.dims, mode, hover: true, presetName: preset.name,
    onMode: noop, onDensity: noop, onHover: noop, onWall: noop, onExport: noop, onLightbox: noop
  }))
}

describe('TASK-047 · M2 视觉不变量', () => {
  it.each(['showroom/src/home/Hero.tsx', 'showroom/src/samples/Bento.tsx'])('%s 单文件扫描无错误和警告', file => {
    const out = execFileSync(process.execPath, [
      'scripts/verify-invariants.mjs', '--target', '.', '--files', file, '--json'
    ], { cwd: root, encoding: 'utf8' })
    expect(JSON.parse(out).summary).toMatchObject({ filesScanned: 1, errors: 0, warnings: 0 })
  })
})

describe('Hero SSR', () => {
  it('保留标题、六张卡片、助手进度和导出入口', () => {
    const html = renderHero('light')
    expect(html).toContain('aria-label="指向一种风格，整页立刻换上它。"')
    expect(html.match(/data-tile="\d+"/g)).toHaveLength(6)
    expect(html).toContain('思考中')
    expect(html).toContain(`读取 ${catalog.presets.length} 套预设`)
    expect(html).toContain('aria-live="polite"')
    expect(html).toContain('导出当前风格')
  })

  it.each(['light', 'dark'] as const)('%s 模式同步色板标签、开关状态与八个 Token 色块', mode => {
    const html = renderHero(mode)
    expect(html).toContain(`${preset.dims.palette} · ${mode}`)
    expect(html).toContain(`role="switch" aria-checked="${mode === 'dark'}" aria-label="切换深浅色"`)
    const swatches = [...html.matchAll(/<span title="var\(--([\w-]+)\)" class="([^"]+)"/g)]
    expect(swatches.map(([, token]) => token)).toEqual([
      'background', 'foreground', 'primary', 'brand', 'chart-1', 'chart-2', 'chart-3', 'chart-5'
    ])
    for (const [, token, classes] of swatches) expect(classes.split(' ')).toContain(`bg-${token}`)
  })
})

describe('Bento SSR', () => {
  it('展示标题、命令入口与趋势图，命令面板默认关闭', () => {
    const html = renderToStaticMarkup(createElement(Bento))
    expect(html).toContain('一套 Token，四维换肤，全端一致')
    expect(html).toContain('打开命令面板')
    expect(html).toContain('aria-label="近 12 周导出次数趋势"')
    expect(html).not.toContain('role="dialog"')
  })

  it('色条依序使用八个图表色，协作头像复用前四个', () => {
    const html = renderToStaticMarkup(createElement(Bento))
    const colors = [...html.matchAll(/<span class="[^"]*\bbg-chart-(\d+)\b[^"]*">([^<]*)<\/span>/g)]
    expect(colors.filter(([, , name]) => !name).map(([, id]) => id)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8'])
    expect(colors.filter(([, , name]) => name).map(([, id, name]) => [id, name])).toEqual([
      ['1', '周'], ['2', '林'], ['3', 'K'], ['4', '许']
    ])
  })
})
