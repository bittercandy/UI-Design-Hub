import { Fragment, useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, CornerDownRight, Hash, Network, NotebookPen, Search } from 'lucide-react'
import { Input } from '../components/ui/form'
import { cn } from '../lib/cn'

interface Bullet { text: string; children?: Bullet[] }
interface Note { id: string; title: string; tags: string[]; edited: string; outline: Bullet[] }

const NOTES: Note[] = [
  {
    id: 'garden', title: '数字花园', tags: ['方法论/写作', '工具'], edited: '今天 09:12',
    outline: [
      { text: '笔记不是仓库，而是会生长的花园', children: [{ text: '每条笔记都应能被 [[原子笔记]] 拆分' }, { text: '链接比分类更重要，参见 [[双向链接]]' }] },
      { text: '日常维护', children: [{ text: '每周回顾一次孤立笔记' }, { text: '把读书摘录转写进 [[渐进式总结]]' }] }
    ]
  },
  {
    id: 'atomic', title: '原子笔记', tags: ['方法论/写作'], edited: '昨天 22:40',
    outline: [
      { text: '一条笔记只表达一个观点', children: [{ text: '标题即结论，而不是主题' }, { text: '便于在 [[数字花园]] 中被反复引用' }] },
      { text: '反例：把整本书的摘录放进一条笔记' }
    ]
  },
  {
    id: 'backlink', title: '双向链接', tags: ['工具', '方法论/结构'], edited: '12月12日',
    outline: [
      { text: '正向链接表达“我想到了什么”', children: [{ text: '反向链接表达“谁想到了我”' }] },
      { text: '与 [[原子笔记]] 结合时最有效', children: [{ text: '链接越多，笔记越容易在需要时浮现' }] }
    ]
  },
  {
    id: 'progressive', title: '渐进式总结', tags: ['方法论/阅读'], edited: '12月08日',
    outline: [
      { text: '第一层：原文摘录' },
      { text: '第二层：加粗关键句', children: [{ text: '第三层：高亮加粗中的精华' }, { text: '第四层：用自己的话写进 [[原子笔记]]' }] }
    ]
  },
  {
    id: 'moss', title: '苔藓观察', tags: ['生活/自然'], edited: '11月30日',
    outline: [{ text: '雨后第二天的石阶最好看', children: [{ text: '苔藓的生长很慢，像一条不急着完成的笔记' }] }]
  }
]

const byTitle = new Map(NOTES.map(n => [n.title, n]))
const linksOf = (n: Note) => {
  const out = new Set<string>()
  const walk = (bs: Bullet[]) => bs.forEach(b => { for (const m of b.text.matchAll(/\[\[(.+?)\]\]/g)) out.add(m[1]); if (b.children) walk(b.children) })
  walk(n.outline)
  return [...out].filter(t => byTitle.has(t))
}

function tagTree() {
  const tree = new Map<string, Set<string>>()
  for (const n of NOTES) for (const t of n.tags) {
    const [root, leaf] = t.split('/')
    if (!tree.has(root)) tree.set(root, new Set())
    if (leaf) tree.get(root)!.add(leaf)
  }
  return [...tree.entries()]
}

