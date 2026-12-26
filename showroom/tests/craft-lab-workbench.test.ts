import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import CraftLab from '../src/craft/CraftLab'
import { TERM_BY_ID, TERMS } from '../src/craft/catalog'
import {
  CONFLICTS, decodeRecipeHash, encodeRecipeHash, exportRecipeJson, importRecipeJson, lintRecipe,
  MAX_RECIPE_IMPORT_LENGTH, normalizeRecipe, RECIPE_HASH_PREFIX, RECIPE_JSON_SCHEMA, RECIPE_PRESETS,
  scoreRecipeHealth, SHOWPIECE_LIMIT, termsOf
} from '../src/craft/recipe'
import { SCENES } from '../src/craft/types'
import { catalog, lookOf } from '../src/lib/catalog'

const defaultLook = lookOf(catalog.presets[0])

describe('Craft Lab 精选起步配方（RECIPE_PRESETS）', () => {
  it('提供 5 套结构完整、ID/名称唯一且无重复术语的精选配方', () => {
    expect(RECIPE_PRESETS).toHaveLength(5)
    expect(new Set(RECIPE_PRESETS.map(p => p.id)).size).toBe(5)
    expect(new Set(RECIPE_PRESETS.map(p => p.name)).size).toBe(5)

    for (const preset of RECIPE_PRESETS) {
      expect(SCENES).toContain(preset.scene)
      expect(preset.summary.trim().length).toBeGreaterThan(8)
      expect(preset.ids.length).toBeGreaterThanOrEqual(4)
      expect(new Set(preset.ids).size).toBe(preset.ids.length)
      for (const id of preset.ids) {
        expect(TERM_BY_ID.has(id), `${preset.id}:${id}`).toBe(true)
      }
    }
  })

  it('全部精选配方均满足零冲突（lintRecipe 为空）且 Showpiece ≤ 2', () => {
    for (const preset of RECIPE_PRESETS) {
      expect(lintRecipe(preset.ids), preset.id).toEqual([])
      const showpieceCount = termsOf(preset.ids).filter(t => t.showpiece).length
      expect(showpieceCount, preset.id).toBeLessThanOrEqual(SHOWPIECE_LIMIT)
    }
  })

  it('全部精选配方健康度均为 100 分 clean 档位', () => {
    for (const preset of RECIPE_PRESETS) {
      const health = scoreRecipeHealth(preset.ids)
      expect(health.score, preset.id).toBe(100)
      expect(health.verdict, preset.id).toBe('clean')
      expect(health.conflictCount, preset.id).toBe(0)
      expect(health.sceneMismatchCount, preset.id).toBe(0)
      expect(health.showpieceLimit, preset.id).toBe(SHOWPIECE_LIMIT)
      expect(health.notes.length, preset.id).toBeGreaterThan(0)
    }
  })

  it('全部精选配方均可经由分享码无损往返', () => {
    for (const preset of RECIPE_PRESETS) {
      const hash = encodeRecipeHash(preset.ids)
      expect(hash.startsWith(RECIPE_HASH_PREFIX)).toBe(true)
      expect(decodeRecipeHash(hash)).toEqual([...preset.ids])
    }
  })

  it('全部精选配方均可经由 JSON 导出与严格导入无损往返', () => {
    for (const preset of RECIPE_PRESETS) {
      const raw = exportRecipeJson(preset.ids, defaultLook, 'dark')
      const res = importRecipeJson(raw)
      expect(res.ok, preset.id).toBe(true)
      if (res.ok) {
        expect(res.ids).toEqual([...preset.ids])
        expect(res.mode).toBe('dark')
        expect(res.look).toEqual(defaultLook)
      }
    }
  })
})

