import { useRef, useState, type UIEvent } from 'react'
import { CloudRain, Ruler } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 滚动叙事 · Scrollytelling —— 「数据新闻 · 雨城十年」：文字分步滚入，左侧图表随步骤切换状态
const YEARS = Array.from({ length: 10 }, (_, i) => 2016 + i)
const METRICS = [
  { name: '年降水量', unit: 'mm', data: [1380, 1245, 1502, 1318, 1890, 1410, 1205, 1560, 1630, 1720], max: 2000 },
  { name: '入梅提前天数', unit: '天', data: [0, 2, 3, 1, 8, 5, 4, 9, 11, 12], max: 14 },
  { name: '暴雨日', unit: '天', data: [3, 2, 4, 3, 9, 4, 2, 6, 7, 8], max: 10 }
]
const STEPS: { metric: number; hl: number[]; kicker: string; text: string; line?: boolean }[] = [
  { metric: 0, hl: [], kicker: '01', text: '过去十年，这座城市平均每年下 1,486 毫米雨——大约是北京的两倍半。' },
  { metric: 0, hl: [4], kicker: '02', text: '2020 年是个例外：全年 1,890 毫米，比十年均值多出 27%，梅雨季持续了 62 天。' },
  { metric: 1, hl: [7, 8, 9], kicker: '03', text: '比总量更明显的变化是时间：入梅一年比一年早，近三年平均提前了 10 天以上。' },
  { metric: 2, hl: [7, 8, 9], kicker: '04', text: '暴雨日也在增加。近三年平均每年 7 天，是十年前的两倍多。' },
  { metric: 2, hl: [], kicker: '05', text: '于是，排水管网的设计标准从“三年一遇”提高到了“五年一遇”。城市正在按新的十年重写自己。', line: true }
]

export default function ScrollytellingRain() {
  const reduced = useReducedMotion()
  const [step, setStep] = useState(0)
  const [ratio, setRatio] = useState(0.5)
  const [showLine, setShowLine] = useState(true)
  const box = useRef<HTMLDivElement>(null)
  const steps = useRef<(HTMLElement | null)[]>([])

  function onScroll(e: UIEvent<HTMLDivElement>) {
    const el = e.currentTarget
    const line = el.scrollTop + el.clientHeight * ratio
    let cur = 0
    steps.current.forEach((s, i) => { if (s && s.offsetTop <= line) cur = i })
    setStep(cur)
  }
  const jump = (i: number) => {
    const el = box.current, s = steps.current[i]
    if (el && s) el.scrollTo({ top: s.offsetTop - el.clientHeight * ratio + 4, behavior: reduced ? 'auto' : 'smooth' })
  }
  const S = STEPS[step], M = METRICS[S.metric]
  const ease = { transitionDuration: reduced ? '0ms' : '500ms', transitionTimingFunction: 'cubic-bezier(.2,.8,.2,1)' }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <CloudRain aria-hidden className="size-6 text-primary" />城市数据实验室
        </div>
        <span className="font-mono text-sm text-muted-foreground">滚动叙事 · Scrollytelling</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">数据新闻 · 2026 年 12 月</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">雨城十年：数字是怎么一步步讲故事的</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">右侧文字随滚动逐段进入；某一段越过画框中线，左侧图表就切换到对应状态。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="relative min-w-0">
          <div ref={box} onScroll={onScroll} tabIndex={0} aria-label="叙事正文，可滚动" className="relative h-svh max-h-160 overflow-y-auto rounded-xl border border-border bg-card">
            <div className="grid md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
              <figure className="sticky top-0 flex h-svh max-h-160 flex-col justify-center gap-4 p-6" aria-live="polite">
                <figcaption className="flex items-baseline justify-between gap-2">
                  <span className="text-lg font-strong">{M.name}</span>
                  <span className="font-mono text-sm text-muted-foreground">单位：{M.unit}</span>
                </figcaption>
                <div className="relative flex h-64 items-end gap-2 border-b border-border">
                  {S.line && (
                    <div className="absolute inset-x-0 border-t-2 border-dashed border-destructive transition-[bottom]" style={{ ...ease, bottom: '62%' }}>
                      <span className="absolute -top-6 right-0 text-xs text-destructive">新排水标准：五年一遇</span>
                    </div>
                  )}
                  {M.data.map((v, i) => (
                    <div key={i} className="flex h-full flex-1 flex-col justify-end">
                      <div
                        className={cn('w-full origin-bottom rounded-t-sm transition-[transform,background-color]', S.hl.includes(i) ? 'bg-destructive' : S.hl.length ? 'bg-muted' : 'bg-primary')}
                        style={{ ...ease, height: '100%', transform: `scaleY(${v / M.max})` }}
                      />
                    </div>
                  ))}
                </div>
                <div className="flex gap-2 font-mono text-xs text-muted-foreground">
                  {YEARS.map(y => <span key={y} className="flex-1 text-center">{String(y).slice(2)}</span>)}
                </div>
                <p className="text-sm text-muted-foreground">第 {step + 1} / {STEPS.length} 步</p>
              </figure>
              <div className="px-6 pt-40 pb-96">
                {STEPS.map((s, i) => (
                  <section key={s.kicker} ref={el => { steps.current[i] = el }} className="pb-56">
                    <div className={cn('rounded-xl border p-6 transition-opacity duration-300', step === i ? 'border-primary bg-background opacity-100' : 'border-border opacity-40')}>
                      <p className="font-mono text-sm text-primary">{s.kicker}</p>
                      <p className="mt-2 text-lg leading-relaxed">{s.text}</p>
                    </div>
                  </section>
                ))}
              </div>
            </div>
          </div>
          {showLine && (
            <div aria-hidden className="pointer-events-none absolute inset-x-0 border-t border-dashed border-warning" style={{ top: `${ratio * 100}%` }}>
              <span className="absolute right-2 -top-5 rounded bg-warning px-1.5 text-xs text-warning-foreground">激活线 {Math.round(ratio * 100)}%</span>
            </div>
          )}
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">激活线位置<span className="font-mono text-primary tabular-nums">{Math.round(ratio * 100)}% · H</span></span>
            <input type="range" min={0.2} max={0.8} step={0.05} value={ratio} onChange={e => setRatio(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" aria-pressed={showLine} onClick={() => setShowLine(!showLine)} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background"><Ruler aria-hidden className="size-4" />显示激活线</button>
          <div role="group" aria-label="跳到步骤" className="grid grid-cols-5 gap-1">
            {STEPS.map((s, i) => <button key={s.kicker} type="button" aria-current={step === i ? 'step' : undefined} onClick={() => jump(i)} className="rounded-md border border-border py-1.5 font-mono text-sm hover:bg-accent aria-[current=step]:bg-primary aria-[current=step]:text-primary-foreground">{s.kicker}</button>)}
          </div>
          <p className="mt-auto text-sm text-muted-foreground">忌用：需要反复对照查阅的数据报表——步骤绑定会妨碍自由浏览。{reduced && ' 已开启“减少动态效果”：图表直接切换状态。'}</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>激活：step.offsetTop ≤ scrollTop + H × {ratio.toFixed(2)}</span><span>图形 transition: 500ms cubic-bezier(.2,.8,.2,1)</span>
      </footer>
    </main>
  )
}
