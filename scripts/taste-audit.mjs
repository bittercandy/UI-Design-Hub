#!/usr/bin/env node
// v2 · node scripts/taste-audit.mjs (--files a.tsx,b.css | --dir src) [--preset GOV-01 | --freeform] [--max-showpiece 0|1|2] [--json | --markdown] [--strict]
// 退出码 0 通过，1 审计未通过，2 输入无效。仅扫描静态源码，不执行被审计的代码。
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import contracts from '../registry/taste-contracts.json' with { type: 'json' }

const guidance = new Map(contracts.globalAntiPatterns.map(({ id, rule }) => [id, rule]))
// CLI 按检测类别编号。契约按设计原则编号，文案与描边分别引用各自的原文。
const rules = {
  gradient: ['AP-01', 'AP-01', 'error', '紫蓝渐变或渐变文字'],
  card: ['AP-02', 'AP-02', 'error', '卡片嵌套'],
  primary: ['AP-03', 'AP-04', 'error', '同一文件出现第 3 个主操作'],
  loop: ['AP-04', 'AP-08', 'warning', '装饰性循环动画'],
  motion: ['AP-04', 'AP-08', 'warning', '@keyframes 缺少 prefers-reduced-motion 降级'],
  copy: ['AP-05', 'AP-07', 'warning', '残留占位文案'],
  border: ['AP-05', 'AP-03', 'warning', '至少 3 处粗描边'],
  emoji: ['AP-06', 'AP-06', 'warning', '使用 Emoji 充当 UI 图标'],
  center: ['AP-06', 'AP-05', 'warning', '同一文件至少 6 处 text-center，缺少对齐层级'],
  color: ['AP-07', 'AP-01', 'error', '硬编码色值绕过语义 Token', '改用预设语义色，如 var(--foreground) 或 var(--primary)。'],
  shadow: ['AP-07', 'AP-01', 'error', '硬编码 box-shadow 绕过语义 Token', '改用预设阴影 Token，如 var(--surface-shadow-md)，扁平页面用 none。'],
  showpiece: ['AP-08', 'AP-08', 'error', 'Showpiece 超出每页允许上限 ', '移除超额动效，改用静态组件。'],
}

function presetSummary(id) {
  if (id === undefined) return null
  if (!Object.hasOwn(contracts.presets, id)) throw new Error('未知预设 ' + id)
  const { densityRhythm, typeAndContrastAnchors, antiPatterns } = contracts.presets[id]
  return {
    id, densityRhythm: { ...densityRhythm },
    maxShowpiecePerPage: typeAndContrastAnchors.maxShowpiecePerPage,
    antiPatterns: [...antiPatterns],
  }
}

// 把常见 CSS 色值归到蓝、靛、紫色系，排除低饱和度灰色和同色明暗过渡。
function colorFamily(token) {
  if (/purple|violet/.test(token)) return 'purple'
  if (/indigo/.test(token)) return 'indigo'
  if (/blue/.test(token)) return 'blue'
  let rgb
  if (token.startsWith('#')) {
    const hex = token.length <= 5 ? token.slice(1).replace(/./g, '$&$&') : token.slice(1)
    rgb = hex.match(/../g).map(pair => parseInt(pair, 16))
  } else {
    rgb = token.match(/\d+/g).map(Number)
  }
  const [r, g, b] = rgb
  if (b < r || b - g < 30) return null
  const hue = 240 + 60 * (r - g) / (b - Math.min(r, g))
  if (hue >= 257) return 'purple'
  if (hue >= 234) return 'indigo'
  return hue >= 200 ? 'blue' : null
}

