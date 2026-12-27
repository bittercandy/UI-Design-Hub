import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Check, Copy, Download, FlaskConical, Link2, TriangleAlert, X } from 'lucide-react'
import { lookTitle, type Look, type Mode } from '../lib/catalog'
import { EXPORT_FILES, shareQuery, type ExportFiles } from '../lib/exporters'
import { generateStarterHtml } from '../lib/starter'
import { buildTokenFormatFile, TOKEN_FORMAT_SPECS, type TokenFormat } from '../lib/token-formats'
import { storeZip } from '../lib/zip'
import { ExportSelection, selectionCommand, selectionFiles, useSelection } from '../components/ExportDrawer'
import { cn } from '../lib/cn'
import { buildRecipePrompt } from '../craft/recipe'
import { copyText, download } from './state'

type Tab = 'DESIGN.md' | 'tokens.css' | 'tokens.json' | 'starter.html' | 'formats' | 'cli' | 'prompt'
const TABS: { id: Tab; label: string }[] = [
  { id: 'DESIGN.md', label: 'DESIGN.md' }, { id: 'tokens.css', label: 'tokens.css' },
  { id: 'tokens.json', label: 'tokens.json' }, { id: 'starter.html', label: 'Starter HTML' },
  { id: 'formats', label: '跨生态 Token' }, { id: 'cli', label: 'CLI & 锁定信息' }
]
const MIME: Record<string, string> = { md: 'text/markdown', css: 'text/css', json: 'application/json', html: 'text/html', txt: 'text/plain' }
const EMPTY_RECIPE: readonly string[] = []

export function exportArchive(files: ExportFiles, look: Look, mode: Mode, recipe: readonly string[], selectedIds: readonly string[] = [], withTokenFormats = false) {
  const contents = Object.fromEntries(EXPORT_FILES.map(name => [name, files[name]]))
  contents['starter.html'] = generateStarterHtml(look, mode, selectedIds)
  if (recipe.length) contents['vibe-prompt.md'] = buildRecipePrompt(recipe, look, mode)
  if (withTokenFormats) {
    for (const { id } of TOKEN_FORMAT_SPECS) {
      const { filename, content } = buildTokenFormatFile(id, look, mode)
      contents['tokens/' + filename] = content
    }
  }
  return {
    name: `ui-design-hub-${look.base}-${mode}.zip`,
    blob: new Blob([storeZip(contents)], { type: 'application/zip' })
  }
}

function downloadArchive({ name, blob }: ReturnType<typeof exportArchive>) {
  const href = URL.createObjectURL(blob)
  const link = Object.assign(document.createElement('a'), { href, download: name })
  document.body.append(link)
  try {
    link.click()
  } finally {
    link.remove()
    setTimeout(() => URL.revokeObjectURL(href), 1000)
  }
}

export function trapDrawerFocus(drawer: HTMLElement, close: () => void) {
  const doc = drawer.ownerDocument
  const trigger = doc.activeElement
  // 清单、页签和异步生成状态都会改变可用控件，按键时重新取序。
  const controls = () => Array.from(drawer.querySelectorAll<HTMLElement>(
    'button, input, select, textarea, a[href], [tabindex]'
  )).filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[hidden], [inert]') && el.getClientRects().length)
  const focusFirst = () => (controls()[0] ?? drawer).focus()
  const onFocus = () => {
    if (!drawer.contains(doc.activeElement)) focusFirst()
  }
  const onKey = (event: KeyboardEvent) => {
    if (event.isComposing || (event.key !== 'Escape' && event.key !== 'Tab')) return
    event.preventDefault()
    event.stopPropagation()
    if (event.key === 'Escape') return close()
    const items = controls()
    if (!items.length) return drawer.focus()
    const index = items.findIndex(item => item === doc.activeElement)
    const next = event.shiftKey ? (index <= 0 ? items.length - 1 : index - 1) : (index + 1) % items.length
    items[next].focus()
  }
  doc.addEventListener('keydown', onKey, { capture: true })
  doc.addEventListener('focusin', onFocus)
  focusFirst()
  return () => {
    doc.removeEventListener('keydown', onKey, { capture: true })
    doc.removeEventListener('focusin', onFocus)
    if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true })
  }
}

function CopyBtn({ text, label = '复制' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false)
  return (
    <button type="button" onClick={async () => { if (await copyText(text)) { setDone(true); setTimeout(() => setDone(false), 1600) } }}
      className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-sm text-primary-foreground hover:bg-primary/88 max-md:h-11">
      {done ? <Check className="size-4" /> : <Copy className="size-4" />}{done ? '已复制' : label}
    </button>
  )
}
function DownloadBtn({ name, text, mime }: { name: string; text: string; mime?: string }) {
  return (
    <button type="button" onClick={() => download(name, text, mime ?? MIME[name.split('.').pop() ?? 'txt'] ?? 'text/plain')}
      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-3 text-sm hover:bg-accent max-md:h-11">
      <Download className="size-4" />下载 {name}
    </button>
  )
}

