import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Check, CircleAlert, FolderCog, History, Pencil, RotateCcw } from 'lucide-react'
import { Kbd } from '../components/ui/misc'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 内联编辑 · Inline Edit —— 「Atlas 项目设置」：点击文本原位变输入框，Enter 保存 / Esc 取消 / 失焦提交，校验失败就地抖动提示
type Key = 'name' | 'owner' | 'budget' | 'deadline'
const FIELDS: { key: Key; label: string; mono?: boolean; validate: (v: string) => string | null }[] = [
  { key: 'name', label: '项目名称', validate: v => (v.trim().length < 2 ? '至少 2 个字符' : v.length > 24 ? '不超过 24 个字符' : null) },
  { key: 'owner', label: '负责人邮箱', mono: true, validate: v => (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v.trim()) ? null : '邮箱格式不正确') },
  { key: 'budget', label: '季度预算（万元）', mono: true, validate: v => (/^\d+(\.\d{1,2})?$/.test(v.trim()) && Number(v) > 0 ? null : '请输入正数，最多两位小数') },
  { key: 'deadline', label: '交付日期', mono: true, validate: v => (/^\d{4}-\d{2}-\d{2}$/.test(v.trim()) && !Number.isNaN(Date.parse(v)) ? null : '格式为 YYYY-MM-DD') }
]
const INITIAL: Record<Key, string> = { name: 'Atlas 地图引擎 2.0', owner: 'lin.xia@atlas.dev', budget: '86.5', deadline: '2027-03-31' }

function EditableRow({ field, value, blurMode, shakeMs, onSave, onCancel }: {
  field: (typeof FIELDS)[number]; value: string; blurMode: 'save' | 'cancel'; shakeMs: number
  onSave: (v: string) => void; onCancel: () => void
}) {
  const reduced = useReducedMotion()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const [error, setError] = useState<string | null>(null)
  const [flash, setFlash] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const display = useRef<HTMLButtonElement>(null)
  const done = useRef(false)

  useEffect(() => { if (editing) { input.current?.focus(); input.current?.select() } }, [editing])
  useEffect(() => { if (!flash) return; const id = window.setTimeout(() => setFlash(false), 1200); return () => window.clearTimeout(id) }, [flash])

  function start() { setDraft(value); setError(null); done.current = false; setEditing(true) }
  function shake() {
    if (reduced || !shakeMs || !input.current?.parentElement) return
    input.current.parentElement.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: shakeMs, easing: 'ease-out' })
  }
  function save() {
    const err = field.validate(draft)
    if (err) { setError(err); shake(); input.current?.focus(); return false }
    done.current = true
    setEditing(false)
    if (draft.trim() !== value) { onSave(draft.trim()); setFlash(true) }
    requestAnimationFrame(() => display.current?.focus())
    return true
  }
  function cancel() {
    done.current = true
    setEditing(false)
    setError(null)
    onCancel()
    requestAnimationFrame(() => display.current?.focus())
  }
  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') { e.preventDefault(); save() }
    else if (e.key === 'Escape') { e.preventDefault(); cancel() }
  }
  function onBlur() {
    if (done.current) return
    if (blurMode === 'cancel') return cancel()
    if (field.validate(draft)) { done.current = true; setEditing(false); setError(null); onCancel(); return }
    save()
  }

  const id = `ie-${field.key}`
  return (
    <div className="grid gap-1.5 py-4 sm:grid-cols-[180px_minmax(0,1fr)] sm:items-start sm:gap-6">
      <label htmlFor={editing ? id : undefined} className="pt-2 text-sm text-muted-foreground">{field.label}</label>
      <div>
        {editing ? (
          <div className="flex items-center gap-2">
            <input id={id} ref={input} value={draft} onChange={e => { setDraft(e.currentTarget.value); setError(null) }} onKeyDown={onKey} onBlur={onBlur}
              aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined}
              className={cn('-mx-px w-full rounded-md border border-ring bg-background px-3 py-2 text-base outline-none ring-2 ring-ring aria-invalid:border-destructive aria-invalid:ring-destructive', field.mono && 'font-mono')} />
          </div>
        ) : (
          <button ref={display} type="button" onClick={start} aria-label={`${field.label}：${value}，点击编辑`}
            className={cn('group flex w-full items-center gap-2 rounded-md border border-transparent px-3 py-2 text-left text-base hover:border-border hover:bg-accent', flash && 'border-success', field.mono && 'font-mono')}>
            <span className="flex-1 truncate">{value}</span>
            {flash ? <Check aria-hidden className="size-4 text-success" /> : <Pencil aria-hidden className="size-4 text-muted-foreground opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />}
          </button>
        )}
        {error && <p id={`${id}-err`} role="alert" className="mt-1.5 flex items-center gap-1.5 text-sm text-destructive"><CircleAlert aria-hidden className="size-4" />{error}</p>}
      </div>
    </div>
  )
}

