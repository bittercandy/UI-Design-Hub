// 全站快捷键注册表与纯逻辑工具（零 DOM 依赖，适用于浏览器、SSR 与 Node 测试）

export type ShortcutCategoryId = 'navigation' | 'theme' | 'compare' | 'gallery'

export interface ShortcutCategoryMeta {
  id: ShortcutCategoryId
  label: string
  description: string
}

export interface ShortcutEntry {
  id: string
  category: ShortcutCategoryId
  /** 键帽序列；单组展示如 ['⌘K', 'Ctrl+K'] 或 ['←', '→'] */
  keys: readonly string[]
  /** 键帽之间的连接方式：'or' 表示任选其一，'range' 表示范围，'seq' 表示组合/方向序列 */
  keyJoin?: 'or' | 'range' | 'seq'
  label: string
  description: string
  scope: string
  keywords?: readonly string[]
}

export const SHORTCUT_CATEGORIES: readonly ShortcutCategoryMeta[] = [
  { id: 'navigation', label: '全局导航', description: '命令面板、导出、视口与工作区快速切换' },
  { id: 'theme', label: '主题与四维旋钮', description: '预设步进、深浅色切换、随机组合与四维直达' },
  { id: 'compare', label: '对比与盲选', description: '多预设宫格对比与盲选淘汰赛高效评分' },
  { id: 'gallery', label: '组件画廊与弹窗', description: '画廊检索重置、列表选择与弹窗无障碍操作' }
] as const

export const SHORTCUT_CATEGORY_LABELS: Readonly<Record<ShortcutCategoryId, string>> = {
  navigation: '全局导航',
  theme: '主题与四维旋钮',
  compare: '对比与盲选',
  gallery: '组件画廊与弹窗'
}

