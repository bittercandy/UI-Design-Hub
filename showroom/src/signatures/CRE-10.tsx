import { useState } from 'react'
import { ArrowRight, BookMarked } from 'lucide-react'
import { cn } from '../lib/cn'

interface Issue {
  no: string
  season: string
  theme: string
  en: string
  lede: string
  feature: { kicker: string; title: string; author: string; paras: string[]; pull: string }
  toc: [string, string, string][]
}

const ISSUES: Issue[] = [
  {
    no: '31', season: '2026 冬', theme: '土与光', en: 'Earth & Light',
    lede: '在云南的一座夯土村落，建筑师用当地的红土与一扇天窗，重新定义了冬天的温度。',
    feature: {
      kicker: '特稿 · 建筑', title: '一面会呼吸的墙', author: '文 / 林知秋　摄影 / 周屿',
      paras: [
        '走进这座三开间的老宅，第一感觉是安静。夯土墙厚达六十厘米，把外面的风声和鸡鸣都挡在了另一个世界。阳光从屋顶唯一的天窗落下，在墙面上缓慢移动，像一只时钟。',
        '建筑师没有选择拆除重建。她请来村里最后几位还会夯土的老人，按照旧法重新打了东侧的墙：取田里的红土，掺入稻草与少量石灰，一层一层地夯实。每一层都留下了木模板的纹理，也留下了手的痕迹。',
        '“土是会呼吸的，”她说，“它在雨季吸收湿气，在旱季把湿气还给房间。混凝土做不到这一点。”',
        '改造后的房子几乎不需要空调。冬天的白天，土墙吸收阳光的热量，到了夜里再慢慢释放出来。住在这里的一家三口说，他们第一次觉得冬天不那么难熬了。'
      ],
      pull: '土是会呼吸的。它在雨季吸收湿气，在旱季把湿气还给房间。'
    },
    toc: [['08', '编者按', '慢一点盖房子'], ['14', '特稿', '一面会呼吸的墙'], ['36', '对谈', '与夯土匠人的三个下午'], ['52', '器物', '一只陶罐的旅行'], ['68', '食帖', '炭火与冬笋']]
  },
  {
    no: '30', season: '2026 秋', theme: '院子', en: 'Courtyard',
    lede: '在城市里，一个院子意味着什么？我们走访了七户把院子“留下来”的人家。',
    feature: {
      kicker: '特稿 · 生活', title: '把天空留给自己', author: '文 / 许南风　摄影 / 陈默',
      paras: [
        '老城区的胡同里，大多数院子都已经被加建填满。吴老师家却是个例外：二十多平米的院子里只有一棵枣树、一口水缸和两把藤椅。',
        '“邻居都说我浪费，”她笑着说，“可我觉得，院子最值钱的就是那一块天。”',
        '每年秋天，枣子熟了，她会摘下来分给整条胡同。这个院子因此成了街坊们最常来坐坐的地方。',
        '空间的价值，有时恰恰在于它什么都不放。'
      ],
      pull: '院子最值钱的，就是那一块天。'
    },
    toc: [['06', '编者按', '空着的价值'], ['12', '特稿', '把天空留给自己'], ['40', '图集', '七个院子'], ['58', '植物', '一棵枣树的四季']]
  },
  {
    no: '29', season: '2026 夏', theme: '水岸', en: 'Waterside',
    lede: '从江南水乡到岭南骑楼，我们沿着水走了一个夏天，记录那些与水共处的建筑。',
    feature: {
      kicker: '特稿 · 城市', title: '临水而居', author: '文 / 苏晚　摄影 / 何川',
      paras: [
        '在水乡，房子的正门往往不朝街，而是朝河。过去，船是最重要的交通工具，河埠头就是家门口。',
        '如今船少了，但河埠头还在。清晨，有人在这里洗菜；傍晚，孩子们坐在台阶上看夕阳。',
        '一位当地的老木匠告诉我们，临水的房子要用杉木，因为杉木耐潮，越泡越结实。',
        '与水共处，是一种耐心。'
      ],
      pull: '与水共处，是一种耐心。'
    },
    toc: [['08', '编者按', '顺着水走'], ['16', '特稿', '临水而居'], ['44', '地图', '一条河的十二座桥']]
  }
]