function purpleBlue(value) {
  const colors = value.toLowerCase().match(/\b(?:purple|indigo|violet|blue)\b|#[a-f0-9]{3,4}\b|#[a-f0-9]{6}(?:[a-f0-9]{2})?\b|rgba?\(\s*\d+[, ]+\d+[, ]+\d+/g) ?? []
  return new Set(colors.map(colorFamily).filter(Boolean)).size >= 2
}

const voidTag = /^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i
// 跳过引号和 JSX 表达式里的 ">"，保留多行标签及其起始位置。
const tags = /<(\/?)([A-Za-z][\w.:-]*)(?=[\s/>])(?:[^<>"'{}]|"[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\})*>/g
const blank = text => text.replace(/[^\r\n]/g, ' ')

// v2 只读取类名、属性中的静态字面量，不把 JSX 变量（如 className={shimmer}）当样式。
const attributes = /\s([\w:-]+)\s*=\s*("[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\}|[^\s>]+)/g
const literals = /"([^"]*)"|'([^']*)'|`([^`]*)`/g
const emoji = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/u
const labelTag = /^(?:h[1-6]|heading|title|button|label|badge|card(?:title|label|header|badge)?)$/i
const marker = /(?:^|-)(?:spotlight|shimmer|marquee|floating-dock)(?:-|$)/i
const hasEffect = name => marker.test(name.replace(/([a-z])([A-Z])/g, '$1-$2'))

// CSS 仅扫描声明值。保留偏移，跳过片段链接、字符串内容和语义变量（含回退值）。
const literalColor = /#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})(?![\w-])|(?<![\w-])rgba?\(\s*[\d.+-]/i
function checkValue(prop, value, start, report) {
  const visible = value.replace(/\b(?:url|var)\((?:[^()]|\([^()]*\))*\)|"[^"]*"|'[^']*'/gi, blank)
  const color = literalColor.exec(visible)
  // 至少有偏移量与模糊半径三个长度，避免把单个关键字或短描边当成长阴影。
  const shadow = /^box-?shadow$/i.test(prop) &&
    /(?:^|\s)(?:-?(?:\d*\.)?\d+(?:[a-z]+)?\s+){2}-?(?:\d*\.)?\d+(?:[a-z]+)?(?=\s|,|$)/i.exec(visible)
  if (shadow) report('shadow', start + shadow.index)
  else if (color) report('color', start + color.index)
}

function scanDeclarations(css, base, report) {
  for (const m of css.matchAll(/(?:^|[;{}])\s*([\w-]+)\s*:\s*([^;{}]+)(?=[;}]|$)/g)) {
    if (m[1].toLowerCase() === 'content') continue
    checkValue(m[1], m[2], base + m.index + m[0].length - m[2].length, report)
  }
}