describe('配方健康度评分（scoreRecipeHealth）', () => {
  it('空配方返回 100 分 clean 档位与引导说明', () => {
    const h = scoreRecipeHealth([])
    expect(h).toMatchObject({
      score: 100,
      showpieceCount: 0,
      showpieceLimit: SHOWPIECE_LIMIT,
      conflictCount: 0,
      sceneMismatchCount: 0,
      verdict: 'clean'
    })
    expect(h.notes[0]).toContain('尚未选择')
  })

  it('自动忽略未知 ID 与重复 ID，避免误计 Showpiece 数量', () => {
    const h = scoreRecipeHealth(['spotlight', 'spotlight', 'not-exist', 'border-beam', 'border-beam'])
    expect(h.showpieceCount).toBe(2)
    expect(h.verdict).toBe('clean')
    expect(h.score).toBe(100)
  })

  it('恰好达到 Showpiece 上限（2 个且无互斥）仍保持 clean', () => {
    const h = scoreRecipeHealth(['bento-grid', 'spotlight', 'border-beam', 'spring'])
    expect(h.showpieceCount).toBe(2)
    expect(h.conflictCount).toBe(0)
    expect(h.sceneMismatchCount).toBe(0)
    expect(h.verdict).toBe('clean')
    expect(h.score).toBe(100)
  })

  it('Showpiece 超限光污染（3 个 vs 4 个）判定 overloaded 且随超限递增扣分', () => {
    const three = scoreRecipeHealth(['spotlight', 'border-beam', 'glow'])
    const four = scoreRecipeHealth(['spotlight', 'border-beam', 'glow', 'aurora-gradient'])
    expect(three.showpieceCount).toBe(3)
    expect(three.verdict).toBe('overloaded')
    expect(three.score).toBeLessThan(60)
    expect(four.showpieceCount).toBe(4)
    expect(four.verdict).toBe('overloaded')
    expect(four.score).toBeLessThan(three.score)
  })

  it('单对互斥风格扣分并进入 caution，多对互斥风格进入 overloaded', () => {
    const single = scoreRecipeHealth(['neo-brutalism', 'liquid-glass'])
    expect(single.conflictCount).toBe(1)
    expect(single.verdict).toBe('caution')
    expect(single.score).toBeLessThan(100)
    expect(single.score).toBeGreaterThanOrEqual(60)

    const multi = scoreRecipeHealth(['neo-brutalism', 'liquid-glass', 'neumorphism', 'glassmorphism'])
    expect(multi.conflictCount).toBe(CONFLICTS.length)
    expect(multi.verdict).toBe('overloaded')
    expect(multi.score).toBeLessThan(60)
  })

  it('游戏手感混入通用产品计入 sceneMismatchCount 并进入 caution', () => {
    const one = scoreRecipeHealth(['hitstop', 'debounce'])
    expect(one.sceneMismatchCount).toBe(1)
    expect(one.verdict).toBe('caution')
    expect(one.score).toBeLessThan(100)

    const two = scoreRecipeHealth(['hitstop', 'coyote-time', 'debounce'])
    expect(two.sceneMismatchCount).toBe(2)
    expect(two.score).toBeLessThan(one.score)
  })

  it('超过 10 个普通术语时给出体量精简提示并温和扣分', () => {
    const plainIds = TERMS.filter(t => !t.showpiece && !t.scenes.includes('游戏手感')).slice(0, 12).map(t => t.id)
    const h = scoreRecipeHealth(plainIds)
    expect(h.showpieceCount).toBe(0)
    expect(h.conflictCount).toBe(0)
    expect(h.sceneMismatchCount).toBe(0)
    expect(h.score).toBeLessThan(100)
    expect(h.verdict).toBe('caution')
    expect(h.notes.some(n => n.includes('精简'))).toBe(true)
  })

  it('极端堆砌全部术语时得分钳制在 0..100 且不出现负分', () => {
    const h = scoreRecipeHealth(TERMS.map(t => t.id))
    expect(h.score).toBeGreaterThanOrEqual(0)
    expect(h.score).toBeLessThanOrEqual(100)
    expect(h.verdict).toBe('overloaded')
  })
})

