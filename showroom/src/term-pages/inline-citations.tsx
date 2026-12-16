import { useState } from 'react'
import { BookMarked, FileSearch, Pin } from 'lucide-react'

const sources = [
  { claim: '本月共举办 8 场活动，合计到场 216 人次。', title: '活动签到汇总', ref: '表 01 · 合计行', quote: '工作日 4 场，72 人次。周末 4 场，144 人次。', note: '两组签到记录相加，已去除当场重复签到。' },
  { claim: '周末场均到场 36 人，是工作日的两倍。', title: '单场复盘表', ref: '表 02 · 第 4 行', quote: '工作日平均 18 人，周末平均 36 人。', note: '工作日与周末各有四场，采用相同统计口径。' },
  { claim: '提前开放预约可能吸引了更多周末读者。', title: '访谈摘录', ref: '笔记 03 · 第 2 段', quote: '五位受访者中，两人提到提前预约更方便。', note: '只有五份访谈，且缺少改期前对照。无法据此确认因果关系。' }
]

export default function InlineCitations() {
  const [pinned, setPinned] = useState(0)
  const [preview, setPreview] = useState<number | null>(null)
  const index = preview ?? pinned
  const source = sources[index]
  return (
    <main className="mx-auto flex min-h-full w-full max-w-screen-2xl flex-col gap-6 bg-background px-4 pb-8 text-foreground sm:px-8 lg:gap-9 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading font-strong tracking-tight">
          <BookMarked className="size-6 text-primary" aria-hidden />研究桌 / 来源核对
        </div>
        <span className="font-mono text-sm text-muted-foreground">本地模拟 · AGENT / 05</span>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl font-strong tracking-tight sm:text-4xl">周末场为什么更受欢迎？</h1>
          <p className="mt-2 leading-relaxed text-muted-foreground">悬停或聚焦上标查看原文，点击固定来源。虚线标出证据不足的推测。</p>
        </div>
        <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">月报 / 3 份样本资料</span>
      </div>
      <div className="grid flex-1 items-stretch gap-5 lg:grid-cols-3">
        <article className="min-w-0 py-5 lg:col-span-2 lg:pr-12">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">读者活动月报 · 摘要</p>
          <h2 className="my-6 font-heading text-3xl font-strong">周末场均人数翻倍</h2>
          {sources.map(({ claim, title }, i) => <p key={title} className="mb-5 text-xl leading-loose"
            onPointerEnter={() => setPreview(i)} onPointerLeave={() => setPreview(null)}>
            <span className={`rounded-sm ${index === i ? 'bg-primary/10' : ''} ${i === 2 ? 'underline decoration-warning decoration-dotted underline-offset-4' : ''}`}>{claim}</span>
            <sup><button aria-label={`查看来源 ${i + 1} · ${title}`} aria-pressed={i === pinned}
              className="ml-1 inline-grid size-7 place-items-center rounded-full bg-muted font-mono text-xs text-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              onFocus={() => setPreview(i)} onBlur={() => setPreview(null)} onClick={() => setPinned(i)}>{i + 1}</button></sup>
          </p>)}
          <p className="mt-8 border-l-2 border-warning pl-4 text-sm leading-relaxed text-muted-foreground">建议补采预约渠道数据，再决定下月是否提前开放名额。</p>
        </article>
        <aside className="flex min-w-0 flex-col gap-5 rounded-xl border border-border bg-card p-5 sm:p-7" aria-live="polite">
          <div className="flex items-center justify-between gap-2 text-primary"><FileSearch />
            <span className="inline-flex items-center gap-2 text-sm">{pinned === index && <Pin size={16} />}{pinned === index ? '已固定' : '预览'} / 0{index + 1}</span>
          </div>
          <div><h2 className="text-2xl font-strong">{source.title}</h2><p className="mt-2 text-sm text-muted-foreground">{source.ref}</p></div>
          <blockquote className="rounded-lg bg-muted p-4 leading-relaxed">“{source.quote}”</blockquote>
          <h3 className="font-strong">{index === 2 ? '低置信度 · 仅为假设' : '可核实 · 统计记录'}</h3>
          <p className="leading-relaxed">{source.note}</p>
        </aside>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5 text-sm"><span>来源索引</span>
        <div className="flex flex-wrap gap-2">{sources.map((s, i) => <button key={s.title} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50 aria-pressed:border-primary"
          aria-pressed={i === pinned} onClick={() => { setPreview(null); setPinned(i) }}>{s.title}</button>)}</div>
      </footer>
    </main>
  )
}
