import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { Script } from 'node:vm'
import { BUILTIN_REGISTRY, scanSource, verify } from '../scripts/verify-invariants.mjs'

const root = resolve(import.meta.dirname, '..')
const file = 'design/modern-css-2026-lab.html'
const html = readFileSync(resolve(root, file), 'utf8')
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1]
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
const markup = html.split('<body>')[1].split('<script>')[0]
const marker = '/* === END TOKEN SCOPES === */'
const [tokens, business] = css.split(marker)
const presets = ['PRO-02', 'CRE-09', 'EDIT-16', 'FIN-17', 'GOV-01', 'DATA-11']
const labs = ['anchor', 'scroll', 'color', 'scope', 'transition']
const sections = [...markup.matchAll(/<section\b[^>]*>([\s\S]*?)<\/section>/g)].map(m => m[0])
const attr = (source, name) => [...source.matchAll(new RegExp('\\s' + name + '="([^"]+)"', 'g'))].map(m => m[1])

test('HTML5 单文件、离线资源、唯一 ID、引用完整，内联脚本可编译', () => {
  assert.match(html, /^<!doctype html>\s*<html lang="zh-CN"/i)
  assert.match(html, /<meta charset="utf-8"/i)
  assert.match(html, /<meta name="viewport"/)
  assert.match(html, /<title>[^<]*2026[^<]*CSS[^<]*<\/title>/)
  assert.match(html, /<\/script>\s*<\/body>\s*<\/html>\s*$/)
  assert.equal(html.match(/<script\b[^']*>/g).length, 1)
  assert.equal(html.match(/<main\b/g).length, 1)
  assert.doesNotMatch(html, /https?:|@import|@font-face|url\s*\(|innerHTML|\p{Extended_Pictographic}|\bsrc\s*=|\bfetch\s*\(/iu)
  for (const href of attr(html, 'href')) assert.match(href, /^(?:#.+|data:,)$/)
  const ids = attr(markup, 'id')
  assert.equal(ids.length, new Set(ids).size)
  for (const key of ['for', 'aria-labelledby', 'aria-controls', 'href']) {
    for (const ref of attr(markup, key)) assert.ok(ids.includes(ref.replace(/^#/, '')), ref)
  }
  assert.doesNotThrow(() => new Script(script))
})

test('五区均有独立样本、支持徽标、降级说明、可复制的真实代码', () => {
  assert.deepEqual(sections.map(s => attr(s, 'id')[0]), labs)
  assert.deepEqual(attr(markup, 'data-copy'), labs)
  for (const [index, name] of labs.entries()) {
    const section = sections[index]
    assert.match(section, /class="instrument"/)
    assert.match(section, /class="badge" data-check=/)
    assert.match(section, /<b>降级<\/b>/)
    assert.ok(section.includes('id="code-' + name + '"'))
    assert.ok(css.includes('/* example:' + name + ' */'))
  }
  assert.match(script, /CSS\.supports\(/)
  assert.match(script, /navigator\.clipboard\.writeText/)
  assert.match(script, /document\.execCommand\('copy'\)/)
})

test('六套浅深作用域与共享 Token 完整，业务样式只引用登记的变量', () => {
  assert.equal(html.split(marker).length, 2)
  assert.deepEqual(attr(markup, 'data-preset-btn'), presets)
  assert.deepEqual(attr(markup, 'data-mode-btn'), ['light', 'dark'])
  assert.equal(tokens.match(/:root\[data-preset=/g).length, 12)
  const refs = new Set([...business.matchAll(/var\((--[\w-]+)/g)].map(m => m[1]))
  assert.ok(refs.size >= 15)
  const shared = tokens.split(':root[data-preset="PRO-02"] {')[1].split('}')[0]
  for (const preset of presets) {
    const selector = ':root[data-preset="' + preset + '"]'
    const light = tokens.split(selector + ' {')[1].split('}')[0]
    const dark = tokens.split(selector + '.dark {')[1].split('}')[0]
    for (const key of refs) {
      assert.ok(BUILTIN_REGISTRY.has(key), key)
      const scope = /^--(base-|typo-weight-(?:body|strong)$)/.test(key) ? shared : light
      assert.ok(scope.includes(key + ':'), preset + ' ' + key)
    }
    for (const key of ['--primary', '--background', '--foreground', '--card', '--border']) {
      for (const scope of [light, dark]) assert.ok(scope.includes(key + ': oklch('), preset + ' ' + key)
      const value = scope => scope.split(key + ': ')[1].split(';')[0]
      assert.notEqual(value(light), value(dark), preset + ' ' + key)
    }
  }
  assert.doesNotMatch(business, /:root\[data-preset=|--[\w-]+\s*:/)
})

test('定位、滚动、相对色、范围和起始态均为实际 CSS 规则', () => {
  for (const syntax of [
    'anchor-name: --pin', 'position-anchor: --pin', 'position-try-fallbacks: flip-block, flip-inline',
    'animation-timeline: scroll()', 'animation-timeline: view()', 'animation-range: entry 0% entry 100%',
    'overflow-y: auto', 'position: sticky', '@scope (.editor) to (.island)', 'details:open',
    'field-sizing: content', '@starting-style', 'view-transition-name: fold',
  ]) assert.ok(business.includes(syntax), syntax)
  assert.deepEqual(attr(markup, 'data-direction'), ['top', 'right', 'bottom', 'left'])
  for (const side of attr(markup, 'data-direction')) assert.ok(business.includes('position-area: ' + side))
  assert.match(tokens, /oklch\(from var\(--primary\) calc\(l \+ var\(--offset\)\) c h\)/)
  assert.match(tokens, /color-mix\(in oklch, var\(--tone\) var\(--weight\), var\(--background\)\)/)
  assert.equal(markup.match(/type="range"/g).length, 2)
  assert.match(sections[3], /class="sample".*?class="editor".*?class="sample".*?class="island".*?class="sample".*?<details.*?<textarea/s)
  assert.doesNotMatch(script, /journal|textarea/)
  assert.match(script, /document\.startViewTransition\(update\)/)
})

test('系统偏好与手动减弱动态分别关闭动画和过渡', () => {
  for (const pattern of [':root[data-reduced-motion="true"] *', '@media (prefers-reduced-motion: reduce)']) {
    const rules = business.split(pattern)[1].split('}')[0]
    assert.match(rules, /animation: none !important/)
    assert.match(rules, /transition: none !important/)
  }
  assert.match(script, /matchMedia\('\(prefers-reduced-motion: reduce\)'\)/)
  assert.match(script, /systemMotion\.matches \|\| root\.dataset\.reducedMotion === 'true'/)
})

test('对完整业务区直接执行 scanSource，零裸色、零违规，不受 design/ 排除影响', () => {
  const source = '<style>\n' + html.split(marker)[1]
  assert.match(source, /<body>[\s\S]*<script>[\s\S]*<\/html>/)
  assert.doesNotMatch(source, /#[a-f0-9]{3,8}\b|\b(?:oklch|oklab|lab|lch|rgba?|hsla?|hwb|color)\s*\(/i)
  const issues = []
  scanSource(source, 'modern-css-business.html', {
    target: root, registry: BUILTIN_REGISTRY, themeVars: new Set(), surface: null, approved: {},
  }, {
    error(...args) { issues.push(args) }, warn(...args) { issues.push(args) }, uncover() {}, exempt() {},
  })
  assert.deepEqual(issues, [])
})

test('verify-invariants API 与 CLI 均为 0 errors / 0 warnings', () => {
  const api = verify({ target: root, files: [file] })
  assert.equal(api.exitCode, 0)
  const cli = spawnSync(process.execPath, [
    'scripts/verify-invariants.mjs', '--target', '.', '--files', file, '--json',
  ], { cwd: root, encoding: 'utf8' })
  assert.equal(cli.status, 0, cli.stderr || cli.stdout)
  const report = JSON.parse(cli.stdout)
  assert.equal(report.ok, true)
  for (const { summary } of [api, report]) {
    assert.equal(summary.errors, 0)
    assert.equal(summary.warnings, 0)
  }
})

// Drive the page's real event handlers in memory. Geometry, canvas pixels and
// browser capabilities are inputs here, not claims about a rendering engine.
function mount({ enhanced = true, clipboard = true } = {}) {
  const calls = { transitions: 0, copied: [], probes: [], selected: null }
  function element(tag = '') {
    const handlers = {}
    const dataset = {}
    for (const [, name, value] of tag.matchAll(/ data-([\w-]+)="([^"]+)"/g)) {
      dataset[name.replace(/-(\w)/g, (_, c) => c.toUpperCase())] = value
    }
    const classes = new Set()
    return {
      dataset, value: attr(tag, 'value')[0], checked: false, textContent: '',
      style: { setProperty(name, value) { this[name] = value } },
      classList: { toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name), contains: name => classes.has(name) },
      setAttribute(name, value) { this[name] = value },
      addEventListener(type, fn) { handlers[type] = fn },
      fire(type = 'click') { return handlers[type]({ target: this }) },
    }
  }
  const ids = {}
  const groups = {}
  for (const [tag] of markup.matchAll(/<[a-z]\w*[^>]*>/g)) {
    const item = element(tag)
    const id = attr(tag, 'id')[0]
    if (id) ids[id] = item
    for (const [, key] of tag.matchAll(/ (data-[\w-]+)=/g)) (groups['[' + key + ']'] ??= []).push(item)
    if (tag.includes('class="swatch"')) {
      item.nextElementSibling = element()
      ;(groups['.swatch'] ??= []).push(item)
    }
  }
  groups.section = sections.map(section => ({
    querySelector: () => groups['[data-check]'].find(b =>
      attr(section, 'data-check').includes(b.dataset.check) && b.dataset.ok === 'false'),
  }))
  const { plane, pin, tip, reader } = ids
  Object.assign(plane, { clientWidth: 420, clientHeight: 240 })
  Object.assign(pin, { offsetLeft: 194, offsetTop: 104, offsetWidth: 32, offsetHeight: 32 })
  Object.assign(tip, { offsetWidth: 100, offsetHeight: 42 })
  const rect = (el, x, y) => ({ left: x, top: y, right: x + el.offsetWidth, bottom: y + el.offsetHeight })
  pin.getBoundingClientRect = () => rect(pin, pin.offsetLeft, pin.offsetTop)
  tip.getBoundingClientRect = () => rect(tip, parseFloat(tip.style.left ?? 160), parseFloat(tip.style.top ?? 54))
  Object.assign(reader, { scrollHeight: 600, clientHeight: 200, scrollTop: 0 })
  const media = Object.assign(element(), { matches: false })
  const CSS = { supports(...args) { calls.probes.push(args.join(' ')); return enhanced } }
  const window = {
    ...element(), CSS, matchMedia: () => media,
    getSelection: () => ({ removeAllRanges() {}, addRange(range) { calls.selected = range.selected } }),
  }
  const context = {
    fillRect() {},
    getImageData() {
      const level = this.fillStyle === 'ink' ? 0 : 255
      return { data: [level, level, level, 255] }
    },
  }
  const document = {
    documentElement: element(html.match(/<html[^>]+>/)[0]), body: element(),
    querySelectorAll: key => groups[key],
    querySelector: key => key === 'style' ? { textContent: css } : null,
    getElementById: key => ids[key],
    createElement: () => ({ getContext: () => context }),
    createRange: () => ({ selectNodeContents(code) { this.selected = code } }),
    execCommand: () => false,
  }
  if (enhanced) {
    window.CSSScopeRule = window.CSSStartingStyleRule = class {}
    document.startViewTransition = update => {
      calls.transitions++
      update()
      return { finished: Promise.resolve(), skipTransition() {} }
    }
  }
  const navigator = clipboard ? { clipboard: { writeText: async text => calls.copied.push(text) } } : {}
  new Script(script).runInNewContext({
    window, document, navigator, CSS, setTimeout() {}, clearTimeout() {},
    getComputedStyle: () => ({
      getPropertyValue: key => tokens.split(key + ': ')[1].split(';')[0],
      color: 'ink', backgroundColor: 'fill',
    }),
  }, { timeout: 1000 })
  return { ids, groups, calls, media, root: document.documentElement }
}

test('内存交互：12 种换肤、特性检测、双滑块、五区复制当前片段', async () => {
  const { ids, groups, calls, root } = mount()
  assert.equal(ids.supported.textContent, '05')
  assert.equal(groups['[data-check]'].length, 11)
  assert.ok(calls.probes.some(s => s.includes('oklch(from currentColor')))
  for (const button of groups['[data-preset-btn]']) {
    button.fire()
    assert.equal(root.dataset.preset, button.dataset.presetBtn)
    for (const mode of groups['[data-mode-btn]']) {
      mode.fire()
      assert.equal(root.classList.contains('dark'), mode.dataset.modeBtn === 'dark')
    }
  }
  ids.offset.value = '12'
  ids.offset.fire('input')
  ids.weight.value = '75'
  ids.weight.fire('input')
  assert.deepEqual(groups['.swatch'].map(s => s.style['--offset']), ['-0.04', '0.04', '0.12', '0.20', '0.28'])
  assert.equal(groups['.swatch'][2].style['--weight'], '75%')
  assert.match(ids.contrast.textContent, /21\.00/)
  for (const button of groups['[data-copy]']) {
    await button.fire()
    assert.equal(button.textContent, '已复制')
    assert.equal(calls.copied.at(-1), ids['code-' + button.dataset.copy].textContent)
  }
  for (const [index, keyword] of ['position-area', 'view()', '--offset: 0.12', '@scope', 'startViewTransition'].entries()) {
    assert.ok(calls.copied[index].includes(keyword), keyword)
  }
  assert.match(calls.copied[2], /--weight: 75%/)
})

test('内存交互：系统与手动减弱取并集，滚动保持同步，关闭后恢复视图过渡', async () => {
  const { ids, calls, media } = mount()
  const toggle = ids.switch
  toggle.fire()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls.transitions, 1)
  assert.equal(ids.tiles.dataset.layout, 'list')
  ids.reduce.checked = true
  ids.reduce.fire('change')
  ids.reader.scrollTop = 200
  ids.reader.fire('scroll')
  assert.equal(ids.percent.textContent, '50%')
  assert.equal(ids.progress.style.transform, 'scaleX(0.5)')
  toggle.fire()
  assert.equal(ids.tiles.dataset.layout, 'grid')
  media.matches = true
  media.fire('change')
  ids.reduce.checked = false
  ids.reduce.fire('change')
  toggle.fire()
  assert.equal(ids.tiles.dataset.layout, 'list')
  assert.equal(calls.transitions, 1)
  media.matches = false
  media.fire('change')
  assert.equal(ids.progress.style.transform, '')
  toggle.fire()
  assert.equal(calls.transitions, 2)
})

test('内存降级：四方向贴边翻转、进度钳制、禁用无效滑块、瞬时重排与手动复制', async () => {
  const { ids, groups, calls } = mount({ enhanced: false, clipboard: false })
  assert.equal(ids.supported.textContent, '00')
  assert.ok(ids.offset.disabled && ids.weight.disabled)
  ids.edge.fire()
  assert.equal(ids.plane.dataset.edge, 'true')
  for (const [index, [x, y, side]] of [[194, 8, '下'], [380, 104, '左'], [194, 200, '上'], [8, 104, '右']].entries()) {
    Object.assign(ids.pin, { offsetLeft: x, offsetTop: y })
    groups['[data-direction]'][index].fire()
    assert.ok(ids.placement.textContent.endsWith('已翻转 ' + side), ids.placement.textContent)
  }
  for (const [top, percent] of [[-1, '0%'], [100, '25%'], [450, '100%']]) {
    ids.reader.scrollTop = top
    ids.reader.fire('scroll')
    assert.equal(ids.percent.textContent, percent)
  }
  ids.reader.scrollHeight = ids.reader.clientHeight
  ids.reader.fire('scroll')
  assert.equal(ids.progress.style.transform, 'scaleX(0)')
  ids.switch.fire()
  assert.equal(ids.tiles.dataset.layout, 'list')
  assert.equal(calls.transitions, 0)
  const copy = groups['[data-copy]'][0]
  await copy.fire()
  assert.equal(calls.selected, ids['code-anchor'])
  assert.match(copy.textContent, /手动复制/)
})
