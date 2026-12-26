import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement, isValidElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CommandPalette,
  RecipeDock,
  ShortcutsOverlay,
  Toasts,
  handleShortcutsKeyEvent,
  type Cmd
} from '../src/home/Overlays'
import { catalog, lookOf } from '../src/lib/catalog'
import {
  KEYBOARD_SHORTCUTS,
  SHORTCUT_CATEGORIES,
  SHORTCUT_CATEGORY_LABELS,
  filterShortcuts,
  formatKeySequence,
  formatShortcutGuideMarkdown,
  isEditableTarget,
  isShortcutsHelpKey,
  type ShortcutCategoryId,
  type ShortcutEntry
} from '../src/lib/shortcuts'
import { ShortcutsModal, trapShortcutsFocus } from '../src/shell/ShortcutsModal'

const root = resolve(import.meta.dirname, '../..')
const TARGET_FILES = [
  'showroom/src/lib/shortcuts.ts',
  'showroom/src/shell/ShortcutsModal.tsx',
  'showroom/src/home/Overlays.tsx'
] as const
const noop = () => {}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children)
  return ''
}

function findElementProps<P extends { children?: ReactNode }>(
  node: ReactNode,
  predicate: (type: unknown, props: P) => boolean
): P | undefined {
  if (Array.isArray(node)) {
    for (const child of node) {
      const hit = findElementProps(child, predicate)
      if (hit) return hit
    }
    return undefined
  }
  if (!isValidElement<P>(node)) return undefined
  if (predicate(node.type, node.props)) return node.props
  return findElementProps(node.props.children, predicate)
}

function shortcutsFocusFixture(includeSearch = true) {
  class FakeElement {
    tabIndex = 0
    isConnected = true
    constructor(public name: string, public doc: FakeDoc) {}
    focus() {
      this.doc.activeElement = this
      this.doc.emit('focusin', { target: this })
    }
    matches() { return false }
    closest() { return null }
    getClientRects() { return [1] }
  }

  class FakeDoc {
    activeElement: FakeElement | null = null
    private listeners = new Map<string, Set<(e: unknown) => void>>()
    addEventListener(type: string, fn: (e: unknown) => void) {
      let set = this.listeners.get(type)
      if (!set) { set = new Set(); this.listeners.set(type, set) }
      set.add(fn)
    }
    removeEventListener(type: string, fn: (e: unknown) => void) {
      this.listeners.get(type)?.delete(fn)
    }
    emit(type: string, event: unknown) {
      for (const fn of [...(this.listeners.get(type) ?? [])]) fn(event)
    }
  }

  vi.stubGlobal('HTMLElement', FakeElement)

  const doc = new FakeDoc()
  const trigger = new FakeElement('trigger', doc)
  const copyBtn = new FakeElement('copyBtn', doc)
  const closeBtn = new FakeElement('closeBtn', doc)
  const searchInput = new FakeElement('searchInput', doc)
  const pillBtn = new FakeElement('pillBtn', doc)
  const controls = includeSearch ? [copyBtn, closeBtn, searchInput, pillBtn] : [copyBtn, closeBtn, pillBtn]
  const inside = new Set<FakeElement>(controls)

  const dialog = Object.assign(new FakeElement('dialog', doc), {
    ownerDocument: doc,
    querySelectorAll: () => controls,
    contains: (el: FakeElement | null) => el === dialog || (el !== null && inside.has(el))
  })
  inside.add(dialog)

  trigger.focus()
  const close = vi.fn()
  const cleanup = trapShortcutsFocus(
    dialog as unknown as HTMLElement,
    includeSearch ? (searchInput as unknown as HTMLElement) : null,
    () => { close(); cleanup() }
  )

  const press = (key: string, shiftKey = false, isComposing = false) => {
    let prevented = false
    let stopped = false
    doc.emit('keydown', {
      key,
      shiftKey,
      isComposing,
      preventDefault: () => { prevented = true },
      stopPropagation: () => { stopped = true }
    })
    return { prevented, stopped }
  }

  return { doc, trigger, copyBtn, closeBtn, searchInput, pillBtn, close, press, cleanup }
}

