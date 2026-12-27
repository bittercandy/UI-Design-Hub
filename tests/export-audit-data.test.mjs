import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { contrast, loadHub } from '../scripts/hub.mjs'
import {
  MIN_PRESET_DISTANCE,
  SCHEMA_VERSION,
  SIGNAL_PALETTE_ID,
  SIGNAL_THRESHOLD,
  buildAuditData,
  checkAuditData,
  classifyContrast,
  computePresetDistance,
  contrastRatioFromOklch,
  relativeLuminance,
  runCli,
} from '../scripts/export-audit-data.mjs'

const root = resolve(import.meta.dirname, '..')
const hub = loadHub()
const audit = buildAuditData(hub)
const registry = JSON.parse(readFileSync(join(root, 'registry/taste-contracts.json'), 'utf8'))
const html = readFileSync(join(root, 'design/token-audit-studio.html'), 'utf8')

function makeSandbox(t) {
  mkdirSync(join(root, 'dist'), { recursive: true })
  const dir = mkdtempSync(join(root, 'dist', 'audit-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function makeBufferStream() {
  let text = ''
  return {
    write(chunk) {
      text += String(chunk)
    },
    read() {
      return text
    },
  }
}

function cloneHub(baseHub) {
  return {
    catalog: structuredClone(baseHub.catalog),
    sets: structuredClone(baseHub.sets),
    contrasts: structuredClone(baseHub.contrasts),
    validate: baseHub.validate,
  }
}

test('1. exported JSON satisfies top-level schema and metadata fields', () => {
  assert.equal(audit.schemaVersion, SCHEMA_VERSION)
  assert.equal(typeof audit.generatedAt, 'string')
  assert.ok(!Number.isNaN(Date.parse(audit.generatedAt)))
  assert.equal(typeof audit.hubVersion, 'string')
  assert.equal(audit.registryVersion, hub.catalog.version)
  assert.equal(audit.minPresetDistance, MIN_PRESET_DISTANCE)
  assert.ok(audit.summary && typeof audit.summary === 'object')
  assert.equal(audit.summary.ok, true)
  assert.deepEqual(audit.modes, hub.catalog.modes)
  assert.deepEqual(audit.dimensions, hub.catalog.dimensions)
  assert.ok(Array.isArray(audit.contrast.pairs))
  assert.ok(Array.isArray(audit.contrast.matrix))
  assert.ok(Array.isArray(audit.contrast.failures))
  assert.ok(Array.isArray(audit.presets.items))
  assert.ok(Array.isArray(audit.presets.distanceMatrix))
})

test('2. dynamically follows loadHub palettes, modes, and presets without hardcoding counts', () => {
  assert.equal(audit.summary.paletteCount, hub.catalog.dimensions.palette.length)
  assert.equal(audit.summary.modeCount, hub.catalog.modes.length)
  assert.equal(audit.summary.presetCount, hub.catalog.presets.length)
  assert.equal(
    audit.contrast.matrix.length,
    hub.catalog.dimensions.palette.length * hub.catalog.modes.length,
  )

  const custom = cloneHub(hub)
  custom.catalog.dimensions.palette = custom.catalog.dimensions.palette.slice(0, 2)
  custom.catalog.presets = custom.catalog.presets.slice(0, 4)
  const smallAudit = buildAuditData(custom)
  assert.equal(smallAudit.summary.paletteCount, 2)
  assert.equal(smallAudit.contrast.matrix.length, 4)
  assert.equal(smallAudit.summary.presetCount, 4)
  assert.equal(smallAudit.summary.presetPairCount, 6)
  assert.equal(smallAudit.tasteSummary.coverage, '4/4')
  assert.equal(smallAudit.presets.distanceMatrix.length, 4)
})

test('3. WCAG 2.1 relative luminance matches analytical reference vectors', () => {
  assert.equal(relativeLuminance([0, 0, 0]), 0)
  assert.ok(Math.abs(relativeLuminance([1, 0, 0]) - 1) < 1e-12)
  assert.ok(Math.abs(relativeLuminance([0.5, 0, 0]) - 0.125) < 1e-7)
  // sRGB pure red (#ff0000) in OKLCH -> linear luminance ≈ 0.2126
  const redLum = relativeLuminance([0.62795536, 0.25768331, 29.233885])
  assert.ok(Math.abs(redLum - 0.2126) < 1e-5, `unexpected red luminance ${redLum}`)
})

test('4. WCAG 2.1 contrast ratio matches reference vectors and is symmetric', () => {
  const black = [0, 0, 0]
  const white = [1, 0, 0]
  const gray = [0.5, 0, 0]
  const red = [0.62795536, 0.25768331, 29.233885]

  assert.ok(Math.abs(contrastRatioFromOklch(black, white) - 21) < 1e-9)
  assert.equal(contrastRatioFromOklch(black, black), 1)
  assert.ok(Math.abs(contrastRatioFromOklch(black, gray) - 3.5) < 1e-7)
  assert.ok(Math.abs(contrastRatioFromOklch(black, red) - 5.252) < 1e-4)
  assert.equal(contrastRatioFromOklch(red, white), contrastRatioFromOklch(white, red))
})

test('5. every contrast cell ratio matches luminance formula and hub.contrast()', () => {
  for (const row of audit.contrast.matrix) {
    for (const cell of row.cells) {
      assert.ok(cell.foregroundLuminance >= 0 && cell.foregroundLuminance <= 1)
      assert.ok(cell.backgroundLuminance >= 0 && cell.backgroundLuminance <= 1)
      const expectedFromLum =
        (Math.max(cell.foregroundLuminance, cell.backgroundLuminance) + 0.05) /
        (Math.min(cell.foregroundLuminance, cell.backgroundLuminance) + 0.05)
      const expectedFromHub = contrast(cell.foregroundOklch, cell.backgroundOklch)
      assert.ok(Math.abs(cell.ratio - expectedFromLum) < 1e-12)
      assert.ok(Math.abs(cell.ratio - expectedFromHub) < 1e-12)
      assert.ok(cell.foregroundCss.length > 0 && cell.backgroundCss.length > 0)
    }
  }
})

test('6. classifyContrast evaluates AA-Large, AA, AAA, and custom thresholds accurately', () => {
  const fail = classifyContrast(2.99, 4.5)
  assert.equal(fail.pass, false)
  assert.equal(fail.rating, 'FAIL')
  assert.equal(fail.grades.aaLarge, false)

  const aaLarge = classifyContrast(3.2, 3)
  assert.equal(aaLarge.pass, true)
  assert.equal(aaLarge.rating, 'AA-Large')
  assert.equal(aaLarge.grades.aaLarge, true)
  assert.equal(aaLarge.grades.aa, false)

  const aaRegular = classifyContrast(5.1, 4.5)
  assert.equal(aaRegular.pass, true)
  assert.equal(aaRegular.rating, 'AA')
  assert.equal(aaRegular.grades.aa, true)
  assert.equal(aaRegular.grades.aaa, false)

  const signalFail = classifyContrast(6.95, 7)
  assert.equal(signalFail.pass, false)
  assert.equal(signalFail.rating, 'AA')
  assert.equal(signalFail.grades.signal, false)

  const aaaPass = classifyContrast(7.01, 7)
  assert.equal(aaaPass.pass, true)
  assert.equal(aaaPass.rating, 'AAA')
  assert.equal(aaaPass.grades.aaa, true)
  assert.equal(aaaPass.grades.signal, true)
})

test('7. signal palette enforces 7:1 threshold across every pair while regular palettes use registry min', () => {
  const signalRows = audit.contrast.matrix.filter(r => r.palette === SIGNAL_PALETTE_ID)
  assert.equal(signalRows.length, hub.catalog.modes.length)
  for (const row of signalRows) {
    assert.equal(row.isSignal, true)
    for (const cell of row.cells) {
      assert.equal(cell.threshold, SIGNAL_THRESHOLD)
      assert.equal(cell.pass, true)
      assert.ok(cell.ratio >= 7)
    }
  }

  const regularRow = audit.contrast.matrix.find(r => r.palette !== SIGNAL_PALETTE_ID)
  const ringCell = regularRow.cells.find(c => c.foreground === '--ring')
  const fgCell = regularRow.cells.find(c => c.foreground === '--foreground' && c.background === '--background')
  assert.equal(ringCell.threshold, 3)
  assert.equal(fgCell.threshold, 4.5)
})

test('8. registered contrast pairs are deduplicated and aligned across every palette x mode scope', () => {
  const uniqueKeys = new Set(audit.contrast.pairs.map(p => p.key))
  assert.equal(uniqueKeys.size, audit.contrast.pairs.length)
  assert.equal(audit.summary.pairCount, uniqueKeys.size)
  assert.equal(
    audit.summary.totalContrastChecks,
    audit.contrast.matrix.length * audit.contrast.pairs.length,
  )
  for (const row of audit.contrast.matrix) {
    assert.equal(row.cells.length, audit.contrast.pairs.length)
    assert.deepEqual(
      row.cells.map(c => c.key),
      audit.contrast.pairs.map(p => p.key),
    )
    assert.equal(row.passCount + row.failCount, row.cells.length)
  }
})

test('9. detects contrast failures when a palette token violates its threshold', () => {
  const broken = cloneHub(hub)
  const bgComp = broken.sets.palette.graphite.light.semantic.color.background.$value.components
  broken.sets.palette.graphite.light.semantic.color.foreground.$value.components = [...bgComp]

  const result = buildAuditData(broken)
  assert.equal(result.summary.ok, false)
  assert.ok(result.summary.failedContrastCount >= 1)
  assert.ok(
    result.contrast.failures.some(
      f => f.palette === 'graphite' && f.mode === 'light' && f.foreground === '--foreground' && f.background === '--background',
    ),
  )
  assert.equal(checkAuditData(result).ok, false)
})

test('10. 4D preset distance matrix is square with zero diagonal', () => {
  const n = audit.presets.items.length
  assert.equal(audit.presets.distanceMatrix.length, n)
  for (let i = 0; i < n; i++) {
    assert.equal(audit.presets.distanceMatrix[i].length, n)
    const diag = audit.presets.distanceMatrix[i][i]
    assert.equal(diag.rowId, audit.presets.items[i].id)
    assert.equal(diag.colId, audit.presets.items[i].id)
    assert.equal(diag.distance, 0)
    assert.deepEqual(diag.diffAxes, [])
    assert.deepEqual(diag.sameAxes, audit.presets.axes)
  }
})

test('11. 4D preset distance matrix is strictly symmetric across all preset pairs', () => {
  const n = audit.presets.items.length
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = audit.presets.distanceMatrix[i][j]
      const b = audit.presets.distanceMatrix[j][i]
      assert.equal(a.distance, b.distance)
      assert.deepEqual(a.diffAxes, b.diffAxes)
      assert.deepEqual(a.sameAxes, b.sameAxes)
      assert.equal(a.rowId, b.colId)
      assert.equal(a.colId, b.rowId)
    }
  }
})

