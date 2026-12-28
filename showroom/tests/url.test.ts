import { describe, expect, it } from 'vitest'
import { catalog, lookOf, lookTitle } from '../src/lib/catalog'
import { decodeLook, decodeState, defaultState, encodeLook, encodeState, VIEWS, type AppState } from '../src/lib/url'
import { dimDiff, distinctness, nearestPreset } from '../src/lib/distance'

const preset = (id: string) => catalog.presets.find(p => p.id === id)!

describe('URL 状态编解码', () => {
  it('术语展厅可分享，禁用分屏且退出后不携带术语参数', () => {
    const state = decodeState('?view=term&term=glassmorphism&split=1')
    expect(state).toMatchObject({ view: 'term', term: 'glassmorphism', split: false })
    expect(encodeState(state)).toContain('view=term&term=glassmorphism')
    expect(decodeState(encodeState(state))).toEqual(state)
    expect(encodeState({ ...state, view: 'browse' })).not.toContain('term=')
  })

  it('未知或缺省术语回退便当网格', () => {
    for (const query of ['view=term&term=unknown', 'view=term', 'view=term&term=']) {
      expect(decodeState(query)).toMatchObject({ view: 'term', term: 'bento-grid' })
    }
  })

  it('全部专属风格页保留预设、默认模式与深浅切换', () => {
    for (const p of catalog.presets) {
      const query = 'preset=' + p.id + '&view=signature'
      const state = decodeState('?' + query)
      expect(state).toMatchObject({ look: lookOf(p), view: 'signature', mode: p.defaultMode })
      expect(encodeState(state)).toBe(query)
      const mode = p.defaultMode === 'dark' ? 'light' : 'dark'
      expect(decodeState(encodeState({ ...state, mode })).mode).toBe(mode)
    }
  })

  it('纯预设只写 preset，默认值不入 URL', () => {
    const s: AppState = { ...defaultState(), look: lookOf(preset('READ-04')), mode: 'light' }
    expect(encodeState(s)).toBe('preset=READ-04')
  })
  it('自定义组合只写与基准预设不同的维度，并能往返', () => {
    const s: AppState = {
      ...defaultState(), look: { base: 'READ-04', dims: { ...preset('READ-04').dims, surface: 'soft' } },
      mode: 'dark', split: true, page: 'form', vp: 390, view: 'export'
    }
    const q = encodeState(s)
    expect(q).toBe('preset=READ-04&surface=soft&mode=dark&split=1&page=form&vp=390&view=export')
    const back = decodeState('?' + q)
    expect(back.look).toEqual(s.look)
    expect({ ...back, cells: s.cells }).toEqual(s)
    expect(lookTitle(back.look)).toBe('READ-04 + Surface: soft')
  })
  it('深色优先预设（DATA-11）不写 mode=dark', () => {
    const s: AppState = { ...defaultState(), look: lookOf(preset('DATA-11')), mode: 'dark' }
    expect(encodeState(s)).toBe('preset=DATA-11')
    expect(decodeState('preset=DATA-11').mode).toBe('dark')
  })
  it('只给四维参数时以最近预设为基准', () => {
    const s = decodeState('palette=paper&surface=paper&density=spacious&typo=song-kai')
    expect(s.look.base).toBe('READ-04')
    expect(lookTitle(s.look)).toBe('READ-04 宣纸书房')
  })
  it('非法值回退为默认，不抛异常', () => {
    const s = decodeState('preset=NOPE&palette=xx&vp=1234&page=hack&view=zzz&mode=blue')
    expect(s).toEqual(defaultState())
  })
  it('对比模式宫格往返', () => {
    const cells = [lookOf(preset('GOV-01')), { base: 'PRO-02', dims: { ...preset('PRO-02').dims, density: 'spacious' } },
      lookOf(preset('DATA-11')), lookOf(preset('CRE-09'))]
    const s: AppState = { ...defaultState(), view: 'compare', grid: 4, cells }
    const q = encodeState(s)
    expect(q).toContain('cells=GOV-01%2Cgraphite.flat.spacious.mono-tech%2CDATA-11%2CCRE-09')
    const back = decodeState(q)
    expect(back.cells.map(c => c.dims)).toEqual(cells.map(c => c.dims))
    expect(back.grid).toBe(4)
  })
  it('单元格编解码', () => {
    expect(encodeLook(lookOf(preset('MOB-14')))).toBe('MOB-14')
    expect(decodeLook('graphite.soft.compact.humanist')?.dims.surface).toBe('soft')
    expect(decodeLook('graphite.soft.compact')).toBeUndefined()
    expect(decodeLook('graphite.soft.compact.comic')).toBeUndefined()
  })
  it('支持 mobile 与 datawall 样板页 URL 往返', () => {
    for (const page of ['mobile', 'datawall'] as const) {
      const s: AppState = { ...defaultState(), page, vp: page === 'mobile' ? 390 : 1440 }
      const q = encodeState(s)
      expect(q).toContain(`page=${page}`)
      expect(decodeState('?' + q).page).toBe(page)
    }
  })
})

