import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { ArrowUp, ChevronDown, Square } from 'lucide-react'

export const MAX_LENGTH = 500
const REPLY_MS = 1200
const PROMPTS = [
  { label: '总结要点', text: '把这篇稿子总结成三条要点，每条不超过 30 个字。' },
  { label: '改得更简洁', text: '删掉重复和空话，保留事实与引语，篇幅压到原来的一半。' },
  { label: '找出待核实的事实', text: '列出稿子里需要核实的人名、数字和日期，并注明出现在哪一段。' }
]
const MODELS = [
  { id: 'fast', name: '快速', note: '几秒内答完，适合改写短句' },
  { id: 'standard', name: '标准', note: '速度和质量均衡，适合日常编辑' },
  { id: 'deep', name: '深入', note: '回答较慢，适合核对长稿' }
] as const
export type ModelId = (typeof MODELS)[number]['id']
export type Message = { id: number; role: 'user' | 'assistant'; text: string }

/** 填入快捷提示词：空输入直接填入，已有内容则另起一行；重复点击不会重复追加 */
export function fillPrompt(current: string, prompt: string) {
  const base = current.trimEnd()
  if (!base) return prompt
  return base.split('\n').includes(prompt) ? current : `${base}\n${prompt}`
}
export const canSend = (text: string, busy: boolean) => !busy && text.trim().length > 0 && text.length <= MAX_LENGTH

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function AiComposer({ defaultText = '', defaultModel = 'standard', defaultMessages = [] }: {
  defaultText?: string
  defaultModel?: ModelId
  defaultMessages?: Message[]
}) {
  const id = useId()
  const [text, setText] = useState(defaultText)
  const [model, setModel] = useState<ModelId>(defaultModel)
  const [messages, setMessages] = useState(defaultMessages)
  const [pending, setPending] = useState<string | null>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const current = MODELS.find(m => m.id === model)!
  const busy = pending !== null
  const ready = canSend(text, busy)
  const over = text.length - MAX_LENGTH

  // 演示用的本地回复；接入真实接口时替换这一段
  useEffect(() => {
    if (pending === null) return
    const timer = setTimeout(() => {
      setMessages(list => [...list, { id: list.length, role: 'assistant', text: `这是“${pending}”模型的演示回复。接入接口后，这里显示生成的内容。` }])
      setPending(null)
    }, REPLY_MS)
    return () => clearTimeout(timer)
  }, [pending])

  const send = () => {
    if (!ready) return
    setMessages(list => [...list, { id: list.length, role: 'user', text: text.trim() }])
    setText('')
    setPending(current.name)
    input.current?.focus()
  }
  const onSubmit = (e: FormEvent) => { e.preventDefault(); if (busy) setPending(null); else send() }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.nativeEvent.isComposing) { e.preventDefault(); send() }
  }
  const pick = (prompt: string) => { setText(t => fillPrompt(t, prompt)); input.current?.focus() }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="mx-auto flex max-w-3xl flex-col px-5 py-10">
        <h2 id={`${id}-title`} className="text-2xl text-balance" style={HEADING}>想怎么改这篇稿子？</h2>

        <ol aria-label="对话" aria-live="polite" className="flex flex-col gap-4 not-empty:mt-6">
          {messages.map(m => (
            <li key={m.id} className={m.role === 'user' ? 'max-w-lg self-end rounded-lg bg-secondary px-4 py-3 text-secondary-foreground' : 'max-w-prose self-start'}>
              <span className="sr-only">{m.role === 'user' ? '你：' : '助手：'}</span>
              <span className="break-words whitespace-pre-wrap">{m.text}</span>
            </li>
          ))}
          {busy && <li className="text-muted-foreground">正在用“{pending}”模型回答…</li>}
        </ol>

        <form onSubmit={onSubmit} style={{ boxShadow: 'var(--surface-shadow-md)' }}
          className="mt-6 rounded-lg border border-input bg-card p-3 text-card-foreground has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:outline-offset-2 has-[textarea:focus-visible]:outline-ring">
          <label htmlFor={`${id}-text`} className="sr-only">消息</label>
          <textarea ref={input} id={`${id}-text`} name="message" rows={3} value={text} onChange={e => setText(e.target.value)} onKeyDown={onKeyDown}
            placeholder="说说要改哪里，或从下面选一条" aria-describedby={`${id}-help`} aria-invalid={over > 0}
            className="block max-h-64 min-h-20 w-full resize-none bg-transparent px-2 py-1 text-base text-foreground outline-none field-sizing-content placeholder:text-muted-foreground" />
          <div className="mt-2 flex items-center justify-between gap-3">
            <div className="relative">
              <label htmlFor={`${id}-model`} className="sr-only">模型</label>
              <select id={`${id}-model`} name="model" value={model} onChange={e => setModel(e.target.value as ModelId)} aria-describedby={`${id}-model-note`}
                className={`h-control-md cursor-pointer appearance-none rounded-md bg-card pr-8 pl-3 text-sm font-strong text-card-foreground hover:bg-accent hover:text-accent-foreground max-md:min-h-touch ${FOCUS}`}>
                {MODELS.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-2 size-4 -translate-y-1/2" />
            </div>
            <p id={`${id}-model-note`} className="mr-auto hidden text-sm text-muted-foreground @xl:block">{current.note}</p>
            <button type="submit" disabled={!busy && !ready}
              className={`inline-flex h-control-md shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
              {busy ? <Square aria-hidden className="size-4 fill-current" /> : <ArrowUp aria-hidden className="size-icon" />}
              {busy ? '停止' : '发送'}
            </button>
          </div>
        </form>

        <p id={`${id}-help`} className={`mt-2 px-2 text-sm ${over > 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
          {over > 0 ? `超出 ${over} 个字，删减后才能发送` : '回车换行，⌘ 或 Ctrl 加回车发送'}
        </p>
        <div role="group" aria-label="快捷提示词" className="mt-4 flex flex-wrap gap-2">
          {PROMPTS.map(p => (
            <button key={p.label} type="button" onClick={() => pick(p.text)}
              className={`inline-flex h-control-md cursor-pointer items-center rounded-full border border-input px-4 text-sm transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
              {p.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
