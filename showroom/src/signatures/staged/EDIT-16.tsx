import { useId, useState } from 'react'
import { ArrowUp, Scale } from 'lucide-react'
import { cn } from '../../lib/cn'

const chapters = [
  {
    title: '一杆秤上两排星',
    opening: '外婆收摊的时候，把秤砣往秤盘里一放，秤杆插进竹篮的提梁。走过石板路，篮子里就响起来。好多年以后，我在柜子顶上翻出这杆秤，先想起来的竟是那点声音。',
    quote: '你看清楚，提的是哪根绳？',
    closing: '小时候我抢着替她称花生，每回都要听这句话。秤杆上有两根提绳，配着两排细小的铜点，外婆管它们叫秤星。提靠近秤盘的那根，能称一篮子。换到另一根，星与星隔得远，一小把也能看出差别。'
  },
  {
    title: '八两和五两之间',
    opening: '秤是舅舅在供销社买的，早就按一斤十两刻好了。可外婆形容两个淘气的孩子，照样说“半斤八两”。我顺着秤杆数过去，八两离半斤还隔着三格。',
    quote: '把一斤折个对半，再对半，再对半，最后再折一次。',
    closing: '我照她说的折了一根纸条。摊开来，十六个小格，正中间那道折痕落在第八格末尾。另取一张一样长的纸，拿尺子分成十格。两张纸上下对齐，第五格的末尾恰好接上那道最深的折痕。'
  },
  {
    title: '多抓的那一把',
    opening: '赶在年末，我带着旧秤回了趟菜场。卖炒货的阿姨肯借我半斤瓜子试秤。她把纸袋放到电子秤上，按了去皮，铲子一斜，数字在二百四十八和二百五十二之间跳了两下。',
    quote: '秤平了，你再添几粒。叫人回去好交代。',
    closing: '从前外婆这样教我。我把瓜子倒进铜盘，秤砣推到五两，等细杆慢慢抬起来。阿姨探过身，看了一会儿，从围裙兜里摸出几粒瓜子搁在盘沿。秤杆的尾巴便轻轻翘了上去。'
  }
]

const sizes = [
  { label: '小', cls: 'text-base' },
  { label: '中', cls: 'text-lg' },
  { label: '大', cls: 'text-xl' }
]

const choice = 'min-h-control-md px-1 text-base hover:underline aria-pressed:bg-foreground aria-pressed:text-background motion-safe:transition-colors motion-reduce:transition-none'

