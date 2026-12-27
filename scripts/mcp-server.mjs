#!/usr/bin/env node
// 零依赖的本地 Design System MCP Server（stdio，JSON-RPC 2.0）。
//
// 启动：node scripts/hub.mjs mcp   或   node scripts/mcp-server.mjs
// 客户端配置示例：{ "command": "node", "args": ["<hub>/scripts/hub.mjs", "mcp"] }
//
// 预设、组件与原语在每次调用时从磁盘读取，新增条目无需改动本文件或重启。
// stdout 只输出协议消息，诊断信息一律写 stderr。

import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { exportTheme, loadHubFrom, themeVars } from './hub.mjs'
import { MAX_ITEMS, verify } from './verify-invariants.mjs'

const repo = resolve(import.meta.dirname, '..')

// 带 initialize 握手的协议版本，首项为首选。2026-07-28 起握手被移除，
// 新版客户端探测 server/discover 得到 -32601 后会回退到 initialize。
export const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']

const PARSE_ERROR = -32700
const INVALID_REQUEST = -32600
const METHOD_NOT_FOUND = -32601
const INVALID_PARAMS = -32602
const INTERNAL_ERROR = -32603
const RESOURCE_NOT_FOUND = -32002

class RpcError extends Error {
  constructor(code, message, data) {
    super(message)
    this.code = code
    this.data = data
  }
}

// 工具执行错误：以 isError 结果返回，模型能读到原因并自行修正。
class ToolError extends Error {
  constructor(code, message, details = {}) {
    super(message)
    this.code = code
    this.details = details
  }
}

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const posix = path => path.split(sep).join('/')

// ———————————————————————————— 工具定义 ————————————————————————————

const string = (description, extra = {}) => ({ type: 'string', description, ...extra })
const boolean = description => ({ type: 'boolean', description, default: false })
const input = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false })
const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }

const TOOLS = [
  {
    name: 'list_presets',
    title: '列出设计预设',
    description: '列出 UI Design Hub 的全部正式预设：ID、名称、四维坐标（palette / surface / density / typography）、默认模式与适用场景。选定视觉基准时先调用它。',
    inputSchema: input({ query: string('可选关键字，空格分隔且须全部命中；匹配 ID、名称、四维坐标、场景与风格关键词') })
  },
  {
    name: 'get_preset_tokens',
    title: '读取预设 Token',
    description: '返回指定预设在 light 或 dark 模式下编译后的 CSS 变量，以及风格定位、关键取值、最低对比度与硬约束摘要。',
    inputSchema: input({
      preset: string('预设 ID，例如 PRO-02'),
      mode: string('明暗模式，省略时使用预设的默认模式', { enum: ['light', 'dark'] })
    }, ['preset'])
  },
  {
    name: 'search_components',
    title: '检索组件与区块',
    description: '检索组件、动效与页面区块，返回元信息、无障碍要点、tokensUsed 与 HTML snippet。tier 为 showpiece 的特效每页最多使用 2 项。',
    inputSchema: input({
      query: string('可选关键字，空格分隔且须全部命中；匹配 ID、名称、无障碍说明与 Token'),
      category: string('分类', { enum: ['classic-core', 'popular-motion', 'page-block'] }),
      showpieceOnly: boolean('只返回 showpiece 特效'),
      preset: string('只返回与该预设兼容的条目，例如 PRO-02'),
      limit: { type: 'integer', description: '最多返回的条目数', minimum: 1, maximum: 100, default: 10 }
    })
  },
  {
    name: 'list_primitives',
    title: '列出交互原语',
    description: '列出 primitives/craft 下的跨框架交互原语：模块名、导出 API 与文件路径。需要源码时传 includeSource，并用 name 限定模块以控制输出长度。',
    inputSchema: input({
      name: string('可选模块名，例如 popover'),
      includeSource: boolean('附带 .mjs 与 .css 源码')
    })
  },
  {
    name: 'verify_invariants',
    title: '防漂移校验',
    description: '对 Hub 仓库内的目录或文件，或一段尚未落盘的代码执行确定性防漂移校验，返回 ok / errors / warnings。校验代码片段时传 code，建议同时传 preset 以启用表面一致性与主题变量检查。',
    inputSchema: input({
      target: string('待校验的工程目录，相对 Hub 根目录；默认为根目录。不得越出 Hub 仓库'),
      files: { type: 'array', items: { type: 'string' }, minItems: 1, description: '只校验这些文件或目录，路径相对 target' },
      code: string('待校验的代码片段；不能与 target / files 同时使用'),
      filename: string('代码片段的文件名，扩展名决定解析方式；默认 snippet.tsx'),
      preset: string('代码片段所遵循的预设 ID；仅与 code 一起使用')
    })
  }
].map(tool => ({ ...tool, annotations }))

