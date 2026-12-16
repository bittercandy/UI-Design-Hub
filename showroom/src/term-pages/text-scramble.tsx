import { useEffect, useState } from 'react'
import { Terminal, ShieldCheck, RefreshCw, Check } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'

const builds = [
  ['CORE', '1.9.2', 'STABLE', '08:42', '内核包', '48.2 MB'],
  ['EDGE', '2.0.0', 'CANARY', '10:15', '预览包', '39.6 MB'],
  ['DOCS', '1.8.4', 'SIGNED', '11:20', '文档包', '12.4 MB']
]
const glyphs = '!?_+%=/[]*^'

export default function ReleaseConsole() {
  const [build, setBuild] = useState(0)
  const [speed, setSpeed] = useState(30)
  const [frame, setFrame] = useState(0)
  const [run, setRun] = useState(0)
  const reduced = useReducedMotion()
  const [code, version, word, time, kind, size] = builds[build]
  const finished = reduced || frame >= 44

  function replay(index: number) {
    setBuild(index)
    setFrame(0)
    setRun(n => n + 1)
  }
  useEffect(() => {
    if (finished) return
    const timer = window.setInterval(() => setFrame(n => n + 1), 1000 / speed)
    return () => window.clearInterval(timer)
  }, [finished, speed, run])

  // 固定初帧；每次重播更换各列的解码窗口。
  function decode(char: string, i: number) {
    const seed = (i * 17 + run * 11) % 31
    const start = seed % 12
    const end = start + 10 + seed % 23
    if (finished || frame >= end) return char
    if (frame < start) return '_'
    return glyphs[(seed + Math.floor(frame / 3) * 7) % glyphs.length]
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Terminal aria-hidden className="size-6 text-primary" />
          NORTH / RELEASE DESK
        </div>
        <span className="font-mono text-sm text-muted-foreground">离线演练 · 构建记录只读</span>
      </header>

      <section className="flex flex-wrap items-center justify-between gap-4 py-8">
        <h1 className="text-3xl font-strong tracking-tight sm:text-5xl">版本签发台</h1>
        <div role="group" aria-label="构建包" className="flex flex-wrap gap-1">
          {['CORE', 'EDGE', 'DOCS'].map((label, i) => (
            <button
              type="button"
              key={label}
              aria-pressed={build === i}
              onClick={() => replay(i)}
              className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {label}
            </button>
          ))}
        </div>
      </section>
      <div className="grid flex-1 gap-6 pb-8 lg:grid-cols-3">
        <section className="flex min-h-96 flex-col justify-between gap-8 rounded-lg bg-foreground p-6 font-mono text-background sm:p-10 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
            <span>{time} / {code} v{version}</span>
            <ShieldCheck />
          </div>
          <div>
            <p className="text-sm">release.status</p>
            <h2 className="mt-4 font-mono text-5xl font-strong sm:text-7xl xl:text-8xl" aria-label={word}
              onPointerEnter={() => { if (finished && !reduced) replay(build) }}>
              <span aria-hidden>{[...word].map(decode).join('')}</span>
            </h2>
          </div>
          <ol className="grid gap-3 text-sm">
            {['构建清单完整', '摘要比对一致', '签名记录已归档'].map((line, i) => (
              <li key={line} className="flex flex-wrap items-center gap-3">
                <Check size={15} />0{i + 1} / {line}
              </li>
            ))}
          </ol>
        </section>
        <section className="flex min-w-0 flex-col justify-center gap-6 py-8 lg:pl-8">
          <h2 className="text-xl">{kind} / {code}</h2>
          <dl className="grid gap-4">
            {[['通道', word], ['制品大小', size], ['版本', version]].map(([key, value]) => (
              <div key={key} className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-3">
                <dt className="text-sm leading-relaxed text-muted-foreground">{key}</dt>
                <dd className="font-mono">{value}</dd>
              </div>
            ))}
          </dl>
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              解码帧率
              <span className="font-mono tabular-nums text-primary">{speed} fps</span>
            </span>
            <input
              type="range"
              min={12}
              max={60}
              step={2}
              value={speed}
              onChange={event => setSpeed(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
              disabled={reduced}
            />
          </label>
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" disabled={reduced} onClick={() => replay(build)}>
            <RefreshCw size={18} />重播解码
          </button>
        </section>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border py-5 text-sm">
        <span>演示数据 · 不执行真实签发</span>
        <span className="font-mono">{finished ? 'READY' : 'DECODING'} / {finished ? 44 : frame} F</span>
      </footer>
    </main>
  )
}
