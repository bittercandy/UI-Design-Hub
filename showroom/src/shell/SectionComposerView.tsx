// 区块拼装台（TASK-118）：左侧挑区块、套模板，右侧排顺序并实时预览整页。
// 拼装、序列化与导出都走 lib/composer；预览直接渲染导出用的整页 HTML，所见即所得。
import { useEffect, useLayoutEffect, useReducer, useRef, useState, type KeyboardEvent } from 'react'
import {
  ArrowDown, ArrowUp, Check, Copy, Download, FileDown, Moon, PanelLeft, Plus, RotateCcw, Search, Sun, Terminal, Trash2, Undo2
} from 'lucide-react'
import { useSelection, type Selection } from '../components/ExportDrawer'
import { useReducedMotion } from '../craft/kit'
import { catalog, findPreset, isCustom, lookOf } from '../lib/catalog'
import {
  addSection, applyTemplate, buildComposerCliCommand, clearSections, COMPOSER_BLOCKS, COMPOSER_TEMPLATES, createComposerState,
  generateComposedStarterHtml, MAX_SECTIONS, moveSection, parseComposerState, removeSection,
  type ComposerSection, type ComposerState
} from '../lib/composer'
import type { AppState } from '../lib/url'
import { Segmented } from './controls'
import { useSize } from './Preview'
import { copyText, download, useIsMobile, useStored, type Actions } from './state'
import './SectionComposerView.css'

export const COMPOSER_KEY = 'ui-design-hub.showroom.composer.v1'
export const COMPOSER_FILE = 'starter-page.html'

type Block = (typeof COMPOSER_BLOCKS)[number]
const BLOCK_BY_ID = new Map(COMPOSER_BLOCKS.map(block => [block.id, block]))
const nameOf = (blockId: string) => BLOCK_BY_ID.get(blockId)?.name ?? blockId

// ———————————————————————————————— 场景与筛选 ————————————————————————————————

// 注册表没有场景字段，这里按用途归类；新上架而未归类的区块自动落入「其他」，不会从目录里消失。
const SCENE_BLOCKS: readonly (readonly [string, string])[] = [
  ['官网营销', 'hero-cta bento-hero-showcase feature-bento testimonial-wall pricing-tiers pricing-comparison-matrix faq-help-center email-campaign-builder'],
  ['后台与数据', 'app-shell dashboard-kpi command-dashboard-grid analytics-funnel-report analytics-cohort-retention data-import-mapper data-export-scheduler file-manager-browser saas-usage-quota-panel empty-error'],
  ['AI 应用', 'ai-composer ai-chat-workspace ai-workflow-builder ai-agent-playground-split ai-knowledge-base-rag ai-prompt-library-gallery ai-eval-benchmark-board'],
  ['账号与权限', 'auth-card onboarding-wizard settings-split profile-account-security team-members-rbac org-sso-security-settings api-keys-audit team-activity-audit-feed'],
  ['交易与账单', 'product-detail-gallery ecommerce-cart-drawer-page checkout-summary order-tracking-timeline billing-invoices invoice-editor-preview subscription-upgrade-flow'],
  ['开发与运维', 'developer-docs-hub docs-api-reference-split changelog-timeline release-notes-changelog saas-integrations-hub marketplace-plugin-grid deployment-pipeline-console feature-flags-console webhook-events-debugger observability-traces-panel incident-status-page design-tokens-inspector'],
  ['协作与服务', 'kanban-board project-roadmap-board calendar-schedule-week crm-deal-detail-panel recruitment-ats-pipeline customer-support-inbox help-center-ticket-form feedback-feature-voting'],
  ['内容与社区', 'blog-editorial-reader social-community-feed course-learning-player multi-step-survey-form']
]
const SCENE_OF = new Map(SCENE_BLOCKS.flatMap(([scene, ids]) => ids.split(' ').map(id => ['block-' + id, scene] as const)))
const OTHER_SCENE = '其他'
export const sceneOf = (blockId: string) => SCENE_OF.get(blockId) ?? OTHER_SCENE
export const COMPOSER_SCENES = [...SCENE_BLOCKS.map(([scene]) => scene), OTHER_SCENE]
  .map(scene => ({ scene, count: COMPOSER_BLOCKS.filter(block => sceneOf(block.id) === scene).length }))
  .filter(({ count }) => count > 0)