const RESOURCES = [
  { uri: 'hub://presets', name: 'presets', title: '设计预设', description: '全部正式预设及其四维坐标与适用场景' },
  { uri: 'hub://registry/components', name: 'components-registry', title: '组件注册表', description: '组件、动效与页面区块的完整注册表' },
  { uri: 'hub://primitives', name: 'primitives', title: '交互原语', description: '跨框架交互原语的模块、导出 API 与文件路径' }
].map(resource => ({ ...resource, mimeType: 'application/json' }))

// 只覆盖上面 inputSchema 实际用到的关键字。
function checkArguments({ properties, required }, args) {
  const fail = message => { throw new ToolError('INVALID_ARGUMENT', message) }
  for (const key of required) if (args[key] === undefined) fail(`缺少参数 ${key}`)
  for (const [key, value] of Object.entries(args)) {
    if (!Object.hasOwn(properties, key)) fail(`未知参数 ${key}，可用参数：${Object.keys(properties).join('、')}`)
    const { type, enum: allowed, minimum, maximum, minItems } = properties[key]
    const valid = type === 'integer' ? Number.isInteger(value)
      : type === 'array' ? Array.isArray(value) && value.every(item => typeof item === 'string')
      : typeof value === type
    if (!valid) fail(`参数 ${key} 应为 ${type === 'array' ? '字符串数组' : type}`)
    if (allowed && !allowed.includes(value)) fail(`参数 ${key} 只能是 ${allowed.join(' / ')}`)
    if (value < minimum || value > maximum) fail(`参数 ${key} 应在 ${minimum}–${maximum} 之间`)
    if (value.length < minItems) fail(`参数 ${key} 不能为空`)
  }
}

// ———————————————————————————— 数据读取 ————————————————————————————

const terms = query => (query ?? '').toLowerCase().split(/\s+/).filter(Boolean)
const matches = (words, fields) => {
  const text = fields.flat().join('\n').toLowerCase()
  return words.every(word => text.includes(word))
}

function findPreset({ catalog }, id) {
  const approved = catalog.presets.filter(preset => preset.status === 'approved')
  const preset = approved.find(preset => preset.id === id)
  if (!preset) {
    throw new ToolError('UNKNOWN_PRESET', `未知预设 ${id}`, { available: approved.map(preset => preset.id) })
  }
  return preset
}

const dimensions = ({ catalog }, preset) => Object.fromEntries(Object.entries(preset.dims)
  .map(([axis, id]) => [axis, catalog.dimensions[axis].find(entry => entry.id === id)]))

function listPresets(root, { query } = {}) {
  const hub = loadHubFrom(root)
  const words = terms(query)
  const presets = hub.catalog.presets.filter(preset => preset.status === 'approved').map(preset => {
    const { id, name, dims, defaultMode, scenes, keywords, memoryPoint } = preset
    const dimNames = Object.fromEntries(Object.entries(dimensions(hub, preset)).map(([axis, entry]) => [axis, entry.name]))
    return { id, name, dims, dimNames, defaultMode, scenes, keywords, memoryPoint }
  }).filter(p => matches(words, [p.id, p.name, Object.values(p.dims), Object.values(p.dimNames),
    p.scenes, p.keywords.positive, p.memoryPoint]))
  return { total: presets.length, presets }
}

// 硬约束以导出用的 DESIGN.md 模板第 0 节为唯一来源。
function hardRules(root) {
  const template = readFileSync(join(root, 'templates/DESIGN.md.tmpl'), 'utf8')
  const section = /^## 0\.[^\n]*\n([\s\S]*?)^## /m.exec(template)?.[1] ?? ''
  return [...section.matchAll(/^\d+\. (.+)$/gm)].map(match => match[1])
}

