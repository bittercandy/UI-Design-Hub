#!/usr/bin/env node
// 零依赖的本地 Design System MCP Server v3.0.0（stdio，JSON-RPC 2.0）。
//
// 启动：node scripts/hub.mjs mcp   或   node scripts/mcp-server.mjs
// 客户端配置示例：{ "command": "node", "args": ["<hub>/scripts/hub.mjs", "mcp"] }
//
// 预设、组件、原语与拼装模板在每次调用时从磁盘读取，新增条目无需改动本文件或重启。
// stdout 只输出协议消息，诊断信息一律写 stderr。

import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createRequire, stripTypeScriptTypes } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep, win32 } from 'node:path'
import { buildRegistryArtifacts } from './build-shadcn-registry.mjs'
import { exportTokens } from './export-tokens-formats.mjs'
import { exportTheme, loadHubFrom, themeVars } from './hub.mjs'
import { MAX_ITEMS, verify } from './verify-invariants.mjs'

const repo = resolve(import.meta.dirname, '..')
const require = createRequire(import.meta.url)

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
const maxShowpiece = { type: 'integer', minimum: 0, maximum: 2, description: '每页允许的 Showpiece 数量上限' }
const input = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false })
const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }

// 格式 → 文件名后缀，与 export-tokens-formats.mjs --out 写出的文件名一致（该表未导出，由测试对照 CLI 锁定）。
const TOKEN_FORMATS = {
  'style-dictionary': 'style-dictionary.json',
  'figma-variables': 'figma-variables.json',
  'tailwind-v4': 'tailwind-v4.css',
  scss: 'scss'
}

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
  },
  {
    name: 'compose_page',
    title: '拼装整页',
    description: '用内置模板或自选区块拼装一张整页，返回导出命令 cliCommand、blockCount、blocks 摘要与零依赖单文件 html。template 与 blocks 必须且只能传一个；模板见资源 hub://composer/templates，区块 ID 用 search_components 按 category=page-block 检索。',
    inputSchema: input({
      preset: string('预设 ID，例如 PRO-02；省略时使用模板的推荐预设，自选区块则使用首个预设'),
      mode: string('明暗模式，省略时使用预设的默认模式', { enum: ['light', 'dark'] }),
      blocks: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 40, description: '区块 ID，按页面从上到下的顺序排列，可重复' },
      template: string('内置模板的 ID 或名称，例如 saas-website'),
      title: string('页面标题，省略时由预设名称生成')
    })
  },
  {
    name: 'get_shadcn_item',
    title: '读取 shadcn 条目',
    description: '返回指定组件、动效或区块的 shadcn Registry v2 registry-item JSON，与静态端点 /r/<id>.json 内容一致。',
    inputSchema: input({
      id: string('组件或区块 ID，例如 button-group 或 block-hero-cta'),
      baseUrl: string('写入 meta.url 的注册表地址，须为不含查询串与凭据的 HTTP(S) URL；省略时使用官方端点')
    }, ['id'])
  },
  {
    name: 'export_tokens_format',
    title: '导出标准格式 Token',
    description: '把指定预设的设计 Token 导出为 Style Dictionary（DTCG JSON）、Figma Variables JSON、Tailwind CSS v4 @theme 或 SCSS 变量。content 是完整的文件文本，可直接以 filename 落盘。',
    inputSchema: input({
      preset: string('预设 ID，例如 PRO-02'),
      format: string('目标格式', { enum: Object.keys(TOKEN_FORMATS) }),
      mode: string('导出的明暗模式，both 同时包含两种', { enum: ['light', 'dark', 'both'], default: 'both' })
    }, ['preset', 'format'])
  },
  {
    name: 'check_preset_fit',
    title: '按场景推荐预设',
    description: '根据中英文场景匹配审美契约，按得分返回推荐预设和理由。命中不适用场景的预设单列在 avoid，未命中时不补位。',
    inputSchema: input({
      scenario: string('页面场景或关键词，例如政务审批、SaaS analytics dashboard'),
      mode: string('仅考虑默认模式匹配的预设', { enum: ['light', 'dark'] }),
      limit: { type: 'integer', description: '最多推荐几套预设', minimum: 1, maximum: 5, default: 3 }
    }, ['scenario'])
  },
  {
    name: 'get_preflight_brief',
    title: '生成四行开工定调',
    description: '用预设默认模式的语义 Token 和审美契约生成四行定调，返回 lines 和可粘贴进任务卡的 markdown。',
    inputSchema: input({
      preset: string('预设 ID，例如 PRO-02'),
      pageGoal: string('本页要完成的任务，例如核对生产环境发布状态')
    }, ['preset'])
  },
  {
    name: 'audit_taste',
    title: '静态审美审计',
    description: '扫描 .tsx/.jsx/.html/.css 的审美反模式，返回 passed、评分、问题定位和修复建议。snippet 与 files 必须二选一。',
    inputSchema: {
      ...input({
        snippet: string('直接在内存中扫描的代码片段'),
        filename: string('仅用于 snippet，扩展名决定解析方式', { default: 'snippet.tsx' }),
        files: { type: 'array', items: { type: 'string' }, minItems: 1, description: '相对 Hub 根目录的文件路径列表' },
        preset: string('附带此预设的审美契约摘要，例如 PRO-02'),
        freeform: boolean('无预设时启用 AP-07 和 AP-08，不能与 preset 同时启用'),
        maxShowpiece,
        strict: boolean('默认无 error 即 passed，开启后 warning 也会使 passed 为 false，评分不变')
      }),
      oneOf: [{ required: ['snippet'] }, { required: ['files'] }],
      not: { required: ['files', 'filename'] },
      if: { required: ['freeform'], properties: { freeform: { const: true } } },
      then: { not: { required: ['preset'] } }
    }
  },
  {
    name: 'synthesize_theme',
    title: '合成自由主题',
    description: '无需预设，生成明暗双模式语义 Token、tokens.css、对比度审计、审美契约与 4 行开工定调。',
    inputSchema: input({
      hue: { type: 'number', minimum: 0, maximum: 360, description: '主色相角度' },
      chroma: string('色彩饱和度', { enum: ['muted', 'balanced', 'vivid'] }),
      surfaceTone: string('背景基调', { enum: ['pure', 'warm-paper', 'cool-slate', 'deep-charcoal', 'deep-navy'] }),
      mode: string('默认明暗模式', { enum: ['light', 'dark'] }),
      density: string('信息密度', { enum: ['compact', 'comfortable', 'spacious'] }),
      radius: string('圆角风格', { enum: ['sharp', 'balanced', 'soft'] }),
      typography: string('排版风格', { enum: ['editorial-serif', 'modern-sans', 'technical-mono', 'display-brand'] }),
      maxShowpiece,
      intent: string('页面设计意图', { pattern: '\\S' })
    })
  }
].map(tool => ({ ...tool, annotations }))

