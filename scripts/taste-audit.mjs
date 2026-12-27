#!/usr/bin/env node
// node scripts/taste-audit.mjs (--files a.tsx,b.css | --dir src) [--preset GOV-01] [--json] [--strict]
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

function scanMarkup(text, report) {
  const stack = []
  let cards = 0
  let primary = 0
  let borders = 0
  for (const tag of text.matchAll(tags)) {
    const [raw, closing, name] = tag
    if (closing) {
      const index = stack.findLastIndex(item => item.name === name)
      if (index >= 0) {
        while (stack.length > index) if (stack.pop().card) cards--
      }
      continue
    }

    const attr = /\sclass(?:Name)?\s*=\s*(?:"([^"]*)"|'([^']*)'|\{([^}]*)\}|([^\s>]+))/i.exec(raw)
    const classes = attr?.slice(1).find(value => value !== undefined) ?? ''
    const tokens = classes.split(/[\s'"`{},()]+/).map(token => token.split(':').at(-1))
    const card = /^(?:\w+\.)?Card$/.test(name) || tokens.includes('card') ||
      (tokens.some(t => /^rounded(?:-|$)/.test(t)) && tokens.some(t => /^border(?:-|$)/.test(t)) &&
       tokens.some(t => /^shadow(?:-|$)/.test(t) && t !== 'shadow-none'))
    if (card && cards) report('card', tag.index)
    if (!voidTag.test(name) && !raw.endsWith('/>')) {
      stack.push({ name, card })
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

/** 纯函数。返回单个源文件的诊断，行号从 1 开始。 */
export function auditSource(source, file = 'inline.tsx') {
  const css = extname(file).toLowerCase() === '.css'
  let text = source.replace(/\/\*[\s\S]*?\*\//g, blank)
  if (!css) {
    text = text.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, blank)
    if (/\.[jt]sx$/i.test(file)) text = text.replace(/(?<!\S)\/\/.*$/gm, blank)
  }

  const hits = []
  const report = (key, offset) => hits.push({ key, offset })
  if (!css) scanMarkup(text, report)
  scanStyles(text, report)
  // 只检查文案，避免把 placeholder 属性名、::placeholder 或组件名当成占位词。
  const copy = css ? /(?:content\s*:\s*["'])(?:lorem\s+ipsum|tbd|placeholder|示例文本)/gi
    : /\blorem\s+ipsum\b|\bTBD\b|(?<![<\w./:{-])Placeholder\b(?!\s*[=:}(-])|示例文本/gi
  for (const match of text.matchAll(copy)) report('copy', match.index)

  let line = 1
  let cursor = 0
  return hits.sort((a, b) => a.offset - b.offset).map(({ key, offset }) => {
    while (cursor < offset) if (source[cursor++] === '\n') line++
    const [ruleId, contractId, severity, message] = rules[key]
    return { file, line, ruleId, contractId, severity, message, suggestion: guidance.get(contractId) }
  })
}

/** 输入为 {file, source} 的可迭代集合。严格模式只改变退出码，不改变评分。 */
export function auditFiles(files, { preset } = {}) {
  const hint = presetSummary(preset)
  const issues = []
  let filesScanned = 0
  for (const { file, source } of files) {
    for (const issue of auditSource(source, file)) issues.push(issue)
    filesScanned++
  }
  const errors = issues.filter(issue => issue.severity === 'error').length
  const warnings = issues.length - errors
  const score = Math.max(0, 100 - 15 * errors - 5 * warnings)
  return { score, preset: hint, summary: { filesScanned, errors, warnings }, issues }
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

function formatReport({ score, preset, summary, issues }) {
  const lines = [
    '审美健康分 ' + score + '/100 · ' + summary.filesScanned + ' 个文件 · error ' + summary.errors + ' · warning ' + summary.warnings,
  ]
  if (preset) {
    const { level, whitespace, singleScreenFocus } = preset.densityRhythm
    lines.push('预设 ' + preset.id + ' · 密度 ' + level + ' · 留白 ' + whitespace + ' · 每页 Showpiece 上限 ' + preset.maxShowpiecePerPage,
      singleScreenFocus, ...preset.antiPatterns.map(rule => '  - ' + rule))
  }
  for (const issue of issues) {
    lines.push(issue.file + ':' + issue.line + ' ' + issue.ruleId + ' ' + issue.severity + ' ' + issue.message +
      '\n  → ' + issue.suggestion + '（契约 ' + issue.contractId + '）')
  }
  return lines.join('\n')
}

function main(args) {
  try {
    const { values, tokens } = parseArgs({ args, tokens: true, options: {
      files: { type: 'string' }, dir: { type: 'string' }, preset: { type: 'string' },
      json: { type: 'boolean' }, strict: { type: 'boolean' },
    } })
    if (tokens.filter(token => token.kind === 'option').length !== Object.keys(values).length) {
      throw new Error('请勿重复传入同一参数')
    }
    const result = auditFiles(readSources(values), values)
    console.log(values.json ? JSON.stringify(result) : formatReport(result))
    const { errors, warnings } = result.summary
    return errors || (values.strict && warnings) ? 1 : 0
  } catch (error) {
    if (args.includes('--json')) console.log(JSON.stringify({ error: error.message }))
    else console.error('taste-audit: ' + error.message)
    return 2
  }
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2))