/** 关键词按空白拆分、全部命中才保留；匹配名称、ID 与场景名。scene 为空表示全部场景 */
export function filterBlocks(query: string, scene = ''): Block[] {
  const words = query.toLowerCase().trim().split(/\s+/)
  return COMPOSER_BLOCKS.filter(block => {
    if (scene && sceneOf(block.id) !== scene) return false
    const text = [block.name, block.id, sceneOf(block.id)].join(' ').toLowerCase()
    return words.every(word => text.includes(word))
  })
}

// ———————————————————————————————— 画布状态与撤销 ————————————————————————————————

/** template 是「重置」要回到的模板 */
interface Draft { readonly template: string; readonly sections: readonly ComposerSection[] }
export interface ComposerHistory { readonly past: readonly Draft[]; readonly present: Draft }
export type ComposerAction =
  | { type: 'add'; blockId: string }
  | { type: 'move'; id: string; to: 'up' | 'down' }
  | { type: 'remove'; id: string }
  | { type: 'template'; id: string }
  | { type: 'clear' | 'reset' | 'undo' }

const UNDO_LIMIT = 50
const templateOf = (id: unknown) => COMPOSER_TEMPLATES.find(item => item.id === id) ?? COMPOSER_TEMPLATES[0]
const blockIdsOf = (sections: readonly ComposerSection[]) => sections.map(section => section.blockId)
const sameBlocks = (sections: readonly ComposerSection[], ids: readonly string[]) => blockIdsOf(sections).join() === ids.join()

/** 从本地存储恢复；首次打开或数据损坏时套用第一套模板，用户主动清空的画布保持为空 */
export function restoreHistory(stored: unknown): ComposerHistory {
  const saved = stored && typeof stored === 'object' ? stored as { template?: unknown; blocks?: unknown } : {}
  const template = templateOf(saved.template)
  const { sections } = parseComposerState({ blocks: Array.isArray(saved.blocks) ? saved.blocks : template.blockIds })
  return { past: [], present: { template: template.id, sections } }
}

/** 无效操作（到顶、到底、未知 ID、已达上限）原样返回，不占用撤销步数 */
export function composerReducer(history: ComposerHistory, action: ComposerAction): ComposerHistory {
  const { past, present } = history
  if (action.type === 'undo') return past.length ? { past: past.slice(0, -1), present: past[past.length - 1] } : history
  const state: ComposerState = { ...createComposerState(), sections: present.sections }
  let next = state
  let template = present.template
  switch (action.type) {
    case 'add': next = addSection(state, action.blockId); break
    case 'move': next = moveSection(state, action.id, action.to); break
    case 'remove': next = removeSection(state, action.id); break
    case 'clear': next = clearSections(state); break
    case 'template':
    case 'reset': {
      const target = COMPOSER_TEMPLATES.find(item => item.id === (action.type === 'template' ? action.id : template))
      if (!target) return history
      template = target.id
      if (!sameBlocks(state.sections, target.blockIds)) next = applyTemplate(state, target.id)
    }
  }
  if (next === state && template === present.template) return history
  return { past: [...past, present].slice(-UNDO_LIMIT), present: { template, sections: next.sections } }
}

/** 让导出清单里的区块与画布一致（同序、去重）；清单中的组件不受影响 */
export function syncSelection(selection: Pick<Selection, 'ids' | 'toggle'>, blockIds: readonly string[]) {
  const wanted = [...new Set(blockIds)]
  const current = selection.ids.filter(id => BLOCK_BY_ID.has(id))
  if (current.join() === wanted.join()) return
  for (const id of [...current, ...wanted]) selection.toggle(id)
}

