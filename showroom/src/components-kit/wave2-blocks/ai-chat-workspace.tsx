import { useEffect, useId, useReducer, useRef, type FormEvent } from 'react'
import { ArrowUp, BookOpenText, Square } from 'lucide-react'

const REPLY_MS = 900

export type Source = { id: string; title: string; author: string; before: string; quote: string; after: string }
type Part = { text: string; cite?: string }
export type ChatMessage = { id: number; role: 'user' | 'assistant'; parts: Part[] }

export const SOURCES: Source[] = [
  { id: 'market', title: '早市人物稿', author: '周牧，三稿', before: '陈师傅把第一板豆腐抬上案子的时候，', quote: '街对面的钟楼刚敲过四点', after: '。他说这个钟点出摊，已经二十六年了。' },
  { id: 'survey', title: '老城改造采访提纲', author: '周牧，12 月 25 日', before: '社区登记显示，', quote: '早市现有摊位 74 个，比改造前少了 31 个', after: '。减少的摊位里，熟食摊占了一半以上。' },
  { id: 'letter', title: '读者来信选编', author: '许禾，12 月 22 日', before: '第 17 封来信写道：', quote: '“搬走以后，我还是每周坐四站车回来买豆腐”', after: '。来信人在老城住了三十八年。' }
]
export const PROMPTS: { text: string; reply: Part[] }[] = [
  { text: '早市现在还有多少摊位？', reply: [{ text: '早市现在有 74 个摊位，比改造前少了 31 个。', cite: 'survey' }, { text: '减少的多半是熟食摊。', cite: 'survey' }] },
  { text: '给人物稿找一个开头', reply: [{ text: '可以从凌晨四点的钟声写起，陈师傅正好在这时抬出第一板豆腐。', cite: 'market' }, { text: '接着用他出摊二十六年这个细节带出人物。', cite: 'market' }] },
  { text: '有没有读者提到早市？', reply: [{ text: '有。一位搬走的老住户每周坐四站车回来买豆腐。', cite: 'letter' }, { text: '常去的可能就是陈师傅的摊子，发稿前需要向本人核实。', cite: 'market' }] }
]
const FALLBACK: Part[] = [{ text: '演示环境只准备了下面三个问题的回答。接入接口后，这里显示生成的内容。' }]

export type ChatState = {
  messages: ChatMessage[]
  text: string
  /** 等待回答的问题 */
  pending: string | null
  panelOpen: boolean
  source: string | null
  /** 每次点开引用递增，用来把焦点送到引用面板 */
  cited: number
}
export type ChatAction =
  | { type: 'input' | 'send' | 'cite' | 'source'; value: string }
  | { type: 'reply' | 'stop' | 'toggle-panel' }

export const replyFor = (question: string) => PROMPTS.find(p => p.text === question)?.reply ?? FALLBACK
/** 最近一条带引用的回答用到的来源，按出现顺序去重 */
export function citedSources(messages: ChatMessage[]) {
  const last = messages.findLast(m => m.parts.some(p => p.cite))
  return [...new Set(last?.parts.flatMap(p => p.cite ?? []))].map(id => SOURCES.find(s => s.id === id)!)
}
const sourceNumber = (id: string) => SOURCES.findIndex(s => s.id === id) + 1

export function chatReducer(s: ChatState, a: ChatAction): ChatState {
  switch (a.type) {
    case 'input': return { ...s, text: a.value }
    case 'send': {
      const question = a.value.trim()
      if (!question || s.pending !== null) return s
      // 点示例问题时保留输入框里没写完的草稿
      const text = a.value === s.text ? '' : s.text
      return { ...s, text, pending: question, messages: [...s.messages, { id: s.messages.length, role: 'user', parts: [{ text: question }] }] }
    }
    case 'reply': {
      if (s.pending === null) return s
      const messages: ChatMessage[] = [...s.messages, { id: s.messages.length, role: 'assistant', parts: replyFor(s.pending) }]
      return { ...s, messages, pending: null, source: citedSources(messages)[0]?.id ?? null }
    }
    case 'stop': return { ...s, pending: null }
    case 'cite': return { ...s, source: a.value, panelOpen: true, cited: s.cited + 1 }
    case 'source': return { ...s, source: a.value }
    case 'toggle-panel': return { ...s, panelOpen: !s.panelOpen }
  }
}

