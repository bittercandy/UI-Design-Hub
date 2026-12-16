import { useState } from 'react'
import { Brain, Check, EyeOff, Trash2 } from 'lucide-react'

const initial = ['默认使用简体中文', '每周给一份阅读摘要', '优先推荐短篇小说']

export default function MemoryBoundary() {
  const [temporary, setTemporary] = useState(false)
  const [memories, setMemories] = useState(initial)
  const [text, setText] = useState('')
  const [messages, setMessages] = useState<string[]>([])
  const [notice, setNotice] = useState('仅在本页模拟记忆，刷新后恢复初始样本。')

  function send() {
    const request = text.trim()
    if (!request) return
    setMessages([...messages, request])
    if (!temporary && !memories.includes(request)) setMemories([...memories, request])
    setNotice(temporary ? '仅在当前对话中使用，未写入记忆。' : '偏好已记住，新对话可用。')
    setText('')
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-screen-2xl flex-col gap-6 bg-background px-4 pb-8 text-foreground sm:px-8 lg:gap-9 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading font-strong tracking-tight">
          <Brain className="size-6 text-primary" aria-hidden />阅读搭档 / 记忆边界
        </div>
        <span className="font-mono text-sm text-muted-foreground">本地模拟 · AGENT / 07</span>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl font-strong tracking-tight sm:text-4xl">哪些偏好会被记住？</h1>
          <p className="mt-2 leading-relaxed text-muted-foreground">输入一条阅读偏好，再开启新对话查看保留情况。每次切换模式都会清空当前对话。</p>
        </div>
        <button role="switch" aria-label="临时对话" aria-checked={temporary}
          className="inline-flex items-center gap-3 rounded-full border border-border px-4 py-2 aria-checked:border-primary"
          onClick={() => {
            setTemporary(!temporary)
            setMessages([])
            setNotice(temporary ? '已恢复偏好记忆。' : '已进入临时对话，不读取或写入偏好。')
          }}>
          临时对话
          <span className={`flex w-12 rounded-full p-1 ${temporary ? 'justify-end bg-primary' : 'justify-start bg-muted-foreground'}`}>
            <span className="size-4 rounded-full bg-background" />
          </span>
        </button>
      </div>
      <div className="grid flex-1 items-stretch gap-5 lg:grid-cols-3">
        <section className={`flex min-h-96 min-w-0 flex-col gap-5 rounded-xl border p-6 lg:col-span-2 ${temporary ? 'border-dashed border-primary' : 'border-border'}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-strong">{temporary ? <EyeOff /> : <Check />}{temporary ? '本次不留记忆' : '可跨对话使用'}</h2>
            <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => { setMessages([]); setNotice('已开启新对话，上一段消息已清空。') }}>新对话</button>
          </div>
          <div className="flex flex-1 flex-col gap-4 wrap-anywhere">
            <p className="self-start rounded-lg bg-muted p-4">{temporary ? '从空白开始。结束对话后，这里说过的偏好不会带到下一次。'
              : memories.length ? '当前可用偏好：' + memories.join('、') : '还没有保存偏好。'}</p>
            {messages.map((message, i) => <p key={i} className="self-end rounded-lg bg-primary/10 p-4">{message}</p>)}
          </div>
          <form className="flex flex-wrap gap-3" onSubmit={e => { e.preventDefault(); send() }}>
            <input aria-label="阅读偏好" className="w-full rounded-md border border-input bg-background p-3 text-foreground focus-visible:ring-2 focus-visible:ring-ring min-w-0 flex-1" placeholder="例如，每次推荐三本书" maxLength={80}
              value={text} onChange={e => setText(e.target.value)} />
            <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" disabled={!text.trim()}>{temporary ? '仅本次使用' : '记住偏好'}</button>
          </form>
        </section>
        <aside className="flex min-w-0 flex-col gap-5 rounded-xl border border-border bg-card p-5 sm:p-7">
          <h2 className="text-xl font-strong">已保存 · {memories.length}</h2>
          {temporary && <p className="text-sm">以下偏好在当前对话中停用。</p>}
          <ul className={temporary ? 'divide-y divide-border opacity-45' : 'divide-y divide-border'}>
            {memories.map(m => <li key={m} className="flex items-center justify-between gap-2 py-3">
              <span className="wrap-anywhere">{m}</span>
              <button disabled={temporary} className="grid size-10 shrink-0 place-items-center rounded-md hover:bg-destructive/10"
                aria-label={`删除偏好 ${m}`} onClick={() => {
                  setMemories(memories.filter(item => item !== m))
                  setNotice(`已删除偏好「${m}」`)
                }}><Trash2 size={17} /></button>
            </li>)}
          </ul>
          {!memories.length && <p>没有保存的偏好</p>}
        </aside>
      </div>
      <footer role="status" className="rounded-lg bg-muted p-4 text-sm wrap-anywhere">{notice}</footer>
    </main>
  )
}
