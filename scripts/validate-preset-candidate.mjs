import { readFileSync, statSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { loadHub } from './hub.mjs'

// 候选预设准入校验。R1–R4、WCAG 对比度与维度定义全部取自 loadHub()，本文件不另立口径。
// 退出码：0 通过；1 业务校验不通过；2 参数错误 / 文件不可读 / 非法 JSON / 仓库基线自身损坏。
export const LICENSES = ['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', 'CC0-1.0', 'original']
export const CHECKS = ['structure', 'provenance', 'rules', 'contrast', 'distance']
export const MIN_DISTANCE = 2

const MAX_BYTES = 64 * 1024
const MAX_TEXT = 500
// 是 components-registry schema 中 compatiblePresets 模式的子集，保证入库后可被组件引用。
const ID = /^[A-Z][A-Z0-9]{1,7}-(?!00)([0-9]{2})$/
const REPO = /^[A-Za-z0-9][\w.-]*\/[A-Za-z0-9][\w.-]*$/
// 路径分隔符或域名：original 的 source 出现这些，说明实际有上游。
const UPSTREAM_HINT = /[\/\\]|\.[a-z]{2,}/i
const REQUIRED = ['id', 'name', 'dims', 'defaultMode', 'provenance']
const RECOMMENDED = ['version', 'status', 'scenes', 'keywords', 'memoryPoint']
const FIELDS = [...REQUIRED, ...RECOMMENDED, 'thumb']
const PROVENANCE = ['source', 'license', 'adaptedFrom']
const POLLUTION = ['__proto__', 'constructor', 'prototype']

const own = (o, key) => Object.hasOwn(o, key) ? o[key] : undefined
const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v)
const show = v => (JSON.stringify(v) ?? 'undefined').replace(/\p{Cc}/gu, '?').slice(0, 80)

// 不可见字符（零宽空格、U+3164 等）会让空白字段看似有值，或让撞库 ID 看似不同。
function textProblem(v) {
  if (typeof v !== 'string') return '必须是字符串'
  if (!/[\p{L}\p{N}]/u.test(v)) return '不能为空白或纯符号'
  if (/[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]/u.test(v)) return '含控制字符或不可见字符'
  if (v !== v.trim()) return '首尾含空白'
  if (v.length > MAX_TEXT) return `超过 ${MAX_TEXT} 字符`
}

function isUpstream(source) {
  if (REPO.test(source)) return true
  if (!/^https:\/\/\S+$/.test(source) || !URL.canParse(source)) return false
  const { hostname, username, password } = new URL(source)
  return !username && !password && /^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(hostname)
}

function objectKeys(value) {
  const keys = []
  const queue = [value]
  while (queue.length) {
    const node = queue.pop()
    if (node === null || typeof node !== 'object') continue
    if (!Array.isArray(node)) keys.push(...Object.keys(node))
    for (const child of Object.values(node)) queue.push(child)
  }
  return keys
}