describe('分享码编解码（encodeRecipeHash / decodeRecipeHash）', () => {
  it('空列表或全未知 ID 编码为空串', () => {
    expect(encodeRecipeHash([])).toBe('')
    expect(encodeRecipeHash(['unknown-a', 'unknown-b'])).toBe('')
  })

  it('编码结果为 URL-safe 字符串，无须额外百分号转义', () => {
    const ids = ['bento-grid', 'spotlight', 'spring', 'command-palette']
    const code = encodeRecipeHash(ids)
    expect(code).toMatch(/^[A-Za-z0-9._~-]+$/)
    expect(encodeURIComponent(code)).toBe(code)
    expect(code.startsWith(RECIPE_HASH_PREFIX)).toBe(true)
  })

  it('编码与解码自动去重、清洗未知 ID 并保持首次出现顺序', () => {
    const raw = ['spring', 'ghost-id', 'bento-grid', 'spring', 'invalid', 'debounce']
    const expected = normalizeRecipe(raw)
    expect(encodeRecipeHash(raw)).toBe(`${RECIPE_HASH_PREFIX}spring~bento-grid~debounce`)
    expect(decodeRecipeHash(encodeRecipeHash(raw))).toEqual(expected)
    expect(decodeRecipeHash(`${RECIPE_HASH_PREFIX}spring~unknown~bento-grid~spring~debounce`)).toEqual(expected)
  })

  it('容错解码支持 #、#recipe=、recipe=、URL 编码与逗号分隔形式', () => {
    expect(decodeRecipeHash(`#${RECIPE_HASH_PREFIX}spring~bento-grid`)).toEqual(['spring', 'bento-grid'])
    expect(decodeRecipeHash(`#recipe=${RECIPE_HASH_PREFIX}spring~bento-grid`)).toEqual(['spring', 'bento-grid'])
    expect(decodeRecipeHash(`recipe=${encodeURIComponent(`${RECIPE_HASH_PREFIX}spring~bento-grid`)}`)).toEqual(['spring', 'bento-grid'])
    expect(decodeRecipeHash('spring, bento-grid, fake-id, spring')).toEqual(['spring', 'bento-grid'])
  })

  it('异常输入（空串、非字符串、非法百分号编码、超长输入）安全返回空数组不抛错', () => {
    expect(decodeRecipeHash('')).toEqual([])
    expect(decodeRecipeHash('   ')).toEqual([])
    expect(decodeRecipeHash(null)).toEqual([])
    expect(decodeRecipeHash(undefined)).toEqual([])
    expect(decodeRecipeHash(12345)).toEqual([])
    expect(decodeRecipeHash('%E0%A4%A')).toEqual([])
    expect(decodeRecipeHash(`${RECIPE_HASH_PREFIX}${'spring~'.repeat(1000)}`)).toEqual([])
  })
})

