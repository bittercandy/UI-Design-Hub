// 配方拼装器（Recipe Builder）纯逻辑：校验、健康评分、精选预设、分享码/JSON 编解码、Prompt 生成、DESIGN.md §11 章节。无 DOM 依赖，供单测与 UI 共用。
import { AXES, AXIS_LABEL, catalog, findPreset, isCustom, MODES, option, type Axis, type Catalog, type Dims, type Look, type Mode } from '../lib/catalog'
import { categoryOf, TERM_BY_ID } from './catalog'
import type { Scene, Term } from './types'

export const RECIPE_KEY = 'ui-design-hub.showroom.recipe.v1'
/** 每页 Showpiece 上限（克制红线） */
export const SHOWPIECE_LIMIT = 2
/** 分享码版本前缀（URL-safe） */
export const RECIPE_HASH_PREFIX = 'r1.'
/** JSON 导入导出 Schema 版本标识 */
export const RECIPE_JSON_SCHEMA = 'ui-design-hub.craft-recipe.v1'
/** 单次导入文本最大字符数（防超长输入 DoS） */
export const MAX_RECIPE_IMPORT_LENGTH = 32_768
const MAX_HASH_LENGTH = 4_096
const MAX_JSON_DEPTH = 10
const MAX_RECIPE_ITEMS = 200
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

/** 互斥风格对：同页同时出现会互相抵消质感语言 */
export const CONFLICTS: readonly (readonly [string, string, string])[] = [
  ['neo-brutalism', 'liquid-glass', '新粗野主义的硬边纯色块与液态玻璃的折射高光是两套相反的材质语言'],
  ['neo-brutalism', 'neumorphism', '新粗野主义强调粗描边与硬阴影，新拟物化依赖无边框柔光，两者同屏会互相拆台'],
  ['neo-brutalism', 'glassmorphism', '新粗野主义的不透明硬块与玻璃拟态的半透明模糊层质感冲突'],
  ['neumorphism', 'glassmorphism', '新拟物化需要实色底来投射双向柔光，玻璃拟态的透明底会让凸起感消失']
]

export interface RecipeWarning {
  kind: 'glare' | 'conflict' | 'scene'
  ids: string[]
  text: string
}

export interface RecipePreset {
  id: string
  name: string
  scene: Scene
  ids: readonly string[]
  summary: string
}

/** 5 套精选起步配方：全部满足零冲突且 Showpiece ≤ 2 */
export const RECIPE_PRESETS: readonly RecipePreset[] = [
  {
    id: 'editorial-minimal',
    name: '极简编辑部',
    scene: '通用产品',
    ids: ['scroll-progress', 'progressive-blur', 'sticky-nav', 'progressive-disclosure', 'fade-in'],
    summary: '长文阅读与知识库优先：粘性导航、柔和边缘模糊与阅读进度条，零光污染打扰正文。'
  },
  {
    id: 'finance-terminal',
    name: '金融精密终端',
    scene: '通用产品',
    ids: ['command-palette', 'debounce', 'inline-edit', 'inner-shadow', 'count-up', 'undo-pattern'],
    summary: '高密度高频操作台：命令面板、防抖检索、内联快改与可撤销护栏，理性克制。'
  },
  {
    id: 'modern-saas-motion',
    name: '现代 SaaS 动效',
    scene: '展示官网',
    ids: ['bento-grid', 'spotlight', 'border-beam', 'spring', 'shimmer-skeleton', 'optimistic-ui'],
    summary: '产品落地页与工作台兼具：便当网格与弹簧微动打底，聚光灯与边框流光双主角点睛。'
  },
  {
    id: 'mobile-tactile',
    name: '移动端触感',
    scene: '通用产品',
    ids: ['squircle', 'bottom-sheet', 'swipe-actions', 'rubber-banding', 'ripple', 'spring'],
    summary: '原生级手势体验：超椭圆曲率、底部抽屉、滑动操作与橡皮筋阻尼，顺手跟指。'
  },
  {
    id: 'data-wall-restrained',
    name: '数据大屏克制版',
    scene: '展示官网',
    ids: ['bento-grid', 'dot-grid-pattern', 'specular-highlight', 'count-up', 'glow'],
    summary: '指挥舱信息秩序：点阵底纹与镜面边线分层，仅以 1 处克制微光与数字递增聚焦核心指标。'
  }
]

export type RecipeVerdict = 'clean' | 'caution' | 'overloaded'

export interface RecipeHealth {
  score: number
  showpieceCount: number
  showpieceLimit: number
  conflictCount: number
  sceneMismatchCount: number
  verdict: RecipeVerdict
  notes: string[]
}