export default function MossNotebook() {
  const [cur, setCur] = useState('garden')
  const [tag, setTag] = useState<string | null>(null)
  const [openTags, setOpenTags] = useState<string[]>(['方法论'])
  const [folded, setFolded] = useState<string[]>([])
  const [q, setQ] = useState('')
  const note = NOTES.find(n => n.id === cur) ?? NOTES[0]
  const out = linksOf(note)
  const backlinks = useMemo(() => NOTES.filter(n => n.id !== note.id && linksOf(n).includes(note.title)), [note])
  const list = NOTES.filter(n => (!tag || n.tags.some(t => t === tag || t.startsWith(`${tag}/`))) && (!q || n.title.includes(q)))
  const open = (title: string) => { const n = byTitle.get(title); if (n) setCur(n.id) }

  const renderText = (t: string) => t.split(/(\[\[.+?\]\])/g).map((seg, i) => {
    const m = seg.match(/^\[\[(.+)\]\]$/)
    return m
      ? <button key={i} type="button" onClick={() => open(m[1])} className="rounded-sm px-0.5 text-primary underline decoration-primary/40 underline-offset-4 hover:bg-primary/10">{m[1]}</button>
      : <Fragment key={i}>{seg}</Fragment>
  })

  const renderBullets = (bs: Bullet[], path: string) => (
    <ul className="space-y-1.5">
      {bs.map((b, i) => {
        const key = `${note.id}:${path}${i}`
        const isFolded = folded.includes(key)
        return (
          <li key={key}>
            <div className="flex items-start gap-1.5">
              {b.children ? (
                <button type="button" aria-label={isFolded ? '展开' : '折叠'} onClick={() => setFolded(f => (isFolded ? f.filter(x => x !== key) : [...f, key]))}
                  className="mt-1 rounded-sm text-muted-foreground hover:text-foreground">
                  {isFolded ? <ChevronRight className="size-4" aria-hidden /> : <ChevronDown className="size-4" aria-hidden />}
                </button>
              ) : <span className="mt-2.5 ml-1.5 mr-1 size-1.5 shrink-0 rounded-full bg-muted-foreground" aria-hidden />}
              <span className="sr-prose">{renderText(b.text)}{isFolded && b.children && <span className="ml-2 text-xs text-muted-foreground">+{b.children.length}</span>}</span>
            </div>
            {b.children && !isFolded && <div className="ml-6 mt-1.5 border-l border-border pl-3">{renderBullets(b.children, `${path}${i}.`)}</div>}
          </li>
        )
      })}
    </ul>
  )

  const neighbors = [...new Set([...out, ...backlinks.map(b => b.title)])]
  const pos = neighbors.map((t, i) => {
    const a = (i / Math.max(1, neighbors.length)) * Math.PI * 2 - Math.PI / 2
    return { t, x: 150 + Math.cos(a) * 100, y: 110 + Math.sin(a) * 78 }
  })

  return (
    <div className="mx-auto grid w-full max-w-[1680px] gap-4 bg-background p-4 text-foreground lg:grid-cols-[240px_minmax(0,1fr)_320px] lg:p-6">
      <aside className="sr-card flex flex-col gap-3 p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={e => setQ(e.target.value)} placeholder="搜索笔记" className="pl-8" aria-label="搜索笔记" />
        </div>
        <div>
          <div className="mb-1 px-1 text-xs text-muted-foreground">标签</div>
          <button type="button" onClick={() => setTag(null)} className={cn('w-full rounded-md px-2 py-1 text-left text-sm', !tag ? 'bg-primary/12 text-primary' : 'hover:bg-muted')}>全部笔记</button>
          {tagTree().map(([root, leaves]) => (
            <div key={root}>
              <div className="flex items-center">
                <button type="button" aria-label="展开标签" disabled={!leaves.size} onClick={() => setOpenTags(o => (o.includes(root) ? o.filter(x => x !== root) : [...o, root]))} className="p-1 text-muted-foreground disabled:opacity-0">
                  {openTags.includes(root) ? <ChevronDown className="size-3.5" aria-hidden /> : <ChevronRight className="size-3.5" aria-hidden />}
                </button>
                <button type="button" onClick={() => setTag(root)} className={cn('flex flex-1 items-center gap-1 rounded-md px-1 py-1 text-left text-sm', tag === root ? 'bg-primary/12 text-primary' : 'hover:bg-muted')}>
                  <Hash className="size-3.5" aria-hidden />{root}
                </button>
              </div>
              {openTags.includes(root) && [...leaves].map(l => (
                <button key={l} type="button" onClick={() => setTag(`${root}/${l}`)}
                  className={cn('ml-6 block w-[calc(100%-1.5rem)] rounded-md px-2 py-0.5 text-left text-sm', tag === `${root}/${l}` ? 'bg-primary/12 text-primary' : 'text-muted-foreground hover:bg-muted')}>{l}</button>
              ))}
            </div>
          ))}
        </div>
        <div className="sr-rule pt-2">
          <div className="mb-1 px-1 text-xs text-muted-foreground">笔记 · {list.length}</div>
          {list.map(n => (
            <button key={n.id} type="button" onClick={() => setCur(n.id)}
              className={cn('w-full rounded-md px-2 py-1.5 text-left', n.id === note.id ? 'bg-muted' : 'hover:bg-muted')}>
              <div className="text-sm">{n.title}</div>
              <div className="text-xs text-muted-foreground">{n.edited}</div>
            </button>
          ))}
        </div>
      </aside>

      <main className="sr-card min-w-0 p-6 lg:p-10">
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <NotebookPen className="size-3.5" aria-hidden />{note.edited}
          {note.tags.map(t => <span key={t} className="rounded-full bg-primary/10 px-2 py-0.5 text-primary">{t}</span>)}
        </div>
        <h1 className="sr-h mb-6 text-3xl">{note.title}</h1>
        <div className="text-base">{renderBullets(note.outline, '')}</div>
      </main>

      <aside className="flex flex-col gap-4">
        <section className="sr-card p-4" aria-label="关系图谱">
          <div className="mb-2 flex items-center gap-1.5 text-sm font-strong"><Network className="size-4 text-primary" aria-hidden />局部图谱</div>
          <svg viewBox="0 0 300 220" className="w-full" role="img" aria-label={`${note.title} 的关联笔记图谱`}>
            {pos.map(p => <line key={p.t} x1="150" y1="110" x2={p.x} y2={p.y} className="stroke-border" strokeWidth="1.5" />)}
            {pos.map(p => (
              <g key={p.t} className="cursor-pointer" onClick={() => open(p.t)}>
                <circle cx={p.x} cy={p.y} r="7" className={out.includes(p.t) ? 'fill-primary' : 'fill-muted-foreground'} />
                <text x={p.x} y={p.y + 20} textAnchor="middle" className="fill-foreground text-xs">{p.t}</text>
              </g>
            ))}
            <circle cx="150" cy="110" r="11" className="fill-brand stroke-card" strokeWidth="3" />
            <text x="150" y="88" textAnchor="middle" className="fill-foreground text-xs font-strong">{note.title}</text>
          </svg>
          <div className="flex gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-primary" />出链</span>
            <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-muted-foreground" />仅入链</span>
          </div>
        </section>
        <section className="sr-card p-4" aria-label="反向引用">
          <div className="mb-2 text-sm font-strong">反向引用 · {backlinks.length}</div>
          {backlinks.length === 0 && <p className="text-sm text-muted-foreground">还没有笔记链接到这里</p>}
          <ul className="space-y-2">
            {backlinks.map(b => (
              <li key={b.id}>
                <button type="button" onClick={() => setCur(b.id)} className="w-full rounded-md p-2 text-left hover:bg-muted">
                  <div className="flex items-center gap-1 text-sm text-primary"><CornerDownRight className="size-3.5" aria-hidden />{b.title}</div>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    {JSON.stringify(b.outline).match(new RegExp(`"text":"([^"]*\\[\\[${note.title}\\]\\][^"]*)"`))?.[1].replace(/\[\[|\]\]/g, '') ?? ''}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  )
}
