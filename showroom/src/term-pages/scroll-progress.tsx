import { useRef, useState, type UIEvent } from 'react'
import { ArrowUp, Clock3, Newspaper, Waves } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 滚动进度 · Scroll Progress —— 「潮汐周刊」深度报道：顶部进度条 + 圆环 + 剩余阅读时间，读过三成出现回顶按钮
const CHAPTERS = [
  { title: '一、退潮的码头', paras: ['二〇一六年的夏天，岛上最后一家冷库关了门。渔船还在，但出海的人越来越少，码头边的缆桩上长满了藤壶。', '老周是岛上第三代渔民。他说，过去一网能起三百斤带鱼，现在一天下来，能凑够一箱就算运气好。', '年轻人陆续去了对岸的城市。周末的轮渡上，挤满了拖着行李箱回家看父母的人。'] },
  { title: '二、民宿与潮汐表', paras: ['转折发生在二〇一九年。一位从上海回来的设计师，把祖屋改成了只有四间房的民宿，窗外就是滩涂。', '她在每个房间里放了一张手写的潮汐表：几点退潮可以赶海，几点涨潮适合看日落。', '那一年，岛上的客流第一次超过了常住人口。'] },
  { title: '三、被重新发现的滩涂', paras: ['游客来了，问题也来了：垃圾、噪音，以及被踩坏的红树林幼苗。', '村委会和民宿主们坐在一起，定下了“赶海公约”：每人限捡一桶，幼贝必须放回，周一全岛休滩。', '公约贴在码头最显眼的位置，起初没人当回事，直到第一次有人因为违约被劝离。'] },
  { title: '四、回来的人', paras: ['二〇二四年，老周的儿子辞掉了城里的工作，回岛开了一家海鲜加工坊，主打低温冷链直发。', '“以前觉得回来就是认输，”他说，“现在觉得，这里也可以是起点。”', '傍晚，码头上又亮起了灯。缆桩上的藤壶还在，只是旁边多了几块写着二维码的木牌。'] },
  { title: '五、下一个十年', paras: ['气候模型显示，到二〇三五年，岛上最低的那片滩涂可能在大潮时被完全淹没。', '没有人知道答案。但在潮汐表的背面，那位设计师写了一行字：海会退，也会回来。'] }
]
const WORDS = CHAPTERS.reduce((n, c) => n + c.paras.join('').length, 0) * 3
const C = 2 * Math.PI * 16
type Style = '顶栏' | '圆环' | '两者'

export default function ScrollProgressStory() {
  const reduced = useReducedMotion()
  const [p, setP] = useState(0)
  const [style, setStyle] = useState<Style>('两者')
  const [th, setTh] = useState(0.3)
  const box = useRef<HTMLDivElement>(null)
  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    setP(el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight))
  }
  const minutes = Math.ceil((WORDS * (1 - p)) / 400)
  const showTop = p > th

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Newspaper aria-hidden className="size-6 text-primary" />潮汐周刊
        </div>
        <span className="font-mono text-sm text-muted-foreground">滚动进度 · Scroll Progress</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">p = scrollTop ÷ (scrollHeight − clientHeight)</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">长文读到哪儿了？让进度自己说话</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">在下方滚动阅读这篇深度报道：顶栏以 scaleX 伸长，圆环以描边偏移闭合，读过 {Math.round(th * 100)}% 后右下角出现“回到顶部”。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="relative min-w-0 overflow-hidden rounded-xl border border-border bg-card">
          {style !== '圆环' && (
            <div role="progressbar" aria-label="阅读进度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)} className="absolute inset-x-0 top-0 z-10 h-1 bg-muted">
              <div className="h-full origin-left bg-primary" style={{ transform: `scaleX(${p})` }} />
            </div>
          )}
          {style !== '顶栏' && (
            <div className="absolute top-4 right-4 z-10 flex items-center gap-2 rounded-full bg-background py-1 pr-3 pl-1 text-xs shadow-sm">
              <svg viewBox="0 0 40 40" className="size-9 -rotate-90" aria-hidden>
                <circle cx="20" cy="20" r="16" fill="none" className="stroke-muted" strokeWidth="4" />
                <circle cx="20" cy="20" r="16" fill="none" className="stroke-primary" strokeWidth="4" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - p)} />
              </svg>
              <span className="flex items-center gap-1 tabular-nums"><Clock3 aria-hidden className="size-3" />{p >= 0.995 ? '已读完' : `还剩 ${minutes} 分钟`}</span>
            </div>
          )}
          <div ref={box} onScroll={onScroll} tabIndex={0} aria-label="报道正文，可滚动" className="h-svh max-h-160 overflow-y-auto">
            <article className="mx-auto max-w-2xl px-6 py-16">
              <p className="flex items-center gap-2 text-sm text-primary"><Waves aria-hidden className="size-4" />深度报道 · 第 214 期</p>
              <h2 className="mt-3 font-heading text-4xl font-strong tracking-tight">一座海岛的十年</h2>
              <p className="mt-3 text-muted-foreground">文 / 本刊记者 · 约 {Math.ceil(WORDS / 400)} 分钟读完</p>
              {CHAPTERS.map(c => (
                <section key={c.title} className="mt-12">
                  <h3 className="text-2xl font-strong">{c.title}</h3>
                  {[...c.paras, ...c.paras.slice(0, 2)].map((t, i) => <p key={i} className="mt-4 text-lg leading-relaxed">{t}</p>)}
                </section>
              ))}
              <p className="mt-16 border-t border-border pt-6 text-sm text-muted-foreground">全文完 · 感谢阅读</p>
            </article>
          </div>
          <button
            type="button"
            onClick={() => box.current?.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })}
            tabIndex={showTop ? 0 : -1}
            aria-hidden={!showTop}
            className={cn('absolute right-4 bottom-4 z-10 inline-flex items-center gap-2 rounded-full bg-foreground px-4 py-2 text-sm text-background shadow-lg transition-[opacity,transform] duration-300', !showTop && 'pointer-events-none')}
            style={{ opacity: showTop ? 1 : 0, transform: showTop || reduced ? 'none' : 'translateY(12px)' }}
          >
            <ArrowUp aria-hidden className="size-4" />回到顶部
          </button>
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <p className="rounded-lg bg-muted p-3 font-mono text-sm">p = <span className="text-primary tabular-nums">{p.toFixed(3)}</span></p>
          <div role="group" aria-label="指示样式" className="flex gap-2">
            {(['顶栏', '圆环', '两者'] as Style[]).map(s => <button key={s} type="button" aria-pressed={style === s} onClick={() => setStyle(s)} className="flex-1 rounded-md border border-border px-2 py-2 text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">{s}</button>)}
          </div>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">回顶按钮阈值<span className="font-mono text-primary tabular-nums">p &gt; {th.toFixed(2)}</span></span>
            <input type="range" min={0.05} max={0.8} step={0.05} value={th} onChange={e => setTh(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <p className="mt-auto text-sm text-muted-foreground">忌用：短页面或总长不确定的无限流——进度没有意义。{reduced && ' 已开启“减少动态效果”：回到顶部不做平滑滚动。'}</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>transform: scaleX(p); transform-origin: left</span><span>stroke-dashoffset = C × (1 − p)</span><span>p &gt; {th} 显示回顶</span>
      </footer>
    </main>
  )
}