export interface RecipeJsonPayload {
  schema: typeof RECIPE_JSON_SCHEMA
  recipe: string[]
  theme: {
    base: string
    dims: Dims
    mode: Mode
  }
}

export type ImportRecipeResult =
  | { ok: true; ids: string[]; look?: Look; mode?: Mode }
  | { ok: false; error: string }

/** 清洗外部（localStorage）读入的配方：只保留已知 ID，去重，保持加入顺序 */
export function normalizeRecipe(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  for (const id of raw) if (typeof id === 'string' && TERM_BY_ID.has(id)) seen.add(id)
  return [...seen]
}

export const termsOf = (ids: readonly string[]): Term[] =>
  ids.map(id => TERM_BY_ID.get(id)).filter((t): t is Term => !!t)

const label = (t: Term) => `${t.zh} ${t.en}`

/** 克制与冲突校验：防光污染（Showpiece > 2）、互斥风格、游戏手感混入通用产品 */
export function lintRecipe(ids: readonly string[]): RecipeWarning[] {
  const terms = termsOf(ids)
  const set = new Set(terms.map(t => t.id))
  const out: RecipeWarning[] = []

  const shows = terms.filter(t => t.showpiece)
  if (shows.length > SHOWPIECE_LIMIT) {
    out.push({
      kind: 'glare', ids: shows.map(t => t.id),
      text: `已选 ${shows.length} 个 Showpiece 视觉/特效（${shows.map(t => t.zh).join('、')}），超过每页 ${SHOWPIECE_LIMIT} 个的克制红线，容易造成“光污染”。建议只留 1–2 个当主角，其余改为分页使用或换成克制的辅助质感。`
    })
  }

  for (const [a, b, why] of CONFLICTS) {
    if (set.has(a) && set.has(b)) {
      out.push({ kind: 'conflict', ids: [a, b], text: `「${TERM_BY_ID.get(a)!.zh}」×「${TERM_BY_ID.get(b)!.zh}」风格互斥：${why}。建议二选一。` })
    }
  }

  const game = terms.filter(t => t.scenes.includes('游戏手感'))
  const general = terms.filter(t => !t.scenes.includes('游戏手感') && t.scenes.includes('通用产品'))
  if (game.length && general.length) {
    out.push({
      kind: 'scene', ids: game.map(t => t.id),
      text: `「${game.map(t => t.zh).join('、')}」属于游戏手感术语，混入通用产品（如「${general.slice(0, 2).map(t => t.zh).join('、')}」）时，顿帧/震屏/宽限判定在表单、后台等效率场景里会被感知为卡顿或误触。建议只用于游戏化反馈、营销互动区。`
    })
  }
  return out
}

/** 配方健康度评分（0–100）：综合 Showpiece 预算、互斥风格、场景混用与术语体量给出明确裁决 */
export function scoreRecipeHealth(ids: readonly string[]): RecipeHealth {
  const cleanIds = normalizeRecipe(ids)
  const terms = termsOf(cleanIds)
  const warnings = lintRecipe(cleanIds)
  const showpieceCount = terms.filter(t => t.showpiece).length
  const conflictCount = warnings.filter(w => w.kind === 'conflict').length
  const sceneMismatchCount = warnings
    .filter(w => w.kind === 'scene')
    .reduce((sum, w) => sum + w.ids.length, 0)

  if (terms.length === 0) {
    return {
      score: 100,
      showpieceCount: 0,
      showpieceLimit: SHOWPIECE_LIMIT,
      conflictCount: 0,
      sceneMismatchCount: 0,
      verdict: 'clean',
      notes: ['尚未选择术语，可一键载入精选模板或从卡片添加。']
    }
  }

  let penalty = 0
  const notes: string[] = []

  if (showpieceCount > SHOWPIECE_LIMIT) {
    const excess = showpieceCount - SHOWPIECE_LIMIT
    penalty += 25 + excess * 18
  }
  if (conflictCount > 0) {
    penalty += conflictCount * 25
  }
  if (sceneMismatchCount > 0) {
    penalty += Math.min(30, sceneMismatchCount * 15)
  }
  if (terms.length > 10) {
    const extra = terms.length - 10
    penalty += Math.min(20, extra * 3)
    notes.push(`当前配方包含 ${terms.length} 项术语，单页叠加过多交互容易稀释重点，建议精简至 10 项以内。`)
  }

  for (const w of warnings) notes.push(w.text)

  const score = Math.max(0, Math.min(100, 100 - penalty))
  const verdict: RecipeVerdict =
    score < 60 || showpieceCount > SHOWPIECE_LIMIT
      ? 'overloaded'
      : score < 100 || warnings.length > 0
        ? 'caution'
        : 'clean'

  if (notes.length === 0) {
    notes.push(
      showpieceCount === 0
        ? `克制干净：共 ${terms.length} 项基础质感与交互，0 项冲突，Showpiece 预算充裕。`
        : `克制平衡：共 ${terms.length} 项术语，含 ${showpieceCount}/${SHOWPIECE_LIMIT} 个 Showpiece 主角，0 项风格冲突。`
    )
  }

  return {
    score,
    showpieceCount,
    showpieceLimit: SHOWPIECE_LIMIT,
    conflictCount,
    sceneMismatchCount,
    verdict,
    notes
  }
}