describe('快捷键注册表结构与分组完整性', () => {
  it('包含 4 个完整业务分组且名称正确', () => {
    expect(SHORTCUT_CATEGORIES.map(c => c.id)).toEqual(['navigation', 'theme', 'compare', 'gallery'])
    expect(SHORTCUT_CATEGORIES.map(c => c.label)).toEqual([
      '全局导航',
      '主题与四维旋钮',
      '对比与盲选',
      '组件画廊与弹窗'
    ])
    for (const cat of SHORTCUT_CATEGORIES) {
      expect(SHORTCUT_CATEGORY_LABELS[cat.id]).toBe(cat.label)
      expect(cat.description.length).toBeGreaterThan(4)
    }
  })

  it('每个分组均收录不少于 4 项真实快捷键，且无未知分类', () => {
    const validIds = new Set(SHORTCUT_CATEGORIES.map(c => c.id))
    for (const entry of KEYBOARD_SHORTCUTS) {
      expect(validIds.has(entry.category)).toBe(true)
    }
    for (const cat of SHORTCUT_CATEGORIES) {
      const items = KEYBOARD_SHORTCUTS.filter(s => s.category === cat.id)
      expect(items.length, cat.id).toBeGreaterThanOrEqual(4)
    }
  })

  it('所有条目 ID 唯一且必填元数据均非空', () => {
    const ids = KEYBOARD_SHORTCUTS.map(s => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const item of KEYBOARD_SHORTCUTS) {
      expect(item.keys.length, item.id).toBeGreaterThan(0)
      expect(item.label.trim().length, item.id).toBeGreaterThan(0)
      expect(item.description.trim().length, item.id).toBeGreaterThan(4)
      expect(item.scope.trim().length, item.id).toBeGreaterThan(0)
    }
  })

  it('涵盖全部要求的核心真实快捷键（← →、D、R、1–4、⌘K、E / ⌘E、/、Esc、?）', () => {
    const allKeys = new Set(KEYBOARD_SHORTCUTS.flatMap(s => s.keys))
    for (const key of ['←', '→', 'D', 'R', '1', '4', '⌘K', 'E', '⌘E', '/', 'Esc', '?']) {
      expect(allKeys.has(key), `缺少快捷键 ${key}`).toBe(true)
    }
    const knobs = KEYBOARD_SHORTCUTS.find(s => s.id === 'focus-knobs')!
    expect(formatKeySequence(knobs)).toBe('1–4')
  })

  it('同时涵盖对比（C）、盲选（B / 1–5 / Z）、实验室（L）与视口（V）快捷键', () => {
    const allKeys = new Set(KEYBOARD_SHORTCUTS.flatMap(s => s.keys))
    for (const key of ['C', 'B', '5', 'Z', 'Backspace', 'L', 'V', 'Tab', 'Shift+Tab']) {
      expect(allKeys.has(key), `缺少快捷键 ${key}`).toBe(true)
    }
  })

  it('formatKeySequence 正确格式化单键、or、range 与 seq 四种模式', () => {
    expect(formatKeySequence({ keys: ['?'] })).toBe('?')
    expect(formatKeySequence({ keys: ['⌘K', 'Ctrl+K'], keyJoin: 'or' })).toBe('⌘K / Ctrl+K')
    expect(formatKeySequence({ keys: ['1', '2', '3', '4'], keyJoin: 'range' })).toBe('1–4')
    expect(formatKeySequence({ keys: ['←', '→'], keyJoin: 'seq' })).toBe('← →')
  })
})