// JSX 的内联样式和单独声明的样式对象共用一套属性判定，排除路由、文案等非样式字段。
function scanStyleProps(text, report) {
  const props = /[{,]\s*['"]?([\w-]+)['"]?\s*:\s*(["'`])([^"'`]*)\2/g
  for (const m of text.matchAll(props)) {
    if (!/^(?:[\w-]*color|background(?:Image)?|border(?:Top|Right|Bottom|Left)?|outline|fill|stroke|(?:box|text)-?shadow|filter|--[\w-]+)$/i.test(m[1])) continue
    checkValue(m[1], m[3], m.index + m[0].length - m[3].length - 1, report)
  }
}

function inspectTag(tag, checkTokens, report) {
  const [raw, , name] = tag
  let centered = false
  let label = labelTag.test(name.split('.').at(-1))
  let showpiece = hasEffect(name.split('.').at(-1))
  for (const attr of raw.matchAll(attributes)) {
    const key = attr[1].toLowerCase()
    const value = attr[2]
    const offset = tag.index + attr.index + attr[0].length - value.length
    if (key === 'style' && /^\{\s*\{/.test(value)) continue // 交给 scanStyleProps
    const quoted = /^['"{]/.test(value)
    const parts = quoted ? value.matchAll(literals) : [value]
    for (const part of parts) {
      const literal = quoted ? part[1] ?? part[2] ?? part[3] : value
      const start = quoted ? offset + part.index + 1 : offset
      if (key === 'class' || key === 'classname') {
        for (const token of literal.split(/\s+/)) {
          const utility = token.split(':').at(-1)
          centered ||= utility === 'text-center'
          label ||= /^(?:card(?:-title|-label|-header|-badge)?|btn|button|badge|label|heading)$/.test(utility)
          showpiece ||= hasEffect(utility)
        }
        if (checkTokens) {
          // 仅检查任意值类，避免把 [&_#abc]:text-left 中的 ID 当色值。
          for (const m of literal.matchAll(/-\[([^\]]+)\]/g)) checkValue(key, m[1], start + m.index + 2, report)
        }
      } else if (key === 'role') label ||= /^(heading|button)$/.test(literal)
      else if (key === 'data-tier') showpiece ||= literal === 'showpiece'
      else if (/^data-(?:effect|component|animation)$/.test(key)) showpiece ||= hasEffect(literal)
      else if (checkTokens && key === 'style') scanDeclarations(literal, start, report)
      else if (checkTokens && /^(?:color|bgcolor|fill|stroke|stop-color|box-shadow|boxshadow)$/.test(key)) {
        checkValue(key, literal, start, report)
      } else if (/^(?:title|label|icon)$/.test(key) && labelTag.test(name)) {
        const match = emoji.exec(literal)
        if (match) report('emoji', start + match.index)
      }
    }
  }
  return { centered, label, showpiece }
}

function scanMarkup(text, report, policy) {
  const stack = []
  let centers = 0
  let showpieces = 0
  let cursor = 0
  function scanLabel(end) {
    if (!stack.at(-1)?.label) return
    const match = emoji.exec(text.slice(cursor, end))
    if (match) report('emoji', cursor + match.index)
  }
  let cards = 0
  let primary = 0
  let borders = 0
  for (const tag of text.matchAll(tags)) {
    scanLabel(tag.index)
    cursor = tag.index + tag[0].length
    const [raw, closing, name] = tag
    if (closing) {
      const index = stack.findLastIndex(item => item.name === name)
      if (index >= 0) {
        while (stack.length > index) if (stack.pop().card) cards--
      }
      continue
    }

    // 同一个元素上的组件名、类名和 data-tier 只计一次，整页只在首次超额时报告。
    const { centered, label, showpiece } = inspectTag(tag, Boolean(policy.mode), report)
    if (centered && ++centers === 6) report('center', tag.index)
    if (policy.mode && showpiece && ++showpieces === policy.maxShowpiece + 1) report('showpiece', tag.index)

    const attr = /\sclass(?:Name)?\s*=\s*(?:"([^"]*)"|'([^']*)'|\{([^}]*)\}|([^\s>]+))/i.exec(raw)
    const classes = attr?.slice(1).find(value => value !== undefined) ?? ''
    const tokens = classes.split(/[\s'"`{},()]+/).map(token => token.split(':').at(-1))
    const card = /^(?:\w+\.)?Card$/.test(name) || tokens.includes('card') ||
      (tokens.some(t => /^rounded(?:-|$)/.test(t)) && tokens.some(t => /^border(?:-|$)/.test(t)) &&
       tokens.some(t => /^shadow(?:-|$)/.test(t) && t !== 'shadow-none'))
    if (card && cards) report('card', tag.index)
    if (!voidTag.test(name) && !raw.endsWith('/>')) {
      const inline = /^(?:span|i|b|em|strong|small)$/i.test(name)
      stack.push({ name, card, label: label || (inline && stack.at(-1)?.label) })
      if (card) cards++
    }

    if (tokens.includes('btn-primary') || /\svariant\s*=\s*\{?\s*["']primary["']/.test(raw)) {
      if (++primary === 3) report('primary', tag.index)
    }
    if (tokens.some(t => /^border-[24]$/.test(t)) && ++borders === 3) report('border', tag.index)
    if (tokens.some(t => /^animate-(bounce|pulse)$/.test(t))) report('loop', tag.index)
    const stops = tokens.filter(t => /^(from|via|to)-/.test(t))
    if (purpleBlue(stops.join(' ')) ||
        (tokens.includes('bg-clip-text') && (stops.length || tokens.some(t => /^bg-(gradient|linear)-/.test(t))))) {
      report('gradient', tag.index)
    }
  }
  scanLabel(text.length)
}

function scanStyles(text, report) {
  for (const match of text.matchAll(/\blinear-gradient\((?:[^();{}]|\([^()]*\))*\)/gi)) {
    if (purpleBlue(match[0])) report('gradient', match.index)
  }
  for (const match of text.matchAll(/\banimation(?:-iteration-count|IterationCount)?\s*:\s*[^;{}]*?\binfinite\b/gi)) {
    report('loop', match.index)
  }
  const keyframes = /@(?:-webkit-)?keyframes\b/i.exec(text)
  if (keyframes && !/@media\b[^{]*\(\s*prefers-reduced-motion\b/i.test(text)) {
    report('motion', keyframes.index)
  }
  for (const match of text.matchAll(/\.card(?![\w-])(?:\s*>\s*|\s+)\.card(?![\w-])/gi)) {
    report('card', match.index)
  }
}

function resolvePolicy({ preset: id, freeform = false, maxShowpiece } = {}) {
  if (typeof freeform !== 'boolean') throw new TypeError('freeform 必须为布尔值')
  if (freeform && id !== undefined) throw new Error('--freeform 与 --preset 互斥')
  if (maxShowpiece !== undefined && ![0, 1, 2].includes(maxShowpiece)) {
    throw new RangeError('maxShowpiece (--max-showpiece) 必须为整数 0、1 或 2')
  }
  const preset = presetSummary(id)
  if (preset) {
    preset.maxShowpiecePerPage = maxShowpiece ?? preset.maxShowpiecePerPage
    return { preset, mode: 'preset', maxShowpiece: preset.maxShowpiecePerPage }
  }
  // 单独指定上限也启用自由模式。无选项时保留原有规则范围和报告结构。
  if (freeform || maxShowpiece !== undefined) return { preset, mode: 'freeform', maxShowpiece: maxShowpiece ?? 1 }
  return { preset }
}

/** 纯函数。返回单个源文件的诊断，行号从 1 开始。 */
export function auditSource(source, file = 'inline.tsx', options) {
  return scanSource(source, file, resolvePolicy(options))
}

function scanSource(source, file, policy) {
  const css = extname(file).toLowerCase() === '.css'
  let text = source.replace(/\/\*[\s\S]*?\*\//g, blank)
  if (!css) {
    text = text.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, blank)
    if (/\.[jt]sx$/i.test(file)) text = text.replace(/(?<=^|[\s;,)}])\/\/.*$/gm, blank)
  }

  const hits = []
  const report = (key, offset) => hits.push({ key, offset })
  if (!css) scanMarkup(text, report, policy)
  if (policy.mode && css) scanDeclarations(text, 0, report)
  if (policy.mode && !css) {
    if (/\.[jt]sx$/i.test(file)) scanStyleProps(text, report)
    for (const m of text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)) {
      scanDeclarations(m[1], m.index + m[0].indexOf('>') + 1, report)
    }
  }
  scanStyles(text, report)
  // 只检查文案，避免把 placeholder 属性名、::placeholder 或组件名当成占位词。
  const copy = css ? /(?:content\s*:\s*["'])(?:lorem\s+ipsum|tbd|placeholder|示例文本)/gi
    : /\blorem\s+ipsum\b|\bTBD\b|(?<![<\w./:{-])Placeholder\b(?!\s*[=:}(-])|示例文本/gi
  for (const match of text.matchAll(copy)) report('copy', match.index)

  let line = 1
  let cursor = 0
  return hits.sort((a, b) => a.offset - b.offset).map(({ key, offset }) => {
    while (cursor < offset) if (source[cursor++] === '\n') line++
    const [ruleId, contractId, severity, title, suggestion = guidance.get(contractId)] = rules[key]
    const message = key === 'showpiece' ? title + policy.maxShowpiece : title
    return {
      file, line, ruleId, contractId, severity, message,
      suggestion: policy.mode === 'freeform' && ruleId === 'AP-07' ? suggestion.replace('预设', '项目') : suggestion,
    }
  })
}

/** 输入为 {file, source} 的可迭代集合。严格模式只改变退出码，不改变评分。 */
export function auditFiles(files, options) {
  const policy = resolvePolicy(options)
  const issues = []
  let filesScanned = 0
  for (const { file, source } of files) {
    for (const issue of scanSource(source, file, policy)) issues.push(issue)
    filesScanned++
  }
  const errors = issues.filter(issue => issue.severity === 'error').length
  const warnings = issues.length - errors
  const score = Math.max(0, 100 - 15 * errors - 5 * warnings)
  return { score, ...policy, summary: { filesScanned, errors, warnings }, issues }
}

const supported = file => /\.(tsx|jsx|html|css)$/i.test(file)
const ignored = new Set(['node_modules', 'dist', '.git'])

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory() && !ignored.has(entry.name)) yield* walk(path)
    else if (entry.isFile() && supported(path)) yield path
  }
}