export const KEYBOARD_SHORTCUTS: readonly ShortcutEntry[] = [
  // ---------- 全局导航 ----------
  {
    id: 'command-palette',
    category: 'navigation',
    keys: ['⌘K', 'Ctrl+K'],
    keyJoin: 'or',
    label: '打开 / 关闭命令面板',
    description: '全局检索预设、术语、组件与快捷操作，支持实时悬停与方向键预览。',
    scope: '主页壳层',
    keywords: ['cmd', 'command', 'ctrl', 'k', 'search', 'palette', '搜索', '命令', '指令']
  },
  {
    id: 'export-drawer',
    category: 'navigation',
    keys: ['E', '⌘E', 'Ctrl+E'],
    keyJoin: 'or',
    label: '打开导出抽屉',
    description: '导出 DESIGN.md、tokens.css、tokens.json、Starter HTML 与 Vibe Prompt。',
    scope: '全局',
    keywords: ['export', 'cmd', 'ctrl', 'e', 'design', 'tokens', 'prompt', '导出', '抽屉']
  },
  {
    id: 'toggle-craft-lab',
    category: 'navigation',
    keys: ['L'],
    label: '切换 Craft Lab 实验室',
    description: '在当前视图与 100 项材质/动效实验室之间快速来回切换。',
    scope: '主页与工作台',
    keywords: ['lab', 'craft', 'l', '实验室', '特效', '术语']
  },
  {
    id: 'cycle-viewport',
    category: 'navigation',
    keys: ['V'],
    label: '循环切换样板视口',
    description: '在流式、桌面、平板、手机视口尺寸之间循环切换预览。',
    scope: '样板工作台',
    keywords: ['viewport', 'v', 'mobile', 'tablet', 'desktop', '视口', '响应式']
  },
  {
    id: 'shortcuts-guide',
    category: 'navigation',
    keys: ['?'],
    label: '打开 / 关闭快捷键指挥手册',
    description: '在非输入框状态下随时呼出或关闭全站快捷键与工作流指挥手册。',
    scope: '全局',
    keywords: ['help', 'guide', 'question', 'shift+/', '?', '帮助', '手册', '快捷键']
  },

  // ---------- 主题与四维旋钮 ----------
  {
    id: 'step-preset',
    category: 'theme',
    keys: ['←', '→'],
    keyJoin: 'seq',
    label: '切换上一套 / 下一套预设',
    description: '按顺序步进浏览全库基准预设，立即应用对应的四维配置与默认深浅模式。',
    scope: '主页与工作台',
    keywords: ['arrowleft', 'arrowright', 'left', 'right', 'prev', 'next', 'preset', '预设', '方向键', '切换']
  },
  {
    id: 'toggle-color-mode',
    category: 'theme',
    keys: ['D'],
    label: '切换浅色 / 深色模式',
    description: '一键在 Light 与 Dark 语义主题间切换，并自动退出双色分屏预览。',
    scope: '主页与工作台',
    keywords: ['dark', 'light', 'mode', 'theme', 'd', '深色', '浅色', '深浅', '夜间']
  },
  {
    id: 'random-combo',
    category: 'theme',
    keys: ['R'],
    label: '随机合法四维组合',
    description: '在满足 R1–R4 合法性约束的前提下随机生成一套全新四维风格。',
    scope: '主页与工作台',
    keywords: ['random', 'shuffle', 'dice', 'r', '随机', '灵感', '组合']
  },
  {
    id: 'focus-knobs',
    category: 'theme',
    keys: ['1', '2', '3', '4'],
    keyJoin: 'range',
    label: '直达四维旋钮分组',
    description: '分别聚焦 Palette 色板（1）、Surface 表面（2）、Density 密度（3）与 Typography 排版（4）当前选项。',
    scope: '四维旋钮可见时',
    keywords: ['1-4', '1–4', 'knob', 'palette', 'surface', 'density', 'typography', '旋钮', '色板', '表面', '密度', '排版']
  },

  // ---------- 对比与盲选 ----------
  {
    id: 'toggle-compare',
    category: 'compare',
    keys: ['C'],
    label: '进入 / 退出多预设对比',
    description: '切换 2/4 宫格对比视图，将当前组合置于第 1 格并与其他预设同屏对照。',
    scope: '主页与工作台',
    keywords: ['compare', 'grid', 'c', '对比', '宫格']
  },
  {
    id: 'toggle-blind',
    category: 'compare',
    keys: ['B'],
    label: '进入 / 退出盲选淘汰赛',
    description: '隐藏预设名称与标签，凭视觉直觉逐轮筛选至最终 3 套候选方案。',
    scope: '主页与工作台',
    keywords: ['blind', 'tournament', 'b', '盲选', '淘汰赛']
  },
  {
    id: 'blind-score',
    category: 'compare',
    keys: ['1', '5'],
    keyJoin: 'range',
    label: '盲选直接打分（1–5 分）',
    description: '在盲选评分阶段为当前聚焦的候选方案快速录入 1 至 5 分。',
    scope: '盲选淘汰赛',
    keywords: ['1-5', '1–5', 'score', 'rate', 'rating', '打分', '评分', '盲选']
  },
  {
    id: 'blind-verdict',
    category: 'compare',
    keys: ['←', '→', '↑'],
    keyJoin: 'seq',
    label: '盲选滑卡裁决 / 切换候选',
    description: '滑卡模式下 ← 淘汰、→ 保留、↑ 高分（5 分）；桌面并排模式下 ← → 切换候选，↑ 记 5 分。',
    scope: '盲选淘汰赛',
    keywords: ['arrowleft', 'arrowright', 'arrowup', 'swipe', 'drop', 'keep', 'star', '淘汰', '保留', '高分', '滑卡']
  },
  {
    id: 'blind-undo',
    category: 'compare',
    keys: ['Z', 'Backspace'],
    keyJoin: 'or',
    label: '撤销上一次盲选评分',
    description: '回滚本轮最近一次打分或滑卡裁决，同时保留已点选的印象标签。',
    scope: '盲选淘汰赛',
    keywords: ['undo', 'z', 'backspace', '撤销', '回滚', '盲选']
  },

  // ---------- 组件画廊与弹窗 ----------
  {
    id: 'gallery-search',
    category: 'gallery',
    keys: ['/'],
    label: '聚焦组件画廊搜索框',
    description: '在组件与区块画廊中立刻聚焦搜索框并全选当前关键词，便于连续检索。',
    scope: '组件画廊',
    keywords: ['slash', '/', 'search', 'filter', 'gallery', '组件', '画廊', '搜索', '检索']
  },
  {
    id: 'escape-dismiss',
    category: 'gallery',
    keys: ['Esc'],
    label: '关闭浮层或重置画廊筛选',
    description: '关闭已打开的弹窗、抽屉、命令面板与灯箱；无浮层时在组件画廊中一键清空全部筛选条件。',
    scope: '全局与组件画廊',
    keywords: ['escape', 'esc', 'close', 'reset', 'dismiss', '关闭', '重置', '退出', '弹窗']
  },
  {
    id: 'palette-navigate',
    category: 'gallery',
    keys: ['↑', '↓', 'Enter'],
    keyJoin: 'seq',
    label: '命令面板上下选择与执行',
    description: '在 ⌘K 命令面板列表中移动高亮项（选中即触发实时预览），按回车确认执行。',
    scope: '命令面板',
    keywords: ['arrowup', 'arrowdown', 'enter', 'return', 'select', 'preview', '回车', '预览', '选择']
  },
  {
    id: 'dialog-focus-trap',
    category: 'gallery',
    keys: ['Tab', 'Shift+Tab'],
    keyJoin: 'or',
    label: '弹窗焦点闭环导航',
    description: '在模态弹窗与导出抽屉内顺序或逆序循环切换可聚焦控件，关闭后自动还焦给原触发按钮。',
    scope: '模态弹窗与抽屉',
    keywords: ['tab', 'shift', 'focus', 'a11y', 'accessibility', '焦点', '无障碍', '闭环']
  }
] as const

