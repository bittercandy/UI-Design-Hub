// 区块拼装工作台（Section Composer）纯逻辑引擎：状态操作、序列化、CLI 命令与整页 HTML 生成。
// 全部函数无副作用、不依赖 DOM；操作无效（未知 ID、越界、达到上限）时原样返回传入的 state。
import registry from '../generated/components-catalog.json'
import { MODES, catalog, findPreset, type Dims, type Mode } from './catalog'
import { kit } from './exporters'
import { escapeHtml } from './starter'
import { getTasteContract } from './taste-contracts'

export interface ComposerSection {
  /** 实例 ID：同一区块可出现多次，仅用于定位，不进入 URL 和导出文件 */
  readonly id: string
  readonly blockId: string
}

export interface ComposerTemplate {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly blockIds: readonly string[]
}

export interface ComposerState {
  readonly preset: string
  readonly mode: Mode
  readonly sections: readonly ComposerSection[]
}

export type MoveTarget = 'up' | 'down' | number

/** 单页区块上限：避免恶意或损坏的链接生成超大页面 */
export const MAX_SECTIONS = 40

export const COMPOSER_BLOCKS = registry.items.filter(item => item.kind === 'block')
const blockById = new Map(COMPOSER_BLOCKS.map(block => [block.id, block]))

export const COMPOSER_TEMPLATES: readonly ComposerTemplate[] = [
  {
    id: 'saas-website',
    name: 'SaaS 产品官网',
    description: '从首屏、特性到定价与答疑',
    blockIds: ['block-hero-cta', 'block-feature-bento', 'block-testimonial-wall', 'block-pricing-tiers', 'block-faq-help-center']
  },
  {
    id: 'ai-landing',
    name: 'AI 工作台落地页',
    description: '演示对话、编排与提示词库',
    blockIds: ['block-bento-hero-showcase', 'block-ai-chat-workspace', 'block-ai-workflow-builder', 'block-ai-prompt-library-gallery', 'block-pricing-comparison-matrix']
  },
  {
    id: 'admin-overview',
    name: '企业后台总览',
    description: '导航、指标、漏斗、成员与审计',
    blockIds: ['block-app-shell', 'block-dashboard-kpi', 'block-analytics-funnel-report', 'block-team-members-rbac', 'block-team-activity-audit-feed']
  },
  {
    id: 'docs-changelog',
    name: '开发文档与更新日志',
    description: '文档、接口试运行、版本与状态',
    blockIds: ['block-developer-docs-hub', 'block-docs-api-reference-split', 'block-changelog-timeline', 'block-incident-status-page', 'block-faq-help-center']
  }
]

// 契约给出密度等级，没有规定区块数。以下为整页建议范围，不限制拼装或导出。
const densityRanges = { compact: [3, 9], comfortable: [2, 6], spacious: [1, 4] } as const
const showpieces = new Set(registry.items.filter(item => item.tier === 'showpiece').map(item => item.id))

// 注册表没有结构化场景标签。只匹配用途明确的区块与契约中的场景描述，不匹配后面的改用建议。
const sceneSignals: readonly [RegExp, RegExp][] = [
  [/-hero-/, /产品官网|品牌宣传页|品牌页|网页落地页|活动专题/],
  [/^block-(dashboard-kpi|command-dashboard-grid|analytics-)/, /后台|经营报表|图表页/],
  [/^block-(deployment-pipeline-console|feature-flags-console|webhook-events-debugger)/, /开发者控制台|运维面板|后台工具/],
  [/^block-(developer-docs-hub|docs-api-reference-split)/, /接口文档|帮助文档/],
  [/^block-blog-editorial-reader$/, /长文/],
  [/^block-(product-detail-gallery|ecommerce-cart-drawer-page)/, /商品页|商品图片|电商列表/],
  [/^block-(billing-invoices|invoice-editor-preview)/, /财务对账|财务页面/],
  [/^block-(data-import-mapper|multi-step-survey-form)/, /表单录入|后台录入/],
  [/^block-observability-traces-panel$/, /实时监控|监控屏|值守面板/]
]