describe('配方 JSON 导入导出（exportRecipeJson / importRecipeJson）', () => {
  it('exportRecipeJson 输出标准 schema、清洗后的 recipe 与完整 theme', () => {
    const text = exportRecipeJson(['spring', 'nope', 'spring', 'bento-grid'], defaultLook, 'light')
    const parsed = JSON.parse(text)
    expect(parsed.schema).toBe(RECIPE_JSON_SCHEMA)
    expect(parsed.recipe).toEqual(['spring', 'bento-grid'])
    expect(parsed.theme).toEqual({
      base: defaultLook.base,
      dims: defaultLook.dims,
      mode: 'light'
    })
  })

  it('空配方导出后也可对称导入', () => {
    const raw = exportRecipeJson([], defaultLook, 'light')
    const res = importRecipeJson(raw)
    expect(res).toEqual({ ok: true, ids: [], look: defaultLook, mode: 'light' })
  })

  it('支持最小合法 JSON（省略可选 theme）并对重复合法 ID 去重', () => {
    const res = importRecipeJson(JSON.stringify({ recipe: ['spring', 'bento-grid', 'spring'] }))
    expect(res).toEqual({ ok: true, ids: ['spring', 'bento-grid'] })
  })

  it('畸形 JSON、空串、非字符串与非对象顶层返回结构化错误而不抛错', () => {
    for (const bad of ['', '   ', '{broken', 'null', '[]', '"spring"', '42', null, undefined, 123]) {
      const res = importRecipeJson(bad)
      expect(res.ok, String(bad)).toBe(false)
      if (!res.ok) expect(res.error.length).toBeGreaterThan(4)
    }
  })

  it('缺少 recipe 数组、含非字符串项或包含未知术语 ID 时严格拒绝', () => {
    const noRecipe = importRecipeJson(JSON.stringify({ schema: RECIPE_JSON_SCHEMA }))
    expect(noRecipe.ok).toBe(false)

    const nonString = importRecipeJson(JSON.stringify({ recipe: ['spring', 42] }))
    expect(nonString.ok).toBe(false)

    const unknownId = importRecipeJson(JSON.stringify({ recipe: ['spring', 'totally-fake-term'] }))
    expect(unknownId.ok).toBe(false)
    if (!unknownId.ok) expect(unknownId.error).toContain('totally-fake-term')
  })

  it('拒绝未知 schema 版本以及非法的 theme.mode 或 theme.dims', () => {
    const badSchema = importRecipeJson(JSON.stringify({ schema: 'other.v9', recipe: ['spring'] }))
    expect(badSchema.ok).toBe(false)

    const badMode = importRecipeJson(JSON.stringify({
      schema: RECIPE_JSON_SCHEMA,
      recipe: ['spring'],
      theme: { base: defaultLook.base, dims: defaultLook.dims, mode: 'sepia' }
    }))
    expect(badMode.ok).toBe(false)

    const badDims = importRecipeJson(JSON.stringify({
      schema: RECIPE_JSON_SCHEMA,
      recipe: ['spring'],
      theme: { base: defaultLook.base, dims: { ...defaultLook.dims, palette: 'unknown-palette' }, mode: 'light' }
    }))
    expect(badDims.ok).toBe(false)
  })

  it('拦截原型污染载荷（__proto__ / constructor / prototype）且不污染 Object.prototype', () => {
    const protoPayload = '{"schema":"ui-design-hub.craft-recipe.v1","recipe":["spring"],"__proto__":{"polluted":true}}'
    const ctorPayload = '{"recipe":["spring"],"theme":{"constructor":{"prototype":{"polluted":true}}}}'
    const nestedProto = '{"recipe":["spring"],"extra":{"prototype":{"hacked":1}}}'

    for (const payload of [protoPayload, ctorPayload, nestedProto]) {
      const res = importRecipeJson(payload)
      expect(res.ok).toBe(false)
      if (!res.ok) expect(res.error).toContain('不安全')
    }
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    expect(({} as Record<string, unknown>).hacked).toBeUndefined()
  })

  it('拒绝超长文本输入与超长 recipe 数组（DoS 防护）', () => {
    const huge = `{"recipe":["spring"],"pad":"${'a'.repeat(MAX_RECIPE_IMPORT_LENGTH + 128)}"}`
    const hugeRes = importRecipeJson(huge)
    expect(hugeRes.ok).toBe(false)
    if (!hugeRes.ok) expect(hugeRes.error).toContain('上限')

    const tooMany = JSON.stringify({ recipe: Array.from({ length: 205 }, () => 'spring') })
    const manyRes = importRecipeJson(tooMany)
    expect(manyRes.ok).toBe(false)
    if (!manyRes.ok) expect(manyRes.error).toContain('上限')
  })

  it('拒绝过深嵌套 JSON 对象', () => {
    const deep = '{"a":'.repeat(14) + '1' + '}'.repeat(14)
    const res = importRecipeJson(deep)
    expect(res.ok).toBe(false)
  })
})

