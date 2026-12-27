// 沉浸式活体主页（Living Showcase）：整页根容器直接承载当前主题 + 叠加特效；悬停 120ms 预览，点击锁定。
// TASK-014：统一双栏工作台——左侧目录常驻，右侧 .lv-main 按 view 原地渲染 总览 / 术语示例页 / 预设专属页。
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import {
  ArrowUpRight, Columns2, Command, Dices, FileDown, Menu, PanelLeft, PanelsTopLeft, Monitor, Moon, RotateCcw, Shuffle, SlidersHorizontal, Sun, X
} from 'lucide-react'
import { catalog, isCustom, lookOf, lookTitle, type Axis } from '../lib/catalog'
import { check, ruleText } from '../lib/rules'
import type { AppState } from '../lib/url'
import { cn } from '../lib/cn'
import { TERMS } from '../craft/catalog'
import { useReducedMotion } from '../craft/kit'
import { ExportDrawer } from '../shell/ExportDrawer'
import { Knobs, Triad } from '../shell/Knobs'
import { SignatureView } from '../shell/SignatureView'
import type { Actions } from '../shell/state'
import { FxText, Hero } from './Hero'
import {
  anchorDelta, applyPreview, canPreview, createHoverIntent, fxAttrs, fxKind, fxSet, isLayoutShift, isPageFx, PAGE_FX, pageDemoOf, previewDiffers, resolveFx,
  targetKey, termName, themeDirty, toggleId, type Living, type PreviewTarget
} from './living'
import { ApprovalCard, CommandPalette, Lightbox, QuickSheet, RecipeDock, StyleDrawer, Toasts, type Cmd, type Toast } from './Overlays'
import { fireHitstop, fireImpact, PointerLayer, useLivingRuntime } from './runtime'
import { Sidebar } from './Sidebar'

const LAYOUT_COUNT = Object.keys(PAGE_FX).filter(isLayoutShift).length

const TermWall = lazy(() => import('./TermWall'))
// 术语示例页（100 个 Demo）按需加载，不拖慢总览首屏
const TermShowcaseView = lazy(() => import('../shell/TermShowcaseView').then(m => ({ default: m.TermShowcaseView })))

/** 双栏壳层承接的视图：总览 + 右侧原地打开的展厅与工作台 */
const SHELL_VIEWS = ['browse', 'term', 'signature', 'components', 'composer'] as const
type ShellView = (typeof SHELL_VIEWS)[number]
const isShellView = (v: AppState['view']): v is ShellView => (SHELL_VIEWS as readonly string[]).includes(v)
const StageDialog = lazy(() => import('./TermWall').then(m => ({ default: m.StageDialog })))

type Demo = 'drawer' | 'sheet' | 'lightbox' | 'approval' | null