// ———————————————————————————————— 整页预览 ————————————————————————————————

// 桌面取 1280：刚好容纳整页 76rem 的内容宽度，缩放后仍看得清字
const PREVIEW_WIDTHS = [{ id: 1280, label: '桌面' }, { id: 768, label: '平板' }, { id: 390, label: '手机' }]

/**
 * 整页 HTML 放在禁用脚本的 iframe 里：样式与外壳互不影响，媒体查询按真实视口宽度生效。
 * 更新时原地替换文档而不重新加载，因此换肤、排序不闪白，也不丢滚动位置。
 */
function PagePreview({ html, viewport, label, reveal }: {
  html: string; viewport: number; label: string
  /** 滚动到第 index 个区块；每次点选都是新对象，重复点同一个也会生效 */
  reveal: { index: number } | null
}) {
  const [box, size] = useSize<HTMLDivElement>()
  const frame = useRef<HTMLIFrameElement>(null)
  const reduced = useReducedMotion()
  const [initial] = useState(html)
  const applied = useRef(html)
  const loaded = useRef(false)
  const apply = () => {
    const doc = frame.current?.contentDocument
    const win = frame.current?.contentWindow
    if (!loaded.current || !doc || !win || applied.current === html) return
    const top = win.scrollY
    const next = new DOMParser().parseFromString(html, 'text/html')
    doc.replaceChild(doc.adoptNode(next.documentElement), doc.documentElement)
    win.scrollTo(0, top)
    applied.current = html
  }
  useLayoutEffect(apply, [html])
  // 窄屏下预览面板可能处于隐藏状态，等它显示出来再定位
  const visible = size.h > 0
  useEffect(() => {
    const win = visible ? frame.current?.contentWindow : null
    const target = reveal && frame.current?.contentDocument?.getElementById(`section-${reveal.index + 1}`)
    if (!win || !target) return
    win.scrollTo({ top: win.scrollY + target.getBoundingClientRect().top, behavior: reduced ? 'auto' : 'smooth' })
  }, [reveal, reduced, visible])

  const scale = size.w ? Math.min(1, size.w / viewport) : 1
  return <div ref={box} className="composer-stage">
    <div className="composer-page" style={{ width: viewport * scale }}>
      <iframe ref={frame} title={label} srcDoc={initial} sandbox="allow-same-origin"
        onLoad={() => { loaded.current = true; apply() }}
        style={{ width: viewport, height: size.h / scale, transform: `scale(${scale})` }} />
    </div>
    {scale < 1 && <span className="composer-scale sr-num" aria-hidden>{viewport}px，{Math.round(scale * 100)}%</span>}
  </div>
}

// ———————————————————————————————— 视图 ————————————————————————————————

interface ComposerProps {
  state: AppState
  actions: Pick<Actions, 'selectPreset' | 'toggleMode' | 'setLook'>
  onOpenMenu: () => void
  onExport: () => void
}
type Pane = 'library' | 'queue' | 'preview'