test('12. 4D distance diffAxes and sameAxes partition all four dimensions accurately', () => {
  const axes = audit.presets.axes
  assert.deepEqual(axes, ['palette', 'surface', 'density', 'typography'])
  for (let i = 0; i < audit.presets.items.length; i++) {
    for (let j = 0; j < audit.presets.items.length; j++) {
      const cell = audit.presets.distanceMatrix[i][j]
      const p = audit.presets.items[i]
      const q = audit.presets.items[j]
      assert.equal(cell.distance, cell.diffAxes.length)
      assert.equal(cell.diffAxes.length + cell.sameAxes.length, axes.length)
      for (const axis of cell.diffAxes) assert.notEqual(p.dims[axis], q.dims[axis])
      for (const axis of cell.sameAxes) assert.equal(p.dims[axis], q.dims[axis])
    }
  }

  const single = computePresetDistance(
    { id: 'A-01', dims: { palette: 'civic', surface: 'flat', density: 'compact', typography: 'neutral-sans' } },
    { id: 'B-02', dims: { palette: 'civic', surface: 'soft', density: 'compact', typography: 'serif-reading' } },
    axes,
  )
  assert.equal(single.distance, 2)
  assert.deepEqual(single.diffAxes, ['surface', 'typography'])
  assert.deepEqual(single.sameAxes, ['palette', 'density'])
})