export function Home({ state, actions, recipe, setRecipe, violation, mobile, exportOpen, setExportOpen, gallery, composer }: {
  gallery?: (state: AppState, openSide: () => void, openExport: () => void) => ReactNode
  composer?: (state: AppState, openSide: () => void, openExport: () => void) => ReactNode
  state: AppState; actions: Actions; recipe: string[]; setRecipe: (fn: (r: string[]) => string[]) => void
  violation: ReturnType<typeof check>; mobile: boolean; exportOpen: boolean; setExportOpen: (v: boolean) => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const impact = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const [hoverOn, setHoverOn] = useState(!mobile)
  useEffect(() => { setHoverOn(!mobile) }, [mobile])
  const [preview, setPreview] = useState<PreviewTarget | null>(null)
  const [cmdOpen, setCmdOpen] = useState(false)
  const [knobsOpen, setKnobsOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [sideOpen, setSideOpen] = useState(false)
  const closeSide = useCallback(() => setSideOpen(false), [])
  const [stage, setStage] = useState<string | null>(null)
  const [demo, setDemo] = useState<Demo>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [aiKey, setAiKey] = useState(0)
  const [skeleton, setSkeleton] = useState(false)
  // 右侧画布原地打开术语示例页 / 预设专属页
  const view: ShellView = isShellView(state.view) ? state.view : 'browse'
  const embedded = view !== 'browse'
  const [full, setFull] = useState(false)
  useEffect(() => { if (!embedded) setFull(false) }, [embedded])
  const toggleFull = useCallback(() => setFull(f => !f), [])
  const openSide = useCallback(() => setSideOpen(true), [])
  // 回到总览时恢复离开前的滚动位置
  const browseScroll = useRef(0)
  useLayoutEffect(() => {
    if (!embedded && root.current) root.current.scrollTop = browseScroll.current
  }, [embedded])

  // ---------- 视口锚定：点击锁定 / 悬停预览改变布局时，让手下那张卡纹丝不动 ----------
  const anchor = useRef<{ el: HTMLElement; top: number; scroll: number; at: number } | null>(null)
  const pinRaf = useRef(0)
  const pointer = useRef<{ x: number; y: number } | null>(null)
  const captureAnchor = useCallback((target: Element | null) => {
    const r = root.current
    if (!r) return
    const el = pickAnchor(r, target)
    anchor.current = el ? { el, top: layoutTop(el, r), scroll: r.scrollTop, at: performance.now() } : null
  }, [])
  useLayoutEffect(() => {
    const a = anchor.current, r = root.current
    anchor.current = null
    if (!a || !r || !a.el.isConnected || performance.now() - a.at > ANCHOR_TTL) return
    // 布局更新后立即补偿；过渡（如便当格放大）期间再追几帧，用户自己滚动则立刻放手
    // 目标滚动位置 = 点击时的 scrollTop + 锚点的布局位移（绝对值，追帧时重复计算也不会累加）
    const fix = () => {
      const want = a.scroll + anchorDelta(a.top, layoutTop(a.el, r))
      if (Math.abs(r.scrollTop - want) >= 0.5) r.scrollTop = want
      return r.scrollTop
    }
    let last = fix()
    const until = performance.now() + ANCHOR_PIN_MS
    cancelAnimationFrame(pinRaf.current)
    const loop = () => {
      if (!a.el.isConnected || Math.abs(r.scrollTop - last) > 1) return
      last = fix()
      if (performance.now() < until) pinRaf.current = requestAnimationFrame(loop)
    }
    pinRaf.current = requestAnimationFrame(loop)
  })
  useEffect(() => () => cancelAnimationFrame(pinRaf.current), [])

  // ---------- 悬停预览（120ms 防抖） ----------
  const intent = useMemo(() => createHoverIntent<PreviewTarget>(t => {
    // 预览生效 / 复原前锚定指针下的元素（命令面板等浮层里则锚定视口中央的内容）
    const p = pointer.current
    captureAnchor(p ? document.elementFromPoint(p.x, p.y) : null)
    setPreview(t)
  }, { key: targetKey }), [captureAnchor])
  useEffect(() => () => intent.dispose(), [intent])
  const hoverRef = useRef(hoverOn)
  hoverRef.current = hoverOn
  const onHover = useCallback((t: PreviewTarget | null) => {
    // 布局类特效、密度 / 字体维度不做悬停预览：进入它们等同于离开，杜绝“改高度 → 移出 → 复原 → 移入”震荡
    if (!t || !canPreview(t)) intent.leave()
    else if (hoverRef.current) intent.enter(t)
  }, [intent])
  useEffect(() => { if (!hoverOn) intent.commit() }, [hoverOn, intent])

  const base: Living = { look: state.look, mode: state.mode, recipe }
  const shown = applyPreview(base, preview)
  const resolved = resolveFx(shown.recipe)
  const locked = resolveFx(recipe)
  // 展厅页自带主题壳层，整页特效只作用于总览
  const fx = fxSet(embedded ? [] : resolved.active)
  const previewing = previewDiffers(base, shown)
  const slotAttr = (slot: string) => resolved.active.map(id => PAGE_FX[id]).find(f => f.slot === slot)?.attr ?? null
  const titleFx = slotAttr('title')
  const enterFx = slotAttr('enter')
  const cursorFx = slotAttr('cursor') as 'cursor-trail' | 'particles' | 'custom-cursor' | null
  const shadowedMap = useMemo(() => new Map(locked.shadowed.map(s => [s.id, s.by])), [locked.shadowed])
  const shadowedSet = useMemo(() => new Set(shadowedMap.keys()), [shadowedMap])
  const previewId = preview?.kind === 'fx' ? preview.id : null
  useLivingRuntime(root, impact, fx, reduced)

  // 开启冲击帧 / 顿帧时在主按钮上自动演示一次，悬停预览也能看见
  const impactOn = fx.has('impact'), hitOn = fx.has('hitstop')
  useEffect(() => {
    if (!(impactOn || hitOn) || reduced) return
    const btn = root.current?.querySelector<HTMLElement>('.lv-hero .lv-btn-solid')
    if (!btn) return
    const id = setTimeout(() => {
      const r = btn.getBoundingClientRect()
      if (impactOn) fireImpact(impact.current, r.left + r.width / 2, r.top + r.height / 2)
      if (hitOn) fireHitstop(btn)
    }, 160)
    return () => clearTimeout(id)
  }, [impactOn, hitOn, reduced])

  // ---------- Toast ----------
  const seq = useRef(0)
  const toast = useCallback((t: Omit<Toast, 'id'>) => setToasts(l => [...l.slice(-2), { ...t, id: ++seq.current }]), [])
  const dismiss = useCallback((id: number) => setToasts(l => l.filter(t => t.id !== id)), [])

  // ---------- 动作 ----------
  const toggleFx = useCallback((id: string) => {
    intent.commit()
    const adding = !recipe.includes(id)
    setRecipe(r => toggleId(r, id))
    if (adding && isPageFx(id)) {
      const next = resolveFx([...recipe, id])
      const beaten = next.shadowed.filter(s => s.by === id).map(s => termName(s.id))
      if (beaten.length) toast({ text: <>「{termName(id)}」已覆盖同槽位的「{beaten.join('、')}」</>, tone: 'info', ms: 3200 })
    }
  }, [intent, recipe, setRecipe, toast])

  // 主动导航（回页顶 / 跳到分区）时作废锚点，避免补偿与平滑滚动互相拉扯
  const cancelAnchor = () => { anchor.current = null; cancelAnimationFrame(pinRaf.current) }
  const scrollToId = (id: string) => { cancelAnchor(); root.current?.querySelector(`#${id}`)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }) }
  const scrollTop = () => { cancelAnchor(); root.current?.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }) }
  /** 侧栏目录跳转：分类标题要落在粘性筛选栏下方（scroll-padding 只让开了顶栏），未加载 / 被筛掉时退回术语墙顶部 */
  const jumpTo = (id: string) => {
    // 右侧正展示展厅时：先回到总览，渲染后再跳到对应分区
    if (embedded) { setPendingJump(id); actions.patch({ view: 'browse' }); return }
    const r = root.current
    if (!r) return
    const el = r.querySelector<HTMLElement>(`#${id}`)
    if (!id.startsWith('wall-') || !el) { scrollToId(el ? id : 'terms'); return }
    cancelAnchor()
    const bar = r.querySelector<HTMLElement>('.lv-filterbar')
    const offset = WALL_JUMP_TOP + (bar?.offsetHeight ?? 0) + 16
    r.scrollTo({ top: Math.max(0, layoutTop(el, r) - offset), behavior: reduced ? 'auto' : 'smooth' })
  }
  const heroInView = () => {
    const r = root.current, h = r?.querySelector('.lv-hero-section .lv-bento') ?? r?.querySelector('.lv-hero-section')
    if (!r || !h) return true
    const vp = r.getBoundingClientRect(), b = h.getBoundingClientRect()
    return b.bottom > vp.top + 80 && b.top < vp.bottom - 80
  }

  const [pendingJump, setPendingJump] = useState<string | null>(null)
  useEffect(() => {
    if (embedded || !pendingJump) return
    const id = requestAnimationFrame(() => { jumpTo(pendingJump); setPendingJump(null) })
    return () => cancelAnimationFrame(id)
  })

  const resetAll = useCallback(() => {
    intent.commit()
    const prev = { look: state.look, mode: state.mode, recipe }
    const d = catalog.presets[0]
    actions.setLook(lookOf(d), d.defaultMode)
    actions.patch({ split: false })
    setRecipe(() => [])
    toast({ text: '已重置为默认主题并清空全部特效', action: { label: '撤销', run: () => { actions.setLook(prev.look, prev.mode); setRecipe(() => prev.recipe) } } })
  }, [intent, state.look, state.mode, recipe, actions, setRecipe, toast])

  const interact = useCallback((id: string) => {
    intent.commit()
    switch (pageDemoOf(id)) {
      case 'command': setCmdOpen(true); break
      case 'approval': setDemo('approval'); break
      case 'drawer': setDemo('drawer'); break
      case 'sheet': setDemo('sheet'); break
      case 'lightbox': setDemo('lightbox'); break
      case 'optimistic':
        if (!recipe.includes(id)) setRecipe(r => [...r, id])
        toast({ text: '已加入配方（界面先更新，后台稍后确认）', tone: 'ok', ms: 1800 })
        setTimeout(() => toast({ text: '服务器已确认：配方同步完成', tone: 'ok', ms: 2400 }), 900)
        break
      case 'undo': {
        if (recipe.length) {
          const prev = recipe
          const last = prev[prev.length - 1]
          setRecipe(r => r.slice(0, -1))
          toast({ text: <>已从配方移除「{termName(last)}」</>, action: { label: '撤销', run: () => setRecipe(() => prev) } })
        } else toast({ text: '配方为空：先锁定几个特效，再试一次「撤销」', tone: 'info', ms: 3000 })
        break
      }
      case 'stream':
      case 'skeleton': {
        // 不再把用户拽回页顶：首屏在视口内就原地联动；否则在当前视口弹出舞台演示，并轻提示可回首屏看联动
        const kind = pageDemoOf(id)
        if (kind === 'stream') setAiKey(k => k + 1)
        else { setSkeleton(true); setTimeout(() => setSkeleton(false), 1400) }
        if (!heroInView()) {
          setStage(id)
          toast({ text: <>首屏便当格已同步演示「{termName(id)}」</>, tone: 'info', ms: 3600, action: { label: '回首屏看联动', run: () => scrollTop() } })
        }
        break
      }
      default: setStage(id)
    }
  }, [intent, recipe, setRecipe, toast, reduced])

  const approve = useCallback(() => {
    actions.selectPreset('DATA-11')
    setRecipe(r => (r.includes('dot-grid-pattern') ? r : [...r, 'dot-grid-pattern']))
    toast({ text: '已批准：主题切换为 DATA-11 并叠加点阵底纹', tone: 'ok', ms: 2600 })
  }, [actions, setRecipe, toast])

  // 面板自身也会触发预览，打开时固定原卡片。
  const [commandTerm, setCommandTerm] = useState<string | null>(null)
  // ⌘K / Ctrl+K
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') { e.preventDefault(); intent.commit(); setExportOpen(true); return }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        const card = root.current?.querySelector('article.lv-term:focus-within, article.lv-term:hover')
        setCommandTerm(card?.id.slice('term-'.length) ?? previewId)
        setCmdOpen(o => !o)
      }
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [previewId, intent, setExportOpen])

  const openExport = useCallback(() => { intent.commit(); setExportOpen(true) }, [intent, setExportOpen])

  const openSignature = useCallback((id = state.look.base) => {
    intent.commit()
    if (id !== state.look.base || isCustom(state.look)) actions.selectPreset(id)
    actions.patch({ view: 'signature', split: false })
  }, [actions, intent, state.look])

  const openTerm = useCallback((id: string) => {
    intent.commit()
    actions.patch({ view: 'term', term: id, split: false })
  }, [actions, intent])

  const currentTerm = stage ?? commandTerm ?? recipe[recipe.length - 1] ?? state.term
  const cmds = useMemo<Cmd[]>(() => [
    { id: 'mode', group: '操作', label: state.mode === 'dark' ? '切换到浅色' : '切换到深色', keywords: 'dark light 深浅色 主题', run: actions.toggleMode },
    { id: 'random', group: '操作', label: '随机合法组合', keywords: 'random 随机', run: actions.random },
    { id: 'reset', group: '操作', label: '一键重置主题与特效', keywords: 'reset 重置 清空', run: resetAll },
    { id: 'export', group: '操作', label: '导出 Prompt / DESIGN.md', keywords: 'export 导出 tokens', run: openExport },
    { id: 'open-term', group: '操作', label: '完整示例页 · ' + termName(currentTerm), keywords: 'term 展厅', run: () => openTerm(currentTerm) },
    { id: 'signature', group: '操作', label: '专属风格页', keywords: 'signature 专属样板', run: () => openSignature() },
    { id: 'composer', group: '操作', label: '区块拼装台', keywords: 'composer 区块 拼装 整页 模板', run: () => actions.patch({ view: 'composer', split: false }) },
    { id: 'samples', group: '操作', label: '多视口样板（工作台 / 状态墙 / 表单 / 长文 / Bento / 移动端 / 数据大屏）', keywords: 'viewport iframe 样板 mobile datawall', run: () => actions.patch({ view: 'samples' }) },
    { id: 'compare', group: '操作', label: '对比（2/4 宫格）', keywords: 'compare 对比', run: () => actions.toggleView('compare') },
    { id: 'blind', group: '操作', label: `盲选淘汰赛（${catalog.presets.length} 套逐轮淘汰至 3 套）`, keywords: 'blind 盲选', run: () => actions.toggleView('blind') },
    { id: 'hover', group: '操作', label: hoverOn ? '关闭悬停预览' : '开启悬停预览', keywords: 'hover 悬停 预览', run: () => setHoverOn(h => !h) },
    ...catalog.presets.map<Cmd>(p => ({
      id: p.id, group: '基准预设', label: `${p.id} ${p.name}`, sub: p.scenes.join('、'), keywords: p.memoryPoint,
      active: p.id === state.look.base && !isCustom(state.look), preview: { kind: 'preset', id: p.id }, run: () => actions.selectPreset(p.id)
    })),
    ...TERMS.map<Cmd>(t => isPageFx(t.id)
      ? { id: t.id, group: '整页联动', label: t.zh, sub: t.en, keywords: t.principle, active: recipe.includes(t.id), preview: { kind: 'fx', id: t.id }, run: () => toggleFx(t.id) }
      : { id: t.id, group: '交互体验', label: t.zh, sub: t.en, keywords: t.principle, active: recipe.includes(t.id), run: () => interact(t.id) })
  ], [state.mode, state.look, actions, resetAll, openExport, openSignature, currentTerm, openTerm, hoverOn, recipe, toggleFx, interact])

  const dims = shown.look.dims
  const dark = shown.mode === 'dark'
  const dirty = themeDirty(state.look, state.mode)
  const presetName = lookTitle(state.look)
  const showDock = recipe.length > 0 || dirty
  const tools = [
    { id: 'signature', label: '专属风格页', icon: PanelsTopLeft, run: () => openSignature() },
    { id: 'samples', label: '多视口样板', icon: Monitor, run: () => actions.patch({ view: 'samples' }) },
    { id: 'compare', label: '对比', icon: Columns2, run: () => actions.toggleView('compare') },
    { id: 'blind', label: '盲选', icon: Shuffle, run: () => actions.toggleView('blind') }
  ]

  const sideProps = {
    view, term: state.term,
    category: state.category,
    onComponents: (category: AppState['category']) => { intent.commit(); actions.patch({ view: 'components', category, component: '', split: false }) },
    onComposer: () => { intent.commit(); actions.patch({ view: 'composer', split: false }) },
    look: state.look, mode: state.mode, preview, recipeCount: recipe.length, activeCount: locked.active.length, presetName,
    // 点击预设：切换全局主题；右侧开着术语页则实时换肤，开着专属页则同步切到该预设专属页（专属页跟随 look.base）
    onHover, onPick: (id: string) => { intent.commit(); actions.selectPreset(id) },
    onSearch: () => setCmdOpen(true), onJump: jumpTo, onExport: openExport,
    onHome: embedded ? () => actions.patch({ view: 'browse' }) : scrollTop,
    onOpenTerm: openTerm, onOpenSignature: openSignature
  }
  // 嵌入展厅读取含悬停预览的主题，与外层目录同步换肤（深浅色一致，避免嵌套 .dark 错位）
  const viewState: AppState = embedded ? { ...state, look: shown.look, mode: shown.mode } : state
  // Token 字阶随密度与字体比例缩放：基准大或比例陡的主题降一档，紧凑密度升一档，让分区标题始终介于正文与首屏大标题之间
  const sectionTitle = dims.density === 'spacious' || dims.typography === 'display-grotesk' ? 'text-xl md:text-2xl xl:text-3xl'
    : dims.density === 'compact' ? 'text-2xl md:text-3xl xl:text-4xl' : 'text-2xl xl:text-3xl'
  const embedProps = { embedded: true, fullscreen: full, onToggleFullscreen: toggleFull, onOpenMenu: openSide }

  return (
    <div ref={root} className={cn('lv', dark && 'dark')} style={{ colorScheme: shown.mode }}
      data-palette={dims.palette} data-surface={dims.surface} data-density={dims.density} data-typo={dims.typography}
      data-previewing={previewing || undefined} {...(embedded ? {} : fxAttrs(resolved.active))}
      data-view={view} data-embedded={embedded || undefined} data-full={(embedded && full) || undefined}
      onScroll={e => { if (!embedded) browseScroll.current = e.currentTarget.scrollTop }}
      onClickCapture={e => captureAnchor(e.target as Element)}
      onPointerMove={e => { if (e.pointerType === 'mouse') pointer.current = { x: e.clientX, y: e.clientY } }}>
      <div className="lv-bg" aria-hidden>
        <i className="lv-bg-glass" /><i className="lv-bg-aurora" /><i className="lv-bg-mesh" /><i className="lv-bg-dots" />
        <i className="lv-bg-halftone" /><i className="lv-bg-duo" /><i className="lv-bg-cursor" />
        <i className="lv-bg-par">
          <b style={{ left: '6%', top: '18%', width: 220, height: 220, '--rate': 0.35 } as CSSProperties} />
          <b style={{ right: '8%', top: '52%', width: 140, height: 140, '--rate': 0.7 } as CSSProperties} />
          <b style={{ left: '42%', top: '86%', width: 320, height: 320, '--rate': 0.2 } as CSSProperties} />
          <b style={{ right: '30%', top: '120%', width: 90, height: 90, '--rate': 1.1 } as CSSProperties} />
        </i>
      </div>
      <div className="lv-grain" aria-hidden />
      <div className="lv-pblur" aria-hidden><i /><i /><i /><i /></div>
      <div className="lv-progress" aria-hidden />
      <div ref={impact} className="lv-impact" aria-hidden />
      <PointerLayer root={root} mode={embedded ? null : cursorFx} reduced={reduced} />

      {/* ---------- 左侧常驻目录（≥1280px）---------- */}
      <Sidebar variant="rail" {...sideProps} />

      {/* ---------- 顶部悬浮胶囊导航（仅总览；展厅页由自身悬浮胶囊条承担）---------- */}
      {!embedded && <header className="lv-nav" aria-label="主页导航">
        <button type="button" className={cn('lv-nav-btn lv-side-toggle -ml-2', mobile && 'size-10!')} aria-expanded={sideOpen} onClick={() => { setMenuOpen(false); setSideOpen(o => !o) }} aria-label="打开目录" title="目录：预设与 9 大类">
          <PanelLeft className="size-4" />
        </button>
        <button type="button" onClick={scrollTop} className={cn('lv-nav-brand shrink-0 text-base font-strong tracking-tight whitespace-nowrap', dims.density === 'spacious' && 'max-md:text-sm')}>UI Design Hub</button>
        <span className="lv-nav-badge ml-1 min-w-0" title={`当前：${presetName}`}>
          <Triad palette={state.look.dims.palette} mode={state.mode} className="h-4.5 w-7 shrink-0 rounded-full! ring-0!" />
          <span className="truncate font-strong">{state.look.base}{isCustom(state.look) && '*'}</span>
          <span className="shrink-0 opacity-75">· {locked.active.length}{mobile ? '' : ' 效果'}</span>
          {previewing && <span className="shrink-0 truncate rounded-full bg-warning px-1.5 text-sm leading-4 text-warning-foreground">预览中{previewId && !mobile ? ` · ${termName(previewId)}` : ''}</span>}
        </span>
        <span className="flex-1" />
        {!mobile ? (
          <div className="lv-nav-extra flex items-center gap-0.5">
            <button type="button" className="lv-nav-btn" onClick={actions.toggleMode} aria-label={state.mode === 'dark' ? '切换到浅色' : '切换到深色'} title="深浅色（D）">
              {state.mode === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <button type="button" className="lv-nav-btn" aria-pressed={hoverOn} onClick={() => setHoverOn(h => !h)} title="悬停 120ms 整页预览">
              悬停预览<span className="lv-switch" aria-hidden />
            </button>
            <button type="button" className="lv-nav-btn" onClick={resetAll} title="重置为默认主题并清空特效"><RotateCcw className="size-4" />一键重置</button>
            <button type="button" className="lv-nav-btn" onClick={() => setCmdOpen(true)} title="搜索预设、术语与操作" aria-label="⌘K 搜索预设、术语与操作">
              <Command className="size-4" />K
            </button>
            <span className="lv-nav-sep mx-1" />
            {tools.map(t => <button key={t.id} type="button" className="lv-nav-btn" onClick={t.run}><t.icon className="size-4" /><span className="max-xl:sr-only">{t.label}</span></button>)}
            <button type="button" onClick={openExport} className="ml-1 inline-flex h-9 items-center gap-1.5 rounded-full bg-background px-4 text-base font-strong text-foreground"><FileDown className="size-4" />导出</button>
          </div>
        ) : (
          <div className="flex items-center gap-0.5">
            <button type="button" className="lv-nav-btn size-10!" onClick={actions.toggleMode} aria-label={state.mode === 'dark' ? '切换到浅色' : '切换到深色'}>
              {state.mode === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <button type="button" className="lv-nav-btn size-10!" onClick={() => setCmdOpen(true)} aria-label="打开命令面板"><Command className="size-4" /></button>
            <button type="button" className="lv-nav-btn size-10!" aria-expanded={menuOpen} onClick={() => setMenuOpen(o => !o)} aria-label="更多工具">
              {menuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
            </button>
          </div>
        )}
      </header>}
      {!embedded && mobile && menuOpen && (
        <div className="lv-island-pop fixed inset-x-2 top-[64px] z-[71] flex flex-col gap-1 rounded-3xl bg-foreground p-2 text-background shadow-lg">
          <button type="button" className="lv-nav-btn h-11! justify-between!" aria-pressed={hoverOn} onClick={() => setHoverOn(h => !h)}>悬停预览（手机默认关，点按即锁定）<span className="lv-switch" aria-hidden /></button>
          <button type="button" className="lv-nav-btn h-11! justify-start!" onClick={() => { setMenuOpen(false); resetAll() }}><RotateCcw className="size-4" />一键重置</button>
          {tools.map(t => <button key={t.id} type="button" className="lv-nav-btn h-11! justify-start!" onClick={() => { setMenuOpen(false); t.run() }}><t.icon className="size-4" />{t.label}</button>)}
          <button type="button" className="lv-nav-btn h-11! justify-start!" onClick={() => { setMenuOpen(false); openExport() }}><FileDown className="size-4" />导出 Prompt / DESIGN.md</button>
        </div>
      )}

      {view === 'components' ? (
        <div className="lv-main lv-main-embed" role="region" aria-label="组件与区块工作台">{gallery?.(viewState, openSide, openExport)}</div>
      ) : view === 'composer' ? (
        <div className="lv-main lv-main-embed" role="region" aria-label="区块拼装台">{composer?.(viewState, openSide, openExport)}</div>
      ) : view === 'term' ? (
        <main className="lv-main lv-main-embed" aria-label="术语示例页">
          <Suspense fallback={<p role="status" className="p-6">正在加载术语展厅…</p>}>
            <TermShowcaseView {...embedProps} state={viewState} actions={actions} recipe={recipe} setRecipe={setRecipe} />
          </Suspense>
        </main>
      ) : view === 'signature' ? (
        <main className="lv-main lv-main-embed" aria-label="预设专属页">
          <SignatureView {...embedProps} state={viewState} actions={actions} />
        </main>
      ) : (
      <main className="lv-main">
        <section aria-label="首屏" className="lv-hero-section">
          <Hero titleFx={titleFx} enterKey={enterFx ?? 'none'} flip={fx.has('flip')} countKey={fx.has('count-up') ? 1 : 0} aiKey={aiKey} skeleton={skeleton}
            dims={dims} mode={shown.mode} hover={hoverOn} presetName={presetName}
            onMode={actions.toggleMode} onHover={() => setHoverOn(h => !h)}
            onDensity={id => actions.setDim('density', id)}
            onWall={() => scrollToId('terms')} onExport={openExport} onLightbox={() => setDemo('lightbox')} />
        </section>

        <div className="lv-marquee" aria-hidden>
          {[0, 1].map(k => (
            <div key={k} className="lv-marquee-track">
              {TERMS.slice(0, 40).map(t => <span key={t.id} className="sr-h text-lg whitespace-nowrap text-muted-foreground">{t.zh} <span className="font-mono text-sm">{t.en}</span></span>)}
            </div>
          ))}
        </div>

        {/* ---------- Section 1 · 基准预设 + 四维自定义 ---------- */}
        <section id="themes" aria-labelledby="themes-h" className="lv-reveal lv-zone lv-zone-alt w-full border-t border-border/60 px-6 xl:px-8 pt-8 pb-12 max-md:px-4">
          <div className="mb-6 flex flex-wrap items-end gap-4">
            <div className="min-w-0 flex-1">
              <h2 id="themes-h" className={cn('lv-h sr-h leading-tight', sectionTitle)}><FxText key={titleFx ?? 'plain'} text={`${catalog.presets.length} 套基准预设`} fx={titleFx} /></h2>
              <p className="mt-2 max-w-[44em] text-muted-foreground">{mobile && !hoverOn ? '点按任意预设即锁定整页主题。' : '指针停留 0.12 秒预览配色与材质，移开复原；点击锁定后再完整应用密度与字体。'}也可以展开四维旋钮自己拼。</p>
            </div>
            <button type="button" onClick={actions.random} className="lv-btn lv-btn-ghost"><Dices className="size-4" />随机合法组合</button>
            <button type="button" onClick={() => setKnobsOpen(o => !o)} aria-expanded={knobsOpen} aria-controls="knobs" className={cn('lv-btn', knobsOpen ? 'lv-btn-solid' : 'lv-btn-ghost')}>
              <SlidersHorizontal className="size-4" />四维自定义
            </button>
          </div>
          <div className="lv-presets">
            {catalog.presets.map(p => {
              const exact = p.id === state.look.base && !isCustom(state.look)
              return (
                <div key={p.id} data-selected={exact}
                  onPointerEnter={e => e.pointerType === 'mouse' && onHover({ kind: 'preset', id: p.id })}
                  onPointerLeave={e => e.pointerType === 'mouse' && onHover(null)}
                  data-previewing={preview?.kind === 'preset' && preview.id === p.id || undefined}
                  className={cn('lv-card lv-lite lv-preset relative flex min-w-0 flex-col gap-2.5 p-2.5 text-left xl:gap-3 xl:p-4',
                    exact && 'outline-2 outline-offset-2 outline-primary', preview?.kind === 'preset' && preview.id === p.id && 'outline-2 outline-offset-2 outline-dashed outline-primary/70')}>
                  <button type="button" aria-pressed={exact} onClick={() => { intent.commit(); actions.selectPreset(p.id) }}
                    className="flex flex-1 flex-col gap-2.5 xl:gap-3 text-left after:absolute after:inset-0">
                    <span className="lv-triad flex h-14 w-full overflow-hidden rounded-sm ring-1 ring-foreground/10 transition-[height]">
                      <Triad palette={p.dims.palette} mode={p.defaultMode} className="h-full w-full rounded-none! ring-0!" />
                    </span>
                    <span className="flex min-w-0 flex-col gap-0.5 px-0.5">
                      <span className="flex items-baseline gap-1.5"><span className="sr-num text-xs text-muted-foreground">{p.id}</span><span className="truncate font-strong">{p.name}</span></span>
                      <span className="line-clamp-2 text-xs leading-snug text-muted-foreground">{p.memoryPoint}</span>
                    </span>
                  </button>
                  <button type="button" aria-label={p.name + ' 专属样板'} className="relative z-10 inline-flex items-center gap-1 self-start rounded-sm px-1 py-1 text-xs font-strong text-primary hover:bg-accent"
                    onClick={e => { e.stopPropagation(); openSignature(p.id) }}>专属样板<ArrowUpRight className="size-3" aria-hidden="true" /></button>
                </div>
              )
            })}
          </div>
          {knobsOpen && (
            <div id="knobs" className="lv-card lv-island-pop mt-6 p-5 max-md:p-4">
              <div className="mb-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <h3 className="sr-h text-lg">四维自定义</h3>
                <p className="text-sm text-muted-foreground">悬停配色 / 材质选项整页预览；密度与字体会改变页面高度，点击生效。置灰项会与当前组合冲突（剪枝规则），悬停查看原因。</p>
              </div>
              {violation && <p role="alert" className="mb-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">当前组合不合法：{ruleText(violation.rule)}</p>}
              <div className="[&>div]:grid [&>div]:grid-cols-4 [&>div]:gap-6 max-lg:[&>div]:grid-cols-2 max-md:[&>div]:grid-cols-1">
                <Knobs dims={state.look.dims} modes={[state.mode]} preview={state.mode} compact={mobile}
                  onChange={(axis: Axis, id: string) => { intent.commit(); actions.setDim(axis, id) }}
                  onPreview={(axis, id) => onHover(id ? { kind: 'dim', axis, id } : null)} />
              </div>
            </div>
          )}
        </section>

        {/* ---------- Section 2 · 9 大类 100 术语交互实验室 ---------- */}
        <section id="terms" aria-labelledby="terms-h" className="lv-zone w-full border-t border-border/60 px-6 xl:px-8 pt-8 pb-40 max-md:px-4">
          <div className="mb-5">
            <h2 id="terms-h" className={cn('lv-h sr-h leading-tight', sectionTitle)}><FxText key={titleFx ?? 'plain'} text="100 个质感术语，9 大类" fx={titleFx} /></h2>
            <p className="mt-2 max-w-[48em] text-muted-foreground">
              标着「整页联动」的 {Object.keys(PAGE_FX).length} 项会直接改变这一页：悬停预览，点击锁定叠加（再点取消）；其中 {LAYOUT_COUNT} 项布局类会改变页面结构，悬停不预览，点击生效。标着「交互体验」的 {100 - Object.keys(PAGE_FX).length} 项点击后在主页上真实弹出。每张卡都能单独试玩、复制 Prompt。
            </p>
          </div>
          <Suspense fallback={<p className="py-16 text-center text-sm text-muted-foreground">正在载入 100 个 Live Demo…</p>}>
            <TermWall onOpenTerm={openTerm} recipe={recipe} shadowed={shadowedSet} previewId={previewId} hoverOn={hoverOn} onHover={onHover}
              onToggle={id => (fxKind(id) === 'page' ? toggleFx(id) : setRecipe(r => toggleId(r, id)))} onInteract={interact} mobile={mobile}
              titleFx={titleFx} enterFx={enterFx} />
          </Suspense>
        </section>
        <footer className="w-full px-6 xl:px-8 pb-28 text-sm text-muted-foreground max-md:px-4">
          UI Design Hub · 四维 DTCG Token × {catalog.presets.length} 套预设 × 100 个术语。快捷键：← → 切预设 · D 深浅色 · R 随机 · ⌘K 搜索 · E / ⌘E 导出
        </footer>
      </main>
      )}

      {!embedded && <button type="button" onClick={() => setCmdOpen(true)} aria-label="打开命令面板"
        className="lv-fab lv-btn lv-btn-solid fixed right-5 bottom-24 z-[64] size-14! rounded-full! p-0! shadow-lg"><Command className="size-5" /></button>}

      {showDock && !embedded && (
        <div hidden={exportOpen}>
          <RecipeDock look={state.look} mode={state.mode} recipe={recipe} active={locked.active} shadowed={shadowedMap} previewing={previewing}
            onRemove={id => setRecipe(r => r.filter(x => x !== id))} onReset={resetAll} onExport={openExport} mobile={mobile} />
        </div>
      )}

      <Layer>
        {sideOpen && <Sidebar variant="drawer" {...sideProps} onClose={closeSide} />}
        {cmdOpen && <CommandPalette cmds={cmds} onClose={() => { setCmdOpen(false); setCommandTerm(null) }} onPreview={onHover} />}
        {stage && (
          <Suspense fallback={null}>
            <StageDialog onOpenTerm={openTerm} id={stage} picked={recipe.includes(stage)} onToggle={() => setRecipe(r => toggleId(r, stage))} onClose={() => setStage(null)} />
          </Suspense>
        )}
        {demo === 'drawer' && <StyleDrawer look={state.look} mode={state.mode} onClose={() => setDemo(null)} onExport={openExport} />}
        {demo === 'sheet' && <QuickSheet look={state.look} onPick={id => { intent.commit(); actions.selectPreset(id) }} onClose={() => { onHover(null); setDemo(null) }} onHover={onHover} />}
        {demo === 'lightbox' && <Lightbox onClose={() => setDemo(null)} />}
        {demo === 'approval' && <ApprovalCard onApprove={approve} onClose={() => setDemo(null)} />}
        {exportOpen && (
          <ExportDrawer look={state.look} mode={state.mode} recipe={recipe}
            invalid={violation ? ruleText(violation.rule) : undefined} onClose={() => setExportOpen(false)} />
        )}
        <Toasts list={toasts} dismiss={dismiss} />
      </Layer>
    </div>
  )
}

/** 侧栏跳转时分类标题的顶部让位：粘性筛选栏的 top（顶栏 12px + 48px + 间隙） */
const WALL_JUMP_TOP = 68

/** 锚点有效期：点击 / 预览后超过这个时间仍未发生渲染则作废，避免陈旧锚点误补偿 */
const ANCHOR_TTL = 400
/** 补偿后继续追帧的时长（覆盖便当格 / 色块高度过渡） */
const ANCHOR_PIN_MS = 420

/**
 * 选出视口锚点：被点 / 悬停的元素若在主内容流里，取它所在的卡片或按钮；
 * 若在固定浮层（导航、命令面板、抽屉、配方条）里，取视口中央的主内容元素。
 */
function pickAnchor(root: HTMLElement, target: Element | null): HTMLElement | null {
  const main = root.querySelector('.lv-main')
  if (!main) return null
  if (target && main.contains(target)) return target.closest<HTMLElement>('.lv-card, button, section')
  const vp = root.getBoundingClientRect()
  const mid = document.elementFromPoint(vp.left + vp.width / 2, vp.top + vp.height / 2)
  return mid && main.contains(mid) ? mid.closest<HTMLElement>('.lv-card, section') : null
}

/**
 * 元素在滚动容器内容坐标中的布局 top：沿 offsetParent 链累加 offsetTop。
 * 不受 transform（浮起 / 倾斜 / 入场动画）影响，只反映真实的文档流位移，避免把视觉动效当成布局跳动去补偿。
 */
function layoutTop(el: HTMLElement, root: HTMLElement) {
  let y = 0
  let n: HTMLElement | null = el
  while (n && n !== root) {
    y += n.offsetTop
    const parent = n.offsetParent as HTMLElement | null
    if (parent && parent !== root && !root.contains(parent)) return el.getBoundingClientRect().top + root.scrollTop
    n = parent
  }
  return y
}

/** 浮层统一放在导航之上的层叠上下文里 */
function Layer({ children }: { children: ReactNode }) {
  return <div className="relative z-[89]">{children}</div>
}