export default function InlineEditPage() {
  const [data, setData] = useState(INITIAL)
  const [blurMode, setBlurMode] = useState<'save' | 'cancel'>('save')
  const [history, setHistory] = useState<{ field: string; from: string; to: string }[]>([])
  const [cancels, setCancels] = useState(0)
  const [shakeMs, setShakeMs] = useState(360)

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <FolderCog aria-hidden className="size-6 text-primary" />Atlas 项目设置
        </div>
        <span className="font-mono text-sm text-muted-foreground">内联编辑 · Inline Edit</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">display / input · 同尺寸原位切换</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">看到哪里不对，就在哪里改</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">点击任意值进入编辑：<Kbd>Enter</Kbd> 保存、<Kbd>Esc</Kbd> 取消、点别处自动提交。输入框与文本同字号同内边距，切换时布局纹丝不动；校验失败时就地抖动并说明原因，不弹窗、不跳页。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 rounded-xl border border-border bg-card p-6 sm:p-8">
          <h2 className="text-xl font-strong">基本信息</h2>
          <p className="mt-1 text-sm text-muted-foreground">所有改动即时生效，并记录在右侧的变更历史中。</p>
          <div className="mt-4 divide-y divide-border">
            {FIELDS.map(f => (
              <EditableRow key={f.key} field={f} value={data[f.key]} blurMode={blurMode} shakeMs={shakeMs}
                onSave={v => { setHistory(h => [{ field: f.label, from: data[f.key], to: v }, ...h].slice(0, 6)); setData(d => ({ ...d, [f.key]: v })) }}
                onCancel={() => setCancels(c => c + 1)} />
            ))}
          </div>
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <dl className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-3 font-mono text-xs">
            <dt>已保存</dt><dd className="text-right text-primary tabular-nums">{history.length}</dd>
            <dt>已取消 / 未通过</dt><dd className="text-right tabular-nums">{cancels}</dd>
          </dl>
          <fieldset className="grid gap-2 text-sm">
            <legend className="mb-2">失焦（blur）时</legend>
            <div className="grid grid-cols-2 gap-2">
              {(['save', 'cancel'] as const).map(m => (
                <button key={m} type="button" aria-pressed={blurMode === m} onClick={() => setBlurMode(m)}
                  className="rounded-md border border-border px-3 py-2 text-left hover:bg-accent aria-pressed:border-primary aria-pressed:text-primary">{m === 'save' ? '提交（推荐）' : '丢弃改动'}</button>
              ))}
            </div>
          </fieldset>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">校验失败抖动 shake<span className="font-mono text-primary tabular-nums">{shakeMs} ms</span></span>
            <input type="range" min={0} max={800} step={40} value={shakeMs} onChange={e => setShakeMs(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
            <span className="text-xs text-muted-foreground">试着把邮箱改成“abc”再按 Enter</span>
          </label>
          <div>
            <h3 className="flex items-center gap-2 text-sm font-strong"><History aria-hidden className="size-4" />变更历史</h3>
            <ol className="mt-2 grid gap-1.5 text-sm" aria-live="polite">
              {history.length ? history.map((h, i) => (
                <li key={i} className="rounded-md bg-muted px-3 py-2"><span className="text-muted-foreground">{h.field}：</span><span className="line-through">{h.from}</span> → <span className="text-primary">{h.to}</span></li>
              )) : <li className="text-muted-foreground">还没有改动</li>}
            </ol>
          </div>
          <button type="button" onClick={() => { setData(INITIAL); setHistory([]); setCancels(0) }} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90">
            <RotateCcw aria-hidden size={16} />恢复初始值
          </button>
          <p className="text-sm text-muted-foreground">忌用：多字段联动、需整体校验或改动风险高时，应使用完整表单。</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>onFocus: select()</span><span>Enter=save, Esc=cancel, blur={blurMode}</span><span>aria-invalid + shake {shakeMs}ms</span>
      </footer>
    </main>
  )
}
