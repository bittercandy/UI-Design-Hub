import { useEffect, useId, useRef, useState, type MouseEvent } from 'react'
import { Check, X } from 'lucide-react'

type Segment = { text: string; kind?: 'ins' | 'del' }
type Revision = { label: string; author: string; segments: Segment[] }

const REVISIONS: Revision[] = [
  { label: '初稿', author: '林知夏，3 月 4 日', segments: [{ text: '老城的早市六点开张，卖豆腐的陈师傅总是第一个到。' }] },
  { label: '二稿', author: '周牧，3 月 6 日', segments: [
    { text: '老城的早市' }, { text: '六点', kind: 'del' }, { text: '天没亮就', kind: 'ins' }, { text: '开张，卖豆腐的陈师傅总是第一个到。' }
  ] },
  { label: '定稿', author: '林知夏，3 月 9 日', segments: [
    { text: '老城的早市天没亮就开张，' }, { text: '卖豆腐的陈师傅总是第一个到', kind: 'del' }, { text: '第一盏灯总是陈师傅的豆腐摊', kind: 'ins' }, { text: '。' }
  ] }
]
const PROMISES = ['断网也能写，联网后自动同步', '每一版保留 365 天', '随时导出 Word、PDF 和 Markdown']

/** 去掉删除线内容后的正文，即该版本真正的文字 */
export const revisionText = (r: Revision) => r.segments.filter(s => s.kind !== 'del').map(s => s.text).join('')

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function HeroCta({ defaultRevision = REVISIONS.length - 1, defaultPanel = 'revisions' }: {
  defaultRevision?: number
  defaultPanel?: 'revisions' | 'draft'
}) {
  const id = useId()
  const [panel, setPanel] = useState(defaultPanel)
  const [index, setIndex] = useState(defaultRevision)
  const [draft, setDraft] = useState('')
  const slider = useRef<HTMLInputElement>(null)
  const editor = useRef<HTMLTextAreaElement>(null)
  const wantsFocus = useRef(false)
  const revision = REVISIONS[index]

  useEffect(() => {
    if (!wantsFocus.current) return
    wantsFocus.current = false
    ;(panel === 'draft' ? editor : slider).current?.focus()
  }, [panel])

  // 链接指向右侧面板；拦截默认跳转只为避免改写宿主页面的 hash
  const open = (next: 'revisions' | 'draft') => (e: MouseEvent) => {
    e.preventDefault()
    if (panel === next) (next === 'draft' ? editor : slider).current?.focus()
    else { wantsFocus.current = true; setPanel(next) }
  }

  return (
    <header className="@container bg-background text-foreground">
      <div className="grid items-center gap-x-12 gap-y-8 px-5 py-10 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] @4xl:px-10 @4xl:py-16">
        <div>
          <h1 className="text-3xl text-balance @4xl:text-4xl" style={HEADING}>写过的每一稿，都找得回来</h1>
          <p className="mt-4 max-w-md text-lg text-pretty text-muted-foreground">
            稿库替编辑部保管文稿的全部版本。谁改了哪一句、什么时候改的，拖一下就能看到。
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href={`#${id}-panel`} onClick={open('draft')}
              className={`inline-flex h-control-lg items-center justify-center rounded-md bg-primary px-6 text-base font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
              新建文稿
            </a>
            <a href={`#${id}-panel`} onClick={open('revisions')}
              className={`inline-flex h-control-lg items-center justify-center rounded-md border border-input px-6 text-base font-strong transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
              查看历史版本
            </a>
          </div>
        </div>

        <div id={`${id}-panel`} style={{ boxShadow: 'var(--surface-shadow-md)' }}
          className="rounded-lg border-(length:--surface-border-width) border-border bg-card p-5 text-card-foreground @2xl:p-7">
          {panel === 'revisions' ? (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 className="text-lg" style={HEADING}>早市</h2>
                <p className="text-sm text-muted-foreground">{revision.author}</p>
              </div>
              <p className="mt-4 min-h-32 text-xl leading-loose" aria-live="polite">
                {revision.segments.map(s => s.kind === 'del'
                  ? <del key={s.text} className="text-muted-foreground">{s.text}</del>
                  : s.kind === 'ins'
                    ? <ins key={s.text} className="font-strong decoration-primary decoration-2 underline-offset-4">{s.text}</ins>
                    : <span key={s.text}>{s.text}</span>)}
              </p>
              <label htmlFor={`${id}-range`} className="mt-4 block text-sm font-strong">拖动查看版本</label>
              <input ref={slider} id={`${id}-range`} type="range" min={0} max={REVISIONS.length - 1} step={1} value={index}
                aria-valuetext={`${revision.label}，${revision.author}`} onChange={e => setIndex(Number(e.target.value))}
                className={`mt-2 block w-full cursor-pointer accent-primary max-md:min-h-touch ${FOCUS}`} />
              <div aria-hidden className="mt-1 flex justify-between text-sm">
                {REVISIONS.map((r, i) => (
                  <span key={r.label} className={i === index ? 'font-strong' : 'text-muted-foreground'}>{r.label}</span>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-4">
                <label htmlFor={`${id}-draft`} className="text-lg" style={HEADING}>未命名文稿</label>
                <button type="button" onClick={() => { wantsFocus.current = true; setPanel('revisions') }}
                  className={`inline-flex size-control-md items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground max-md:min-h-touch max-md:min-w-touch ${FOCUS}`}>
                  <X aria-hidden className="size-icon" /><span className="sr-only">关闭新文稿</span>
                </button>
              </div>
              <textarea ref={editor} id={`${id}-draft`} value={draft} onChange={e => setDraft(e.target.value)} rows={5}
                placeholder="从第一句开始写"
                className={`mt-3 block w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-base text-foreground placeholder:text-muted-foreground ${FOCUS}`} />
              <p className="mt-3 text-sm text-muted-foreground" aria-live="polite">
                {draft.trim() ? `已写 ${draft.replace(/\s/g, '').length} 字` : '还没有内容'}
              </p>
            </>
          )}
        </div>

        <ul className="flex flex-col gap-x-8 gap-y-2 border-t border-border pt-5 text-sm text-muted-foreground @2xl:flex-row @2xl:flex-wrap @4xl:col-span-2">
          {PROMISES.map(text => (
            <li key={text} className="flex items-center gap-2"><Check aria-hidden className="size-icon shrink-0 text-primary" />{text}</li>
          ))}
        </ul>
      </div>
    </header>
  )
}