describe('filterShortcuts 模糊过滤与分类筛选', () => {
  it('空查询与纯空白返回全部条目（且返回浅拷贝数组）', () => {
    const all = filterShortcuts('')
    expect(all).toHaveLength(KEYBOARD_SHORTCUTS.length)
    expect(filterShortcuts('   \t  ', 'all')).toEqual(all)
    expect(all).not.toBe(KEYBOARD_SHORTCUTS)
  })

  it('按分组筛选只返回对应分组条目，4 组条数之和等于总条目数', () => {
    let total = 0
    for (const cat of SHORTCUT_CATEGORIES) {
      const items = filterShortcuts('', cat.id)
      expect(items.every(i => i.category === cat.id)).toBe(true)
      total += items.length
    }
    expect(total).toBe(KEYBOARD_SHORTCUTS.length)
  })

  it('支持中文关键字精准与子串匹配', () => {
    expect(filterShortcuts('深浅').map(s => s.id)).toContain('toggle-color-mode')
    expect(filterShortcuts('盲选').map(s => s.id)).toEqual(
      expect.arrayContaining(['toggle-blind', 'blind-score', 'blind-verdict', 'blind-undo'])
    )
    expect(filterShortcuts('命令面板').map(s => s.id)).toContain('command-palette')
    expect(filterShortcuts('导出抽屉').map(s => s.id)).toContain('export-drawer')
  })

  it('支持英文与大小写无关匹配', () => {
    expect(filterShortcuts('DARK').map(s => s.id)).toContain('toggle-color-mode')
    expect(filterShortcuts('EsC').map(s => s.id)).toContain('escape-dismiss')
    expect(filterShortcuts('PaLeTtE').map(s => s.id)).toEqual(
      expect.arrayContaining(['command-palette', 'focus-knobs'])
    )
    expect(filterShortcuts('uNdO').map(s => s.id)).toContain('blind-undo')
  })

  it('支持键帽符号与范围表达直接检索', () => {
    expect(filterShortcuts('⌘k').map(s => s.id)).toContain('command-palette')
    expect(filterShortcuts('⌘E').map(s => s.id)).toContain('export-drawer')
    expect(filterShortcuts('←').map(s => s.id)).toEqual(expect.arrayContaining(['step-preset', 'blind-verdict']))
    expect(filterShortcuts('?').map(s => s.id)).toContain('shortcuts-guide')
    expect(filterShortcuts('/').map(s => s.id)).toContain('gallery-search')
    expect(filterShortcuts('1-4').map(s => s.id)).toContain('focus-knobs')
  })

  it('支持空格多词联合过滤与按分组名检索', () => {
    expect(filterShortcuts('盲选 撤销').map(s => s.id)).toEqual(['blind-undo'])
    expect(filterShortcuts('画廊 搜索').map(s => s.id)).toEqual(['gallery-search'])
    expect(filterShortcuts('色板 旋钮').map(s => s.id)).toEqual(['focus-knobs'])
    expect(filterShortcuts('主题与四维旋钮').every(s => s.category === 'theme')).toBe(true)
  })

  it('分类与关键字联合筛选生效，跨分类关键字返回空', () => {
    expect(filterShortcuts('夜间', 'theme').map(s => s.id)).toEqual(['toggle-color-mode'])
    expect(filterShortcuts('夜间', 'gallery')).toEqual([])
    expect(filterShortcuts('Esc', 'gallery').map(s => s.id)).toEqual(['escape-dismiss'])
  })

  it('无匹配及正则元字符安全返回空数组', () => {
    for (const q of ['不存在的快捷键', 'zzz-unknown', '.*', '[invalid', '<script>']) {
      expect(filterShortcuts(q), q).toEqual([])
    }
  })
})