function* readSources({ files, dir }) {
  if ((files === undefined) === (dir === undefined)) throw new Error('请指定 --files a.tsx,b.css 或 --dir <path>，二选一')
  if (dir !== undefined && (!dir.trim() || !statSync(dir).isDirectory())) throw new Error('无效目录 ' + dir)
  const paths = files === undefined ? [...walk(dir)].sort() : files.split(',').map(file => file.trim())
  const seen = new Set()
  for (const file of paths) {
    if (!supported(file) || !statSync(file).isFile()) throw new Error('无效文件 ' + file + '，请提供 .tsx/.jsx/.html/.css')
    const path = resolve(file)
    if (seen.has(path)) continue
    seen.add(path)
    yield { file, source: readFileSync(file, 'utf8') }
  }
  if (!seen.size) throw new Error('目录中没有可扫描的 .tsx/.jsx/.html/.css 文件')
}

function formatReport({ score, preset, mode, maxShowpiece, summary, issues }) {
  const lines = [
    '审美健康分 ' + score + '/100 · ' + summary.filesScanned + ' 个文件 · error ' + summary.errors + ' · warning ' + summary.warnings,
  ]
  if (mode) lines.push('模式 ' + mode + ' · 每页 Showpiece 上限 ' + maxShowpiece)
  if (preset) {
    const { level, whitespace, singleScreenFocus } = preset.densityRhythm
    lines.push('预设 ' + preset.id + ' · 密度 ' + level + ' · 留白 ' + whitespace,
      singleScreenFocus, ...preset.antiPatterns.map(rule => '  - ' + rule))
  }
  for (const issue of issues) {
    lines.push(issue.file + ':' + issue.line + ' ' + issue.ruleId + ' ' + issue.severity + ' ' + issue.message +
      '\n  → ' + issue.suggestion + '（契约 ' + issue.contractId + '）')
  }
  return lines.join('\n')
}

