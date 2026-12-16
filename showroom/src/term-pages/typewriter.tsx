import { useEffect, useState } from 'react'
import { Mail, RotateCcw, FastForward, Pause, Play } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'

const letters = [
  ['京都', '阿初', '04.17', '窗外的樱花落了。\n列车经过小桥时，风把花瓣吹进了车厢。\n我把一片夹在书里，留给你。'],
  ['泉州', '林舟', '06.22', '屋檐下又挂起风铃。\n今天沿着西街走到尽头，买了一只白瓷杯。\n等你来，刚好泡茶。'],
  ['哈尔滨', '冬青', '12.08', '早晨推开门，台阶不见了。\n雪落了整整一夜。\n我在院子里踩出一条小路，通向信箱。']
]

export default function PostStation() {
  const reduced = useReducedMotion()
  const [letter, setLetter] = useState(0)
  const [delay, setDelay] = useState(68)
  const [paused, setPaused] = useState(false)
  const [count, setCount] = useState(0)
  const [city, author, date, body] = letters[letter]
  const done = reduced || count >= body.length

  function restart(index: number) {
    setLetter(index)
    setCount(0)
    setPaused(false)
  }

  useEffect(() => {
    if (done || paused) return
    const prev = body.charAt(count - 1)
    const beat = prev === '\n' ? 6 : /[，。]/.test(prev) ? 5 : 1 + Math.sin(count * 7) * 0.32
    const timer = window.setTimeout(() => setCount(n => n + 1), delay * beat)
    return () => window.clearTimeout(timer)
  }, [body, count, delay, done, paused])

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Mail aria-hidden className="size-6 text-primary" />
          未寄出的信 / POSTE RESTANTE
        </div>
        <span className="font-mono text-sm text-muted-foreground">车站邮局 · 来信选读</span>
      </header>

      <section className="flex flex-wrap items-center justify-between gap-4 py-8">
        <h1 className="text-3xl font-strong tracking-tight sm:text-5xl">见字如面</h1>
        <span className="font-mono text-sm uppercase tracking-widest text-muted-foreground">LETTER 0{letter + 1} / 03</span>
      </section>
      <div className="grid flex-1 items-center gap-8 pb-8 lg:grid-cols-3">
        <aside className="grid gap-5">
          <h2 className="font-mono text-sm uppercase tracking-widest text-muted-foreground">收件箱</h2>
          {letters.map(([from, sender, sent], i) => (
            <button
              key={from}
              className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              aria-pressed={letter === i}
              onClick={() => restart(i)}
            >
              <span>{from} / {sender}</span>
              <span className="font-mono">{sent}</span>
            </button>
          ))}
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              单字间隔
              <span className="font-mono tabular-nums text-primary">{delay} ms</span>
            </span>
            <input
              type="range"
              min={30}
              max={160}
              step={2}
              value={delay}
              onChange={event => setDelay(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
              disabled={reduced}
            />
          </label>
        </aside>
        <article className="rounded-lg border border-border bg-card p-6 font-mono shadow-sm sm:p-12 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
            <h2 className="text-xl">致远方的朋友</h2>
            <div className="-rotate-6 rounded-full border-2 border-primary p-4 text-center text-sm text-primary">
              {city}<br />{date}
            </div>
          </div>
          <div className="my-10 grid whitespace-pre-line text-xl leading-loose">
            <span className="invisible col-start-1 row-start-1" aria-hidden>{body}</span>
            <p aria-hidden className="col-start-1 row-start-1">
              {done ? body : body.slice(0, count)}
              {!done && <span className={paused ? 'text-primary' : 'c6-caret text-primary'}>▏</span>}
            </p>
            <p className="sr-only">{body}</p>
          </div>
          <p className="text-right">你的朋友，{author}</p>
        </article>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border py-5 text-sm">
        <span className="font-mono">{done ? '已读完' : paused ? '已暂停' : '正在打字'} / {done ? body.length : count} 字</span>
        <div className="flex flex-wrap items-center gap-3">
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" disabled={reduced} onClick={() => restart(letter)}>
            <RotateCcw size={16} />重播
          </button>
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" disabled={done} onClick={() => setPaused(!paused)}>
            {paused ? <Play size={16} /> : <Pause size={16} />}{paused ? '继续' : '暂停'}
          </button>
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" disabled={done} onClick={() => setCount(body.length)}>
            <FastForward size={16} />显示全文
          </button>
        </div>
      </footer>
    </main>
  )
}