/** 将配方编码为 URL-safe 无损分享码（自动清洗未知 ID 与去重） */
export function encodeRecipeHash(ids: readonly string[]): string {
  const clean = normalizeRecipe(ids)
  if (clean.length === 0) return ''
  return RECIPE_HASH_PREFIX + clean.join('~')
}

/** 解码分享码（支持 r1. 前缀、# 或 recipe= 参数包装，自动清洗未知 ID 与去重，永不抛错） */
export function decodeRecipeHash(raw: unknown): string[] {
  if (typeof raw !== 'string') return []
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > MAX_HASH_LENGTH) return []

  let body = trimmed
  try {
    body = decodeURIComponent(body)
  } catch {
    // 非法百分号编码按原串继续清洗
  }

  body = body.replace(/^#+/, '').replace(/^(?:recipe|r)=/i, '').trim()
  if (body.startsWith(RECIPE_HASH_PREFIX)) body = body.slice(RECIPE_HASH_PREFIX.length)
  if (!body) return []

  const parts = body.split(/[~,\s]+/).map(s => s.trim()).filter(Boolean)
  return normalizeRecipe(parts)
}

/** 导出结构化配方 JSON（含当前四维主题与深浅模式） */
export function exportRecipeJson(ids: readonly string[], look: Look, mode: Mode): string {
  const payload: RecipeJsonPayload = {
    schema: RECIPE_JSON_SCHEMA,
    recipe: normalizeRecipe(ids),
    theme: {
      base: look.base,
      dims: {
        palette: look.dims.palette,
        surface: look.dims.surface,
        density: look.dims.density,
        typography: look.dims.typography
      },
      mode
    }
  }
  return JSON.stringify(payload, null, 2)
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasUnsafeKey(value: unknown, depth = 0): boolean {
  if (depth > MAX_JSON_DEPTH) return true
  if (Array.isArray(value)) {
    if (value.length > MAX_RECIPE_ITEMS) return false
    return value.some(item => hasUnsafeKey(item, depth + 1))
  }
  if (!isPlainRecord(value)) return false
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) return true
    if (hasUnsafeKey(value[key], depth + 1)) return true
  }
  return false
}

