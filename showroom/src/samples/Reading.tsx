import { Bookmark, Clock, Share2 } from 'lucide-react'
import { Button } from '../components/ui/button'
import { Separator } from '../components/ui/card'
import { article, metrics, paragraphs } from '../fixtures/reading'
import { cn } from '../lib/cn'

const P = ({ children }: { children: string }) => <p className="sr-prose mt-5 text-base">{children}</p>

export default function Reading() {
  return (
    <div className="sr-page min-h-screen">
      <div className="mx-auto grid max-w-6xl grid-cols-[13rem_minmax(0,42rem)] justify-center gap-12 px-6 py-10 max-lg:grid-cols-1 max-md:px-4 max-md:py-6">
        <aside className="max-lg:hidden">
          <nav aria-label="目录" className="sticky top-10">
            <p className="text-sm font-strong">目录</p>
            <ol className="mt-3 flex flex-col gap-2 border-l border-border text-sm">
              {article.toc.map((t, i) => (
                <li key={t.id} className={t.level === 2 ? 'pl-3' : t.level === 3 ? 'pl-6' : 'pl-9'}>
                  <a href={'#' + t.id} className={cn('-ml-px block border-l-2 pl-3 hover:text-foreground', i === 0 ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground')}>{t.label}</a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <article className="min-w-0">
          <p className="text-sm text-brand">{article.kicker}</p>
          <h1 className="mt-2 text-4xl max-md:text-3xl">{article.title}</h1>
          <p className="mt-3 text-lg text-muted-foreground">{article.subtitle}</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            <span>{article.author}</span><span>{article.date}</span>
            <span className="inline-flex items-center gap-1"><Clock className="size-4" />{article.readTime}</span>
            <span className="ml-auto flex gap-1">
              <Button variant="ghost" size="icon" aria-label="收藏"><Bookmark className="size-4" /></Button>
              <Button variant="ghost" size="icon" aria-label="分享"><Share2 className="size-4" /></Button>
            </span>
          </div>
          <Separator className="mt-5" />

          <p className="sr-prose mt-6 text-lg">{paragraphs.lead}</p>

          <h2 id="site" className="mt-10 text-2xl">选址：交通比租金更贵</h2>
          {paragraphs.site.map(t => <P key={t}>{t}</P>)}

          <h2 id="shift" className="mt-10 text-2xl">排班：先让人站对位置</h2>
          {paragraphs.shift.map(t => <P key={t}>{t}</P>)}
          <h3 id="peak" className="mt-8 text-xl">高峰日的三条红线</h3>
          <P>{paragraphs.peak}</P>
          <blockquote className="mt-6 border-l-4 border-brand py-1 pl-5">
            <p className="sr-h text-xl">“{paragraphs.quote}”</p>
            <footer className="mt-2 text-sm text-muted-foreground">——{paragraphs.quoteBy}</footer>
          </blockquote>

          <h2 id="system" className="mt-10 text-2xl">系统切换：别在周五上线</h2>
          {paragraphs.system.map(t => <P key={t}>{t}</P>)}
          <figure className="mt-5">
            <pre className="sr-well overflow-x-auto px-4 py-3 text-sm leading-relaxed"><code>{paragraphs.code}</code></pre>
            <figcaption className="mt-2 text-sm text-muted-foreground">图 1：每日对账脚本，运行在只读副本上，耗时约 40 秒。差异超过 1 件的 SKU 会推送到值班群；字段说明见 <code className="rounded-sm bg-muted px-1 py-px">wms_stock.batch_no</code>。</figcaption>
          </figure>

          <h2 id="numbers" className="mt-10 text-2xl">九十天后的数字</h2>
          <P>{paragraphs.numbers}</P>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-lg border-collapse text-sm">
              <caption className="pb-2 text-left text-sm text-muted-foreground">表 1：开仓第 1 周与第 13 周关键指标对比</caption>
              <thead><tr className="border-b-2 border-foreground/70">
                {['指标', '第 1 周', '第 13 周', '备注'].map((h, i) => <th key={h} scope="col" className={cn('py-2 pr-4 text-left font-strong', i > 0 && i < 3 && 'text-right')}>{h}</th>)}
              </tr></thead>
              <tbody>
                {metrics.map(m => (
                  <tr key={m.name} className="border-b border-border">
                    <td className="py-2.5 pr-4">{m.name}</td>
                    <td className="sr-num py-2.5 pr-4 text-right text-muted-foreground">{m.before}</td>
                    <td className="sr-num py-2.5 pr-4 text-right font-strong">{m.after}</td>
                    <td className="py-2.5 text-muted-foreground">{m.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h4 id="next" className="mt-10 text-lg">还没解决的问题<sup className="ml-0.5 text-xs text-primary"><a href="#fn1">[1]</a></sup></h4>
          <P>{paragraphs.next}</P>

          <Separator className="mt-10" />
          <p id="fn1" className="mt-4 text-sm text-muted-foreground">[1] {paragraphs.footnote}</p>
        </article>
      </div>
    </div>
  )
}
