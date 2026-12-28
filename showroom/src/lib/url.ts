import registry from '../generated/components-catalog.json'
import { TERM_BY_ID } from '../craft/catalog'
import { AXES, catalog, findPreset, lookOf, option, sameDims, type Catalog, type Dims, type Look, type Mode } from './catalog'
import { nearestPreset } from './distance'

export const VIEWS = ['browse', 'samples', 'compare', 'blind', 'export', 'craft', 'signature', 'term', 'components', 'composer', 'synthesizer'] as const

export const COMPONENT_CATEGORIES = ['all', 'classic-core', 'popular-motion', 'page-block'] as const
export type ComponentCategory = (typeof COMPONENT_CATEGORIES)[number]
export const CATEGORY_NAMES = {
  all: '全部', 'classic-core': '经典核心', 'popular-motion': '热门动效', 'page-block': '页面区块'
}
export const COMPONENT_FILTERS = COMPONENT_CATEGORIES.map(id => ({
  id, label: CATEGORY_NAMES[id], count: registry.items.filter(item => id === 'all' || item.category === id).length
}))

function componentRoute(category: string | null, component: string | null) {
  const filter = oneOf(COMPONENT_CATEGORIES, category) ?? 'all'
  const entry = registry.items.find(item => item.id === component && (filter === 'all' || item.category === filter))
  return { category: filter, component: entry?.id ?? '' }
}
export type View = (typeof VIEWS)[number]
export const PAGES = ['dashboard', 'states', 'form', 'reading', 'bento', 'mobile', 'datawall'] as const
export type Page = (typeof PAGES)[number]
export const VIEWPORTS = [1440, 768, 390] as const
export type Viewport = (typeof VIEWPORTS)[number]
export const VIEWPORT_HEIGHT: Record<Viewport, number> = { 1440: 900, 768: 1024, 390: 844 }

export const PAGE_LABEL: Record<Page, string> = {
  dashboard: '工作台',
  states: '状态墙',
  form: '表单',
  reading: '长文',
  bento: 'Bento 展示台',
  mobile: '移动端',
  datawall: '数据大屏'
}

export interface AppState {
  look: Look
  mode: Mode
  split: boolean
  page: Page
  vp: Viewport
  term: string
  category: ComponentCategory
  component: string
  view: View
  grid: 2 | 4
  cells: Look[]
}

/** URL 中用的维度参数名（typography 缩写为 typo，与 data-typo 一致） */
export const PARAM: Record<(typeof AXES)[number], string> = {
  palette: 'palette', surface: 'surface', density: 'density', typography: 'typo'
}

export function defaultState(cat: Catalog = catalog): AppState {
  const preset = cat.presets[0]
  return {
    look: lookOf(preset), mode: preset.defaultMode, split: false, page: 'dashboard', vp: 1440,
    view: 'browse', category: 'all', component: '', term: 'bento-grid', grid: 2, cells: defaultCells(4, preset.id, cat)
  }
}

export function defaultCells(n: number, current: string, cat: Catalog = catalog): Look[] {
  const start = Math.max(0, cat.presets.findIndex(p => p.id === current))
  return Array.from({ length: n }, (_, i) => lookOf(cat.presets[(start + i) % cat.presets.length]))
}

/** 单元格编码：与预设完全一致时写预设 ID，否则写 palette.surface.density.typo */
export function encodeLook(look: Look, cat: Catalog = catalog) {
  const preset = findPreset(look.base, cat)
  if (preset && sameDims(preset.dims, look.dims)) return preset.id
  return AXES.map(k => look.dims[k]).join('.')
}

export function decodeLook(token: string, cat: Catalog = catalog): Look | undefined {
  const preset = findPreset(token, cat)
  if (preset) return lookOf(preset)
  const parts = token.split('.')
  if (parts.length !== 4) return undefined
  const dims = Object.fromEntries(AXES.map((k, i) => [k, parts[i]])) as Dims
  if (!AXES.every(k => option(k, dims[k], cat))) return undefined
  return { base: nearestPreset(dims, cat).preset.id, dims }
}

export function encodeState(state: AppState, cat: Catalog = catalog): string {
  const q = new URLSearchParams()
  const preset = findPreset(state.look.base, cat) ?? cat.presets[0]
  q.set('preset', preset.id)
  for (const k of AXES) if (state.look.dims[k] !== preset.dims[k]) q.set(PARAM[k], state.look.dims[k])
  if (state.mode !== preset.defaultMode) q.set('mode', state.mode)
  if (state.split && state.view !== 'term' && state.view !== 'components' && state.view !== 'composer') q.set('split', '1')
  if (state.page !== 'dashboard') q.set('page', state.page)
  if (state.vp !== 1440) q.set('vp', String(state.vp))
  if (state.view !== 'browse') q.set('view', state.view)
  if (state.view === 'term') q.set('term', state.term)
  if (state.view === 'components') {
    const { category, component } = componentRoute(state.category, state.component)
    if (component) q.set('component', component)
    if (category !== 'all') q.set('category', category)
  }
  if (state.view === 'compare') {
    q.set('grid', String(state.grid))
    q.set('cells', state.cells.slice(0, state.grid).map(c => encodeLook(c, cat)).join(','))
  }
  return q.toString()
}

const oneOf = <T,>(list: readonly T[], value: unknown): T | undefined =>
  list.find(item => String(item) === value)

export function decodeState(search: string, cat: Catalog = catalog): AppState {
  const q = new URLSearchParams(search)
  const base = defaultState(cat)
  const explicit = findPreset(q.get('preset'), cat)
  const seed = explicit ?? cat.presets[0]
  const dims = { ...seed.dims }
  let touched = false
  for (const k of AXES) {
    const v = q.get(PARAM[k]) ?? (k === 'typography' ? q.get('typography') : null)
    if (v && option(k, v, cat)) { dims[k] = v; touched = true }
  }
  const presetId = explicit ? explicit.id : touched ? nearestPreset(dims, cat).preset.id : seed.id
  const preset = findPreset(presetId, cat)!
  const view = oneOf(VIEWS, q.get('view')) ?? 'browse'
  const term = q.get('term') ?? ''
  const grid = q.get('grid') === '4' ? 4 : 2
  const decoded = (q.get('cells') ?? '').split(',').filter(Boolean).map(t => decodeLook(t, cat))
    .filter((l): l is Look => !!l)
  const cells = [...decoded, ...defaultCells(4, preset.id, cat).slice(decoded.length)].slice(0, 4)
  return {
    look: view === 'signature' ? lookOf(preset) : { base: preset.id, dims },
    mode: oneOf(['light', 'dark'] as const, q.get('mode')) ?? preset.defaultMode,
    term: TERM_BY_ID.has(term) ? term : base.term,
    ...componentRoute(view === 'components' ? q.get('category') : null, view === 'components' ? q.get('component') : null),
    split: view !== 'components' && view !== 'composer' && view !== 'signature' && view !== 'term' && q.get('split') === '1',
    page: oneOf(PAGES, q.get('page')) ?? base.page,
    vp: oneOf(VIEWPORTS, q.get('vp')) ?? base.vp,
    view,
    grid,
    cells
  }
}

/** 样板页 iframe 的地址：只带主题与页面参数，iframe 内部也能独立打开复现 */
export function frameQuery(look: Look, mode: Mode, page: Page) {
  const q = new URLSearchParams({ page, mode })
  for (const k of AXES) q.set(PARAM[k], look.dims[k])
  return q.toString()
}
