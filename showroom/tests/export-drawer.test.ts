import { crc32 as referenceCRC } from 'node:zlib'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { selectionFiles } from '../src/components/ExportDrawer'
import { buildRecipePrompt } from '../src/craft/recipe'
import { catalog, lookOf } from '../src/lib/catalog'
import { generateStarterHtml } from '../src/lib/starter'
import { buildTokenFormatFile, TOKEN_FORMAT_SPECS } from '../src/lib/token-formats'
import { crc32, storeZip } from '../src/lib/zip'
import { ExportDrawer, FilePreview, TokenFormatsPanel, exportArchive, trapDrawerFocus } from '../src/shell/ExportDrawer'

const look = lookOf(catalog.presets[0])
const mode = catalog.presets[0].defaultMode
afterEach(() => { vi.unstubAllGlobals() })

// 独立按 EOCD → 中央目录 → 本地头读取，不搜索文件内容中的 PK 字符串。
function unpack(bytes: Uint8Array) {
  const buf = Buffer.from(bytes)
  const end = buf.length - 22
  expect(buf.readUInt32LE(end)).toBe(0x06054b50)
  expect(buf.readUInt16LE(end + 20)).toBe(0)
  const count = buf.readUInt16LE(end + 10)
  expect(buf.readUInt16LE(end + 8)).toBe(count)
  const start = buf.readUInt32LE(end + 16)
  expect(start + buf.readUInt32LE(end + 12)).toBe(end)
  const files = new Map<string, Buffer>()
  let cursor = start
  let nextLocal = 0
  for (let i = 0; i < count; i++) {
    expect(buf.readUInt32LE(cursor)).toBe(0x02014b50)
    const local = buf.readUInt32LE(cursor + 42)
    expect(local).toBe(nextLocal)
    expect(buf.readUInt32LE(local)).toBe(0x04034b50)
    const length = buf.readUInt16LE(cursor + 28)
    const name = buf.toString('utf8', cursor + 46, cursor + 46 + length)
    expect(files.has(name)).toBe(false)
    expect(buf.readUInt16LE(local + 26)).toBe(length)
    expect(buf.toString('utf8', local + 30, local + 30 + length)).toBe(name)
    const size = buf.readUInt32LE(cursor + 24)
    const data = local + 30 + length + buf.readUInt16LE(local + 28)
    nextLocal = data + size
    const content = buf.subarray(data, nextLocal)
    const checksum = referenceCRC(content)
    for (const flags of [local + 6, cursor + 8]) {
      expect(buf.readUInt16LE(flags)).toBe(0x0800)
      expect(buf.readUInt16LE(flags + 2)).toBe(0)
      expect(buf.readUInt32LE(flags + 8)).toBe(checksum)
      expect(buf.readUInt32LE(flags + 12)).toBe(size)
      expect(buf.readUInt32LE(flags + 16)).toBe(size)
    }
    files.set(name, content)
    cursor += 46 + length + buf.readUInt16LE(cursor + 30) + buf.readUInt16LE(cursor + 32)
  }
  expect(nextLocal).toBe(start)
  expect(cursor).toBe(end)
  return files
}

