// 配方拼装器（Recipe Builder）纯逻辑：校验、Prompt 生成、DESIGN.md §11 章节。无 DOM 依赖，供单测与 UI 共用。
import { AXES, AXIS_LABEL, catalog, findPreset, isCustom, option, type Catalog, type Look, type Mode } from '../lib/catalog'
import { categoryOf, TERM_BY_ID } from './catalog'
import type { Term } from './types'

export const RECIPE_KEY = 'ui-design-hub.showroom.recipe.v1'
/** 每页 Showpiece 上限（克制红线） */
export const SHOWPIECE_LIMIT = 2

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
    '- Token：颜色只用 var(--background) / var(--foreground) / var(--primary) / var(--brand) / var(--muted) / var(--border) / var(--chart-1…8)，透明度用 color-mix(in oklch, var(--x) N%, transparent)；圆角 var(--radius)；阴影 var(--surface-shadow-sm|md|lg)；字体 var(--typo-heading) / var(--typo-body) / var(--typo-mono)。',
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
    lines.push('', '## 4. 冲突提醒 Warnings', ...warnings.map(w => `- ⚠ ${w.text}`))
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