/** 将快捷键键帽数组格式化为易读文本，例如 "⌘K / Ctrl+K"、"1–4"、"← →" */
export function formatKeySequence(entry: Pick<ShortcutEntry, 'keys' | 'keyJoin'>): string {
  if (entry.keys.length <= 1) return entry.keys[0] ?? ''
  if (entry.keyJoin === 'range') return `${entry.keys[0]}–${entry.keys[entry.keys.length - 1]}`
  if (entry.keyJoin === 'seq') return entry.keys.join(' ')
  return entry.keys.join(' / ')
}

function searchableText(entry: ShortcutEntry): string {
  const categoryLabel = SHORTCUT_CATEGORY_LABELS[entry.category]
  const keyJoined = formatKeySequence(entry)
  return [
    entry.id,
    entry.label,
    entry.description,
    entry.scope,
    categoryLabel,
    keyJoined,
    ...entry.keys,
    ...(entry.keywords ?? [])
  ]
    .join(' ')
    .toLowerCase()
}

/**
 * 按分类与关键字筛选快捷键（大小写无关，支持中文、英文、键帽符号及空格多词模糊匹配）。
 */
export function filterShortcuts(
  query: string,
  category?: ShortcutCategoryId | 'all'
): ShortcutEntry[] {
  const scoped = category && category !== 'all'
    ? KEYBOARD_SHORTCUTS.filter(entry => entry.category === category)
    : [...KEYBOARD_SHORTCUTS]

  const trimmed = query.trim().toLowerCase()
  if (!trimmed) return scoped

  const tokens = trimmed.split(/\s+/).filter(Boolean)
  return scoped.filter(entry => {
    const haystack = searchableText(entry)
    return tokens.every(token => haystack.includes(token))
  })
}

interface EditableTargetLike {
  tagName?: unknown
  isContentEditable?: unknown
  contentEditable?: unknown
  getAttribute?: (name: string) => string | null
  closest?: (selector: string) => unknown
}

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])
const EDITABLE_ROLES = new Set(['textbox', 'searchbox', 'combobox'])
const EDITABLE_CLOSEST_SELECTOR =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"], [role="textbox"], [role="searchbox"]'