describe('Store ZIP', () => {
  it('IEEE CRC32 标准向量、空内容、中文名、换行与内嵌魔数', () => {
    expect(crc32(Buffer.from('123456789'))).toBe(0xcbf43926)
    expect(crc32(new Uint8Array())).toBe(0)
    const text = '配方 🎨\r\nPK\x03\x04\0PK\x01\x02PK\x05\x06'
    const entries = unpack(storeZip({ '设计.md': text, '空.txt': '' }))
    expect(entries.get('设计.md')).toEqual(Buffer.from(text))
    expect(entries.get('空.txt')).toEqual(Buffer.alloc(0))
    expect(unpack(storeZip({})).size).toBe(0)
    expect(() => storeZip({ ['字'.repeat(22000)]: '' })).toThrow(RangeError)
  })

  for (const { recipe, ids, variant } of [
    { recipe: [], ids: [], variant: 'light' },
    { recipe: [], ids: ['spotlight-card'], variant: 'dark' },
    { recipe: ['bento-grid', 'spring'], ids: ['block-app-shell', 'spotlight-card'], variant: mode }
  ] as const) {
    it(`导出 ${recipe.length ? 7 : 6} 个文件，五件套、Starter HTML 与可选配方逐字节一致（${variant}，已选 ${ids.length} 项）`, async () => {
      const files = await selectionFiles(look, variant, recipe, ids)
      const original = { ...files }
      const { name, blob } = exportArchive(files, look, variant, recipe, ids)
      expect(files).toEqual(original)
      expect(name).toBe(`ui-design-hub-${look.base}-${variant}.zip`)
      expect(blob.type).toBe('application/zip')
      const entries = unpack(new Uint8Array(await blob.arrayBuffer()))
      const names = ['DESIGN.md', 'tokens.css', 'tokens.json', 'theme.css', 'hub-lock.json', 'starter.html']
      if (recipe.length) names.push('vibe-prompt.md')
      expect([...entries.keys()]).toEqual(names)
      if (ids.length) expect(files['DESIGN.md']).toContain('选用组件')
      for (const [filename, text] of Object.entries(original)) {
        expect(entries.get(filename)?.equals(Buffer.from(text)), filename).toBe(true)
      }
      const starter = generateStarterHtml(look, variant, ids)
      expect(entries.get('starter.html')?.equals(Buffer.from(starter))).toBe(true)
      if (recipe.length) {
        const prompt = buildRecipePrompt(recipe, look, variant)
        expect(entries.get('vibe-prompt.md')?.equals(Buffer.from(prompt))).toBe(true)
      }
    })
  }
})

describe('跨生态 Token 页签', () => {
  const custom = { base: 'PRO-02', dims: { palette: 'plum', surface: 'brutal', density: 'spacious', typography: 'mono-tech' } }

  it('选择附带时 ZIP 只在末尾追加 tokens/ 四个文件，原有条目逐字节不变', async () => {
    const recipe = ['bento-grid']
    const files = await selectionFiles(custom, 'dark', recipe, [])
    const read = async (withFormats?: boolean) => unpack(new Uint8Array(
      await exportArchive(files, custom, 'dark', recipe, [], withFormats).blob.arrayBuffer()))
    const base = await read()
    const full = await read(true)
    expect([...base.keys()].some(name => name.startsWith('tokens/'))).toBe(false)
    expect([...full.keys()]).toEqual([...base.keys(), 'tokens/PRO-02.style-dictionary.json',
      'tokens/PRO-02.figma-variables.json', 'tokens/PRO-02.tailwind-v4.css', 'tokens/PRO-02.scss'])
    for (const [name, content] of base) expect(full.get(name)?.equals(content), name).toBe(true)
    for (const { id } of TOKEN_FORMAT_SPECS) {
      const { filename, content } = buildTokenFormatFile(id, custom, 'dark')
      expect(full.get('tokens/' + filename)?.equals(Buffer.from(content)), filename).toBe(true)
    }
  })

  for (const { id, label } of TOKEN_FORMAT_SPECS) {
    it(`${label}：标记当前格式，预览完整内容并提供复制与下载`, () => {
      const html = renderToStaticMarkup(createElement(TokenFormatsPanel, {
        look: custom, mode: 'light', format: id, onFormat: vi.fn(), inZip: true, onInZip: vi.fn()
      }))
      const { filename, content } = buildTokenFormatFile(id, custom, 'light')
      expect(html.match(/aria-pressed="true"[^>]*>([^<]*)</)?.[1]).toBe(label)
      expect(html.match(/aria-pressed="false"/g)).toHaveLength(TOKEN_FORMAT_SPECS.length - 1)
      expect(html).toContain(`复制 ${filename}</button>`)
      expect(html).toContain(`下载 ${filename}</button>`)
      expect(html.match(/<pre[^>]*tabindex="0"[^>]*>([^]*?)<\/pre>/i)?.[1]).toBe(renderToStaticMarkup(content))
      expect(html).toMatch(/<input type="checkbox"[^>]*checked=""/)
    })
  }
})

it('Starter HTML 提供复制与下载按钮，以可聚焦的纯文本预览完整源码', () => {
  const text = generateStarterHtml(look, mode, ['spotlight-card'])
  const html = renderToStaticMarkup(createElement(FilePreview, { name: 'starter.html', text }))
  expect(html).toContain('复制 starter.html</button>')
  expect(html).toContain('下载 starter.html</button>')
  const preview = html.match(/<pre[^>]*tabindex="0"[^>]*>([^]*?)<\/pre>/i)
  expect(preview?.[1]).toBe(renderToStaticMarkup(text))
})

