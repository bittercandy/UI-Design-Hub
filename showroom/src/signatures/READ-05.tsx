import { useMemo, useState, type UIEvent } from 'react'
import { Feather, Focus, Link2, ListOrdered, Moon, Rss, Star } from 'lucide-react'
import { Badge } from '../components/ui/badge'
import { Textarea } from '../components/ui/form'
import { cn } from '../lib/cn'

interface Feed { id: string; name: string; unread: number }
interface Post { id: string; feed: string; title: string; time: string; mins: number; sections: { h: string; body: string[]; quote?: { text: string; src: string } }[] }

const FEEDS: Feed[] = [
  { id: 'f1', name: '慢速工程', unread: 4 },
  { id: 'f2', name: '城市观察笔记', unread: 2 },
  { id: 'f3', name: '排版与字体周刊', unread: 7 }
]

const POSTS: Post[] = [
  {
    id: 'p1', feed: 'f1', title: '为什么我们又开始写长文', time: '23:41', mins: 9,
    sections: [
      { h: '信息流的疲劳', body: ['过去十年，我们被训练成在三秒内判断一条内容是否值得停留。算法替我们挑选、替我们排序，代价是注意力被切成了碎片。', '长文的回归并不是怀旧。它更像一种对抗：用一整段不被打断的时间，去重新拥有思考的连续性。'] },
      { h: '慢下来的工具', body: ['RSS 是少数几个没有推荐算法的阅读协议。你订阅什么，就读到什么；没有“猜你喜欢”，也没有无尽下拉。'], quote: { text: '好的工具会消失在使用之中，只留下你和文字。', src: '排版与字体周刊 · 第 112 期' } },
      { h: '写给夜里的自己', body: ['深夜写作的好处是安静。坏处也是安静——没有人会告诉你这一段写得太长。所以我给自己定了规矩：每段不超过五行，每节不超过五段。', '如果你读到了这里，说明这条规矩至少对你有效。'] }
    ]
  },
  {
    id: 'p2', feed: 'f2', title: '地铁末班车上的城市', time: '22:15', mins: 6,
    sections: [
      { h: '零点之后', body: ['末班车上的人们大多沉默。有人抱着电脑包打盹，有人盯着窗外黑漆漆的隧道。', '这是一座城市最诚实的时刻：白天的喧嚣退去，剩下的是真正需要回家的人。'] },
      { h: '车厢里的光', body: ['车厢灯光比白天更冷，像是给所有疲惫的脸都加了一层滤镜。'], quote: { text: '城市从不睡觉，它只是换了一批醒着的人。', src: '城市观察笔记' } }
    ]
  }
]