function getPresetTokens(root, { preset: id, mode: requested }) {
  const hub = loadHubFrom(root)
  const preset = findPreset(hub, id)
  const mode = requested ?? preset.defaultMode
  hub.validate(preset.dims, mode)
  const tokens = themeVars(hub, preset.dims, mode)
  const ratios = hub.contrasts.filter(entry => entry.id === preset.dims.palette && entry.mode === mode)
  return {
    preset: preset.id,
    name: preset.name,
    mode,
    defaultMode: preset.defaultMode,
    summary: {
      dimensions: dimensions(hub, preset),
      scenes: preset.scenes,
      keywords: preset.keywords,
      memoryPoint: preset.memoryPoint,
      keyValues: {
        primary: tokens['--primary'], radius: tokens['--radius'],
        textBase: tokens['--density-text-base'], leading: tokens['--density-leading'],
        controlHeight: tokens['--density-control-md'], touchTarget: tokens['--base-touch-min'],
        bodyFont: tokens['--typo-body'], headingFont: tokens['--typo-heading']
      },
      minContrast: Number(Math.min(...ratios.map(entry => entry.ratio)).toFixed(2)),
      rules: hardRules(root)
    },
    tokens
  }
}

const registryText = root => readFileSync(join(root, 'registry/components-registry.json'), 'utf8')

function searchComponents(root, { query, category, showpieceOnly = false, preset, limit = 10 }) {
  if (preset !== undefined) findPreset(loadHubFrom(root), preset)
  const words = terms(query)
  // ID 或名称命中的条目排在仅说明或 Token 命中的条目之前，同级保持注册表顺序。
  const rank = item => words.length === 1 && item.id === words[0] ? 0 : matches(words, [item.id, item.name]) ? 1 : 2
  const found = JSON.parse(registryText(root)).items
    .filter(item => (category === undefined || item.category === category)
      && (!showpieceOnly || item.tier === 'showpiece')
      && (preset === undefined || item.compatiblePresets.includes(preset))
      && matches(words, [item.id, item.name, item.kind, item.category, item.tier, Object.values(item.a11y), item.tokensUsed]))
    .sort((a, b) => rank(a) - rank(b))
  const items = found.slice(0, limit)
  return { total: found.length, returned: items.length, items }
}

function exportedNames(source) {
  const code = source.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/[^\n]*/gm, '')
  const declared = [...code.matchAll(/^export\s+(?:async\s+)?(?:function\*?|class|const|let|var)\s+([\w$]+)/gm)].map(match => match[1])
  const listed = [...code.matchAll(/^export\s*\{([^}]*)\}/gm)]
    .flatMap(match => match[1].split(',').map(name => name.trim().split(/\s+as\s+/).at(-1)).filter(Boolean))
  return [...declared, ...listed]
}

function listPrimitives(root, { name, includeSource = false } = {}) {
  const craft = 'primitives/craft'
  const files = new Set(readdirSync(join(root, craft)))
  const names = [...files].filter(file => file.endsWith('.mjs') && file !== 'index.mjs').map(file => file.slice(0, -4)).sort()
  if (name !== undefined && !names.includes(name)) {
    throw new ToolError('UNKNOWN_PRIMITIVE', `未知交互原语 ${name}`, { available: names })
  }
  const primitives = names.filter(entry => name === undefined || entry === name).map(entry => {
    const script = `${craft}/${entry}.mjs`
    const style = files.has(entry + '.css') ? `${craft}/${entry}.css` : null
    const source = readFileSync(join(root, script), 'utf8')
    return {
      name: entry,
      exports: exportedNames(source),
      files: { script, style },
      ...includeSource && { source: { script: source, style: style && readFileSync(join(root, style), 'utf8') } }
    }
  })
  return { total: primitives.length, entry: `${craft}/index.mjs`, primitives }
}

// ———————————————————————————— 防漂移校验 ————————————————————————————

