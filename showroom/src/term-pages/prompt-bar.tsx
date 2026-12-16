import { useRef, useState } from 'react'
import { ArrowUp, Feather, FileText, X } from 'lucide-react'

const starters = ['写一份招募公告', '整理开放日流程', '提炼活动亮点']
const actions = ['精简', '列清单', '更亲切', '拟标题']
const brief = ['周六上午十点，旧书仓开放。', '带一本读过的书来交换。', '现场有装帧体验和编辑问答。']

function draft(prompt: string, action: string) {
  const topic = prompt.replace(/[。！？]+$/, '')
  const lines = prompt.split(/[。；\n]/).map(s => s.trim()).filter(Boolean)
  const source = starters.includes(prompt) ? brief : lines.length ? lines : [prompt]
  switch (action) {
    case '精简': return source.map(line => line.split('，').at(-1)).join(' ').slice(0, 48)
    case '列清单': return source.map((s, i) => `${i + 1}. ${s}`).join('\n')
    case '更亲切': return `嗨，老朋友！${source.join(' ')} 期待与你碰面。`
    case '拟标题': return `${topic.slice(0, 18)}｜与一本旧书的新相遇`
    default: return `${topic}\n\n${brief.join('')}`
  }
}

export default function PromptBar() {
  const [text, setText] = useState('')
  const [intent, setIntent] = useState('')
  const [turns, setTurns] = useState<{ prompt: string; intent: string; answer: string }[]>([])
  const input = useRef<HTMLTextAreaElement>(null)
  const latest = turns.at(-1)
  function submit() {
    const prompt = text.trim()
    if (!prompt) return
    setTurns([...turns, { prompt, intent, answer: draft(prompt, intent) }])
    setText('')
    setIntent('')
    input.current?.focus()
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-screen-2xl flex-col gap-6 bg-background px-4 pb-8 text-foreground sm:px-8 lg:gap-9 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading font-strong tracking-tight">
          <Feather className="size-6 text-primary" aria-hidden />纸页 / 写作助理
        </div>
        <span className="font-mono text-sm text-muted-foreground">本地模拟 · AGENT / 01</span>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl font-strong tracking-tight sm:text-4xl">为旧书仓写一份邀请</h1>
          <p className="mt-2 leading-relaxed text-muted-foreground">从建议开始，或粘贴多句文案选择改写动作。所有示例都使用本页活动简报。</p>
        </div>
        <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => { setTurns([]); setText(''); setIntent('') }}>新建草稿</button>
      </div>
      <div className="grid flex-1 items-stretch gap-5 lg:grid-cols-3">
        <aside className="flex min-w-0 flex-col gap-5 rounded-xl border border-border bg-card p-5 sm:p-7">
          <h2 className="flex items-center gap-2 font-strong"><FileText size={19} />开放日简报</h2>
          {brief.map(line => <p className="border-t border-border pt-4" key={line}>{line}</p>)}
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50 mt-auto" onClick={() => { setText(brief.join('\n')); input.current?.focus() }}>将简报放入提示栏</button>
        </aside>
        <section className="flex min-w-0 flex-col gap-5 lg:col-span-2">
          <div className="flex min-h-56 flex-1 flex-col justify-center gap-4 rounded-xl bg-muted p-6 wrap-anywhere" aria-live="polite">
            {latest ? <>
              <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">草稿 {turns.length} · {latest.intent || '自由起草'}</p>
              <p className="text-sm text-muted-foreground">{latest.prompt}</p>
              <p className="text-lg leading-relaxed whitespace-pre-line">{latest.answer}</p>
              <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50 self-start" onClick={() => { setText(latest.answer); input.current?.focus() }}>继续改写</button>
            </> : <><Feather className="size-9 text-primary" /><h2 className="text-2xl font-strong">想让读者带走什么？</h2>
              <p>先选一个写作任务。输入文字后，这里可以预览新草稿。</p></>}
          </div>
          <div className="flex flex-wrap gap-2">
            {(text.trim() ? actions : starters).map(choice => <button key={choice}
              className="rounded-full border border-border px-3 py-1 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              aria-pressed={intent === choice} onClick={() => {
                if (text.trim()) setIntent(intent === choice ? '' : choice)
                else { setText(choice); setIntent('') }
                input.current?.focus()
              }}>{choice}</button>)}
          </div>
          <div className="rounded-xl border border-input bg-card p-4 shadow-sm focus-within:ring-2 focus-within:ring-ring">
            {intent && <button className="mb-2 inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-1 text-sm"
              onClick={() => setIntent('')} aria-label="移除改写意图">{intent}<X size={14} /></button>}
            <textarea ref={input} aria-label="提示词" rows={3} className="w-full resize-y bg-card outline-none"
              value={text} placeholder="描述你的写作任务…" onChange={e => setText(e.target.value)}
              onKeyDown={e => {
                if (e.nativeEvent.isComposing) return
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit() }
                if (e.key === 'Backspace' && !text) setIntent('')
              }} />
            <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm text-muted-foreground">Enter 发送 · Shift + Enter 换行</span>
              <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" disabled={!text.trim()} onClick={submit}>发送<ArrowUp size={16} /></button></div>
          </div>
        </section>
      </div>
    </main>
  )
}