function formatMarkdown({ score, preset, mode, maxShowpiece, summary, issues }) {
  const lines = [
    '## 审美审计报告',
    '',
    '**健康分 ' + score + '/100** · ' + summary.filesScanned + ' 个文件 · error ' + summary.errors + ' · warning ' + summary.warnings,
  ]
  if (mode === 'freeform') lines.push('', '模式 freeform · 每页 Showpiece 上限 ' + maxShowpiece)
  if (preset) {
    const { level, whitespace, singleScreenFocus } = preset.densityRhythm
    lines.push('', '### 预设契约 · ' + preset.id, '',
      '模式 preset · 密度 ' + level + ' · 留白 ' + whitespace + ' · 每页 Showpiece 上限 ' + preset.maxShowpiecePerPage,
      '', singleScreenFocus, '', ...preset.antiPatterns.map(rule => '- ' + rule))
  }
  const escapeCell = text => text.replace(/[\r\n]+/g, ' ').replace(/[\\|`*_[\]<>]/g, '\\$&')
  for (const severity of ['error', 'warning']) {
    const group = issues.filter(issue => issue.severity === severity)
    if (!group.length) continue
    lines.push('', '### ' + severity + ' (' + group.length + ')', '',
      '| 位置 | 规则 | 问题 | 修复建议 |', '| --- | --- | --- | --- |')
    for (const { file, line, ruleId, message, suggestion } of group) {
      const cells = [file + ':' + line, ruleId, message, suggestion]
      lines.push('| ' + cells.map(escapeCell).join(' | ') + ' |')
    }
  }
  if (!issues.length) lines.push('', '未发现违规。')
  return lines.join('\n')
}

function main(args) {
  try {
    const { values, tokens } = parseArgs({ args, tokens: true, options: {
      files: { type: 'string' }, dir: { type: 'string' }, preset: { type: 'string' },
      freeform: { type: 'boolean' }, 'max-showpiece': { type: 'string' },
      json: { type: 'boolean' }, markdown: { type: 'boolean' }, strict: { type: 'boolean' },
    } })
    if (tokens.filter(token => token.kind === 'option').length !== Object.keys(values).length) {
      throw new Error('请勿重复传入同一参数')
    }
    if (values.json && values.markdown) throw new Error('--json 与 --markdown 互斥')
    const limit = values['max-showpiece']
    if (limit !== undefined && !/^[012]$/.test(limit)) throw new Error('--max-showpiece 仅接受 0、1 或 2')
    const result = auditFiles(readSources(values), {
      preset: values.preset, freeform: values.freeform, maxShowpiece: limit === undefined ? undefined : Number(limit),
    })
    console.log(values.json ? JSON.stringify(result) : values.markdown ? formatMarkdown(result) : formatReport(result))
    const { errors, warnings } = result.summary
    return errors || (values.strict && warnings) ? 1 : 0
  } catch (error) {
    if (args.includes('--json')) console.log(JSON.stringify({ error: error.message }))
    else console.error('taste-audit: ' + error.message)
    return 2
  }
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2))
