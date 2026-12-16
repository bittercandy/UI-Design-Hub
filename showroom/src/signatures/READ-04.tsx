import { useState } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, ListTree, MessageSquareQuote, Type } from 'lucide-react'
import { cn } from '../lib/cn'

interface Note { mark: string; text: string; by: string }
interface Chapter { title: string; paras: string[]; notes: Note[] }

const BOOK = '听雨斋札记'
const CHAPTERS: Chapter[] = [
  {
    title: '卷一 · 种竹',
    paras: [
      '余居城南，屋后隙地数弓，旧植杂卉，不甚可观。乙巳春，尽去之，移竹三十竿，环以短篱。初时叶疏，风过但闻沙沙，未成气候。',
      '越明年，新笋破土，一夜高与檐齐。晨起推窗，绿意扑面，几案皆青。客至，必引入竹下，煮茶清谈，不觉日之将夕。',
      '或问竹何以可爱？余曰：虚其心，故能容；直其节，故能立；冬不改色，故能久。人能如是，则近于道矣。'
    ],
    notes: [
      { mark: '数弓', text: '弓，旧时丈量地亩之单位，一弓约合五尺。言其地之狭也。', by: '眉批' },
      { mark: '虚其心', text: '以竹喻德，与白居易《养竹记》“竹心空，空以体道”之意相通。', by: '夹注' }
    ]
  },
  {
    title: '卷二 · 听雨',
    paras: [
      '江南梅雨，动辄旬日。檐溜如注，阶前积水成渠，往来不便，人多苦之。余独喜其声，夜卧斋中，枕上听之，如闻琴筑。',
      '雨有疏密，声亦有缓急。疏者滴于蕉叶，清越可辨；密者洒于瓦沟，汩汩不绝。至若风雨交作，竹声与雨声相和，则又一境界矣。',
      '因名其斋曰“听雨”，并书此以记之。'
    ],
    notes: [
      { mark: '琴筑', text: '筑，古击弦乐器，形似琴。琴筑并称，言雨声之有节奏。', by: '眉批' }
    ]
  },
  {
    title: '卷三 · 藏书',
    paras: [
      '斋中藏书不多，约三千卷，皆手自校雠。每得善本，必焚香展卷，以朱笔圈点，以墨笔识其异同。',
      '书之为物，聚之难而散之易。故余不惜其借，而惜其不还；不惜其旧，而惜其不读。子孙能读，则藏为有用；不能读，则虽汗牛充栋，何益哉。'
    ],
    notes: [
      { mark: '校雠', text: '校勘文字异同。一人读书校其上下得谬误为校，一人持本一人读书为雠。', by: '夹注' },
      { mark: '汗牛充栋', text: '语出柳宗元《陆文通先生墓表》，言藏书之多。', by: '眉批' }
    ]
  }
]

const SIZES = [
  { label: '小', cls: 'text-base' },
  { label: '中', cls: 'text-lg' },
  { label: '大', cls: 'text-xl' }
] as const

function Annotated({ text, notes, active, onPick }: { text: string; notes: Note[]; active: string | null; onPick: (m: string) => void }) {
  const hit = notes.find(n => text.includes(n.mark))
  if (!hit) return <>{text}</>
  const [a, b] = text.split(hit.mark)
  return (
    <>
      {a}
      <button type="button" onClick={() => onPick(hit.mark)}
        className={cn('underline decoration-destructive decoration-dotted underline-offset-4', active === hit.mark && 'bg-destructive/10 text-destructive')}>
        {hit.mark}
      </button>
      {b}
    </>
  )
}