// 返回 base 下已存在路径的真实绝对路径；词法穿越与符号链接逃逸都会被拒绝。
function safePath(root, base, path) {
  const denied = () => new ToolError('PATH_NOT_ALLOWED', `路径不在允许范围内：${path}`)
  // verify() 会先从路径里删除 [ADJACENT_PATCH] 再解析，".[ADJACENT_PATCH]./x" 会因此变成 "../x"。
  if (!path.trim() || path.includes('\0') || path.includes('[ADJACENT_PATCH]')) throw denied()
  if (path.split(/[\\/]/).some(segment => segment.trim() === '..')) throw denied()
  const inside = file => {
    const rel = relative(root, file)
    return rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel)
  }
  const absolute = resolve(base, path)
  // 绝对路径可能经由指向仓库的符号链接写成，因此同时接受真实路径在根目录内的情况。
  let real
  try {
    real = realpathSync(absolute)
  } catch {
    if (!inside(absolute)) throw denied()
    throw new ToolError('PATH_NOT_FOUND', `路径不存在：${path}`)
  }
  if (!inside(real)) throw denied()
  return real
}

// verify() 遍历目录时会读取符号链接指向的文件，因此先确认目录内没有链接指向根目录之外。
// 跳过的目录与 verify() 的遍历规则一致。
const SKIPPED_DIRS = new Set(['node_modules', 'dist', 'build', '__snapshots__', 'coverage'])
function checkLinks(root, dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || SKIPPED_DIRS.has(entry.name)) continue
    if (entry.isDirectory()) checkLinks(root, join(dir, entry.name))
    else if (entry.isSymbolicLink()) safePath(root, dir, entry.name)
  }
}

function report(result, target) {
  const { ok, violations, warnings, summary, context, uncovered, notes, exemptions } = result
  return {
    ok,
    target,
    errors: violations.slice(0, MAX_ITEMS),
    warnings: warnings.slice(0, MAX_ITEMS),
    summary,
    truncated: { errors: Math.max(0, violations.length - MAX_ITEMS), warnings: Math.max(0, warnings.length - MAX_ITEMS) },
    context, uncovered, notes, exemptions
  }
}

function runVerify(options) {
  try {
    return verify(options)
  } catch (error) {
    throw new ToolError('VERIFY_FAILED', error.message)
  }
}