function Code({ text }: { text: string }) {
  return <pre tabIndex={0} className="min-h-0 flex-1 overflow-auto rounded-md bg-muted px-4 py-3 font-mono text-xs leading-5 whitespace-pre text-foreground">{text}</pre>
}

export function FilePreview({ name, text, mime }: { name: string; text: string; mime?: string }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <CopyBtn text={text} label={`复制 ${name}`} />
        <DownloadBtn name={name} text={text} mime={mime} />
        <span className="ml-auto text-xs text-muted-foreground">{text.split('\n').length} 行 · {new Blob([text]).size.toLocaleString()} 字节</span>
      </div>
      <Code text={text} />
    </>
  )
}

export function TokenFormatsPanel({ look, mode, format, onFormat, inZip, onInZip }: {
  look: Look; mode: Mode; format: TokenFormat; onFormat: (format: TokenFormat) => void
  inZip: boolean; onInZip: (inZip: boolean) => void
}) {
  const { filename, mime, content } = buildTokenFormatFile(format, look, mode)
  return (
    <>
      <div role="group" aria-label="Token 格式" className="flex flex-wrap gap-2">
        {TOKEN_FORMAT_SPECS.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={format === id} onClick={() => onFormat(id)}
            className={cn('h-8 rounded-full border px-3 text-sm max-md:h-11', format === id ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:bg-accent hover:text-accent-foreground')}>
            {label}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{TOKEN_FORMAT_SPECS.find(item => item.id === format)!.description}</p>
      <FilePreview key={format} name={filename} text={content} mime={mime} />
      <label className="flex items-center gap-2 text-sm max-md:min-h-11">
        <input type="checkbox" checked={inZip} onChange={e => onInZip(e.target.checked)} className="size-4 shrink-0 accent-primary" />
        <span>打包 ZIP 时附带全部 4 种格式（放入 <code className="font-mono">tokens/</code> 目录）</span>
      </label>
    </>
  )
}

export function ExportDrawer({ look, mode, invalid, onClose, recipe = EMPTY_RECIPE }: {
  look: Look; mode: Mode; invalid?: string; onClose: () => void
  /** 实验室配方：非空时 DESIGN.md 追加「## 11. 高级质感与交互配方」 */
  recipe?: readonly string[]
}) {
  const selection = useSelection()
  const [tab, setTab] = useState<Tab>(recipe.length ? 'prompt' : 'DESIGN.md')
  // 有配方时多一个「Vibe Prompt」页签（不影响任何导出文件的字节）
  const tabs = recipe.length ? [{ id: 'prompt' as Tab, label: 'Vibe Prompt' }, ...TABS] : TABS
  const view: Tab = tab === 'prompt' && !recipe.length ? 'DESIGN.md' : tab
  const prompt = recipe.length && view === 'prompt' ? buildRecipePrompt(recipe, look, mode) : ''
  const [files, setFiles] = useState<ExportFiles | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [to, setTo] = useState('./design')
  const [format, setFormat] = useState<TokenFormat>('style-dictionary')
  const [formatsInZip, setFormatsInZip] = useState(false)

  useEffect(() => {
    let alive = true
    setError(null)
    if (invalid) { setFiles(null); return }
    setFiles(null)
    selectionFiles(look, mode, recipe, selection.ids).then(f => { if (alive) setFiles(f) }, e => { if (alive) setError(String(e.message ?? e)) })
    return () => { alive = false }
  }, [look, mode, invalid, recipe, selection.ids])

  const drawer = useRef<HTMLElement>(null)
  const close = useRef(onClose)
  useLayoutEffect(() => { close.current = onClose }, [onClose])
  useLayoutEffect(() => {
    if (drawer.current) return trapDrawerFocus(drawer.current, () => close.current())
  }, [])

  const cmd = selectionCommand(look, mode, to.trim() || './design', selection.ids)
  const share = location.origin + location.pathname + '?' + shareQuery(look, mode)

  return (
    <>
      <div className="fixed inset-0 z-40 bg-overlay/40" onClick={onClose} />
      <aside ref={drawer} tabIndex={-1} role="dialog" aria-modal="true" aria-label="导出设计文件"
        className="shell-drawer fixed inset-y-0 right-0 z-50 flex w-[min(720px,100vw)] flex-col bg-background">
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-strong">导出设计文件</h2>
            <p className="truncate text-sm text-muted-foreground">{lookTitle(look)} · {mode === 'dark' ? '深色默认' : '浅色默认'} · {recipe.length ? <>DESIGN.md 附加实验室配方 {recipe.length} 项</> : <>基础五件套与 <code className="font-mono">hub.mjs export</code> 输出逐字节一致</>}</p>
          </div>
          <button type="button" aria-label="关闭导出（Esc）" onClick={onClose} className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent max-md:size-11"><X className="size-4" /></button>
          <button type="button" disabled={!files || !!invalid || !!error}
            onClick={() => files && downloadArchive(exportArchive(files, look, mode, recipe, selection.ids, formatsInZip))}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-sm text-primary-foreground hover:bg-primary/88 disabled:opacity-50 max-md:h-11 max-md:w-full">
            <Download className="size-4" aria-hidden="true" />打包下载全部（ZIP）
          </button>
        </div>
        <ExportSelection selection={selection} />
        <div role="tablist" className="shell-scroll flex gap-1 overflow-x-auto border-b border-border px-5">
          {tabs.map(t => (
            <button key={t.id} type="button" role="tab" aria-selected={view === t.id} onClick={() => setTab(t.id)}
              className={cn('-mb-px h-10 shrink-0 border-b-2 px-3 text-sm max-md:h-11', view === t.id ? 'border-primary font-strong' : 'border-transparent text-muted-foreground hover:text-foreground')}>
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 p-5">
          {recipe.length > 0 && !invalid && !error && (
            <p className="flex items-start gap-2 rounded-md bg-info/10 px-3 py-2 text-xs leading-5">
              <FlaskConical className="mt-0.5 size-3.5 shrink-0 text-info" />
              <span>DESIGN.md 已追加「§11 高级质感与交互配方」（{recipe.length} 项），hub-lock.json 按含配方的内容计算；CLI 命令只生成不含配方的基础文件，清空实验室配方即恢复与 CLI 逐字节一致。</span>
            </p>
          )}
          {view === 'prompt' ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <CopyBtn text={prompt} label="复制 Vibe Coding Prompt" />
                <DownloadBtn name="vibe-prompt.md" text={prompt} />
                <span className="ml-auto text-xs text-muted-foreground">主题四维 + {recipe.length} 项配方 + 克制红线</span>
              </div>
              <Code text={prompt} />
            </>
          ) : invalid || error ? (
            <div className="flex items-start gap-2 rounded-md bg-destructive/8 px-4 py-3 text-sm text-destructive">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" />
              <p>当前组合无法导出：{invalid ?? error}。请在左侧调整维度或切换深浅色后再试。</p>
            </div>
          ) : !files ? (
            <p className="text-sm text-muted-foreground">正在生成…</p>
          ) : view === 'formats' ? (
            <TokenFormatsPanel look={look} mode={mode} format={format} onFormat={setFormat} inZip={formatsInZip} onInZip={setFormatsInZip} />
          ) : view !== 'cli' ? (
            <FilePreview key={view} name={view}
              text={view === 'starter.html' ? generateStarterHtml(look, mode, selection.ids) : files[view]} />
          ) : (
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-strong">写入项目目录</h3>
                <p className="text-sm text-muted-foreground">浏览器不能直接写入项目，在 UI Design Hub 仓库根目录执行下面这条命令，会生成 5 个文件（含 theme.css 与 hub-lock.json）。</p>
                <label className="flex items-center gap-2 text-sm">
                  <span className="shrink-0 text-muted-foreground">输出目录</span>
                  <input value={to} onChange={e => setTo(e.target.value)} className="h-8 min-w-0 flex-1 rounded-md border border-border bg-background px-2 font-mono text-sm max-md:h-11" />
                </label>
                <pre className="overflow-x-auto rounded-md bg-foreground px-4 py-3 font-mono text-xs leading-5 text-background">{cmd}</pre>
                <div className="flex flex-wrap gap-2"><CopyBtn text={cmd} label="复制命令" /></div>
              </section>
              <section className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="mr-auto text-sm font-strong">hub-lock.json</h3>
                  <CopyBtn text={files['hub-lock.json']} />
                  <DownloadBtn name="hub-lock.json" text={files['hub-lock.json']} />
                  <DownloadBtn name="theme.css" text={files['theme.css']} />
                </div>
                <Code text={files['hub-lock.json']} />
              </section>
              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-strong">分享当前组合</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-md bg-muted px-3 py-1.5 font-mono text-xs">{share}</code>
                  <CopyBtn text={share} label="复制链接" />
                </div>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Link2 className="size-3.5" />链接打开即复现同一组合与深浅色，可直接发给同事或给 Agent 截图。</p>
              </section>
            </div>
          )}
        </div>
      </aside>
    </>
  )
}
