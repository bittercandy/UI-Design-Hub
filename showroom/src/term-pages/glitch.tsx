import { useEffect, useState } from 'react'
import { Tv, Zap, Radio, RotateCcw } from 'lucide-react'
import { cn } from '../lib/cn'
import { useReducedMotion } from '../craft/kit'

const tapes = [
  ['SYNC', '垂直同步', '00:14:03', '帧顶有轻微撕裂，台标区域保持稳定。'],
  ['DROP', '磁带脱落', '01:08:17', '画面中段的色彩信号缺失，底部保留完整。'],
  ['WAVE', '磁轨偏移', '02:21:09', '水平轨迹向右漂移，边缘出现双重轮廓。']
]

export default function SignalArchive() {
  const [tape, setTape] = useState(0)
  const [burst, setBurst] = useState(0)
  const [duration, setDuration] = useState(420)
  const [enabled, setEnabled] = useState(true)
  const reduced = useReducedMotion()
  const [word, name, time, detail] = tapes[tape]
  const active = enabled && !reduced && burst > 0

  function trigger() {
    if (!reduced && enabled) setBurst(n => n + 1)
  }
  useEffect(() => {
    if (!burst) return
    const timer = window.setTimeout(() => setBurst(0), duration)
    return () => window.clearTimeout(timer)
  }, [burst, duration])

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Tv aria-hidden className="size-6 text-primary" />
          失真档案 / SIGNAL LOSS
        </div>
        <span className="font-mono text-sm text-muted-foreground">录像带修复室 · PAL / 25 fps</span>
      </header>

      <section className="flex flex-wrap items-center justify-between gap-4 py-7">
        <h1 className="text-3xl font-strong tracking-tight sm:text-5xl">信号诊断</h1>
        <button className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground" aria-pressed={enabled && !reduced} disabled={reduced}
          onClick={() => { setBurst(0); setEnabled(!enabled) }}>
          {reduced ? '系统已停用动效' : enabled ? '停用失真' : '启用失真'}
        </button>
      </section>
      <div className="grid flex-1 items-center gap-8 pb-8 lg:grid-cols-3">
        <section className="flex min-h-112 flex-col justify-between gap-8 overflow-hidden rounded-xl bg-foreground p-6 text-background lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-4 font-mono text-sm">
            <span className="flex flex-wrap items-center gap-3"><Radio size={16} />CH 0{tape + 1}</span>
            <span>TC {time}</span>
          </div>
          <div className="grid place-items-center">
            <h2
              data-text={word}
              aria-label={word}
              className={cn('c6-glitch font-mono text-6xl font-bold sm:text-8xl xl:text-9xl', active && 'c6-glitch-on')}
              onPointerEnter={trigger}
            >
              {word}
            </h2>
          </div>
          <div>
            <div aria-hidden className="grid h-14 grid-cols-6">
              {['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5', 'bg-chart-6'].map(tone => (
                <i key={tone} className={tone} />
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 mt-3 font-mono text-sm">
              <span>TEST CARD / VHS</span>
              <span>{active ? 'LOSS' : 'LOCK'}</span>
            </div>
          </div>
        </section>
        <section className="flex min-w-0 flex-col justify-center gap-6 py-8 lg:pl-8">
          <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">异常片段 / 0{tape + 1}</p>
          <h2 className="text-3xl">{name}</h2>
          <p>{detail}</p>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              故障持续时间
              <span className="font-mono tabular-nums text-primary">{duration} ms</span>
            </span>
            <input
              type="range"
              min={200}
              max={800}
              step={20}
              value={duration}
              onChange={event => setDuration(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
              disabled={!enabled }
            />
          </label>
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" onClick={trigger} disabled={!enabled || reduced}>
            <Zap size={18} />模拟一次干扰
          </button>
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" onClick={() => { setBurst(0); setDuration(420) }}>
            <RotateCcw size={16} />复位信号
          </button>
          <p className="text-sm leading-relaxed text-muted-foreground">悬停标题会短暂错位。对动态画面敏感时可停用失真。</p>
        </section>
      </div>
      <footer className="grid gap-3 border-t border-border py-6 sm:grid-cols-3">
        {tapes.map(([code, label, at], i) => (
          <button key={code} className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground" aria-pressed={tape === i}
            onClick={() => { setTape(i); setBurst(0) }}>
            <span>{label}</span>
            <span className="font-mono">{at}</span>
          </button>
        ))}
      </footer>
    </main>
  )
}