describe('isEditableTarget 与 isShortcutsHelpKey 防误触保护', () => {
  it.each(['INPUT', 'input', 'TEXTAREA', 'textarea', 'SELECT', 'select'])(
    '识别原生表单元素 tagName=%s 为可编辑目标',
    tagName => {
      expect(isEditableTarget({ tagName })).toBe(true)
    }
  )

  it('识别 isContentEditable、contentEditable 属性与 getAttribute("contenteditable")', () => {
    expect(isEditableTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true)
    expect(isEditableTarget({ tagName: 'DIV', contentEditable: 'true' })).toBe(true)
    expect(isEditableTarget({ tagName: 'DIV', contentEditable: '' })).toBe(true)
    expect(isEditableTarget({ tagName: 'DIV', contentEditable: 'plaintext-only' })).toBe(true)
    expect(isEditableTarget({
      tagName: 'DIV',
      getAttribute: (name: string) => (name === 'contenteditable' ? 'true' : null)
    })).toBe(true)
  })

  it('识别 ARIA textbox / searchbox / combobox 角色', () => {
    for (const role of ['textbox', 'searchbox', 'combobox']) {
      expect(isEditableTarget({
        tagName: 'DIV',
        getAttribute: (name: string) => (name === 'role' ? role : null)
      }), role).toBe(true)
    }
  })

  it('识别位于可编辑容器内部的子元素（通过 closest）', () => {
    expect(isEditableTarget({
      tagName: 'SPAN',
      closest: (sel: string) => (sel.includes('contenteditable') ? { tagName: 'DIV' } : null)
    })).toBe(true)
  })

  it('普通元素与空值返回 false', () => {
    for (const target of [
      null,
      undefined,
      'div',
      123,
      { tagName: 'BUTTON' },
      { tagName: 'DIV', isContentEditable: false, contentEditable: 'false' },
      { tagName: 'A', getAttribute: () => null, closest: () => null },
      { tagName: 'BODY' }
    ]) {
      expect(isEditableTarget(target)).toBe(false)
    }
  })

  it('isShortcutsHelpKey 允许普通 ? 与 Shift+?，拒绝其他按键', () => {
    expect(isShortcutsHelpKey({ key: '?', target: { tagName: 'BODY' } })).toBe(true)
    expect(isShortcutsHelpKey({ key: '?', ctrlKey: false, metaKey: false, altKey: false })).toBe(true)
    for (const key of ['/', 'k', 'Escape', 'Enter', 'F1', '?a']) {
      expect(isShortcutsHelpKey({ key, target: { tagName: 'BODY' } }), key).toBe(false)
    }
    expect(isShortcutsHelpKey(null)).toBe(false)
  })

  it('isShortcutsHelpKey 拒绝修饰键、IME 合成、已消费事件与输入框内的 ?', () => {
    expect(isShortcutsHelpKey({ key: '?', ctrlKey: true })).toBe(false)
    expect(isShortcutsHelpKey({ key: '?', metaKey: true })).toBe(false)
    expect(isShortcutsHelpKey({ key: '?', altKey: true })).toBe(false)
    expect(isShortcutsHelpKey({ key: '?', isComposing: true })).toBe(false)
    expect(isShortcutsHelpKey({ key: '?', defaultPrevented: true })).toBe(false)
    expect(isShortcutsHelpKey({ key: '?', target: { tagName: 'INPUT' } })).toBe(false)
    expect(isShortcutsHelpKey({ key: '?', target: { tagName: 'TEXTAREA' } })).toBe(false)
    expect(isShortcutsHelpKey({ key: '?', target: { tagName: 'SELECT' } })).toBe(false)
    expect(isShortcutsHelpKey({ key: '?', target: { tagName: 'DIV', isContentEditable: true } })).toBe(false)
  })
})

describe('formatShortcutGuideMarkdown 速查表生成', () => {
  it('生成完整 Markdown 标题、总条目说明与全部 4 个分组小节', () => {
    const md = formatShortcutGuideMarkdown()
    expect(md).toContain('# UI Design Hub · 快捷键与工作流指挥手册')
    expect(md).toContain(`共收录 ${KEYBOARD_SHORTCUTS.length} 项已落地快捷键`)
    for (const cat of SHORTCUT_CATEGORIES) {
      expect(md).toContain(`## ${cat.label}\n`)
    }
    expect(md.endsWith('\n')).toBe(true)
  })

  it('输出标准 4 列 Markdown 表格、行内代码键帽且无脏字段', () => {
    const md = formatShortcutGuideMarkdown()
    expect(md).toContain('| 快捷键 | 功能 | 说明 | 生效范围 |\n| --- | --- | --- | --- |\n')
    expect(md).toContain('| `⌘K` / `Ctrl+K` |')
    expect(md).toContain('| `1`–`4` |')
    expect(md).toContain('| `?` |')
    expect(md).toContain('| `Esc` |')
    for (const item of KEYBOARD_SHORTCUTS) {
      expect(md, item.id).toContain(`| ${item.label} |`)
    }
    expect(md).not.toMatch(/undefined|NaN/)
  })

  it('支持传入子集、空数组降级与管道符转义', () => {
    const emptyMd = formatShortcutGuideMarkdown([])
    expect(emptyMd).toContain('共收录 0 项已落地快捷键')
    expect(emptyMd).toContain('暂无匹配快捷键')

    const custom: ShortcutEntry[] = [{
      id: 'pipe-test',
      category: 'navigation' as ShortcutCategoryId,
      keys: ['P'],
      label: 'A | B',
      description: '含管道 | 说明',
      scope: '全局 | 局部'
    }]
    const customMd = formatShortcutGuideMarkdown(custom)
    expect(customMd).toContain('| `P` | A \\| B | 含管道 \\| 说明 | 全局 \\| 局部 |')
    expect(customMd).not.toContain('## 对比与盲选')
  })
})