const emptyChat: ChatState = { messages: [], text: '', pending: null, panelOpen: true, source: null, cited: 0 }
export const initialChat = chatReducer(chatReducer(emptyChat, { type: 'send', value: PROMPTS[2].text }), { type: 'reply' })

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const BUTTON = `inline-flex h-control-md shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md px-4 text-sm font-strong transition-colors motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function AiChatWorkspace({ defaultState = initialChat }: { defaultState?: ChatState }) {
  const id = useId()
  const [s, dispatch] = useReducer(chatReducer, defaultState)
  const log = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLElement>(null)
  const busy = s.pending !== null
  const ready = s.text.trim().length > 0
  const sources = citedSources(s.messages)
  // 点开较早回答里的引用时，把它也列进面板
  const listed = SOURCES.filter(x => x.id === s.source || sources.includes(x))
  const current = SOURCES.find(x => x.id === s.source)

  // 演示用的本地回答；接入真实接口时替换这一段
  useEffect(() => {
    if (s.pending === null) return
    const timer = setTimeout(() => dispatch({ type: 'reply' }), REPLY_MS)
    return () => clearTimeout(timer)
  }, [s.pending])
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight }, [s.messages, s.pending])
  useEffect(() => { if (s.cited > 0) panel.current?.focus() }, [s.cited])

  const submit = (e: FormEvent) => { e.preventDefault(); dispatch(busy ? { type: 'stop' } : { type: 'send', value: s.text }) }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
        <h2 id={`${id}-title`} className="text-xl" style={HEADING}>问问稿库</h2>
        <button type="button" aria-expanded={s.panelOpen} aria-controls={`${id}-panel`} onClick={() => dispatch({ type: 'toggle-panel' })}
          className={`border border-input hover:bg-accent hover:text-accent-foreground ${BUTTON}`}>
          <BookOpenText aria-hidden className="size-icon" />{s.panelOpen ? '收起引用' : '查看引用'}
        </button>
      </header>

      <div className="flex flex-col @3xl:flex-row">
        <div className="flex min-w-0 flex-1 flex-col">
          <div ref={log} role="log" aria-label="对话记录" tabIndex={0} className={`relative flex h-96 flex-col gap-5 overflow-y-auto px-5 py-6 ${FOCUS}`}>
            {s.messages.length === 0 && <p className="m-auto max-w-sm text-center text-muted-foreground">从你的稿子里找答案，每句话都标出处。选一个问题开始，或者自己写。</p>}
            {s.messages.map(m => (
              <div key={m.id} className={m.role === 'user' ? 'max-w-md self-end rounded-lg bg-secondary px-4 py-3 text-secondary-foreground' : 'max-w-prose'}>
                <span className="sr-only">{m.role === 'user' ? '你：' : '助手：'}</span>
                {m.parts.map((p, i) => (
                  <span key={i} className="break-words whitespace-pre-wrap">
                    {p.text}
                    {p.cite && (
                      <button type="button" aria-pressed={s.panelOpen && s.source === p.cite} onClick={() => dispatch({ type: 'cite', value: p.cite! })}
                        className={`relative mx-1 inline-flex h-6 min-w-6 cursor-pointer items-center justify-center rounded-sm border border-input px-1 font-numeric text-sm tabular-nums after:absolute after:-inset-2 hover:bg-accent hover:text-accent-foreground aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground ${FOCUS}`}>
                        <span className="sr-only">查看引用 </span>{sourceNumber(p.cite)}
                      </button>
                    )}
                  </span>
                ))}
              </div>
            ))}
            {busy && <p className="text-muted-foreground">正在翻稿子…</p>}
          </div>

          <div className="border-t border-border px-5 py-4">
            <div role="group" aria-label="示例问题" className="flex flex-wrap gap-2">
              {PROMPTS.map(p => (
                <button key={p.text} type="button" aria-disabled={busy} onClick={() => dispatch({ type: 'send', value: p.text })}
                  className={`inline-flex min-h-8 cursor-pointer items-center rounded-md border border-input px-3 py-1 text-left text-sm transition-colors not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-accent-foreground aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
                  {p.text}
                </button>
              ))}
            </div>
            <form onSubmit={submit} className="mt-3 flex gap-2">
              <label htmlFor={`${id}-text`} className="sr-only">问题</label>
              <input id={`${id}-text`} name="question" type="text" autoComplete="off" value={s.text} onChange={e => dispatch({ type: 'input', value: e.target.value })} placeholder="问稿子里的人、数字或原话"
                className={`h-control-md w-full min-w-0 rounded-md border border-input bg-background px-3 text-base text-foreground placeholder:text-muted-foreground max-md:min-h-touch ${FOCUS}`} />
              <button type="submit" aria-disabled={!busy && !ready}
                className={`bg-primary text-primary-foreground not-aria-disabled:hover:bg-primary/88 aria-disabled:cursor-not-allowed aria-disabled:bg-muted aria-disabled:text-muted-foreground ${BUTTON}`}>
                {busy ? <Square aria-hidden className="size-4 fill-current" /> : <ArrowUp aria-hidden className="size-icon" />}{busy ? '停止' : '发送'}
              </button>
            </form>
          </div>
        </div>

        <section ref={panel} id={`${id}-panel`} hidden={!s.panelOpen} tabIndex={-1} aria-label="引用来源"
          className={`border-t border-border bg-surface-sunken px-5 py-6 @3xl:w-80 @3xl:shrink-0 @3xl:border-t-0 @3xl:border-l ${FOCUS}`}>
          <h3 className="text-lg" style={HEADING}>引用来源</h3>
          {listed.length === 0 && <p className="mt-2 text-sm text-muted-foreground">回答里用到的稿子会列在这里。</p>}
          <ul className="mt-3 flex flex-col gap-1">
            {listed.map(x => (
              <li key={x.id}>
                <button type="button" aria-pressed={s.source === x.id} onClick={() => dispatch({ type: 'source', value: x.id })}
                  className={`flex w-full cursor-pointer items-baseline gap-3 rounded-md px-3 py-2 text-left aria-pressed:bg-card aria-pressed:text-card-foreground not-aria-pressed:hover:bg-accent not-aria-pressed:hover:text-accent-foreground max-md:min-h-touch ${FOCUS}`}>
                  <span className="font-numeric text-sm tabular-nums">{sourceNumber(x.id)}</span>
                  <span className="min-w-0"><span className="block font-strong">{x.title}</span><span className="block text-sm text-muted-foreground">{x.author}</span></span>
                </button>
              </li>
            ))}
          </ul>
          {current && (
            <blockquote aria-label={`《${current.title}》原文`} className="mt-4 border-l-2 border-primary pl-4 leading-relaxed" data-source={current.id}>
              {current.before}<mark className="bg-primary px-0.5 text-primary-foreground">{current.quote}</mark>{current.after}
            </blockquote>
          )}
        </section>
      </div>
    </section>
  )
}