// JSON.parse 对重复键静默取最后一个，评审者看到的值可能不是生效值。
// text 已是合法 JSON，紧跟冒号的字符串必为键。
function hasDuplicateKeys(text, keyCount) {
  const strings = text.matchAll(/"[^"\\]*(?:\\.[^"\\]*)*"(\s*:)?/g)
  return [...strings].filter(match => match[1]).length !== keyCount
}

function checkStructure(candidate, text, { catalog }, fail, warn) {
  const keys = objectKeys(candidate)
  const polluted = POLLUTION.filter(key => keys.includes(key))
  if (polluted.length) fail('POLLUTION_KEY', '含原型污染键 ' + polluted.join(', '))
  if (text !== undefined && hasDuplicateKeys(text, keys.length)) fail('DUPLICATE_KEY', '同一对象内存在重复键')
  const unknown = Object.keys(candidate).filter(key => !FIELDS.includes(key) && !POLLUTION.includes(key))
  if (unknown.length) fail('UNKNOWN_FIELD', '未登记字段 ' + show(unknown) + '；预设不得夹带色值或覆盖项')
  for (const key of REQUIRED) if (!Object.hasOwn(candidate, key)) fail('MISSING_FIELD', '缺少字段 ' + key)

  if (Object.hasOwn(candidate, 'id')) checkId(candidate.id, catalog.presets, fail)
  if (Object.hasOwn(candidate, 'name')) {
    const problem = textProblem(candidate.name)
    if (problem) fail('BAD_NAME', 'name ' + problem)
  }
  if (Object.hasOwn(candidate, 'defaultMode') && !catalog.modes.includes(candidate.defaultMode)) {
    fail('BAD_MODE', `defaultMode ${show(candidate.defaultMode)} 不在 ${catalog.modes.join(' / ')} 内`)
  }

  // 可选字段：给了就必须可用；没给则提醒，因为 hub export 会直接读取它们。
  const isText = v => !textProblem(v)
  const isTextList = v => Array.isArray(v) && v.length > 0 && v.every(isText)
  const optional = {
    version: v => typeof v === 'string' && /^\d+\.\d+\.\d+$/.test(v),
    status: v => ['candidate', 'approved'].includes(v),
    scenes: isTextList,
    keywords: v => isObject(v) && isTextList(own(v, 'positive')) && isTextList(own(v, 'negative')),
    memoryPoint: isText,
    thumb: v => v === null || isText(v)
  }
  for (const [key, valid] of Object.entries(optional)) {
    if (Object.hasOwn(candidate, key) && !valid(candidate[key])) fail('BAD_FIELD', key + ' 格式无效')
  }
  const missing = RECOMMENDED.filter(key => !Object.hasOwn(candidate, key))
  if (missing.length) warn('INCOMPLETE', '入库前必须补齐 ' + missing.join(', '))
}

function checkId(id, presets, fail) {
  const match = typeof id === 'string' ? ID.exec(id) : null
  if (!match) fail('BAD_ID', `id ${show(id)} 不符合 <大写前缀>-<两位序号>，如 EDIT-16`)
  if (typeof id !== 'string') return
  const same = presets.find(p => p.id === id.normalize('NFKC').trim().toUpperCase())
  if (same) return fail('ID_CONFLICT', `id ${show(id)} 与既有预设 ${same.id} 冲突`)
  // loadHub 按序号排序，序号在全库唯一。
  const taken = match && presets.find(p => Number(p.id.split('-')[1]) === Number(match[1]))
  if (taken) fail('ID_CONFLICT', `序号 ${match[1]} 已被 ${taken.id} 占用`)
}

// 返回规整后的四维；任何一维无效则返回 null。
// 这里必须用严格相等：["civic"] 会被 Object.hasOwn 隐式转成 "civic"，却匹配不上 R1–R4。
function readDims(candidate, { catalog }, fail) {
  if (!Object.hasOwn(candidate, 'dims')) return null
  const { dims } = candidate
  if (!isObject(dims)) return fail('BAD_DIMS', 'dims 必须是对象')
  const axes = Object.keys(catalog.dimensions)
  const extra = Object.keys(dims).filter(key => !axes.includes(key))
  if (extra.length) fail('BAD_DIMS', 'dims 含未知维度 ' + show(extra))
  const invalid = axes.filter(axis => {
    const value = own(dims, axis)
    return !catalog.dimensions[axis].some(entry => entry.id === value)
  })
  for (const axis of invalid) fail('BAD_DIMS', `dims.${axis} ${show(own(dims, axis))} 不在仓库定义中`)
  return invalid.length ? null : Object.fromEntries(axes.map(axis => [axis, dims[axis]]))
}

function checkProvenance(candidate, fail) {
  const provenance = own(candidate, 'provenance')
  if (!isObject(provenance)) return fail('MISSING_PROVENANCE', 'provenance 必须是含 source 与 license 的对象')
  const extra = Object.keys(provenance).filter(key => !PROVENANCE.includes(key))
  if (extra.length) fail('UNKNOWN_FIELD', 'provenance 含未登记字段 ' + show(extra))

  const license = own(provenance, 'license')
  const allowed = LICENSES.includes(license)
  if (!allowed) fail('BAD_LICENSE', `license ${show(license)} 不在允许列表 ${LICENSES.join(' / ')}`)
  const source = own(provenance, 'source')
  const problem = textProblem(source)
  if (problem) fail('BAD_SOURCE', 'provenance.source ' + problem)
  const adaptedFrom = own(provenance, 'adaptedFrom')

  if (license === 'original') {
    if (adaptedFrom !== undefined || (!problem && UPSTREAM_HINT.test(source))) {
      fail('FALSE_ORIGINAL', 'license 为 original 时 source 只能写作者或团队名，不得指向上游或填写 adaptedFrom')
    }
  } else if (allowed) {
    if (!problem && !isUpstream(source)) fail('BAD_SOURCE', 'provenance.source 须为 https URL 或 owner/repo')
    const adaptedProblem = textProblem(adaptedFrom)
    if (adaptedProblem) fail('BAD_ADAPTED_FROM', 'provenance.adaptedFrom ' + adaptedProblem)
  }
}

// 导出物始终同时包含浅、深两个作用域，因此两种模式都要过 R1–R4，而非仅 defaultMode。
function checkRules(dims, { catalog, validate }, fail) {
  for (const mode of catalog.modes) {
    try {
      validate(dims, mode)
    } catch (error) {
      fail(/^R\d+(?= )/.exec(error.message)?.[0] ?? 'RULE', mode + ' 模式：' + error.message)
    }
  }
}

function checkContrast({ palette }, { catalog, contrasts }, fail) {
  const report = { palette, pairs: 0, minimum: null }
  for (const mode of catalog.modes) {
    const rows = contrasts.filter(row => row.id === palette && row.mode === mode)
    if (!rows.length) fail('NO_CONTRAST_DATA', `${palette}.${mode} 没有对比度审计数据`)
    for (const { foreground, background, ratio, required } of rows) {
      report.pairs++
      report.minimum = Math.min(report.minimum ?? Infinity, ratio)
      if (!(ratio >= required)) {
        fail('LOW_CONTRAST', `${palette}.${mode} ${foreground}/${background} ${ratio.toFixed(2)} < ${required}`)
      }
    }
  }
  return report
}

function checkDistance(dims, { catalog }, fail) {
  const ranked = catalog.presets.map(({ id, dims: other }) => ({
    id, distance: Object.keys(dims).filter(axis => dims[axis] !== other[axis]).length
  })).sort((a, b) => a.distance - b.distance)
  for (const { id, distance } of ranked.filter(p => p.distance < MIN_DISTANCE)) {
    fail('TOO_SIMILAR', `与 ${id} 仅 ${distance} 维不同，至少需要 ${MIN_DISTANCE} 维`)
  }
  return ranked[0] ?? null
}

/** text 为候选原文，仅用于检测重复键；直接传对象时可省略。 */
export function validateCandidate(candidate, hub = loadHub(), text) {
  const violations = [], warnings = []
  const failAs = check => (code, message) => { violations.push({ check, code, message }); return null }
  const result = { ok: false, id: null, checks: {}, violations, warnings, contrast: null, nearest: null }
  const skipped = new Set()

  if (!isObject(candidate)) {
    failAs('structure')('NOT_OBJECT', '候选预设顶层必须是 JSON 对象')
    CHECKS.slice(1).forEach(check => skipped.add(check))
  } else {
    if (typeof own(candidate, 'id') === 'string') result.id = candidate.id
    checkStructure(candidate, text, hub, failAs('structure'),
      (code, message) => warnings.push({ check: 'structure', code, message }))
    checkProvenance(candidate, failAs('provenance'))
    const dims = readDims(candidate, hub, failAs('structure'))
    if (dims) {
      checkRules(dims, hub, failAs('rules'))
      result.contrast = checkContrast(dims, hub, failAs('contrast'))
      result.nearest = checkDistance(dims, hub, failAs('distance'))
    } else {
      for (const check of ['rules', 'contrast', 'distance']) skipped.add(check)
    }
  }
  for (const check of CHECKS) {
    result.checks[check] = skipped.has(check) ? 'skip' : violations.some(v => v.check === check) ? 'fail' : 'pass'
  }
  result.ok = CHECKS.every(check => result.checks[check] === 'pass')
  return result
}

function readCandidate(path) {
  const stat = statSync(path)
  if (!stat.isFile()) throw new Error('不是普通文件')
  if (stat.size > MAX_BYTES) throw new Error(`文件超过 ${MAX_BYTES} 字节`)
  // 保留 BOM，使其与 hub.mjs 的 JSON.parse 一样判为非法。
  const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(readFileSync(path))
  return { text, candidate: JSON.parse(text) }
}

function render({ ok, id, checks, violations, warnings, contrast, nearest }) {
  const marks = { pass: '✔', fail: '✘', skip: '–' }
  const lines = CHECKS.map(check => `${marks[checks[check]]} ${check}`)
  for (const { check, code, message } of violations) lines.push(`  [${check}/${code}] ${message}`)
  for (const { code, message } of warnings) lines.push(`  [提醒/${code}] ${message}`)
  if (contrast) lines.push(`对比度：${contrast.palette} ${contrast.pairs} 对，最低 ${contrast.minimum?.toFixed(2)}`)
  if (nearest) lines.push(`最近预设：${nearest.id}，相差 ${nearest.distance} 维`)
  lines.push(`${ok ? 'PASS' : 'FAIL'} ${show(id)}`)
  return lines.join('\n')
}

function main(argv) {
  const json = argv.includes('--json')
  const abort = message => {
    if (json) console.log(JSON.stringify({ ok: false, error: message }, null, 2))
    console.error('validate-preset-candidate: ' + message)
    return 2
  }
  let path
  try {
    const { positionals } = parseArgs({ args: argv, options: { json: { type: 'boolean' } }, allowPositionals: true })
    if (positionals.length !== 1 || !positionals[0]) throw new Error('需要且仅需要一个候选文件')
    path = positionals[0]
  } catch (error) {
    return abort(error.message + '\n用法: node scripts/validate-preset-candidate.mjs <candidate.preset.json> [--json]')
  }
  let input, hub
  try {
    input = readCandidate(path)
  } catch (error) {
    return abort('无法读取候选文件：' + show(error.message))
  }
  try {
    hub = loadHub()
  } catch (error) {
    return abort('仓库基线自检失败，未执行候选校验：' + error.message)
  }
  const result = validateCandidate(input.candidate, hub, input.text)
  console.log(json ? JSON.stringify(result, null, 2) : render(result))
  return result.ok ? 0 : 1
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2))