export default function NightReadingRoom() {
  const [feed, setFeed] = useState('f1')
  const [postId, setPostId] = useState('p1')
  const [progress, setProgress] = useState(0)
  const [focus, setFocus] = useState(false)
  const [mode, setMode] = useState<'read' | 'write'>('read')
  const [draft, setDraft] = useState('凌晨一点，窗外开始下雨。\n\n我想写一写那些在夜里才会浮上来的念头——')
  const [starred, setStarred] = useState<string[]>([])
  const posts = useMemo(() => POSTS.filter(p => p.feed === feed), [feed])
  const post = POSTS.find(p => p.id === postId) ?? POSTS[0]

  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    const max = el.scrollHeight - el.clientHeight
    setProgress(max > 0 ? Math.round((el.scrollTop / max) * 100) : 100)
  }
  const jump = (i: number) => document.getElementById(`r05-sec-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const words = draft.replace(/\s/g, '').length

  return (
    <div className="mx-auto flex h-screen w-full max-w-[1680px] flex-col bg-background text-foreground">
      <div className="h-0.5 w-full bg-muted" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="阅读进度">
        <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
      </div>
      <header className="flex items-center gap-3 border-b border-border px-4 py-2">
        <Moon className="size-4 text-primary" aria-hidden />
        <span className="sr-h text-sm">夜读</span>
        <div className="ml-4 flex rounded-md border border-border p-0.5 text-sm">
          {([['read', '阅读'], ['write', '写作']] as const).map(([k, l]) => (
            <button key={k} type="button" onClick={() => setMode(k)} aria-pressed={mode === k}
              className={cn('rounded-sm px-3 py-0.5', mode === k ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>{l}</button>
          ))}
        </div>
        <button type="button" onClick={() => setFocus(f => !f)} aria-pressed={focus}
          className={cn('ml-auto flex items-center gap-1.5 rounded-md px-2 py-1 text-sm', focus ? 'text-primary' : 'text-muted-foreground hover:text-foreground')}>
          <Focus className="size-4" aria-hidden />专注模式
        </button>
        <span className="sr-num w-10 text-right text-xs text-muted-foreground">{progress}%</span>
      </header>

      <div className="flex min-h-0 flex-1">
        {!focus && (
          <aside className="hidden w-72 shrink-0 flex-col border-r border-border md:flex">
            <div className="flex gap-1 overflow-x-auto border-b border-border p-2">
              {FEEDS.map(f => (
                <button key={f.id} type="button" onClick={() => { setFeed(f.id); setPostId(POSTS.find(p => p.feed === f.id)?.id ?? postId) }}
                  className={cn('flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-xs', feed === f.id ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground')}>
                  <Rss className="size-3" aria-hidden />{f.name}<span className="sr-num text-primary">{f.unread}</span>
                </button>
              ))}
            </div>
            <ul className="flex-1 overflow-y-auto">
              {posts.map(p => (
                <li key={p.id}>
                  <button type="button" onClick={() => { setPostId(p.id); setMode('read') }}
                    className={cn('w-full border-b border-border px-4 py-3 text-left', p.id === post.id ? 'bg-muted' : 'hover:bg-muted')}>
                    <div className="sr-h text-sm">{p.title}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{p.time} · {p.mins} 分钟</div>
                  </button>
                </li>
              ))}
              {posts.length === 0 && <li className="p-4 text-sm text-muted-foreground">这个订阅源今晚没有新文章</li>}
            </ul>
          </aside>
        )}

        {mode === 'read' ? (
          <div className="min-w-0 flex-1 overflow-y-auto" onScroll={onScroll}>
            <article className="mx-auto max-w-2xl px-6 py-12">
              <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
                <span>{FEEDS.find(f => f.id === post.feed)?.name}</span>·<span>{post.mins} 分钟阅读</span>
                <button type="button" aria-label="收藏" onClick={() => setStarred(s => (s.includes(post.id) ? s.filter(x => x !== post.id) : [...s, post.id]))}
                  className={cn('ml-auto', starred.includes(post.id) ? 'text-primary' : 'hover:text-foreground')}>
                  <Star className={cn('size-4', starred.includes(post.id) && 'fill-primary')} aria-hidden />
                </button>
              </div>
              <h1 className="sr-h text-3xl">{post.title}</h1>
              {post.sections.map((s, i) => (
                <section key={s.h} id={`r05-sec-${i}`} className="scroll-mt-6 pt-10">
                  <h2 className="sr-h mb-4 text-xl">{s.h}</h2>
                  <div className="sr-prose space-y-5 text-lg text-foreground/88">
                    {s.body.map((b, j) => <p key={j}>{b}</p>)}
                  </div>
                  {s.quote && (
                    <blockquote className="my-6 border-l-2 border-primary pl-5">
                      <p className="sr-prose text-lg italic">{s.quote.text}</p>
                      <a href="#top" onClick={e => e.preventDefault()} className="mt-2 inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline">
                        <Link2 className="size-3.5" aria-hidden />{s.quote.src}
                      </a>
                    </blockquote>
                  )}
                </section>
              ))}
              <div className="h-48" aria-hidden />
            </article>
          </div>
        ) : (
          <div className="min-w-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-2xl px-6 py-12">
              <div className="mb-4 flex items-center gap-2 text-xs text-muted-foreground"><Feather className="size-4 text-primary" aria-hidden />草稿 · 自动保存于本地</div>
              <Textarea value={draft} onChange={e => setDraft(e.target.value)} rows={16} aria-label="写作区"
                className="sr-prose border-0 bg-transparent text-lg focus:outline-none" />
              <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                <span className="sr-num">{words} 字</span>·<span>约 {Math.max(1, Math.round(words / 400))} 分钟阅读</span>
                <Badge tone="outline" className="ml-auto">未发布</Badge>
              </div>
            </div>
          </div>
        )}

        {!focus && mode === 'read' && (
          <aside className="hidden w-56 shrink-0 border-l border-border p-4 xl:block" aria-label="目录大纲">
            <div className="mb-3 flex items-center gap-1.5 text-xs text-muted-foreground"><ListOrdered className="size-3.5" aria-hidden />大纲</div>
            <ol className="space-y-2 text-sm">
              {post.sections.map((s, i) => (
                <li key={s.h}><button type="button" onClick={() => jump(i)} className="text-left text-muted-foreground hover:text-primary">{s.h}</button></li>
              ))}
            </ol>
          </aside>
        )}
      </div>
    </div>
  )
}