test('13. presets.minDistance and closestPairs accurately report global minimum distance', () => {
  const n = audit.presets.items.length
  assert.equal(audit.summary.presetPairCount, (n * (n - 1)) / 2)
  assert.ok(audit.presets.minDistance >= MIN_PRESET_DISTANCE)
  assert.equal(audit.summary.minPresetDistance, audit.presets.minDistance)
  assert.ok(audit.presets.closestPairs.length > 0)

  let recomputedMin = Infinity
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      recomputedMin = Math.min(recomputedMin, audit.presets.distanceMatrix[i][j].distance)
    }
  }
  assert.equal(audit.presets.minDistance, recomputedMin)
  for (const pair of audit.presets.closestPairs) {
    assert.equal(pair.distance, recomputedMin)
    assert.equal(pair.diffAxes.length, recomputedMin)
  }
})

test('14. detects preset distance violations when two presets differ in fewer than 2 axes', () => {
  const closeHub = cloneHub(hub)
  const clonePreset = structuredClone(closeHub.catalog.presets[0])
  clonePreset.id = 'TEST-99'
  clonePreset.dims.density = clonePreset.dims.density === 'compact' ? 'comfortable' : 'compact'
  closeHub.catalog.presets.push(clonePreset)

  const result = buildAuditData(closeHub)
  assert.equal(result.summary.ok, false)
  assert.equal(result.presets.minDistance, 1)
  assert.equal(result.tasteSummary.coverage, '20/21')
  assert.equal(result.presets.items.at(-1).tasteContract, null)
  assert.ok(result.presets.violations.some(v => v.b === 'TEST-99' && v.distance === 1))
  assert.equal(checkAuditData(result).ok, false)
})