describe('组件与区块路由', () => {
  it.each(['all', 'classic-core', 'popular-motion', 'page-block'])('分类 %s 与自定义换肤往返', category => {
    const state = decodeState('?view=components&category=' + category + '&mode=dark&density=compact&split=1')
    expect(state).toMatchObject({ view: 'components', category, component: '', split: false, mode: 'dark' })
    expect(state.look.dims.density).toBe('compact')
    expect(decodeState(encodeState(state))).toEqual(state)
  })
  it('单项链接打开检查器，离开时不泄漏参数', () => {
    const state = decodeState('?view=components&component=block-app-shell&category=page-block')
    expect(state.component).toBe('block-app-shell')
    expect(decodeState(encodeState(state))).toEqual(state)
    expect(encodeState({ ...state, view: 'browse' })).not.toMatch(/component=|category=/)
    expect(decodeState('?view=term&component=button-group&category=classic-core')).toMatchObject({ component: '', category: 'all' })
  })
  it('非法分类回退全部，未知或与分类冲突的 ID 关闭检查器', () => {
    expect(decodeState('view=components&category=invalid&component=spotlight-card')).toMatchObject({ category: 'all', component: 'spotlight-card' })
    for (const id of ['unknown', '__proto__', 'block-app-shell', 'button-group%26x']) {
      const state = decodeState('view=components&category=classic-core&component=' + id)
      expect(state.component).toBe('')
      expect(encodeState(state)).not.toContain('component=')
    }
  })
})

describe('区块拼装台路由', () => {
  it('与自定义换肤往返，禁用分屏，不携带其他视图的参数', () => {
    const state = decodeState('?view=composer&mode=dark&density=compact&split=1&category=page-block&component=block-app-shell&term=glow')
    expect(state).toMatchObject({ view: 'composer', mode: 'dark', split: false, category: 'all', component: '' })
    expect(state.look.dims.density).toBe('compact')
    const query = encodeState(state)
    expect(query).toContain('view=composer')
    expect(query).not.toMatch(/split=|category=|component=|term=/)
    expect(decodeState(query)).toMatchObject({ view: 'composer', look: state.look, mode: 'dark' })
  })
  it('既有视图顺序与默认视图不变', () => {
    expect(VIEWS).toEqual(['browse', 'samples', 'compare', 'blind', 'export', 'craft', 'signature', 'term', 'components', 'composer', 'synthesizer'])
    expect(defaultState().view).toBe('browse')
    expect(decodeState('?view=Composer').view).toBe('browse')
  })
})

describe('维度距离', () => {
  it('dimDiff 与最近预设', () => {
    const d = { ...preset('READ-04').dims, surface: 'soft' }
    expect(dimDiff(d, preset('READ-04').dims)).toEqual(['surface'])
    expect(nearestPreset(d).preset.id).toBe('READ-04')
    expect(nearestPreset(preset('PRO-15').dims).diff).toEqual([])
  })
  it('区分度门槛：与所有预设至少 2 维不同', () => {
    expect(distinctness({ ...preset('READ-04').dims, surface: 'soft' }).ok).toBe(false)
    expect(distinctness({ palette: 'plum', surface: 'brutal', density: 'spacious', typography: 'mono-tech' }).ok).toBe(true)
  })
  it('术语展厅可分享，禁用分屏且退出后不携带术语参数', () => {
    const state = decodeState('?view=term&term=glassmorphism&split=1')
    expect(state).toMatchObject({ view: 'term', term: 'glassmorphism', split: false })
    expect(encodeState(state)).toContain('view=term&term=glassmorphism')
    expect(decodeState(encodeState(state))).toEqual(state)
    expect(encodeState({ ...state, view: 'browse' })).not.toContain('term=')
  })

  it('未知或缺省术语回退便当网格', () => {
    for (const query of ['view=term&term=unknown', 'view=term', 'view=term&term=']) {
      expect(decodeState(query)).toMatchObject({ view: 'term', term: 'bento-grid' })
    }
  })

  it('全部预设两两至少 2 维不同', () => {
    for (const a of catalog.presets) for (const b of catalog.presets) {
      if (a !== b) expect(dimDiff(a.dims, b.dims).length).toBeGreaterThanOrEqual(2)
    }
  })
})

it('展厅注册表覆盖全部术语，未合入独立页时可直接渲染互动舞台', async () => {
  const { createElement } = await import('react')
  const { renderToStaticMarkup } = await import('react-dom/server')
  const { TERMS } = await import('../src/craft/catalog')
  const { termPages } = await import('../src/term-pages')
  const { TermShowcasePage } = await import('../src/shell/TermShowcaseView')
  expect([...termPages.keys()]).toEqual(TERMS.map(t => t.id))
  for (const term of TERMS) {
    const state = decodeState('?view=term&term=' + term.id)
    expect(state.term).toBe(term.id)
    if (termPages.get(term.id) !== null) continue
    const html = renderToStaticMarkup(createElement(TermShowcasePage, { state }))
    expect(html, term.id).toContain('aria-label="互动演示"')
    expect(html, term.id).toContain(term.zh)
  }
})