describe('CraftLab 组件 SSR 渲染与 ARIA 无障碍属性', () => {
  const noopSet = vi.fn()
  const noopExport = vi.fn()

  it('桌面态渲染完整工作台：健康度仪表条、5 套精选模板与分享码/JSON 导入导出区', () => {
    const html = renderToStaticMarkup(createElement(CraftLab, {
      look: defaultLook,
      mode: 'light',
      recipe: [],
      setRecipe: noopSet,
      onExport: noopExport,
      mobile: false
    }))

    expect(html).toContain('Craft Lab · 100 术语交互实验室')
    expect(html).toContain('aria-label="配方健康度仪表条"')
    expect(html).toContain('role="meter"')
    expect(html).toContain('aria-valuenow="100"')
    expect(html).toContain('aria-valuemin="0"')
    expect(html).toContain('aria-valuemax="100"')
    expect(html).toContain('role="progressbar"')
    expect(html).toContain('aria-label="Showpiece 预算使用率"')
    expect(html).toContain('aria-label="精选配方模板"')
    for (const preset of RECIPE_PRESETS) {
      expect(html).toContain(preset.name)
      expect(html).toContain(preset.summary)
    }
    expect(html).toContain('aria-label="分享码与 JSON 导入导出"')
    expect(html).toContain('复制分享码')
    expect(html).toContain('复制 JSON')
    expect(html).toContain('校验并导入')
    // label 与 textarea 正确关联
    const labelFor = html.match(/<label for="([^"]+)"[^>]*>粘贴分享码或配方 JSON 导入<\/label>/)
    expect(labelFor?.[1]).toBeTruthy()
    expect(html).toContain(`<textarea id="${labelFor![1]}"`)
  })

  it('选中某套精选模板时仅该模板按钮标记 aria-pressed="true" 并显示「已应用」', () => {
    const target = RECIPE_PRESETS[2]
    const html = renderToStaticMarkup(createElement(CraftLab, {
      look: defaultLook,
      mode: 'light',
      recipe: [...target.ids],
      setRecipe: noopSet,
      onExport: noopExport,
      mobile: false
    }))

    expect(html).toContain('已应用')
    expect(html).toContain(encodeRecipeHash(target.ids))
    expect(html).toContain(`aria-pressed="true"`)
    expect(html).toContain('克制平衡')
  })

  it('过载配方渲染降分后的健康度、已过载徽标、超限提示与 status 警告', () => {
    const overloaded = ['neo-brutalism', 'liquid-glass', 'spotlight', 'border-beam']
    const expectedHealth = scoreRecipeHealth(overloaded)
    const html = renderToStaticMarkup(createElement(CraftLab, {
      look: defaultLook,
      mode: 'light',
      recipe: overloaded,
      setRecipe: noopSet,
      onExport: noopExport,
      mobile: false
    }))

    expect(html).toContain(`aria-valuenow="${expectedHealth.score}"`)
    expect(html).toContain('已过载')
    expect(html).toContain('（超限）')
    expect(html).toContain('role="status"')
    expect(html).toContain('风格互斥')
    expect(html).toContain(encodeRecipeHash(overloaded))
  })

  it('移动端态渲染底部配方入口按钮与精选模板栏，隐藏桌面侧栏 aside', () => {
    const html = renderToStaticMarkup(createElement(CraftLab, {
      look: defaultLook,
      mode: 'light',
      recipe: ['spring', 'bento-grid'],
      setRecipe: noopSet,
      onExport: noopExport,
      mobile: true
    }))

    expect(html).not.toContain('<aside aria-label="配方拼装器"')
    expect(html).toContain('当前配方')
    expect(html).toContain('aria-label="精选配方模板"')
    expect(html).toContain('aria-live="polite"')
  })

  it('深色模式透传主题四维 data 属性、dark 类名与 prefers-reduced-motion 降级类', () => {
    const html = renderToStaticMarkup(createElement(CraftLab, {
      look: defaultLook,
      mode: 'dark',
      recipe: ['spring'],
      setRecipe: noopSet,
      onExport: noopExport,
      mobile: false
    }))

    expect(html).toContain(`data-palette="${defaultLook.dims.palette}"`)
    expect(html).toContain(`data-surface="${defaultLook.dims.surface}"`)
    expect(html).toContain(`data-density="${defaultLook.dims.density}"`)
    expect(html).toContain(`data-typo="${defaultLook.dims.typography}"`)
    expect(html).toContain('dark')
    expect(html).toContain('color-scheme:dark')
    expect(html).toContain('motion-reduce:transition-none')
  })
})