test('15. CLI --check succeeds with exit code 0 on current repository', () => {
  const res = spawnSync(process.execPath, ['scripts/export-audit-data.mjs', '--check'], {
    cwd: root,
    encoding: 'utf8',
  })
  assert.equal(res.status, 0, res.stderr)
  assert.equal(res.stderr, '')
  const parsed = JSON.parse(res.stdout)
  assert.equal(parsed.summary.ok, true)
  assert.equal(parsed.summary.failedContrastCount, 0)
  assert.equal(parsed.summary.closePresetPairCount, 0)
})

test('16. CLI default invocation outputs valid complete JSON to stdout', () => {
  const res = spawnSync(process.execPath, ['scripts/export-audit-data.mjs'], {
    cwd: root,
    encoding: 'utf8',
  })
  assert.equal(res.status, 0, res.stderr)
  assert.equal(res.stderr, '')
  const parsed = JSON.parse(res.stdout)
  assert.equal(parsed.schemaVersion, SCHEMA_VERSION)
  assert.equal(parsed.contrast.matrix.length, audit.contrast.matrix.length)
  assert.equal(parsed.presets.items.length, audit.presets.items.length)
})

test('17. CLI --out writes formatted JSON to nested path without polluting stdout', t => {
  const dir = makeSandbox(t)
  const outFile = join(dir, 'nested', 'audit-snapshot.json')
  const res = spawnSync(process.execPath, ['scripts/export-audit-data.mjs', '--out', outFile, '--check'], {
    cwd: root,
    encoding: 'utf8',
  })
  assert.equal(res.status, 0, res.stderr)
  assert.equal(res.stdout, '')
  assert.equal(res.stderr, '')
  assert.equal(existsSync(outFile), true)

  const diskData = JSON.parse(readFileSync(outFile, 'utf8'))
  assert.equal(diskData.schemaVersion, SCHEMA_VERSION)
  assert.equal(diskData.summary.totalContrastChecks, audit.summary.totalContrastChecks)
  assert.equal(diskData.presets.items.length, audit.presets.items.length)
})

test('18. CLI --check returns exit code 1 on contrast failure or close preset distance', () => {
  const badContrast = cloneHub(hub)
  badContrast.sets.palette.civic.dark.semantic.color.foreground.$value.components = [
    ...badContrast.sets.palette.civic.dark.semantic.color.background.$value.components,
  ]
  const out1 = makeBufferStream()
  const err1 = makeBufferStream()
  const code1 = runCli(['--check'], { loadHub: () => badContrast, stdout: out1, stderr: err1 })
  assert.equal(code1, 1)
  assert.match(err1.read(), /对比度不达标/)
  assert.equal(JSON.parse(out1.read()).summary.ok, false)

  const closePresets = cloneHub(hub)
  const dup = structuredClone(closePresets.catalog.presets[0])
  dup.id = 'DUP-98'
  closePresets.catalog.presets.push(dup)
  const out2 = makeBufferStream()
  const err2 = makeBufferStream()
  const code2 = runCli(['--check'], { loadHub: () => closePresets, stdout: out2, stderr: err2 })
  assert.equal(code2, 1)
  assert.match(err2.read(), /预设 4D 距离不足/)
})

