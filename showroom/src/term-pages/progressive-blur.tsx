import { useRef, useState } from 'react'
import { BookOpen, ArrowUp, ArrowDown } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'

const notes = [
  ['05:12', '退潮', '天还没有亮透，浅滩已经露出一半。沿堤走过最后一盏路灯，听见水在石缝里一点点退开。'],
  ['05:48', '第一群', '七只反嘴鹬贴着水面飞来。它们落脚时几乎没有声音，只有倒影在同一刻断开。'],
  ['06:05', '水线', '望远镜里，一条细长的白线在缓慢移动。那是几十只小白鹭，排在鱼虾最密集的潮沟旁。'],
  ['06:33', '芦苇', '风忽然停了。上百根苇秆直立起来，一只震旦鸦雀从褐色的穗子间露出头。'],
  ['07:10', '北风', '风向旗转过半圈。滩上所有的鸟几乎同时抬头，看向北面的防波堤。'],
  ['07:46', '换班', '早班渡轮经过，浪花推开浅水里的碎冰。远处飞来第二群鹬，第一群已经在沙洲上休息。'],
  ['08:24', '涨潮', '滩涂的边界迅速向岸边收缩。水重新漫过木桩，只剩一排轻轻晃动的浮标。'],
  ['09:02', '归途', '合上记录册前又数了一次，最初的七只反嘴鹬还在。它们把长喙藏在肩羽下，背朝晨光。']
]

export default function FieldReader() {
  const [depth, setDepth] = useState(6)
  const [extent, setExtent] = useState(26)
  const [progress, setProgress] = useState(0)
  const scroll = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  function turn(direction: number) {
    const el = scroll.current
    if (el) el.scrollBy({ top: direction * el.clientHeight * 0.6, behavior: reduced ? 'instant' : 'smooth' })
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <BookOpen aria-hidden className="size-6 text-primary" />
          半岛手记 / FIELD NOTES
        </div>
        <span className="font-mono text-sm text-muted-foreground">第十二期 · 候鸟观察</span>
      </header>

      <div className="grid flex-1 items-center gap-8 py-8 lg:grid-cols-3">
        <section className="grid gap-6">
          <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">北纬 39° / 春季记录</p>
          <h1 className="text-3xl font-strong tracking-tight sm:text-5xl">潮间带的<br />四个小时</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">林禾 · 田野笔记 08 则</p>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              柔焦层数
              <span className="font-mono tabular-nums text-primary">{depth} 层</span>
            </span>
            <input
              type="range"
              min={0}
              max={6}
              step={1}
              value={depth}
              onChange={event => setDepth(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
            />
          </label>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              页尾柔焦范围
              <span className="font-mono tabular-nums text-primary">{extent}%</span>
            </span>
            <input
              type="range"
              min={10}
              max={45}
              step={1}
              value={extent}
              onChange={event => setExtent(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
            />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => turn(-1)} disabled={progress === 0}><ArrowUp size={16} />上翻</button>
            <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => turn(1)} disabled={progress === 100}><ArrowDown size={16} />下翻</button>
          </div>
        </section>
        <article className="relative min-w-0 rounded-xl border border-border bg-card lg:col-span-2">
          <div
            ref={scroll}
            tabIndex={0}
            aria-label="观察手记正文"
            className="h-128 overflow-y-auto overscroll-contain px-6 lg:px-12"
            onScroll={event => {
              const el = event.currentTarget
              const ratio = el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight)
              setProgress(Math.round(Math.max(0, Math.min(1, ratio)) * 100))
            }}
          >
            {notes.map(([time, title, body]) => (
              <section key={time} className="mx-auto max-w-2xl border-b border-border py-8">
                <p className="font-mono text-sm text-primary">{time}</p>
                <h2 className="my-4 text-2xl">{title}</h2>
                <p className="text-lg leading-loose">{body}</p>
              </section>
            ))}
            <div className="h-1/2" aria-hidden />
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0" style={{ height: `${extent}%` }} aria-hidden>
            {Array.from({ length: depth }, (_, i) => {
              const step = 100 / (depth + 1)
              const mask = `linear-gradient(transparent ${step * i}%, var(--foreground) ${step * (i + 1)}% ${step * (i + 2)}%, transparent ${step * (i + 3)}%)`
              const filter = `blur(${0.5 * 2 ** i}px)`
              const layer = {
                maskImage: mask,
                WebkitMaskImage: mask,
                backdropFilter: filter,
                WebkitBackdropFilter: filter
              }
              return <div key={i} className="absolute inset-0" style={layer} />
            })}
          </div>
        </article>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border py-5 text-sm">
        <span>卷一 / 海岸线</span>
        <progress className="w-1/2 accent-primary" aria-label="阅读进度" max={100} value={progress} />
        <span className="font-mono">{progress}%</span>
      </footer>
    </main>
  )
}
