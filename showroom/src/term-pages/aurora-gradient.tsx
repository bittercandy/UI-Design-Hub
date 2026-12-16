import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowUp, Brain, FileText, Pause, Play, ShieldCheck, Sparkles, Zap } from 'lucide-react'
import { cn } from '../lib/cn'
import { usePointer, useRaf, useReducedMotion } from '../craft/kit'

// 极光渐变 · Aurora Gradient —— 「Lumen」AI 研究助手落地页：多层柔边色带缓慢漂移，并随指针视差错动
const BANDS = [
  { cls: 'fill-chart-3', rx: 70, ry: 26, x: 30, y: 26, period: 16, depth: 1 },
  { cls: 'fill-chart-4', rx: 60, ry: 22, x: 70, y: 36, period: 19, depth: 0.6 },
  { cls: 'fill-chart-2', rx: 76, ry: 18, x: 50, y: 14, period: 23, depth: 0.35 }
]
const INTENSITY = ['opacity-30', 'opacity-55', 'opacity-80', 'opacity-100']
const ANSWER = '根据你上传的 3 份报告：Q4 留存率提升主要来自新手引导改版（+6.2pt），其次是推送频控（+2.1pt）。建议下季度优先把引导改版推广到安卓端。'
const FEATURES = [
  { icon: Brain, title: '长上下文阅读', desc: '一次读完 400 页尽调材料并标注出处。' },
  { icon: Zap, title: '秒级回答', desc: '流式输出，首字延迟低于 300ms。' },
  { icon: ShieldCheck, title: '私有部署', desc: '数据不出你的 VPC，满足审计要求。' }
]

function Aurora({ speed, playing, parallax, intensity, pointer }: { speed: number; playing: boolean; parallax: boolean; intensity: number; pointer: { x: number; y: number } | null }) {
  const [t, setT] = useState(0)
  useRaf(dt => setT(v => v + (dt / 1000) * speed), playing)
  const px = parallax && pointer ? (pointer.x - 0.5) * 64 : 0
  const py = parallax && pointer ? (pointer.y - 0.5) * 32 : 0
  return (
    <svg aria-hidden className={cn('absolute inset-0 -z-10 size-full transition-opacity duration-700', INTENSITY[intensity])} viewBox="0 0 100 60" preserveAspectRatio="xMidYMid slice">
      <defs><filter id="aurora-veil" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" /></filter></defs>
      <g filter="url(#aurora-veil)" className="mix-blend-screen">
        {BANDS.map((b, i) => {
          const ph = (t / b.period) * Math.PI * 2
          return (
            <ellipse key={i} className={b.cls} rx={b.rx / 2} ry={b.ry / 2}
              cx={b.x + Math.sin(ph) * 10 + (px * b.depth) / 10} cy={b.y + Math.cos(ph * 0.7) * 5 + (py * b.depth) / 10}
              transform={`rotate(${-12 + Math.sin(ph) * 8} ${b.x} ${b.y})`} />
          )
        })}
      </g>
    </svg>
  )
}