/** 严格解析并校验导入的配方 JSON；任何畸形、原型污染、超长或非法术语均返回结构化 { ok: false, error } */
export function importRecipeJson(rawText: unknown, cat: Catalog = catalog): ImportRecipeResult {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, error: '导入内容不能为空，请粘贴有效的配方 JSON。' }
  }
  if (rawText.length > MAX_RECIPE_IMPORT_LENGTH) {
    return { ok: false, error: `导入内容超过 ${MAX_RECIPE_IMPORT_LENGTH} 字符上限，已拒绝解析。` }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(rawText)
  } catch {
    return { ok: false, error: 'JSON 语法无效，请检查引号、逗号与括号是否匹配。' }
  }

  if (!isPlainRecord(parsed)) {
    return { ok: false, error: '配方 JSON 顶层必须是对象结构。' }
  }
  if (hasUnsafeKey(parsed)) {
    return { ok: false, error: '检测到不安全的属性键名或过深嵌套，已拒绝导入。' }
  }

  if ('schema' in parsed && parsed.schema !== RECIPE_JSON_SCHEMA) {
    return { ok: false, error: `不支持的配方 schema 版本（仅支持 ${RECIPE_JSON_SCHEMA}）。` }
  }

  const rawRecipe = parsed.recipe
  if (!Array.isArray(rawRecipe)) {
    return { ok: false, error: '缺少合法的 recipe 术语数组字段。' }
  }
  if (rawRecipe.length > MAX_RECIPE_ITEMS) {
    return { ok: false, error: `recipe 列表超过 ${MAX_RECIPE_ITEMS} 项上限，已拒绝导入。` }
  }

  const seen = new Set<string>()
  const unknown: string[] = []
  for (const item of rawRecipe) {
    if (typeof item !== 'string' || !item.trim()) {
      return { ok: false, error: 'recipe 数组中的每一项都必须是非空字符串术语 ID。' }
    }
    if (!TERM_BY_ID.has(item)) {
      unknown.push(item)
      continue
    }
    seen.add(item)
  }

  if (unknown.length > 0) {
    const sample = unknown.slice(0, 3).join('、')
    const more = unknown.length > 3 ? ` 等 ${unknown.length} 项` : ''
    return { ok: false, error: `包含未登记的术语 ID：${sample}${more}。` }
  }

  let look: Look | undefined
  let mode: Mode | undefined
  if ('theme' in parsed && parsed.theme !== undefined) {
    if (!isPlainRecord(parsed.theme)) {
      return { ok: false, error: 'theme 字段必须是对象结构。' }
    }
    if ('mode' in parsed.theme && parsed.theme.mode !== undefined) {
      if (typeof parsed.theme.mode !== 'string' || !MODES.includes(parsed.theme.mode as Mode)) {
        return { ok: false, error: 'theme.mode 仅支持 light 或 dark。' }
      }
      mode = parsed.theme.mode as Mode
    }
    if ('dims' in parsed.theme && parsed.theme.dims !== undefined) {
      if (!isPlainRecord(parsed.theme.dims)) {
        return { ok: false, error: 'theme.dims 必须是包含四维取值的对象。' }
      }
      const dims = {} as Record<Axis, string>
      for (const axis of AXES) {
        const val = parsed.theme.dims[axis]
        if (typeof val !== 'string' || !option(axis, val, cat)) {
          return { ok: false, error: `theme.dims.${axis} 取值无效。` }
        }
        dims[axis] = val
      }
      const base = typeof parsed.theme.base === 'string' && parsed.theme.base.trim()
        ? parsed.theme.base.trim()
        : cat.presets[0]?.id ?? 'PRO-01'
      look = { base, dims }
    }
  }

  return { ok: true, ids: [...seen], ...(look ? { look } : {}), ...(mode ? { mode } : {}) }
}

/** 单条术语的精准 Prompt（卡片上的“复制术语 Prompt”） */
export function termPrompt(t: Term) {
  const cat = categoryOf(t.cat)
  return [
    `请在当前界面实现「${t.zh}」（${t.en}）· ${cat.zh} ${cat.en} · 场景：${t.scenes.join(' / ')}${t.showpiece ? ' · ★Showpiece' : ''}`,
    `原理：${t.principle}`,
    `参数：${t.params}`,
    `忌用：${t.avoid}`,
    `约束：颜色只用现有主题 CSS 变量（var(--primary) / var(--brand) / var(--chart-1…8) 等），圆角用 var(--radius)；动画只改 transform / opacity；尊重 prefers-reduced-motion 给出静止终态；本页 Showpiece 合计不超过 ${SHOWPIECE_LIMIT} 个。`,
    `Implement "${t.en}" with the existing design tokens only (no new color literals), animate transform/opacity only, and respect prefers-reduced-motion.`
  ].join('\n')
}

/** 当前主题的四维描述（Preset / Palette / Surface / Density / Typography / Mode） */
export function themeLines(look: Look, mode: Mode, cat: Catalog = catalog) {
  const preset = findPreset(look.base, cat)
  const head = preset
    ? `- Preset：${preset.id} ${preset.name}${isCustom(look, cat) ? '（已自定义四维）' : ''} —— ${preset.memoryPoint}`
    : `- Preset：自定义组合`
  return [
    head,
    ...AXES.map(a => {
      const o = option(a, look.dims[a], cat)
      return `- ${AXIS_LABEL[a]}：${look.dims[a]}${o ? `（${o.name}）—— ${o.description}` : ''}`
    }),
    `- Mode：${mode === 'dark' ? 'dark 深色' : 'light 浅色'}默认（深浅色都必须清晰可用）`
  ]
}

