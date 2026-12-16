import { useState } from 'react'
import { Disc3, RotateCcw } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'

const pads = ['底鼓', '军鼓', '踩镲', '拍手', '沙锤', '木鱼']
export default function Ripple() {
  const [duration, setDuration] = useState(600)
  const [beats, setBeats] = useState<number[]>([])
  const reduced = useReducedMotion()

  function strike(el: HTMLButtonElement, i: number, clientX?: number, clientY?: number) {
    const r = el.getBoundingClientRect()
    const x = clientX === undefined ? r.width / 2 : clientX - r.left
    const y = clientY === undefined ? r.height / 2 : clientY - r.top
    const radius = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y))
    const disk = el.firstElementChild as HTMLElement
    disk.getAnimations().forEach(a => a.cancel())
    disk.style.width = disk.style.height = `${radius * 2}px`
    disk.style.left = `${x - radius}px`
    disk.style.top = `${y - radius}px`
    disk.animate([{ transform: reduced ? 'scale(1)' : 'scale(0)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }],
      { duration: reduced ? 120 : duration, easing: 'cubic-bezier(.2,.7,.3,1)' })
    setBeats(list => [...list.slice(-15), i])
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-screen-2xl flex-col gap-6 bg-background px-4 pb-8 text-foreground sm:px-8 lg:gap-9 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading font-strong tracking-tight">
          <Disc3 className="size-6 text-primary" aria-hidden />节拍簿 / TAP DECK
        </div>
        <span className="font-mono text-sm text-muted-foreground">INTERACTION / 08</span>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl font-strong tracking-tight sm:text-4xl">敲出十六拍</h1>
          <p className="mt-2 leading-relaxed text-muted-foreground">点击不同位置观察波纹如何抵达最远角。键盘按空格或回车从中心触发。</p>
        </div>
        <label className="grid w-full gap-2 text-sm sm:w-60">
          <span className="flex justify-between gap-4">扩散时长<span className="font-mono text-primary">{duration} ms</span></span>
          <input type="range" className="w-full cursor-pointer accent-primary" min={240} max={1200} step={60}
            value={duration} onChange={e => setDuration(e.currentTarget.valueAsNumber)} />
        </label>
      </div>
      <div className="grid flex-1 grid-cols-2 gap-3 md:grid-cols-3">
        {pads.map((name, i) => <button key={name}
          className="relative flex min-h-36 flex-col items-start justify-between overflow-hidden rounded-xl border border-border bg-card p-5 hover:border-primary aria-pressed:bg-primary/10 sm:min-h-44"
          aria-pressed={beats.at(-1) === i}
          onPointerDown={e => { if (e.button === 0) strike(e.currentTarget, i, e.clientX, e.clientY) }}
          onClick={e => { if (!e.detail) strike(e.currentTarget, i) }}>
          <span aria-hidden className="pointer-events-none absolute rounded-full bg-primary/40 opacity-0" />
          <span className="relative font-mono text-primary">PAD / 0{i + 1}</span>
          <strong className="relative text-2xl">{name}</strong>
        </button>)}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5 text-sm">
        <span role="status">{beats.length ? '最近一拍 · ' + pads[beats.at(-1)!] : '等待敲击'}</span>
        <ol className="grid w-full grid-cols-8 gap-1 sm:w-auto sm:grid-cols-16" aria-label="最近十六拍">
          {Array.from({ length: 16 }, (_, i) => <li key={i} className={`grid h-10 place-items-center rounded-sm font-mono sm:w-7 ${beats[i] === undefined ? 'bg-muted' : 'bg-primary text-primary-foreground'}`}>
            {beats[i] !== undefined && beats[i] + 1}
          </li>)}
        </ol>
        <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => setBeats([])}><RotateCcw size={16} />清空节拍</button>
      </footer>
    </main>
  )
}