export default function TerracottaMagazine() {
  const [i, setI] = useState(0)
  const issue = ISSUES[i]
  const f = issue.feature

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background px-4 py-6 text-foreground lg:px-12 lg:py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="sr-h text-5xl tracking-widest lg:text-7xl">垣</div>
          <div className="mt-1 text-xs uppercase tracking-widest text-muted-foreground">Yuan Quarterly · 建筑与生活</div>
        </div>
        <nav className="flex gap-1" aria-label="期数">
          {ISSUES.map((x, k) => (
            <button key={x.no} type="button" onClick={() => setI(k)} aria-pressed={i === k}
              className={cn('border-b-2 px-3 py-1 text-sm', i === k ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>
              No.{x.no}<span className="ml-1 hidden text-xs sm:inline">{x.season}</span>
            </button>
          ))}
        </nav>
      </header>
      <hr className="sr-rule mb-8 mt-4" />

      <section className="grid gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]" aria-label="封面">
        <div className="relative flex aspect-[4/5] flex-col justify-between overflow-hidden bg-primary p-6 text-primary-foreground sm:aspect-[4/3] lg:aspect-[4/5] lg:p-10">
          <div className="flex justify-between text-xs uppercase tracking-widest">
            <span>No.{issue.no}</span><span>{issue.season}</span>
          </div>
          <svg viewBox="0 0 400 300" className="absolute inset-x-0 bottom-0 w-full opacity-25" aria-hidden>
            <circle cx="300" cy="90" r="56" className="fill-primary-foreground" />
            <path d="M0 300 L0 210 Q100 160 200 200 T400 180 L400 300 Z" className="fill-primary-foreground" />
          </svg>
          <div className="relative">
            <div className="text-sm uppercase tracking-widest opacity-80">{issue.en}</div>
            <h1 className="sr-h text-6xl leading-none lg:text-8xl">{issue.theme}</h1>
            <p className="sr-prose mt-4 max-w-md text-lg opacity-90">{issue.lede}</p>
          </div>
        </div>

        <aside>
          <div className="mb-4 flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground"><BookMarked className="size-3.5" aria-hidden />本期目录</div>
          <ol>
            {issue.toc.map(([p, k, t]) => (
              <li key={p} className="sr-rule flex items-baseline gap-4 py-4">
                <span className="sr-num w-8 text-sm text-primary">{p}</span>
                <span className="w-14 text-xs text-muted-foreground">{k}</span>
                <span className="sr-h flex-1 text-xl">{t}</span>
                <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
              </li>
            ))}
          </ol>
        </aside>
      </section>

      <hr className="sr-rule my-12" />

      <article className="mx-auto max-w-5xl">
        <div className="text-center">
          <div className="text-xs uppercase tracking-widest text-primary">{f.kicker}</div>
          <h2 className="sr-h mt-3 text-4xl lg:text-6xl">{f.title}</h2>
          <div className="mt-4 text-sm text-muted-foreground">{f.author}</div>
        </div>
        <hr className="sr-rule mx-auto my-10 w-24" />
        <div className="sr-prose gap-10 text-lg md:columns-2">
          {f.paras.map((p, k) => (
            <p key={k} className={cn('mb-5 break-inside-avoid-column', k === 0 && 'first-letter:float-left first-letter:mr-2 first-letter:text-6xl first-letter:leading-none first-letter:text-primary')}>{p}</p>
          ))}
        </div>
        <blockquote className="my-10 border-y border-primary py-8 text-center">
          <p className="sr-h text-2xl text-primary lg:text-3xl">“{f.pull}”</p>
        </blockquote>
      </article>
    </div>
  )
}