export default function SectionComposerView({ state, actions, onOpenMenu, onExport }: ComposerProps) {
  const [stored, setStored] = useStored<unknown>(COMPOSER_KEY, null)
  const [history, dispatch] = useReducer(composerReducer, stored, restoreHistory)
  const { template, sections } = history.present
  useEffect(() => { setStored({ template, blocks: blockIdsOf(sections) }) }, [template, sections, setStored])

  const selection = useSelection()
  const [query, setQuery] = useState('')
  const [scene, setScene] = useState('')
  const [viewport, setViewport] = useState(useIsMobile() ? 390 : 1280)
  const [pane, setPane] = useState<Pane>('library')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [reveal, setReveal] = useState<{ index: number } | null>(null)
  const [status, setStatus] = useState('')
  const [copied, setCopied] = useState<'cli' | 'html' | null>(null)
  const search = useRef<HTMLInputElement>(null)
  const queue = useRef<HTMLElement>(null)

  const preset = findPreset(state.look.base) ?? catalog.presets[0]
  const { mode } = state
  const blockIds = blockIdsOf(sections)
  const empty = !sections.length
  const full = sections.length >= MAX_SECTIONS
  const html = generateComposedStarterHtml({ preset: preset.id, mode, sections })
  const command = buildComposerCliCommand(preset.id, mode, blockIds)
  const repeated = new Set(blockIds).size < blockIds.length
  const matched = filterBlocks(query, scene)
  const used = new Map<string, number>()
  for (const id of blockIds) used.set(id, (used.get(id) ?? 0) + 1)
  const baseline = templateOf(template)
  const pristine = sameBlocks(sections, baseline.blockIds)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(null), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  /** 执行一次画布操作，并定位到受影响的区块 */
  function run(action: ComposerAction, message: string, focusOn?: (next: readonly ComposerSection[]) => ComposerSection | undefined) {
    const next = composerReducer(history, action)
    if (next === history) return
    dispatch(action)
    setStatus(message)
    const target = focusOn?.(next.present.sections)
    setActiveId(target?.id ?? null)
    if (target) setReveal({ index: next.present.sections.indexOf(target) })
  }
  function add(block: Block) {
    if (full) return setStatus(`已达到 ${MAX_SECTIONS} 个区块的上限，先移除一些再添加`)
    run({ type: 'add', blockId: block.id }, `已加入「${block.name}」，排在第 ${sections.length + 1} 位`, next => next.at(-1))
  }
  function move(section: ComposerSection, index: number, to: 'up' | 'down') {
    const position = to === 'up' ? index : index + 2
    run({ type: 'move', id: section.id, to }, `「${nameOf(section.blockId)}」已移到第 ${position} 位`, next => next.find(item => item.id === section.id))
  }
  function remove(section: ComposerSection, index: number) {
    // 按钮随该行卸载，先把焦点交给相邻的一行；没有相邻行时交给队列本身
    const rows = queue.current?.querySelectorAll<HTMLElement>('.composer-pick')
    const neighbour = rows?.[index + 1] ?? rows?.[index - 1] ?? queue.current
    neighbour?.focus({ preventScroll: true })
    run({ type: 'remove', id: section.id }, `已移除「${nameOf(section.blockId)}」，可撤销`)
  }
  const undo = () => run({ type: 'undo' }, '已撤销上一步')
  function onKeyDown(event: KeyboardEvent) {
    const typing = /^(?:INPUT|SELECT|TEXTAREA)$/.test((event.target as HTMLElement).tagName)
    if (typing || event.shiftKey || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'z') return
    event.preventDefault()
    undo()
  }
  async function copy(kind: 'cli' | 'html') {
    const ok = await copyText(kind === 'cli' ? command : html).catch(() => false)
    setCopied(ok ? kind : null)
    setStatus(ok ? (kind === 'cli' ? '已复制导出命令' : '已复制整页 HTML')
      : kind === 'cli' ? '复制失败，请选中下方命令手动复制' : '复制失败，请改用下载 HTML')
  }
  function exportSelection() {
    syncSelection(selection, blockIds)
    setStatus('导出清单里的区块已换成当前拼装')
    onExport()
  }

  return <div className="composer" onKeyDown={onKeyDown}>
    <header className="composer-tools">
      <div className="composer-bar">
        <button type="button" className="gallery-control xl:hidden" aria-label="打开目录" onClick={onOpenMenu}><PanelLeft className="size-4" /></button>
        <h1 className="text-lg font-strong">区块拼装台</h1>
        <p className="composer-count text-sm text-muted-foreground">已选 <strong className="sr-num text-foreground" data-testid="composer-count">{sections.length}</strong> 个区块</p>
        <p role="status" className="composer-status text-sm text-muted-foreground">{status}</p>
        <select aria-label="切换基准预设" className="gallery-control composer-preset" value={preset.id} onChange={e => actions.selectPreset(e.target.value)}>
          {catalog.presets.map(item => <option key={item.id} value={item.id}>{item.id} {item.name}</option>)}
        </select>
        <button type="button" className="gallery-control" onClick={actions.toggleMode} aria-label={mode === 'dark' ? '切换到浅色' : '切换到深色'}>
          {mode === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>
      </div>
      <div className="composer-bar">
        <code className="composer-command" tabIndex={0} role="group" aria-label="导出命令">{command}</code>
        <button type="button" className="gallery-control" disabled={empty} onClick={() => copy('cli')}>
          {copied === 'cli' ? <Check className="size-4" /> : <Terminal className="size-4" />}{copied === 'cli' ? '已复制' : '复制命令'}
        </button>
        <button type="button" className="gallery-control" disabled={empty} onClick={() => copy('html')}>
          {copied === 'html' ? <Check className="size-4" /> : <Copy className="size-4" />}{copied === 'html' ? '已复制' : '复制 HTML'}
        </button>
        <button type="button" className="gallery-control" disabled={empty}
          onClick={() => { download(COMPOSER_FILE, html, 'text/html'); setStatus(`开始下载 ${COMPOSER_FILE}`) }}>
          <Download className="size-4" />下载 HTML
        </button>
        <button type="button" className="gallery-control gallery-primary" disabled={empty} onClick={exportSelection}
          title="用当前拼装替换导出清单里的区块，再打开导出抽屉">
          <FileDown className="size-4" />同步并导出
        </button>
      </div>
      {repeated && <p className="text-sm text-muted-foreground">重复的区块在命令中只列一次，整页 HTML 会全部保留。</p>}
      {isCustom(state.look) && <p className="composer-bar text-sm text-muted-foreground">
        当前主题微调过四维；拼装台的预览、命令与 HTML 都按 {preset.id} 原始配置生成。
        <button type="button" className="gallery-control" onClick={() => actions.setLook(lookOf(preset))}>还原为 {preset.id}</button>
      </p>}
      <div className="composer-panes">
        <Segmented<Pane> label="切换面板" className="w-full" value={pane} onChange={setPane}
          options={[{ id: 'library', label: '区块' }, { id: 'queue', label: `顺序 ${sections.length}` }, { id: 'preview', label: '预览' }]} />
      </div>
    </header>

    <main className="composer-bench" data-pane={pane}>
      <section className="composer-panel composer-library" data-pane="library" aria-label="模板与区块">
        <h2 className="composer-head">整页模板</h2>
        <ul className="composer-templates">
          {COMPOSER_TEMPLATES.map(item => <li key={item.id}>
            <button type="button" className="composer-row" aria-pressed={sameBlocks(sections, item.blockIds)} data-template={item.id}
              onClick={() => run({ type: 'template', id: item.id }, `已套用「${item.name}」，可撤销`, next => next[0])}>
              <span className="min-w-0 flex-1">
                <strong className="block font-strong">{item.name}</strong>
                <span className="block text-sm text-muted-foreground">{item.description}</span>
              </span>
            </button>
          </li>)}
        </ul>
        <div className="composer-filter">
          <h2 className="flex items-baseline justify-between gap-2">区块
            <span className="sr-num text-sm font-normal text-muted-foreground" role="status">{matched.length} / {COMPOSER_BLOCKS.length}</span>
          </h2>
          <label className="gallery-control">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input ref={search} type="search" aria-label="搜索区块" placeholder="名称或 ID" value={query} onChange={e => setQuery(e.target.value)} className="min-w-0 flex-1" />
          </label>
          <select aria-label="按场景筛选" className="gallery-control" value={scene} onChange={e => setScene(e.target.value)}>
            <option value="">全部场景</option>
            {COMPOSER_SCENES.map(item => <option key={item.scene} value={item.scene}>{item.scene}（{item.count}）</option>)}
          </select>
        </div>
        {!matched.length && <div className="composer-empty">
          <p>没有匹配的区块。换个关键词，或查看全部区块。</p>
          <button type="button" className="gallery-control" onClick={() => { setQuery(''); setScene(''); search.current?.focus() }}>清除筛选</button>
        </div>}
        {COMPOSER_SCENES.map(group => {
          const blocks = matched.filter(block => sceneOf(block.id) === group.scene)
          return blocks.length > 0 && <section key={group.scene} aria-label={group.scene}>
            <h3 className="composer-scene">{group.scene}</h3>
            <ul>
              {blocks.map(block => <li key={block.id}>
                <button type="button" className="composer-row" data-block-id={block.id} title={block.id} aria-disabled={full || undefined} onClick={() => add(block)}>
                  <span className="min-w-0 flex-1"><span className="sr-only">加入</span>{block.name}</span>
                  {used.has(block.id) && <span className="sr-num text-sm text-muted-foreground">已用 {used.get(block.id)}</span>}
                  <Plus className="size-4 shrink-0" aria-hidden />
                </button>
              </li>)}
            </ul>
          </section>
        })}
      </section>

      <section ref={queue} tabIndex={-1} className="composer-panel composer-queue" data-pane="queue" aria-label="已选区块">
        <div className="composer-head">
          <h2>页面顺序</h2>
          <div className="flex flex-wrap gap-1">
            <button type="button" className="gallery-control" aria-disabled={!history.past.length || undefined} aria-keyshortcuts="Meta+Z Control+Z" onClick={undo}>
              <Undo2 className="size-4" />撤销
            </button>
            <button type="button" className="gallery-control" aria-disabled={pristine || undefined} title={`恢复为「${baseline.name}」模板`}
              onClick={() => run({ type: 'reset' }, `已恢复为「${baseline.name}」，可撤销`, next => next[0])}>
              <RotateCcw className="size-4" />重置
            </button>
            <button type="button" className="gallery-control" aria-disabled={empty || undefined} onClick={() => run({ type: 'clear' }, '已清空画布，可撤销')}>清空</button>
          </div>
        </div>
        {empty
          ? <div className="composer-empty">
            <p>画布是空的。从区块目录里添加，或套用一套整页模板。</p>
            <button type="button" className="gallery-control" onClick={() => { setPane('library'); requestAnimationFrame(() => search.current?.focus()) }}>去挑区块</button>
          </div>
          : <ol className="composer-list">
            {sections.map((section, index) => {
              const name = nameOf(section.blockId)
              return <li key={section.id} className="composer-item" data-section={section.blockId} data-active={section.id === activeId || undefined}>
                <button type="button" className="composer-pick" aria-current={section.id === activeId || undefined} title={`在预览中定位：${section.blockId}`}
                  onClick={() => { setActiveId(section.id); setReveal({ index }) }}>
                  <span className="composer-order sr-num">{index + 1}</span><span className="min-w-0">{name}</span>
                </button>
                <button type="button" className="composer-icon" aria-label={`上移 ${name}`} aria-disabled={index === 0 || undefined} onClick={() => move(section, index, 'up')}><ArrowUp className="size-4" /></button>
                <button type="button" className="composer-icon" aria-label={`下移 ${name}`} aria-disabled={index === sections.length - 1 || undefined} onClick={() => move(section, index, 'down')}><ArrowDown className="size-4" /></button>
                <button type="button" className="composer-icon" aria-label={`移除 ${name}`} onClick={() => remove(section, index)}><Trash2 className="size-4" /></button>
              </li>
            })}
          </ol>}
      </section>

      <section className="composer-canvas" data-pane="preview" aria-label="整页预览">
        <div className="composer-head">
          <h2>整页预览</h2>
          <Segmented label="预览宽度" size="sm" value={viewport} onChange={setViewport} options={PREVIEW_WIDTHS} />
        </div>
        <PagePreview html={html} viewport={viewport} reveal={reveal}
          label={`整页预览：${preset.id} ${preset.name}，${mode === 'dark' ? '深色' : '浅色'}，${sections.length} 个区块`} />
      </section>
    </main>
  </div>
}