function verifyCode(root, { code, filename = 'snippet.tsx', preset }) {
  if (filename !== basename(filename) || !/^[\w][\w.-]*$/.test(filename)) {
    throw new ToolError('PATH_NOT_ALLOWED', `filename 只能是不含目录的文件名：${filename}`)
  }
  const hub = loadHubFrom(root)
  if (preset !== undefined) findPreset(hub, preset)
  // verify() 只接受目录，因此把片段放进一次性工程，结束后立即删除。
  const dir = mkdtempSync(join(tmpdir(), 'hub-mcp-'))
  try {
    const write = (path, data) => {
      mkdirSync(dirname(join(dir, path)), { recursive: true })
      writeFileSync(join(dir, path), data)
    }
    write('registry/token-registry.json', readFileSync(join(root, 'registry/token-registry.json')))
    if (preset !== undefined) {
      const files = exportTheme(hub, { preset })
      for (const name of ['tokens.css', 'theme.css', 'hub-lock.json']) write('design/' + name, files[name])
    }
    write('src/' + filename, code)
    const result = runVerify({ target: dir, files: ['src/' + filename] })
    if (!result.summary.filesScanned) {
      throw new ToolError('INVALID_ARGUMENT', `校验器不扫描 ${filename}：扩展名不受支持，或属于测试文件`)
    }
    return report(result, 'virtual:' + filename)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function verifyInvariants(root, args) {
  const { target, files, code, filename, preset } = args
  const invalid = message => new ToolError('INVALID_ARGUMENT', message)
  if (code !== undefined) {
    if (target !== undefined || files !== undefined) throw invalid('code 不能与 target / files 同时使用')
    return verifyCode(root, args)
  }
  if (filename !== undefined || preset !== undefined) throw invalid('filename 与 preset 只能与 code 一起使用')
  if (target === undefined && files === undefined) throw invalid('请提供 target、files 或 code')
  const hubRoot = realpathSync(root)
  const dir = safePath(hubRoot, hubRoot, target ?? '.')
  const list = files?.map(file => safePath(hubRoot, dir, file)) ?? null
  for (const path of [dir, ...list ?? []]) if (statSync(path).isDirectory()) checkLinks(hubRoot, path)
  const result = runVerify({ target: dir, files: list })
  if (!result.summary.filesScanned) {
    result.notes.push('没有扫描任何文件：扩展名不受支持，或路径在排除范围内（design/、components/ui/、测试文件等）')
  }
  return report(result, posix(relative(hubRoot, dir)) || '.')
}

// ———————————————————————————— JSON-RPC 处理器 ————————————————————————————

const HANDLERS = {
  list_presets: listPresets,
  get_preset_tokens: getPresetTokens,
  search_components: searchComponents,
  list_primitives: listPrimitives,
  verify_invariants: verifyInvariants
}

function callTool(root, { name, arguments: args = {} }) {
  const tool = TOOLS.find(tool => tool.name === name)
  if (!tool) throw new RpcError(INVALID_PARAMS, `Unknown tool: ${name}`)
  if (!isObject(args)) throw new RpcError(INVALID_PARAMS, 'Invalid params: arguments must be an object')
  let data, isError = false
  try {
    checkArguments(tool.inputSchema, args)
    data = HANDLERS[name](root, args)
  } catch (error) {
    isError = true
    data = { error: { code: error instanceof ToolError ? error.code : 'INTERNAL', message: error.message, ...error.details } }
  }
  return { content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data, isError }
}

function readResource(root, { uri }) {
  const resource = RESOURCES.find(resource => resource.uri === uri)
  if (typeof uri !== 'string') throw new RpcError(INVALID_PARAMS, 'Invalid params: uri must be a string')
  if (!resource) throw new RpcError(RESOURCE_NOT_FOUND, 'Resource not found', { uri })
  const text = uri === 'hub://registry/components' ? registryText(root)
    : JSON.stringify(uri === 'hub://presets' ? listPresets(root) : listPrimitives(root))
  return { contents: [{ uri, mimeType: resource.mimeType, text }] }
}

function initialize(root, { protocolVersion }) {
  if (typeof protocolVersion !== 'string') throw new RpcError(INVALID_PARAMS, 'Invalid params: protocolVersion must be a string')
  const { name, version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  return {
    protocolVersion: PROTOCOL_VERSIONS.includes(protocolVersion) ? protocolVersion : PROTOCOL_VERSIONS[0],
    capabilities: { tools: {}, resources: {} },
    serverInfo: { name, title: 'UI Design Hub', version },
    instructions: '编写界面前先用 list_presets 选定一套预设，再用 get_preset_tokens 读取语义 Token 与硬约束；'
      + '用 search_components 和 list_primitives 复用现有实现；交付前用 verify_invariants 校验代码。'
  }
}

const METHODS = {
  initialize,
  ping: () => ({}),
  'tools/list': () => ({ tools: TOOLS }),
  'tools/call': callTool,
  'resources/list': () => ({ resources: RESOURCES }),
  'resources/read': readResource
}

const failure = (id, code, message, data) =>
  ({ jsonrpc: '2.0', id, error: { code, message, ...data !== undefined && { data } } })

function dispatch(root, message) {
  if (!isObject(message)) return failure(null, INVALID_REQUEST, 'Invalid Request')
  const { jsonrpc, id, method, params = {} } = message
  const validId = typeof id === 'string' || Number.isFinite(id)
  // 本服务不向客户端发请求，收到的响应一律忽略。
  if (jsonrpc === '2.0' && method === undefined && (Object.hasOwn(message, 'result') || Object.hasOwn(message, 'error'))) return null
  if (jsonrpc !== '2.0' || typeof method !== 'string' || (Object.hasOwn(message, 'id') && !validId)) {
    return failure(validId ? id : null, INVALID_REQUEST, 'Invalid Request')
  }
  // 通知不产生响应，包括 notifications/initialized 与未知通知。
  if (!validId) return null
  try {
    if (!Object.hasOwn(METHODS, method)) throw new RpcError(METHOD_NOT_FOUND, `Method not found: ${method}`)
    if (!isObject(params)) throw new RpcError(INVALID_PARAMS, 'Invalid params: expected an object')
    return { jsonrpc: '2.0', id, result: METHODS[method](root, params) }
  } catch (error) {
    if (error instanceof RpcError) return failure(id, error.code, error.message, error.data)
    return failure(id, INTERNAL_ERROR, `Internal error: ${error.message}`)
  }
}

/**
 * 创建与传输层无关的同步处理器。
 * 入参可以是 JSON 文本或已解析的消息；返回响应对象，无需响应时返回 null。
 */
export function createMcpHandler({ root = repo } = {}) {
  return function handle(message) {
    if (typeof message === 'string') {
      try {
        message = JSON.parse(message)
      } catch {
        return failure(null, PARSE_ERROR, 'Parse error')
      }
    }
    if (!Array.isArray(message)) return dispatch(root, message)
    // 2025-03-26 版协议允许批量消息。
    if (!message.length) return failure(null, INVALID_REQUEST, 'Invalid Request')
    const responses = message.map(entry => dispatch(root, entry)).filter(Boolean)
    return responses.length ? responses : null
  }
}

// ———————————————————————————— stdio 传输 ————————————————————————————

/**
 * 增量解码器：同时识别按行分隔的 JSON 与 Content-Length 帧。
 * 每条消息调用 onMessage(text, framed)；帧头损坏时 text 为 null。
 */
export function createDecoder(onMessage) {
  let buffer = Buffer.alloc(0)

  // 返回 { end, length }；帧头未收全时返回 null。遇到非帧头行立即截止，以便从该行恢复。
  function readHeader() {
    let start = 0, length = null
    while (true) {
      const newline = buffer.indexOf(10, start)
      if (newline < 0) return null
      const line = buffer.toString('latin1', start, newline).trim()
      if (!line) return { end: newline + 1, length }
      if (!/^[\w-]+\s*:/.test(line)) return { end: start, length: null }
      const match = /^content-length\s*:\s*(\d+)$/i.exec(line)
      if (match) length = Number(match[1])
      start = newline + 1
    }
  }

  function next(ended) {
    let start = 0
    while (buffer[start] === 10 || buffer[start] === 13) start++
    buffer = buffer.subarray(start)
    if (!buffer.length) return false
    if (/^content-(?:length|type)\s*:/i.test(buffer.toString('latin1', 0, 64))) {
      const header = readHeader()
      const complete = header && (header.length === null || buffer.length >= header.end + header.length)
      if (!complete) {
        if (!ended) return false
        buffer = Buffer.alloc(0)
        onMessage(null, true)
        return false
      }
      const end = header.end + (header.length ?? 0)
      const text = header.length === null ? null : buffer.toString('utf8', header.end, end)
      buffer = buffer.subarray(end)
      onMessage(text, true)
      return true
    }
    let newline = buffer.indexOf(10)
    if (newline < 0) {
      if (!ended) return false
      newline = buffer.length
    }
    const text = buffer.toString('utf8', 0, newline)
    buffer = buffer.subarray(newline + 1)
    if (text.trim()) onMessage(text, false)
    return true
  }

  return {
    push(chunk) {
      buffer = Buffer.concat([buffer, chunk])
      while (next(false));
    },
    end() {
      while (next(true));
    }
  }
}

/** 在给定的流上提供服务，输入结束或输出端关闭后 resolve。响应沿用请求的分帧方式。 */
export function serveStdio({ root = repo, input = process.stdin, output = process.stdout } = {}) {
  const handle = createMcpHandler({ root })
  const decoder = createDecoder((text, framed) => {
    const response = handle(text ?? '')
    if (!response) return
    const body = JSON.stringify(response)
    output.write(framed ? `Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}` : body + '\n')
  })
  return new Promise((done, fail) => {
    input.on('data', chunk => decoder.push(chunk))
    input.on('end', () => {
      decoder.end()
      done()
    })
    input.on('error', fail)
    output.on('error', error => {
      if (error.code !== 'EPIPE') return fail(error)
      input.destroy()
      done()
    })
  })
}

if (import.meta.main) {
  serveStdio().catch(error => {
    console.error('mcp: ' + error.message)
    process.exitCode = 1
  })
}
