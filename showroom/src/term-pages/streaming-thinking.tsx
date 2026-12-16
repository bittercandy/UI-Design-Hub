import { useEffect, useState } from 'react'
import { BookOpenText, ChevronDown, Play, Square } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'

const notes = ['09:00 场地交接，领取钥匙。', '09:30 志愿者到岗，摆好交换台。', '10:00 开门，首场体验限 12 人。']
const steps = ['读取三条现场记录', '按时间核对交接顺序', '整理开门前的待办与人数限制']
const reply = '请在 09:00 到旧书仓领取钥匙，先确认入口和交换区可以通行。\n\n09:30 志愿者到岗后，摆好交换台，在体验区准备 12 个座位。\n\n10:00 开门迎客。首场体验满 12 人后，提醒后来的读者等候下一场。'
type Phase = 'idle' | 'thinking' | 'stream' | 'stopped' | 'done'

export default function StreamingThinking() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [ticks, setTicks] = useState(0)
  const [length, setLength] = useState(0)
  const [open, setOpen] = useState(true)
  const reduced = useReducedMotion()
  const running = phase === 'thinking' || phase === 'stream'

  useEffect(() => {
    if (phase === 'thinking') {
      const timer = window.setTimeout(() => {
        if (ticks >= 19) { setPhase('stream'); setOpen(false) }
        setTicks(ticks + 1)
      }, 100)
      return () => window.clearTimeout(timer)
    }
    if (phase === 'stream') {
      const timer = window.setTimeout(() => {
        const next = reduced ? reply.length : length + 1
        setLength(next)
        if (next >= reply.length) setPhase('done')
      }, 32)
      return () => window.clearTimeout(timer)
    }
  }, [phase, ticks, length, reduced])

  function start() {
    setTicks(0)
    setLength(0)
    setOpen(true)
    setPhase('thinking')
  }
  return (
    <main className="mx-auto flex min-h-full w-full max-w-screen-2xl flex-col gap-6 bg-background px-4 pb-8 text-foreground sm:px-8 lg:gap-9 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading font-strong tracking-tight">
          <BookOpenText className="size-6 text-primary" aria-hidden />现场笔记 / BRIEF
        </div>
        <span className="font-mono text-sm text-muted-foreground">本地模拟 · AGENT / 02</span>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl font-strong tracking-tight sm:text-4xl">开门前的十分钟简报</h1>
          <p className="mt-2 leading-relaxed text-muted-foreground">将三条现场记录整理成值班提醒。展开思考摘要可查看进度，停止后会保留已生成的文字。</p>
        </div>
        <span className="font-mono text-primary">{length} / {reply.length} 字符</span>
      </div>
      <div className="grid flex-1 items-stretch gap-5 lg:grid-cols-3">
        <aside className="flex min-w-0 flex-col gap-5 rounded-xl border border-border bg-card p-5 sm:p-7"><h2 className="text-xl font-strong">现场记录</h2>
          {notes.map(note => <p className="border-t border-border pt-4" key={note}>{note}</p>)}
        </aside>
        <section className="flex min-h-96 min-w-0 flex-col gap-6 lg:col-span-2">
          <p className="self-end rounded-xl bg-primary/10 px-5 py-3">给今天的值班同事写一份开场提醒。</p>
          <div className="rounded-lg bg-muted p-4">
            <button aria-expanded={open} className="flex w-full items-center gap-2 text-left" onClick={() => setOpen(!open)}>
              <ChevronDown size={18} className={open ? '' : '-rotate-90'} />
              <span>{phase === 'thinking' ? '思考中' : '思考摘要'}</span>
              <span className="ml-auto font-mono tabular-nums">{(ticks / 10).toFixed(1)} s</span>
            </button>
            {open && <ol className="mt-4 grid gap-2 border-l border-border pl-4 text-sm">
              {phase === 'idle' ? <li>等待开始整理</li> : steps.slice(0, 1 + Math.floor(ticks / 7)).map(s => <li key={s}>{s}</li>)}
            </ol>}
          </div>
          <article className="flex-1 text-lg leading-relaxed whitespace-pre-wrap" aria-busy={running}>
            {reply.slice(0, length)}
            {phase === 'stream' && <span aria-hidden className="ml-1 inline-block h-5 w-1 bg-primary align-middle" />}
          </article>
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5 text-sm">
            <span role="status">{({ idle: '等待生成', thinking: '正在整理', stream: '正在撰写', stopped: '已停止，内容已保留', done: '简报已生成' })[phase]}</span>
            {running ? <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => setPhase('stopped')}><Square size={16} />停止生成</button>
              : <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" onClick={start}><Play size={16} />{phase === 'idle' ? '开始生成' : '重新生成'}</button>}
          </div>
        </section>
      </div>
    </main>
  )
}