/** 保留区块实例顺序。可附带导出清单中的组件 ID，它们只参与 Showpiece 计数。 */
export function evaluateComposerTaste(presetId: string, blockIds: readonly string[], mode?: Mode) {
  const preset = findPreset(presetId) ?? catalog.presets[0]
  const contract = getTasteContract(preset.id)
  if (!contract) throw new Error(`缺少预设审美契约：${preset.id}`)
  const { densityRhythm, typeAndContrastAnchors, unsuitableScenes, recommendedPairs } = contract
  const { level, whitespace, singleScreenFocus } = densityRhythm
  const { maxShowpiecePerPage, l1Scale, bodyScale } = typeAndContrastAnchors
  const blocks = blockIds.filter(id => blockById.has(id))
  const showpieceCount = blockIds.filter(id => showpieces.has(id)).length
  const [min, max] = densityRanges[level]
  const densityStatus = blocks.length < min ? '过稀' : blocks.length > max ? '过密' : '适中'
  const warnings: string[] = []
  let score = 100
  const excess = showpieceCount - maxShowpiecePerPage
  if (excess > 0) {
    warnings.push(`Showpiece 超限（${showpieceCount}/${maxShowpiecePerPage}），请移除 ${excess} 项特效。`)
    score -= 25 * excess
  }
  for (const [label, pattern] of [['Hero', /-hero-/], ['Auth', /^block-auth-/]] as const) {
    const count = blocks.filter(id => pattern.test(id)).length
    if (count > 1) {
      warnings.push(`${label} 区块重复 ${count} 次，请只保留一个。`)
      score -= 20 * (count - 1)
    }
  }
  const focus = blocks.find(id => id !== 'block-app-shell' && id !== 'block-empty-error')
  if (!focus) {
    warnings.push('缺少核心内容重心，请加入承载主要任务的区块。')
    score -= 40
  }
  if (densityStatus !== '适中') {
    warnings.push(`页面${densityStatus}，按当前预设建议保留 ${min}–${max} 个区块。`)
    score -= 10
  }
  for (const scene of unsuitableScenes) {
    const conflict = blocks.find(id => !recommendedPairs.blocks.includes(id) &&
      sceneSignals.some(([block, pattern]) => block.test(id) && pattern.test(scene.split('，')[0])))
    if (!conflict) continue
    warnings.push(`「${blockById.get(conflict)!.name}」可能与 ${preset.id} 不适用场景冲突：${scene}。`)
    score -= 15
  }

  const colors = kit.sets.palette[preset.dims.palette][mode ?? preset.defaultMode].vars
  const accent = colors['--primary'] === colors['--brand'] ? '--primary' : '--brand'
  const preflightBrief = [
    `1. 主背景与强调色：${preset.id} 用 \`var(--background)\`（${colors['--background']}），仅首要操作用 \`var(${accent})\`（${colors[accent]}）。`,
    `2. 字号层级与密度：L1 ${l1Scale}，正文 ${bodyScale}。密度 ${level}，留白 ${whitespace}，当前 ${blocks.length} 个区块（${densityStatus}）。`,
    `3. 首屏焦点：${focus ? '「' + blockById.get(focus)!.name + '」' : '待补充核心内容'}。${singleScreenFocus}`,
    `4. 砍掉的装饰：去掉渐变文字和霓虹边框，Showpiece 最多 ${maxShowpiecePerPage} 项（当前 ${showpieceCount} 项）。${contract.antiPatterns[0]}`
  ].join('\n')
  return { score: blocks.length ? Math.max(0, score) : 0, densityStatus, showpieceCount, maxShowpiecePerPage, warnings, preflightBrief }
}

// ———————————————————————————————— 状态操作 ————————————————————————————————

function nextNumber(sections: readonly ComposerSection[]): number {
  return sections.reduce((max, { id }) => Math.max(max, Number(/^s(\d{1,9})$/.exec(id)?.[1] ?? 0)), 0) + 1
}

function toSections(blockIds: readonly unknown[]): ComposerSection[] {
  return blockIds
    .filter((id): id is string => typeof id === 'string' && blockById.has(id))
    .slice(0, MAX_SECTIONS)
    .map((blockId, index) => ({ id: `s${index + 1}`, blockId }))
}

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max)

