import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { Check, ChevronDown, Copy } from 'lucide-react'
import './popular-ai-structured-output-card.css'

/** guess 说明这一项不是照抄原文，而是推算出来的。 */
export type Field = { key: string; label: string; value: string | number; guess?: string }
export const FIELDS: Field[] = [
  { key: 'train', label: '车次', value: 'N27' },
  { key: 'depart', label: '发车', value: '2026-12-28 21:40' },
  { key: 'from', label: '出发站', value: '澄江' },
  { key: 'arrive', label: '到达', value: '2026-12-29 07:20', guess: '原文只写了“次日”，日期是推算的' },
  { key: 'to', label: '到达站', value: '鹤川' },
  { key: 'berth', label: '铺位', value: '7 车 12 号下铺' },
  { key: 'fare', label: '票款', value: 318 }
]
/** 原文按来源切段：带 field 的片段就是对应字段的出处。 */
export const SOURCE: { text: string; field?: string }[] = [
  { text: '【鹤川铁路】您已购 ' }, { text: '12 月 28 日', field: 'depart' }, { text: ' 的 ' }, { text: 'N27', field: 'train' },
  { text: ' 次夜车，' }, { text: '7 车 12 号下铺', field: 'berth' }, { text: '。' }, { text: '21:40', field: 'depart' }, { text: ' 由' },
  { text: '澄江', field: 'from' }, { text: '开出，' }, { text: '次日 07:20', field: 'arrive' }, { text: ' 到' }, { text: '鹤川', field: 'to' },
  { text: '，票款 ' }, { text: '318 元', field: 'fare' }, { text: '。凭证件检票上车。' }
]

export type ViewId = 'summary' | 'table' | 'json'
export const VIEWS: { id: ViewId; label: string }[] = [{ id: 'summary', label: '摘要' }, { id: 'table', label: '表格' }, { id: 'json', label: 'JSON' }]
const SUMMARY = '12 月 28 日晚上 21:40，从澄江坐 N27 次夜车去鹤川，睡 7 车 12 号下铺，第二天早上 07:20 到。票款 318 元，已经付过。'

/** 整份复制的内容与眼前的视图一致；表格用制表符分隔，可直接贴进电子表格。 */
export function serialize(view: ViewId) {
  if (view === 'summary') return SUMMARY
  if (view === 'table') return FIELDS.map(({ label, value }) => `${label}\t${value}`).join('\n')
  return JSON.stringify(Object.fromEntries(FIELDS.map(({ key, value }) => [key, value])), null, 2)
}

export function roamView(key: string, from: number, count: number) {
  if (key === 'ArrowRight') return (from + 1) % count
  if (key === 'ArrowLeft') return (from - 1 + count) % count
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return null
}

export type CopyState = { id: string; ok: boolean } | null
export const copyNote = (copy: CopyState) => {
  if (!copy) return ''
  const name = FIELDS.find(({ key }) => key === copy.id)?.label ?? VIEWS.find(({ id }) => id === copy.id)!.label
  return copy.ok ? `已复制${name}` : `没能复制${name}，请选中文字手动复制`
}

const FOCUS = 'cursor-pointer outline-ring focus-visible:outline-2'

