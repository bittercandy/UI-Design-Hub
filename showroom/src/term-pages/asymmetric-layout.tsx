import { useState } from 'react'
import { ArrowRight, Building2, FlipHorizontal2, Ruler } from 'lucide-react'
import { cn } from '../lib/cn'

// 非对称布局 · Asymmetric Layout —— 《Concrete》建筑杂志专题：刻意让两侧体量失衡并错位排布，制造视觉重心
const RATIOS = [
  { label: '1 : 1', a: 1, b: 1, note: '对称 · 平静但缺少重心' },
  { label: '1.618 : 1', a: 1.618, b: 1, note: '黄金比 · 经典张力' },
  { label: '2 : 1', a: 2, b: 1, note: '主次分明 · 杂志常用' },
  { label: '3 : 1', a: 3, b: 1, note: '强烈失衡 · 海报感' }
]
const OFFSETS = [0, 24, 56, 96]
const STORIES = [
  { no: '02', title: '光的容器：安藤忠雄的三座小教堂', words: '4,200 字' },
  { no: '03', title: '被遗忘的粮仓如何变成社区图书馆', words: '3,600 字' },
  { no: '04', title: '东京 5 平米住宅里的收纳哲学', words: '2,800 字' }
]

function Facade({ tall }: { tall?: boolean }) {
  return (
    <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" className="size-full" aria-hidden>
      <rect width="300" height="400" className="fill-muted" />
      <polygon points={tall ? '40,400 40,60 200,20 260,80 260,400' : '0,400 0,180 180,120 300,200 300,400'} className="fill-foreground" opacity="0.85" />
      {Array.from({ length: 6 }, (_, r) => Array.from({ length: 4 }, (_, c) => (
        <rect key={`${r}-${c}`} x={(tall ? 62 : 24) + c * 46} y={(tall ? 120 : 230) + r * 44} width="22" height="28" className="fill-warning" opacity={(r + c) % 3 ? 0.25 : 0.85} />
      )))}
      <circle cx={tall ? 230 : 60} cy={tall ? 40 : 80} r="26" className="fill-brand" opacity="0.9" />
    </svg>
  )
}

export default function AsymmetricArchitectureFeature() {
  const [ratio, setRatio] = useState(1)
  const [offset, setOffset] = useState(2)
  const [mirror, setMirror] = useState(false)
  const [guides, setGuides] = useState(false)
  const R = RATIOS[ratio]
  const cols = mirror ? `${R.b}fr ${R.a}fr` : `${R.a}fr ${R.b}fr`
  const minor = { transform: `translateY(${OFFSETS[offset]}px)` }

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background text-foreground">
      <header className="flex items-baseline justify-between border-b border-foreground px-6 py-5 lg:px-12">
        <span className="sr-h text-3xl tracking-tight">Concrete<span className="text-primary">.</span></span>
        <span className="text-sm tracking-widest text-muted-foreground uppercase">No. 58 · 特辑「重量」</span>
      </header>

      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-border bg-background/95 px-6 py-3 text-sm backdrop-blur-md lg:px-12">
        <span className="flex items-center gap-1.5 font-strong"><Ruler className="size-4" aria-hidden />调参</span>
        <div className="flex rounded-md border border-border" role="radiogroup" aria-label="栏宽比例">
          {RATIOS.map((r, i) => (
            <button key={r.label} type="button" role="radio" aria-checked={ratio === i} onClick={() => setRatio(i)} className={cn('sr-num px-3 py-1', ratio === i ? 'bg-foreground text-background' : 'hover:bg-muted')}>{r.label}</button>
          ))}
        </div>
        <label className="flex items-center gap-2">次栏错位<input type="range" min={0} max={3} value={offset} onChange={e => setOffset(Number(e.target.value))} className="w-24 accent-primary" /><span className="sr-num w-10">{OFFSETS[offset]}px</span></label>
        <button type="button" aria-pressed={mirror} onClick={() => setMirror(!mirror)} className={cn('flex items-center gap-1.5 rounded-md border border-border px-3 py-1', mirror && 'bg-foreground text-background')}><FlipHorizontal2 className="size-4" aria-hidden />镜像</button>
        <button type="button" aria-pressed={guides} onClick={() => setGuides(!guides)} className={cn('rounded-md border border-border px-3 py-1', guides && 'bg-foreground text-background')}>参考线</button>
        <span className="text-muted-foreground">{R.note}</span>
      </div>

      <section className="grid gap-8 px-6 py-12 transition-[grid-template-columns] duration-[450ms] ease-out max-md:grid-cols-1! lg:gap-12 lg:px-12" style={{ gridTemplateColumns: cols }}>
        <article className={cn('relative', mirror && 'md:order-2', guides && 'outline-2 outline-dashed outline-primary/60')}>
          <div className="aspect-[4/5] w-full overflow-hidden"><Facade tall /></div>
          <p className="mt-4 text-xs tracking-widest text-muted-foreground uppercase">封面故事 · 摄影 / 林川</p>
          <h1 className="sr-h mt-3 text-5xl leading-none lg:text-7xl">混凝土<br />也会呼吸</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">在一座 1970 年代的水泥厂里，三位年轻建筑师只拆掉了 7% 的结构，就让它变成一座日照充足的社区学校。重量没有消失，只是被重新分配。</p>
          {guides && <span className="sr-num absolute top-2 left-2 rounded-sm bg-primary px-2 py-0.5 text-xs text-primary-foreground">{mirror ? R.b : R.a}fr</span>}
        </article>

        <aside className={cn('relative flex flex-col gap-8 transition-transform duration-[450ms] ease-out', mirror && 'md:order-1', guides && 'outline-2 outline-dashed outline-primary/60')} style={minor}>
          <div className="aspect-square w-full overflow-hidden"><Facade /></div>
          <blockquote className="sr-h border-l-4 border-primary pl-4 text-2xl leading-snug">「好的改造，是让旧建筑忘记自己曾经是什么。」</blockquote>
          <ol className="divide-y divide-border border-y border-border">
            {STORIES.map(s => (
              <li key={s.no}><a href="#" onClick={e => e.preventDefault()} className="group flex items-baseline gap-3 py-4">
                <span className="sr-num text-sm text-primary">{s.no}</span>
                <span className="flex-1 font-strong group-hover:underline">{s.title}</span>
                <span className="text-xs text-muted-foreground">{s.words}</span>
              </a></li>
            ))}
          </ol>
          {guides && <span className="sr-num absolute top-2 left-2 rounded-sm bg-primary px-2 py-0.5 text-xs text-primary-foreground">{mirror ? R.a : R.b}fr · 下移 {OFFSETS[offset]}px</span>}
        </aside>
      </section>

      <section className="grid gap-8 border-t border-foreground px-6 py-12 md:grid-cols-[1fr_2.4fr] lg:px-12">
        <h2 className="sr-h flex items-start gap-2 text-3xl"><Building2 className="mt-1 size-7 text-primary" aria-hidden />编者按</h2>
        <div className="columns-1 gap-10 text-lg leading-relaxed md:columns-2">
          <p>非对称不是随意。它要求一个明确的主角：更大的面积、更重的颜色或更深的位置。次要元素则通过错位与留白，像对位旋律一样回应主角。</p>
          <p className="mt-4">当你在表单、数据表这类需要规整对齐的界面里，请回到对称网格 —— 张力在那里只会变成阻力。</p>
          <button type="button" className="mt-6 flex items-center gap-2 font-strong text-primary">订阅本季 4 期<ArrowRight className="size-4" aria-hidden /></button>
        </div>
      </section>
    </div>
  )
}