function isTruthyContentEditable(value: unknown): boolean {
  if (typeof value !== 'string') return false
  const normalized = value.trim().toLowerCase()
  return normalized === '' || normalized === 'true' || normalized === 'plaintext-only'
}

/**
 * 判断事件目标是否处于可输入元素（input / textarea / select / contentEditable / ARIA 文本框）内，
 * 避免用户在输入或搜索时误触 `?` 等单键快捷键。完全零 DOM 依赖，可安全用于 Node 测试。
 */
export function isEditableTarget(target: unknown): boolean {
  if (!target || typeof target !== 'object') return false
  const el = target as EditableTargetLike

  if (el.isContentEditable === true) return true
  if (typeof el.contentEditable === 'string' && isTruthyContentEditable(el.contentEditable)) return true

  if (typeof el.tagName === 'string' && EDITABLE_TAGS.has(el.tagName.toUpperCase())) return true

  if (typeof el.getAttribute === 'function') {
    const ceAttr = el.getAttribute('contenteditable')
    if (ceAttr !== null && isTruthyContentEditable(ceAttr)) return true
    const roleAttr = el.getAttribute('role')
    if (typeof roleAttr === 'string' && EDITABLE_ROLES.has(roleAttr.trim().toLowerCase())) return true
  }

  if (typeof el.closest === 'function') {
    try {
      if (el.closest(EDITABLE_CLOSEST_SELECTOR)) return true
    } catch {
      // 某些轻量 mock 的 closest 可能不识别复合选择器，降级忽略
    }
  }

  return false
}

export interface ShortcutsKeyEventLike {
  key?: string
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
  isComposing?: boolean
  defaultPrevented?: boolean
  target?: unknown
}

/**
 * 判定按键事件是否为合法的全局 `?` 快捷键手册开关事件：
 * 允许 Shift+?（标准键盘输入 `?` 的自然形态），拦截 Ctrl/Meta/Alt 组合键、IME 合成与输入框内按键。
 */
export function isShortcutsHelpKey(event: ShortcutsKeyEventLike | null | undefined): boolean {
  if (!event) return false
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return false
  if (event.key !== '?') return false
  return !isEditableTarget(event.target)
}

function escapeTableCell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\n+/g, ' ')
}

function formatMarkdownKeys(entry: ShortcutEntry): string {
  if (entry.keys.length <= 1) return `\`${entry.keys[0] ?? ''}\``
  if (entry.keyJoin === 'range') {
    return `\`${entry.keys[0]}\`–\`${entry.keys[entry.keys.length - 1]}\``
  }
  if (entry.keyJoin === 'seq') {
    return entry.keys.map(k => `\`${k}\``).join(' ')
  }
  return entry.keys.map(k => `\`${k}\``).join(' / ')
}

/**
 * 生成结构清晰、可直接粘贴到文档或 README 的 Markdown 快捷键速查表。
 */
export function formatShortcutGuideMarkdown(
  shortcuts: readonly ShortcutEntry[] = KEYBOARD_SHORTCUTS
): string {
  const lines: string[] = [
    '# UI Design Hub · 快捷键与工作流指挥手册',
    '',
    `共收录 ${shortcuts.length} 项已落地快捷键（在任意非输入框区域按 \`?\` 可随时呼出或关闭手册）。`,
    ''
  ]

  if (shortcuts.length === 0) {
    lines.push('_当前筛选条件下暂无匹配快捷键。_', '')
    return lines.join('\n')
  }

  for (const cat of SHORTCUT_CATEGORIES) {
    const items = shortcuts.filter(item => item.category === cat.id)
    if (items.length === 0) continue

    lines.push(`## ${cat.label}`, '')
    lines.push('| 快捷键 | 功能 | 说明 | 生效范围 |')
    lines.push('| --- | --- | --- | --- |')
    for (const item of items) {
      lines.push(
        `| ${formatMarkdownKeys(item)} | ${escapeTableCell(item.label)} | ${escapeTableCell(item.description)} | ${escapeTableCell(item.scope)} |`
      )
    }
    lines.push('')
  }

  return lines.join('\n')
}