export default function XuanPaperStudy() {
  const [ch, setCh] = useState(0)
  const [size, setSize] = useState(1)
  const [toc, setToc] = useState(true)
  const [notesOpen, setNotesOpen] = useState(true)
  const [active, setActive] = useState<string | null>(null)
  const chapter = CHAPTERS[ch]

  const go = (i: number) => { setCh(i); setActive(null) }

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background text-foreground">
      <header className="sr-rule flex flex-wrap items-center gap-3 border-b px-4 py-3 lg:px-8">
        <BookOpen className="size-5 text-destructive" aria-hidden />
        <span className="sr-h text-lg">《{BOOK}》</span>
        <span className="text-sm text-muted-foreground">清 · 佚名 撰　光绪刻本</span>
        <div className="ml-auto flex items-center gap-1">
          <button type="button" onClick={() => setToc(v => !v)} aria-pressed={toc} className={cn('rounded-sm p-2 hover:bg-muted', toc && 'text-destructive')} aria-label="目录"><ListTree className="size-4" aria-hidden /></button>
          <button type="button" onClick={() => setNotesOpen(v => !v)} aria-pressed={notesOpen} className={cn('rounded-sm p-2 hover:bg-muted', notesOpen && 'text-destructive')} aria-label="批注"><MessageSquareQuote className="size-4" aria-hidden /></button>
          <span className="ml-2 flex items-center gap-1 rounded-sm border border-border p-0.5">
            <Type className="mx-1 size-3.5 text-muted-foreground" aria-hidden />
            {SIZES.map((s, i) => (
              <button key={s.label} type="button" onClick={() => setSize(i)} aria-pressed={size === i}
                className={cn('rounded-sm px-2 text-sm', size === i ? 'bg-foreground text-background' : 'hover:bg-muted')}>{s.label}</button>
            ))}
          </span>
        </div>
      </header>

      <div className="flex justify-center gap-6 px-4 py-8 lg:gap-10 lg:px-8">
        {toc && (
          <nav className="hidden w-44 shrink-0 md:block" aria-label="目录">
            <div className="sr-h mb-3 text-sm text-muted-foreground">目　录</div>
            <ol className="space-y-1">
              {CHAPTERS.map((c, i) => (
                <li key={c.title}>
                  <button type="button" onClick={() => go(i)}
                    className={cn('w-full border-l-2 py-1 pl-3 text-left text-sm', i === ch ? 'border-destructive text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
                    {c.title}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        )}

        <article className="relative w-full max-w-2xl">
          <div className="absolute right-0 top-0 grid size-16 grid-cols-2 place-items-center rounded-sm border-2 border-destructive p-1 text-destructive" aria-label="听雨斋印">
            {['听', '雨', '斋', '印'].map(c => <span key={c} className="sr-h text-sm leading-none">{c}</span>)}
          </div>
          <h1 className="sr-h pr-20 text-3xl">{chapter.title}</h1>
          <hr className="sr-rule my-6" />
          <div className={cn('sr-prose space-y-6 font-sans', SIZES[size].cls)}>
            {chapter.paras.map((p, i) => (
              <p key={i} className="indent-8"><Annotated text={p} notes={chapter.notes} active={active} onPick={m => { setActive(m); setNotesOpen(true) }} /></p>
            ))}
          </div>
          <hr className="sr-rule my-8" />
          <div className="flex items-center justify-between text-sm">
            <button type="button" disabled={ch === 0} onClick={() => go(ch - 1)} className="flex items-center gap-1 text-muted-foreground hover:text-foreground disabled:opacity-40">
              <ChevronLeft className="size-4" aria-hidden />上一卷
            </button>
            <span className="sr-num text-muted-foreground">{ch + 1} / {CHAPTERS.length}</span>
            <button type="button" disabled={ch === CHAPTERS.length - 1} onClick={() => go(ch + 1)} className="flex items-center gap-1 text-muted-foreground hover:text-foreground disabled:opacity-40">
              下一卷<ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
        </article>

        {notesOpen && (
          <aside className="hidden w-60 shrink-0 lg:block" aria-label="批注">
            <div className="sr-h mb-3 text-sm text-muted-foreground">批　注</div>
            <ul className="space-y-4">
              {chapter.notes.map(n => (
                <li key={n.mark}>
                  <button type="button" onClick={() => setActive(n.mark)}
                    className={cn('w-full border-l-2 pl-3 text-left', active === n.mark ? 'border-destructive' : 'border-border')}>
                    <div className="text-sm text-destructive">〔{n.by}〕{n.mark}</div>
                    <p className="sr-prose mt-1 text-sm text-muted-foreground">{n.text}</p>
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </div>
  )
}