function insert(state: ComposerState, blockId: string, index: number): ComposerState {
  if (!blockById.has(blockId) || state.sections.length >= MAX_SECTIONS || !Number.isInteger(index)) return state
  const section = { id: `s${nextNumber(state.sections)}`, blockId }
  return { ...state, sections: state.sections.toSpliced(clamp(index, state.sections.length), 0, section) }
}

export function createComposerState(presetId?: string, mode?: Mode): ComposerState {
  const preset = findPreset(presetId) ?? catalog.presets[0]
  return { preset: preset.id, mode: mode ?? preset.defaultMode, sections: [] }
}

/** 默认追加到末尾；index 越界时收敛到首尾 */
export function addSection(state: ComposerState, blockId: string, index = state.sections.length): ComposerState {
  return insert(state, blockId, index)
}

export function removeSection(state: ComposerState, sectionId: string): ComposerState {
  const sections = state.sections.filter(section => section.id !== sectionId)
  return sections.length === state.sections.length ? state : { ...state, sections }
}

/** 上移 / 下移一位，或移动到指定索引（越界时收敛到首尾） */
export function moveSection(state: ComposerState, sectionId: string, target: MoveTarget): ComposerState {
  const from = state.sections.findIndex(section => section.id === sectionId)
  const wanted = target === 'up' ? from - 1 : target === 'down' ? from + 1 : target
  if (from < 0 || !Number.isInteger(wanted)) return state
  const to = clamp(wanted, state.sections.length - 1)
  if (to === from) return state
  const sections = state.sections.toSpliced(from, 1).toSpliced(to, 0, state.sections[from])
  return { ...state, sections }
}

/** 副本紧跟在原区块之后 */
export function duplicateSection(state: ComposerState, sectionId: string): ComposerState {
  const index = state.sections.findIndex(section => section.id === sectionId)
  return index < 0 ? state : insert(state, state.sections[index].blockId, index + 1)
}

/** 用模板替换全部区块，保留当前预设与模式 */
export function applyTemplate(state: ComposerState, templateId: string): ComposerState {
  const template = COMPOSER_TEMPLATES.find(item => item.id === templateId)
  return template ? { ...state, sections: toSections(template.blockIds) } : state
}

export function clearSections(state: ComposerState): ComposerState {
  return state.sections.length ? { ...state, sections: [] } : state
}

// ———————————————————————————————— 序列化 ————————————————————————————————

/** 默认输出 URL 查询串（不含 ?）；'json' 输出 JSON 文本。实例 ID 不写入，读取时重新编号 */
export function serializeComposerState(state: ComposerState, format: 'query' | 'json' = 'query'): string {
  const { preset, mode } = state
  const blocks = state.sections.map(section => section.blockId)
  if (format === 'json') return JSON.stringify({ preset, mode, blocks })
  const query = new URLSearchParams({ preset, mode })
  if (blocks.length) query.set('blocks', blocks.join(','))
  return query.toString()
}