export default function AuroraAiLanding() {
  const reduced = useReducedMotion()
  const hero = useRef<HTMLElement>(null)
  const pointer = usePointer(hero)
  const [speed, setSpeed] = useState(1)
  const [playing, setPlaying] = useState(true)
  const [parallax, setParallax] = useState(true)
  const [intensity, setIntensity] = useState(3)
  const [q, setQ] = useState('')
  const [out, setOut] = useState('')
  const [asking, setAsking] = useState(false)

  useEffect(() => {
    if (!asking) return
    const id = setInterval(() => setOut(o => {
      if (o.length >= ANSWER.length) { setAsking(false); return o }
      return ANSWER.slice(0, o.length + 3)
    }), 40)
    return () => clearInterval(id)
  }, [asking])
  const ask = (e: FormEvent) => { e.preventDefault(); if (!q.trim()) return; setOut(''); setAsking(true) }

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background text-foreground">
      <section ref={hero} className="relative isolate overflow-hidden bg-foreground text-background">
        <Aurora speed={speed} playing={playing && !reduced} parallax={parallax && !reduced} intensity={intensity} pointer={pointer} />
        <header className="flex items-center justify-between px-6 py-5 lg:px-12">
          <span className="flex items-center gap-2 text-lg font-strong"><Sparkles className="size-5" aria-hidden />Lumen</span>
          <nav className="hidden gap-8 text-sm opacity-70 md:flex"><span>产品</span><span>企业版</span><span>研究</span><span>定价</span></nav>
          <button type="button" className="rounded-full bg-background px-4 py-2 text-sm font-strong text-foreground">申请试用</button>
        </header>

        <div className="mx-auto max-w-4xl px-6 pt-24 pb-16 text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-background/25 px-3 py-1 text-sm opacity-80">Lumen 2 · 研究级推理模型</p>
          <h1 className="sr-h mt-6 text-5xl leading-tight lg:text-7xl">把整座资料库<br />变成一次对话</h1>
          <p className="mx-auto mt-6 max-w-xl text-lg opacity-75">上传报告、合同与会议纪要，Lumen 读完后用一段话告诉你真正重要的东西，并附上每一句的出处。</p>

          <form onSubmit={ask} className="mx-auto mt-10 flex max-w-2xl items-center gap-2 rounded-2xl border border-background/25 bg-background/10 p-2 backdrop-blur-xl">
            <FileText className="ml-2 size-5 shrink-0 opacity-60" aria-hidden />
            <input value={q} onChange={e => setQ(e.target.value)} aria-label="向 Lumen 提问" placeholder="Q4 留存率为什么提升了？" className="min-w-0 flex-1 bg-transparent px-2 py-2 text-base text-background outline-none placeholder:text-background/50" />
            <button type="submit" aria-label="发送" disabled={!q.trim() || asking} className="rounded-xl bg-background p-2.5 text-foreground disabled:opacity-40"><ArrowUp className="size-5" /></button>
          </form>
          {(out || asking) && (
            <p className="mx-auto mt-4 max-w-2xl rounded-2xl bg-background/10 p-5 text-left leading-relaxed backdrop-blur-xl" aria-live="polite">
              <Sparkles className="mr-2 inline size-4" aria-hidden />{out}{asking && <span className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 bg-background" />}
            </p>
          )}
        </div>

        <div className="mx-auto mb-12 flex max-w-4xl flex-wrap items-center justify-center gap-x-6 gap-y-3 rounded-2xl border border-background/20 bg-background/5 px-5 py-3 text-sm backdrop-blur-md max-lg:mx-6">
          <span className="font-strong">调参 · 极光</span>
          <button type="button" onClick={() => setPlaying(!playing)} aria-label={playing ? '暂停漂移' : '继续漂移'} className="rounded-full bg-background/15 p-1.5">{playing ? <Pause className="size-4" /> : <Play className="size-4" />}</button>
          <label className="flex items-center gap-2">速度<input type="range" min={0.25} max={3} step={0.25} value={speed} onChange={e => setSpeed(Number(e.target.value))} className="w-24 accent-background" /><span className="sr-num w-8">{speed}×</span></label>
          <label className="flex items-center gap-2">亮度<input type="range" min={0} max={3} value={intensity} onChange={e => setIntensity(Number(e.target.value))} className="w-20 accent-background" /></label>
          <button type="button" aria-pressed={parallax} onClick={() => setParallax(!parallax)} className={cn('rounded-full px-3 py-1', parallax ? 'bg-background text-foreground' : 'bg-background/15')}>指针视差</button>
          {reduced && <span className="opacity-70">已遵循“减少动态效果”，极光保持静止</span>}
        </div>
      </section>

      <section className="grid gap-6 px-6 py-16 md:grid-cols-3 lg:px-12">
        {FEATURES.map(({ icon: Icon, title, desc }) => (
          <article key={title} className="sr-card p-6">
            <Icon className="size-7 text-primary" aria-hidden />
            <h2 className="sr-h mt-4 text-xl">{title}</h2>
            <p className="mt-2 text-muted-foreground">{desc}</p>
          </article>
        ))}
      </section>
      <p className="px-6 pb-12 text-center text-sm text-muted-foreground lg:px-12">三层椭圆色带 16 / 19 / 23 秒周期漂移，视差 ≤ 64px；信息型后台不建议常驻此类动画。</p>
    </div>
  )
}