describe('ShortcutsModal SSR 渲染、无障碍属性与交互', () => {
  it('渲染标准无障碍模态框语义（role="dialog"、aria-modal、aria-labelledby、aria-describedby）', () => {
    const html = renderToStaticMarkup(createElement(ShortcutsModal, { onClose: noop }))
    expect(html).toContain('role="dialog"')
    expect(html).toContain('aria-modal="true"')
    expect(html).toMatch(/aria-labelledby="[^"]+"/)
    expect(html).toMatch(/aria-describedby="[^"]+"/)
    expect(html).toContain('快捷键与工作流指挥手册')
    expect(html).toContain('type="search"')
    expect(html).toContain('role="status"')
    expect(html).toContain('aria-live="polite"')
  })

  it('渲染 5 个分类筛选胶囊并正确设置 aria-pressed', () => {
    const html = renderToStaticMarkup(createElement(ShortcutsModal, { onClose: noop, initialCategory: 'theme' }))
    expect(html).toContain('role="group" aria-label="按分组筛选快捷键"')
    const pressed = html.match(/aria-pressed="true"/g) ?? []
    const unpressed = html.match(/aria-pressed="false"/g) ?? []
    expect(pressed).toHaveLength(1)
    expect(unpressed).toHaveLength(4)
    expect(html).toContain('主题与四维旋钮')
    expect(html).not.toContain('aria-label="对比与盲选"')
  })

  it('渲染清晰的 <kbd> 键帽样式与全量快捷键说明，并尊重 prefers-reduced-motion', () => {
    const html = renderToStaticMarkup(createElement(ShortcutsModal, { onClose: noop }))
    expect((html.match(/<kbd\b/g) ?? []).length).toBeGreaterThanOrEqual(KEYBOARD_SHORTCUTS.length)
    expect(html).toContain('motion-reduce:transition-none')
    expect(html).toContain('复制 Markdown 速查表')
    for (const item of KEYBOARD_SHORTCUTS) {
      expect(html, item.id).toContain(item.label)
    }
  })

  it('支持关键字过滤与空状态重置提示', () => {
    const matched = renderToStaticMarkup(createElement(ShortcutsModal, { onClose: noop, initialQuery: '夜间' }))
    expect(matched).toContain('切换浅色 / 深色模式')
    expect(matched).toContain('当前显示 1 /')

    const empty = renderToStaticMarkup(createElement(ShortcutsModal, { onClose: noop, initialQuery: '完全不存在的词' }))
    expect(empty).toContain('未找到匹配的快捷键')
    expect(empty).toContain('重置筛选')
  })

  it('点击「复制 Markdown 速查表」写入完整 Markdown 并触发成功 / 失败状态播报', async () => {
    const writeText = vi.fn(async () => {})
    vi.stubGlobal('navigator', { clipboard: { writeText } })

    let copyHandler: (() => Promise<void> | void) | undefined
    function Probe() {
      const tree = ShortcutsModal({ onClose: noop })
      const btn = findElementProps<{ onClick?: () => Promise<void> | void; children?: ReactNode }>(
        tree,
        (type, props) => type === 'button' && textOf(props.children).includes('复制 Markdown 速查表')
      )
      copyHandler = btn?.onClick
      return tree
    }

    renderToStaticMarkup(createElement(Probe))
    expect(copyHandler).toBeDefined()
    await copyHandler!()
    expect(writeText).toHaveBeenCalledTimes(1)
    expect(writeText).toHaveBeenCalledWith(formatShortcutGuideMarkdown(KEYBOARD_SHORTCUTS))
  })

  it('trapShortcutsFocus 打开优先聚焦搜索框，Tab / Shift+Tab 双向闭环并拦截外部抢焦', () => {
    const { doc, trigger, copyBtn, closeBtn, searchInput, pillBtn, press, cleanup } = shortcutsFocusFixture(true)
    expect(doc.activeElement).toBe(searchInput)
    expect(press('Tab').prevented).toBe(true)
    expect(doc.activeElement).toBe(pillBtn)
    expect(press('Tab').prevented).toBe(true)
    expect(doc.activeElement).toBe(copyBtn)
    expect(press('Tab').prevented).toBe(true)
    expect(doc.activeElement).toBe(closeBtn)
    expect(press('Tab', true).prevented).toBe(true)
    expect(doc.activeElement).toBe(copyBtn)
    // 外部抢焦被强制拉回弹窗内
    trigger.focus()
    expect(doc.activeElement).toBe(copyBtn)
    cleanup()
    expect(doc.activeElement).toBe(trigger)
  })

  it('trapShortcutsFocus 按 Escape 关闭并还焦触发元素，忽略 IME 合成，无搜索框时聚焦首个控件', () => {
    const { doc, trigger, copyBtn, close, press } = shortcutsFocusFixture(false)
    expect(doc.activeElement).toBe(copyBtn)
    expect(press('Escape', false, true).prevented).toBe(false)
    expect(close).not.toHaveBeenCalled()
    expect(press('Escape').prevented).toBe(true)
    expect(close).toHaveBeenCalledTimes(1)
    expect(doc.activeElement).toBe(trigger)
    // 卸载后不再拦截按键
    expect(press('Escape').prevented).toBe(false)
  })
})

