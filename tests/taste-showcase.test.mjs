import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { contrast, loadHub, themeVars } from '../scripts/hub.mjs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const html = read('design/taste-showcase.html')
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1]
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
const hub = loadHub()
const contracts = JSON.parse(read('registry/taste-contracts.json'))
const scenes = [
  ['PRO-02', 'B2B SaaS 控制台', 'gateway', '18,420'],
  ['EDIT-16', '长文编辑落地页', '末班渡船靠岸前', '码头的钟'],
  ['FIN-17', '金融资产工作台', '86,420.00', '180.00'],
  ['MED-20', '医疗健康工具页', '青霉素', '夜间咳嗽持续 3 天'],
]
const panels = [...html.matchAll(/<section ([^>]+)>([\s\S]*?)<\/section>/g)]
const tabs = [...html.matchAll(/<button (role="tab"[^>]*)>([\s\S]*?)<\/button>/g)]
const modes = [...html.matchAll(/<button (data-mode="([^"]+)"[^>]*)>/g)]

test('离线单文件，无远程或相邻文件依赖', () => {
  assert.match(html, /^<!doctype html>/i)
  assert.doesNotMatch(html, /https?:|@import|url\s*\(|\b(?:src|href|srcset)\s*=|<link\b/i)
  assert.doesNotMatch(script, /\b(?:import|fetch|require|XMLHttpRequest|WebSocket)\b/)
  assert.equal(panels.length, 4)
  assert.equal(tabs.length, 4)
  assert.deepEqual(modes.map(m => m[2]), ['split', 'before', 'after'])
  assert.match(html, /<body data-view="split">/)
  assert.match(css, /\[data-view="before"\] \.after,\s*\[data-view="after"\] \.before\s*\{\s*display: none/)
})

test('焦点环、减弱动态和窄屏布局', () => {
  assert.match(css, /:focus-visible\s*\{[^}]*outline: [2-9]px solid var\(--ring\)/)
  assert.match(css, /@media\s*\(prefers-reduced-motion: reduce\)[^}]*transition: none[^}]*animation: none/)
  assert.match(css, /@media\s*\(max-width: \d+px\)[\s\S]*?\.stage[^{]*\{\s*grid-template-columns: minmax\(0,1fr\)/)
  assert.match(css, /font-family: var\(--typo-numeric\);\s*font-variant-numeric: tabular-nums/)
  assert.match(css, /\.ledger [^{]*\{[^}]*text-align: right/)
})

for (const [i, [id, name, ...anchors]] of scenes.entries()) {
  test(id + ' · 业务内容、五项诊断和四行定调', () => {
    const [, attributes, panel] = panels[i]
    assert.ok(tabs[i][1].includes('aria-controls="scene-' + (i + 1) + '"'))
    assert.ok(tabs[i][2].includes(name))
    assert.ok(attributes.includes('id="scene-' + (i + 1) + '"'))
    assert.ok(attributes.includes('aria-labelledby="tab-' + (i + 1) + '"'))
    assert.equal(attributes.includes('hidden'), i !== 0)
    const before = panel.match(/<figure class="before">([\s\S]*?)<\/figure>/)[1]
    const after = panel.match(/<figure class="after">([\s\S]*?)<\/figure>/)[1]
    for (const text of anchors) assert.ok(before.includes(text) && after.includes(text), text)
    assert.ok(after.includes('data-preset="' + id + '"'))
    assert.ok(before.match(/class="action"/g).length >= 2)
    assert.equal(after.match(/class="action"/g)?.length ?? 0, id === 'EDIT-16' ? 0 : 1)
    const issues = [...panel.matchAll(/<li><code>(AP-\d+)<\/code>[^<]+<\/li>/g)]
    assert.deepEqual(issues.map(m => m[1]), contracts.globalAntiPatterns.slice(0, 5).map(p => p.id))
    const brief = panel.match(/<ol>([\s\S]*?)<\/ol>/)[1]
    assert.deepEqual([...brief.matchAll(/<li><b>(.+?)<\/b>[^<]+<\/li>/g)].map(m => m[1]),
      ['配色', '层级', '重心', '取舍'])
    assert.ok(brief.includes(contracts.presets[id].densityRhythm.singleScreenFocus))
  })

  test(id + ' · 默认模式逐项核对语义 Token、诊断值和对比度', () => {
    const preset = hub.catalog.presets.find(p => p.id === id)
    const expected = themeVars(hub, preset.dims, preset.defaultMode)
    const scope = css.split('[data-preset="' + id + '"] {')[1].split('}')[0]
    const vars = Object.fromEntries([...scope.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(m => m.slice(1)))
    for (const key of ['--background', '--foreground', '--primary', '--primary-foreground',
      '--border', '--surface-border-width', '--typo-body', '--typo-heading', '--typo-numeric',
      '--density-text-base', '--density-leading', '--density-unit', '--radius']) {
      assert.ok(vars[key] && css.includes('var(' + key + ')'), key)
    }
    for (const [key, value] of Object.entries(vars)) assert.equal(value, expected[key], key)
    const changes = [...panels[i][2].matchAll(/<code>(--[\w-]+)<\/code><span>[^<]+ → <output>([^<]+)<\/output>/g)]
    assert.equal(new Set(changes.map(m => m[1])).size, 5)
    for (const [, key, value] of changes) assert.equal(value, vars[key], key)
    const color = key => vars[key].match(/[\d.]+/g).map(Number)
    const min = contracts.presets[id].typeAndContrastAnchors.minContrastAA
    for (const key of ['--foreground', '--muted-foreground', '--primary']) {
      assert.ok(contrast(color(key), color('--background')) >= min, key)
    }
    assert.ok(contrast(color('--primary-foreground'), color('--primary')) >= min)
  })
}

// 内存执行页面原脚本，只模拟它所使用的 DOM 接口。
function mount() {
  class Element {
    listeners = new Map()
    constructor(source = '') {
      this.attrs = Object.fromEntries([...source.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => m.slice(1)))
      this.dataset = { mode: this.attrs['data-mode'] }
      this.hidden = source.includes('hidden')
    }
    getAttribute(name) { return this.attrs[name] ?? null }
    setAttribute(name, value) { this.attrs[name] = value }
    removeAttribute(name) { delete this.attrs[name] }
    addEventListener(type, listener) {
      if (!this.listeners.has(type)) this.listeners.set(type, [])
      this.listeners.get(type).push(listener)
    }
    emit(type, fields = {}) {
      const event = { currentTarget: this, preventDefault() { this.defaultPrevented = true }, ...fields }
      for (const listener of this.listeners.get(type) ?? []) listener(event)
      return event
    }
    focus() { this.emit('focus') }
  }
  const buttons = tabs.map(m => new Element(m[1]))
  const views = modes.map(m => new Element(m[1]))
  const sections = panels.map(m => new Element(m[1]))
  const document = new Element()
  document.body = { dataset: { view: 'split' } }
  document.querySelector = () => ({ querySelectorAll: () => buttons })
  document.querySelectorAll = () => views
  document.getElementById = id => id === 'announcement' ? {} : sections.find(s => s.attrs.id === id)
  runInNewContext(script, { document }, { timeout: 1000 })
  function check(index, mode) {
    assert.equal(document.body.dataset.view, mode)
    assert.deepEqual(views.filter(v => v.attrs['aria-pressed'] === 'true').map(v => v.dataset.mode), [mode])
    assert.deepEqual(sections.filter(s => !s.hidden), [sections[index]])
    assert.deepEqual(buttons.filter(b => b.attrs['aria-selected'] === 'true'), [buttons[index]])
    assert.deepEqual(buttons.filter(b => b.attrs.tabindex === '0'), [buttons[index]])
  }
  return { buttons, views, check, key: (key, options) => document.emit('keydown', { key, ...options }) }
}

test('点击、1–4、方向键及 Home / End 保持焦点、场景和单屏状态一致', () => {
  const { buttons, views, key, check } = mount()
  check(0, 'split')
  buttons[2].emit('click')
  check(2, 'split')
  views[1].emit('click')
  for (const i of [3, 1, 2, 0]) {
    key(String(i + 1))
    check(i, 'before')
  }
  buttons[0].emit('keydown', { key: 'ArrowLeft' })
  check(3, 'before')
  buttons[3].emit('keydown', { key: 'Home' })
  check(0, 'before')
  buttons[0].emit('keydown', { key: 'End' })
  check(3, 'before')
})

test('Space 从并排进入单屏并交替切换，忽略长按、组合键及输入法', () => {
  const { views, key, check } = mount()
  assert.ok(key(' ').defaultPrevented)
  check(0, 'after')
  key(' ', { repeat: true })
  key(' ', { isComposing: true })
  key('2', { metaKey: true })
  check(0, 'after')
  key(' ', { code: 'Space' })
  check(0, 'before')
  views[2].emit('click')
  check(0, 'after')
  views[0].emit('click')
  check(0, 'split')
})
