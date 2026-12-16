import { useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { Columns2, Eye, FileText, GripVertical, Rows2, Save } from 'lucide-react'
import { cn } from '../lib/cn'

// 分屏 · Split Screen —— 「Inkwell」写作台：左侧 Markdown 源码、右侧实时排版预览，分隔条可拖动调整占比
const DRAFT = `# 在城市里种一片森林

微型森林（Miyawaki）用 **3 年**长成普通林地 30 年的样子。

## 为什么有效
- 密植：每平方米 3 棵原生树种
- 多层：乔木、亚乔木、灌木、地被一起种
- 不打理：前 2 年浇水除草，之后交给自然

> 一片网球场大小的空地，就能容纳 600 棵树。

## 我们的计划
1. 选址：旧厂区东侧的边角地
2. 土壤：混入稻壳与堆肥，深翻 1 米
3. 招募：120 位邻居，周末一起种`

/** 极简 Markdown → React：标题 / 列表 / 引用 / 粗体，足够演示实时预览 */
function render(md: string) {
  const out: ReactNode[] = []
  const bold = (s: string) => s.split(/(\*\*[^*]+\*\*)/).map((p, i) => (p.startsWith('**') ? <strong key={i} className="font-strong text-primary">{p.slice(2, -2)}</strong> : p))
  md.split('\n').forEach((line, i) => {
    if (line.startsWith('# ')) out.push(<h1 key={i} className="sr-h mb-4 text-4xl leading-tight">{line.slice(2)}</h1>)
    else if (line.startsWith('## ')) out.push(<h2 key={i} className="sr-h mt-8 mb-3 text-2xl">{line.slice(3)}</h2>)
    else if (line.startsWith('- ')) out.push(<p key={i} className="flex gap-2 py-0.5"><span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-primary" />{bold(line.slice(2))}</p>)
    else if (/^\d+\. /.test(line)) out.push(<p key={i} className="flex gap-2 py-0.5"><span className="sr-num w-5 shrink-0 text-primary">{line.split('.')[0]}.</span>{bold(line.replace(/^\d+\. /, ''))}</p>)
    else if (line.startsWith('> ')) out.push(<blockquote key={i} className="my-4 border-l-4 border-primary bg-muted px-4 py-3 text-lg italic">{line.slice(2)}</blockquote>)
    else if (line.trim()) out.push(<p key={i} className="my-2 leading-relaxed">{bold(line)}</p>)
  })
  return out
}

export default function SplitScreenWriter() {
  const [split, setSplit] = useState(50)
  const [vertical, setVertical] = useState(false)
  const [text, setText] = useState(DRAFT)
  const [dragging, setDragging] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const clamp = (v: number) => Math.min(80, Math.max(20, v))

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = box.current?.getBoundingClientRect()
    if (!dragging || !r) return
    setSplit(clamp(vertical ? ((e.clientY - r.top) / r.height) * 100 : ((e.clientX - r.left) / r.width) * 100))
  }
  const onKey = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 2
    if (['ArrowLeft', 'ArrowUp'].includes(e.key)) { e.preventDefault(); setSplit(s => clamp(s - step)) }
    if (['ArrowRight', 'ArrowDown'].includes(e.key)) { e.preventDefault(); setSplit(s => clamp(s + step)) }
    if (e.key === 'Home') setSplit(20)
    if (e.key === 'End') setSplit(80)
  }
  const words = text.replace(/[#>*\-\d.\s]/g, '').length

  return (
    <div className="mx-auto flex h-svh w-full max-w-[1680px] flex-col bg-background text-foreground">
      <header className="flex flex-wrap items-center gap-4 border-b border-border px-6 py-3">
        <span className="flex items-center gap-2 font-strong"><FileText className="size-5 text-primary" aria-hidden />Inkwell</span>
        <span className="text-sm text-muted-foreground">社区森林计划.md · {words} 字</span>
        <div className="ml-auto flex flex-wrap items-center gap-2 text-sm">
          {[30, 50, 70].map(v => <button key={v} type="button" onClick={() => setSplit(v)} className={cn('rounded-md px-2.5 py-1', Math.round(split) === v ? 'bg-foreground text-background' : 'bg-muted')}>{v}:{100 - v}</button>)}
          <button type="button" aria-pressed={vertical} onClick={() => setVertical(!vertical)} className="flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1">
            {vertical ? <Rows2 className="size-4" aria-hidden /> : <Columns2 className="size-4" aria-hidden />}{vertical ? '上下' : '左右'}
          </button>
          <button type="button" className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1 text-primary-foreground"><Save className="size-4" aria-hidden />发布</button>
        </div>
      </header>

      <div ref={box} onPointerMove={onMove} onPointerUp={() => setDragging(false)}
        className={cn('relative flex min-h-0 flex-1', vertical ? 'flex-col' : 'flex-row', dragging && 'cursor-col-resize select-none')}>
        <section aria-label="Markdown 源码" className="flex min-h-0 min-w-0 flex-col bg-muted" style={vertical ? { height: `${split}%` } : { width: `${split}%` }}>
          <p className="border-b border-border px-6 py-2 text-xs tracking-wider text-muted-foreground uppercase">Markdown</p>
          <textarea value={text} onChange={e => setText(e.target.value)} aria-label="正文" spellCheck={false}
            className="min-h-0 flex-1 resize-none bg-transparent px-6 py-4 font-mono text-sm leading-relaxed outline-none" />
        </section>

        <div role="separator" tabIndex={0} aria-orientation={vertical ? 'horizontal' : 'vertical'} aria-valuemin={20} aria-valuemax={80} aria-valuenow={Math.round(split)} aria-label="拖动调整分屏比例，双击复位"
          onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setDragging(true) }} onPointerUp={() => setDragging(false)}
          onPointerMove={onMove} onDoubleClick={() => setSplit(50)} onKeyDown={onKey}
          className={cn('group relative z-10 flex shrink-0 touch-none items-center justify-center bg-border transition-colors hover:bg-primary focus-visible:bg-primary',
            vertical ? 'h-1.5 cursor-row-resize' : 'w-1.5 cursor-col-resize', dragging && 'bg-primary')}>
          <span className={cn('flex items-center justify-center rounded-full border border-border bg-background p-1 shadow-sm', vertical && 'rotate-90')}><GripVertical className="size-4 text-muted-foreground" aria-hidden /></span>
          <span className={cn('sr-num absolute rounded-md bg-foreground px-2 py-0.5 text-xs text-background opacity-0 transition-opacity group-hover:opacity-100', dragging && 'opacity-100', vertical ? 'left-4' : 'top-4')}>{Math.round(split)}%</span>
        </div>

        <section aria-label="实时预览" className="flex min-h-0 min-w-0 flex-1 flex-col">
          <p className="flex items-center gap-1.5 border-b border-border px-6 py-2 text-xs tracking-wider text-muted-foreground uppercase"><Eye className="size-3.5" aria-hidden />Preview</p>
          <article className="min-h-0 flex-1 overflow-auto px-8 py-6 text-base">
            <div className="mx-auto max-w-2xl">{render(text)}</div>
          </article>
        </section>
      </div>
      <footer className="border-t border-border px-6 py-2 text-xs text-muted-foreground">拖动 / 方向键（Shift 加速）/ Home·End / 双击复位 · 范围 clamp(20%, 80%) · 窄屏 &lt;640px 建议改为上下堆叠</footer>
    </div>
  )
}