const RESOURCES = [
  { uri: 'hub://presets', name: 'presets', title: '设计预设', description: '全部正式预设及其四维坐标与适用场景' },
  { uri: 'hub://registry/components', name: 'components-registry', title: '组件注册表', description: '组件、动效与页面区块的完整注册表' },
  { uri: 'hub://primitives', name: 'primitives', title: '交互原语', description: '跨框架交互原语的模块、导出 API 与文件路径' },
  { uri: 'hub://composer/templates', name: 'composer-templates', title: '整页拼装模板', description: '内置整页模板的名称、适用场景、推荐预设与区块 ID 序列，可直接传给 compose_page' },
  { uri: 'hub://primitives/catalog', name: 'primitives-catalog', title: '交互原语目录', description: '全部 .mjs 与 .css 成对的跨框架交互原语：模块名、两个文件的相对路径、导出函数名与总数' },
  { uri: 'hub://taste/contracts', name: 'taste-contracts', title: '审美契约', description: '全局禁忌、四行定调提示、预设和整页模板的审美约束' }
].map(resource => ({ ...resource, mimeType: 'application/json' }))

// 只覆盖上面 inputSchema 实际用到的关键字。
function checkArguments({ properties, required }, args) {
  const fail = message => { throw new ToolError('INVALID_ARGUMENT', message) }
  for (const key of required) if (args[key] === undefined) fail(`缺少参数 ${key}`)
  for (const [key, value] of Object.entries(args)) {
    if (!Object.hasOwn(properties, key)) fail(`未知参数 ${key}，可用参数：${Object.keys(properties).join('、')}`)
    const { type, enum: allowed, minimum, maximum, minItems, maxItems } = properties[key]
    const valid = type === 'integer' ? Number.isInteger(value)
      : type === 'array' ? Array.isArray(value) && value.every(item => typeof item === 'string')
      : typeof value === type
    if (!valid) fail(`参数 ${key} 应为 ${type === 'array' ? '字符串数组' : type}`)
    if (allowed && !allowed.includes(value)) fail(`参数 ${key} 只能是 ${allowed.join(' / ')}`)
    if (value < minimum || value > maximum) fail(`参数 ${key} 应在 ${minimum}–${maximum} 之间`)
    if (value.length < minItems) fail(`参数 ${key} 不能为空`)
    if (value.length > maxItems) fail(`参数 ${key} 最多 ${maxItems} 项`)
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

// 仅解释内置 taste v1 Schema 使用的关键字。只解析本地 $defs，数据文件不能指定校验器。
function validateTaste(data, schema) {
  function check(value, rule, path) {
    if (rule.$ref) rule = schema.$defs[rule.$ref.slice('#/$defs/'.length)]
    const fail = reason => { throw new Error(path + ': ' + reason) }
    const type = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value
    if (rule.type && ![rule.type].flat().includes(type) && !(rule.type === 'integer' && Number.isInteger(value))) {
      fail('expected ' + rule.type)
    }
    if (Object.hasOwn(rule, 'const') && value !== rule.const) fail('expected ' + rule.const)
    if (rule.enum && !rule.enum.includes(value)) fail('expected one of ' + rule.enum.join(', '))
    if (type === 'string' && rule.pattern && !new RegExp(rule.pattern, 'u').test(value)) fail('invalid text or ID')
    if (type === 'number' && (!Number.isFinite(value) || value < rule.minimum || value > rule.maximum ||
      value <= rule.exclusiveMinimum)) fail('out of range')
    if (type === 'array') {
      if (value.length < rule.minItems || value.length > rule.maxItems) fail('invalid array length')
      if (rule.uniqueItems && new Set(value).size !== value.length) fail('duplicate entry')
      value.forEach((item, i) => check(item, rule.items, path + '[' + i + ']'))
    }
    if (type === 'object') {
      if (Object.keys(value).length < rule.minProperties) fail('empty map')
      for (const key of rule.required ?? []) {
        if (!Object.hasOwn(value, key)) fail('missing ' + key)
      }
      for (const [key, entry] of Object.entries(value)) {
        const child = path + '.' + key
        if (rule.propertyNames) check(key, rule.propertyNames, child)
        const field = Object.hasOwn(rule.properties ?? {}, key) ? rule.properties[key] : rule.additionalProperties
        if (!field) fail('unknown field ' + key)
        check(entry, field, child)
      }
    }
  }
  check(data, schema, 'registry/taste-contracts.json')
}

// 只缓存随服务发布的 Schema。每次请求重新读取一次数据，只有文件缺失允许降级。
let tasteSchema
export function readTasteContracts(root) {
  let text
  try {
    text = readFileSync(join(root, 'registry/taste-contracts.json'), 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
  let data
  try {
    data = JSON.parse(text)
  } catch (error) {
    throw new Error('registry/taste-contracts.json: ' + error.message, { cause: error })
  }
  tasteSchema ??= JSON.parse(readFileSync(join(repo, 'schemas/taste-contracts.v1.schema.json'), 'utf8'))
  validateTaste(data, tasteSchema)
  return data
}

function tasteSummary(preset) {
  if (!preset) return null
  const { intent, unsuitableScenes, densityRhythm, typeAndContrastAnchors } = preset
  return { intent, unsuitableScenes, singleScreenFocus: densityRhythm.singleScreenFocus,
    maxShowpiecePerPage: typeAndContrastAnchors.maxShowpiecePerPage }
}

function presetTaste(data, id) {
  if (!data?.presets[id]) return null
  return { ...data.presets[id], globalAntiPatterns: data.globalAntiPatterns, preflightPrompt: data.preflightPrompt }
}

function pageTaste(data, presetId, templateId) {
  if (!data) return null
  return {
    preset: data.presets[presetId] ?? null,
    template: templateId ? data.templates[templateId] ?? null : null,
    globalAntiPatterns: data.globalAntiPatterns,
    preflightPrompt: data.preflightPrompt
  }
}

function listPresets(root, { query } = {}) {
  const hub = loadHubFrom(root)
  const taste = readTasteContracts(root)
  const words = terms(query)
  const presets = hub.catalog.presets.filter(preset => preset.status === 'approved').map(preset => {
    const { id, name, dims, defaultMode, scenes, keywords, memoryPoint } = preset
    const dimNames = Object.fromEntries(Object.entries(dimensions(hub, preset)).map(([axis, entry]) => [axis, entry.name]))
    return { id, name, dims, dimNames, defaultMode, scenes, keywords, memoryPoint,
      tasteSummary: tasteSummary(taste?.presets[id]) }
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
    tasteContract: presetTaste(readTasteContracts(root), preset.id),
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

// 只扩展查询词，不绑定预设 ID。具体场景、权重命中和避坑理由均取自当前仓库。
const sceneAliases = {
  government: '政务', gov: '政务', public: '公共', approval: '审批', approvals: '审批', archive: '档案',
  admin: '后台', backend: '后台', operations: 'ops', console: '控制', deployment: '发布', developer: '开发',
  inventory: '库存', spreadsheet: '表格', crud: '增删', table: '表格', form: '表单',
  reading: '阅读', reader: '阅读', writing: '写作', article: '长文', notes: '笔记', knowledge: '知识',
  night: '夜间 暗光', desktop: '桌面', file: '文件', files: '文件', productivity: '待办', todo: '待办',
  portfolio: '作品', exhibition: '展览', marketing: '宣传 官网', landing: '落地', brand: '品牌',
  blog: '博客', magazine: '杂志', editorial: '期刊', website: '官网',
  dashboard: '看板 指标 运营 面板', analytics: '分析', report: '报表', reports: '报表',
  monitoring: '监控', realtime: '实时', logs: '日志', log: '日志', alerts: '告警', alert: '告警',
  accessibility: '障碍', accessible: '障碍', kiosk: '终端', mobile: '手机',
  finance: '财务 银行 总账', financial: '财务 银行 总账', banking: '银行', reconciliation: '对账 勾对',
  ecommerce: '电商 零售', shop: '店铺', retail: '零售', product: '商品', store: '店铺',
  education: '课程', learning: '研习', course: '课程', medical: '医疗 门诊', healthcare: '医疗 门诊',
  政府: '政务', 运维: 'ops', 编辑: 'editor', 展示: 'showcase', 仪表: '看板', 电商: '零售',
  金融: '银行', 财务: '总账', 对账: '勾对', 医疗: '门诊', 教育: '课程'
}

// 中文取相邻双字以支持无空格的句子，英文整词匹配（避免 ops 误中 DevOps）。
function sceneWords(text) {
  const words = new Set()
  for (const [word] of text.normalize('NFKC').toLowerCase().matchAll(/\p{Script=Han}+|[a-z0-9]+/gu)) {
    if (/^[a-z0-9]/.test(word)) words.add(word)
    else for (const pair of pairs(word)) {
      if (!/[的与和]/.test(pair)) words.add(pair)
    }
  }
  return words
}

function checkPresetFit(root, { scenario, mode, limit = 3 }) {
  if (!scenario.trim()) throw new ToolError('INVALID_ARGUMENT', '参数 scenario 不能为空')
  const { catalog } = loadHubFrom(root)
  const taste = readTasteContracts(root)
  if (!taste) throw new ToolError('MISSING_TASTE_CONTRACT', '缺少 registry/taste-contracts.json')
  const query = scenario.trim().toLowerCase()
  const words = sceneWords(query.replace(/e-commerce/g, 'ecommerce'))
  for (const word of [...words]) {
    if (Object.hasOwn(sceneAliases, word)) {
      for (const alias of sceneAliases[word].split(' ')) words.add(alias)
    }
  }
  for (const generic of ['页面', '系统', '需要', '管理', '用户', '数据', '使用', '一个', '面向']) words.delete(generic)

  const recommended = [], avoid = []
  for (const { id, name, defaultMode, status, scenes } of catalog.presets) {
    if (status !== 'approved' || (mode && defaultMode !== mode)) continue
    const tasteContract = presetTaste(taste, id)
    if (!tasteContract) continue
    const { intent, suitableScenes, unsuitableScenes, densityRhythm } = tasteContract
    const reasons = []
    const matched = new Set()
    let score = 0
    // 每个词只按最强证据加分，避免同一场景在预设和契约中重复计分。
    function reward(text, weight, label) {
      const hits = sceneWords(text).intersection(words).difference(matched)
      if (!hits.size) return
      for (const hit of hits) matched.add(hit)
      score += weight * hits.size
      reasons.push(label + text)
    }
    for (const scene of suitableScenes) reward(scene, 4, '适用场景：')
    reward(intent, 2, '设计意图：')
    for (const scene of scenes) reward(scene, 1, '预设场景：')
    reward(name, 1, '预设名称：')

    // 只匹配逗号前的场景，忽略后面的原因和替代 ID。正反场景共享的词
    // （如“在线课程”与“课程招生”中的“课程”）不足以单独触发警告。
    const warnings = unsuitableScenes.filter(scene => {
      const subject = scene.split(/[，,]/, 1)[0]
      const hits = sceneWords(subject).intersection(words)
      return hits.difference(matched).size > 0 || query.includes(subject.toLowerCase())
    })
    score -= 6 * warnings.length
    if (warnings.length) avoid.push({ id, name, score, reasons: warnings })
    else if (score > 0) recommended.push({ id, name, mode: defaultMode, score, reasons, densityRhythm, tasteContract })
  }
  recommended.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
  avoid.sort((a, b) => a.score - b.score || a.id.localeCompare(b.id))
  return { scenario, recommended: recommended.slice(0, limit), avoid: avoid.map(({ id, name, reasons }) => ({ id, name, reasons })) }
}

function getPreflightBrief(root, { preset, pageGoal = '' }) {
  const { mode, tokens, tasteContract } = getPresetTokens(root, { preset })
  if (!tasteContract) throw new ToolError('MISSING_TASTE_CONTRACT', '缺少预设审美契约 ' + preset)
  const { densityRhythm, typeAndContrastAnchors, antiPatterns } = tasteContract
  const { level, whitespace, singleScreenFocus } = densityRhythm
  const accent = tokens['--brand'] === tokens['--primary'] ? '--primary' : '--brand'
  // 大屏契约要求远看的标签与坐标轴至少使用 text-base。
  const caption = preset === 'DATA-11' ? 'text-base' : 'text-sm'
  const goal = pageGoal.trim()
  const lines = [
    `1. 主背景用 \`var(--background)\`（${tokens['--background']}），唯一强调色用 \`var(${accent})\`（${tokens[accent]}），只标首要操作或当前焦点。`,
    `2. 字号层级与留白：L1 ${typeAndContrastAnchors.l1Scale}，L2 text-xl，正文 text-base（${tokens['--density-text-base']} / ${tokens['--density-leading']}），辅助 ${caption}。密度 ${level}，留白 ${whitespace}，间距基准 ${tokens['--density-unit']}。`,
    `3. 单屏唯一视觉重心：${goal ? '围绕「' + goal + '」，' : ''}${singleScreenFocus}`,
    `4. 砍掉的装饰与反模式：${antiPatterns.slice(0, 2).join(' ')}`
  ].map(line => line.replace(/\s+/gu, ' ').trim())
  return { preset, mode, lines, markdown: lines.join('\n') }
}

function exportTokensFormat(root, { preset: id, format, mode = 'both' }) {
  const hub = loadHubFrom(root)
  const preset = findPreset(hub, id).id
  const output = exportTokens({ preset, format, mode }, hub)
  // 序列化方式与导出脚本写盘时相同。
  const content = typeof output === 'string' ? output : JSON.stringify(output, null, 2) + '\n'
  return { preset, format, mode, filename: `${preset}.${TOKEN_FORMATS[format]}`, content }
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

// 目录只收录脚本与样式成对的原语；缺少样式的模块仍可通过 list_primitives 查到。
function primitivesCatalog(root) {
  const { entry, primitives: modules } = listPrimitives(root)
  const primitives = modules.filter(({ files }) => files.style)
    .map(({ name, exports, files }) => ({ name, mjs: files.script, css: files.style, exports }))
  return { total: primitives.length, entry, primitives }
}

// ———————————————————————————— 整页拼装与 shadcn 条目 ————————————————————————————

const pairs = text => new Set(Array.from({ length: Math.max(0, text.length - 1) }, (_, i) => text.slice(i, i + 2)))

// 按 ID 与名称的相邻字符重合度（Dice 系数）给出最多 5 个相近条目；包含关系优先。
function suggest(wanted, entries) {
  const text = wanted.trim().toLowerCase().slice(0, 100)
  const target = pairs(text)
  const score = value => {
    const own = pairs(value.toLowerCase())
    const dice = 2 * own.intersection(target).size / (own.size + target.size || 1)
    return dice + (text.length > 1 && value.toLowerCase().includes(text) ? 1 : 0)
  }
  return entries.map(({ id, name }) => ({ id, name, score: Math.max(score(id), score(name)) }))
    .filter(entry => entry.score >= 0.3)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(({ id, name }) => ({ id, name }))
}

function unknown(code, label, id, entries) {
  const suggestions = suggest(id, entries)
  const hint = suggestions.length ? `，相近的有：${suggestions.map(entry => entry.id).join('、')}` : ''
  return new ToolError(code, `未知${label} ${id}${hint}`, { suggestions })
}

const escapeHtml = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;')

// 类型剥离在部分 Node 24 版本中会发出 ExperimentalWarning；这里只静音这一次同步调用，保持 stderr 干净。
function stripTypes(source) {
  const { emitWarning } = process
  process.emitWarning = () => {}
  try {
    return stripTypeScriptTypes(source)
  } finally {
    process.emitWarning = emitWarning
  }
}

/**
 * 直接运行 showroom 的拼装引擎，模板、样式与 HTML 因此只有一份实现，结果与拼装工作台一致。
 * 该文件导入的是 showroom 构建时才生成的 JSON，这里改为注入同源的仓库数据。
 */
function loadComposer(root, hub) {
  const presets = hub.catalog.presets.filter(preset => preset.status === 'approved')
  const modules = {
    '../generated/components-catalog.json': JSON.parse(registryText(root)),
    './catalog': { MODES: hub.catalog.modes, catalog: { ...hub.catalog, presets }, findPreset: id => presets.find(preset => preset.id === id) },
    './exporters': { kit: { sets: hub.sets } },
    './starter': { escapeHtml },
    './taste-contracts': { getTasteContract: id => readTasteContracts(root)?.presets?.[id] ?? null }
  }
  const names = []
  const code = stripTypes(readFileSync(join(root, 'showroom/src/lib/composer.ts'), 'utf8'))
    .replace(/^import (.+?) from '(.+?)'/gm, (_, binding, path) => {
      if (!Object.hasOwn(modules, path)) throw new Error(`composer.ts 引入了未注入的模块 ${path}`)
      return `const ${binding} = modules['${path}']`
    })
    .replace(/^export (const|function) (\w+)/gm, (_, keyword, name) => {
      names.push(name)
      return `${keyword} ${name}`
    })
  return new Function('modules', `'use strict'\n${code}\nreturn { ${names.join(', ')} }`)(modules)
}

// 按预设登记的适用场景为每套模板选定；未列出的新模板使用首个预设。
const TEMPLATE_PRESETS = {
  'saas-website': 'CRE-09', // 独立产品官网
  'ai-landing': 'CRE-10', // 杂志式落地页
  'admin-overview': 'PRO-15', // SaaS 分析后台、增长看板
  'docs-changelog': 'PRO-02' // API 管理、配置中心
}
const recommendedPreset = (composer, template) => TEMPLATE_PRESETS[template.id] ?? composer.createComposerState().preset

function listTemplates(root) {
  const composer = loadComposer(root, loadHubFrom(root))
  const taste = readTasteContracts(root)
  const templates = composer.COMPOSER_TEMPLATES.map(template => {
    const { id, name, description, blockIds } = template
    const preset = recommendedPreset(composer, template)
    return { id, name, scenario: description, recommendedPreset: preset, blocks: blockIds,
      tasteContract: pageTaste(taste, preset, id) }
  })
  return { total: templates.length, templates }
}

function composePage(root, { preset: presetId, mode: requested, blocks, template: templateId, title }) {
  const invalid = message => new ToolError('INVALID_ARGUMENT', message)
  if ((blocks === undefined) === (templateId === undefined)) throw invalid('template 与 blocks 必须且只能提供一个')
  if (title !== undefined && !title.trim()) throw invalid('参数 title 不能为空')
  const hub = loadHubFrom(root)
  const composer = loadComposer(root, hub)
  const { COMPOSER_BLOCKS, COMPOSER_TEMPLATES } = composer

  const template = COMPOSER_TEMPLATES.find(({ id, name }) => id === templateId || name === templateId)
  if (templateId !== undefined && !template) {
    const error = unknown('UNKNOWN_TEMPLATE', '模板', templateId, COMPOSER_TEMPLATES)
    error.details.available = COMPOSER_TEMPLATES.map(({ id }) => id)
    throw error
  }
  const preset = findPreset(hub, presetId ?? (template ? recommendedPreset(composer, template) : composer.createComposerState().preset))
  const mode = requested ?? preset.defaultMode
  hub.validate(preset.dims, mode)

  const byId = new Map(COMPOSER_BLOCKS.map(block => [block.id, block]))
  const chosen = (template?.blockIds ?? blocks).map(id => {
    const block = byId.get(id)
    if (!block) throw unknown('UNKNOWN_BLOCK', '区块', id, COMPOSER_BLOCKS)
    // hub.mjs export 会拒绝不兼容的区块，提前报告以保证 cliCommand 可执行。
    if (!block.compatiblePresets.includes(preset.id)) {
      throw new ToolError('INCOMPATIBLE_BLOCK', `区块 ${id} 与预设 ${preset.id} 不兼容`, { compatiblePresets: block.compatiblePresets })
    }
    return block
  })
  const ids = chosen.map(block => block.id)
  const sections = ids.map((blockId, index) => ({ id: `s${index + 1}`, blockId }))
  let html = composer.generateComposedStarterHtml({ preset: preset.id, mode, sections })
  // 标题同时用于 <title> 与没有一级标题时补上的隐藏 <h1>。
  const defaultTitle = /<title>([^<]*)<\/title>/.exec(html)[1]
  if (title !== undefined) {
    for (const [open, close] of [['<title>', '</title>'], ['<h1 class="sr-only">', '</h1>']]) {
      html = html.replace(open + defaultTitle + close, () => open + escapeHtml(title.trim()) + close)
    }
  }
  return {
    preset: preset.id,
    presetName: preset.name,
    mode,
    template: template?.id ?? null,
    tasteContract: pageTaste(readTasteContracts(root), preset.id, template?.id),
    cliCommand: composer.buildComposerCliCommand(preset.id, mode, ids),
    blockCount: chosen.length,
    blocks: chosen.map(({ id, name, tier, a11y, tokensUsed }, index) => ({ section: `section-${index + 1}`, id, name, tier, a11y, tokensUsed })),
    html
  }
}

function getShadcnItem(root, { id, baseUrl }) {
  const { items } = JSON.parse(registryText(root))
  if (!items.some(item => item.id === id)) throw unknown('UNKNOWN_ITEM', '组件或区块', id, items)
  // 构建脚本只提供整包写出，因此构建到一次性目录后取出单个条目。
  const outDir = mkdtempSync(join(tmpdir(), 'hub-mcp-'))
  try {
    buildRegistryArtifacts({ root, outDir, baseUrl })
    return JSON.parse(readFileSync(join(outDir, id + '.json'), 'utf8'))
  } catch (error) {
    if (error.code === 'ERR_INVALID_URL' || error.message.startsWith('Invalid --base-url')) {
      throw new ToolError('INVALID_ARGUMENT', `参数 baseUrl 须为不含查询串、片段与凭据的 HTTP(S) URL：${baseUrl}`)
    }
    throw error
  } finally {
    rmSync(outDir, { recursive: true, force: true })
  }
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

function checkFilename(filename) {
  if (filename !== basename(filename) || !/^[\w][\w.-]*$/.test(filename)) {
    throw new ToolError('PATH_NOT_ALLOWED', `filename 只能是不含目录的文件名：${filename}`)
  }
}

function verifyCode(root, { code, filename = 'snippet.tsx', preset }) {
  checkFilename(filename)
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

// ———————————————————————————— 静态审美审计 ————————————————————————————

function checkAuditExtension(file) {
  if (!/\.(tsx|jsx|html|css)$/i.test(file)) {
    throw new ToolError('INVALID_ARGUMENT', `不支持的文件 ${file}，请提供 .tsx/.jsx/.html/.css`)
  }
}

function* auditSources(root, files) {
  const hubRoot = realpathSync(root)
  const seen = new Set()
  for (const file of files) {
    if (isAbsolute(file) || win32.isAbsolute(file)) {
      throw new ToolError('PATH_NOT_ALLOWED', `请使用仓内相对路径：${file}`)
    }
    const path = safePath(hubRoot, hubRoot, file)
    checkAuditExtension(file)
    if (!statSync(path).isFile()) throw new ToolError('INVALID_ARGUMENT', `请提供普通文件：${file}`)
    if (seen.has(path)) continue
    seen.add(path)
    yield { file, source: readFileSync(path, 'utf8') }
  }
}

function auditTaste(root, { snippet, filename, files, preset, freeform, maxShowpiece, strict = false }) {
  if (freeform && preset !== undefined) {
    throw new ToolError('INVALID_ARGUMENT', 'freeform: true 与 preset 互斥')
  }
  if ((snippet === undefined) === (files === undefined)) {
    throw new ToolError('INVALID_ARGUMENT', 'snippet 与 files 必须二选一')
  }
  if (snippet !== undefined) {
    filename ??= 'snippet.tsx'
    checkFilename(filename)
    checkAuditExtension(filename)
  } else if (filename !== undefined) {
    throw new ToolError('INVALID_ARGUMENT', 'filename 只能与 snippet 一起使用')
  }
  let presetGuidance
  if (preset !== undefined) {
    findPreset(loadHubFrom(root), preset)
    presetGuidance = tasteSummary(readTasteContracts(root)?.presets[preset])
    if (!presetGuidance) throw new ToolError('MISSING_TASTE_CONTRACT', '缺少预设审美契约 ' + preset)
  }
  // 审计器静态导入契约。按需加载，避免缺少契约的仓库无法启动其他工具或执行 doctor。
  const { auditFiles } = require('./taste-audit.mjs')
  const sources = files ? auditSources(root, files) : [{ file: filename, source: snippet }]
  const result = auditFiles(sources, { preset, freeform, maxShowpiece })
  const { errors, warnings } = result.summary
  const passed = errors === 0 && (!strict || warnings === 0)
  return { passed, ...result, ...(presetGuidance && { presetGuidance }) }
}

function synthesizeThemeTool(_root, options) {
  // 与审计器一样按需加载，让精简仓库也能运行 doctor。
  const { synthesizeTheme } = require('./synthesize-theme.mjs')
  let theme
  try {
    theme = synthesizeTheme(options)
  } catch (error) {
    if (error instanceof TypeError || error instanceof RangeError) {
      throw new ToolError('INVALID_ARGUMENT', error.message)
    }
    throw error
  }
  const { light, dark } = theme.contrastAudit
  const passed = [...light, ...dark].every(check => check.passed)
  return { ...theme, contrastAudit: { ...theme.contrastAudit, passed } }
}

// ———————————————————————————— JSON-RPC 处理器 ————————————————————————————

const HANDLERS = {
  list_presets: listPresets,
  get_preset_tokens: getPresetTokens,
  search_components: searchComponents,
  list_primitives: listPrimitives,
  verify_invariants: verifyInvariants,
  compose_page: composePage,
  get_shadcn_item: getShadcnItem,
  export_tokens_format: exportTokensFormat,
  check_preset_fit: checkPresetFit,
  get_preflight_brief: getPreflightBrief,
  audit_taste: auditTaste,
  synthesize_theme: synthesizeThemeTool
}

const READERS = {
  'hub://presets': root => JSON.stringify(listPresets(root)),
  'hub://registry/components': registryText,
  'hub://primitives': root => JSON.stringify(listPrimitives(root)),
  'hub://composer/templates': root => JSON.stringify(listTemplates(root)),
  'hub://primitives/catalog': root => JSON.stringify(primitivesCatalog(root)),
  'hub://taste/contracts': root => JSON.stringify(readTasteContracts(root) ?? {
    available: false, message: '未找到 registry/taste-contracts.json，添加该文件后重新读取即可。'
  })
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
  return { contents: [{ uri, mimeType: resource.mimeType, text: READERS[uri](root) }] }
}

function initialize(root, { protocolVersion }) {
  if (typeof protocolVersion !== 'string') throw new RpcError(INVALID_PARAMS, 'Invalid params: protocolVersion must be a string')
  const { name } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  return {
    protocolVersion: PROTOCOL_VERSIONS.includes(protocolVersion) ? protocolVersion : PROTOCOL_VERSIONS[0],
    capabilities: { tools: {}, resources: {} },
    serverInfo: { name, title: 'UI Design Hub', version: '3.0.0' },
    instructions: '自由原创用 synthesize_theme 生成主题、审美契约和 4 行定调，交付前用 audit_taste(freeform: true) 检查源码，maxShowpiece 沿用返回的 options.maxShowpiece。'
      + '快速基线用 check_preset_fit 按场景推荐或用 list_presets 浏览，选定一套预设，再用 get_preset_tokens 读取语义 Token 与硬约束。'
      + '用 search_components 和 list_primitives 选择已有区块和原语，禁止裸造。'
      + '用 get_preflight_brief 生成 4 行定调，严格遵守返回的 tasteContract，再用 compose_page 拼装整页。'
      + '用 get_shadcn_item 取得 shadcn 安装条目，用 export_tokens_format 导出其他工具链所需的 Token 文件。'
      + '交付前用 audit_taste 检查审美反模式，再用 verify_invariants 校验业务源码。'
      + '检查拼装页时用 filename="page.html"，将整页传给 snippet，校验 code 时单独提供业务代码以免内联 Token 被判为重定义。'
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