export function PopularAiStructuredOutputCardDemo({ initialView = 'table', initialOpen = true, initialCopy = null }: { initialView?: ViewId; initialOpen?: boolean; initialCopy?: CopyState }) {
  const uid = useId()
  const [view, setView] = useState(initialView)
  const [open, setOpen] = useState(initialOpen)
  const [copy, setCopy] = useState(initialCopy)
  // 指向或聚焦某个字段时，原文里的出处同步点亮
  const [traced, setTraced] = useState<string | null>(null)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const current = VIEWS.findIndex(({ id }) => id === view)

  async function write(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopy({ id, ok: true })
    } catch {
      setCopy({ id, ok: false })
    }
  }
  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const target = roamView(event.key, current, VIEWS.length)
    if (target === null) return
    event.preventDefault()
    setView(VIEWS[target].id)
    tabs.current[target]!.focus()
  }
  const copyIcon = (id: string) => copy?.id === id && copy.ok
    ? <Check aria-hidden className="pso-done size-icon" />
    : <Copy aria-hidden className="size-icon" />
  const trace = (key: string) => ({
    onPointerEnter: () => setTraced(key),
    onPointerLeave: () => setTraced(null),
    onFocus: () => setTraced(key),
    onBlur: () => setTraced(null)
  })
  const copyButton = ({ key, label, value }: Field) => (
    <button type="button" aria-label={`复制${label}`} onClick={() => write(key, String(value))} className={`grid size-touch shrink-0 place-items-center rounded-md -outline-offset-2 hover:bg-accent hover:text-accent-foreground ${FOCUS}`}>{copyIcon(key)}</button>
  )

  return (
    <section aria-label="从短信整理出的行程" className="grid grid-cols-1 rounded-lg border border-border bg-card text-card-foreground">
      <p className="p-5 text-sm">
        {SOURCE.map(({ text, field }, i) => field
          ? <mark key={i} data-traced={field === traced} className={`border-b-2 border-primary ${field === traced ? 'bg-primary text-primary-foreground' : 'bg-card text-card-foreground'}`}>{text}</mark>
          : <span key={i}>{text}</span>)}
      </p>
      <div className="border-t border-border">
        <button type="button" aria-expanded={open} aria-controls={`${uid}-result`} onClick={() => setOpen(!open)} className={`flex min-h-touch w-full items-center justify-between gap-3 px-5 py-3 text-start -outline-offset-2 ${FOCUS}`}>
          <span><span className="block font-heading text-lg">整理出 {FIELDS.length} 项行程信息</span><span className="block text-sm">{FIELDS.filter(({ guess }) => guess).length} 项是推算的，用之前看一眼</span></span>
          <ChevronDown aria-hidden className="pso-chevron size-5 shrink-0" />
        </button>
      </div>
      <div id={`${uid}-result`} hidden={!open} className="px-5 pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="tablist" aria-label="查看方式" onKeyDown={onKeyDown} className="flex gap-1 rounded-md bg-muted p-1 text-foreground">
            {VIEWS.map(({ id, label }, i) => (
              <button
                key={id}
                ref={node => { tabs.current[i] = node }}
                type="button"
                role="tab"
                id={`${uid}-tab-${id}`}
                aria-selected={id === view}
                aria-controls={`${uid}-panel`}
                tabIndex={id === view ? 0 : -1}
                onClick={() => setView(id)}
                className={`min-h-touch rounded-sm px-4 text-sm outline-offset-2 ${FOCUS} ${id === view ? 'bg-card font-strong text-card-foreground shadow-sm' : ''}`}
              >{label}</button>
            ))}
          </div>
          <button type="button" onClick={() => write(view, serialize(view))} className={`inline-flex min-h-touch items-center gap-2 rounded-md border border-input bg-card px-3 text-sm outline-offset-2 hover:bg-accent hover:text-accent-foreground ${FOCUS}`}>{copyIcon(view)}复制{VIEWS[current].label}</button>
        </div>
        <div role="tabpanel" id={`${uid}-panel`} aria-labelledby={`${uid}-tab-${view}`} className="pso-panel pt-3">
          <div key={view} className="pso-view">
            {view === 'summary' && <p className="pt-2 text-lg">{SUMMARY}</p>}
            {view === 'table' && (
              <dl>
                {FIELDS.map(field => (
                  <div key={field.key} {...trace(field.key)} className="flex items-center gap-3 border-b border-border">
                    <dt className="w-16 shrink-0 text-sm">{field.label}</dt>
                    <dd className="flex min-w-0 flex-1 items-center justify-between gap-2">
                      <span><span className="font-strong">{field.value}{field.key === 'fare' && ' 元'}</span>{field.guess && <span className="block text-xs">{field.guess}</span>}</span>
                      {copyButton(field)}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {view === 'json' && (
              <div className="rounded-md bg-muted py-2 ps-4 font-mono text-sm text-foreground">
                <p>{'{'}</p>
                {FIELDS.map((field, i) => (
                  <div key={field.key} {...trace(field.key)} className="flex items-center justify-between gap-2">
                    <code className="min-w-0 break-words ps-4">{JSON.stringify(field.key)}: <span className="font-strong">{JSON.stringify(field.value)}</span>{i < FIELDS.length - 1 && ','}</code>
                    {copyButton(field)}
                  </div>
                ))}
                <p>{'}'}</p>
              </div>
            )}
          </div>
        </div>
        <p role="status" className="min-h-6 text-sm">{copyNote(copy)}</p>
      </div>
    </section>
  )
}