// Vitest 的 Node 环境只模拟焦点与控件可用性，事件派发和监听器移除使用原生 EventTarget。
function fixture() {
  const doc = Object.assign(new EventTarget(), { activeElement: null as Control | null })
  class Control {
    tabIndex = 0
    isConnected = true
    disabled = false
    visible = true
    matches() { return this.disabled }
    closest() { return null }
    getClientRects() { return this.visible ? [1] : [] }
    focus() {
      doc.activeElement = this
      doc.dispatchEvent(new Event('focusin'))
    }
  }
  vi.stubGlobal('HTMLElement', Control)
  const trigger = new Control()
  const first = new Control()
  const zip = new Control()
  zip.disabled = true
  const last = new Control()
  const controls = [first, zip, last]
  const drawer = Object.assign(new Control(), {
    ownerDocument: doc,
    querySelectorAll: () => controls,
    contains: (node: Control) => node === drawer || controls.includes(node)
  })
  trigger.focus()
  const close = vi.fn(() => cleanup())
  const cleanup = trapDrawerFocus(drawer as unknown as HTMLElement, close)
  const press = (key: string, shiftKey = false) => {
    const event = Object.assign(new Event('keydown', { cancelable: true }), { key, shiftKey })
    doc.dispatchEvent(event)
    return event.defaultPrevented
  }
  return { doc, drawer, first, last, zip, trigger, close, cleanup, press }
}

describe('ExportDrawer 模态键盘', () => {
  it('打开聚焦，双向闭环，异步启用、隐藏控件及外部抢焦时动态调整', () => {
    const { doc, first, last, zip, press, trigger, drawer, cleanup } = fixture()
    expect(doc.activeElement).toBe(first)
    expect(press('Tab', true)).toBe(true)
    expect(doc.activeElement).toBe(last)
    expect(press('Tab')).toBe(true)
    expect(doc.activeElement).toBe(first)
    press('Tab')
    expect(doc.activeElement).toBe(last)
    zip.disabled = false
    press('Tab', true)
    expect(doc.activeElement).toBe(zip)
    trigger.focus()
    expect(doc.activeElement).toBe(first)
    last.visible = false
    press('Tab', true)
    expect(doc.activeElement).toBe(zip)
    first.disabled = zip.disabled = true
    press('Tab')
    expect(doc.activeElement).toBe(drawer)
    cleanup()
  })

  it('Escape 关闭并还焦，卸载后不再拦截按键或抢焦', () => {
    const { doc, trigger, close, press } = fixture()
    expect(press('Enter')).toBe(false)
    expect(press('Escape')).toBe(true)
    expect(doc.activeElement).toBe(trigger)
    expect(press('Tab')).toBe(false)
    expect(press('Escape')).toBe(false)
    expect(close).toHaveBeenCalledTimes(1)
    trigger.focus()
    expect(doc.activeElement).toBe(trigger)
  })

  it('遮罩或关闭按钮触发卸载同样还焦，触发器已移除时跳过', () => {
    const a = fixture()
    a.last.focus()
    a.cleanup()
    expect(a.doc.activeElement).toBe(a.trigger)
    const b = fixture()
    b.trigger.isConnected = false
    b.cleanup()
    expect(b.doc.activeElement).not.toBe(b.trigger)
  })

  it('保留模态语义，在文件未就绪时禁用 ZIP 按钮', () => {
    vi.stubGlobal('location', new URL('https://example.test/'))
    const html = renderToStaticMarkup(createElement(ExportDrawer, { look, mode, onClose: vi.fn() }))
    expect(html).toContain('role="dialog" aria-modal="true"')
    expect(html).toMatch(/<button[^>]*role="tab"[^>]*>Starter HTML<\/button>/)
    expect(html).toMatch(/<button[^>]*role="tab"[^>]*aria-selected="false"[^>]*>跨生态 Token<\/button>/)
    expect(html).toMatch(/<button[^>]*role="tab"[^>]*aria-selected="true"[^>]*>DESIGN\.md<\/button>/)
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[^]*?打包下载全部（ZIP）<\/button>/)
  })
})