function readFields(input: unknown): Record<string, unknown> {
  if (typeof input !== 'string') return input && typeof input === 'object' ? input as Record<string, unknown> : {}
  const text = input.trim()
  if (/^[{["]/.test(text)) {
    try {
      const data: unknown = JSON.parse(text)
      return typeof data === 'string' ? {} : readFields(data)
    } catch {
      return {}
    }
  }
  const query = new URLSearchParams(text.replace(/^[?#]/, ''))
  return { preset: query.get('preset'), mode: query.get('mode'), blocks: query.get('blocks')?.split(',') }
}

/** 接受查询串（可带 ? 或 #）、JSON 文本或已解析的对象。永不抛错：未知预设与模式回退默认值，未知区块丢弃 */
export function parseComposerState(input: unknown): ComposerState {
  const { preset, mode, blocks } = readFields(input)
  const base = createComposerState(
    typeof preset === 'string' ? preset : undefined,
    MODES.find(item => item === mode)
  )
  return { ...base, sections: Array.isArray(blocks) ? toSections(blocks) : [] }
}

// ———————————————————————————————— 分享链接 ————————————————————————————————

export const COMPOSER_VIEWPORTS = ['1440', '768', '390'] as const
export type ComposerViewport = (typeof COMPOSER_VIEWPORTS)[number]

export interface ComposerUrlState {
  readonly preset: string
  readonly blockIds: readonly string[]
  readonly viewport: ComposerViewport
}

/** null 表示链接没有给出该项或取值无效，由调用方决定回退；blockIds 为空数组表示分享的就是空画布 */
export interface ComposerUrlFields {
  readonly preset: string | null
  readonly blockIds: readonly string[] | null
  readonly viewport: ComposerViewport | null
}

const knownBlockIds = (ids: readonly unknown[]) => toSections(ids).map(section => section.blockId)

/**
 * 生成拼装台地址的查询串（不含 ?）。以 current 为底，保留 mode、四维微调等主应用参数，
 * 只改写 view / preset / blocks / vp；同样的输入得到同样的输出，重复执行结果不变。
 * 无效预设与视口回退默认值，未知区块不写入。
 */
export function serializeComposerUrl({ preset, blockIds, viewport }: ComposerUrlState, current = ''): string {
  const query = new URLSearchParams(current)
  query.set('view', 'composer')
  query.set('preset', createComposerState(preset).preset)
  query.set('blocks', knownBlockIds(blockIds).join(','))
  query.set('vp', COMPOSER_VIEWPORTS.find(item => item === viewport) ?? COMPOSER_VIEWPORTS[0])
  return query.toString()
}

/** 严格校验、永不抛错：未知区块逐个丢弃；写了区块但全部无效时视为没有给出，避免坏链接显示成空画布 */
export function deserializeComposerUrl(search: string): ComposerUrlFields {
  const query = new URLSearchParams(search)
  const raw = query.get('blocks')
  const blockIds = raw === null ? [] : knownBlockIds(raw.split(','))
  return {
    preset: findPreset(query.get('preset') ?? undefined)?.id ?? null,
    blockIds: raw === '' || blockIds.length ? blockIds : null,
    viewport: COMPOSER_VIEWPORTS.find(item => item === query.get('vp')) ?? null
  }
}

// ———————————————————————————————— CLI 命令 ————————————————————————————————

function resolveTheme(presetId: string, mode: Mode) {
  const preset = findPreset(presetId)
  if (!preset || !MODES.includes(mode)) throw new Error('无效预设或模式')
  return preset
}

/** 命令会被直接粘贴到终端：只写入注册表中存在的 ID，重复区块按首次出现去重 */
export function buildComposerCliCommand(presetId: string, mode: Mode, blockIds: readonly string[]): string {
  const preset = resolveTheme(presetId, mode)
  const blocks = [...new Set(blockIds)].filter(id => blockById.has(id))
  const parts = ['node scripts/hub.mjs export', `--preset ${preset.id}`, `--mode ${mode}`]
  if (blocks.length) parts.push(`--blocks ${blocks.join(',')}`)
  return [...parts, '--to ./design'].join(' ')
}

// ———————————————————————————————— 整页 HTML ————————————————————————————————

// 与 lib/starter 的同名私有函数一致；单测逐字节核对 tokens.css，防止两处走样。
function tokensCss(dims: Dims, mode: Mode): string {
  const { base, palette, surface, density, typography } = kit.sets
  const block = (selector: string, variant: Mode) => {
    const vars = {
      ...palette[dims.palette][variant].vars, ...base.vars, ...surface[dims.surface].vars,
      ...density[dims.density].vars, ...typography[dims.typography].vars
    }
    return `${selector} {\n${Object.entries(vars).map(([key, value]) => `  ${key}: ${value};`).join('\n')}\n}\n`
  }
  const dark = mode === 'dark' ? ':root:where(:not(.light)),\n.dark' : '.dark'
  return (block(':root', 'light') + '\n' + block(dark, 'dark')).replaceAll('<', '\\3c ')
}

/**
 * 整页样式。注册表 snippet 只用内联 Token 声明颜色角色（card / surface-sunken / *-foreground），
 * 这里按这些角色补齐间距、边框与响应式布局，因此新上架的区块无需逐个适配。
 */
export const COMPOSER_PAGE_CSS = `
* { box-sizing: border-box; }
html.light { color-scheme: light; }
html.dark { color-scheme: dark; }
body {
  margin: 0; color: var(--foreground); background: var(--background) var(--surface-texture);
  font-family: var(--typo-body); font-weight: var(--typo-weight-body);
  font-size: var(--density-text-base); line-height: var(--density-leading); overflow-wrap: anywhere;
}
h1, h2, h3, h4, p, ul, ol, dl, dd, figure, blockquote, pre { margin: 0; }
h1, h2, h3, h4, blockquote, .section > section[aria-label]::before {
  font-family: var(--typo-heading); font-weight: var(--typo-weight-heading);
  letter-spacing: var(--typo-tracking-heading); line-height: 1.25; text-wrap: balance;
}
h1 { font-size: calc(var(--density-text-base) * 3.6); line-height: 1.1; }
h2, .section > section[aria-label]::before { font-size: calc(var(--density-text-base) * 1.9); }
h3, blockquote { font-size: calc(var(--density-text-base) * 1.3); }
:is(article, aside, section section, [role="group"]) h2 { font-size: calc(var(--density-text-base) * 1.3); }
h4 { font-size: calc(var(--density-text-base) * 1.1); }
p { max-width: 42em; }
p[style*="background"] { max-width: none; }
.section :is(section, form) > label { max-width: 42rem; }
.sr-only {
  position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden;
  clip-path: inset(50%); white-space: nowrap;
}
.empty { max-width: 34em; margin: 0 auto; padding: calc(var(--density-unit) * 40) 5%; display: grid; gap: calc(var(--density-unit) * 3); }

/* 区块外框：根元素默认单列；并列的容器（两个或三个以上）自动分栏，标题与操作整行 */
.section {
  max-width: 76rem; margin: 0 auto;
  padding: calc(var(--density-unit) * 14) max(1rem, 4%);
}
.section + .section { padding-top: calc(var(--density-unit) * 6); }
.section > :where(section, header, form) {
  display: grid; gap: calc(var(--density-unit) * 5) !important; grid-template-columns: minmax(0, 1fr);
}
.section > * > * { grid-column: 1 / -1; min-width: 0; }
.section > * > :is(article, aside, figure, section, div:not([role]), [role="group"]) { grid-column: auto; }
.section > * > button { justify-self: start; }
@media (min-width: 48.01rem) {
  .section > :where(:has(> :is(article, aside, figure, section, div:not([role]), [role="group"]) ~ :is(article, aside, figure, section, div:not([role]), [role="group"]))) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .section > :where(:has(> :is(article, figure, [role="group"]) ~ :is(article, figure, [role="group"]) ~ :is(article, figure, [role="group"]))) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
/* 只有无障碍名称、没有可见标题的区块，把名称显示为标题；替代文本留空，读屏不会重复朗读 */
.section > section[aria-label]:not(:has(> :is(h1, h2)))::before {
  content: attr(aria-label); content: attr(aria-label) / ""; grid-column: 1 / -1;
}

/* 容器内部节奏 */
.section :is(article, aside, form, figure), .section > * > div:not([role]), .section > section > section {
  display: grid; gap: calc(var(--density-unit) * 3); align-content: start; justify-items: start; min-width: 0;
}
.section :is(form, article, aside, div, section) > :is(ul, ol, dl, table, pre, p, div, article, form, fieldset, label, section, [role="log"]) { justify-self: stretch; }
.section :is(section, article, div, aside, form, figure, ul, dl, nav, table, p, li, h2, label):is(
  [style*="background:var(--card)"], [style*="background:var(--surface-sunken)"], [style*="background:var(--secondary)"],
  [style*="background:var(--primary)"], [style*="background:var(--warning)"], [style*="background:var(--foreground)"]
) { padding: calc(var(--density-unit) * 5); border-radius: var(--radius); }
.section > :is(section, header, form)[style*="background:var(--card)"],
.section :is(article, div, aside, form, figure, dl, table, ul)[style*="background:var(--card)"] {
  border: var(--surface-border-width) solid var(--border); box-shadow: var(--surface-shadow-md);
}
.section article:has(> mark) { display: block; }
.section [role="log"] { display: grid; gap: calc(var(--density-unit) * 2); }
.section :is(p, label, li)[style*="background"] { padding: calc(var(--density-unit) * 2) calc(var(--density-unit) * 3); }
.section :is(div, section)[style*="surface-sunken"] :is(article, li)[style*="background:var(--card)"] { box-shadow: var(--surface-shadow-sm); }

/* 列表、步骤、指标 */
ul, ol { list-style: none; padding: 0; }
.section :is(ul, ol) { display: grid; gap: calc(var(--density-unit) * 3); }
.section li { display: flex; flex-wrap: wrap; align-items: center; gap: calc(var(--density-unit) * 2) calc(var(--density-unit) * 3); min-width: 0; }
.section li > :is(h2, h3, ul, details, dl) { flex-basis: 100%; }
.section ol:has([aria-current="step"]) { grid-template-columns: repeat(auto-fit, minmax(min(100%, 7rem), 1fr)); }
.section ol > li:is([aria-current="step"], [style*="border-width"]) { padding: calc(var(--density-unit) * 2) calc(var(--density-unit) * 3); border-radius: var(--radius); }
.section ol:has(> li[aria-current="step"]) > li:not([style]) { padding-top: calc(var(--density-unit) * 2); border-top: 2px solid var(--border); }
.section ol > li[aria-current="step"]:not([style]) { border-color: var(--primary); border-radius: 0; }
.section ol > li[aria-current="step"] { font-weight: var(--typo-weight-strong); }
.section li[style*="border-top"] { padding-top: calc(var(--density-unit) * 4); }
.section dl { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); grid-template-rows: auto auto; gap: 0 calc(var(--density-unit) * 5); }
dt, figcaption, caption, legend, time { color: var(--muted-foreground); }
[style*="background:var(--primary)"] figcaption { color: inherit; }
dd { font-size: calc(var(--density-text-base) * 2); font-weight: var(--typo-weight-strong); line-height: 1.3; }
li dd { font-size: calc(var(--density-text-base) * 1.1); }

/* 徽标、表格、代码、媒体 */
.section :is(span, mark):is([style*="-foreground)"][style*="background"], [style*="background:var(--surface-sunken)"], [style*="border-width"]) {
  display: inline-block; padding: 0 .55em; border-radius: var(--radius); font-weight: var(--typo-weight-strong);
  font-family: var(--typo-body); font-size: var(--density-text-base); letter-spacing: 0; line-height: 1.7; vertical-align: middle;
}
table { width: 100%; border-collapse: collapse; }
caption { text-align: start; padding-bottom: calc(var(--density-unit) * 2); }
th, td { text-align: start; padding: calc(var(--density-unit) * 2) calc(var(--density-unit) * 3); border-bottom: 1px solid var(--border); }
code, pre { font-family: var(--typo-mono); }
pre { max-width: 100%; padding: calc(var(--density-unit) * 4); border-radius: var(--radius); white-space: pre-wrap; }
[role="progressbar"], [role="meter"] { border-radius: var(--radius); overflow: hidden; }
/* 只有文字、没有填充条的进度：显示为数值标签，避免满宽色条被误读成 100% */
.section > * [role="progressbar"]:not(:has(*)):not(:empty) {
  justify-self: start; min-width: 4em; font-family: var(--typo-numeric); font-weight: var(--typo-weight-strong);
  padding: calc(var(--density-unit) * 1.5) calc(var(--density-unit) * 3); color: var(--primary-foreground);
}
[role="progressbar"]:empty { min-height: calc(var(--density-unit) * 2); }
[role="img"] { display: inline-flex; align-items: flex-end; gap: 2px; }
figure:has(> figcaption:only-child) { min-height: 18rem; align-content: end; }
details { padding: calc(var(--density-unit) * 3) 0; border-bottom: 1px solid var(--border); }
summary { cursor: pointer; font-weight: var(--typo-weight-strong); }
details > p { padding-top: calc(var(--density-unit) * 2); }

/* 表单与操作 */
fieldset { margin: 0; padding: 0; border: 0; }
.section fieldset { display: flex; flex-wrap: wrap; align-items: center; gap: calc(var(--density-unit) * 2) calc(var(--density-unit) * 4); }
legend { float: left; margin-inline-end: calc(var(--density-unit) * 3); }
label { display: flex; flex-wrap: wrap; align-items: center; gap: calc(var(--density-unit) * 2); border-radius: var(--radius); }
input, select, textarea, button { font: inherit; color: inherit; }
input:not([type="checkbox"], [type="radio"], [type="range"]), select, textarea {
  flex: 1 1 12rem; min-width: 0; max-width: 100%; min-height: max(var(--base-touch-min), var(--density-control-md));
  padding: 0 calc(var(--density-unit) * 3); background: var(--background); color: var(--foreground);
  border: 1px solid var(--input); border-radius: var(--radius);
}
input[type="number"], select { flex: 0 1 auto; }
textarea { flex-basis: 100%; min-height: 6em; padding-block: calc(var(--density-unit) * 2); resize: vertical; }
input[type="checkbox"], input[type="radio"] { width: 1.25em; height: 1.25em; margin: 0; accent-color: var(--primary); }
input[type="range"] { flex: 1 1 12rem; accent-color: var(--primary); }
meter { flex: 1 1 12rem; height: 1em; }
button, a[style*="background"] {
  display: inline-flex; align-items: center; justify-content: center; gap: calc(var(--density-unit) * 2);
  min-height: max(var(--base-touch-min), var(--density-control-md)); padding: 0 calc(var(--density-unit) * 5);
  border: 1px solid var(--input); border-radius: var(--radius); background: transparent;
  font-weight: var(--typo-weight-strong); text-decoration: none; cursor: pointer;
  transition: transform var(--base-duration-press) var(--base-ease-out);
}
:is(button, a)[style*="background:var(--"] { border-color: transparent; }
button:hover, a:hover { text-decoration: underline; text-underline-offset: .2em; }
button:active { transform: translateY(1px); }
a { color: var(--primary); }
:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
nav { display: flex; flex-wrap: wrap; align-items: center; gap: calc(var(--density-unit) * 2); }

/* 首屏、特性、定价与应用框架：整页中承担骨架的区块单独排版 */
.section[data-block="block-auth-card"] > form { max-width: 30rem; margin-inline: auto; }
.section[data-block="block-hero-cta"] { padding-block: calc(var(--density-unit) * 28) calc(var(--density-unit) * 20); }
.section[data-block="block-hero-cta"] > header { display: flex; flex-wrap: wrap; align-items: center; }
.section[data-block="block-hero-cta"] :is(h1, h2, p) { flex-basis: 100%; }
.section[data-block="block-hero-cta"] h1 { font-size: calc(var(--density-text-base) * 5); }
.section[data-block="block-hero-cta"] p { max-width: none; color: var(--muted-foreground); font-size: calc(var(--density-text-base) * 1.3); order: -1; }
.section[data-block="block-hero-cta"] h1, .section[data-block="block-hero-cta"] h2 { order: -2; }
.section[data-block="block-feature-bento"] > section { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.section[data-block="block-feature-bento"] article { min-height: 11em; align-content: end; padding: calc(var(--density-unit) * 5); background: var(--surface-sunken); border-radius: var(--radius); }
.section[data-block="block-pricing-tiers"] > section { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.section[data-block="block-pricing-tiers"] p { grid-column: auto; max-width: none; padding: calc(var(--density-unit) * 8); border: var(--surface-border-width) solid var(--border); border-radius: var(--radius); font-size: calc(var(--density-text-base) * 1.3); }
.section[data-block="block-bento-hero-showcase"] > section[aria-label]::before { content: none; }
.section[data-block="block-bento-hero-showcase"] > section { grid-template-columns: 1.7fr 1fr; align-items: stretch; }
.section[data-block="block-bento-hero-showcase"] h2 { font-size: calc(var(--density-text-base) * 2.8); }
.section[data-block="block-bento-hero-showcase"] > section > div { padding: calc(var(--density-unit) * 9); gap: calc(var(--density-unit) * 6); }
.section[data-block="block-app-shell"] { display: grid; grid-template-columns: 14rem 1fr; padding-bottom: 0; }
.section[data-block="block-app-shell"] > a { grid-column: 1 / -1; padding-bottom: calc(var(--density-unit) * 3); }
.section[data-block="block-app-shell"] > aside { grid-row: 2 / 4; padding: calc(var(--density-unit) * 6); border-radius: var(--radius); }
.section[data-block="block-app-shell"] > :is(header, div) { padding: calc(var(--density-unit) * 4) calc(var(--density-unit) * 8); }
.section[data-block="block-app-shell"] > div { min-height: 8rem; }

@media (max-width: 48rem) {
  h1, .section[data-block="block-hero-cta"] h1 { font-size: calc(var(--density-text-base) * 2.8); }
  .section[data-block="block-bento-hero-showcase"] h2 { font-size: calc(var(--density-text-base) * 1.9); }
  .section[data-block="block-hero-cta"] { padding-block: calc(var(--density-unit) * 16); }
  .section[data-block="block-bento-hero-showcase"] > section, .section[data-block="block-app-shell"],
  .section:is([data-block="block-feature-bento"], [data-block="block-pricing-tiers"]) > section { grid-template-columns: minmax(0, 1fr); }
  .section[data-block="block-app-shell"] > aside { grid-row: auto; }
  .section [style*="grid-column"] { grid-column: auto !important; }
}
:root[data-reduced-motion="true"] *, :root[data-reduced-motion="true"] *::before { animation: none !important; transition: none !important; }
@media (prefers-reduced-motion: reduce) {
  *, *::before { animation: none !important; transition: none !important; }
}
`

/**
 * 让 snippet 可以安全地与其他区块同页：<main> 降为 <div>（整页只保留外层一个），
 * 页内 ID 与单选组按实例加后缀，避免同一区块出现两次时互相干扰。
 */
function scopeSnippet(snippet: string, scope: string, demoteH1: boolean): string {
  const ids = new Set([...snippet.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]))
  const rename = (id: string) => (ids.has(id) ? `${id}--${scope}` : id)
  let html = snippet
    .replace(/<(\/?)main\b/g, '<$1div')
    .replace(/(\s(?:id|for|aria-labelledby|aria-describedby|aria-controls)=")([^"]+)"/g,
      (_, head: string, value: string) => `${head}${value.split(' ').map(rename).join(' ')}"`)
    .replace(/(\shref="#)([^"]+)"/g, (_, head: string, id: string) => `${head}${rename(id)}"`)
    .replace(/<input\b[^>]*\btype="radio"[^>]*>/g, tag => tag.replace(/(\sname="[^"]+)"/, `$1--${scope}"`))
  if (demoteH1) html = html.replace(/<(\/?)h1\b/g, '<$1h2')
  return html
}

export interface ComposedPageInput {
  readonly preset: string
  readonly mode: Mode
  readonly sections: readonly ComposerSection[]
}

/** 生成零依赖单文件 starter-page.html；未知区块跳过，整页恰好一个 <main> 和一个 <h1> */
export function generateComposedStarterHtml({ preset: presetId, mode, sections }: ComposedPageInput): string {
  const preset = resolveTheme(presetId, mode)
  const title = escapeHtml(`${preset.id} ${preset.name} · 整页拼装`)
  let hasH1 = false
  const body = sections.flatMap(section => blockById.get(section.blockId) ?? []).map((block, index) => {
    const scope = `section-${index + 1}`
    const html = scopeSnippet(block.snippet, scope, hasH1)
    hasH1 ||= /<h1\b/.test(html)
    return `<div class="section" id="${scope}" data-block="${escapeHtml(block.id)}">\n${html}\n</div>`
  })
  if (!body.length) {
    hasH1 = true
    body.push('<div class="empty"><h1>页面还是空的</h1><p>回到区块拼装工作台，添加区块或套用模板后重新导出。</p></div>')
  }
  if (!hasH1) body.unshift(`<h1 class="sr-only">${title}</h1>`)
  return `<!doctype html>
<html lang="zh-CN" class="${mode}" data-mode="${mode}" data-preset="${escapeHtml(preset.id)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${tokensCss(preset.dims, mode)}</style>
<style>${COMPOSER_PAGE_CSS}</style>
</head>
<body>
<main>
${body.join('\n')}
</main>
</body>
</html>
`
}