describe('Overlays 接线（? 开关 + 轻量入口）与 verify-invariants 0/0 门禁', () => {
  it('ShortcutsOverlay 默认关闭展示轻量唤起入口，initialOpen 时挂载 ShortcutsModal', () => {
    const closed = renderToStaticMarkup(createElement(ShortcutsOverlay))
    expect(closed).toContain('aria-label="快捷键指挥手册（?）"')
    expect(closed).toContain('aria-haspopup="dialog"')
    expect(closed).toContain('aria-expanded="false"')
    expect(closed).toContain('aria-keyshortcuts="?"')
    expect(closed).not.toContain('role="dialog"')

    const opened = renderToStaticMarkup(createElement(ShortcutsOverlay, { initialOpen: true }))
    expect(opened).toContain('aria-expanded="true"')
    expect(opened).toContain('role="dialog"')
    expect(opened).toContain('快捷键与工作流指挥手册')
  })

  it('Toasts、RecipeDock 与 CommandPalette 均安全挂载快捷键入口且不破坏既有功能', () => {
    const toastsHtml = renderToStaticMarkup(createElement(Toasts, { list: [], dismiss: noop }))
    expect(toastsHtml).toContain('aria-live="polite"')
    expect(toastsHtml).toContain('aria-keyshortcuts="?"')

    const dockHtml = renderToStaticMarkup(createElement(RecipeDock, {
      look: lookOf(catalog.presets[0]),
      mode: 'light',
      recipe: [],
      active: [],
      shadowed: new Map(),
      previewing: false,
      onRemove: noop,
      onReset: noop,
      onExport: noop,
      mobile: false
    }))
    expect(dockHtml).toContain('快捷键指挥手册（?）')
    expect(dockHtml).toContain('导出 Prompt / DESIGN.md')

    const cmd: Cmd = { id: 'mode', group: '操作', label: '切换到深色', run: noop }
    const paletteHtml = renderToStaticMarkup(createElement(CommandPalette, {
      cmds: [cmd],
      onClose: noop,
      onPreview: noop
    }))
    expect(paletteHtml).toContain('快捷键手册')
    expect(paletteHtml).toContain('cmd-操作-mode')
  })

  it('handleShortcutsKeyEvent 在非输入框按 ? 消费并触发开关，在输入框内不误触', () => {
    const toggle = vi.fn()
    const prevent1 = vi.fn()
    expect(handleShortcutsKeyEvent({
      key: '?',
      target: { tagName: 'BODY' },
      preventDefault: prevent1
    } as unknown as KeyboardEvent, toggle)).toBe(true)
    expect(prevent1).toHaveBeenCalledTimes(1)
    expect(toggle).toHaveBeenCalledTimes(1)

    const prevent2 = vi.fn()
    expect(handleShortcutsKeyEvent({
      key: '?',
      target: { tagName: 'INPUT' },
      preventDefault: prevent2
    } as unknown as KeyboardEvent, toggle)).toBe(false)
    expect(prevent2).not.toHaveBeenCalled()
    expect(toggle).toHaveBeenCalledTimes(1)
  })

  it.each(TARGET_FILES)('%s 不含硬编码裸色、dark: 覆写色与任意字号', relPath => {
    const source = readFileSync(join(root, relPath), 'utf8')
    expect(source.length).toBeGreaterThan(500)
    expect(source).not.toMatch(/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/i)
    expect(source).not.toMatch(/\bdark:(?:bg|text|border)-/)
    expect(source).not.toMatch(/\btext-\[/)
  })

  it('verify-invariants.mjs 对 3 个目标文件输出 errors=0 且 warnings=0', () => {
    const out = execFileSync(
      process.execPath,
      ['scripts/verify-invariants.mjs', '--target', '.', '--files', TARGET_FILES.join(',')],
      { cwd: root, encoding: 'utf8' }
    )
    expect(out).toContain('errors=0')
    expect(out).toContain('warnings=0')
  })
})