test('19. CLI handles --help and invalid options cleanly', () => {
  const helpOut = makeBufferStream()
  const helpErr = makeBufferStream()
  assert.equal(runCli(['--help'], { stdout: helpOut, stderr: helpErr }), 0)
  assert.match(helpOut.read(), /--out/)
  assert.equal(helpErr.read(), '')

  const badOut = makeBufferStream()
  const badErr = makeBufferStream()
  assert.equal(runCli(['--unknown-flag'], { stdout: badOut, stderr: badErr }), 2)
  assert.match(badErr.read(), /参数错误/)

  const emptyOut = makeBufferStream()
  const emptyErr = makeBufferStream()
  assert.equal(runCli(['--out', '   '], { stdout: emptyOut, stderr: emptyErr }), 2)
  assert.match(emptyErr.read(), /有效文件路径/)
})

test('20. token-audit-studio.html embeds valid live snapshot, SVG CVD filters, and zero external CDN links', () => {
  assert.doesNotMatch(html, /https?:\/\//i, 'studio HTML must have zero external CDN/font URLs')
  for (const filterId of ['cvd-protanopia', 'cvd-deuteranopia', 'cvd-tritanopia', 'cvd-achromatopsia']) {
    assert.ok(html.includes(`id="${filterId}"`), `missing SVG filter ${filterId}`)
  }
  assert.match(html, /<feColorMatrix\b/)
  const snapMatch = html.match(/<script id="audit-snapshot" type="application\/json">([\s\S]*?)<\/script>/)
  assert.ok(snapMatch, 'missing embedded audit-snapshot JSON')
  const embedded = JSON.parse(snapMatch[1])
  assert.equal(embedded.schemaVersion, SCHEMA_VERSION)
  assert.equal(embedded.summary.paletteCount, audit.summary.paletteCount)
  assert.equal(embedded.summary.presetCount, audit.summary.presetCount)
  assert.equal(embedded.summary.totalContrastChecks, audit.summary.totalContrastChecks)
  assert.equal(embedded.summary.ok, true)
  assert.ok(Number.isFinite(Date.parse(embedded.generatedAt)))
  assert.deepEqual(embedded, buildAuditData(hub, { generatedAt: embedded.generatedAt }))
})


test('21. tasteSummary covers all presets and preserves every global rule including AP-01..05', () => {
  const { coverage, globalAntiPatterns } = audit.tasteSummary
  assert.equal(coverage, '20/20')
  assert.deepEqual(globalAntiPatterns, registry.globalAntiPatterns)
  for (const id of ['AP-01', 'AP-02', 'AP-03', 'AP-04', 'AP-05']) {
    assert.ok(globalAntiPatterns.find(rule => rule.id === id)?.rule.trim(), id)
  }
})

test('22. each exported contract matches its registry entry including zero Showpiece limits', () => {
  assert.equal(audit.presets.items.length, 20)
  for (const { id, tasteContract } of audit.presets.items) {
    const source = registry.presets[id]
    assert.ok(source && tasteContract, id)
    const { densityRhythm, intent, suitableScenes, unsuitableScenes, antiPatterns } = source
    const { maxShowpiecePerPage } = source.typeAndContrastAnchors
    assert.deepEqual(tasteContract, {
      densityRhythm, intent, suitableScenes, unsuitableScenes, antiPatterns, maxShowpiecePerPage,
    }, id)
    assert.ok(['compact', 'comfortable', 'spacious'].includes(densityRhythm.level), id)
    assert.ok(densityRhythm.whitespace.trim() && densityRhythm.singleScreenFocus.trim() && intent.trim(), id)
    assert.ok(Number.isInteger(maxShowpiecePerPage) && maxShowpiecePerPage >= 0, id)
    for (const list of [suitableScenes, unsuitableScenes, antiPatterns]) {
      assert.ok(Array.isArray(list) && list.length && list.every(text => text.trim()), id)
    }
  }
})

// Exercise the real inline script without a browser or a DOM dependency.
function mountStudio() {
  class Element {
    children = []
    dataset = {}
    style = {}
    classList = { toggle() {} }
    value = ''
    set textContent(text) { this.children = [text] }
    get textContent() { return this.children.map(child => child.textContent ?? child).join('') }
    appendChild(child) { this.children.push(child) }
    replaceChildren(...children) { this.children = children }
    addEventListener(event, handler) { this['on' + event] = handler }
    setAttribute(key, value) {
      if (key.startsWith('data-')) this.dataset[key.slice(5)] = value
      else this[key] = value
    }
    focus() {}
  }
  const nodes = new Map(Array.from(html.matchAll(/\bid="([^"]+)"/g), ([, id]) => [id, new Element()]))
  const get = id => nodes.get(id)
  get('audit-snapshot').textContent = html.match(/<script id="audit-snapshot"[^>]*>([\s\S]*?)<\/script>/)[1]
  const document = {
    documentElement: new Element(), getElementById: get, querySelectorAll: () => [],
    createElement: () => new Element(), createTextNode: text => text,
  }
  runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], { document, window: new Element() })
  return get
}