function WeightFigure() {
  const [grams, setGrams] = useState(250)

  return (
    <figure className="space-y-4" aria-label="新旧两制对照">
      <figcaption className="flex items-baseline justify-between gap-2 border-b border-border pb-2">
        <span className="sr-h text-base">同一斤，两种分法</span>
        <span className="text-base text-muted-foreground">一斤合 500 克</span>
      </figcaption>
      <div className="space-y-4" aria-live="polite" aria-atomic="true">
        {[16, 10].map(divisions => {
          const count = grams * divisions / 500
          return (
            <div key={divisions}>
              <p className="mb-1 flex items-baseline justify-between">
                <span className="text-base">{divisions === 16 ? '旧制 · 十六两' : '今制 · 十两'}</span>
                <strong className="sr-num text-xl">{count} 两</strong>
              </p>
              <div aria-hidden="true" className="flex h-5 border-y border-r border-foreground">
                {Array.from({ length: divisions }, (_, i) => (
                  <span key={i} className="flex flex-1 border-l border-foreground p-px">
                    <span className={cn('bg-foreground', i < Math.floor(count) ? 'w-full' : i < count ? 'w-1/2' : 'w-0')} />
                  </span>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      <div role="group" aria-label="选择重量（克）" className="grid grid-cols-4 border border-border">
        {[125, 250, 375, 500].map(value => (
          <button key={value} type="button" aria-pressed={grams === value}
            className={choice} onClick={() => setGrams(value)}>{value} 克</button>
        ))}
      </div>
    </figure>
  )
}

// 目录只在当前样板内移动焦点，避免改写展厅地址。
function jumpTo(id: string) {
  const heading = document.getElementById(id)
  heading?.focus({ preventScroll: true })
  heading?.scrollIntoView({ block: 'start', behavior: 'instant' })
}

export default function Edit16() {
  const id = useId()
  const [size, setSize] = useState(1)

  return (
    <article aria-labelledby={id} className="sr-page mx-auto min-h-full w-full max-w-[1680px] bg-background px-5 py-6 font-sans text-foreground sm:px-10 lg:px-16 lg:py-10">
      <header>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-foreground pb-3">
          <p className="sr-h flex items-center gap-2 text-lg"><Scale aria-hidden className="size-5" />度量衡专栏</p>
          <p className="text-base">第七期　冬季号</p>
        </div>
        <div className="grid items-center gap-8 border-b border-foreground py-8 lg:grid-cols-12 lg:py-12">
          <div className="lg:col-span-8">
            <h1 id={id} tabIndex={-1} className="sr-h scroll-mt-32 text-balance text-3xl sm:text-4xl">
              <span className="inline-block">半斤八两，</span><span className="inline-block">少了三两？</span>
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed">
              菜场里的半斤是五两，外婆嘴里的半斤却有八两。为弄明白那三两去了哪儿，我找出她留下的杆秤，又裁了两张一样长的纸。
            </p>
            <p className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-base">
              <span>文／陈砚书</span>
              <time dateTime="2026-12-20" className="text-muted-foreground">2026 年 12 月 20 日</time>
            </p>
          </div>
          <div className="lg:col-span-4 lg:border-l lg:border-border lg:pl-8">
            <WeightFigure />
          </div>
        </div>
      </header>

      <div className="grid items-start gap-8 py-8 lg:grid-cols-12 lg:py-10">
        <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4 lg:col-start-9 lg:row-start-1 lg:border-l lg:border-border lg:pl-8">
          <nav aria-label="章节目录">
            <h2 className="sr-h mb-2 text-lg">章节目录</h2>
            <ol className="flex flex-wrap gap-x-5 lg:block">
              {chapters.map((chapter, i) => (
                <li key={chapter.title}>
                  <button type="button" aria-controls={`${id}-${i}`} onClick={() => jumpTo(`${id}-${i}`)}
                    className="flex min-h-control-md items-center gap-3 text-base underline-offset-4 hover:underline">
                    <span aria-hidden className="sr-num text-muted-foreground">0{i + 1}</span>{chapter.title}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          <div role="group" aria-label="正文字号" className="flex flex-wrap items-center gap-1 border-y border-border py-3">
            <span className="mr-auto text-base">正文字号</span>
            {sizes.map((s, i) => (
              <button type="button" key={s.label} aria-pressed={size === i}
                className={cn(choice, 'min-w-control-md')} onClick={() => setSize(i)}>{s.label}</button>
            ))}
          </div>
          <details open className="text-base">
            <summary className="sr-h cursor-pointer">编者按</summary>
            <p className="sr-prose mt-2 text-muted-foreground">
              图中两把尺都以五百克为一斤，方便对照分法。把重量换到一百二十五克，看看哪一把尺的刻度正好落在整格上。
            </p>
          </details>
        </aside>

        <div className="max-w-3xl space-y-10 lg:col-span-8 lg:row-start-1">
          {chapters.map((chapter, i) => (
            <section key={chapter.title}>
              <h2 id={`${id}-${i}`} tabIndex={-1} className="sr-h mb-4 scroll-mt-32 text-2xl">
                {chapter.title}
              </h2>
              <div className={cn(sizes[size].cls, 'motion-reduce:transition-none')}>
                <div className="sr-prose space-y-4">
                  <p>{chapter.opening}</p>
                  <blockquote className="font-strong">&emsp;&emsp;“{chapter.quote}”</blockquote>
                  <p>{chapter.closing}</p>
                </div>
              </div>
            </section>
          ))}
          <footer className="flex items-center justify-between border-t border-foreground pt-4 text-base">
            <span>度量衡专栏　完</span>
            <button type="button" className="flex min-h-control-md items-center gap-2 hover:underline"
              onClick={() => jumpTo(id)}>回到篇首<ArrowUp className="size-4" aria-hidden /></button>
          </footer>
        </div>
      </div>
    </article>
  )
}