/** 一键生成「高精准 Vibe Coding Prompt」：主题四维 + 所选术语可执行参数 + 克制红线 */
export function buildRecipePrompt(ids: readonly string[], look: Look, mode: Mode, cat: Catalog = catalog) {
  const terms = termsOf(ids)
  const warnings = lintRecipe(ids)
  const shows = terms.filter(t => t.showpiece)
  const lines: string[] = [
    '# Vibe Coding Prompt · 高级质感与交互配方 / Premium Craft Recipe',
    '',
    '你是资深前端工程师。请在当前项目中落地下面的视觉与交互配方：严格复用现有设计 Token，不新增任何色值字面量，先实现结构再叠加质感。',
    'You are a senior front-end engineer. Implement the craft recipe below on top of the existing design tokens — no new color literals; structure first, polish second.',
    '',
    '## 1. 主题四维 Theme',
    ...themeLines(look, mode, cat),
    '- Token：颜色只用 var(--background) / var(--foreground) / var(--primary) / var(--brand) / var(--muted) / var(--border) / var(--chart-1…8)，透明度用 color-mix(in oklch, var(--primary) N%, transparent)；圆角 var(--radius)；阴影 var(--surface-shadow-sm|md|lg)；字体 var(--typo-heading) / var(--typo-body) / var(--typo-mono)。',
    '',
    `## 2. 配方术语 Recipe（${terms.length} 项，★ = Showpiece）`
  ]
  terms.forEach((t, i) => {
    const c = categoryOf(t.cat)
    lines.push(
      `${i + 1}. ${t.showpiece ? '★ ' : ''}${label(t)} · ${c.zh} ${c.en} · ${t.scenes.join(' / ')}`,
      `   - 原理 Why：${t.principle}`,
      `   - 参数 Params：${t.params}`,
      `   - 忌用 Avoid：${t.avoid}`
    )
  })
  lines.push(
    '',
    '## 3. 克制红线 Guardrails',
    `- 每页 / 每屏最多 ${SHOWPIECE_LIMIT} 个 Showpiece（本配方 ★ 共 ${shows.length} 个${shows.length > SHOWPIECE_LIMIT ? '，需按页面拆分，不得同屏堆叠' : ''}），其余质感只做点缀；Max ${SHOWPIECE_LIMIT} showpieces per page.`,
    '- 全部动效尊重 `@media (prefers-reduced-motion: reduce)`：去掉位移/循环，直接给出静止终态。',
    '- 动画只改 transform / opacity（模糊、clip-path 仅限小面积），持续时间 120–400ms，循环动画离开视口即暂停。',
    '- 交互元素触控目标 ≥ 44px，键盘可达，焦点环可见；文字与背景对比度 ≥ 4.5:1。',
    '- 不引入重型 UI / 3D 库（antd、MUI、Three.js 等）；优先原生 CSS、SVG 滤镜与 Web Animations API。'
  )
  if (warnings.length) {
    lines.push('', '## 4. 冲突提醒 Warnings', ...warnings.map(w => `- [!] ${w.text}`))
  }
  lines.push(
    '',
    `## ${warnings.length ? 5 : 4}. 验收 Acceptance`,
    '- 浅色 / 深色两种模式下所有效果清晰可辨、无硬编码色值。',
    '- 开启“减少动态效果”后页面完全可用且无持续运动。',
    '- 控制台 0 报错；滚动与指针交互保持 60fps，无布局抖动。'
  )
  return lines.join('\n') + '\n'
}

const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ')

/** DESIGN.md「## 11. 高级质感与交互配方」章节；空配方返回空串 */
export function recipeSection(ids: readonly string[]) {
  const terms = termsOf(ids)
  if (!terms.length) return ''
  const warnings = lintRecipe(ids)
  const lines = [
    '## 11. 高级质感与交互配方',
    '',
    `> 由 Showroom「实验室」配方拼装器生成（${terms.length} 项，★ = Showpiece）。每页 Showpiece ≤ ${SHOWPIECE_LIMIT}；全部动效遵守 \`prefers-reduced-motion\`；颜色只取本文件第 2 节的 Token。`,
    '',
    '| 术语 | 分类 | 场景 | 可执行参数 | 忌用 |',
    '|---|---|---|---|---|',
    ...terms.map(t => `| ${t.showpiece ? '★ ' : ''}${cell(label(t))} | ${categoryOf(t.cat).zh} | ${t.scenes.join(' / ')} | \`${cell(t.params).replace(/`/g, "'")}\` | ${cell(t.avoid)} |`)
  ]
  if (warnings.length) lines.push('', '**配方提醒**', '', ...warnings.map(w => `- ${w.text}`))
  return lines.join('\n') + '\n'
}

/** 把配方章节追加到 DESIGN.md 末尾；空配方原样返回（保证与 CLI 逐字节一致） */
export function appendRecipe(design: string, ids: readonly string[]) {
  const section = recipeSection(ids)
  if (!section) return design
  return design.replace(/\n*$/, '\n') + '\n' + section
}