test('23. Taste Contracts tab renders all rules, combines filters, changes details and clears empty results', () => {
  assert.match(html, /id="tab-taste"[^>]*role="tab"[^>]*aria-controls="panel-taste"/)
  assert.match(html, /id="panel-taste"[^>]*role="tabpanel"[^>]*aria-labelledby="tab-taste"/)
  assert.match(html, /审美契约总览.*Taste Contracts/)
  const get = mountStudio()
  get('tab-distance').onkeydown({ key: 'ArrowRight', preventDefault() {} })
  assert.equal(get('panel-taste').hidden, false)
  assert.equal(get('tab-count-taste').textContent, '20/20')
  const buttons = get('taste-density').children
  const list = get('taste-presets')
  const detail = get('taste-detail')
  const search = get('taste-search-input')
  assert.equal(list.children.length, 20)
  assert.deepEqual(buttons.map(btn => btn.textContent), ['全部20', '紧凑7', '标准7', '宽松6'])
  for (const [i, { id, tasteContract: contract }] of audit.presets.items.entries()) {
    list.children[i].children[0].onchange()
    assert.ok(detail.textContent.includes(id))
    assert.ok(detail.textContent.includes('上限 ' + contract.maxShowpiecePerPage + ' 项'))
    for (const text of [...contract.suitableScenes, ...contract.unsuitableScenes, ...contract.antiPatterns]) {
      assert.ok(detail.textContent.includes(text), id)
    }
  }
  buttons[1].onclick()
  assert.equal(list.children.length, 7)
  search.value = '  pro-02 '
  search.oninput()
  assert.equal(list.children.length, 1)
  assert.match(detail.textContent, /PRO-02/)
  buttons[3].onclick()
  assert.equal(list.children.length, 0)
  assert.match(detail.textContent, /没有匹配/)
  for (const { id, rule } of registry.globalAntiPatterns) {
    assert.ok(get('taste-global-patterns').textContent.includes(id + rule))
  }
  get('taste-reset').onclick()
  assert.equal(search.value, '')
  assert.equal(list.children.length, 20)
  search.value = registry.presets['GOV-01'].antiPatterns[0]
  search.oninput()
  assert.match(detail.textContent, /GOV-01/)
})

test('24. legacy snapshot import clears stale contracts and restoring the snapshot repopulates the panel', () => {
  const get = mountStudio()
  const legacy = structuredClone(audit)
  delete legacy.tasteSummary
  for (const preset of legacy.presets.items) delete preset.tasteContract
  get('json-paste-input').value = JSON.stringify(legacy)
  get('apply-paste-btn').onclick()
  assert.match(get('taste-detail').textContent, /未包含审美契约/)
  assert.equal(get('taste-presets').children.length, 0)
  assert.equal(get('tab-count-taste').textContent, '0/20')
  assert.doesNotMatch(get('taste-global-patterns').textContent, /AP-01/)
  get('restore-snapshot-btn').onclick()
  assert.equal(get('taste-presets').children.length, 20)
  assert.match(get('taste-global-patterns').textContent, /AP-01/)
})
