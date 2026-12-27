import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Copy, TriangleAlert } from 'lucide-react'
import './popular-pull-quote-reveal.css'

export type PullQuote = { id: string; author: string; role: string; sentences: string[] }

export const QUOTES: PullQuote[] = [
  { id: 'ranger', author: '沈砚秋', role: '巡山员，走了二十三年云脊', sentences: ['雾上来的时候不要赶路。', '先听水声，再看树干哪一面长了苔。', '山不急着告诉你方向，', '你也不用急着问。'] },
  { id: 'mapper', author: '罗平', role: '地图测绘员', sentences: ['最难画的不是山峰，', '是没人走过的那一段空白。', '我宁可把它留着。', '标错一条路，比少标一条危险得多。'] },
  { id: 'keeper', author: '白朵', role: '茶亭山屋主人', sentences: ['来投宿的人都先问有没有热水。', '喝完一碗姜汤，才想起来问明天的天气。', '我就知道，这人今晚能睡好了。'] }
]

export type QuoteState = { quote: number; sentence: number }
/** 在同一段引用里前后移动，首尾相接。 */
export const stepSentence = ({ quote, sentence }: QuoteState, by: number): QuoteState => {
  const count = QUOTES[quote].sentences.length
  return { quote, sentence: (sentence + by + count) % count }
}
export const citation = ({ sentences, author, role }: PullQuote) => `“${sentences.join('')}”——${author}，${role}`

/** 当前句逐字点亮，像目光扫过去；读屏始终拿到完整的一段，不会被拆成单字。 */
export function RevealQuote({ quote, sentence }: { quote: PullQuote; sentence: number }) {
  return (
    <blockquote className="ppq-quote font-heading text-2xl">
      <p className="sr-only">{quote.sentences.join('')}</p>
      <p aria-hidden>
        {quote.sentences.map((text, i) => i === sentence
          ? <span key={`${i}-on`} data-active className="ppq-active">{[...text].map((char, n) => <span key={n} className="ppq-char" style={{ animationDelay: `${n * 28}ms` }}>{char}</span>)}</span>
          : <span key={i} className="text-muted-foreground">{text}</span>)}
      </p>
    </blockquote>
  )
}

const FOCUS = 'cursor-pointer outline-offset-2 outline-ring focus-visible:outline-2'
const PLAIN = 'border-input bg-card text-card-foreground hover:bg-accent hover:text-accent-foreground'
const COPY = {
  idle: { Icon: Copy, label: '复制引用', status: '' },
  copied: { Icon: Check, label: '已复制', status: '引用和署名已复制' },
  failed: { Icon: TriangleAlert, label: '没复制成功', status: '浏览器不允许写入剪贴板，请选中文字手动复制' }
}
export type CopyPhase = keyof typeof COPY

export function PopularPullQuoteRevealDemo({ initialState = { quote: 0, sentence: 0 }, initialCopy = 'idle' }: { initialState?: QuoteState; initialCopy?: CopyPhase }) {
  const [state, setState] = useState(initialState)
  const [copy, setCopy] = useState<CopyPhase>(initialCopy)
  const quote = QUOTES[state.quote]
  const { Icon, label, status } = COPY[copy]

  useEffect(() => {
    if (copy === 'idle') return
    const timer = setTimeout(() => setCopy('idle'), 4000)
    return () => clearTimeout(timer)
  }, [copy])

  async function copyQuote() {
    try {
      await navigator.clipboard.writeText(citation(quote))
      setCopy('copied')
    } catch {
      setCopy('failed')
    }
  }

  return (
    <figure className="ppq-card relative grid grid-cols-1 gap-6 rounded-lg border border-border bg-card p-6 text-card-foreground">
      <span aria-hidden className="ppq-mark font-heading text-primary">“</span>
      <RevealQuote key={quote.id} quote={quote} sentence={state.sentence} />
      <figcaption key={`${quote.id}-by`} className="ppq-by"><span className="font-strong">{quote.author}</span><span className="block text-sm">{quote.role}</span></figcaption>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-label="上一句" onClick={() => setState(stepSentence(state, -1))} className={`grid size-touch place-items-center rounded-md border ${PLAIN} ${FOCUS}`}><ArrowLeft aria-hidden className="size-icon" /></button>
        <button type="button" aria-label="下一句" onClick={() => setState(stepSentence(state, 1))} className={`grid size-touch place-items-center rounded-md border ${PLAIN} ${FOCUS}`}><ArrowRight aria-hidden className="size-icon" /></button>
        <p role="status" className="px-2 text-sm">第 {state.sentence + 1} 句，共 {quote.sentences.length} 句<span className="sr-only">：{quote.sentences[state.sentence]}</span></p>
        <button type="button" onClick={copyQuote} className={`ms-auto inline-flex min-h-touch items-center gap-2 rounded-md border border-primary bg-primary px-4 text-sm text-primary-foreground ${FOCUS}`}><Icon aria-hidden className="size-icon" />{label}</button>
      </div>
      <p role="status" className={copy === 'failed' ? 'text-sm' : 'sr-only'}>{status}</p>
      <div role="group" aria-label="换一位作者" className="grid grid-cols-3 border-t border-border">
        {QUOTES.map(({ id, author }, i) => (
          <button
            key={id}
            type="button"
            aria-pressed={i === state.quote}
            onClick={() => {
              setState({ quote: i, sentence: 0 })
              setCopy('idle')
            }}
            className={`ppq-author min-h-touch border-t-2 pt-3 text-start text-sm ${i === state.quote ? 'border-primary font-strong' : 'border-transparent text-muted-foreground hover:text-card-foreground'} ${FOCUS}`}
          >
            {author}
          </button>
        ))}
      </div>
    </figure>
  )
}
